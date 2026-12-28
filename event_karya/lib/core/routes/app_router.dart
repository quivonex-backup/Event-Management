import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../features/account/account_screens.dart';
import '../../features/account/close_account_screen.dart';
import '../../features/account/settings_screen.dart';
import '../../features/admin/admin_account_screens.dart';
import '../../features/admin/admin_billing_screens.dart';
import '../../features/admin/admin_catalog_screens.dart';
import '../../features/admin/admin_dashboard_screen.dart';
import '../../features/admin/admin_engagement_screens.dart';
import '../../features/admin/admin_listing_screens.dart';
import '../../features/admin/admin_report_screens.dart';
import '../../features/admin/admin_request_screens.dart';
import '../../features/authentication/activate_account_screen.dart';
import '../../features/authentication/auth_controller.dart';
import '../../features/authentication/login_screen.dart';
import '../../features/authentication/password_screens.dart';
import '../../features/authentication/register_screen.dart';
import '../../features/authentication/welcome_screen.dart';
import '../../features/customer/browse/listing_screen.dart';
import '../../features/customer/browse/services_screen.dart';
import '../../features/customer/browse/shortlist_screen.dart';
import '../../features/customer/events/event_screen.dart';
import '../../features/customer/events/events_screen.dart';
import '../../features/customer/home/home_screen.dart';
import '../../features/customer/home/ideas_screen.dart';
import '../../features/customer/home/invitation_screen.dart';
import '../../features/customer/planner/planner_screen.dart';
import '../../features/customer/reviews/my_reviews_screen.dart';
import '../../features/legal/info_screens.dart';
import '../../features/notifications/notifications_screen.dart';
import '../../features/payments/payments_screen.dart';
import '../../features/subscriptions/plans_screens.dart';
import '../../features/supplier/application/supplier_profile_screens.dart';
import '../../features/supplier/dashboard/supplier_dashboard_screen.dart';
import '../../features/supplier/leads/lead_screens.dart';
import '../../features/supplier/listings/listing_form_screen.dart';
import '../../features/supplier/listings/listing_media_screen.dart';
import '../../features/supplier/listings/my_listings_screen.dart';
import '../../features/supplier/reviews/supplier_reviews_screen.dart';
import '../../features/support/ticket_screens.dart';
import '../../shared/components/app_shell.dart';
import '../theme/app_theme.dart';

final rootNavigatorKey = GlobalKey<NavigatorState>();

String homeOf(AppSide side) => switch (side) {
  AppSide.customer => '/',
  AppSide.supplier => '/supplier',
  AppSide.admin => '/admin',
};

/// Open to everyone, signed in or not, on every side.
const _openPaths = ['/legal', '/contact', '/about', '/settings'];

/// Need an account, whatever its role.
const _accountPaths = [
  '/profile',
  '/password',
  '/verify-email',
  '/notifications',
  '/ticket',
  '/delete-account',
  '/deactivate-account',
];

/// Need an account that can order as a customer.
const _customerPaths = ['/event/', '/reviews', '/become-supplier'];

/// What a supplier may open before the business is approved.
const _applicationPaths = [
  '/supplier/application',
  '/supplier/profile',
  '/supplier/kyc',
  '/supplier/bank',
  '/supplier/account',
];

bool _under(String path, List<String> prefixes) =>
    prefixes.any((prefix) => path.startsWith(prefix));

/// Decides where a user may go. Returns the place to send them instead, or
/// null when [uri] is allowed. The backend checks every call again.
String? guard(AuthState auth, Uri uri, {required bool termsAccepted}) {
  final path = uri.path;
  if (!auth.ready) {
    return path == '/splash'
        ? null
        : Uri(path: '/splash', queryParameters: {'from': '$uri'}).toString();
  }
  final home = homeOf(auth.side);
  if (!termsAccepted) {
    return path == '/welcome' || path.startsWith('/legal') ? null : '/welcome';
  }
  if (path == '/splash' || path == '/welcome') {
    final from = uri.queryParameters['from'];
    return from == null || from.startsWith('/splash') || from == '/'
        ? home
        : from;
  }
  if (_under(path, _openPaths)) return null;

  final signingIn = _under(path, const [
    '/login',
    '/register',
    '/forgot',
    '/activate-account',
  ]);
  if (!auth.isSignedIn) {
    final needsLogin =
        _under(path, _accountPaths) ||
        _under(path, _customerPaths) ||
        path.startsWith('/supplier') ||
        path.startsWith('/admin');
    return needsLogin
        ? Uri(path: '/login', queryParameters: {'from': '$uri'}).toString()
        : null;
  }
  if (signingIn) {
    final from = uri.queryParameters['from'];
    return from != null && from.startsWith('/') ? from : home;
  }
  if (_under(path, _accountPaths)) return null;

  switch (auth.side) {
    case AppSide.admin:
      return path.startsWith('/admin') ? null : home;
    case AppSide.supplier:
      if (!path.startsWith('/supplier')) return home;
      return auth.user!.isApprovedSupplier || _under(path, _applicationPaths)
          ? null
          : '/supplier/application';
    case AppSide.customer:
      return path.startsWith('/admin') || path.startsWith('/supplier')
          ? home
          : null;
  }
}

int _id(GoRouterState state) => int.parse(state.pathParameters['id']!);

GoRoute _page(String path, Widget Function(GoRouterState state) build) =>
    GoRoute(
      path: path,
      parentNavigatorKey: rootNavigatorKey,
      builder: (_, state) => build(state),
    );

StatefulShellBranch _tab(String path, Widget screen) => StatefulShellBranch(
  routes: [GoRoute(path: path, builder: (_, _) => screen)],
);

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier(0);
  ref.listen(authProvider, (_, _) => refresh.value++);
  ref.listen(termsProvider, (_, _) => refresh.value++);

  final router = GoRouter(
    navigatorKey: rootNavigatorKey,
    initialLocation: '/splash',
    refreshListenable: refresh,
    debugLogDiagnostics: kDebugMode,
    redirect: (_, state) => guard(
      ref.read(authProvider),
      state.uri,
      termsAccepted: ref.read(termsProvider),
    ),
    errorBuilder: (_, _) => const NotFoundScreen(),
    routes: [
      _page('/splash', (_) => const SplashScreen()),
      _page('/welcome', (_) => const WelcomeScreen()),
      _page('/login', (_) => const LoginScreen()),
      _page('/register', (_) => const RegisterScreen()),
      _page('/forgot', (_) => const ForgotPasswordScreen()),
      _page(
        '/activate-account',
        (state) => ActivateAccountScreen(email: state.extra as String?),
      ),
      _page(
        r'/legal/:page(privacy|terms)',
        (state) => LegalScreen(page: state.pathParameters['page']!),
      ),
      _page('/contact', (_) => const ContactScreen()),
      _page('/about', (_) => const AboutScreen()),
      _page('/settings', (_) => const SettingsScreen()),

      // Any signed-in account
      _page('/profile', (_) => const ProfileScreen()),
      _page('/password', (_) => const ChangePasswordScreen()),
      _page('/verify-email', (_) => const VerifyEmailScreen()),
      _page(
        '/deactivate-account',
        (_) => const CloseAccountScreen(delete: false),
      ),
      _page('/delete-account', (_) => const CloseAccountScreen(delete: true)),
      _page('/delete-account/request', (_) => const DeleteAccountScreen()),
      _page('/notifications', (_) => const NotificationsScreen()),
      _page('/tickets', (_) => const TicketsScreen()),
      _page(
        '/tickets/new',
        (state) => NewTicketScreen(
          requestId: int.tryParse(state.uri.queryParameters['request'] ?? ''),
          category: state.uri.queryParameters['category'],
        ),
      ),
      _page('/ticket/:id', (state) => TicketScreen(id: _id(state))),

      // Customer
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => CustomerShell(shell: shell),
        branches: [
          _tab('/', const HomeScreen()),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/services',
                builder: (_, state) => ServicesScreen(
                  categoryId: int.tryParse(
                    state.uri.queryParameters['category'] ?? '',
                  ),
                  eventTypeId: int.tryParse(
                    state.uri.queryParameters['event'] ?? '',
                  ),
                  text: state.uri.queryParameters['search'] ?? '',
                  maxPrice: state.uri.queryParameters['max'],
                  visit: state.uri.queryParameters['visit'],
                  packages: switch (state.uri.queryParameters['package']) {
                    '1' => true,
                    '0' => false,
                    _ => null,
                  },
                ),
              ),
            ],
          ),
          _tab('/plan', const PlannerScreen()),
          _tab('/events', const EventsScreen()),
          _tab('/account', const CustomerAccountScreen()),
        ],
      ),
      _page('/listing/:id', (state) => ListingScreen(id: _id(state))),
      _page(
        '/listing/:id/reviews',
        (state) => ListingReviewsScreen(id: _id(state)),
      ),
      _page('/shortlist', (_) => const ShortlistScreen()),
      _page('/compare', (_) => const CompareScreen()),
      _page('/ideas', (_) => const IdeasScreen()),
      _page('/invitations', (_) => const InvitationScreen()),
      _page('/plans', (_) => const PublicPlansScreen()),
      _page('/event/:id', (state) => EventScreen(id: _id(state))),
      _page('/reviews', (_) => const MyReviewsScreen()),
      _page('/become-supplier', (_) => const BecomeSupplierScreen()),

      // Supplier
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => SupplierShell(shell: shell),
        branches: [
          _tab('/supplier', const SupplierDashboardScreen()),
          _tab('/supplier/leads', const LeadsScreen()),
          _tab('/supplier/listings', const MyListingsScreen()),
          _tab('/supplier/plan', const SubscriptionScreen()),
          _tab('/supplier/account', const SupplierAccountScreen()),
        ],
      ),
      _page('/supplier/application', (_) => const ApplicationScreen()),
      _page('/supplier/profile', (_) => const BusinessProfileScreen()),
      _page('/supplier/kyc', (_) => const KycScreen()),
      _page('/supplier/bank', (_) => const BankScreen()),
      _page('/supplier/lead/:id', (state) => LeadScreen(id: _id(state))),
      _page('/supplier/listing/new', (_) => const ListingFormScreen()),
      _page(
        '/supplier/listing/:id',
        (state) => MyListingScreen(id: _id(state)),
      ),
      _page(
        '/supplier/listing/:id/edit',
        (state) => ListingFormScreen(id: _id(state)),
      ),
      _page(
        '/supplier/listing/:id/media',
        (state) => ListingMediaScreen(id: _id(state)),
      ),
      _page('/supplier/reviews', (_) => const SupplierReviewsScreen()),
      _page('/supplier/payments', (_) => const PaymentsScreen()),
      _page('/supplier/invoice/:id', (state) => InvoiceScreen(id: _id(state))),

      // Admin
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => AdminShell(shell: shell),
        branches: [
          _tab('/admin', const AdminDashboardScreen()),
          _tab('/admin/requests', const AdminRequestsScreen()),
          _tab('/admin/suppliers', const AdminSuppliersScreen()),
          _tab('/admin/listings', const AdminListingsScreen()),
          _tab('/admin/more', const AdminMoreScreen()),
        ],
      ),
      _page('/admin/request/:id', (s) => AdminRequestScreen(id: _id(s))),
      _page('/admin/supplier/:id', (s) => AdminSupplierScreen(id: _id(s))),
      _page('/admin/listing/:id', (s) => AdminListingScreen(id: _id(s))),
      _page('/admin/users', (_) => const AdminUsersScreen()),
      _page('/admin/user/:id', (s) => AdminUserScreen(id: _id(s))),
      _page('/admin/plans', (_) => const AdminPlansScreen()),
      _page('/admin/subscriptions', (_) => const AdminSubscriptionsScreen()),
      _page('/admin/payments', (_) => const AdminPaymentsScreen()),
      _page('/admin/payment/:id', (s) => AdminPaymentScreen(id: _id(s))),
      _page(
        '/admin/reviews',
        (s) =>
            AdminReviewsScreen(filter: s.uri.queryParameters['filter'] ?? ''),
      ),
      _page('/admin/tickets', (_) => const TicketsScreen()),
      _page('/admin/broadcast', (_) => const BroadcastScreen()),
      _page('/admin/activity', (_) => const AuditLogScreen()),
      _page('/admin/reports', (_) => const ReportsScreen()),
      _page(
        '/admin/report/:key',
        (s) => ReportScreen(reportKey: s.pathParameters['key']!),
      ),
      _page('/admin/exports', (_) => const ExportsScreen()),
      _page('/admin/catalog', (_) => const CatalogMenuScreen()),
      _page(
        '/admin/catalog/:kind',
        (s) => CatalogListScreen(kind: s.pathParameters['kind']!),
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});

class NotFoundScreen extends StatelessWidget {
  const NotFoundScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(),
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text('This page does not exist', style: context.text.titleLarge),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () => context.go('/splash'),
            child: const Text('Go to the start'),
          ),
        ],
      ),
    ),
  );
}
