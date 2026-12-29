import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/providers.dart';
import '../../../core/utils/json.dart';
import '../../../data/models/listing.dart';
import '../../../data/models/package.dart';
import '../customer_providers.dart';
import 'planner_state.dart';

/// The services of one ready-made package, and the ones the customer left out.
class PackagePick {
  const PackagePick({
    required this.title,
    required this.services,
    this.skipped = const {},
  });

  PackagePick.fromJson(JsonMap json)
    : title = json.text('title'),
      services = json.list('services', PackageService.fromJson),
      skipped = {
        for (final index in json['skipped'] as List? ?? [])
          if (index is int) index,
      };

  final String title;
  final List<PackageService> services;

  /// Positions in [services].
  final Set<int> skipped;

  List<PackageService> get chosen => [
    for (final (index, service) in services.indexed)
      if (!skipped.contains(index)) service,
  ];

  double totalFor(int? guests) =>
      chosen.fold(0, (sum, service) => sum + service.totalFor(guests));

  JsonMap toJson() => {
    'title': title,
    'services': [for (final row in services) row.toJson()],
    'skipped': [...skipped],
  };
}

/// Which services of each planned package the customer wants, by listing id.
/// Kept on the device next to the plan.
final packagePicksProvider =
    NotifierProvider<PackagePicksController, Map<int, PackagePick>>(
      PackagePicksController.new,
    );

class PackagePicksController extends Notifier<Map<int, PackagePick>> {
  static const _key = 'package_picks';

  /// The backend has no field for the chosen services that reaches the
  /// supplier, so they travel in the service's note, which it does show.
  static const _prefix = 'Package services from ';

  @override
  Map<int, PackagePick> build() {
    final saved = readSaved(ref.read(prefsProvider).getString(_key));
    return {
      for (final id in saved.keys)
        ?int.tryParse(id): PackagePick.fromJson(saved.child(id)),
    };
  }

  void _set(Map<int, PackagePick> picks) {
    state = picks;
    ref
        .read(prefsProvider)
        .setString(
          _key,
          jsonEncode({
            for (final pick in picks.entries)
              '${pick.key}': pick.value.toJson(),
          }),
        );
    writeNotes();
  }

  /// Remembers a package that is now in the plan.
  void add(ListingCard listing, {Set<int> skipped = const {}}) {
    final services = packageServices(listing);
    if (services.isEmpty) return;
    _set({
      ...state,
      listing.id: PackagePick(
        title: listing.title,
        services: services,
        skipped: skipped,
      ),
    });
  }

  /// Takes a service in or out. The last one stays in.
  void toggle(int listingId, int index) {
    final pick = state[listingId];
    if (pick == null) return;
    final skipped = {...pick.skipped};
    if (!skipped.remove(index)) skipped.add(index);
    if (skipped.length >= pick.services.length) return;
    _set({
      ...state,
      listingId: PackagePick(
        title: pick.title,
        services: pick.services,
        skipped: skipped,
      ),
    });
  }

  /// Puts the chosen services into the notes of the plan's items.
  void writeNotes() {
    final planner = ref.read(plannerProvider.notifier);
    for (final item in ref.read(plannerProvider).items) {
      final notes = notesFor(item, ownNote(item.notes));
      if (notes != item.notes) {
        planner.updateItem(item.key, (row) => row.copyWith(notes: notes));
      }
    }
  }

  /// [own] is what the customer typed.
  String notesFor(PlanItem item, String own) {
    final known = [
      for (final choice in item.choices)
        if (state[choice.listingId] case final pick?)
          '$_prefix${pick.title}: '
              '${pick.chosen.map((service) => service.category).join(', ')}',
    ];
    // A draft opened on another phone keeps the lines it was saved with.
    final lines = known.isEmpty
        ? item.notes.split('\n').where((line) => line.startsWith(_prefix))
        : known;
    return [if (own.isNotEmpty) own, ...lines].join('\n');
  }

  static String ownNote(String notes) => notes
      .split('\n')
      .where((line) => !line.startsWith(_prefix))
      .join('\n')
      .trim();
}

extension PlanTotals on EventPlan {
  /// What one service costs: the chosen part of a package, or the first
  /// choice's price times the quantity.
  double itemTotal(PlanItem item, Map<int, PackagePick> picks) {
    final pick = picks[item.first?.listingId]?.totalFor(guests) ?? 0;
    return pick > 0 ? pick : item.total;
  }

  double totalWith(Map<int, PackagePick> picks) =>
      items.fold(0, (sum, item) => sum + itemTotal(item, picks));
}
