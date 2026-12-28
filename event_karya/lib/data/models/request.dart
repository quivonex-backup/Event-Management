import '../../core/utils/json.dart';
import 'common.dart';

class ListingRef {
  ListingRef.fromJson(JsonMap json)
    : id = json.integer('id'),
      title = json.text('title'),
      price = json.text('price'),
      priceUnit = json.text('price_unit');

  final int id;
  final String title;
  final String price;
  final String priceUnit;
}

class RequestCard {
  RequestCard.fromJson(JsonMap json)
    : id = json.integer('id'),
      eventType = json['event_type'] is Map
          ? Named.fromJson(json.child('event_type'))
          : Named(0, json.text('event_type')),
      eventDate = json.date('event_date'),
      city = City.fromJson(json.child('city')),
      guestCount = json.integerOrNull('guest_count'),
      status = json.text('status'),
      itemCount = json.integer('item_count'),
      createdAt = json.date('created_at'),
      submittedAt = json.date('submitted_at'),
      customerId = json.integerOrNull('customer_id'),
      customerEmail = json.text('customer_email'),
      assignedToEmail = json.textOrNull('assigned_to_email');

  final int id;
  final Named eventType;
  final DateTime? eventDate;
  final City city;
  final int? guestCount;
  final String status;
  final int itemCount;
  final DateTime? createdAt;
  final DateTime? submittedAt;

  // Sent to admins only.
  final int? customerId;
  final String customerEmail;
  final String? assignedToEmail;

  bool get isDraft => status == 'DRAFT';
  bool get isOpen => const [
    'SUBMITTED',
    'UNDER_REVIEW',
    'SUPPLIERS_CONTACTED',
    'CONFIRMED',
  ].contains(status);
}

class SupplierPreference {
  SupplierPreference.fromJson(JsonMap json)
    : id = json.integer('id'),
      listing = ListingRef.fromJson(json.child('listing')),
      businessName = json.text('business_name'),
      priority = json.integer('priority'),
      status = json.text('status');

  final int id;
  final ListingRef listing;
  final String businessName;
  final int priority;
  final String status;
}

/// A question to one supplier for one service, as the customer or admin
/// sees it.
class RequestLead {
  RequestLead.fromJson(JsonMap json)
    : id = json.integer('id'),
      supplierId = json.integer('supplier_id'),
      businessName = json.text('business_name'),
      listing = json['listing'] is Map
          ? json.child('listing').text('title')
          : json.text('listing'),
      status = json.text('status'),
      adminMessage = json.text('admin_message'),
      supplierMessage = json.text('supplier_message'),
      quotedPrice = json.textOrNull('quoted_price'),
      declineReason = json.text('decline_reason'),
      expiresAt = json.date('expires_at'),
      respondedAt = json.date('responded_at'),
      decision = json.text('customer_decision_status'),
      decisionDeadline = json.date('customer_decision_deadline'),
      isConnected = json.flag('is_connected');

  final int id;
  final int supplierId;
  final String businessName;
  final String listing;
  final String status;
  final String adminMessage;
  final String supplierMessage;
  final String? quotedPrice;
  final String declineReason;
  final DateTime? expiresAt;
  final DateTime? respondedAt;
  final String decision;
  final DateTime? decisionDeadline;
  final bool isConnected;

  bool get isPositive => status == 'ACCEPTED' || status == 'QUOTED';
  bool get waitsForCustomer => isPositive && decision == 'PENDING';
}

class RequestItem {
  RequestItem.fromJson(JsonMap json)
    : id = json.integer('id'),
      category = Named.fromJson(json.child('category')),
      preferredListing = json.object('preferred_listing', ListingRef.fromJson),
      quantity = json.integer('quantity'),
      notes = json.text('notes'),
      selectionStatus = json.text('selection_status'),
      preferences = json.list(
        'supplier_preferences',
        SupplierPreference.fromJson,
      ),
      leads = json.list('leads', RequestLead.fromJson);

  final int id;
  final Named category;
  final ListingRef? preferredListing;
  final int quantity;
  final String notes;
  final String selectionStatus;
  final List<SupplierPreference> preferences;
  final List<RequestLead> leads;

  /// Chosen listings, first choice first.
  List<ListingRef> get rankedListings {
    if (preferences.isEmpty) return [?preferredListing];
    final sorted = [...preferences]
      ..sort((a, b) => a.priority.compareTo(b.priority));
    return [for (final row in sorted) row.listing];
  }

  RequestLead? get waitingLead =>
      leads.where((lead) => lead.waitsForCustomer).firstOrNull;
}

class ConnectedSupplier {
  ConnectedSupplier.fromJson(JsonMap json)
    : id = json.integer('id'),
      requestItemId = json.integerOrNull('request_item_id'),
      category = json['category'] is Map
          ? json.child('category').text('name')
          : json.text('category'),
      supplierId = json.child('supplier').integer('id'),
      businessName = json.child('supplier').text('business_name'),
      ownerName = json.child('supplier').text('owner_name'),
      city = json.child('supplier').text('city'),
      email = json.child('supplier').text('email'),
      phone = json.child('supplier').text('phone'),
      photoUrl = json.child('supplier').textOrNull('photo_url'),
      agreedPrice = json.textOrNull('agreed_price'),
      platformFee = json.textOrNull('platform_fee'),
      connectedAt = json.date('connected_at'),
      jobDoneAt = json.date('job_done_at');

  final int id;
  final int? requestItemId;
  final String category;
  final int supplierId;
  final String businessName;
  final String ownerName;
  final String city;
  final String email;
  final String phone;
  final String? photoUrl;
  final String? agreedPrice;
  final String? platformFee;
  final DateTime? connectedAt;
  final DateTime? jobDoneAt;
}

class AdminNote {
  AdminNote.fromJson(JsonMap json)
    : author = json.text('author_email'),
      text = json.text('text'),
      createdAt = json.date('created_at');

  final String author;
  final String text;
  final DateTime? createdAt;
}

class RequestDetail extends RequestCard {
  RequestDetail.fromJson(super.json)
    : venueType = json.object('venue_type', Named.fromJson),
      venue = json.text('venue'),
      venueAddress = json.text('venue_address'),
      landmark = json.text('landmark'),
      venuePincode = json.text('venue_pincode'),
      budget = json.textOrNull('budget'),
      notes = json.text('notes'),
      cancelReason = json.text('cancel_reason'),
      items = json.list('items', RequestItem.fromJson),
      estimatedTotal = json.text('estimated_total'),
      connections = json.list('connections', ConnectedSupplier.fromJson),
      customerName = json.child('customer').text('full_name'),
      customerContactEmail = json.child('customer').text('email'),
      customerPhone = json.child('customer').text('phone'),
      assignedToId = json.integerOrNull('assigned_to_id'),
      adminNotes = json.list('admin_notes', AdminNote.fromJson),
      history = json.list('history', TimelineEntry.fromJson),
      super.fromJson();

  final Named? venueType;
  final String venue;
  final String venueAddress;
  final String landmark;
  final String venuePincode;
  final String? budget;
  final String notes;
  final String cancelReason;
  final List<RequestItem> items;
  final String estimatedTotal;
  final List<ConnectedSupplier> connections;

  // Sent to admins only.
  final String customerName;
  final String customerContactEmail;
  final String customerPhone;
  final int? assignedToId;
  final List<AdminNote> adminNotes;
  final List<TimelineEntry> history;

  String get venueLine => [
    ?venueType?.name,
    venue,
    venueAddress,
    landmark,
  ].where((part) => part.isNotEmpty).join(', ');

  /// The customer confirms by hand only when an admin did the connecting.
  bool get canConfirm =>
      status == 'SUPPLIERS_CONTACTED' &&
      connections.isNotEmpty &&
      items.every((item) => item.preferences.isEmpty);
}

class TimelineEntry {
  TimelineEntry.fromJson(JsonMap json)
    : from = json.text('from_status'),
      to = json.text('to_status'),
      note = json.text('note'),
      createdAt = json.date('created_at');

  final String from;
  final String to;
  final String note;
  final DateTime? createdAt;
}
