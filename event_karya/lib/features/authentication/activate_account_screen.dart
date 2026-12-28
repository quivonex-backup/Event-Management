import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/utils/validators.dart';
import '../../data/repositories/account_control_repository.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import 'auth_controller.dart';
import 'auth_scaffold.dart';
import 'otp_field.dart';

/// Opens a deactivated account again with a code sent by email. It also stops
/// a planned deletion.
class ActivateAccountScreen extends ConsumerStatefulWidget {
  const ActivateAccountScreen({super.key, this.email});

  final String? email;

  @override
  ConsumerState<ActivateAccountScreen> createState() =>
      _ActivateAccountScreenState();
}

class _ActivateAccountScreenState extends ConsumerState<ActivateAccountScreen>
    with FormErrors {
  late final _email = TextEditingController(text: widget.email);
  final _password = TextEditingController();
  final _code = TextEditingController();
  bool _sent = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _request() => ref
      .read(accountControlProvider)
      .sendActivateCode(_email.text.trim(), _password.text);

  Future<void> _send() async {
    if (await submitForm(_request) && mounted) setState(() => _sent = true);
  }

  Future<void> _activate() async {
    final email = _email.text.trim();
    // The router leaves this page by itself once the user is signed in.
    await submitForm(() async {
      await ref
          .read(accountControlProvider)
          .activate(email, _password.text, _code.text);
      await ref.read(authProvider.notifier).login(email, _password.text);
    });
  }

  @override
  Widget build(BuildContext context) => AuthScaffold(
    title: _sent ? 'Check your email' : 'Activate your account',
    message: _sent
        ? 'Enter the code we sent to ${_email.text.trim()}.'
        : 'Your events, listings and messages are still here. Sign in and '
              'confirm with a code.',
    children: [
      Form(
        key: formKey,
        child: Column(
          key: ValueKey(_sent),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: _sent
              ? [
                  OtpField(controller: _code, error: errors['otp']),
                  const SizedBox(height: 6),
                  BusyButton(
                    label: 'Activate and sign in',
                    onPressed: _activate,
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
                  TextButton(
                    onPressed: () => setState(() => _sent = false),
                    child: const Text('Use another email'),
                  ),
                ]
              : [
                  AppField(
                    controller: _email,
                    label: 'Email',
                    icon: Icons.mail_outline_rounded,
                    keyboard: TextInputType.emailAddress,
                    autofill: const [AutofillHints.username],
                    error: errors['email'],
                    validator: Validators.email,
                  ),
                  AppField(
                    controller: _password,
                    label: 'Password',
                    icon: Icons.lock_outline_rounded,
                    obscure: true,
                    autofill: const [AutofillHints.password],
                    error: errors['password'],
                    action: TextInputAction.done,
                    onSubmitted: (_) => _send(),
                    validator: (value) =>
                        (value ?? '').isEmpty ? 'Enter your password.' : null,
                  ),
                  const SizedBox(height: 6),
                  BusyButton(label: 'Send code', onPressed: _send),
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed: () => context.go('/login'),
                    child: const Text('Back to sign in'),
                  ),
                ],
        ),
      ),
    ],
  );
}
