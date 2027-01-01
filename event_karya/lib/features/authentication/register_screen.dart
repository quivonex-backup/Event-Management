import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/utils/validators.dart';
import '../../data/requests/account_requests.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../customer/home/welcome_card.dart';
import 'auth_controller.dart';
import 'auth_scaffold.dart';
import 'otp_field.dart';

/// Sign-up in three steps: email, code, details.
class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen>
    with FormErrors {
  int _step = 0;
  int _wait = 60;

  /// Works once, for 30 minutes. Never stored on the device.
  String _otpToken = '';
  final _email = TextEditingController();
  final _code = TextEditingController();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();

  @override
  void dispose() {
    for (final field in [_email, _code, _name, _phone, _password]) {
      field.dispose();
    }
    super.dispose();
  }

  Future<void> _sendCode() async {
    final repository = ref.read(authRepositoryProvider);
    final sent = await submitForm(
      () async => _wait = await repository.sendRegisterCode(_email.text.trim()),
    );
    if (sent && mounted) {
      setState(() {
        _step = 1;
        _code.clear();
      });
    }
  }

  Future<int?> _resend() async {
    int? wait;
    await runAction(
      context,
      () async => wait = await ref
          .read(authRepositoryProvider)
          .sendRegisterCode(_email.text.trim()),
      success: 'A new code is on its way.',
    );
    return wait;
  }

  Future<void> _verify() async {
    final verified = await submitForm(
      () async => _otpToken = await ref
          .read(authRepositoryProvider)
          .verifyRegisterCode(_email.text.trim(), _code.text),
    );
    if (verified && mounted) setState(() => _step = 2);
  }

  Future<void> _register() async {
    final account = RegisterRequest(
      email: _email.text.trim(),
      password: _password.text,
      otpToken: _otpToken,
      fullName: _name.text.trim(),
      phone: _phone.text.replaceAll(RegExp(r'[\s-]'), ''),
    );
    final created = await submitForm(() async {
      try {
        await ref.read(authRepositoryProvider).register(account);
      } on ApiException catch (error) {
        // The proof of the email ran out: start again with a new code.
        if (error.fields.containsKey('otp_token') && mounted) {
          setState(() => _step = 0);
        }
        rethrow;
      }
    });
    if (!created || !mounted) return;
    ref.read(welcomeProvider.notifier).show();
    final auth = ref.read(authProvider.notifier);
    final signedIn = await runAction(context, () => auth.firstLogin(account));
    if (!signedIn && mounted) context.pushReplacement('/login');
  }

  @override
  Widget build(BuildContext context) {
    final (title, message) = switch (_step) {
      0 => (
        'Create your account',
        'One account to plan events. You can add your business later.',
      ),
      1 => ('Check your email', 'Enter the code we sent to ${_email.text}.'),
      _ => ('Almost done', 'Your email is verified. Tell us who you are.'),
    };
    return PopScope(
      canPop: _step == 0,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) setState(() => _step = 0);
      },
      child: AuthScaffold(
        title: title,
        message: message,
        children: [
          Form(
            key: formKey,
            child: Column(
              key: ValueKey(_step),
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: switch (_step) {
                0 => [
                  AppField(
                    controller: _email,
                    label: 'Email',
                    icon: Icons.mail_outline_rounded,
                    keyboard: TextInputType.emailAddress,
                    autofill: const [AutofillHints.email],
                    error: errors['email'],
                    action: TextInputAction.done,
                    onSubmitted: (_) => _sendCode(),
                    validator: Validators.email,
                  ),
                  const SizedBox(height: 6),
                  BusyButton(label: 'Send code', onPressed: _sendCode),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: () => context.pushReplacement('/login'),
                    child: const Text('I already have an account'),
                  ),
                ],
                1 => [
                  OtpField(controller: _code, error: errors['otp']),
                  const SizedBox(height: 6),
                  BusyButton(label: 'Verify email', onPressed: _verify),
                  const SizedBox(height: 8),
                  ResendButton(onResend: _resend, initialSeconds: _wait),
                  TextButton(
                    onPressed: () => setState(() => _step = 0),
                    child: const Text('Use another email'),
                  ),
                ],
                _ => [
                  AppField(
                    controller: _name,
                    label: 'Full name',
                    icon: Icons.person_outline_rounded,
                    capital: TextCapitalization.words,
                    autofill: const [AutofillHints.name],
                    error: errors['full_name'],
                    maxLength: 150,
                    validator: (value) =>
                        Validators.personName(value, label: 'Your name'),
                  ),
                  AppField(
                    controller: _phone,
                    label: 'Phone number',
                    hint: '+91 98765 43210',
                    icon: Icons.phone_outlined,
                    keyboard: TextInputType.phone,
                    autofill: const [AutofillHints.telephoneNumber],
                    error: errors['phone'],
                    validator: Validators.phone,
                  ),
                  AppField(
                    controller: _password,
                    label: 'Password',
                    helper: 'At least 8 characters. Avoid common passwords.',
                    icon: Icons.lock_outline_rounded,
                    obscure: true,
                    autofill: const [AutofillHints.newPassword],
                    error: errors['password'],
                    action: TextInputAction.done,
                    onSubmitted: (_) => _register(),
                    validator: Validators.password,
                  ),
                  const SizedBox(height: 6),
                  BusyButton(label: 'Create account', onPressed: _register),
                ],
              },
            ),
          ),
        ],
      ),
    );
  }
}
