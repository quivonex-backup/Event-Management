import '../../core/utils/json.dart';

/// One page of a search result.
class Paged<T> {
  const Paged({
    required this.items,
    required this.count,
    required this.page,
    required this.totalPages,
    this.extra = const {},
  });

  factory Paged.fromJson(JsonMap json, T Function(JsonMap) read) => Paged(
    items: json.list('results', read),
    count: json.integer('count'),
    page: json.integer('page'),
    totalPages: json.integer('total_pages'),
    extra: json,
  );

  final List<T> items;
  final int count;
  final int page;
  final int totalPages;

  /// The whole body, for the values some lists add next to `results`.
  final JsonMap extra;

  bool get hasMore => page < totalPages;
}

/// Anything with an id and a name: category, event type, city, state.
class Named {
  const Named(this.id, this.name);
  Named.fromJson(JsonMap json)
    : id = json.integer('id'),
      name = json.text('name');

  final int id;
  final String name;

  @override
  bool operator ==(Object other) => other is Named && other.id == id;
  @override
  int get hashCode => id;
}

class Category extends Named {
  Category.fromJson(super.json)
    : icon = json.text('icon'),
      description = json.text('description'),
      imageUrl = json.text('image_url').isEmpty ? null : json.text('image_url'),
      listingCount = json.integerOrNull('listing_count'),
      super.fromJson();

  final String icon;
  final String description;
  final String? imageUrl;
  final int? listingCount;
}

class City extends Named {
  const City(super.id, super.name, {this.stateId = 0, this.state = ''});
  City.fromJson(super.json)
    : stateId = json['state'] is Map
          ? json.child('state').integer('id')
          : json.integer('state_id'),
      state = json['state'] is Map
          ? json.child('state').text('name')
          : json.text('state'),
      super.fromJson();

  final int stateId;
  final String state;

  String get label => state.isEmpty ? name : '$name, $state';
}

/// A place found from a pincode, or below a district or taluka.
class Place {
  Place.fromJson(JsonMap json)
    : id = json.integer('id'),
      name = json.text('name'),
      pincode = json.text('pincode'),
      state = Named.fromJson(json.child('state')),
      district = json.object('district', Named.fromJson),
      taluka = json.object('taluka', Named.fromJson),
      isActive = json.flagOrNull('is_active') ?? true;

  /// A row of the pincode master, which names the city directly.
  Place.fromPincodeRow(JsonMap json)
    : id = json.integer('city_id'),
      name = json.text('city'),
      pincode = json.text('pincode'),
      state = Named(json.integer('state_id'), json.text('state')),
      district = null,
      taluka = null,
      isActive = true;

  final int id;
  final String name;
  final String pincode;
  final Named state;
  final Named? district;
  final Named? taluka;
  final bool isActive;

  City get city => City(id, name, stateId: state.id, state: state.name);
}

/// The place filter the customer picks for the whole app.
class LocationFilter {
  const LocationFilter({this.stateId, this.stateName, this.cityId, this.city});

  final int? stateId;
  final String? stateName;
  final int? cityId;
  final String? city;

  bool get isEmpty => stateId == null && cityId == null;
  String get label => city ?? stateName ?? 'All India';
  JsonMap toJson() => compact({'state_id': stateId, 'city_id': cityId});
}
