import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/validators.dart';

class OtpField extends StatefulWidget {
  const OtpField({
    super.key,
    required this.controller,
    this.error,
    this.onDone,
  });

  final TextEditingController controller;
  final String? error;
  final VoidCallback? onDone;

  @override
  State<OtpField> createState() => _OtpFieldState();
}

class _OtpFieldState extends State<OtpField> {
  late String? _serverError = widget.error;

  @override
  void didUpdateWidget(OtpField old) {
    super.didUpdateWidget(old);
    if (old.error != widget.error) _serverError = widget.error;
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: TextFormField(
      controller: widget.controller,
      keyboardType: TextInputType.number,
      autofillHints: const [AutofillHints.oneTimeCode],
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(6),
      ],
      textAlign: TextAlign.center,
      style: context.text.headlineMedium?.copyWith(
        letterSpacing: 12,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
      autovalidateMode: AutovalidateMode.onUserInteractionIfError,
      validator: Validators.otp,
      decoration: InputDecoration(
        hintText: '••••••',
        errorText: _serverError,
        semanticCounterText: '',
      ),
      onChanged: (value) {
        if (_serverError != null) setState(() => _serverError = null);
        if (value.length == 6) widget.onDone?.call();
      },
    ),
  );
}

/// "Send a new code" with the waiting time the backend asks for.
class ResendButton extends StatefulWidget {
  const ResendButton({
    super.key,
    required this.onResend,
    this.initialSeconds = 60,
  });

  /// Returns the seconds to wait before the next code, or null on failure.
  final Future<int?> Function() onResend;
  final int initialSeconds;

  @override
  State<ResendButton> createState() => _ResendButtonState();
}

class _ResendButtonState extends State<ResendButton> {
  late int _left = widget.initialSeconds;
  late final Timer _timer;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_left > 0) setState(() => _left--);
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextButton(
    onPressed: _left > 0 || _busy
        ? null
        : () async {
            setState(() => _busy = true);
            final wait = await widget.onResend();
            if (mounted) {
              setState(() {
                _busy = false;
                _left = wait ?? 0;
              });
            }
          },
    child: Text(_left > 0 ? 'New code in $_left s' : 'Send a new code'),
  );
}
