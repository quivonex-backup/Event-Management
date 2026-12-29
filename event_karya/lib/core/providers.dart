import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../data/repositories/admin_repository.dart';
import '../data/repositories/auth_repository.dart';
import '../data/repositories/catalog_repository.dart';
import '../data/repositories/customer_repository.dart';
import '../data/repositories/inbox_repository.dart';
import '../data/repositories/supplier_repository.dart';
import 'constants/app_config.dart';
import 'network/api_client.dart';
import 'storage/session_store.dart';

/// Loaded in `main` before the first frame.
final prefsProvider = Provider<SharedPreferences>(
  (ref) => throw StateError('prefsProvider must be overridden'),
);

final sessionStoreProvider = Provider<SessionStore>(
  (ref) => const SecureSessionStore(),
);

abstract final class PrefKeys {
  static const serverUrl = 'server_url';
  static const themeMode = 'theme_mode';
  static const side = 'supplier_view';
  static const place = 'place_filter';
  static const shortlist = 'shortlist';
  static const draft = 'package_draft';
  static const termsAccepted = 'terms_accepted';
}

final apiClientProvider = Provider<ApiClient>((ref) {
  final saved = AppConfig.allowServerChange
      ? ref.read(prefsProvider).getString(PrefKeys.serverUrl)
      : null;
  return ApiClient(
    store: ref.watch(sessionStoreProvider),
    baseUrl: saved ?? AppConfig.defaultApiBaseUrl,
  );
});

final authRepositoryProvider = Provider(
  (ref) => AuthRepository(ref.watch(apiClientProvider)),
);
final catalogRepositoryProvider = Provider(
  (ref) => CatalogRepository(ref.watch(apiClientProvider)),
);
final customerRepositoryProvider = Provider(
  (ref) => CustomerRepository(ref.watch(apiClientProvider)),
);
final supplierRepositoryProvider = Provider(
  (ref) => SupplierRepository(ref.watch(apiClientProvider)),
);
final adminRepositoryProvider = Provider(
  (ref) => AdminRepository(ref.watch(apiClientProvider)),
);

/// The argument is the API scope: `customer`, `supplier` or `admin`.
final inboxRepositoryProvider = Provider.family<InboxRepository, String>(
  (ref, role) => InboxRepository(ref.watch(apiClientProvider), role),
);

/// Groups of data that change together. Screens watch a topic, and a change
/// anywhere in the app reloads every screen that shows it.
enum Topic {
  account,
  requests,
  reviews,
  listings,
  leads,
  subscription,
  notifications,
  tickets,
  adminSuppliers,
  adminUsers,
  adminListings,
  adminRequests,
  adminPlans,
  adminSubscriptions,
  adminReviews,
  adminCatalog,
}

class TopicVersion extends Notifier<int> {
  TopicVersion(this.topic);

  final Topic topic;

  @override
  int build() => 0;

  void changed() => state++;
}

final topicProvider = NotifierProvider.family<TopicVersion, int, Topic>(
  TopicVersion.new,
);

extension TopicRef on WidgetRef {
  /// Tells every screen showing [topics] to load again.
  void changed(Topic topic, [Topic? second, Topic? third]) {
    for (final item in [topic, ?second, ?third]) {
      read(topicProvider(item).notifier).changed();
    }
  }
}
