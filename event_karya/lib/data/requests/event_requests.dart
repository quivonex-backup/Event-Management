import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import '../models/common.dart';

class EventDetailsRequest {
  const EventDetailsRequest({
    this.id,
    required this.eventTypeId,
    required this.eventDate,
    required this.cityId,
    this.venueTypeId,
    this.venue = '',
    this.venueAddress = '',
    this.landmark = '',
    this.venuePincode = '',
    this.guestCount,
    this.budget,
    this.notes = '',
  });

  /// Set when an existing draft is changed.
  final int? id;
  final int eventTypeId;
  final DateTime eventDate;
  final int cityId;
  final int? venueTypeId;
  final String venue;
  final String venueAddress;
  final String landmark;
  final String venuePincode;
  final int? guestCount;
  final String? budget;
  final String notes;

  JsonMap toJson() => {
    'id': ?id,
    'event_type_id': eventTypeId,
    'event_date': apiDate(eventDate),
    'city_id': cityId,
    if (venueTypeId != null || id != null) 'venue_type_id': venueTypeId,
    'venue': venue,
    'venue_address': venueAddress,
    'landmark': landmark,
    'venue_pincode': venuePincode,
    'guest_count': ?guestCount,
    if (budget != null || id != null) 'budget': budget,
    'notes': notes,
  };
}

class RequestItemInput {
  const RequestItemInput({
    required this.categoryId,
    required this.listingIds,
    required this.quantity,
    this.notes = '',
  });

  final int categoryId;

  /// Chosen listings, first choice first.
  final List<int> listingIds;
  final int quantity;
  final String notes;

  JsonMap toAddJson(int requestId) => {
    'request_id': requestId,
    'category_id': categoryId,
    ..._fields,
  };

  JsonMap toUpdateJson(int itemId) => {'id': itemId, ..._fields};

  JsonMap get _fields => {
    if (listingIds.isNotEmpty) 'preferred_listing_ids': listingIds,
    'quantity': quantity,
    'notes': notes,
  };
}

class ListingSearch {
  const ListingSearch({
    this.text = '',
    this.categoryId,
    this.eventTypeId,
    this.minPrice,
    this.maxPrice,
    this.sort = 'newest',
    this.place = const LocationFilter(),
  });

  final String text;
  final int? categoryId;
  final int? eventTypeId;
  final String? minPrice;
  final String? maxPrice;
  final String sort;
  final LocationFilter place;

  static const sorts = {
    'newest': 'Newest first',
    'price_low': 'Price: low to high',
    'price_high': 'Price: high to low',
  };

  int get filterCount => [
    eventTypeId,
    minPrice,
    maxPrice,
    if (sort != 'newest') sort,
  ].nonNulls.length;

  JsonMap toJson({int page = 1, int pageSize = 20}) => compact({
    'search': text.trim(),
    'category_id': categoryId,
    'event_type_id': eventTypeId,
    'min_price': minPrice,
    'max_price': maxPrice,
    'sort': sort,
    ...place.toJson(),
    'page': page,
    'page_size': pageSize,
  });
}
