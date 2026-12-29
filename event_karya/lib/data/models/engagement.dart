import '../../core/utils/json.dart';

class Review {
  Review.fromJson(JsonMap json)
    : id = json.integer('id'),
      rating = json.integer('rating'),
      comment = json.text('comment'),
      customerName = json.text('customer_name'),
      service = json.text('service'),
      eventType = json.text('event_type'),
      listingTitle = json.text('listing_title'),
      businessName = json.text('business_name'),
      requestId = json.integerOrNull('request_id'),
      delivered = json.flagOrNull('delivered') ?? true,
      isHidden = json.flag('is_hidden'),
      hiddenReason = json.text('hidden_reason'),
      reply = json.text('supplier_reply'),
      repliedAt = json.date('replied_at'),
      createdAt = json.date('created_at'),
      ticketId = json.integerOrNull('ticket_id'),
      ticketIds = [
        for (final id in (json['ticket_ids'] as List?) ?? []) id as int,
      ],
      customerEmail = json.text('customer_email');

  final int id;
  final int rating;
  final String comment;
  final String customerName;
  final String service;
  final String eventType;
  final String listingTitle;
  final String businessName;
  final int? requestId;
  final bool delivered;
  final bool isHidden;
  final String hiddenReason;
  final String reply;
  final DateTime? repliedAt;
  final DateTime? createdAt;
  final int? ticketId;
  final List<int> ticketIds;
  final String customerEmail;
}

class ReviewSummary {
  ReviewSummary.fromJson(JsonMap json)
    : average = json.number('average'),
      count = json.integer('count'),
      stars = {
        for (var star = 5; star >= 1; star--)
          star: json.child('stars').integer('$star'),
      };

  final double? average;
  final int count;
  final Map<int, int> stars;
}

/// A connected supplier the customer can still rate.
class ReviewToWrite {
  ReviewToWrite.fromJson(JsonMap json)
    : connectionId = json.integer('connection_id'),
      eventType = json.text('event_type'),
      eventDate = json.date('event_date'),
      service = json.text('service'),
      businessName = json.text('business_name'),
      listingTitle = json.text('listing_title');

  final int connectionId;
  final String eventType;
  final DateTime? eventDate;
  final String service;
  final String businessName;
  final String listingTitle;
}

class AppNotification {
  AppNotification.fromJson(JsonMap json)
    : id = json.integer('id'),
      kind = json.text('kind'),
      title = json.text('title'),
      body = json.text('body'),
      data = json.child('data'),
      isRead = json.flag('is_read'),
      createdAt = json.date('created_at');

  final int id;
  final String kind;
  final String title;
  final String body;
  final JsonMap data;
  final bool isRead;
  final DateTime? createdAt;
}

class TicketCard {
  TicketCard.fromJson(JsonMap json)
    : id = json.integer('id'),
      subject = json.text('subject'),
      category = json.text('category'),
      status = json.text('status'),
      statusLabel = json.text('status_label'),
      priority = json.text('priority'),
      requestId = json.integerOrNull('request_id'),
      reviewId = json.integerOrNull('review_id'),
      lastMessageAt = json.date('last_message_at'),
      createdAt = json.date('created_at'),
      role = json.text('role'),
      userEmail = json.text('user_email'),
      userPhone = json.text('user_phone'),
      userId = json.integerOrNull('user_id'),
      assignedToId = json.integerOrNull('assigned_to_id'),
      assignedToEmail = json.textOrNull('assigned_to_email');

  static const categories = {
    'PAYMENT': 'Payment',
    'REQUEST': 'Event request',
    'DELIVERY': 'Service delivery',
    'LISTING': 'Listing',
    'ACCOUNT': 'Account',
    'OTHER': 'Something else',
  };

  final int id;
  final String subject;
  final String category;
  final String status;
  final String statusLabel;
  final String priority;
  final int? requestId;
  final int? reviewId;
  final DateTime? lastMessageAt;
  final DateTime? createdAt;

  // Sent to admins only.
  final String role;
  final String userEmail;
  final String userPhone;
  final int? userId;
  final int? assignedToId;
  final String? assignedToEmail;

  bool get isClosed => status == 'CLOSED';
}

class TicketMessage {
  TicketMessage.fromJson(JsonMap json)
    : id = json.integer('id'),
      isStaff = json.flag('is_staff'),
      author = json.text('author_name'),
      text = json.text('text'),
      attachmentPath = json.textOrNull('attachment'),
      attachmentUrl = json.textOrNull('attachment_url'),
      attachmentName = json.text('attachment_name'),
      attachmentType = json.text('attachment_type'),
      createdAt = json.date('created_at');

  final int id;
  final bool isStaff;
  final String author;
  final String text;
  final String? attachmentPath;
  final String? attachmentUrl;
  final String attachmentName;
  final String attachmentType;
  final DateTime? createdAt;

  bool get isImage => attachmentType.startsWith('image/');
}

class Ticket extends TicketCard {
  Ticket.fromJson(super.json)
    : messages = json.list('messages', TicketMessage.fromJson),
      super.fromJson();

  final List<TicketMessage> messages;
}
