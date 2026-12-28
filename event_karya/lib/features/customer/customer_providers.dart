import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/utils/json.dart';
import '../../data/models/common.dart';
import '../../data/models/listing.dart';
import '../../data/models/request.dart';

/// The place chosen for browsing, kept on the device.
final placeProvider = NotifierProvider<PlaceController, LocationFilter>(
  PlaceController.new,
);

class PlaceController extends Notifier<LocationFilter> {
  @override
  LocationFilter build() {
    final saved = readSaved(ref.read(prefsProvider).getString(PrefKeys.place));
    return LocationFilter(
      stateId: saved.integerOrNull('state_id'),
      stateName: saved.textOrNull('state'),
      cityId: saved.integerOrNull('city_id'),
      city: saved.textOrNull('city'),
    );
  }

  void choose(LocationFilter place) {
    state = place;
    ref
        .read(prefsProvider)
        .setString(
          PrefKeys.place,
          jsonEncode({
            ...place.toJson(),
            'state': place.stateName,
            'city': place.city,
          }),
        );
  }
}

/// Reads JSON the app stored earlier. Damaged data counts as empty.
JsonMap readSaved(String? text) {
  if (text == null) return {};
  try {
    return asMap(jsonDecode(text));
  } on FormatException {
    return {};
  }
}

/// Saved listings. The backend has no saved list, so ids stay on the device.
final shortlistProvider = NotifierProvider<ShortlistController, List<int>>(
  ShortlistController.new,
);

class ShortlistController extends Notifier<List<int>> {
  @override
  List<int> build() => [
    for (final id
        in ref.read(prefsProvider).getStringList(PrefKeys.shortlist) ?? [])
      ?int.tryParse(id),
  ];

  /// Returns true when the listing is saved now.
  bool toggle(int id) {
    final saved = !state.contains(id);
    state = saved ? [id, ...state] : [...state.where((other) => other != id)];
    ref.read(prefsProvider).setStringList(PrefKeys.shortlist, [
      for (final id in state) '$id',
    ]);
    return saved;
  }
}

/// Listings ticked for a side by side look, at most three.
final compareProvider = NotifierProvider<CompareController, List<int>>(
  CompareController.new,
);

class CompareController extends Notifier<List<int>> {
  static const most = 3;

  @override
  List<int> build() => [];

  /// False when the comparison is already full.
  bool toggle(int id) {
    if (state.contains(id)) {
      state = [...state.where((other) => other != id)];
    } else if (state.length < most) {
      state = [...state, id];
    } else {
      return false;
    }
    return true;
  }
}

final categoriesProvider = FutureProvider<List<Category>>(
  (ref) => ref.watch(catalogRepositoryProvider).categories(),
);
final eventTypesProvider = FutureProvider<List<Named>>(
  (ref) => ref.watch(catalogRepositoryProvider).eventTypes(),
);
final venueTypesProvider = FutureProvider<List<Named>>(
  (ref) => ref.watch(catalogRepositoryProvider).venueTypes(),
);

/// Categories with the number of listings in the chosen place.
final browseCategoriesProvider = FutureProvider.autoDispose<List<Category>>(
  (ref) => ref
      .watch(catalogRepositoryProvider)
      .browseCategories(ref.watch(placeProvider)),
);

final listingProvider = FutureProvider.autoDispose.family<ListingDetail, int>(
  (ref, id) => ref
      .watch(catalogRepositoryProvider)
      .listing(id, ref.watch(placeProvider)),
);

/// Saved listings with fresh prices. A listing that is gone gives null.
final savedListingsProvider = FutureProvider.autoDispose
    .family<List<(int, ListingDetail?)>, String>((ref, ids) {
      final repository = ref.watch(catalogRepositoryProvider);
      return Future.wait([
        for (final id in ids.split(',').where((id) => id.isNotEmpty))
          repository
              .listing(int.parse(id))
              .then<(int, ListingDetail?)>(
                (listing) => (listing.id, listing),
                onError: (Object error) =>
                    error is ApiException && error.isNotFound
                    ? (int.parse(id), null)
                    : throw error,
              ),
      ]);
    });

final requestProvider = FutureProvider.autoDispose.family<RequestDetail, int>((
  ref,
  id,
) {
  ref.watch(topicProvider(Topic.requests));
  return ref.watch(customerRepositoryProvider).request(id);
});

final requestTimelineProvider = FutureProvider.autoDispose
    .family<List<TimelineEntry>, int>((ref, id) {
      ref.watch(topicProvider(Topic.requests));
      return ref.watch(customerRepositoryProvider).timeline(id);
    });
