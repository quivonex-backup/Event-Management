import '../../core/utils/json.dart';

class LeadCard {
  LeadCard.fromJson(JsonMap json)
    : id = json.integer('id'),
      status = json.text('status'),
      category = json.text('category'),
      eventType = json.text('event_type'),
      eventDate = json.date('event_date'),
      city = json.text('city'),
      state = json.text('state'),
      listingTitle = json.text('listing_title'),
      expiresAt = json.date('expires_at'),
      isExpired = json.flag('is_expired'),
      createdAt = json.date('created_at');

  final int id;
  final String status;
  final String category;
  final String eventType;
  final DateTime? eventDate;
  final String city;
  final String state;
  final String listingTitle;
  final DateTime? expiresAt;
  final bool isExpired;
  final DateTime? createdAt;

  bool get canAnswer => (status == 'SENT' || status == 'VIEWED') && !isExpired;
}

class LeadConnection {
  LeadConnection.fromJson(JsonMap json)
    : agreedPrice = json.textOrNull('agreed_price'),
      connectedAt = json.date('connected_at'),
      jobDoneAt = json.date('job_done_at'),
      customerName = json.child('customer').text('full_name'),
      customerEmail = json.child('customer').text('email'),
      customerPhone = json.child('customer').text('phone'),
      venueAddress = json.text('venue_address'),
      landmark = json.text('landmark');

  final String? agreedPrice;
  final DateTime? connectedAt;
  final DateTime? jobDoneAt;
  final String customerName;
  final String customerEmail;
  final String customerPhone;
  final String venueAddress;
  final String landmark;
}

class LeadDetail extends LeadCard {
  LeadDetail.fromJson(super.json)
    : requestId = json.integer('request_id'),
      venueType = json.text('venue_type'),
      venue = json.text('venue'),
      venuePincode = json.text('venue_pincode'),
      guestCount = json.integerOrNull('guest_count'),
      requestStatus = json.text('request_status'),
      quantity = json.integer('quantity'),
      itemNotes = json.text('item_notes'),
      adminMessage = json.text('admin_message'),
      supplierMessage = json.text('supplier_message'),
      quotedPrice = json.textOrNull('quoted_price'),
      declineReason = json.text('decline_reason'),
      decision = json.text('customer_decision_status'),
      decisionDeadline = json.date('customer_decision_deadline'),
      rejectionReason = json.text('customer_rejection_reason'),
      connection = json.object('connection', LeadConnection.fromJson),
      super.fromJson();

  final int requestId;
  final String venueType;
  final String venue;
  final String venuePincode;
  final int? guestCount;
  final String requestStatus;
  final int quantity;
  final String itemNotes;
  final String adminMessage;
  final String supplierMessage;
  final String? quotedPrice;
  final String declineReason;
  final String decision;
  final DateTime? decisionDeadline;
  final String rejectionReason;
  final LeadConnection? connection;

  bool get canMarkDone =>
      connection != null &&
      connection!.jobDoneAt == null &&
      (requestStatus == 'CONFIRMED' || requestStatus == 'COMPLETED');
}

class UpcomingEvent {
  UpcomingEvent.fromJson(JsonMap json)
    : leadId = json.integer('lead_id'),
      eventDate = json.date('event_date'),
      eventType = json.text('event_type'),
      city = json.text('city'),
      service = json.text('service');

  final int leadId;
  final DateTime? eventDate;
  final String eventType;
  final String city;
  final String service;
}

class ListingPerformance {
  ListingPerformance.fromJson(JsonMap json)
    : listingId = json.integer('listing_id'),
      title = json.text('title'),
      isLive = json.flag('is_live'),
      leads = json.integer('leads'),
      won = json.integer('won'),
      connections = json.integer('connections');

  final int listingId;
  final String title;
  final bool isLive;
  final int leads;
  final int won;
  final int connections;
}

/// One month of a trend chart: a label and one value per series.
class TrendPoint {
  TrendPoint(this.month, this.values);

  final String month;
  final Map<String, double> values;

  static List<TrendPoint> read(JsonMap json, String key, List<String> series) =>
      json.list(
        key,
        (row) => TrendPoint(row.text('month'), {
          for (final name in series) name: row.number(name) ?? 0,
        }),
      );
}

class SupplierDashboard {
  SupplierDashboard.fromJson(JsonMap json)
    : businessName = json.child('profile').text('business_name'),
      hasActivePlan = json.child('subscription').flag('has_active_plan'),
      planName = json.child('subscription').text('plan_name'),
      planExpiresAt = json.child('subscription').date('expires_at'),
      daysLeft = json.child('subscription').integer('days_left'),
      listingsUsed = json.child('subscription').integer('listings_used'),
      listingsLimit = json.child('subscription').integer('listings_limit'),
      newLeads = json.child('cards').integer('new_leads'),
      leadsThisMonth = json.child('cards').integer('leads_this_month'),
      wonThisMonth = json.child('cards').integer('won_this_month'),
      answerRate = json.child('cards').number('answer_rate_percent_90_days'),
      responseHours = json.child('cards').number('avg_response_hours_90_days'),
      connectionsThisMonth = json
          .child('cards')
          .integer('connections_this_month'),
      upcomingJobs = json.child('cards').integer('upcoming_jobs'),
      completedJobs = json.child('cards').integer('completed_jobs'),
      ratingAverage = json.child('cards').number('rating_average'),
      ratingCount = json.child('cards').integer('rating_count'),
      liveListings = json.child('cards').integer('live_listings'),
      waitingListings = json
          .child('cards')
          .integer('listings_waiting_approval'),
      openTickets = json.child('cards').integer('open_tickets'),
      upcoming = json.list('upcoming_events', UpcomingEvent.fromJson),
      trends = TrendPoint.read(json, 'trends', ['leads', 'won', 'connections']),
      byListing = json.list('by_listing', ListingPerformance.fromJson);

  final String businessName;
  final bool hasActivePlan;
  final String planName;
  final DateTime? planExpiresAt;
  final int daysLeft;
  final int listingsUsed;
  final int listingsLimit;
  final int newLeads;
  final int leadsThisMonth;
  final int wonThisMonth;
  final double? answerRate;
  final double? responseHours;
  final int connectionsThisMonth;
  final int upcomingJobs;
  final int completedJobs;
  final double? ratingAverage;
  final int ratingCount;
  final int liveListings;
  final int waitingListings;
  final int openTickets;
  final List<UpcomingEvent> upcoming;
  final List<TrendPoint> trends;
  final List<ListingPerformance> byListing;
}
