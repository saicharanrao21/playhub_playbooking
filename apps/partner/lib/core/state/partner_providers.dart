import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_api_contracts/shared_api_contracts.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/env_config.dart';

final partnerPrefsProvider = Provider<SharedPreferences>((ref) {
  throw UnimplementedError('SharedPreferences must be overridden in main()');
});

final partnerThemeModeProvider = StateNotifierProvider<PartnerThemeNotifier, ThemeMode>((ref) {
  return PartnerThemeNotifier(ref.watch(partnerPrefsProvider));
});

class PartnerThemeNotifier extends StateNotifier<ThemeMode> {
  final SharedPreferences _prefs;
  static const _key = 'partner_theme_mode';

  PartnerThemeNotifier(this._prefs)
      : super(_prefs.getString(_key) == 'light' ? ThemeMode.light : ThemeMode.dark);

  Future<void> toggle() async {
    final next = state == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    state = next;
    await _prefs.setString(_key, next == ThemeMode.light ? 'light' : 'dark');
  }
}

final partnerTokenStoreProvider = Provider<PlayHubTokenStore>(
  (ref) => PlayHubTokenStore(namespace: 'playhub_partner'),
);

final Provider<PlayHubApiClient> partnerApiClientProvider =
    Provider<PlayHubApiClient>((ref) {
  final store = ref.watch(partnerTokenStoreProvider);
  return PlayHubApiClient(
    baseUrl: PartnerEnvConfig.apiUrl,
    tokenStore: store,
    onSessionExpired: () => ref.read(partnerAuthProvider.notifier).forceSignOut(),
  );
});

enum PartnerAuthStatus { initializing, unauthenticated, authenticated }

class PartnerAuthState {
  final PartnerAuthStatus status;
  final AuthUser? user;
  final String? activeOrganizationId;
  final String? error;
  final bool isBusy;

  const PartnerAuthState({
    this.status = PartnerAuthStatus.initializing,
    this.user,
    this.activeOrganizationId,
    this.error,
    this.isBusy = false,
  });

  OrganizationMembership? get activeMembership {
    final memberships = user?.memberships ?? const [];
    if (memberships.isEmpty) return null;
    if (activeOrganizationId != null) {
      for (final m in memberships) {
        if (m.organizationId == activeOrganizationId) return m;
      }
    }
    return memberships.first;
  }

  PartnerAuthState copyWith({
    PartnerAuthStatus? status,
    AuthUser? user,
    String? activeOrganizationId,
    String? error,
    bool? isBusy,
  }) {
    return PartnerAuthState(
      status: status ?? this.status,
      user: user ?? this.user,
      activeOrganizationId: activeOrganizationId ?? this.activeOrganizationId,
      error: error,
      isBusy: isBusy ?? this.isBusy,
    );
  }
}

final StateNotifierProvider<PartnerAuthNotifier, PartnerAuthState> partnerAuthProvider =
    StateNotifierProvider<PartnerAuthNotifier, PartnerAuthState>((ref) {
  return PartnerAuthNotifier(
    ref.watch(partnerApiClientProvider),
    ref.watch(partnerTokenStoreProvider),
  );
});

class PartnerAuthNotifier extends StateNotifier<PartnerAuthState> {
  final PlayHubApiClient _client;
  final PlayHubTokenStore _store;

  PartnerAuthNotifier(this._client, this._store) : super(const PartnerAuthState());

  Future<void> restoreSession() async {
    try {
      final token = await _store.getAccessToken();
      if (token == null || token.isEmpty) {
        state = const PartnerAuthState(status: PartnerAuthStatus.unauthenticated);
        return;
      }
      final me = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      final user = AuthUser.fromJson(me);
      final savedOrg = await _store.getActiveOrgId();
      final orgId = _resolveOrgId(user, savedOrg);
      await _store.setActiveOrgId(orgId);
      state = PartnerAuthState(
        status: PartnerAuthStatus.authenticated,
        user: user,
        activeOrganizationId: orgId,
      );
    } catch (_) {
      await _store.clearAll();
      state = const PartnerAuthState(status: PartnerAuthStatus.unauthenticated);
    }
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isBusy: true, error: null);
    try {
      final res = await _client.post(
        ApiEndpoints.login,
        data: {'email': email.trim(), 'password': password},
      ) as Map<String, dynamic>;
      final tokens = AuthTokens.fromJson(res);
      await _store.saveTokens(accessToken: tokens.accessToken, refreshToken: tokens.refreshToken);
      final me = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      final user = AuthUser.fromJson(me);
      final orgId = _resolveOrgId(user, null);
      await _store.setActiveOrgId(orgId);
      state = PartnerAuthState(
        status: PartnerAuthStatus.authenticated,
        user: user,
        activeOrganizationId: orgId,
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        status: PartnerAuthStatus.unauthenticated,
        isBusy: false,
        error: e.toString(),
      );
      return false;
    }
  }

  Future<bool> register({
    required String fullName,
    required String email,
    required String password,
    String? phoneNumber,
  }) async {
    state = state.copyWith(isBusy: true, error: null);
    try {
      final res = await _client.post(
        ApiEndpoints.register,
        data: {
          'fullName': fullName.trim(),
          'email': email.trim(),
          'password': password,
          if (phoneNumber != null && phoneNumber.trim().isNotEmpty) 'phoneNumber': phoneNumber.trim(),
        },
      ) as Map<String, dynamic>;
      final tokens = AuthTokens.fromJson(res);
      await _store.saveTokens(accessToken: tokens.accessToken, refreshToken: tokens.refreshToken);
      final me = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      final user = AuthUser.fromJson(me);
      state = PartnerAuthState(status: PartnerAuthStatus.authenticated, user: user);
      return true;
    } catch (e) {
      state = state.copyWith(
        status: PartnerAuthStatus.unauthenticated,
        isBusy: false,
        error: e.toString(),
      );
      return false;
    }
  }

  Future<void> switchOrganization(String orgId) async {
    await _store.setActiveOrgId(orgId);
    state = state.copyWith(activeOrganizationId: orgId);
  }

  Future<void> refreshProfile() async {
    try {
      final me = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      final user = AuthUser.fromJson(me);
      final orgId = _resolveOrgId(user, state.activeOrganizationId);
      await _store.setActiveOrgId(orgId);
      state = PartnerAuthState(
        status: PartnerAuthStatus.authenticated,
        user: user,
        activeOrganizationId: orgId,
      );
    } catch (_) {}
  }

  Future<void> logout() async {
    try {
      await _client.post(ApiEndpoints.logout);
    } catch (_) {}
    await _store.clearAll();
    state = const PartnerAuthState(status: PartnerAuthStatus.unauthenticated);
  }

  void forceSignOut() {
    state = const PartnerAuthState(status: PartnerAuthStatus.unauthenticated);
  }

  String? _resolveOrgId(AuthUser user, String? preferred) {
    if (user.memberships.isEmpty) return null;
    if (preferred != null && user.memberships.any((m) => m.organizationId == preferred)) {
      return preferred;
    }
    return user.memberships.first.organizationId;
  }
}
