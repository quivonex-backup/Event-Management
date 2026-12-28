import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/common.dart';

/// True after signing up, until the user closes the welcome card.
final welcomeProvider = NotifierProvider<WelcomeController, bool>(
  WelcomeController.new,
);

class WelcomeController extends Notifier<bool> {
  static const _key = 'show_welcome';

  @override
  bool build() => ref.watch(prefsProvider).getBool(_key) ?? false;

  void show() => _set(true);
  void close() => _set(false);

  void _set(bool value) {
    unawaited(ref.read(prefsProvider).setBool(_key, value));
    state = value;
  }
}

/// First steps for a new account.
class WelcomeCard extends ConsumerWidget {
  const WelcomeCard({super.key});

  static const _steps = [
    ('Complete your profile', 'Name, phone number and city', '/profile'),
    ('Plan an event', 'Choose services or a package', '/plan'),
    ('Offer your services', 'Apply as a supplier', '/become-supplier'),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(welcomeProvider)) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: AppCard(
        padding: const EdgeInsets.fromLTRB(0, 12, 0, 6),
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.only(left: 16, right: 4),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      'Welcome to Event Karya',
                      style: context.text.titleLarge,
                    ),
                  ),
                  IconButton(
                    tooltip: 'Close',
                    onPressed: ref.read(welcomeProvider.notifier).close,
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
            ),
            for (final (index, (title, text, path)) in _steps.indexed)
              ListTile(
                leading: CircleAvatar(radius: 16, child: Text('${index + 1}')),
                title: Text(title),
                subtitle: Text(text),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => path == '/plan'
                    ? context.go(path)
                    : unawaited(context.push(path)),
              ),
          ],
        ),
      ),
    );
  }
}
