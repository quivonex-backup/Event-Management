import '../../core/constants/api_paths.dart';
import '../../core/network/api_client.dart';
import '../models/billing.dart';
import '../models/common.dart';
import '../models/engagement.dart';
import '../models/listing.dart';
import '../requests/event_requests.dart';

/// Public data: master lists, places, listings and plans.
class CatalogRepository {
  CatalogRepository(this._api);

  final ApiClient _api;
  final Map<String, Future<Object>> _cache = {};

  /// Master lists change rarely, so one successful answer serves the session.
  Future<T> _once<T extends Object>(String key, Future<T> Function() load) {
    final saved = _cache[key];
    if (saved is Future<T>) return saved;
    final future = load();
    _cache[key] = future;
    future.ignore();
    future.then<void>((_) {}, onError: (_) => _cache.remove(key));
    return future;
  }

  void clearCache() => _cache.clear();

  Future<List<Category>> categories() => _once(
    'categories',
    () async => [
      for (final row in await _api.getList(ApiPaths.categories))
        Category.fromJson(row),
    ],
  );

  Future<List<Named>> eventTypes() => _names('events', ApiPaths.eventTypes);
  Future<List<Named>> venueTypes() => _names('venues', ApiPaths.venueTypes);
  Future<List<Named>> states() => _names('states', ApiPaths.states);

  Future<List<Named>> _names(String key, String path) => _once(
    key,
    () async => [
      for (final row in await _api.getList(path)) Named.fromJson(row),
    ],
  );

  Future<List<Named>> districts(int stateId) => _once(
    'districts$stateId',
    () async => [
      for (final row in await _api.postList(ApiPaths.districts, {
        'state_id': stateId,
      }))
        if (row['is_active'] != false) Named.fromJson(row),
    ],
  );

  Future<List<Named>> talukas(int districtId) => _once(
    'talukas$districtId',
    () async => [
      for (final row in await _api.postList(ApiPaths.talukas, {
        'district_id': districtId,
      }))
        if (row['is_active'] != false) Named.fromJson(row),
    ],
  );

  Future<List<City>> citiesByParent({int? districtId, int? talukaId}) async {
    final rows = await _api.postList(
      ApiPaths.citiesByParent,
      talukaId != null ? {'taluka_id': talukaId} : {'district_id': districtId},
    );
    return [
      for (final row in rows)
        if (row['is_active'] != false) Place.fromJson(row).city,
    ];
  }

  Future<Paged<City>> searchCities({
    int? stateId,
    String text = '',
    int page = 1,
    int pageSize = 50,
  }) async => Paged.fromJson(
    await _api.postMap(ApiPaths.citySearch, {
      'state_id': ?stateId,
      if (text.isNotEmpty) 'search': text,
      'page': page,
      'page_size': pageSize,
    }),
    City.fromJson,
  );

  /// Places for a pincode: the location hierarchy first, then the pincode
  /// master. Empty means the backend does not know the pincode.
  Future<List<Place>> placesForPincode(String pincode) async {
    final places = <int, Place>{};
    for (var page = 1; ; page++) {
      final result = Paged.fromJson(
        await _api.postMap(ApiPaths.locationSearch, {
          'pincode': pincode,
          'page': page,
          'page_size': 100,
        }),
        Place.fromJson,
      );
      for (final place in result.items) {
        if (place.isActive && place.pincode == pincode) {
          places[place.id] = place;
        }
      }
      if (!result.hasMore) break;
    }
    if (places.isEmpty) {
      final lookup = await _api.postMap(ApiPaths.pincodeLookup, {
        'pincode': pincode,
      });
      for (final row in lookup['results'] as List? ?? []) {
        final place = Place.fromPincodeRow(
          Map<String, dynamic>.from(row as Map),
        );
        places[place.id] = place;
      }
    }
    return places.values.toList();
  }

  Future<List<Category>> browseCategories(LocationFilter place) async => [
    for (final row in await _api.postList(
      ApiPaths.browseCategories,
      place.toJson(),
    ))
      Category.fromJson(row),
  ];

  Future<Paged<ListingCard>> searchListings(
    ListingSearch search, {
    int page = 1,
    int pageSize = 20,
  }) async => Paged.fromJson(
    await _api.postMap(
      ApiPaths.browseListings,
      search.toJson(page: page, pageSize: pageSize),
    ),
    ListingCard.fromJson,
  );

  Future<ListingDetail> listing(
    int id, [
    LocationFilter place = const LocationFilter(),
  ]) async => ListingDetail.fromJson(
    await _api.postMap(ApiPaths.browseListing, {'id': id, ...place.toJson()}),
  );

  Future<(ReviewSummary, Paged<Review>)> reviews(
    int listingId, {
    int page = 1,
    int pageSize = 20,
  }) async {
    final data = await _api.postMap(ApiPaths.browseReviews, {
      'listing_id': listingId,
      'page': page,
      'page_size': pageSize,
    });
    return (
      ReviewSummary.fromJson(
        Map<String, dynamic>.from(data['summary'] as Map? ?? {}),
      ),
      Paged.fromJson(data, Review.fromJson),
    );
  }

  Future<List<Plan>> publicPlans() async => [
    for (final row in await _api.getList(ApiPaths.publicPlans))
      Plan.fromJson(row),
  ];
}
