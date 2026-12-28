/// Endpoints the backend added together with the latest website. The older
/// ones stay in `api_paths.dart`.
abstract final class PackagePaths {
  static const feeOrder = 'customer/requests/fee/create-order/';
  static const feeVerify = 'customer/requests/fee/verify/';

  static const deactivateCode = 'account/deactivate/otp/send/';
  static const deactivate = 'account/deactivate/confirm/';
  static const deleteCode = 'account/delete/otp/send/';
  static const delete = 'account/delete/confirm/';
  static const activateCode = 'account/activate/otp/send/';
  static const activate = 'account/activate/';
}
