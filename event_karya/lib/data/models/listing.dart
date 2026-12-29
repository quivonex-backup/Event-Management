import '../../core/utils/json.dart';
import 'common.dart';

class ListingMedia {
  ListingMedia.fromJson(JsonMap json)
    : id = json.integer('id'),
      isVideo = json.text('media_type') == 'VIDEO',
      path = json.text('file'),
      url = json.textOrNull('file_url'),
      caption = json.text('caption'),
      isCover = json.flag('is_cover'),
      sortOrder = json.integer('sort_order');

  final int id;
  final bool isVideo;
  final String path;
  final String? url;
  final String caption;
  final bool isCover;
  final int sortOrder;
}

/// A listing card, in browse results and in the supplier's and admin's lists.
class ListingCard {
  ListingCard.fromJson(JsonMap json)
    : id = json.integer('id'),
      title = json.text('title'),
      category = Named.fromJson(
        json['category'] is Map
            ? json.child('category')
            : {'name': json['category']},
      ),
      price = json.text('price'),
      priceUnit = json.text('price_unit'),
      status = json.text('status'),
      businessName = json.text('business_name'),
      supplierId = json.integerOrNull('supplier_id'),
      supplierCity = json.text('supplier_city'),
      cover = json.object('cover', ListingMedia.fromJson),
      ratingAverage = json.number('rating_average'),
      ratingCount = json.integer('rating_count'),
      submittedAt = json.date('submitted_at'),
      createdAt = json.date('created_at');

  final int id;
  final String title;
  final Named category;
  final String price;
  final String priceUnit;
  final String status;
  final String businessName;
  final int? supplierId;
  final String supplierCity;
  final ListingMedia? cover;
  final double? ratingAverage;
  final int ratingCount;
  final DateTime? submittedAt;
  final DateTime? createdAt;

  double get priceValue => double.tryParse(price) ?? 0;
}

class ListingSupplier {
  ListingSupplier.fromJson(JsonMap json)
    : id = json.integer('id'),
      businessName = json.text('business_name'),
      city = json.text('city'),
      state = json.text('state'),
      about = json.text('about'),
      photoPath = json.textOrNull('photo'),
      photoUrl = json.textOrNull('photo_url');

  final int id;
  final String businessName;
  final String city;
  final String state;
  final String about;
  final String? photoPath;
  final String? photoUrl;
}

class ListingDetail extends ListingCard {
  ListingDetail.fromJson(super.json)
    : description = json.text('description'),
      eventTypes = json.list('event_types', Named.fromJson),
      cities = json.list('cities', City.fromJson),
      servesAllCities = json.flag('serves_all_cities'),
      media = json.list('media', ListingMedia.fromJson),
      supplier = json.object('supplier', ListingSupplier.fromJson),
      similar = json.list('similar', ListingCard.fromJson),
      statusReason = json.text('status_reason'),
      reviewedAt = json.date('reviewed_at'),
      updatedAt = json.date('updated_at'),
      supplierEmail = json.text('supplier_email'),
      supplierStatus = json.text('supplier_status'),
      reviewedByEmail = json.text('reviewed_by_email'),
      super.fromJson();

  final String description;
  final List<Named> eventTypes;
  final List<City> cities;
  final bool servesAllCities;
  final List<ListingMedia> media;
  final ListingSupplier? supplier;
  final List<ListingCard> similar;
  final String statusReason;
  final DateTime? reviewedAt;
  final DateTime? updatedAt;

  // Sent to admins only.
  final String supplierEmail;
  final String supplierStatus;
  final String reviewedByEmail;

  List<ListingMedia> get images => media.where((m) => !m.isVideo).toList();
  List<ListingMedia> get videos => media.where((m) => m.isVideo).toList();

  bool serves(int cityId) =>
      servesAllCities || cities.any((city) => city.id == cityId);
}
