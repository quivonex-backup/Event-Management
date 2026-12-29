import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/lead.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/components/trend_chart.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../supplier_providers.dart';

class SupplierDashboardScreen extends ConsumerWidget {
  const SupplierDashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: const Text('Dashboard'),
      actions: const [BellButton()],
    ),
    body: AsyncView(
      value: ref.watch(supplierDashboardProvider),
      onRetry: () => ref.invalidate(supplierDashboardProvider),
      builder: (data) => data == null
          ? const SizedBox.shrink()
          : _Dashboard(
              data: data,
              onRefresh: () => ref.refresh(supplierDashboardProvider.future),
            ),
    ),
  );
}

class _Dashboard extends StatelessWidget {
  const _Dashboard({required this.data, required this.onRefresh});

  final SupplierDashboard data;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) => RefreshPage(
    maxWidth: 1080,
    onRefresh: onRefresh,
    children: [
      HeaderPanel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              data.businessName,
              style: context.text.titleMedium?.copyWith(color: Colors.white70),
            ),
            const SizedBox(height: 4),
            Text(
              data.newLeads == 0
                  ? 'No new lead right now'
                  : '${plural(data.newLeads, 'new lead')} to answer',
              style: context.text.headlineMedium?.copyWith(color: Colors.white),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: context.colors.headerEnd,
                  ),
                  onPressed: () => context.go('/supplier/leads'),
                  child: const Text('Open leads'),
                ),
                const SizedBox(width: 10),
                TextButton(
                  style: TextButton.styleFrom(foregroundColor: Colors.white),
                  onPressed: () => context.push('/supplier/listing/new'),
                  child: const Text('Add listing'),
                ),
              ],
            ),
          ],
        ),
      ),
      const SizedBox(height: 14),
      _PlanStrip(data: data),
      const SizedBox(height: 14),
      ColumnsWrap(
        children: [
          StatTile(
            label: 'Leads this month',
            value: count(data.leadsThisMonth),
            icon: Icons.inbox_outlined,
            onTap: () => context.go('/supplier/leads'),
          ),
          StatTile(
            label: 'Won this month',
            value: count(data.wonThisMonth),
            icon: Icons.handshake_outlined,
            tone: Tone.success,
          ),
          StatTile(
            label: 'Upcoming jobs',
            value: count(data.upcomingJobs),
            icon: Icons.event_outlined,
          ),
          StatTile(
            label: 'Completed jobs',
            value: count(data.completedJobs),
            icon: Icons.task_alt_rounded,
          ),
          StatTile(
            label: 'Rating (${plural(data.ratingCount, 'review')})',
            value: data.ratingAverage?.toStringAsFixed(1) ?? '—',
            icon: Icons.star_outline_rounded,
            tone: Tone.warning,
            onTap: () => unawaited(context.push('/supplier/reviews')),
          ),
          StatTile(
            label: 'Answered in 90 days',
            value: data.answerRate == null
                ? '—'
                : '${data.answerRate!.round()}%',
            icon: Icons.reply_rounded,
          ),
          StatTile(
            label: 'Average answer time',
            value: data.responseHours == null
                ? '—'
                : responseTime(data.responseHours!),
            icon: Icons.schedule_rounded,
          ),
          StatTile(
            label: data.waitingListings == 0
                ? 'Live listings'
                : 'Live listings, ${data.waitingListings} in review',
            value: count(data.liveListings),
            icon: Icons.storefront_outlined,
            onTap: () => context.go('/supplier/listings'),
          ),
        ],
      ),
      if (data.upcoming.isNotEmpty)
        Section(
          title: 'Next events',
          children: [
            AppCard(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Column(
                children: [
                  for (final (index, event) in data.upcoming.indexed) ...[
                    if (index > 0) const Divider(indent: 16),
                    ListTile(
                      title: Text('${event.eventType} in ${event.city}'),
                      subtitle: Text(
                        '${event.service}, ${day(event.eventDate)}',
                      ),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => unawaited(
                        context.push('/supplier/lead/${event.leadId}'),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      if (data.trends.isNotEmpty)
        Section(
          title: 'Leads by month',
          children: [
            AppCard(
              child: TrendChart(
                labels: [for (final row in data.trends) monthShort(row.month)],
                series: {
                  'Leads': [
                    for (final row in data.trends) row.values['leads']!,
                  ],
                  'Won': [for (final row in data.trends) row.values['won']!],
                },
              ),
            ),
          ],
        ),
      if (data.byListing.isNotEmpty)
        Section(
          title: 'Your listings',
          children: [
            AppCard(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Column(
                children: [
                  for (final (index, row) in data.byListing.indexed) ...[
                    if (index > 0) const Divider(indent: 16),
                    ListTile(
                      title: Text(row.title),
                      subtitle: Text(
                        '${plural(row.leads, 'lead')}, ${row.won} won, '
                        '${plural(row.connections, 'connection')}',
                      ),
                      trailing: StatusChip.text(
                        row.isLive ? 'Live' : 'Not live',
                        row.isLive ? Tone.success : Tone.neutral,
                      ),
                      onTap: () => unawaited(
                        context.push('/supplier/listing/${row.listingId}'),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
    ],
  );
}

class _PlanStrip extends StatelessWidget {
  const _PlanStrip({required this.data});

  final SupplierDashboard data;

  @override
  Widget build(BuildContext context) {
    if (!data.hasActivePlan) {
      return Notice(
        'Customers see your listings once you have a plan.',
        title: data.planName.isEmpty
            ? 'You are approved. Choose a plan to go live'
            : 'No active plan',
        tone: Tone.warning,
        actionLabel: 'Choose a plan and pay',
        onAction: () => context.go('/supplier/plan'),
      );
    }
    return AppCard(
      onTap: () => context.go('/supplier/plan'),
      child: Row(
        children: [
          Icon(
            Icons.workspace_premium_outlined,
            color: data.daysLeft <= 7
                ? context.colors.warning
                : context.scheme.primary,
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(data.planName, style: context.text.titleMedium),
                Text(
                  '${plural(data.daysLeft, 'day')} left, ${data.listingsUsed} '
                  'of ${data.listingsLimit} listings used',
                  style: context.text.bodySmall,
                ),
              ],
            ),
          ),
          if (data.daysLeft <= 7) const Text('Renew'),
          const Icon(Icons.chevron_right_rounded),
        ],
      ),
    );
  }
}
