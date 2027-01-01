import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import 'feedback.dart';

/// A filled button that blocks double taps and shows progress while its
/// action runs.
class BusyButton extends StatefulWidget {
  const BusyButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.outlined = false,
    this.danger = false,
    this.expand = true,
  });

  final String label;
  final Future<void> Function()? onPressed;
  final IconData? icon;
  final bool outlined;
  final bool danger;
  final bool expand;

  @override
  State<BusyButton> createState() => _BusyButtonState();
}

class _BusyButtonState extends State<BusyButton> {
  bool _busy = false;

  Future<void> _run() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await widget.onPressed!();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final onPressed = widget.onPressed == null ? null : _run;
    final child = _busy
        ? SizedBox.square(
            dimension: 20,
            child: CircularProgressIndicator(
              strokeWidth: 2.4,
              color: widget.outlined ? null : context.scheme.onPrimary,
              semanticsLabel: widget.label,
            ),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (widget.icon != null) ...[
                Icon(widget.icon, size: 19),
                const SizedBox(width: 8),
              ],
              Flexible(child: Text(widget.label, textAlign: TextAlign.center)),
            ],
          );
    final Widget button;
    if (widget.outlined) {
      button = OutlinedButton(
        onPressed: onPressed,
        style: widget.danger
            ? OutlinedButton.styleFrom(foregroundColor: context.scheme.error)
            : null,
        child: child,
      );
    } else {
      button = FilledButton(
        onPressed: onPressed,
        style: widget.danger
            ? FilledButton.styleFrom(
                backgroundColor: context.scheme.error,
                foregroundColor: context.scheme.onError,
              )
            : null,
        child: child,
      );
    }
    return widget.expand
        ? SizedBox(width: double.infinity, child: button)
        : button;
  }
}

/// Text field with the app's spacing. A server error stays under the field
/// until the user edits it.
class AppField extends StatefulWidget {
  const AppField({
    super.key,
    required this.controller,
    required this.label,
    this.error,
    this.validator,
    this.hint,
    this.helper,
    this.icon,
    this.prefix,
    this.suffix,
    this.keyboard,
    this.capital = TextCapitalization.none,
    this.formatters,
    this.obscure = false,
    this.lines = 1,
    this.maxLength,
    this.enabled = true,
    this.autofill,
    this.action,
    this.onChanged,
    this.onSubmitted,
  });

  /// Digits only, up to [max].
  static List<TextInputFormatter> digits(int max) => [
    FilteringTextInputFormatter.digitsOnly,
    LengthLimitingTextInputFormatter(max),
  ];

  static final money = [FilteringTextInputFormatter.allow(RegExp('[0-9.]'))];

  final TextEditingController controller;
  final String label;
  final String? error;
  final FormFieldValidator<String>? validator;
  final String? hint;
  final String? helper;
  final IconData? icon;
  final String? prefix;
  final Widget? suffix;
  final TextInputType? keyboard;
  final TextCapitalization capital;
  final List<TextInputFormatter>? formatters;
  final bool obscure;
  final int lines;
  final int? maxLength;
  final bool enabled;
  final Iterable<String>? autofill;
  final TextInputAction? action;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;

  @override
  State<AppField> createState() => _AppFieldState();
}

class _AppFieldState extends State<AppField> {
  late String? _serverError = widget.error;
  late bool _hidden = widget.obscure;

  @override
  void didUpdateWidget(AppField old) {
    super.didUpdateWidget(old);
    if (old.error != widget.error) _serverError = widget.error;
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: TextFormField(
      controller: widget.controller,
      validator: widget.validator,
      autovalidateMode: AutovalidateMode.onUserInteractionIfError,
      enabled: widget.enabled,
      obscureText: _hidden,
      keyboardType:
          widget.keyboard ??
          (widget.lines > 1 ? TextInputType.multiline : null),
      textCapitalization: widget.capital,
      inputFormatters: widget.formatters,
      minLines: widget.lines > 1 ? widget.lines : null,
      maxLines: widget.lines > 1 ? widget.lines + 4 : 1,
      maxLength: widget.maxLength,
      autofillHints: widget.autofill,
      textInputAction:
          widget.action ??
          (widget.lines > 1 ? TextInputAction.newline : TextInputAction.next),
      onChanged: (value) {
        if (_serverError != null) setState(() => _serverError = null);
        widget.onChanged?.call(value);
      },
      onFieldSubmitted: widget.onSubmitted,
      decoration: InputDecoration(
        labelText: widget.label,
        hintText: widget.hint,
        helperText: widget.helper,
        errorText: _serverError,
        alignLabelWithHint: widget.lines > 1,
        counterText: widget.lines > 1 ? null : '',
        prefixIcon: widget.icon == null ? null : Icon(widget.icon, size: 21),
        prefixText: widget.prefix,
        suffixIcon: widget.obscure
            ? IconButton(
                tooltip: _hidden ? 'Show password' : 'Hide password',
                onPressed: () => setState(() => _hidden = !_hidden),
                icon: Icon(
                  _hidden
                      ? Icons.visibility_outlined
                      : Icons.visibility_off_outlined,
                  size: 21,
                ),
              )
            : widget.suffix,
      ),
    ),
  );
}

/// Hides a server error as soon as another value is chosen.
mixin _ServerError<W extends StatefulWidget> on State<W> {
  late String? serverError = errorOf(widget);

  String? errorOf(W widget);
  Object? valueOf(W widget);

  @override
  void didUpdateWidget(W old) {
    super.didUpdateWidget(old);
    if (errorOf(old) != errorOf(widget)) {
      serverError = errorOf(widget);
    } else if (valueOf(old) != valueOf(widget)) {
      serverError = null;
    }
  }
}

class AppDropdown<T> extends StatefulWidget {
  const AppDropdown({
    super.key,
    required this.label,
    required this.value,
    required this.options,
    required this.onChanged,
    this.error,
    this.helper,
    this.validator,
  });

  final String label;
  final T? value;
  final Map<T, String> options;
  final ValueChanged<T?>? onChanged;
  final String? error;
  final String? helper;
  final FormFieldValidator<T>? validator;

  @override
  State<AppDropdown<T>> createState() => _AppDropdownState<T>();
}

class _AppDropdownState<T> extends State<AppDropdown<T>> with _ServerError {
  @override
  String? errorOf(AppDropdown<T> widget) => widget.error;

  @override
  Object? valueOf(AppDropdown<T> widget) => widget.value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: DropdownButtonFormField<T>(
      key: ValueKey((widget.label, widget.value, widget.options.length)),
      initialValue: widget.options.containsKey(widget.value)
          ? widget.value
          : null,
      isExpanded: true,
      borderRadius: BorderRadius.circular(14),
      dropdownColor: context.scheme.surface,
      style: context.text.bodyLarge?.copyWith(fontSize: 15),
      decoration: InputDecoration(
        labelText: widget.label,
        errorText: serverError,
        helperText: widget.helper,
      ),
      validator: widget.validator,
      items: [
        for (final option in widget.options.entries)
          DropdownMenuItem(
            value: option.key,
            child: Text(option.value, overflow: TextOverflow.ellipsis),
          ),
      ],
      onChanged: widget.onChanged,
    ),
  );
}

/// A field that opens a picker instead of the keyboard.
class PickerField extends StatefulWidget {
  const PickerField({
    super.key,
    required this.label,
    required this.value,
    required this.onTap,
    this.icon = Icons.expand_more_rounded,
    this.error,
    this.helper,
    this.enabled = true,
    this.onClear,
    this.validator,
  });

  final String label;
  final String? value;
  final VoidCallback onTap;
  final IconData icon;
  final String? error;
  final String? helper;
  final bool enabled;
  final VoidCallback? onClear;

  /// Gets the shown [value]. Runs with the other fields of the form.
  final FormFieldValidator<String>? validator;

  @override
  State<PickerField> createState() => _PickerFieldState();
}

class _PickerFieldState extends State<PickerField> with _ServerError {
  @override
  String? errorOf(PickerField widget) => widget.error;

  @override
  Object? valueOf(PickerField widget) => widget.value;

  @override
  Widget build(BuildContext context) {
    final value = widget.value ?? '';
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: FormField<String>(
        // Another value starts without the old message.
        key: ValueKey(value),
        initialValue: value,
        validator: widget.validator,
        builder: (field) => Semantics(
          button: true,
          child: InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: widget.enabled ? widget.onTap : null,
            child: InputDecorator(
              isEmpty: value.isEmpty,
              decoration: InputDecoration(
                labelText: widget.label,
                errorText: field.errorText ?? serverError,
                helperText: widget.helper,
                enabled: widget.enabled,
                suffixIcon: widget.onClear != null && value.isNotEmpty
                    ? IconButton(
                        tooltip: 'Clear ${widget.label}',
                        onPressed: widget.onClear,
                        icon: const Icon(Icons.close_rounded, size: 20),
                      )
                    : Icon(widget.icon, size: 21),
              ),
              child: value.isEmpty
                  ? null
                  : Text(
                      value,
                      style: context.text.bodyLarge?.copyWith(fontSize: 15),
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Date picker field. Dates are whole days in the user's time zone.
class DateField extends StatelessWidget {
  const DateField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.first,
    this.last,
    this.error,
    this.clearable = false,
    this.validator,
  });

  final String label;
  final DateTime? value;
  final ValueChanged<DateTime?> onChanged;
  final DateTime? first;
  final DateTime? last;
  final String? error;
  final bool clearable;
  final FormFieldValidator<DateTime>? validator;

  @override
  Widget build(BuildContext context) => PickerField(
    label: label,
    value: value == null ? null : day(value),
    icon: Icons.calendar_today_outlined,
    error: error,
    validator: validator == null ? null : (_) => validator!(value),
    onClear: clearable ? () => onChanged(null) : null,
    onTap: () async {
      final now = DateTime.now();
      final start = first ?? DateTime(now.year - 5);
      final end = last ?? DateTime(now.year + 5, 12, 31);
      var initial = value ?? now;
      if (initial.isBefore(start)) initial = start;
      if (initial.isAfter(end)) initial = end;
      final picked = await showDatePicker(
        context: context,
        initialDate: initial,
        firstDate: start,
        lastDate: end,
      );
      if (picked != null) onChanged(picked);
    },
  );
}

/// Search box that waits for a pause in typing.
class SearchField extends StatefulWidget {
  const SearchField({
    super.key,
    required this.hint,
    required this.onChanged,
    this.initial = '',
    this.autofocus = false,
  });

  final String hint;
  final ValueChanged<String> onChanged;
  final String initial;
  final bool autofocus;

  @override
  State<SearchField> createState() => _SearchFieldState();
}

class _SearchFieldState extends State<SearchField> {
  late final _text = TextEditingController(text: widget.initial);
  Timer? _timer;

  void _changed(String value) {
    _timer?.cancel();
    _timer = Timer(
      const Duration(milliseconds: 400),
      () => widget.onChanged(value.trim()),
    );
    setState(() {});
  }

  @override
  void didUpdateWidget(SearchField old) {
    super.didUpdateWidget(old);
    if (old.initial != widget.initial && widget.initial != _text.text.trim()) {
      _text.text = widget.initial;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextField(
    controller: _text,
    autofocus: widget.autofocus,
    textInputAction: TextInputAction.search,
    onChanged: _changed,
    onSubmitted: (value) {
      _timer?.cancel();
      widget.onChanged(value.trim());
    },
    decoration: InputDecoration(
      hintText: widget.hint,
      prefixIcon: const Icon(Icons.search_rounded, size: 22),
      suffixIcon: _text.text.isEmpty
          ? null
          : IconButton(
              tooltip: 'Clear search',
              icon: const Icon(Icons.close_rounded, size: 20),
              onPressed: () {
                _text.clear();
                _timer?.cancel();
                widget.onChanged('');
                setState(() {});
              },
            ),
    ),
  );
}

/// Shared behaviour of form screens: check the fields, call the server, put
/// its messages under the right fields.
mixin FormErrors<W extends StatefulWidget> on State<W> {
  final formKey = GlobalKey<FormState>();
  Map<String, String> errors = const {};

  /// Shown inside bottom sheets, which would cover a toast.
  String? formError;

  List<Widget> get formErrorView => [
    if (formError != null) ...[
      Notice(formError!, tone: Tone.error),
      const SizedBox(height: 14),
    ],
  ];

  void _fail(String message) {
    if (ModalRoute.of(context) is PopupRoute) {
      setState(() => formError = message);
    } else {
      showToast(context, message, error: true);
    }
  }

  /// Checks all fields and brings the first wrong one into view.
  bool validateForm() {
    final wrong = formKey.currentState?.validateGranularly() ?? const {};
    if (wrong.isEmpty) return true;
    double top(FormFieldState<Object?> field) =>
        (field.context.findRenderObject()! as RenderBox)
            .localToGlobal(Offset.zero)
            .dy;
    unawaited(_reveal(wrong.reduce((a, b) => top(b) < top(a) ? b : a)));
    return false;
  }

  Future<void> _reveal(FormFieldState<Object?> field) async {
    // The keyboard closes and the messages appear first.
    await WidgetsBinding.instance.endOfFrame;
    for (final policy in const [
      ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
      ScrollPositionAlignmentPolicy.keepVisibleAtStart,
    ]) {
      if (!field.mounted) return;
      await Scrollable.ensureVisible(
        field.context,
        duration: const Duration(milliseconds: 200),
        alignmentPolicy: policy,
      );
    }
  }

  /// Returns true when [action] succeeded.
  Future<bool> submitForm(Future<void> Function() action) async {
    FocusScope.of(context).unfocus();
    setState(() {
      errors = const {};
      formError = null;
    });
    if (!validateForm()) {
      _fail('Please check the marked fields.');
      return false;
    }
    try {
      await action();
      return true;
    } on ApiException catch (error) {
      if (!mounted) return false;
      setState(() => errors = error.fields);
      _fail(error.message);
      return false;
    }
  }
}

/// Bottom sheet that grows with its content and stays above the keyboard.
Future<T?> showAppSheet<T>(
  BuildContext context, {
  required String title,
  required WidgetBuilder builder,
}) => showModalBottomSheet<T>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  useRootNavigator: true,
  builder: (context) => Padding(
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
    child: SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        20,
        0,
        20,
        20 + MediaQuery.paddingOf(context).bottom,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: context.text.headlineSmall),
          const SizedBox(height: 16),
          Builder(builder: builder),
        ],
      ),
    ),
  ),
);

Future<bool> confirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  required String action,
  bool danger = false,
}) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Go back'),
          ),
          FilledButton(
            style: danger
                ? FilledButton.styleFrom(
                    backgroundColor: context.scheme.error,
                    foregroundColor: context.scheme.onError,
                    minimumSize: const Size(64, 44),
                  )
                : FilledButton.styleFrom(minimumSize: const Size(64, 44)),
            onPressed: () => Navigator.pop(context, true),
            child: Text(action),
          ),
        ],
      ),
    ) ??
    false;

/// Asks for one text, such as a reason or a reply, and runs [onSubmit] with
/// it. The sheet stays open with the text when the server refuses it. With
/// [digits] it asks for a number.
Future<bool> showTextSheet(
  BuildContext context, {
  required String title,
  required String label,
  required String action,
  required Future<void> Function(String text) onSubmit,
  String? message,
  String initial = '',
  bool required = true,
  bool danger = false,
  int maxLength = 500,
  FormFieldValidator<String>? validator,
  List<TextInputFormatter>? digits,
}) async =>
    await showAppSheet<bool>(
      context,
      title: title,
      builder: (_) => _TextSheet(
        label: label,
        action: action,
        onSubmit: onSubmit,
        message: message,
        initial: initial,
        isRequired: required,
        danger: danger,
        maxLength: maxLength,
        validator: validator,
        digits: digits,
      ),
    ) ??
    false;

class _TextSheet extends StatefulWidget {
  const _TextSheet({
    required this.label,
    required this.action,
    required this.onSubmit,
    required this.message,
    required this.initial,
    required this.isRequired,
    required this.danger,
    required this.maxLength,
    required this.validator,
    required this.digits,
  });

  final String label;
  final String action;
  final Future<void> Function(String) onSubmit;
  final String? message;
  final String initial;
  final bool isRequired;
  final bool danger;
  final int maxLength;
  final FormFieldValidator<String>? validator;
  final List<TextInputFormatter>? digits;

  @override
  State<_TextSheet> createState() => _TextSheetState();
}

class _TextSheetState extends State<_TextSheet> with FormErrors {
  late final _text = TextEditingController(text: widget.initial);

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Form(
    key: formKey,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.message != null) ...[
          Text(
            widget.message!,
            style: context.text.bodyMedium?.copyWith(
              color: context.colors.muted,
            ),
          ),
          const SizedBox(height: 16),
        ],
        AppField(
          controller: _text,
          label: widget.label,
          lines: widget.digits == null ? 3 : 1,
          maxLength: widget.maxLength,
          keyboard: widget.digits == null ? null : TextInputType.number,
          formatters: widget.digits,
          capital: TextCapitalization.sentences,
          validator:
              widget.validator ??
              (value) => widget.isRequired && (value ?? '').trim().isEmpty
                  ? 'Please write something here.'
                  : null,
        ),
        ...formErrorView,
        BusyButton(
          label: widget.action,
          danger: widget.danger,
          onPressed: () async {
            final done = await submitForm(
              () => widget.onSubmit(_text.text.trim()),
            );
            if (done && context.mounted) Navigator.pop(context, true);
          },
        ),
      ],
    ),
  );
}

/// Single choice from a list, with a search box when the list is long.
Future<T?> showChoiceSheet<T>(
  BuildContext context, {
  required String title,
  required Map<T, String> options,
  T? selected,
}) => showAppSheet<T>(
  context,
  title: title,
  builder: (_) => _ChoiceList<T>(options: options, selected: selected),
);

class _ChoiceList<T> extends StatefulWidget {
  const _ChoiceList({required this.options, this.selected});

  final Map<T, String> options;
  final T? selected;

  @override
  State<_ChoiceList<T>> createState() => _ChoiceListState<T>();
}

class _ChoiceListState<T> extends State<_ChoiceList<T>> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final rows = widget.options.entries
        .where((e) => e.value.toLowerCase().contains(_query.toLowerCase()))
        .toList();
    return Column(
      children: [
        if (widget.options.length > 8) ...[
          SearchField(
            hint: 'Search',
            onChanged: (value) => setState(() => _query = value),
          ),
          const SizedBox(height: 8),
        ],
        if (rows.isEmpty)
          const Padding(
            padding: EdgeInsets.all(24),
            child: Text('Nothing matches your search.'),
          ),
        SizedBox(
          height: rows.length > 8
              ? MediaQuery.sizeOf(context).height * .5
              : null,
          child: ListView.builder(
            shrinkWrap: rows.length <= 8,
            physics: rows.length <= 8
                ? const NeverScrollableScrollPhysics()
                : null,
            itemCount: rows.length,
            itemBuilder: (context, index) => ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 4),
              title: Text(rows[index].value),
              trailing: rows[index].key == widget.selected
                  ? Icon(Icons.check_rounded, color: context.scheme.primary)
                  : null,
              onTap: () => Navigator.pop(context, rows[index].key),
            ),
          ),
        ),
      ],
    );
  }
}
