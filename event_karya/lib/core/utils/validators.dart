import '../constants/app_config.dart';

/// Form checks that mirror the backend rules. Each returns null when valid.
abstract final class Validators {
  static String? required(String? value, [String label = 'This field']) =>
      (value ?? '').trim().isEmpty ? '$label is required.' : null;

  /// A title or a business name: signs alone are not enough.
  static String? title(String? value, [String label = 'This field']) =>
      required(value, label) ??
      (RegExp(r'[\p{L}\p{N}]', unicode: true).hasMatch(value!)
          ? null
          : '$label needs letters or numbers.');

  /// The name of a person, in any script.
  static String? personName(
    String? value, {
    String label = 'Name',
    int min = 2,
    bool optional = false,
  }) {
    final text = (value ?? '').trim();
    if (text.isEmpty) return optional ? null : '$label is required.';
    if (!RegExp(r'\p{L}', unicode: true).hasMatch(text) ||
        RegExp(r'\p{N}', unicode: true).hasMatch(text)) {
      return '$label can have letters only.';
    }
    return text.length < min ? '$label is too short.' : null;
  }

  static final _email = RegExp(
    r"^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*"
    r'@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{1,62}[a-z0-9]$',
    caseSensitive: false,
  );

  static String? email(String? value) {
    final text = (value ?? '').trim();
    if (text.isEmpty) return 'Enter your email.';
    return text.length <= 254 && _email.hasMatch(text)
        ? null
        : 'Enter a valid email address.';
  }

  static String? phone(String? value, {bool optional = false}) {
    final text = (value ?? '').replaceAll(RegExp(r'[\s-]'), '');
    if (text.isEmpty) return optional ? null : 'Enter your phone number.';
    return RegExp(r'^\+?[0-9]{10,13}$').hasMatch(text)
        ? null
        : 'Enter a valid phone number with at least 10 digits.';
  }

  static String? password(String? value) {
    final text = value ?? '';
    if (text.isEmpty) return 'Enter a password.';
    if (text.length < 8) return 'Use at least 8 characters.';
    if (text.length > 128) return 'Use at most 128 characters.';
    if (RegExp(r'^\d+$').hasMatch(text)) {
      return 'Add letters: a password cannot be only numbers.';
    }
    return null;
  }

  static String? otp(String? value) =>
      RegExp(r'^\d{6}$').hasMatch((value ?? '').trim())
      ? null
      : 'Enter the 6-digit code.';

  static String? pincode(String? value, {bool optional = false}) {
    final text = (value ?? '').trim();
    if (text.isEmpty && optional) return null;
    return RegExp(r'^[1-9]\d{5}$').hasMatch(text)
        ? null
        : 'Enter a valid 6-digit pincode.';
  }

  /// A positive amount with at most two decimals. [zero] allows 0 too.
  static String? amount(
    String? value, {
    bool optional = false,
    bool zero = false,
    double max = Limits.maxPrice,
    String label = 'amount',
  }) {
    final text = (value ?? '').trim();
    if (text.isEmpty) return optional ? null : 'Enter the $label.';
    if (!RegExp(r'^\d+(\.\d{1,2})?$').hasMatch(text)) {
      return 'Enter the $label in numbers, with up to two decimals.';
    }
    if (!zero && double.parse(text) <= 0) {
      return 'The $label must be more than 0.';
    }
    if (double.parse(text) > max) {
      return 'This $label is too large.';
    }
    return null;
  }

  static String? wholeNumber(
    String? value, {
    required int min,
    required int max,
    bool optional = false,
  }) {
    final text = (value ?? '').trim();
    if (text.isEmpty && optional) return null;
    final number = int.tryParse(text);
    return number == null || number < min || number > max
        ? 'Enter a whole number from $min to $max.'
        : null;
  }

  static String? aadhaar(String? value) {
    final text = (value ?? '').replaceAll(' ', '');
    if (text.isEmpty) return null;
    if (text.length != 12) return 'An Aadhaar number has 12 digits.';
    return RegExp(r'^[2-9]\d{11}$').hasMatch(text)
        ? null
        : 'Enter a valid Aadhaar number.';
  }

  /// An optional web link, with or without `https://`. With [sites], only
  /// links to one of them: `instagram.com` also allows `www.instagram.com`.
  static String? link(
    String? value, {
    String label = 'web',
    List<String> sites = const [],
  }) {
    var text = (value ?? '').trim();
    if (text.isEmpty) return null;
    if (!text.contains('://')) text = 'https://$text';
    if (text.length > 500) return 'This link is too long.';
    final uri = Uri.tryParse(text);
    if (uri == null ||
        !const ['http', 'https'].contains(uri.scheme) ||
        text.contains(RegExp(r'\s')) ||
        !RegExp(r'^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$').hasMatch(uri.host)) {
      return 'Enter a complete link, for example https://example.com.';
    }
    return sites.isEmpty ||
            sites.any((s) => uri.host == s || uri.host.endsWith('.$s'))
        ? null
        : 'This is not ${RegExp('^[AEIOU]').hasMatch(label) ? 'an' : 'a'} $label link.';
  }

  static String? ifsc(String? value) =>
      RegExp(
        r'^[A-Z]{4}0[A-Z0-9]{6}$',
      ).hasMatch((value ?? '').trim().toUpperCase())
      ? null
      : 'Enter a valid 11-character IFSC code, for example HDFC0001234.';

  static String? accountNumber(String? value) =>
      RegExp(r'^\d{9,18}$').hasMatch((value ?? '').trim())
      ? null
      : 'Account number must be 9 to 18 digits.';
}
