import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/constants/package_paths.dart';
import '../../core/network/api_client.dart';
import '../../core/providers.dart';
import '../../core/utils/json.dart';

final accountControlProvider = Provider(
  (ref) => AccountControlRepository(ref.watch(apiClientProvider)),
);

/// Deactivate, delete and activate an account. Every step is confirmed with a
/// code sent to the account's email.
class AccountControlRepository {
  const AccountControlRepository(this._api);

  final ApiClient _api;

  Future<void> sendDeactivateCode() => _api.post(PackagePaths.deactivateCode);
  Future<void> deactivate(String code) =>
      _api.post(PackagePaths.deactivate, {'otp': code});

  Future<void> sendDeleteCode() => _api.post(PackagePaths.deleteCode);

  /// Returns when the account will be removed for good.
  Future<DateTime?> delete(String code) async {
    final data = await _api.postMap(PackagePaths.delete, {'otp': code});
    return data.date('deletion_scheduled_at');
  }

  Future<void> sendActivateCode(String email, String password) => _api.post(
    PackagePaths.activateCode,
    {'email': email, 'password': password},
  );

  /// Opens the account again. The normal sign-in follows.
  Future<void> activate(String email, String password, String code) =>
      _api.post(PackagePaths.activate, {
        'email': email,
        'password': password,
        'otp': code,
      });
}
