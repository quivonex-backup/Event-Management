import '../../core/theme/app_theme.dart';
import '../../core/utils/json.dart';

/// The screen a notification belongs to, from its `kind` and ids. Null when
/// there is nothing more to open.
String? notificationLink(AppSide side, JsonMap data, [String? kind]) {
  final type = kind ?? data.text('kind');
  final request = data.integerOrNull('request_id');
  final ticket = data.integerOrNull('ticket_id');
  final lead = data.integerOrNull('lead_id');
  final listing = data.integerOrNull('listing_id');
  final supplier = data.integerOrNull('supplier_id');

  if (ticket != null) return '/ticket/$ticket';
  switch (side) {
    case AppSide.admin:
      if (request != null) return '/admin/request/$request';
      if (listing != null) return '/admin/listing/$listing';
      if (supplier != null) return '/admin/supplier/$supplier';
      return null;
    case AppSide.supplier:
      if (lead != null) return '/supplier/lead/$lead';
      if (listing != null) return '/supplier/listing/$listing';
      if (type.startsWith('subscription.')) return '/supplier/plan';
      if (type.startsWith('payment.')) return '/supplier/payments';
      if (type.startsWith('supplier.')) return '/supplier/profile';
      if (type == 'review.new') return '/supplier/reviews';
      return null;
    case AppSide.customer:
      if (type == 'review.request') return '/reviews';
      return request == null ? null : '/event/$request';
  }
}
