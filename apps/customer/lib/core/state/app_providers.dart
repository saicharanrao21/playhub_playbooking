import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_api_contracts/shared_api_contracts.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/env_config.dart';

final sharedPrefsProvider = Provider<SharedPreferences>((ref) {
  throw UnimplementedError('SharedPreferences must be overridden in main()');
});

final themeModeProvider = StateNotifierProvider<ThemeModeNotifier, ThemeMode>((ref) {
  final prefs = ref.watch(sharedPrefsProvider);
  return ThemeModeNotifier(prefs);
});

class ThemeModeNotifier extends StateNotifier<ThemeMode> {
  final SharedPreferences _prefs;
  static const _key = 'customer_theme_mode';

  ThemeModeNotifier(this._prefs)
      : super(
          _prefs.getString(_key) == 'light' ? ThemeMode.light : ThemeMode.dark,
        );

  Future<void> toggle() async {
    final next = state == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    state = next;
    await _prefs.setString(_key, next == ThemeMode.light ? 'light' : 'dark');
  }
}

final selectedCityProvider = StateProvider<Map<String, String>>((ref) => const {
      'id': '',
      'name': 'Hyderabad',
    });

final tokenStoreProvider = Provider<PlayHubTokenStore>(
  (ref) => PlayHubTokenStore(namespace: 'playhub_customer'),
);

final Provider<PlayHubApiClient> apiClientProvider = Provider<PlayHubApiClient>((ref) {
  final store = ref.watch(tokenStoreProvider);
  return PlayHubApiClient(
    baseUrl: CustomerEnvConfig.apiUrl,
    tokenStore: store,
    onSessionExpired: () {
      ref.read(authStateProvider.notifier).forceSignOut();
    },
  );
});

enum AuthStatus { initializing, unauthenticated, authenticated }

class AuthState {
  final AuthStatus status;
  final AuthUser? user;
  final String? error;
  final bool isBusy;

  const AuthState({
    this.status = AuthStatus.initializing,
    this.user,
    this.error,
    this.isBusy = false,
  });

  AuthState copyWith({
    AuthStatus? status,
    AuthUser? user,
    String? error,
    bool? isBusy,
  }) {
    return AuthState(
      status: status ?? this.status,
      user: user ?? this.user,
      error: error,
      isBusy: isBusy ?? this.isBusy,
    );
  }
}

final StateNotifierProvider<AuthNotifier, AuthState> authStateProvider =
    StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  final client = ref.watch(apiClientProvider);
  final store = ref.watch(tokenStoreProvider);
  return AuthNotifier(client, store);
});

class AuthNotifier extends StateNotifier<AuthState> {
  final PlayHubApiClient _client;
  final PlayHubTokenStore _store;

  AuthNotifier(this._client, this._store) : super(const AuthState());

  Future<void> restoreSession() async {
    try {
      final token = await _store.getAccessToken();
      if (token == null || token.isEmpty) {
        state = const AuthState(status: AuthStatus.unauthenticated);
        return;
      }
      final raw = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      state = AuthState(
        status: AuthStatus.authenticated,
        user: AuthUser.fromJson(raw),
      );
    } catch (_) {
      await _store.clearAll();
      state = const AuthState(status: AuthStatus.unauthenticated);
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
      await _store.saveTokens(
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      );
      final me = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      state = AuthState(
        status: AuthStatus.authenticated,
        user: AuthUser.fromJson(me),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        status: AuthStatus.unauthenticated,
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
          if (phoneNumber != null && phoneNumber.trim().isNotEmpty)
            'phoneNumber': phoneNumber.trim(),
        },
      ) as Map<String, dynamic>;
      final tokens = AuthTokens.fromJson(res);
      await _store.saveTokens(
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      );
      final me = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      state = AuthState(
        status: AuthStatus.authenticated,
        user: AuthUser.fromJson(me),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        status: AuthStatus.unauthenticated,
        isBusy: false,
        error: e.toString(),
      );
      return false;
    }
  }

  Future<void> refreshProfile() async {
    try {
      final me = await _client.get(ApiEndpoints.me) as Map<String, dynamic>;
      state = state.copyWith(user: AuthUser.fromJson(me), status: AuthStatus.authenticated);
    } catch (_) {}
  }

  Future<void> logout() async {
    try {
      await _client.post(ApiEndpoints.logout);
    } catch (_) {}
    await _store.clearAll();
    state = const AuthState(status: AuthStatus.unauthenticated);
  }

  void forceSignOut() {
    state = const AuthState(status: AuthStatus.unauthenticated);
  }
}
