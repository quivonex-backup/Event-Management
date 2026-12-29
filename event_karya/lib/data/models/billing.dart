import '../../core/utils/json.dart';

class Plan {
  Plan.fromJson(JsonMap json)
    : id = json.integer('id'),
      name = json.text('name'),
      description = json.text('description'),
      months = json.integer('duration_months'),
      price = json.text('price'),
      maxListings = json.integer('max_active_listings'),
      isFeatured = json.flag('is_featured'),
      isActive = json.flagOrNull('is_active') ?? true,
      sortOrder = json.integer('sort_order');

  final int id;
  final String name;
  final String description;
  final int months;
  final String price;
  final int maxListings;
  final bool isFeatured;
  final bool isActive;
  final int sortOrder;

  double get priceValue => double.tryParse(price) ?? 0;
}

class Subscription {
  Subscription.fromJson(JsonMap json)
    : id = json.integer('id'),
      planId = json.integer('plan_id'),
      planName = json.text('plan_name'),
      status = json.text('status'),
      source = json.text('source'),
      startsAt = json.date('starts_at'),
      expiresAt = json.date('expires_at'),
      pricePaid = json.text('price_paid'),
      maxListings = json.integer('max_active_listings'),
      supplierId = json.integerOrNull('supplier_id'),
      businessName = json.text('business_name'),
      supplierEmail = json.text('supplier_email'),
      note = json.text('note'),
      createdAt = json.date('created_at');

  final int id;
  final int planId;
  final String planName;
  final String status;
  final String source;
  final DateTime? startsAt;
  final DateTime? expiresAt;
  final String pricePaid;
  final int maxListings;
  final int? supplierId;
  final String businessName;
  final String supplierEmail;
  final String note;
  final DateTime? createdAt;
}

class SubscriptionStatus {
  SubscriptionStatus.fromJson(JsonMap json)
    : hasActivePlan = json.flag('has_active_plan'),
      current = json.object('current', Subscription.fromJson),
      daysLeft = json.integer('days_left'),
      listingsUsed = json.integer('listings_used'),
      listingsLimit = json.integer('listings_limit'),
      upcoming = json.list('upcoming', Subscription.fromJson);

  final bool hasActivePlan;
  final Subscription? current;
  final int daysLeft;
  final int listingsUsed;
  final int listingsLimit;
  final List<Subscription> upcoming;
}

class Payment {
  Payment.fromJson(JsonMap json)
    : id = json.integer('id'),
      planName = json.text('plan_name'),
      months = json.integer('duration_months'),
      amount = json.text('amount'),
      status = json.text('status'),
      orderId = json.text('razorpay_order_id'),
      paymentId = json.text('razorpay_payment_id'),
      invoiceNumber = json.textOrNull('invoice_number'),
      failureReason = json.text('failure_reason'),
      paidAt = json.date('paid_at'),
      createdAt = json.date('created_at'),
      businessName = json.text('business_name'),
      supplierEmail = json.text('supplier_email'),
      supplierId = json.integerOrNull('supplier_id'),
      confirmedBy = json.text('confirmed_by'),
      invoice = json.object('invoice', Invoice.fromJson);

  final int id;
  final String planName;
  final int months;
  final String amount;
  final String status;
  final String orderId;
  final String paymentId;
  final String? invoiceNumber;
  final String failureReason;
  final DateTime? paidAt;
  final DateTime? createdAt;

  // Sent to admins only.
  final String businessName;
  final String supplierEmail;
  final int? supplierId;
  final String confirmedBy;
  final Invoice? invoice;
}

class PaymentOrder {
  PaymentOrder.fromJson(JsonMap json)
    : payment = Payment.fromJson(json.child('payment')),
      checkout = json.child('checkout');

  final Payment payment;

  /// Passed to Razorpay as the server sent it: the app never sets an amount.
  final JsonMap checkout;
}

class Invoice {
  Invoice.fromJson(JsonMap json)
    : number = json.text('invoice_number'),
      date = json.text('invoice_date'),
      seller = json.child('seller'),
      buyer = json.child('buyer'),
      description = json.child('item').text('description'),
      periodFrom = json.child('item').text('period_from'),
      periodTo = json.child('item').text('period_to'),
      amount = json.text('amount'),
      currency = json.text('currency'),
      note = json.text('note'),
      paymentId = json.text('razorpay_payment_id'),
      paidAt = json.date('paid_at');

  final String number;
  final String date;
  final JsonMap seller;
  final JsonMap buyer;
  final String description;
  final String periodFrom;
  final String periodTo;
  final String amount;
  final String currency;
  final String note;
  final String paymentId;
  final DateTime? paidAt;
}
