import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'api_endpoints.dart';

class PlayHubApiException implements Exception {
  final String message;
  final int? statusCode;
  final String? code;

  const PlayHubApiException(this.message, {this.statusCode, this.code});

  @override
  String toString() => message;
}

class PlayHubTokenStore {
  final FlutterSecureStorage _storage;
  final String _prefix;

  PlayHubTokenStore({
    FlutterSecureStorage? storage,
    String namespace = 'playhub',
  })  : _storage = storage ?? const FlutterSecureStorage(),
        _prefix = namespace;

  String get _accessKey => '${_prefix}_access_token';
  String get _refreshKey => '${_prefix}_refresh_token';
  String get _orgKey => '${_prefix}_active_org_id';

  Future<void> saveTokens({required String accessToken, required String refreshToken}) async {
    await _storage.write(key: _accessKey, value: accessToken);
    await _storage.write(key: _refreshKey, value: refreshToken);
  }

  Future<String?> getAccessToken() => _storage.read(key: _accessKey);
  Future<String?> getRefreshToken() => _storage.read(key: _refreshKey);
  Future<String?> getActiveOrgId() => _storage.read(key: _orgKey);
  Future<void> setActiveOrgId(String? orgId) async {
    if (orgId == null || orgId.isEmpty) {
      await _storage.delete(key: _orgKey);
    } else {
      await _storage.write(key: _orgKey, value: orgId);
    }
  }

  Future<void> clearAll() async {
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
    await _storage.delete(key: _orgKey);
  }
}

class PlayHubApiClient {
  late final Dio _dio;
  final PlayHubTokenStore tokenStore;
  final String baseUrl;
  final void Function()? onSessionExpired;
  Future<String?>? _refreshInFlight;

  PlayHubApiClient({
    required this.baseUrl,
    required this.tokenStore,
    this.onSessionExpired,
    Duration timeout = const Duration(seconds: 60),
  }) {
    _dio = Dio(
      BaseOptions(
        baseUrl: baseUrl,
        connectTimeout: timeout,
        receiveTimeout: timeout,
        sendTimeout: timeout,
        headers: const {'Content-Type': 'application/json', 'Accept': 'application/json'},
      ),
    );

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await tokenStore.getAccessToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          final orgId = await tokenStore.getActiveOrgId();
          if (orgId != null && orgId.isNotEmpty) {
            options.headers['x-organization-id'] = orgId;
          }
          handler.next(options);
        },
        onError: (err, handler) async {
          final req = err.requestOptions;
          final isAuthEndpoint = req.path.contains('/auth/login') ||
              req.path.contains('/auth/register') ||
              req.path.contains('/auth/refresh');
          if (err.response?.statusCode == 401 &&
              !isAuthEndpoint &&
              req.extra['_retried'] != true) {
            req.extra['_retried'] = true;
            final newAccess = await _refreshTokenSingleFlight();
            if (newAccess != null && newAccess.isNotEmpty) {
              req.headers['Authorization'] = 'Bearer $newAccess';
              try {
                final retryResponse = await _dio.fetch(req);
                return handler.resolve(retryResponse);
              } catch (_) {}
            } else {
              await tokenStore.clearAll();
              onSessionExpired?.call();
            }
          }
          handler.next(err);
        },
      ),
    );
  }

  Future<String?> _refreshTokenSingleFlight() async {
    if (_refreshInFlight != null) return _refreshInFlight;
    _refreshInFlight = _performRefresh();
    try {
      return await _refreshInFlight;
    } finally {
      _refreshInFlight = null;
    }
  }

  Future<String?> _performRefresh() async {
    try {
      final refreshToken = await tokenStore.getRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) return null;
      final refreshDio = Dio(BaseOptions(baseUrl: baseUrl));
      final res = await refreshDio.post(
        ApiEndpoints.refresh,
        data: {'refreshToken': refreshToken},
      );
      final data = res.data as Map<String, dynamic>;
      final access = data['accessToken']?.toString() ?? '';
      final refresh = data['refreshToken']?.toString() ?? '';
      if (access.isEmpty) return null;
      await tokenStore.saveTokens(accessToken: access, refreshToken: refresh);
      return access;
    } catch (_) {
      return null;
    }
  }

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    try {
      final res = await _dio.get(path, queryParameters: query);
      return res.data;
    } on DioException catch (e) {
      throw _normalizeError(e);
    }
  }

  Future<dynamic> post(
    String path, {
    dynamic data,
    Map<String, dynamic>? query,
    String? idempotencyKey,
  }) async {
    try {
      final res = await _dio.post(
        path,
        data: data,
        queryParameters: query,
        options: idempotencyKey != null
            ? Options(headers: {'x-idempotency-key': idempotencyKey})
            : null,
      );
      return res.data;
    } on DioException catch (e) {
      throw _normalizeError(e);
    }
  }

  Future<dynamic> patch(String path, {dynamic data}) async {
    try {
      final res = await _dio.patch(path, data: data);
      return res.data;
    } on DioException catch (e) {
      throw _normalizeError(e);
    }
  }

  Future<dynamic> put(String path, {dynamic data}) async {
    try {
      final res = await _dio.put(path, data: data);
      return res.data;
    } on DioException catch (e) {
      throw _normalizeError(e);
    }
  }

  Future<dynamic> delete(String path) async {
    try {
      final res = await _dio.delete(path);
      return res.data;
    } on DioException catch (e) {
      throw _normalizeError(e);
    }
  }

  PlayHubApiException _normalizeError(DioException e) {
    final code = e.response?.statusCode;
    final body = e.response?.data;
    String msg = 'Network connection error. Please retry.';
    String? errCode;

    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout) {
      msg = 'Server wake-up timed out. Please retry in a few seconds.';
    } else if (body is Map<String, dynamic>) {
      final errObj = body['error'];
      final rawMsg =
          body['message'] ?? (errObj is Map<String, dynamic> ? errObj['message'] : null);
      if (rawMsg is List) {
        msg = rawMsg.join(', ');
      } else if (rawMsg != null) {
        msg = rawMsg.toString();
      } else if (errObj != null) {
        msg = errObj.toString();
      }
      errCode = (errObj is Map<String, dynamic> ? errObj['code'] : body['code'])?.toString();
    } else if (e.message != null) {
      msg = e.message!;
    }

    return PlayHubApiException(msg, statusCode: code, code: errCode);
  }
}
