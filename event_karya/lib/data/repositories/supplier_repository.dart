import '../../core/constants/api_paths.dart';
import '../../core/network/api_client.dart';
import '../../core/utils/json.dart';
import '../models/account.dart';
import '../models/billing.dart';
import '../models/common.dart';
import '../models/engagement.dart';
import '../models/lead.dart';
import '../models/listing.dart';
import '../requests/account_requests.dart';
import '../requests/listing_requests.dart';

class SupplierRepository {
  const SupplierRepository(this._api);

  final ApiClient _api;

  Future<SupplierDashboard> dashboard() async =>
      SupplierDashboard.fromJson(await _api.getMap(ApiPaths.supplierDashboard));

  // Business profile and KYC

  Future<SupplierProfile> profile() async =>
      SupplierProfile.fromJson(await _api.getMap(ApiPaths.supplierProfile));

  Future<SupplierProfile> updateProfile(SupplierProfileRequest request) async =>
      SupplierProfile.fromJson(
        asMap(await _api.patch(ApiPaths.supplierProfile, request.toJson())),
      );

  Future<List<KycDocument>> documents() async => [
    for (final row in await _api.getList(ApiPaths.kycDocuments))
      KycDocument.fromJson(row),
  ];

  Future<void> uploadDocument(
    String type,
    UploadFile file, {
    void Function(double)? onProgress,
  }) => _api.upload(
    ApiPaths.kycUpload,
    fields: {'document_type': type},
    files: {'file': file},
    onProgress: onProgress,
  );

  Future<void> deleteDocument(int id) =>
      _api.post(ApiPaths.kycDelete, {'id': id});

  Future<BankCheck> verifyBank(BankCheckRequest request) async =>
      BankCheck.fromJson(
        await _api.postMap(ApiPaths.verifyBank, request.toJson()),
      );

  // Listings

  Future<Paged<ListingCard>> listings({String? status, int page = 1}) async =>
      Paged.fromJson(
        await _api.postMap(
          ApiPaths.listings,
          compact({'status': status, 'page': page, 'page_size': 20}),
        ),
        ListingCard.fromJson,
      );

  Future<ListingDetail> _listing(String path, JsonMap body) async =>
      ListingDetail.fromJson(await _api.postMap(path, body));

  Future<ListingDetail> listing(int id) =>
      _listing(ApiPaths.listingDetail, {'id': id});

  Future<ListingDetail> saveListing(ListingRequest request) => _listing(
    request.id == null ? ApiPaths.listingCreate : ApiPaths.listingUpdate,
    request.toJson(),
  );

  Future<void> deleteListing(int id) =>
      _api.post(ApiPaths.listingDelete, {'id': id});
  Future<void> submitListing(int id) =>
      _api.post(ApiPaths.listingSubmit, {'id': id});
  Future<void> pauseListing(int id) =>
      _api.post(ApiPaths.listingPause, {'id': id});
  Future<void> resumeListing(int id) =>
      _api.post(ApiPaths.listingResume, {'id': id});

  Future<void> uploadMedia(
    int listingId,
    UploadFile file, {
    void Function(double)? onProgress,
  }) => _api.upload(
    ApiPaths.mediaUpload,
    fields: {'listing_id': listingId},
    files: {'file': file},
    onProgress: onProgress,
  );

  Future<void> deleteMedia(int id) =>
      _api.post(ApiPaths.mediaDelete, {'id': id});
  Future<void> setCover(int id) => _api.post(ApiPaths.mediaCover, {'id': id});
  Future<void> reorderMedia(int listingId, List<int> ids) => _api.post(
    ApiPaths.mediaReorder,
    {'listing_id': listingId, 'media_ids': ids},
  );

  // Leads

  Future<Paged<LeadCard>> leads({
    String? status,
    int page = 1,
    int pageSize = 20,
  }) async => Paged.fromJson(
    await _api.postMap(
      ApiPaths.leads,
      compact({'status': status, 'page': page, 'page_size': pageSize}),
    ),
    LeadCard.fromJson,
  );

  Future<LeadDetail> lead(int id) async =>
      LeadDetail.fromJson(await _api.postMap(ApiPaths.leadDetail, {'id': id}));

  Future<void> acceptLead(int id, String message) =>
      _api.post(ApiPaths.leadAccept, {'id': id, 'message': message});
  Future<void> quoteLead(int id, String price, String message) => _api.post(
    ApiPaths.leadQuote,
    {'id': id, 'quoted_price': price, 'message': message},
  );
  Future<void> declineLead(int id, String reason) =>
      _api.post(ApiPaths.leadDecline, {'id': id, 'reason': reason});
  Future<void> markDone(int id) => _api.post(ApiPaths.leadDone, {'id': id});

  // Reviews

  Future<(ReviewSummary, Paged<Review>)> reviews({
    int? rating,
    int page = 1,
  }) async {
    final data = await _api.postMap(
      ApiPaths.supplierReviews,
      compact({'rating': rating, 'page': page, 'page_size': 20}),
    );
    return (
      ReviewSummary.fromJson(data.child('summary')),
      Paged.fromJson(data, Review.fromJson),
    );
  }

  Future<void> replyToReview(int id, String reply) =>
      _api.post(ApiPaths.supplierReviewReply, {'id': id, 'reply': reply});

  // Subscription and payments

  Future<List<Plan>> plans() async => [
    for (final row in await _api.getList(ApiPaths.plans)) Plan.fromJson(row),
  ];

  Future<SubscriptionStatus> subscription() async =>
      SubscriptionStatus.fromJson(await _api.getMap(ApiPaths.subscription));

  Future<List<Subscription>> subscriptionHistory() async => [
    for (final row in await _api.getList(ApiPaths.subscriptionHistory))
      Subscription.fromJson(row),
  ];

  Future<PaymentOrder> createOrder(int planId) async => PaymentOrder.fromJson(
    await _api.postMap(ApiPaths.paymentOrder, {'plan_id': planId}),
  );

  Future<Payment> verifyPayment({
    required String orderId,
    required String paymentId,
    required String signature,
  }) async => Payment.fromJson(
    await _api.postMap(ApiPaths.paymentVerify, {
      'razorpay_order_id': orderId,
      'razorpay_payment_id': paymentId,
      'razorpay_signature': signature,
    }),
  );

  Future<Paged<Payment>> payments({String? status, int page = 1}) async =>
      Paged.fromJson(
        await _api.postMap(
          ApiPaths.payments,
          compact({'status': status, 'page': page, 'page_size': 20}),
        ),
        Payment.fromJson,
      );

  Future<Invoice> invoice(int paymentId) async =>
      Invoice.fromJson(await _api.postMap(ApiPaths.invoice, {'id': paymentId}));
}
