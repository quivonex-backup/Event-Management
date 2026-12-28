import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/utils/validators.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import 'auth_controller.dart';
import 'auth_scaffold.dart';
import 'otp_field.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen>
    with FormErrors {
  bool _sent = false;
  final _email = TextEditingController();
  final _code = TextEditingController();
  final _password = TextEditingController();

  @override
  void dispose() {
    _email.dispose();
    _code.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final sent = await submitForm(
      () => ref.read(authRepositoryProvider).forgotPassword(_email.text.trim()),
    );
    if (sent && mounted) setState(() => _sent = true);
  }

  Future<void> _reset() async {
    final done = await submitForm(
      () => ref
          .read(authRepositoryProvider)
          .resetPassword(_email.text.trim(), _code.text, _password.text),
    );
    if (done && mounted) {
      showToast(context, 'Password changed. Sign in with the new one.');
      context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) => AuthScaffold(
    title: _sent ? 'Set a new password' : 'Forgot your password?',
    message: _sent
        ? 'If ${_email.text} has an account, a 6-digit code is on its way.'
        : 'Enter your email and we will send you a code.',
    children: [
      Form(
        key: formKey,
        child: Column(
          key: ValueKey(_sent),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: _sent
              ? [
                  OtpField(controller: _code, error: errors['otp']),
                  AppField(
                    controller: _password,
                    label: 'New password',
                    helper: 'At least 8 characters. Avoid common passwords.',
                    icon: Icons.lock_outline_rounded,
                    obscure: true,
                    autofill: const [AutofillHints.newPassword],
                    error: errors['new_password'],
                    action: TextInputAction.done,
                    validator: Validators.password,
                  ),
                  const SizedBox(height: 6),
                  BusyButton(label: 'Change password', onPressed: _reset),
                  const SizedBox(height: 8),
                  ResendButton(
                    onResend: () async {
                      final sent = await runAction(
                        context,
                        () => ref
                            .read(authRepositoryProvider)
                            .forgotPassword(_email.text.trim()),
                        success: 'A new code is on its way.',
                      );
                      return sent ? 60 : null;
                    },
                  ),
                ]
              : [
                  AppField(
                    controller: _email,
                    label: 'Email',
                    icon: Icons.mail_outline_rounded,
                    keyboard: TextInputType.emailAddress,
                    autofill: const [AutofillHints.email],
                    error: errors['email'],
                    action: TextInputAction.done,
                    onSubmitted: (_) => _send(),
                    validator: Validators.email,
                  ),
                  const SizedBox(height: 6),
                  BusyButton(label: 'Send code', onPressed: _send),
                ],
        ),
      ),
    ],
  );
}

class ChangePasswordScreen extends ConsumerStatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  ConsumerState<ChangePasswordScreen> createState() =>
      _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends ConsumerState<ChangePasswordScreen>
    with FormErrors {
  final _old = TextEditingController();
  final _next = TextEditingController();
  final _again = TextEditingController();

  @override
  void dispose() {
    _old.dispose();
    _next.dispose();
    _again.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final messenger = ScaffoldMessenger.of(context);
    final done = await submitForm(
      () =>
          ref.read(authProvider.notifier).changePassword(_old.text, _next.text),
    );
    if (done) {
      messenger.showSnackBar(
        const SnackBar(
          content: Text('Password changed. Please sign in again.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Change password')),
    body: SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: PageWidth(
        max: 480,
        child: Form(
          key: formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Notice(
                'You will be signed out on all devices after the change.',
              ),
              const SizedBox(height: 20),
              AppField(
                controller: _old,
                label: 'Current password',
                obscure: true,
                autofill: const [AutofillHints.password],
                error: errors['old_password'],
                validator: (value) => (value ?? '').isEmpty
                    ? 'Enter your current password.'
                    : null,
              ),
              AppField(
                controller: _next,
                label: 'New password',
                helper: 'At least 8 characters. Avoid common passwords.',
                obscure: true,
                autofill: const [AutofillHints.newPassword],
                error: errors['new_password'],
                validator: (value) =>
                    Validators.password(value) ??
                    (value == _old.text
                        ? 'Choose a password that is different from the old one.'
                        : null),
              ),
              AppField(
                controller: _again,
                label: 'New password again',
                obscure: true,
                action: TextInputAction.done,
                validator: (value) => (value ?? '').isEmpty
                    ? 'Enter the new password again.'
                    : value == _next.text
                    ? null
                    : 'The passwords do not match.',
              ),
              const SizedBox(height: 6),
              BusyButton(label: 'Change password', onPressed: _save),
            ],
          ),
        ),
      ),
    ),
  );
}

/// For old accounts whose email was never checked.
class VerifyEmailScreen extends ConsumerStatefulWidget {
  const VerifyEmailScreen({super.key});

  @override
  ConsumerState<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends ConsumerState<VerifyEmailScreen>
    with FormErrors {
  final _code = TextEditingController();
  bool _sent = false;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<bool> _send() async {
    final sent = await runAction(
      context,
      ref.read(authRepositoryProvider).sendVerifyCode,
      success: 'We sent a code to your email.',
    );
    if (sent && mounted) setState(() => _sent = true);
    return sent;
  }

  Future<void> _verify() async {
    final done = await submitForm(() async {
      final user = await ref
          .read(authRepositoryProvider)
          .verifyEmail(_code.text);
      ref.read(authProvider.notifier).setUser(user);
    });
    if (done && mounted) {
      showToast(context, 'Your email is verified.');
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final email = ref.watch(authProvider).user?.email ?? '';
    return AuthScaffold(
      title: 'Verify your email',
      message: _sent
          ? 'Enter the code we sent to $email.'
          : 'We will send a 6-digit code to $email.',
      children: [
        Form(
          key: formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: _sent
                ? [
                    OtpField(controller: _code, error: errors['otp']),
                    BusyButton(label: 'Verify', onPressed: _verify),
                    ResendButton(
                      onResend: () async => await _send() ? 60 : null,
                    ),
                  ]
                : [BusyButton(label: 'Send code', onPressed: _send)],
          ),
        ),
      ],
    );
  }
}
