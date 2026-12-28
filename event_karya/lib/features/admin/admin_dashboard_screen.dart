import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/admin.dart';
import '../../shared/components/app_shell.dart';
import '../../shared/components/trend_chart.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../account/account_screens.dart';
import '../authentication/auth_controller.dart';

final adminDashboardProvider = FutureProvider.autoDispose((ref) {
  for (final topic in const [
    Topic.adminSuppliers,
    Topic.adminListings,
    Topic.adminRequests,
    Topic.adminSubscriptions,
    Topic.adminReviews,
    Topic.tickets,
  ]) {
    ref.watch(topicProvider(topic));
  }
  return ref.watch(adminRepositoryProvider).dashboard();
});

class AdminDashboardScreen extends ConsumerWidget {
  const AdminDashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: const Text('Dashboard'),
      actions: const [BellButton()],
    ),
    drawer: const AdminDrawer(),
    body: AsyncView(
      value: ref.watch(adminDashboardProvider),
      onRetry: () => ref.invalidate(adminDashboardProvider),
      builder: (data) => _Dashboard(
        data: data,
        onRefresh: () => ref.refresh(adminDashboardProvider.future),
      ),
    ),
  );
}

class _Dashboard extends StatelessWidget {
  const _Dashboard({required this.data, required this.onRefresh});

  final AdminDashboard data;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    final work = [
      ('Suppliers to review', 'suppliers_to_review', '/admin/suppliers'),
      ('Listings to review', 'listings_to_review', '/admin/listings'),
      ('New requests', 'new_requests', '/admin/requests'),
      ('Unassigned requests', 'unassigned_requests', '/admin/requests'),
      ('Tickets to answer', 'tickets_to_answer', '/admin/tickets'),
    ];
    final open = work.fold<int>(
      0,
      (sum, w) => sum + data.number('to_do', w.$2),
    );
    final undelivered = data.number('support', 'not_delivered_open');
    final labels = [for (final row in data.trends) monthShort(row.month)];
    List<double> series(String key) => [
      for (final row in data.trends) row.values[key]!,
    ];
    return RefreshPage(
      maxWidth: 1080,
      onRefresh: onRefresh,
      children: [
        HeaderPanel(
          padding: const EdgeInsets.fromLTRB(20, 20, 12, 10),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                open == 0 ? 'Nothing is waiting' : 'Waiting for you',
                style: context.text.headlineSmall?.copyWith(
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 8),
              for (final (label, key, path) in work)
                InkWell(
                  onTap: () => path == '/admin/tickets'
                      ? unawaited(context.push(path))
                      : context.go(path),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Row(
                      children: [
                        SizedBox(
                          width: 44,
                          child: Text(
                            count(data.number('to_do', key)),
                            style: context.text.titleLarge?.copyWith(
                              color: data.number('to_do', key) > 0
                                  ? Colors.white
                                  : Colors.white54,
                            ),
                          ),
                        ),
                        Expanded(child: Text(label)),
                        const Icon(Icons.chevron_right_rounded, size: 20),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
        if (undelivered > 0) ...[
          const SizedBox(height: 14),
          Notice(
            'Customers say a service was not delivered.',
            title: '$undelivered not delivered',
            tone: Tone.error,
            actionLabel: 'See reviews',
            onAction: () => context.push('/admin/reviews?filter=undelivered'),
          ),
        ],
        Section(
          title: 'Revenue',
          actionLabel: 'Payments',
          onAction: () => unawaited(context.push('/admin/payments')),
          children: [
            ColumnsWrap(
              children: [
                for (final (label, key) in const [
                  ('Today', 'today'),
                  ('This month', 'this_month'),
                  ('All online payments', 'total_online'),
                  ('All manual plans', 'total_manual'),
                ])
                  StatTile(
                    label: label,
                    value: money(data.text('revenue', key)),
                    icon: Icons.currency_rupee_rounded,
                  ),
              ],
            ),
            const SizedBox(height: 12),
            AppCard(
              child: TrendChart(
                labels: labels,
                series: {'Revenue': series('revenue')},
                isMoney: true,
              ),
            ),
          ],
        ),
        Section(
          title: 'Marketplace',
          children: [
            ColumnsWrap(
              children: [
                StatTile(
                  label: 'Customers',
                  value: count(data.number('users', 'customers')),
                  icon: Icons.people_outline_rounded,
                  onTap: () => unawaited(context.push('/admin/users')),
                ),
                StatTile(
                  label: 'Approved suppliers',
                  value: count(data.number('suppliers', 'APPROVED')),
                  icon: Icons.verified_user_outlined,
                  onTap: () => context.go('/admin/suppliers'),
                ),
                StatTile(
                  label: 'New accounts this month',
                  value: count(data.number('users', 'new_this_month')),
                  icon: Icons.person_add_alt_outlined,
                ),
                StatTile(
                  label: 'Live listings',
                  value: count(data.number('listings', 'live')),
                  icon: Icons.storefront_outlined,
                  onTap: () => context.go('/admin/listings'),
                ),
                StatTile(
                  label: 'Open requests',
                  value: count(data.number('requests', 'open')),
                  icon: Icons.inbox_outlined,
                  onTap: () => context.go('/admin/requests'),
                ),
                StatTile(
                  label: 'Connections this month',
                  value: count(data.number('leads', 'connections_this_month')),
                  icon: Icons.handshake_outlined,
                ),
                StatTile(
                  label: 'Plans ending in 7 days',
                  value: count(
                    data.number('subscriptions', 'ending_in_7_days'),
                  ),
                  icon: Icons.workspace_premium_outlined,
                  onTap: () => unawaited(context.push('/admin/subscriptions')),
                ),
                StatTile(
                  label:
                      'Rating (${plural(data.number('reviews', 'count'), 'review')})',
                  value:
                      data
                          .decimal('reviews', 'average_rating')
                          ?.toStringAsFixed(1) ??
                      '—',
                  icon: Icons.star_outline_rounded,
                  onTap: () => unawaited(context.push('/admin/reviews')),
                ),
              ],
            ),
          ],
        ),
        Section(
          title: 'Requests and connections',
          children: [
            AppCard(
              child: TrendChart(
                labels: labels,
                series: {
                  'Requests': series('requests'),
                  'Connections': series('connections'),
                },
              ),
            ),
          ],
        ),
        Section(
          title: 'New accounts',
          children: [
            AppCard(
              child: TrendChart(
                labels: labels,
                series: {
                  'Customers': series('new_customers'),
                  'Suppliers': series('new_suppliers'),
                },
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// Every admin section that has no tab of its own. The drawer and the More
/// tab show the same list.
const _sections = <String, List<MenuItem>>{
  'People and money': [
    MenuItem(Icons.people_outline_rounded, 'Users', '/admin/users'),
    MenuItem(
      Icons.workspace_premium_outlined,
      'Subscriptions',
      '/admin/subscriptions',
    ),
    MenuItem(Icons.sell_outlined, 'Plans', '/admin/plans'),
    MenuItem(Icons.receipt_long_outlined, 'Payments', '/admin/payments'),
  ],
  'Support': [
    MenuItem(Icons.forum_outlined, 'Tickets', '/admin/tickets'),
    MenuItem(Icons.star_outline_rounded, 'Reviews', '/admin/reviews'),
    MenuItem(Icons.campaign_outlined, 'Announcement', '/admin/broadcast'),
  ],
  'Insight': [
    MenuItem(Icons.bar_chart_rounded, 'Reports', '/admin/reports'),
    MenuItem(Icons.download_outlined, 'Exports', '/admin/exports'),
    MenuItem(Icons.history_rounded, 'Activity', '/admin/activity'),
  ],
  'Setup': [
    MenuItem(
      Icons.category_outlined,
      'Categories and places',
      '/admin/catalog',
    ),
  ],
};

class AdminDrawer extends StatelessWidget {
  const AdminDrawer({super.key});

  @override
  Widget build(BuildContext context) => Drawer(
    child: SafeArea(
      child: ListView(
        padding: const EdgeInsets.symmetric(vertical: 12),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
            child: Row(
              children: [
                const BrandMark(),
                const SizedBox(width: 12),
                Text('Event Karya admin', style: context.text.titleMedium),
              ],
            ),
          ),
          for (final section in _sections.entries) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 2),
              child: Text(section.key, style: context.text.bodySmall),
            ),
            for (final item in section.value)
              ListTile(
                dense: true,
                contentPadding: const EdgeInsets.symmetric(horizontal: 20),
                leading: Icon(item.icon, size: 22),
                title: Text(item.title, style: context.text.bodyLarge),
                onTap: () {
                  final router = GoRouter.of(context);
                  Navigator.pop(context);
                  unawaited(router.push(item.path));
                },
              ),
          ],
        ],
      ),
    ),
  );
}

class AdminMoreScreen extends ConsumerWidget {
  const AdminMoreScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    if (user == null) return const Scaffold();
    return Scaffold(
      appBar: AppBar(title: const Text('More'), actions: const [BellButton()]),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          PageWidth(
            child: Column(
              children: [
                AccountHeader(user: user),
                for (final section in _sections.entries)
                  MenuCard(title: section.key, items: section.value),
                const MenuCard(title: 'Event Karya', items: commonLinks),
                const SignOutButton(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
