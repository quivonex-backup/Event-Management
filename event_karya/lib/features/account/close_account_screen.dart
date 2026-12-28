import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/repositories/account_control_repository.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../authentication/auth_controller.dart';
import '../authentication/otp_field.dart';

/// Deactivates the account, or deletes it after a week. Both are confirmed
/// with a code sent by email.
class CloseAccountScreen extends ConsumerStatefulWidget {
  const CloseAccountScreen({super.key, required this.delete});

  final bool delete;

  @override
  ConsumerState<CloseAccountScreen> createState() => _CloseAccountScreenState();
}

class _CloseAccountScreenState extends ConsumerState<CloseAccountScreen>
    with FormErrors {
  final _code = TextEditingController();
  bool _sent = false;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _request() {
    final account = ref.read(accountControlProvider);
    return widget.delete
        ? account.sendDeleteCode()
        : account.sendDeactivateCode();
  }

  Future<void> _send() async {
    if (await runAction(context, _request) && mounted) {
      setState(() => _sent = true);
    }
  }

  Future<void> _confirm() async {
    final auth = ref.read(authProvider.notifier);
    DateTime? date;
    final done = await submitForm(() async {
      final account = ref.read(accountControlProvider);
      if (widget.delete) {
        date = await account.delete(_code.text);
      } else {
        await account.deactivate(_code.text);
      }
    });
    if (!done || !mounted) return;
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(
          widget.delete ? 'Deletion is planned' : 'Account deactivated',
        ),
        content: Text(
          widget.delete
              ? 'Your account is closed now and will be deleted for good '
                    '${date == null ? 'in 7 days' : 'on ${day(date)}'}. Sign '
                    'in before then to keep it.'
              : 'Sign in at any time to activate it again.',
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Done'),
          ),
        ],
      ),
    );
    await auth.logout();
  }

  @override
  Widget build(BuildContext context) {
    final email = ref.watch(authProvider).user?.email ?? '';
    final points = widget.delete
        ? const [
            'Your account closes right away and nobody can see it.',
            'You have 7 days to change your mind. Just sign in again.',
            'After 7 days your account and your data are deleted for good.',
            'Cancel open event requests and finish running jobs first.',
          ]
        : const [
            'You are signed out on every device.',
            'Customers and suppliers cannot reach you while it is closed.',
            'Nothing is deleted. Sign in again to activate it.',
          ];
    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.delete ? 'Delete my account' : 'Deactivate my account',
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: PageWidth(
          max: 560,
          child: Form(
            key: formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('What happens', style: context.text.headlineSmall),
                const SizedBox(height: 12),
                for (final point in points)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          Icons.check_rounded,
                          size: 20,
                          color: context.colors.muted,
                        ),
                        const SizedBox(width: 10),
                        Expanded(child: Text(point)),
                      ],
                    ),
                  ),
                const SizedBox(height: 14),
                if (_sent) ...[
                  Text('Enter the code we sent to $email.'),
                  const SizedBox(height: 14),
                  OtpField(controller: _code, error: errors['otp']),
                  BusyButton(
                    label: widget.delete
                        ? 'Delete my account'
                        : 'Deactivate my account',
                    danger: true,
                    onPressed: _confirm,
                  ),
                  const SizedBox(height: 8),
                  ResendButton(
                    onResend: () async =>
                        await runAction(
                          context,
                          _request,
                          success: 'A new code is on its way.',
                        )
                        ? 60
                        : null,
                  ),
                ] else
                  BusyButton(
                    label: 'Send code to my email',
                    danger: true,
                    onPressed: _send,
                  ),
                if (widget.delete) ...[
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed: () => context.push('/delete-account/request'),
                    child: const Text('Ask our team to do it instead'),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
