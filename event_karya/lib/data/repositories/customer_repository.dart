import '../../core/constants/api_paths.dart';
import '../../core/network/api_client.dart';
import '../../core/utils/json.dart';
import '../models/common.dart';
import '../models/engagement.dart';
import '../models/request.dart';
import '../requests/event_requests.dart';
import '../requests/support_requests.dart';

/// Event requests and reviews of the signed-in customer.
class CustomerRepository {
  const CustomerRepository(this._api);

  final ApiClient _api;

  Future<Paged<RequestCard>> requests({String? status, int page = 1}) async =>
      Paged.fromJson(
        await _api.postMap(
          ApiPaths.requests,
          compact({'status': status, 'page': page, 'page_size': 20}),
        ),
        RequestCard.fromJson,
      );

  Future<RequestDetail> _detail(String path, JsonMap body) async =>
      RequestDetail.fromJson(await _api.postMap(path, body));

  Future<RequestDetail> request(int id) =>
      _detail(ApiPaths.requestDetail, {'id': id});

  Future<RequestDetail> saveDetails(EventDetailsRequest details) => _detail(
    details.id == null ? ApiPaths.requestCreate : ApiPaths.requestUpdate,
    details.toJson(),
  );

  Future<RequestDetail> addItem(int requestId, RequestItemInput item) =>
      _detail(ApiPaths.itemAdd, item.toAddJson(requestId));

  Future<void> updateItem(int itemId, RequestItemInput item) =>
      _api.post(ApiPaths.itemUpdate, item.toUpdateJson(itemId));

  /// Adds more suppliers to a service whose list ran out.
  Future<void> addSuppliers(int itemId, List<int> listingIds) => _api.post(
    ApiPaths.itemUpdate,
    {'id': itemId, 'preferred_listing_ids': listingIds},
  );

  Future<void> removeItem(int itemId) =>
      _api.post(ApiPaths.itemRemove, {'id': itemId});

  /// The customer has agreed that suppliers are asked one at a time.
  Future<RequestDetail> submit(int id) => _detail(ApiPaths.requestSubmit, {
    'id': id,
    'acknowledge_sequential': true,
  });

  Future<RequestDetail> confirm(int id) =>
      _detail(ApiPaths.requestConfirm, {'id': id});

  Future<RequestDetail> cancel(int id, String reason) =>
      _detail(ApiPaths.requestCancel, {'id': id, 'reason': reason});

  Future<void> delete(int id) => _api.post(ApiPaths.requestDelete, {'id': id});

  Future<void> decide(int leadId, {required bool accept, String reason = ''}) =>
      _api.post(ApiPaths.requestDecision, {
        'lead_id': leadId,
        'decision': accept ? 'ACCEPT' : 'REJECT',
        if (reason.isNotEmpty) 'reason': reason,
      });

  Future<List<TimelineEntry>> timeline(int id) async => [
    for (final row in await _api.postList(ApiPaths.requestTimeline, {'id': id}))
      TimelineEntry.fromJson(row),
  ];

  Future<(List<ReviewToWrite>, Paged<Review>)> reviews({int page = 1}) async {
    final data = await _api.postMap(ApiPaths.customerReviews, {
      'page': page,
      'page_size': 20,
    });
    return (
      data.list('to_review', ReviewToWrite.fromJson),
      Paged.fromJson(data, Review.fromJson),
    );
  }

  Future<Review> writeReview(ReviewRequest review) async => Review.fromJson(
    await _api.postMap(ApiPaths.customerReviewCreate, review.toJson()),
  );
}
