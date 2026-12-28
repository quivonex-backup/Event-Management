typedef JsonMap = Map<String, dynamic>;

JsonMap asMap(Object? value) =>
    value is Map ? Map<String, dynamic>.from(value) : <String, dynamic>{};

List<JsonMap> asMaps(Object? value) =>
    value is List ? [for (final row in value) asMap(row)] : <JsonMap>[];

/// Reads backend JSON without crashing on a missing or null value.
extension JsonRead on JsonMap {
  String text(String key) => this[key]?.toString() ?? '';

  String? textOrNull(String key) {
    final value = this[key]?.toString();
    return value == null || value.isEmpty ? null : value;
  }

  int integer(String key) => integerOrNull(key) ?? 0;

  int? integerOrNull(String key) => switch (this[key]) {
    final int value => value,
    final num value => value.toInt(),
    final String value => int.tryParse(value),
    _ => null,
  };

  double? number(String key) => switch (this[key]) {
    final num value => value.toDouble(),
    final String value => double.tryParse(value),
    _ => null,
  };

  bool flag(String key) => this[key] == true;

  bool? flagOrNull(String key) => this[key] is bool ? this[key] as bool : null;

  DateTime? date(String key) {
    final value = this[key];
    if (value is! String || value.isEmpty) return null;
    return DateTime.tryParse(value)?.toLocal();
  }

  JsonMap child(String key) => asMap(this[key]);

  T? object<T>(String key, T Function(JsonMap) read) =>
      this[key] is Map ? read(child(key)) : null;

  List<T> list<T>(String key, T Function(JsonMap) read) => [
    for (final row in asMaps(this[key])) read(row),
  ];
}

/// Drops the entries the user left empty, for optional search filters.
JsonMap compact(JsonMap body) => {
  for (final entry in body.entries)
    if (entry.value != null && entry.value != '') entry.key: entry.value,
};
