import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers.dart';
import '../../data/repositories/package_repository.dart';
import '../authentication/auth_controller.dart';

final _isApprovedProvider = authProvider.select(
  (auth) => auth.user?.isApprovedSupplier ?? false,
);

/// The dashboard also feeds the badge on the Leads tab. The backend only
/// answers it for approved suppliers, so others get null.
final supplierDashboardProvider = FutureProvider.autoDispose((ref) async {
  if (!ref.watch(_isApprovedProvider)) return null;
  for (final topic in const [
    Topic.leads,
    Topic.listings,
    Topic.subscription,
    Topic.reviews,
    Topic.tickets,
  ]) {
    ref.watch(topicProvider(topic));
  }
  return ref.watch(supplierRepositoryProvider).dashboard();
});

final supplierProfileProvider = FutureProvider.autoDispose((ref) {
  ref.watch(topicProvider(Topic.account));
  return ref.watch(packageRepositoryProvider).businessProfile();
});

final kycDocumentsProvider = FutureProvider.autoDispose((ref) {
  ref.watch(topicProvider(Topic.account));
  return ref.watch(supplierRepositoryProvider).documents();
});

final leadProvider = FutureProvider.autoDispose.family((ref, int id) {
  ref.watch(topicProvider(Topic.leads));
  return ref.watch(supplierRepositoryProvider).lead(id);
});

final myListingProvider = FutureProvider.autoDispose.family((ref, int id) {
  ref.watch(topicProvider(Topic.listings));
  return ref.watch(packageRepositoryProvider).myListing(id);
});

final subscriptionProvider = FutureProvider.autoDispose((ref) {
  ref.watch(topicProvider(Topic.subscription));
  return ref.watch(supplierRepositoryProvider).subscription();
});
