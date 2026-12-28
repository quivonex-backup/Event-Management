import '../../core/constants/api_paths.dart';
import '../../core/network/api_client.dart';
import '../../core/storage/session_store.dart';
import '../../core/utils/json.dart';
import '../models/account.dart';
import '../requests/account_requests.dart';

class AuthRepository {
  const AuthRepository(this._api);

  final ApiClient _api;

  Future<int> sendRegisterCode(String email) async {
    final data = await _api.postMap(ApiPaths.registerOtpSend, {'email': email});
    return data.integerOrNull('resend_after_seconds') ?? 60;
  }

  /// Returns the one-time token that proves the email was verified.
  Future<String> verifyRegisterCode(String email, String code) async {
    final data = await _api.postMap(ApiPaths.registerOtpVerify, {
      'email': email,
      'otp': code,
    });
    return data.text('otp_token');
  }

  Future<void> register(RegisterRequest request) =>
      _api.post(ApiPaths.register, request.toJson());

  Future<AppUser> login(String email, String password) async {
    final data = await _api.postMap(ApiPaths.login, {
      'email': email,
      'password': password,
    });
    await _api.saveTokens(_tokens(data));
    return AppUser.fromJson(data.child('user'));
  }

  Future<AppUser> me() async =>
      AppUser.fromJson(await _api.getMap(ApiPaths.me));

  Future<AppUser> updateMe({
    required String firstName,
    required String lastName,
    required String phone,
  }) async => AppUser.fromJson(
    asMap(
      await _api.patch(ApiPaths.me, {
        'first_name': firstName,
        'last_name': lastName,
        'phone': phone,
      }),
    ),
  );

  Future<AppUser> uploadPhoto(UploadFile file) async => AppUser.fromJson(
    await _api.upload(ApiPaths.photoUpload, files: {'file': file}),
  );

  Future<AppUser> deletePhoto() async =>
      AppUser.fromJson(await _api.postMap(ApiPaths.photoDelete));

  Future<void> changePassword(String current, String next) => _api.post(
    ApiPaths.passwordChange,
    {'old_password': current, 'new_password': next},
  );

  Future<void> forgotPassword(String email) =>
      _api.post(ApiPaths.passwordForgot, {'email': email});

  Future<void> resetPassword(String email, String code, String password) =>
      _api.post(ApiPaths.passwordReset, {
        'email': email,
        'otp': code,
        'new_password': password,
      });

  /// Email check for accounts made before sign-up codes existed.
  Future<void> sendVerifyCode() => _api.post(ApiPaths.otpSend);

  Future<AppUser> verifyEmail(String code) async {
    final data = await _api.postMap(ApiPaths.otpVerify, {'otp': code});
    return AppUser.fromJson(data.child('user'));
  }

  Future<void> logout() async {
    final refresh = _api.refreshToken;
    if (refresh != null) {
      await _api.post(ApiPaths.logout, {'refresh': refresh});
    }
  }

  Future<CustomerProfile> customerProfile() async =>
      CustomerProfile.fromJson(await _api.getMap(ApiPaths.customerProfile));

  Future<CustomerProfile> updateCustomerProfile(
    CustomerProfileRequest request,
  ) async => CustomerProfile.fromJson(
    asMap(await _api.patch(ApiPaths.customerProfile, request.toJson())),
  );

  /// Applies as a supplier. The answer carries new tokens with the new role,
  /// and the old pair must not be used again.
  Future<AppUser> applyAsSupplier(SupplierProfileRequest request) async {
    final data = await _api.postMap(ApiPaths.supplierProfile, request.toJson());
    if (data['tokens'] is Map) {
      await _api.saveTokens(_tokens(data.child('tokens')));
    }
    return data['user'] is Map ? AppUser.fromJson(data.child('user')) : me();
  }

  static SessionTokens _tokens(JsonMap data) =>
      SessionTokens(access: data.text('access'), refresh: data.text('refresh'));
}
