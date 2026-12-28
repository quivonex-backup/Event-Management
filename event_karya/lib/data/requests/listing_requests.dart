import '../../core/utils/json.dart';

class ListingRequest {
  const ListingRequest({
    this.id,
    required this.categoryId,
    required this.title,
    required this.price,
    required this.priceUnit,
    required this.description,
    required this.eventTypeIds,
    required this.cityIds,
    required this.servesAllCities,
  });

  /// Set when an existing listing is changed.
  final int? id;
  final int categoryId;
  final String title;
  final String price;
  final String priceUnit;
  final String description;
  final List<int> eventTypeIds;
  final List<int> cityIds;
  final bool servesAllCities;

  JsonMap toJson() => {
    'id': ?id,
    'category_id': categoryId,
    'title': title,
    'price': price,
    'price_unit': priceUnit,
    'description': description,
    'event_type_ids': eventTypeIds,
    'serves_all_cities': servesAllCities,
    'city_ids': servesAllCities ? <int>[] : cityIds,
  };
}
