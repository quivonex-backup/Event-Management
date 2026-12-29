/// The backend keeps one description per listing. The website stores venue
/// details, menus and venue pricing inside it as plain text; this file reads
/// and writes exactly the same text, so both clients show the same listing.
library;

class VenueDetails {
  const VenueDetails({
    this.type = '',
    this.setting = '',
    this.capacity = '',
    this.address = '',
    this.veg = '',
    this.nonVeg = '',
    this.rental = '',
  });

  final String type;
  final String setting;
  final String capacity;
  final String address;
  final String veg;
  final String nonVeg;
  final String rental;

  bool get isEmpty =>
      type.isEmpty && setting.isEmpty && capacity.isEmpty && address.isEmpty;

  bool get isReady =>
      type.trim().isNotEmpty &&
      setting.isNotEmpty &&
      address.trim().isNotEmpty &&
      (int.tryParse(capacity) ?? 0) > 0;

  Map<String, String> get rates => {
    if (veg.isNotEmpty) ListingText.vegLabel: veg,
    if (nonVeg.isNotEmpty) ListingText.nonVegLabel: nonVeg,
    if (rental.isNotEmpty) ListingText.rentalLabel: rental,
  };
}

class ListingMenu {
  const ListingMenu({this.name = '', this.price = '', this.items = ''});

  final String name;
  final String price;
  final String items;
}

class LocationRate {
  const LocationRate({this.name = '', this.inside = '', this.outside = ''});

  final String name;
  final String inside;
  final String outside;
}

class ListingText {
  const ListingText({
    this.description = '',
    this.menus = const [],
    this.locations = const [],
    this.extraEvents = const [],
    this.extraCities = const [],
    this.venue = const VenueDetails(),
  });

  static const vegLabel = 'Vegetarian per plate';
  static const nonVegLabel = 'Non-vegetarian per plate';
  static const rentalLabel = 'Venue hire per event';
  static const _events = 'Additional event types';
  static const _cities = 'Additional service cities';

  final String description;
  final List<ListingMenu> menus;
  final List<LocationRate> locations;

  /// Names typed on the website that are not in the master lists.
  final List<String> extraEvents;
  final List<String> extraCities;
  final VenueDetails venue;

  /// Same order as the website: menus, venue pricing, text, choices, venue.
  String encode() {
    final choices = [
      if (extraEvents.isNotEmpty) '$_events: ${extraEvents.join(' • ')}',
      if (extraCities.isNotEmpty) '$_cities: ${extraCities.join(' • ')}',
    ].join('\n');
    var text = _join([description.trim(), choices]);
    if (locations.isNotEmpty) {
      final rows = locations.map(
        (row) => [
          'Venue: ${row.name.trim()}',
          if (row.inside.isNotEmpty) 'Inside: ₹${row.inside}',
          if (row.outside.isNotEmpty) 'Outside: ₹${row.outside}',
        ].join('\n'),
      );
      text = _join(['Venue pricing\n${rows.join('\n')}', text]);
    }
    if (menus.isNotEmpty) {
      final rows = menus.map(
        (menu) =>
            '${menu.name.trim()} — ₹${menu.price} per plate'
            '${menu.items.trim().isEmpty ? '' : '\nIncludes: ${menu.items.trim()}'}',
      );
      text = _join(['Menu pricing\n${rows.join('\n')}', text]);
    }
    if (!venue.isEmpty) {
      text = _join([
        text.trim(),
        [
          'Venue details',
          'Venue type: ${venue.type}',
          'Setting: ${venue.setting}',
          'Guest capacity: ${venue.capacity}',
          'Address: ${venue.address.trim()}',
          for (final rate in venue.rates.entries) '${rate.key}: ₹${rate.value}',
        ].join('\n'),
      ]);
    }
    return text;
  }

  static String _join(List<String> parts) =>
      parts.where((part) => part.isNotEmpty).join('\n\n');

  factory ListingText.decode(String raw) {
    var text = raw.replaceAll('\r\n', '\n');
    var venue = const VenueDetails();
    final venueMatch = RegExp(
      r'(?:^|\n\n)Venue details\nVenue type: (.*)\nSetting: (.*)\n'
      r'Guest capacity: (.*)\nAddress: ?(.*)((?:\n[^\n]+: ₹[\d.]+)*)$',
    ).firstMatch(text);
    if (venueMatch != null) {
      final rates = <String, String>{};
      for (final line in venueMatch.group(5)!.split('\n')) {
        final parts = line.split(': ₹');
        if (parts.length == 2) rates[parts[0]] = parts[1];
      }
      const known = {vegLabel, nonVegLabel, rentalLabel};
      if (rates.keys.every(known.contains)) {
        venue = VenueDetails(
          type: venueMatch.group(1)!,
          setting: venueMatch.group(2)!,
          capacity: venueMatch.group(3)!,
          address: venueMatch.group(4)!,
          veg: rates[vegLabel] ?? '',
          nonVeg: rates[nonVegLabel] ?? '',
          rental: rates[rentalLabel] ?? '',
        );
        text = text.substring(0, venueMatch.start);
      }
    }

    final (menus, afterMenus) = _readMenus(text);
    final (locations, afterLocations) = _readLocations(afterMenus);
    text = afterLocations;

    final parts = text.split('\n\n');
    final events = <String>[];
    final cities = <String>[];
    final lines = parts.last.split('\n');
    if (lines.every(
      (l) => l.startsWith('$_events: ') || l.startsWith('$_cities: '),
    )) {
      for (final line in lines) {
        final isEvent = line.startsWith(_events);
        final names = line.substring((isEvent ? _events : _cities).length + 2);
        (isEvent ? events : cities).addAll(names.split(' • '));
      }
      parts.removeLast();
    }
    return ListingText(
      description: parts.join('\n\n'),
      menus: menus,
      locations: locations,
      extraEvents: events,
      extraCities: cities,
      venue: venue,
    );
  }

  static (List<ListingMenu>, String) _readMenus(String text) {
    final parts = text.split('\n\n');
    final lines = parts.first.split('\n');
    if (lines.first != 'Menu pricing' || lines.length < 2) return ([], text);
    final menus = <ListingMenu>[];
    for (var i = 1; i < lines.length; i++) {
      final match = RegExp(r'^(.+) — ₹(\d+(?:\.\d{1,2})?) per plate$')
          .firstMatch(lines[i]);
      if (match == null) return ([], text);
      var items = '';
      if (i + 1 < lines.length && lines[i + 1].startsWith('Includes: ')) {
        items = lines[++i].substring(10);
      }
      menus.add(
        ListingMenu(
          name: match.group(1)!,
          price: match.group(2)!,
          items: items,
        ),
      );
    }
    return (menus, parts.skip(1).join('\n\n'));
  }

  static (List<LocationRate>, String) _readLocations(String text) {
    final parts = text.split('\n\n');
    if (!parts.first.startsWith('Venue pricing\nVenue: ')) return ([], text);
    final rates = <LocationRate>[];
    for (final entry in parts.first.split('\nVenue: ').skip(1)) {
      final match = RegExp(
        r'^([^\n]+)(?:\nInside: ₹(\d+(?:\.\d{1,2})?))?'
        r'(?:\nOutside: ₹(\d+(?:\.\d{1,2})?))?$',
      ).firstMatch(entry);
      if (match == null) return ([], text);
      rates.add(
        LocationRate(
          name: match.group(1)!,
          inside: match.group(2) ?? '',
          outside: match.group(3) ?? '',
        ),
      );
    }
    return (rates, parts.skip(1).join('\n\n'));
  }
}

bool isVenueCategory(String name) => RegExp(
  r'\b(?:venues?|halls?|resorts?|banquets?|lawns?|farmhouses?|hotels?)\b',
  caseSensitive: false,
).hasMatch(name);

bool isFoodCategory(String name) =>
    RegExp('cater|food|dining', caseSensitive: false).hasMatch(name);
