import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import 'account.dart';
import 'listing.dart';

/// One service inside a ready-made package, or one business of a supplier.
class PackageService {
  const PackageService({
    required this.category,
    this.details = '',
    this.price = '',
    this.priceUnit = 'PER_EVENT',
  });

  PackageService.fromJson(JsonMap json)
    : category = json.text('category'),
      details = json.text('details'),
      price = json.text('price'),
      priceUnit = json.textOrNull('price_unit') ?? '';

  final String category;
  final String details;
  final String price;
  final String priceUnit;

  double get priceValue => double.tryParse(price) ?? 0;

  /// The website's rule: food without a unit is priced per plate.
  bool get isPerPlate =>
      priceUnit == 'PER_PLATE' ||
      (priceUnit.isEmpty &&
          RegExp('cater', caseSensitive: false).hasMatch(category));

  double totalFor(int? guests) =>
      isPerPlate && (guests ?? 0) > 0 ? priceValue * guests! : priceValue;

  JsonMap toJson() => {
    'category': category,
    'details': details,
    'price': price.isEmpty ? '0' : price,
    'price_unit': priceUnit.isEmpty ? 'PER_EVENT' : priceUnit,
  };
}

/// A listing card that knows whether it is a ready-made package.
class PackageListing extends ListingCard {
  PackageListing.fromJson(super.json)
    : isPackage = json.flag('is_package'),
      services = json.list('package_businesses', PackageService.fromJson),
      super.fromJson();

  final bool isPackage;
  final List<PackageService> services;
}

class PackageDetail extends ListingDetail {
  factory PackageDetail.fromJson(JsonMap json) =>
      PackageDetail._(PackageText.read(json));

  PackageDetail._(super.json)
    : isPackage = json.flag('is_package'),
      services = json.list('package_businesses', PackageService.fromJson),
      related = json.list('similar', PackageListing.fromJson),
      super.fromJson();

  final bool isPackage;
  final List<PackageService> services;

  /// `similar`, with the package details of each card.
  final List<PackageListing> related;
}

/// The rows of a package as lines at the end of the description. The backend
/// of December 2026 answers a listing with `package_businesses` with an error
/// 500, so the rows travel here until it can store them. Customers read them
/// on the website as well.
abstract final class PackageText {
  static const _title = 'In this package:';
  static final _line = RegExp(r'^• (.+?) \(₹([\d.]+) (per \w+)\)(?:: (.*))?$');

  static String write(String description, List<PackageService> services) => [
    description,
    '',
    _title,
    for (final row in services)
      '• ${row.category} (₹${row.price} '
          '${priceUnits[row.priceUnit] ?? 'per event'})'
          '${row.details.isEmpty ? '' : ': ${row.details.replaceAll(RegExp(r'\s*\n\s*'), ', ')}'}',
  ].join('\n').trim();

  /// Moves the lines back to `package_businesses`.
  static JsonMap read(JsonMap json) {
    final text = json.text('description');
    final start = text.lastIndexOf(_title);
    if (!json.flag('is_package') ||
        start < 0 ||
        json.list('package_businesses', PackageService.fromJson).isNotEmpty) {
      return json;
    }
    final rows = <JsonMap>[];
    final rest = <String>[];
    for (final line in text.substring(start + _title.length).split('\n')) {
      final match = _line.firstMatch(line.trim());
      if (match == null) {
        rest.add(line);
        continue;
      }
      rows.add(
        PackageService(
          category: match[1]!,
          price: match[2]!,
          priceUnit: priceUnits.entries
              .firstWhere(
                (unit) => unit.value == match[3],
                orElse: () => priceUnits.entries.first,
              )
              .key,
          details: match[4] ?? '',
        ).toJson(),
      );
    }
    return rows.isEmpty
        ? json
        : {
            ...json,
            'package_businesses': rows,
            'description': '${text.substring(0, start)}${rest.join('\n')}'
                .trim(),
          };
  }
}

bool isPackageListing(ListingCard listing) => switch (listing) {
  PackageListing(:final isPackage) => isPackage,
  PackageDetail(:final isPackage) => isPackage,
  _ => false,
};

/// What a listing bundles, whichever model carries it. Empty for a single
/// service.
List<PackageService> packageServices(ListingCard listing) => switch (listing) {
  PackageListing(isPackage: true, :final services) => services,
  PackageDetail(isPackage: true, :final services) => services,
  _ => const [],
};

/// The supplier's profile with the details the new application asks for.
class BusinessProfile extends SupplierProfile {
  BusinessProfile.fromJson(super.json)
    : aadhaarNumber = json.text('aadhaar_number'),
      visitingCard = json.text('visiting_card_details'),
      shopActNumber = json.text('shop_act_license_number'),
      googleMapUrl = json.text('google_map_url'),
      instagramUrl = json.text('instagram_url'),
      facebookUrl = json.text('facebook_url'),
      youtubeUrl = json.text('youtube_url'),
      websiteUrl = json.text('website_url'),
      businesses = json.list('business_details', PackageService.fromJson),
      isPackage = json.flag('is_package'),
      hasBankCheck = json.containsKey('bank_verified'),
      super.fromJson();

  final String aadhaarNumber;
  final String visitingCard;
  final String shopActNumber;
  final String googleMapUrl;
  final String instagramUrl;
  final String facebookUrl;
  final String youtubeUrl;
  final String websiteUrl;
  final List<PackageService> businesses;
  final bool isPackage;

  /// The latest backend no longer sends the bank fields.
  final bool hasBankCheck;
}

/// The KYC papers the website asks for now.
const kycPapers = {
  'AADHAAR_CARD': 'Aadhaar Card',
  'VISITING_CARD': 'Visiting Card',
  'SHOP_ACT_LICENSE': 'Shop Act License',
};

/// The server's Razorpay order for the repeat event fee.
class FeeOrder {
  FeeOrder.fromJson(JsonMap json)
    : alreadyPaid = json.flag('is_fee_paid'),
      orderId = json.text('order_id'),
      amountPaise = json.integer('amount'),
      currency = json.text('currency'),
      keyId = json.text('key_id');

  final bool alreadyPaid;
  final String orderId;
  final int amountPaise;
  final String currency;
  final String keyId;

  JsonMap get checkout => {
    'key': keyId,
    'amount': amountPaise,
    'currency': currency,
    'order_id': orderId,
    'name': 'Event Karya',
    'description': 'Event request submission fee',
  };
}
