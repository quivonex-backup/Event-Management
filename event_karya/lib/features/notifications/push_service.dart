import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/constants/app_config.dart';
import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/utils/json.dart';

final pushServiceProvider = Provider<PushService>(PushService.new);

/// Firebase push. It does nothing until the four Firebase values are passed
/// at build time, so the app also works without a Firebase project.
class PushService {
  PushService(this._ref);

  final Ref _ref;
  bool _ready = false;
  String? _scope;

  /// Called with the push data when the user taps a push.
  void Function(JsonMap data)? onOpen;

  /// Called when a push arrives while the app is open.
  void Function(String title, JsonMap data)? onMessage;

  Future<void> start() async {
    if (kIsWeb || !AppConfig.pushConfigured) return;
    try {
      await Firebase.initializeApp(
        options: const FirebaseOptions(
          apiKey: AppConfig.firebaseApiKey,
          appId: AppConfig.firebaseAppId,
          messagingSenderId: AppConfig.firebaseSenderId,
          projectId: AppConfig.firebaseProjectId,
        ),
      );
      final messaging = FirebaseMessaging.instance;
      // The backend sends pushes to FCM tokens, so the app must keep using
      // tokens instead of the newer installation ids.
      // ignore: deprecated_member_use
      messaging.onTokenRefresh.listen(_send);
      FirebaseMessaging.onMessage.listen(
        (message) => onMessage?.call(
          message.notification?.title ?? 'New notification',
          Map<String, dynamic>.from(message.data),
        ),
      );
      FirebaseMessaging.onMessageOpenedApp.listen(_open);
      _ready = true;
      final first = await messaging.getInitialMessage();
      if (first != null) _open(first);
    } on Object catch (error) {
      // Push is an extra: a wrong Firebase value must not stop the app.
      debugPrint('Push is off: $error');
    }
  }

  void _open(RemoteMessage message) =>
      onOpen?.call(Map<String, dynamic>.from(message.data));

  Future<void> register(String scope) async {
    _scope = scope;
    if (!_ready) return;
    try {
      final messaging = FirebaseMessaging.instance;
      final settings = await messaging.requestPermission();
      if (settings.authorizationStatus == AuthorizationStatus.denied) return;
      // ignore: deprecated_member_use
      final token = await messaging.getToken();
      if (token != null) await _send(token);
    } on Object catch (error) {
      debugPrint('Push registration failed: $error');
    }
  }

  Future<void> _send(String token) async {
    final scope = _scope;
    if (scope == null) return;
    try {
      await _ref
          .read(inboxRepositoryProvider(scope))
          .registerDevice(
            token,
            defaultTargetPlatform == TargetPlatform.iOS ? 'IOS' : 'ANDROID',
          );
    } on ApiException catch (error) {
      debugPrint('Push registration failed: $error');
    }
  }

  /// Must run before the login tokens are deleted.
  Future<void> unregister(String scope) async {
    _scope = null;
    if (!_ready) return;
    try {
      // ignore: deprecated_member_use
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) {
        await _ref.read(inboxRepositoryProvider(scope)).unregisterDevice(token);
      }
    } on Object catch (error) {
      debugPrint('Push sign-out failed: $error');
    }
  }
}
