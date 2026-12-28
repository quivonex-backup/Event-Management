import 'dart:convert';
import 'dart:io';

import 'package:event_karya/core/exceptions/api_exception.dart';
import 'package:event_karya/core/network/api_client.dart';
import 'package:event_karya/core/storage/session_store.dart';
import 'package:flutter_test/flutter_test.dart';

/// A tiny server that accepts only the newest access token.
class _Server {
  late final HttpServer _http;
  String access = 'new';
  String refresh = 'r1';
  int refreshes = 0;
  bool refuseRefresh = false;
  final seen = <String, String?>{};

  Future<String> start() async {
    _http = await HttpServer.bind('127.0.0.1', 0);
    _http.listen((request) async {
      final path = request.uri.path;
      final body = await utf8.decodeStream(request);
      final auth = request.headers.value('authorization');
      seen[path] = auth;
      var status = 200;
      Object answer = {'ok': true};
      if (path.endsWith('auth/token/refresh/')) {
        refreshes++;
        final sent = (jsonDecode(body) as Map)['refresh'];
        if (refuseRefresh || sent != refresh) {
          status = 401;
          answer = {'message': 'Token is invalid'};
        } else {
          refresh = 'r${refreshes + 1}';
          answer = {'access': access, 'refresh': refresh};
        }
      } else if (path.endsWith('bad/')) {
        status = 400;
        answer = {
          'message': 'Please correct the errors.',
          'errors': {
            'email': ['Already used.'],
          },
        };
      } else if (!path.contains('/catalog/') && auth != 'Bearer $access') {
        status = 401;
        answer = {'message': 'Expired'};
      }
      request.response
        ..statusCode = status
        ..headers.contentType = ContentType.json
        ..write(jsonEncode(answer));
      await request.response.close();
    });
    return 'http://127.0.0.1:${_http.port}/api/v1';
  }

  Future<void> stop() => _http.close(force: true);
}

void main() {
  late _Server server;
  late ApiClient api;
  late MemorySessionStore store;

  setUp(() async {
    server = _Server();
    store = MemorySessionStore()
      ..tokens = const SessionTokens(access: 'old', refresh: 'r1');
    api = ApiClient(store: store, baseUrl: await server.start());
    await api.restore();
  });
  tearDown(() => server.stop());

  test(
    'renews an expired token once for many calls and repeats them',
    () async {
      final answers = await Future.wait([
        for (var i = 0; i < 6; i++) api.getMap('me/$i/'),
      ]);
      expect(answers.every((a) => a['ok'] == true), isTrue);
      expect(server.refreshes, 1);
      expect(store.tokens!.access, 'new');
      expect(store.tokens!.refresh, 'r2');
    },
  );

  test('ends the session when the refresh token is refused', () async {
    server.refuseRefresh = true;
    var ended = 0;
    api.onSessionExpired = () => ended++;
    await expectLater(
      api.getMap('me/'),
      throwsA(
        isA<ApiException>().having((e) => e.isUnauthorized, 'is 401', isTrue),
      ),
    );
    expect(ended, 1);
    expect(store.tokens, isNull);
  });

  test('keeps the session when the connection is lost', () async {
    await server.stop();
    await expectLater(
      api.getMap('me/'),
      throwsA(isA<ApiException>().having((e) => e.isNetwork, 'offline', true)),
    );
    expect(store.tokens, isNotNull);
  });

  test('sends no token to public endpoints', () async {
    await api.getMap('catalog/states/');
    expect(server.seen['/api/v1/catalog/states/'], isNull);
  });

  test('reads the backend error format', () async {
    try {
      await api.post('bad/');
      fail('must throw');
    } on ApiException catch (error) {
      expect(error.message, 'Please correct the errors.');
      expect(error.fields, {'email': 'Already used.'});
    }
  });
}
