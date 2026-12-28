import 'package:event_karya/core/routes/app_router.dart';
import 'package:event_karya/data/models/account.dart';
import 'package:event_karya/features/authentication/auth_controller.dart';
import 'package:flutter_test/flutter_test.dart';

AuthState _signedIn(String role, {String? supplier, bool view = false}) =>
    AuthState(
      ready: true,
      supplierView: view,
      user: AppUser.fromJson({
        'id': 1,
        'email': 'a@b.in',
        'role': role,
        'is_customer': role != 'ADMIN',
        'is_supplier': supplier != null,
        'supplier_status': supplier,
      }),
    );

String? _go(AuthState auth, String path, {bool terms = true}) =>
    guard(auth, Uri.parse(path), termsAccepted: terms);

void main() {
  const guest = AuthState(ready: true);
  final customer = _signedIn('CUSTOMER');
  final admin = _signedIn('ADMIN');
  final supplier = _signedIn('SUPPLIER', supplier: 'APPROVED', view: true);
  final applicant = _signedIn('SUPPLIER', supplier: 'PENDING', view: true);

  test('guests browse, but private pages ask them to sign in', () {
    for (final path in ['/', '/services', '/listing/3', '/plan', '/ideas']) {
      expect(_go(guest, path), isNull, reason: path);
    }
    for (final path in ['/event/3', '/profile', '/supplier', '/admin/users']) {
      expect(_go(guest, path), startsWith('/login?from='), reason: path);
    }
  });

  test('customers never reach the supplier or admin side', () {
    for (final path in ['/admin', '/admin/users', '/supplier/leads']) {
      expect(_go(customer, path), '/', reason: path);
    }
    expect(_go(customer, '/event/3'), isNull);
  });

  test('suppliers never reach the admin side', () {
    expect(_go(supplier, '/admin/payments'), '/supplier');
    expect(_go(supplier, '/supplier/leads'), isNull);
  });

  test('a supplier who waits for approval sees only the application', () {
    expect(_go(applicant, '/supplier/leads'), '/supplier/application');
    expect(_go(applicant, '/supplier/kyc'), isNull);
  });

  test('admins stay on the admin side', () {
    expect(_go(admin, '/'), '/admin');
    expect(_go(admin, '/supplier'), '/admin');
    expect(_go(admin, '/admin/users'), isNull);
    expect(_go(admin, '/ticket/4'), isNull);
  });

  test('signing in returns to the page that asked for it', () {
    expect(_go(customer, '/login?from=/event/3'), '/event/3');
    expect(_go(customer, '/login?from=https://evil.example'), '/');
    expect(_go(admin, '/login'), '/admin');
  });

  test('the terms come first', () {
    expect(_go(guest, '/services', terms: false), '/welcome');
    expect(_go(guest, '/legal/terms', terms: false), isNull);
  });
}
