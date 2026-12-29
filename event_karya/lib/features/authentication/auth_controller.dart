import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../data/models/account.dart';
import '../../data/requests/account_requests.dart';
import '../notifications/push_service.dart';

class AuthState {
  const AuthState({
    this.ready = false,
    this.user,
    this.supplierView = false,
    this.bootError,
  });

  /// False only while the app checks the saved session at start.
  final bool ready;
  final AppUser? user;

  /// What a supplier chose to see. The same login works on both sides.
  final bool supplierView;

  /// Set when a saved session exists but the server could not be reached.
  final String? bootError;

  bool get isSignedIn => user != null;

  AppSide get side {
    final account = user;
    if (account == null) return AppSide.customer;
    if (account.isAdmin) return AppSide.admin;
    return account.isSupplier && supplierView
        ? AppSide.supplier
        : AppSide.customer;
  }

  /// The API scope of notifications and tickets on this side.
  String get scope => side.name;

  AuthState copyWith({AppUser? user, bool? supplierView}) => AuthState(
    ready: true,
    user: user ?? this.user,
    supplierView: supplierView ?? this.supplierView,
  );
}

final authProvider = NotifierProvider<AuthController, AuthState>(
  AuthController.new,
);

class AuthController extends Notifier<AuthState> {
  @override
  AuthState build() {
    ref.read(apiClientProvider).onSessionExpired = _sessionExpired;
    return const AuthState();
  }

  Future<void> start() async {
    state = const AuthState();
    final api = ref.read(apiClientProvider);
    await api.restore();
    if (!api.hasSession) {
      state = const AuthState(ready: true);
      return;
    }
    try {
      final user = await ref.read(authRepositoryProvider).me();
      _signedIn(user, _savedView(user));
    } on ApiException catch (error) {
      state = error.isUnauthorized
          ? const AuthState(ready: true)
          : AuthState(bootError: error.message);
    }
  }

  Future<void> login(String email, String password) async {
    final user = await ref.read(authRepositoryProvider).login(email, password);
    await ref.read(prefsProvider).remove(PrefKeys.side);
    _signedIn(user, user.isSupplier);
  }

  /// First login after sign up. The backend keeps the full name in the
  /// customer profile only, so it is copied to the account, which is what the
  /// app greets people with.
  Future<void> firstLogin(RegisterRequest account) async {
    await login(account.email, account.password);
    final parts = account.fullName.split(RegExp(r'\s+'));
    try {
      setUser(
        await ref
            .read(authRepositoryProvider)
            .updateMe(
              firstName: parts.first,
              lastName: parts.skip(1).join(' '),
              phone: account.phone,
            ),
      );
    } on ApiException {
      // Signed in all the same. The name can be set in the profile.
    }
  }

  bool _savedView(AppUser user) =>
      user.isSupplier &&
      (ref.read(prefsProvider).getBool(PrefKeys.side) ?? true);

  void _signedIn(AppUser user, bool supplierView) {
    state = AuthState(ready: true, user: user, supplierView: supplierView);
    ref.read(pushServiceProvider).register(state.scope);
  }

  /// Signs out on the server first, so its refresh token stops working. The
  /// device is signed out even when the server cannot be reached.
  Future<void> logout() async {
    await ref.read(pushServiceProvider).unregister(state.scope);
    try {
      await ref.read(authRepositoryProvider).logout();
    } on ApiException {
      // Already signed out there, or offline.
    }
    await _forget();
  }

  /// The backend ends every session after a password change.
  Future<void> changePassword(String current, String next) async {
    await ref.read(authRepositoryProvider).changePassword(current, next);
    await _forget();
  }

  Future<void> _forget() async {
    await ref.read(apiClientProvider).clearTokens();
    state = const AuthState(ready: true);
  }

  void _sessionExpired() => state = const AuthState(ready: true);

  Future<void> refreshUser() async {
    if (!state.isSignedIn) return;
    state = state.copyWith(user: await ref.read(authRepositoryProvider).me());
  }

  void setUser(AppUser user) => state = state.copyWith(user: user);

  Future<void> applyAsSupplier(SupplierProfileRequest request) async {
    final user = await ref
        .read(authRepositoryProvider)
        .applyAsSupplier(request);
    state = state.copyWith(user: user);
    switchView(supplier: true);
  }

  void switchView({required bool supplier}) {
    ref.read(prefsProvider).setBool(PrefKeys.side, supplier);
    state = state.copyWith(supplierView: supplier);
  }
}
