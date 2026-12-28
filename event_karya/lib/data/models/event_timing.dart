const eventPeriods = [
  'Morning',
  'Afternoon',
  'Evening',
  'Night',
  'Full day',
  'Not decided',
];

/// The backend has no time field, so the website keeps the timing in the first
/// line of the request notes. Same text here.
class EventTiming {
  const EventTiming({this.period = '', this.start = '', this.end = ''});

  final String period;

  /// `HH:mm`, or empty.
  final String start;
  final String end;

  bool get endsNextDay =>
      start.isNotEmpty && end.isNotEmpty && end.compareTo(start) < 0;

  String describe() {
    if (start.isEmpty) return period;
    if (end.isEmpty) return '$period from $start';
    return '$period from $start to $end${endsNextDay ? ' (next day)' : ''}';
  }

  String toNotes(String notes) => [
    if (describe().isNotEmpty) 'Event timing: ${describe()}',
    if (notes.trim().isNotEmpty) notes.trim(),
  ].join('\n');

  static (EventTiming, String) fromNotes(String notes) {
    final lines = notes.split(RegExp(r'\r?\n'));
    final match = RegExp(
      r'^Event timing: (.+?)(?: from ((?:[01]\d|2[0-3]):[0-5]\d)'
      r'(?: to ((?:[01]\d|2[0-3]):[0-5]\d)(?: \(next day\))?)?)?$',
    ).firstMatch(lines.first);
    if (match == null || !eventPeriods.contains(match.group(1))) {
      return (const EventTiming(), notes);
    }
    return (
      EventTiming(
        period: match.group(1)!,
        start: match.group(2) ?? '',
        end: match.group(3) ?? '',
      ),
      lines.skip(1).join('\n'),
    );
  }

  static String periodAt(String time) {
    if (time.isEmpty) return '';
    if (time.compareTo('05:00') < 0 || time.compareTo('21:00') >= 0) {
      return 'Night';
    }
    if (time.compareTo('12:00') < 0) return 'Morning';
    return time.compareTo('17:00') < 0 ? 'Afternoon' : 'Evening';
  }
}
