/// A failed API call, already worded for the user.
class ApiException implements Exception {
  const ApiException(
    this.message, {
    this.statusCode,
    this.fields = const {},
    this.raw = const {},
  });

  /// The server could not be reached.
  const ApiException.network([
    this.message = 'No connection. Check your internet and try again.',
  ]) : statusCode = null,
       fields = const {},
       raw = const {};

  /// Reads the backend's `{"message": ..., "errors": {field: [...]}}` body.
  factory ApiException.fromResponse(int? status, Object? body) {
    if (status == 429) {
      return ApiException(
        'Too many tries. Please wait a little and try again.',
        statusCode: status,
      );
    }
    var message = '';
    var errors = <String, dynamic>{};
    if (body is Map) {
      message = '${body['message'] ?? body['detail'] ?? ''}'.trim();
      if (body['errors'] is Map) {
        errors = Map<String, dynamic>.from(body['errors'] as Map);
      }
    }
    final fields = <String, String>{};
    errors.forEach((key, value) {
      final text = _firstText(value);
      if (text != null) fields[key] = text;
    });
    // Django names its own model here: "No EventRequest matches the given query."
    if (status == 404 && message.endsWith('matches the given query.')) {
      message = 'This is no longer available.';
    }
    if (message.isEmpty) {
      message =
          fields.values.firstOrNull ??
          (status != null && status >= 500
              ? 'The server had a problem. Please try again.'
              : 'Something went wrong. Please try again.');
    }
    return ApiException(
      message,
      statusCode: status,
      fields: fields,
      raw: errors,
    );
  }

  final String message;
  final int? statusCode;

  /// First message of each invalid field.
  final Map<String, String> fields;

  /// The untouched `errors` object, for screens that show row errors.
  final Map<String, dynamic> raw;

  bool get isNetwork => statusCode == null;
  bool get isUnauthorized => statusCode == 401;
  bool get isNotFound => statusCode == 404;

  static String? _firstText(Object? value) {
    if (value is String) return value;
    if (value is List && value.isNotEmpty) return _firstText(value.first);
    if (value is Map && value.isNotEmpty) return _firstText(value.values.first);
    return null;
  }

  @override
  String toString() => message;
}

/// Text safe to show for any error.
String errorText(Object error) => error is ApiException
    ? error.message
    : 'Something went wrong. Please try again.';
