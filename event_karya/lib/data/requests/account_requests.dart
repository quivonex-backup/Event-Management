import '../../core/utils/json.dart';

class RegisterRequest {
  const RegisterRequest({
    required this.email,
    required this.password,
    required this.otpToken,
    required this.fullName,
    required this.phone,
  });

  final String email;
  final String password;
  final String otpToken;
  final String fullName;
  final String phone;

  JsonMap toJson() => {
    'email': email,
    'password': password,
    'otp_token': otpToken,
    'full_name': fullName,
    if (phone.isNotEmpty) 'phone': phone,
  };
}

class CustomerProfileRequest {
  const CustomerProfileRequest({
    required this.fullName,
    required this.cityId,
    required this.pincode,
    required this.address,
  });

  final String fullName;
  final int? cityId;
  final String pincode;
  final String address;

  JsonMap toJson() => {
    'full_name': fullName,
    'city_id': cityId,
    'pincode': pincode,
    'address': address,
  };
}

class SupplierProfileRequest {
  const SupplierProfileRequest({
    required this.businessName,
    required this.ownerName,
    required this.cityId,
    required this.pincode,
    required this.address,
    required this.about,
  });

  final String businessName;
  final String ownerName;
  final int cityId;
  final String pincode;
  final String address;
  final String about;

  JsonMap toJson() => {
    'business_name': businessName,
    'owner_name': ownerName,
    'city_id': cityId,
    'pincode': pincode,
    'address': address,
    'about': about,
  };
}

class BankCheckRequest {
  const BankCheckRequest({
    required this.accountNumber,
    required this.ifsc,
    required this.holderName,
  });

  final String accountNumber;
  final String ifsc;
  final String holderName;

  JsonMap toJson() => {
    'account_number': accountNumber,
    'ifsc': ifsc,
    'account_holder_name': holderName,
  };
}
