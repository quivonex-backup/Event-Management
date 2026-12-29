import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class SessionTokens {
  const SessionTokens({required this.access, required this.refresh});

  final String access;
  final String refresh;
}

/// Where the login tokens live.
abstract interface class SessionStore {
  Future<SessionTokens?> read();
  Future<void> write(SessionTokens tokens);
  Future<void> clear();
}

/// Tokens in Android Keystore backed storage or the iOS Keychain. Both tokens
/// share one entry, so a crash can never leave a mismatched pair.
class SecureSessionStore implements SessionStore {
  const SecureSessionStore([this._storage = const FlutterSecureStorage()]);

  static const _key = 'session_tokens';
  final FlutterSecureStorage _storage;

  @override
  Future<SessionTokens?> read() async {
    try {
      final saved = await _storage.read(key: _key);
      if (saved == null) return null;
      final data = jsonDecode(saved) as Map<String, dynamic>;
      return SessionTokens(
        access: data['access'] as String,
        refresh: data['refresh'] as String,
      );
    } on Object {
      // An unreadable entry (restored backup, reset keystore) means signed out.
      await clear();
      return null;
    }
  }

  @override
  Future<void> write(SessionTokens tokens) => _storage.write(
    key: _key,
    value: jsonEncode({'access': tokens.access, 'refresh': tokens.refresh}),
  );

  @override
  Future<void> clear() => _storage.delete(key: _key);
}

/// Keeps tokens in memory only. Used by tests.
class MemorySessionStore implements SessionStore {
  SessionTokens? tokens;

  @override
  Future<SessionTokens?> read() async => tokens;
  @override
  Future<void> write(SessionTokens value) async => tokens = value;
  @override
  Future<void> clear() async => tokens = null;
}
