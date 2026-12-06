abstract final class PartnerEnvConfig {
  static const String apiUrl = String.fromEnvironment(
    'PLAYHUB_API_URL',
    defaultValue: 'https://playhub-backend-staging.onrender.com/api/v1',
  );

  static const String appEnv = String.fromEnvironment(
    'PLAYHUB_ENV',
    defaultValue: 'staging',
  );
}
