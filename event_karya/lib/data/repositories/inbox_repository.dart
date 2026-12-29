import '../../core/constants/api_paths.dart';
import '../../core/network/api_client.dart';
import '../../core/utils/json.dart';
import '../models/common.dart';
import '../models/engagement.dart';
import '../requests/support_requests.dart';

/// Notifications and help tickets. The three roles have the same calls under
/// `customer/`, `supplier/` and `admin/`.
class InboxRepository {
  const InboxRepository(this._api, this.role);

  final ApiClient _api;
  final String role;

  Future<int> unreadCount() async =>
      (await _api.getMap(ApiPaths.unreadCount(role))).integer('unread_count');

  Future<Paged<AppNotification>> notifications({
    bool unreadOnly = false,
    int page = 1,
  }) async => Paged.fromJson(
    await _api.postMap(ApiPaths.notifications(role), {
      if (unreadOnly) 'is_read': false,
      'page': page,
      'page_size': 20,
    }),
    AppNotification.fromJson,
  );

  Future<void> markRead(List<int> ids) =>
      _api.post(ApiPaths.markRead(role), {'ids': ids});
  Future<void> markAllRead() =>
      _api.post(ApiPaths.markRead(role), {'all': true});
  Future<void> deleteNotifications(List<int> ids) =>
      _api.post(ApiPaths.deleteNotifications(role), {'ids': ids});
  Future<void> deleteAllNotifications() =>
      _api.post(ApiPaths.deleteNotifications(role), {'all': true});

  Future<void> registerDevice(String token, String platform) => _api.post(
    ApiPaths.registerDevice(role),
    {'token': token, 'platform': platform},
  );
  Future<void> unregisterDevice(String token) =>
      _api.post(ApiPaths.unregisterDevice(role), {'token': token});

  Future<Paged<TicketCard>> tickets({
    JsonMap filters = const {},
    int page = 1,
  }) async => Paged.fromJson(
    await _api.postMap(ApiPaths.tickets(role), {
      ...compact(filters),
      'page': page,
      'page_size': 20,
    }),
    TicketCard.fromJson,
  );

  Future<Ticket> ticket(int id) async => Ticket.fromJson(
    await _api.postMap(ApiPaths.ticketDetail(role), {'id': id}),
  );

  Future<Ticket> createTicket(TicketRequest request, {UploadFile? file}) async {
    final path = ApiPaths.ticketCreate(role);
    return Ticket.fromJson(
      file == null
          ? await _api.postMap(path, request.toJson())
          : await _api.upload(
              path,
              fields: request.toJson(),
              files: {'attachment': file},
            ),
    );
  }

  /// [status] is for admins only: the ticket's status after the reply.
  Future<void> reply(
    int id,
    String message, {
    UploadFile? file,
    String? status,
  }) {
    final path = ApiPaths.ticketReply(role);
    final body = {'id': id, 'message': message, 'status': ?status};
    return file == null
        ? _api.post(path, body)
        : _api.upload(path, fields: body, files: {'attachment': file});
  }

  /// Customers and suppliers only. Admins change the status instead.
  Future<void> closeTicket(int id) =>
      _api.post(ApiPaths.ticketClose(role), {'id': id});
}
