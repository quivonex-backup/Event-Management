import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'core/constants/app_config.dart';
import 'core/providers.dart';
import 'core/routes/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/account/theme_mode.dart';
import 'features/authentication/auth_controller.dart';
import 'features/notifications/notification_links.dart';
import 'features/notifications/push_service.dart';
import 'shared/widgets/feedback.dart';

class EventKaryaApp extends ConsumerStatefulWidget {
  const EventKaryaApp({super.key});

  @override
  ConsumerState<EventKaryaApp> createState() => _EventKaryaAppState();
}

class _EventKaryaAppState extends ConsumerState<EventKaryaApp> {
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(
      onResume: () => ref.changed(Topic.notifications),
    );
    unawaited(_start());
  }

  Future<void> _start() async {
    final push = ref.read(pushServiceProvider)
      ..onOpen = (data) {
        final link = notificationLink(ref.read(authProvider).side, data);
        if (link != null) unawaited(ref.read(routerProvider).push(link));
      }
      ..onMessage = (title, _) {
        ref.changed(Topic.notifications);
        final context = rootNavigatorKey.currentContext;
        if (context != null && context.mounted) showToast(context, title);
      };
    await push.start();
    await ref.read(authProvider.notifier).start();
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final side = ref.watch(authProvider.select((auth) => auth.side));
    return MaterialApp.router(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.of(side, Brightness.light),
      darkTheme: AppTheme.of(side, Brightness.dark),
      themeMode: ref.watch(themeModeProvider),
      routerConfig: ref.watch(routerProvider),
      builder: (context, child) =>
          MediaQuery.withClampedTextScaling(maxScaleFactor: 1.6, child: child!),
    );
  }
}
