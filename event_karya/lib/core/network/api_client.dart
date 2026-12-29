import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';

import '../constants/api_paths.dart';
import '../exceptions/api_exception.dart';
import '../storage/session_store.dart';
import '../utils/json.dart';

/// A file chosen on the device, ready for a multipart upload.
class UploadFile {
  const UploadFile({
    required this.open,
    required this.name,
    required this.size,
  });

  /// Reads the file from the start. Called again when an upload is retried. A
  /// stream, because a browser gives no file path.
  final Stream<List<int>> Function() open;
  final String name;
  final int size;

  String get extension =>
      name.contains('.') ? name.split('.').last.toLowerCase() : '';
  bool get isVideo => extension == 'mp4';
  bool get isPdf => extension == 'pdf';

  DioMediaType? get mediaType => switch (extension) {
    'jpg' || 'jpeg' => DioMediaType('image', 'jpeg'),
    'png' => DioMediaType('image', 'png'),
    'webp' => DioMediaType('image', 'webp'),
    'mp4' => DioMediaType('video', 'mp4'),
    'pdf' => DioMediaType('application', 'pdf'),
    'csv' => DioMediaType('text', 'csv'),
    _ => null,
  };
}

class DownloadedFile {
  const DownloadedFile(this.name, this.bytes);

  final String name;
  final List<int> bytes;
}

/// The one place that talks to the backend. It adds the access token, renews
/// it once when it runs out, and turns failures into [ApiException].
class ApiClient {
  ApiClient({required this._store, required String baseUrl, Dio? dio})
    : _dio = dio ?? Dio() {
    _dio.options = BaseOptions(
      baseUrl: _withSlash(baseUrl),
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 40),
      headers: {'Accept': 'application/json'},
      // Every status is handled below, so Dio only throws for lost connections.
      validateStatus: (_) => true,
    );
  }

  final Dio _dio;
  final SessionStore _store;
  SessionTokens? _tokens;
  Future<bool>? _refreshing;

  /// Called when the refresh token is refused and the user must sign in again.
  void Function()? onSessionExpired;

  static String _withSlash(String url) => url.endsWith('/') ? url : '$url/';

  String get baseUrl => _dio.options.baseUrl;
  set baseUrl(String value) => _dio.options.baseUrl = _withSlash(value);

  bool get hasSession => _tokens != null;
  String? get refreshToken => _tokens?.refresh;

  Future<void> restore() async => _tokens = await _store.read();

  Future<void> saveTokens(SessionTokens tokens) async {
    _tokens = tokens;
    await _store.write(tokens);
  }

  Future<void> clearTokens() async {
    _tokens = null;
    await _store.clear();
  }

  Future<Object?> get(String path) => _json('GET', path);
  Future<Object?> post(String path, [JsonMap body = const {}]) =>
      _json('POST', path, body);
  Future<Object?> patch(String path, JsonMap body) =>
      _json('PATCH', path, body);

  Future<JsonMap> getMap(String path) async => asMap(await get(path));
  Future<JsonMap> postMap(String path, [JsonMap body = const {}]) async =>
      asMap(await post(path, body));
  Future<List<JsonMap>> getList(String path) async => asMaps(await get(path));
  Future<List<JsonMap>> postList(
    String path, [
    JsonMap body = const {},
  ]) async => asMaps(await post(path, body));

  /// Multipart upload. The form is rebuilt when the request is retried,
  /// because a sent form cannot be sent again.
  Future<JsonMap> upload(
    String path, {
    JsonMap fields = const {},
    required Map<String, UploadFile> files,
    void Function(double progress)? onProgress,
  }) async {
    final response = await _send(
      'POST',
      path,
      body: () async => FormData.fromMap({
        ...fields,
        for (final entry in files.entries)
          entry.key: MultipartFile.fromStream(
            entry.value.open,
            entry.value.size,
            filename: entry.value.name,
            contentType: entry.value.mediaType,
          ),
      }),
      onProgress: onProgress,
      sendTimeout: const Duration(minutes: 5),
    );
    return asMap(response.data);
  }

  /// Fetches a file answer such as a CSV export.
  Future<DownloadedFile> download(
    String path, {
    String method = 'POST',
    JsonMap body = const {},
  }) async {
    final response = await _send(
      method,
      path,
      body: method == 'GET' ? null : () async => body,
      responseType: ResponseType.bytes,
    );
    final header = response.headers.value('content-disposition') ?? '';
    final name = RegExp('filename="?([^";]+)"?').firstMatch(header)?.group(1);
    return DownloadedFile(
      name ?? 'download.csv',
      (response.data as List).cast<int>(),
    );
  }

  Future<Object?> _json(String method, String path, [JsonMap? body]) async {
    final response = await _send(
      method,
      path,
      body: body == null ? null : () async => body,
    );
    return response.data;
  }

  /// Public calls go out without a token: an expired one would turn them
  /// into errors.
  static bool _isPublic(String path) =>
      path == ApiPaths.health ||
      path == ApiPaths.login ||
      path == ApiPaths.refresh ||
      path.startsWith('auth/register/') ||
      path == ApiPaths.passwordForgot ||
      path == ApiPaths.passwordReset ||
      path.startsWith('catalog/') ||
      path.startsWith('browse/') ||
      path.startsWith('pub/');

  Future<Response<dynamic>> _send(
    String method,
    String path, {
    Future<Object> Function()? body,
    ResponseType responseType = ResponseType.json,
    void Function(double)? onProgress,
    Duration? sendTimeout,
  }) async {
    final public = _isPublic(path);

    Future<Response<dynamic>> attempt(String? access) async {
      try {
        return await _dio.request<dynamic>(
          path,
          data: await body?.call(),
          options: Options(
            method: method,
            responseType: responseType,
            sendTimeout: sendTimeout,
            headers: {
              if (!public && access != null) 'Authorization': 'Bearer $access',
            },
          ),
          onSendProgress: onProgress == null
              ? null
              : (sent, total) => total > 0 ? onProgress(sent / total) : null,
        );
      } on DioException catch (error) {
        throw switch (error.type) {
          DioExceptionType.connectionTimeout ||
          DioExceptionType.receiveTimeout ||
          DioExceptionType.sendTimeout => const ApiException.network(
            'The server is taking too long to answer. Please try again.',
          ),
          _ => const ApiException.network(),
        };
      }
    }

    final used = _tokens?.access;
    var response = await attempt(used);
    if (response.statusCode == 401 && !public && used != null) {
      if (await _renew(used)) response = await attempt(_tokens?.access);
    }
    final status = response.statusCode ?? 0;
    if (status >= 200 && status < 300) return response;
    throw ApiException.fromResponse(status, _errorBody(response.data));
  }

  /// Renews the pair once, however many calls failed together. The backend
  /// replaces both tokens, so a second renewal with the old one would fail.
  Future<bool> _renew(String usedAccess) {
    if (_tokens != null && _tokens!.access != usedAccess) {
      return Future.value(true);
    }
    return _refreshing ??= _refresh().whenComplete(() => _refreshing = null);
  }

  Future<bool> _refresh() async {
    final current = _tokens;
    if (current == null) return false;
    final Response<dynamic> response;
    try {
      response = await _dio.post<dynamic>(
        ApiPaths.refresh,
        data: {'refresh': current.refresh},
      );
    } on DioException {
      // A lost connection is not a lost session.
      throw const ApiException.network();
    }
    final status = response.statusCode ?? 0;
    if (status == 200) {
      final data = asMap(response.data);
      await saveTokens(
        SessionTokens(
          access: data.text('access'),
          refresh: data.textOrNull('refresh') ?? current.refresh,
        ),
      );
      return true;
    }
    if (status == 400 || status == 401 || status == 403) {
      await clearTokens();
      onSessionExpired?.call();
      throw const ApiException(
        'Your session has ended. Please sign in again.',
        statusCode: 401,
      );
    }
    throw ApiException.fromResponse(status, _errorBody(response.data));
  }

  static Object? _errorBody(Object? data) {
    if (data is List<int>) {
      try {
        return jsonDecode(utf8.decode(data));
      } on FormatException {
        return null;
      }
    }
    return data;
  }
}
