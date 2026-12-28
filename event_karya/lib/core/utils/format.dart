import 'package:intl/intl.dart';

final _rupees = NumberFormat.currency(
  locale: 'en_IN',
  symbol: '₹',
  decimalDigits: 0,
);
final _rupeesExact = NumberFormat.currency(
  locale: 'en_IN',
  symbol: '₹',
  decimalDigits: 2,
);
final _count = NumberFormat.decimalPattern('en_IN');

/// `45000.00` becomes `₹45,000`. Paise show only when there are any.
String money(Object? value) {
  final amount = value is num ? value.toDouble() : double.tryParse('$value');
  if (amount == null) return '—';
  return amount == amount.roundToDouble()
      ? _rupees.format(amount)
      : _rupeesExact.format(amount);
}

/// Short amounts for tiles and chart axes: `₹1.2L`, `₹45K`.
String moneyShort(num value) {
  String trim(double v) =>
      v.toStringAsFixed(v >= 100 || v == v.roundToDouble() ? 0 : 1);
  if (value >= 10000000) return '₹${trim(value / 10000000)}Cr';
  if (value >= 100000) return '₹${trim(value / 100000)}L';
  if (value >= 1000) return '₹${trim(value / 1000)}K';
  return '₹${value.toStringAsFixed(0)}';
}

String count(num value) => _count.format(value);

/// "12 min", "3.5 h" or "2 days". The backend sends hours, a hair below zero
/// for an instant answer.
String responseTime(double hours) => switch (hours) {
  < 1 / 60 => 'Under 1 min',
  < 1 => '${(hours * 60).round()} min',
  < 48 => '${hours.toStringAsFixed(1)} h',
  _ => plural((hours / 24).round(), 'day'),
};

String plural(int value, String one, [String? many]) =>
    '${count(value)} ${value == 1 ? one : many ?? '${one}s'}';

String day(DateTime? value) =>
    value == null ? '—' : DateFormat('d MMM yyyy').format(value);

String dayLong(DateTime? value) =>
    value == null ? '—' : DateFormat('EEEE, d MMMM yyyy').format(value);

String dayTime(DateTime? value) =>
    value == null ? '—' : DateFormat('d MMM yyyy, h:mm a').format(value);

/// `YYYY-MM-DD`, the date format of the backend.
String apiDate(DateTime value) => DateFormat('yyyy-MM-dd').format(value);

/// `2026-07` becomes `Jul`.
String monthShort(String value) {
  final parsed = DateTime.tryParse('$value-01');
  return parsed == null ? value : DateFormat('MMM').format(parsed);
}

String ago(DateTime? value, {DateTime? now}) {
  if (value == null) return '';
  final gap = (now ?? DateTime.now()).difference(value);
  if (gap.inMinutes < 1) return 'Just now';
  if (gap.inMinutes < 60) return '${gap.inMinutes} min ago';
  if (gap.inHours < 24) return plural(gap.inHours, 'hour ago', 'hours ago');
  if (gap.inDays < 7) return plural(gap.inDays, 'day ago', 'days ago');
  return day(value);
}

/// Time left to answer, for example `1 day 4 h left`.
String timeLeft(DateTime? until, {DateTime? now}) {
  if (until == null) return '';
  final gap = until.difference(now ?? DateTime.now());
  if (gap.isNegative) return 'Time over';
  if (gap.inDays > 0) {
    return '${plural(gap.inDays, 'day')} ${gap.inHours % 24} h left';
  }
  if (gap.inHours > 0) return '${gap.inHours} h ${gap.inMinutes % 60} min left';
  return '${gap.inMinutes} min left';
}

/// `PENDING_APPROVAL` becomes `Pending approval`.
String humanize(String value) {
  if (value.isEmpty) return value;
  final text = value.replaceAll(RegExp('[_.]'), ' ').toLowerCase();
  return text[0].toUpperCase() + text.substring(1);
}

const priceUnits = {
  'PER_EVENT': 'per event',
  'PER_DAY': 'per day',
  'PER_HOUR': 'per hour',
  'PER_PLATE': 'per plate',
  'PER_PACKAGE': 'per package',
};

String priceUnit(String value) => priceUnits[value] ?? humanize(value);

String fileSize(int bytes) => bytes >= 1024 * 1024
    ? '${(bytes / 1024 / 1024).toStringAsFixed(1)} MB'
    : '${(bytes / 1024).ceil()} KB';

String initials(String name) {
  final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
  return parts.take(2).map((p) => p[0].toUpperCase()).join();
}
