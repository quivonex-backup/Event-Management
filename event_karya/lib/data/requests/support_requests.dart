import '../../core/utils/json.dart';

class TicketRequest {
  const TicketRequest({
    required this.subject,
    required this.category,
    required this.message,
    this.requestId,
  });

  final String subject;
  final String category;
  final String message;
  final int? requestId;

  JsonMap toJson() => {
    'subject': subject,
    'category': category,
    'message': message,
    'request_id': ?requestId,
  };
}

class ReviewRequest {
  const ReviewRequest({
    required this.connectionId,
    required this.rating,
    required this.comment,
    required this.delivered,
  });

  final int connectionId;
  final int rating;
  final String comment;
  final bool delivered;

  JsonMap toJson() => {
    'connection_id': connectionId,
    'rating': rating,
    'comment': comment,
    'delivered': delivered,
  };
}
