/// Form checks that mirror the backend rules. Each returns null when valid.
abstract final class Validators {
  static String? required(String? value, [String label = 'This field']) =>
      (value ?? '').trim().isEmpty ? '$label is required.' : null;

  static String? email(String? value) {
    final text = (value ?? '').trim();
    if (text.isEmpty) return 'Enter your email.';
    return RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$').hasMatch(text)
        ? null
        : 'Enter a valid email address.';
  }

  static String? phone(String? value, {bool optional = false}) {
    final text = (value ?? '').replaceAll(RegExp(r'[\s-]'), '');
    if (text.isEmpty) return optional ? null : 'Enter your phone number.';
    return RegExp(r'^\+?[0-9]{7,15}$').hasMatch(text)
        ? null
        : 'Enter a valid phone number.';
  }

  static String? password(String? value) {
    final text = value ?? '';
    if (text.length < 8) return 'Use at least 8 characters.';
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

  /// A positive amount with at most two decimals.
  static String? amount(
    String? value, {
    bool optional = false,
    double? max,
    String label = 'amount',
  }) {
    final text = (value ?? '').trim();
    if (text.isEmpty) return optional ? null : 'Enter the $label.';
    if (!RegExp(r'^\d+(\.\d{1,2})?$').hasMatch(text) ||
        double.parse(text) <= 0) {
      return 'Enter a positive $label with up to two decimals.';
    }
    if (max != null && double.parse(text) > max) {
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

  static String? ifsc(String? value) =>
      RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$')
          .hasMatch((value ?? '').trim().toUpperCase())
      ? null
      : 'Enter a valid 11-character IFSC code, for example HDFC0001234.';

  static String? accountNumber(String? value) =>
      RegExp(r'^\d{9,18}$').hasMatch((value ?? '').trim())
      ? null
      : 'Account number must be 9 to 18 digits.';
}
