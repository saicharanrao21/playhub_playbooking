abstract final class CustomerEnvConfig {
  static const String apiUrl = String.fromEnvironment(
    'PLAYHUB_API_URL',
    defaultValue: 'https://playhub-backend-staging.onrender.com/api/v1',
  );

  static const String appEnv = String.fromEnvironment(
    'PLAYHUB_ENV',
    defaultValue: 'staging',
  );

  static String get socketBaseUrl {
    final uri = Uri.parse(apiUrl);
    return '${uri.scheme}://${uri.authority}';
  }

  static bool get allowTestGateway => appEnv != 'production';
}
