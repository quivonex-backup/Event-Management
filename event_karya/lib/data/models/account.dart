import '../../core/utils/json.dart';

enum UserRole { customer, supplier, admin }

class AppUser {
  AppUser.fromJson(JsonMap json)
    : id = json.integer('id'),
      email = json.text('email'),
      phone = json.text('phone'),
      firstName = json.text('first_name'),
      lastName = json.text('last_name'),
      role = switch (json.text('role')) {
        'ADMIN' => UserRole.admin,
        'SUPPLIER' => UserRole.supplier,
        _ => UserRole.customer,
      },
      isCustomer = json.flag('is_customer'),
      isSupplier = json.flag('is_supplier'),
      supplierStatus = json.textOrNull('supplier_status'),
      isVerified = json.flag('is_verified'),
      photoPath = json.textOrNull('photo'),
      photoUrl = json.textOrNull('photo_url'),
      joinedAt = json.date('date_joined');

  final int id;
  final String email;
  final String phone;
  final String firstName;
  final String lastName;
  final UserRole role;
  final bool isCustomer;
  final bool isSupplier;

  /// Null (never applied), PENDING, APPROVED, REJECTED or BLOCKED.
  final String? supplierStatus;
  final bool isVerified;
  final String? photoPath;
  final String? photoUrl;
  final DateTime? joinedAt;

  bool get isAdmin => role == UserRole.admin;
  bool get isApprovedSupplier => isSupplier && supplierStatus == 'APPROVED';
  String get name => '$firstName $lastName'.trim();
  String get displayName => name.isEmpty ? email.split('@').first : name;
}

class CustomerProfile {
  CustomerProfile.fromJson(JsonMap json)
    : fullName = json.text('full_name'),
      phone = json.text('phone'),
      cityId = json.integerOrNull('city_id'),
      city = json.text('city'),
      stateId = json.integerOrNull('state_id'),
      state = json.text('state'),
      pincode = json.text('pincode'),
      address = json.text('address');

  final String fullName;
  final String phone;
  final int? cityId;
  final String city;
  final int? stateId;
  final String state;
  final String pincode;
  final String address;

  /// The website's rule for a finished profile.
  bool get isComplete =>
      fullName.trim().isNotEmpty &&
      phone.trim().isNotEmpty &&
      cityId != null &&
      RegExp(r'^\d{6}$').hasMatch(pincode) &&
      address.trim().isNotEmpty;
}

class SupplierProfile {
  SupplierProfile.fromJson(JsonMap json)
    : id = json.integer('id'),
      email = json.text('email'),
      phone = json.text('phone'),
      businessName = json.text('business_name'),
      ownerName = json.text('owner_name'),
      cityId = json.integerOrNull('city_id'),
      city = json.text('city'),
      stateId = json.integerOrNull('state_id'),
      state = json.text('state'),
      pincode = json.text('pincode'),
      address = json.text('address'),
      about = json.text('about'),
      approvalStatus = json.text('approval_status'),
      statusReason = json.text('status_reason'),
      photoPath = json.textOrNull('photo'),
      photoUrl = json.textOrNull('photo_url'),
      bankVerified = json.flag('bank_verified'),
      bankRegisteredName = json.text('bank_registered_name'),
      bankIfsc = json.text('bank_ifsc'),
      bankLast4 = json.text('bank_last4');

  final int id;
  final String email;
  final String phone;
  final String businessName;
  final String ownerName;
  final int? cityId;
  final String city;
  final int? stateId;
  final String state;
  final String pincode;
  final String address;
  final String about;
  final String approvalStatus;
  final String statusReason;
  final String? photoPath;
  final String? photoUrl;
  final bool bankVerified;
  final String bankRegisteredName;
  final String bankIfsc;
  final String bankLast4;
}

class BankCheck {
  BankCheck.fromJson(JsonMap json)
    : verified = json.flag('bank_verified'),
      status = json.text('status').toLowerCase();

  final bool verified;
  final String status;

  bool get isPending =>
      const ['created', 'processing', 'pending', 'queued'].contains(status);
}

class KycDocument {
  KycDocument.fromJson(JsonMap json)
    : id = json.integer('id'),
      type = json.text('document_type'),
      name = json.text('original_name'),
      contentType = json.text('content_type'),
      sizeBytes = json.integer('size_bytes'),
      path = json.text('file'),
      url = json.textOrNull('file_url'),
      createdAt = json.date('created_at');

  final int id;
  final String type;
  final String name;
  final String contentType;
  final int sizeBytes;
  final String path;
  final String? url;
  final DateTime? createdAt;

  static const types = {
    'ID_PROOF': 'ID proof',
    'BUSINESS_PROOF': 'Business proof',
    'ADDRESS_PROOF': 'Address proof',
    'OTHER': 'Other document',
  };

  String get typeLabel => types[type] ?? type;
}
