import '../../core/utils/json.dart';
import '../models/package.dart';
import 'account_requests.dart';
import 'event_requests.dart';
import 'listing_requests.dart';

/// The listing search with the website's "Type" filter.
class PackageSearch extends ListingSearch {
  const PackageSearch({
    super.text,
    super.categoryId,
    super.eventTypeId,
    super.minPrice,
    super.maxPrice,
    super.sort,
    super.place,
    this.isPackage,
  });

  /// True: packages only. False: single services only. Null: both.
  final bool? isPackage;

  @override
  JsonMap toJson({int page = 1, int pageSize = 20}) => {
    ...super.toJson(page: page, pageSize: pageSize),
    'is_package': ?isPackage,
  };
}

/// A listing that may bundle several services.
class PackageListingRequest extends ListingRequest {
  const PackageListingRequest({
    super.id,
    required super.categoryId,
    required super.title,
    required super.price,
    required super.priceUnit,
    required super.description,
    required super.eventTypeIds,
    required super.cityIds,
    required super.servesAllCities,
    required this.services,
  });

  /// Empty for a single service.
  final List<PackageService> services;

  /// The same package with its rows in the description, for a backend that
  /// cannot store them on their own yet.
  JsonMap toTextJson() => {
    ...toJson(),
    'description': PackageText.write(description, services),
    'package_businesses': const <JsonMap>[],
  };

  @override
  JsonMap toJson() => {
    ...super.toJson(),
    'is_package': services.isNotEmpty,
    'package_businesses': [for (final row in services) row.toJson()],
  };
}

/// The supplier application with its KYC numbers, links and businesses.
class BusinessProfileRequest extends SupplierProfileRequest {
  const BusinessProfileRequest({
    required super.businessName,
    required super.ownerName,
    required super.cityId,
    required super.pincode,
    required super.address,
    required super.about,
    this.aadhaarNumber = '',
    this.visitingCard = '',
    this.shopActNumber = '',
    this.googleMapUrl = '',
    this.instagramUrl = '',
    this.facebookUrl = '',
    this.youtubeUrl = '',
    this.websiteUrl = '',
    this.businesses = const [],
  });

  final String aadhaarNumber;
  final String visitingCard;
  final String shopActNumber;
  final String googleMapUrl;
  final String instagramUrl;
  final String facebookUrl;
  final String youtubeUrl;
  final String websiteUrl;
  final List<PackageService> businesses;

  @override
  JsonMap toJson() => {
    ...super.toJson(),
    'aadhaar_number': aadhaarNumber,
    'visiting_card_details': visitingCard,
    'shop_act_license_number': shopActNumber,
    'google_map_url': googleMapUrl,
    'instagram_url': instagramUrl,
    'facebook_url': facebookUrl,
    'youtube_url': youtubeUrl,
    'website_url': websiteUrl,
    'business_details': [for (final row in businesses) row.toJson()],
    'is_package': businesses.length > 1,
  };
}
