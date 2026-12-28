import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/utils/validators.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import 'auth_controller.dart';
import 'auth_scaffold.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _failure;
  bool _deactivated = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    FocusScope.of(context).unfocus();
    setState(() {
      _failure = null;
      _deactivated = false;
    });
    if (!_form.currentState!.validate()) return;
    try {
      // The router moves on by itself once the user is signed in.
      await ref
          .read(authProvider.notifier)
          .login(_email.text.trim(), _password.text);
      TextInput.finishAutofillContext();
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _failure = error.message;
        // Only a deactivated account gets this answer to a right password.
        _deactivated = error.statusCode == 403;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final from = GoRouterState.of(context).uri.queryParameters['from'];
    return AuthScaffold(
      title: 'Welcome back',
      message: 'Sign in to plan your event or manage your business.',
      children: [
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_failure != null) ...[
                Notice(
                  _failure!,
                  tone: _deactivated ? Tone.warning : Tone.error,
                  actionLabel: _deactivated ? 'Activate my account' : null,
                  onAction: _deactivated
                      ? () => context.push(
                          '/activate-account',
                          extra: _email.text.trim(),
                        )
                      : null,
                ),
                const SizedBox(height: 16),
              ],
              AppField(
                key: const Key('login_email'),
                controller: _email,
                label: 'Email',
                icon: Icons.mail_outline_rounded,
                keyboard: TextInputType.emailAddress,
                autofill: const [AutofillHints.username, AutofillHints.email],
                validator: Validators.email,
              ),
              AppField(
                key: const Key('login_password'),
                controller: _password,
                label: 'Password',
                icon: Icons.lock_outline_rounded,
                obscure: true,
                autofill: const [AutofillHints.password],
                action: TextInputAction.done,
                onSubmitted: (_) => _login(),
                validator: (value) =>
                    (value ?? '').isEmpty ? 'Enter your password.' : null,
              ),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () => context.push('/forgot'),
                  child: const Text('Forgot password?'),
                ),
              ),
              const SizedBox(height: 8),
              BusyButton(label: 'Sign in', onPressed: _login),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Wrap(
          alignment: WrapAlignment.center,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            const Text('New to Event Karya?'),
            TextButton(
              onPressed: () => context.pushReplacement(
                Uri(
                  path: '/register',
                  queryParameters: from == null ? null : {'from': from},
                ).toString(),
              ),
              child: const Text('Create an account'),
            ),
          ],
        ),
      ],
    );
  }
}
