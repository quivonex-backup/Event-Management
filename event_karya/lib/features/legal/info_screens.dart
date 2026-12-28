import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_config.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/components/device_actions.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../authentication/auth_controller.dart';
import 'legal_text.dart';

class LegalScreen extends StatelessWidget {
  const LegalScreen({super.key, required this.page});

  final String page;

  @override
  Widget build(BuildContext context) {
    final policy = page == 'privacy' ? privacyPolicy : termsPolicy;
    return Scaffold(
      appBar: AppBar(title: Text(policy.title)),
      body: SelectionArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 48),
          children: [
            PageWidth(
              max: 680,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(policy.summary, style: context.text.bodyLarge),
                  const SizedBox(height: 6),
                  Text('Updated $legalUpdated', style: context.text.bodySmall),
                  for (final (title, paragraphs) in policy.sections) ...[
                    const SizedBox(height: 28),
                    Text(title, style: context.text.titleLarge),
                    for (final text in paragraphs)
                      Padding(
                        padding: const EdgeInsets.only(top: 10),
                        child: Text(text),
                      ),
                  ],
                  const SizedBox(height: 28),
                  Text('Contact support', style: context.text.titleLarge),
                  const SizedBox(height: 10),
                  TextButton.icon(
                    onPressed: () => sendEmail(context, AppConfig.supportEmail),
                    icon: const Icon(Icons.mail_outline_rounded),
                    label: const Text(AppConfig.supportEmail),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ContactScreen extends ConsumerWidget {
  const ContactScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final signedIn = ref.watch(authProvider).isSignedIn;
    return Scaffold(
      appBar: AppBar(title: const Text('Contact us')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          PageWidth(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Planning an event or managing your business? '
                  'Tell us where you need help.',
                  style: context.text.bodyLarge,
                ),
                const SizedBox(height: 20),
                Card(
                  child: Column(
                    children: [
                      ListTile(
                        leading: const Icon(Icons.forum_outlined),
                        title: const Text('Write to our team'),
                        subtitle: Text(
                          signedIn
                              ? 'Open a ticket and follow the answers here'
                              : 'Sign in to open a ticket',
                        ),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push('/tickets/new'),
                      ),
                      const Divider(),
                      ListTile(
                        leading: const Icon(Icons.mail_outline_rounded),
                        title: const Text(AppConfig.supportEmail),
                        subtitle: const Text('Email'),
                        onTap: () => sendEmail(context, AppConfig.supportEmail),
                      ),
                      const Divider(),
                      ListTile(
                        leading: const Icon(Icons.phone_outlined),
                        title: const Text(AppConfig.supportPhone),
                        subtitle: const Text('Phone'),
                        onTap: () => callPhone(context, AppConfig.supportPhone),
                      ),
                      const Divider(),
                      const ListTile(
                        leading: Icon(Icons.schedule_rounded),
                        title: Text('Mon to Sat, 9:00 AM to 7:00 PM'),
                        subtitle: Text('We usually reply within a few hours'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  'Never share passwords, one-time codes or card numbers.',
                  style: context.text.bodySmall,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  static const _steps = [
    (
      'Pick your city',
      'Choose the state and city for your event. Every vendor list follows it.',
    ),
    (
      'Browse and shortlist',
      'Look through venues, photographers, decorators, caterers and more. '
          'Save the ones you like.',
    ),
    (
      'Send one event plan',
      'Share your date, guest count and budget once, with your choices in '
          'order.',
    ),
    (
      'Get answers and decide',
      'Replies and quotes come back to My events, where you accept or move on.',
    ),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('About Event Karya')),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 40),
      children: [
        PageWidth(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: AspectRatio(
                  aspectRatio: 16 / 9,
                  child: Image.asset(
                    'assets/images/ev_palace.jpg',
                    width: double.infinity,
                    fit: BoxFit.cover,
                  ),
                ),
              ),
              const SizedBox(height: 20),
              Text(
                'Events planned in one place',
                style: context.text.headlineMedium,
              ),
              const SizedBox(height: 8),
              const Text(
                'From a small ceremony to a multi-day wedding, Event Karya '
                'connects people planning an event with suppliers who know '
                'how events here are done.',
              ),
              for (final (index, (title, body)) in _steps.indexed)
                Padding(
                  padding: const EdgeInsets.only(top: 22),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CircleAvatar(
                        radius: 17,
                        backgroundColor: context.scheme.primaryContainer,
                        child: Text(
                          '${index + 1}',
                          style: context.text.titleSmall?.copyWith(
                            color: context.scheme.primary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(title, style: context.text.titleMedium),
                            const SizedBox(height: 2),
                            Text(body),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 28),
              const SupplierInvite(),
            ],
          ),
        ),
      ],
    ),
  );
}

class SupplierInvite extends StatelessWidget {
  const SupplierInvite({super.key});

  @override
  Widget build(BuildContext context) => AppCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('For suppliers', style: context.text.titleMedium),
        const SizedBox(height: 6),
        const Text(
          'Show your work in a listing, get leads from people planning events '
          'near you, and reply with quotes.',
        ),
        const SizedBox(height: 8),
        TextButton(
          style: TextButton.styleFrom(padding: EdgeInsets.zero),
          onPressed: () => context.push('/plans'),
          child: const Text('See supplier plans'),
        ),
      ],
    ),
  );
}
