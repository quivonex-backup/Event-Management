import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/constants/api_paths.dart';
import '../../core/exceptions/api_exception.dart';
import '../../core/network/api_client.dart';
import '../../core/providers.dart';
import '../../core/utils/json.dart';
import '../models/common.dart';
import '../models/package.dart';
import '../requests/package_requests.dart';

final packageRepositoryProvider = Provider(
  (ref) => PackageRepository(ref.watch(apiClientProvider)),
);

/// The same listing and profile calls as before, read with their package
/// details.
class PackageRepository {
  const PackageRepository(this._api);

  final ApiClient _api;

  Future<Paged<PackageListing>> search(
    PackageSearch search, {
    int page = 1,
    int pageSize = 20,
  }) async => Paged.fromJson(
    await _api.postMap(
      ApiPaths.browseListings,
      search.toJson(page: page, pageSize: pageSize),
    ),
    PackageListing.fromJson,
  );

  Future<PackageDetail> listing(
    int id, [
    LocationFilter place = const LocationFilter(),
  ]) async => PackageDetail.fromJson(
    await _api.postMap(ApiPaths.browseListing, {'id': id, ...place.toJson()}),
  );

  Future<Paged<PackageListing>> myListings({
    String? status,
    int page = 1,
  }) async => Paged.fromJson(
    await _api.postMap(ApiPaths.listings, {
      'status': ?status,
      'page': page,
      'page_size': 20,
    }),
    PackageListing.fromJson,
  );

  /// Creates or changes a listing. The latest backend fails with an error 500
  /// on the rows of a package, before it saves anything. The rows then go into
  /// the description, see [PackageText].
  Future<PackageDetail> saveListing(PackageListingRequest request) async {
    final path = request.id == null
        ? ApiPaths.listingCreate
        : ApiPaths.listingUpdate;
    JsonMap saved;
    try {
      saved = await _api.postMap(path, request.toJson());
    } on ApiException catch (error) {
      if (error.statusCode != 500 || request.services.isEmpty) rethrow;
      saved = await _api.postMap(path, request.toTextJson());
    }
    return PackageDetail.fromJson(saved);
  }

  /// One of the supplier's own listings.
  Future<PackageDetail> myListing(int id) async => PackageDetail.fromJson(
    await _api.postMap(ApiPaths.listingDetail, {'id': id}),
  );

  Future<BusinessProfile> businessProfile() async =>
      BusinessProfile.fromJson(await _api.getMap(ApiPaths.supplierProfile));
}
