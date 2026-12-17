class Constants {
  /// Production API. Always https: Android blocks cleartext traffic, and the
  /// server redirects http, which breaks POST/PUT requests.
  static const String uri = String.fromEnvironment('API_URI', defaultValue: 'https://business-titans-api.vercel.app');
}
