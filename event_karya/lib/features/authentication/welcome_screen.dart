import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import 'auth_controller.dart';

/// Whether the user accepted the terms on this device.
final termsProvider = NotifierProvider<TermsController, bool>(
  TermsController.new,
);

class TermsController extends Notifier<bool> {
  @override
  bool build() =>
      ref.read(prefsProvider).getBool(PrefKeys.termsAccepted) ?? false;

  void accept() {
    ref.read(prefsProvider).setBool(PrefKeys.termsAccepted, true);
    state = true;
  }
}

class SplashScreen extends ConsumerWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final failure = ref.watch(authProvider.select((auth) => auth.bootError));
    return Scaffold(
      body: Center(
        child: failure != null
            ? Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  EmptyState(
                    icon: Icons.wifi_off_rounded,
                    title: 'Could not connect',
                    message: failure,
                    actionLabel: 'Try again',
                    onAction: ref.read(authProvider.notifier).start,
                  ),
                  TextButton(
                    onPressed: () => context.push('/settings'),
                    child: const Text('Settings'),
                  ),
                ],
              )
            : const BrandMark(size: 96),
      ),
    );
  }
}

/// First start: the promise of the app and the terms.
class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final link = context.text.bodySmall?.copyWith(color: Colors.white70);
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: const Color(0xFF1B0D16),
        body: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              'assets/images/auth.jpg',
              fit: BoxFit.cover,
              alignment: Alignment.topCenter,
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  stops: [0, .4, .75, 1],
                  colors: [
                    Color(0x661B0D16),
                    Color(0x001B0D16),
                    Color(0xE61B0D16),
                    Color(0xFF1B0D16),
                  ],
                ),
              ),
            ),
            SafeArea(
              child: LayoutBuilder(
                builder: (context, box) => SingleChildScrollView(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(minHeight: box.maxHeight),
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const BrandMark(size: 52),
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 460),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const SizedBox(height: 220),
                                const Text.rich(
                                  TextSpan(
                                    text: 'Make it\n',
                                    children: [
                                      TextSpan(
                                        text: 'your celebration.',
                                        style: TextStyle(
                                          fontStyle: FontStyle.italic,
                                          color: Color(0xFFFFA9C8),
                                        ),
                                      ),
                                    ],
                                  ),
                                  style: TextStyle(
                                    fontFamily: AppTheme.serif,
                                    fontSize: 42,
                                    height: 1.08,
                                    letterSpacing: -.6,
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(height: 14),
                                Text(
                                  'Find venues, caterers, photographers and '
                                  'more. Send one plan and get quotes back.',
                                  style: context.text.bodyLarge?.copyWith(
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(height: 28),
                                SizedBox(
                                  width: double.infinity,
                                  child: FilledButton(
                                    style: FilledButton.styleFrom(
                                      backgroundColor: Colors.white,
                                      foregroundColor: const Color(0xFF7A143E),
                                    ),
                                    onPressed: ref
                                        .read(termsProvider.notifier)
                                        .accept,
                                    child: const Text('Agree and continue'),
                                  ),
                                ),
                                const SizedBox(height: 10),
                                Text(
                                  'By continuing you accept these documents:',
                                  style: link,
                                ),
                                Wrap(
                                  children: [
                                    for (final (page, label) in const [
                                      ('terms', 'Terms and Conditions'),
                                      ('privacy', 'Privacy Policy'),
                                    ])
                                      TextButton(
                                        style: TextButton.styleFrom(
                                          foregroundColor: Colors.white,
                                          padding: const EdgeInsets.only(
                                            right: 20,
                                          ),
                                        ),
                                        onPressed: () =>
                                            context.push('/legal/$page'),
                                        child: Text(
                                          label,
                                          style: const TextStyle(
                                            decoration:
                                                TextDecoration.underline,
                                            decorationColor: Colors.white,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
