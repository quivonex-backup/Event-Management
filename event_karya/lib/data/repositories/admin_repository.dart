import '../../core/constants/api_paths.dart';
import '../../core/network/api_client.dart';
import '../../core/utils/json.dart';
import '../models/admin.dart';
import '../models/billing.dart';
import '../models/common.dart';
import '../models/engagement.dart';
import '../models/listing.dart';
import '../models/request.dart';

class AdminRepository {
  const AdminRepository(this._api);

  final ApiClient _api;

  Future<Paged<T>> _search<T>(
    String path,
    T Function(JsonMap) read,
    JsonMap filters,
    int page,
  ) async => Paged.fromJson(
    await _api.postMap(path, {
      ...compact(filters),
      'page': page,
      'page_size': 20,
    }),
    read,
  );

  Future<AdminDashboard> dashboard() async =>
      AdminDashboard.fromJson(await _api.getMap(ApiPaths.adminDashboard));

  // Suppliers

  Future<Paged<AdminSupplier>> suppliers(JsonMap filters, int page) =>
      _search(ApiPaths.adminSuppliers, AdminSupplier.fromJson, filters, page);

  Future<AdminSupplier> supplier(int id) async => AdminSupplier.fromJson(
    await _api.postMap(ApiPaths.adminSupplier, {'id': id}),
  );

  /// [action] is `approve`, `reject` or `block`.
  Future<void> supplierAction(int id, String action, String reason) => _api
      .post(ApiPaths.adminSupplierAction(action), {'id': id, 'reason': reason});

  // Users

  Future<Paged<AdminUser>> users(JsonMap filters, int page) =>
      _search(ApiPaths.adminUsers, AdminUser.fromJson, filters, page);

  Future<AdminUser> user(int id) async =>
      AdminUser.fromJson(await _api.postMap(ApiPaths.adminUser, {'id': id}));

  Future<void> setUserBlocked(
    int id, {
    required bool blocked,
    required String reason,
  }) => _api.post(
    blocked ? ApiPaths.adminUserBlock : ApiPaths.adminUserUnblock,
    {'id': id, 'reason': reason},
  );

  /// Admin accounts, for the "assign to" pickers.
  Future<List<AdminUser>> admins() async =>
      (await users({'role': 'ADMIN', 'is_active': true}, 1)).items;

  // Listings

  Future<Paged<ListingCard>> listings(JsonMap filters, int page) =>
      _search(ApiPaths.adminListings, ListingCard.fromJson, filters, page);

  Future<ListingDetail> listing(int id) async => ListingDetail.fromJson(
    await _api.postMap(ApiPaths.adminListing, {'id': id}),
  );

  /// [action] is `approve` or `reject`.
  Future<void> listingAction(int id, String action, String reason) => _api.post(
    ApiPaths.adminListingAction(action),
    {'id': id, 'reason': reason},
  );

  // Event requests

  Future<Paged<RequestCard>> requests(JsonMap filters, int page) =>
      _search(ApiPaths.adminRequests, RequestCard.fromJson, filters, page);

  Future<Map<String, int>> requestCounts() async {
    final data = await _api.getMap(ApiPaths.adminRequestCounts);
    return {for (final key in data.keys) key: data.integer(key)};
  }

  Future<RequestDetail> request(int id) async => RequestDetail.fromJson(
    await _api.postMap(ApiPaths.adminRequest, {'id': id}),
  );

  Future<void> assignRequest(int id, int? adminId) =>
      _api.post(ApiPaths.adminRequestAssign, {'id': id, 'admin_id': adminId});

  Future<void> addRequestNote(int id, String text) =>
      _api.post(ApiPaths.adminRequestNote, {'id': id, 'text': text});

  Future<void> changeRequestStatus(int id, String status, String note) =>
      _api.post(ApiPaths.adminRequestStatus, {
        'id': id,
        'status': status,
        'note': note,
      });

  Future<void> updateRequest(int id, JsonMap changes) =>
      _api.post(ApiPaths.adminRequestUpdate, {'id': id, ...changes});

  Future<List<SupplierSuggestion>> suggestSuppliers(int itemId) async => [
    for (final row in await _api.postList(ApiPaths.adminSuggest, {
      'item_id': itemId,
    }))
      SupplierSuggestion.fromJson(row),
  ];

  Future<void> sendLeads(int itemId, List<int> listingIds, String message) =>
      _api.post(ApiPaths.adminSendLeads, {
        'item_id': itemId,
        'listing_ids': listingIds,
        'message': message,
      });

  Future<void> connect(int leadId, {String? agreedPrice, String? fee}) =>
      _api.post(
        ApiPaths.adminConnect,
        compact({
          'lead_id': leadId,
          'agreed_price': agreedPrice,
          'platform_fee': fee,
        }),
      );

  // Plans, subscriptions, payments

  Future<List<Plan>> plans() async => [
    for (final row in await _api.getList(ApiPaths.adminPlans))
      Plan.fromJson(row),
  ];

  Future<void> savePlan(int? id, JsonMap values) => _api.post(
    '${ApiPaths.adminPlans}${id == null ? 'create' : 'update'}/',
    {'id': ?id, ...values},
  );

  Future<void> deletePlan(int id) =>
      _api.post('${ApiPaths.adminPlans}delete/', {'id': id});

  Future<Paged<Subscription>> subscriptions(JsonMap filters, int page) =>
      _search(
        ApiPaths.adminSubscriptions,
        Subscription.fromJson,
        filters,
        page,
      );

  Future<void> activatePlan(int supplierId, int planId, String note) =>
      _api.post(ApiPaths.adminSubscriptionAction('activate'), {
        'supplier_id': supplierId,
        'plan_id': planId,
        'note': note,
      });

  Future<void> extendSubscription(int id, int days, String reason) => _api.post(
    ApiPaths.adminSubscriptionAction('extend'),
    {'id': id, 'days': days, 'reason': reason},
  );

  Future<void> cancelSubscription(int id, String reason) => _api.post(
    ApiPaths.adminSubscriptionAction('cancel'),
    {'id': id, 'reason': reason},
  );

  Future<Paged<Payment>> payments(JsonMap filters, int page) =>
      _search(ApiPaths.adminPayments, Payment.fromJson, filters, page);

  Future<Payment> payment(int id) async =>
      Payment.fromJson(await _api.postMap(ApiPaths.adminPayment, {'id': id}));

  // Reviews, tickets, announcements

  Future<Paged<Review>> reviews(JsonMap filters, int page) =>
      _search(ApiPaths.adminReviews, Review.fromJson, filters, page);

  Future<void> setReviewHidden(
    int id, {
    required bool hidden,
    String reason = '',
  }) => _api.post(ApiPaths.adminReviewHide, {
    'id': id,
    'hidden': hidden,
    if (hidden) 'reason': reason,
  });

  Future<void> assignTicket(int id, {int? adminId, String? priority}) =>
      _api.post(ApiPaths.adminTicketAssign, {
        'id': id,
        'admin_id': adminId,
        'priority': ?priority,
      });

  Future<void> changeTicketStatus(int id, String status, String note) =>
      _api.post(ApiPaths.adminTicketStatus, {
        'id': id,
        'status': status,
        'note': note,
      });

  Future<int> broadcast({
    required String audience,
    required String title,
    required String body,
    required bool email,
  }) async => (await _api.postMap(ApiPaths.adminBroadcast, {
    'audience': audience,
    'title': title,
    'body': body,
    'send_email': email,
  })).integer('sent');

  // Activity, reports, exports

  Future<Paged<AuditEntry>> auditLog(JsonMap filters, int page) =>
      _search(ApiPaths.adminAudit, AuditEntry.fromJson, filters, page);

  Future<List<ReportInfo>> reports() async =>
      (await _api.getMap(ApiPaths.adminReports))
          .list('results', ReportInfo.fromJson);

  Future<JsonMap> report(String path, JsonMap filters) =>
      _api.postMap(path, compact(filters));

  Future<DownloadedFile> export(String path, JsonMap filters) =>
      _api.download(path, body: compact(filters));

  // Master data. Rows stay as JSON because every kind has its own fields.

  Future<List<JsonMap>> catalogList(String kind, [JsonMap? parent]) =>
      parent == null
      ? _api.getList(ApiPaths.adminCatalog(kind))
      : _api.postList(ApiPaths.adminCatalog(kind), parent);

  Future<Paged<JsonMap>> catalogSearch(
    String kind,
    JsonMap filters,
    int page,
  ) => _search(
    ApiPaths.adminCatalog(kind, 'search'),
    (row) => row,
    filters,
    page,
  );

  Future<void> catalogSave(String kind, int? id, JsonMap values) => _api.post(
    ApiPaths.adminCatalog(kind, id == null ? 'create' : 'update'),
    {'id': ?id, ...values},
  );

  /// [action] is `delete`, `deactivate` or `reactivate`.
  Future<void> catalogAction(String kind, int id, String action) =>
      _api.post(ApiPaths.adminCatalog(kind, action), {'id': id});

  Future<DownloadedFile> csvSample(String kind) =>
      _api.download(ApiPaths.adminCatalog(kind, 'csv-sample'), method: 'GET');

  Future<ImportResult> importCsv(
    String kind,
    UploadFile file, {
    required bool dryRun,
  }) async => ImportResult.fromJson(
    await _api.upload(
      ApiPaths.adminCatalog(kind, 'csv-upload'),
      fields: {'dry_run': dryRun},
      files: {'file': file},
    ),
  );
}
