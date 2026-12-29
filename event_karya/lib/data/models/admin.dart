import '../../core/utils/json.dart';
import 'account.dart';
import 'lead.dart';

class AdminDashboard {
  AdminDashboard.fromJson(this.json)
    : trends = TrendPoint.read(json, 'trends', [
        'new_customers',
        'new_suppliers',
        'requests',
        'connections',
        'revenue',
      ]);

  final JsonMap json;
  final List<TrendPoint> trends;

  int number(String group, String key) => json.child(group).integer(key);
  double? decimal(String group, String key) => json.child(group).number(key);
  String text(String group, String key) => json.child(group).text(key);
  JsonMap group(String key) => json.child(key);
}

class AdminUser extends AppUser {
  AdminUser.fromJson(super.json)
    : isActive = json.flagOrNull('is_active') ?? true,
      isSuperuser = json.flag('is_superuser'),
      lastLogin = json.date('last_login'),
      super.fromJson();

  final bool isActive;
  final bool isSuperuser;
  final DateTime? lastLogin;
}

class AdminSupplier extends SupplierProfile {
  AdminSupplier.fromJson(super.json)
    : userId = json.integer('user_id'),
      isUserActive = json.flagOrNull('is_user_active') ?? true,
      createdAt = json.date('created_at'),
      documents = json.list('documents', KycDocument.fromJson),
      super.fromJson();

  final int userId;
  final bool isUserActive;
  final DateTime? createdAt;
  final List<KycDocument> documents;
}

class SupplierSuggestion {
  SupplierSuggestion.fromJson(JsonMap json)
    : listingId = json.integer('listing_id'),
      title = json.text('title'),
      price = json.text('price'),
      priceUnit = json.text('price_unit'),
      businessName = json.text('business_name'),
      alreadySent = json.flag('already_sent'),
      withinBudget = json.flagOrNull('within_budget');

  final int listingId;
  final String title;
  final String price;
  final String priceUnit;
  final String businessName;
  final bool alreadySent;
  final bool? withinBudget;
}

class AuditEntry {
  AuditEntry.fromJson(JsonMap json)
    : id = json.integer('id'),
      actor = json.text('actor_email'),
      action = json.text('action'),
      targetType = json.text('target_type'),
      targetId = json.text('target_id'),
      reason = json.text('reason'),
      before = json.child('before'),
      after = json.child('after'),
      ipAddress = json.text('ip_address'),
      createdAt = json.date('created_at');

  final int id;
  final String actor;
  final String action;
  final String targetType;
  final String targetId;
  final String reason;
  final JsonMap before;
  final JsonMap after;
  final String ipAddress;
  final DateTime? createdAt;
}

class ReportFilter {
  ReportFilter.fromJson(JsonMap json)
    : name = json.text('name'),
      type = json.text('type'),
      choices = [for (final c in (json['choices'] as List?) ?? []) '$c'],
      isRequired = json.flag('required');

  final String name;
  final String type;
  final List<String> choices;
  final bool isRequired;
}

class ReportInfo {
  ReportInfo.fromJson(JsonMap json)
    : key = json.text('key'),
      title = json.text('title'),
      description = json.text('description'),
      path = _relative(json.text('url')),
      filters = json.list('filters', ReportFilter.fromJson),
      exportPath = json.textOrNull('export_url') == null
          ? null
          : _relative(json.text('export_url'));

  final String key;
  final String title;
  final String description;
  final String path;
  final List<ReportFilter> filters;
  final String? exportPath;

  static String _relative(String url) =>
      url.replaceFirst(RegExp('^.*?/api/v1/'), '');
}

/// The result of a CSV import or its dry run.
class ImportResult {
  ImportResult.fromJson(JsonMap json)
    : total = json.integer('total'),
      created = json.integer('created'),
      updated = json.integer('updated');

  final int total;
  final int created;
  final int updated;
}
