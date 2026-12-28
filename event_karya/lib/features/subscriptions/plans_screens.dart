import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/billing.dart';
import '../../shared/components/app_shell.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../authentication/auth_controller.dart';
import '../payments/checkout.dart';
import '../supplier/supplier_providers.dart';

final _publicPlansProvider = FutureProvider.autoDispose(
  (ref) => ref.watch(catalogRepositoryProvider).publicPlans(),
);

final _plansProvider = FutureProvider.autoDispose((ref) {
  ref.watch(topicProvider(Topic.subscription));
  return ref.watch(supplierRepositoryProvider).plans();
});

final _historyProvider = FutureProvider.autoDispose((ref) {
  ref.watch(topicProvider(Topic.subscription));
  return ref.watch(supplierRepositoryProvider).subscriptionHistory();
});

class PlanCard extends StatelessWidget {
  const PlanCard({
    super.key,
    required this.plan,
    this.action,
    this.activeUntil,
  });

  final Plan plan;
  final Widget? action;

  /// Set on the plan the supplier has now.
  final DateTime? activeUntil;

  @override
  Widget build(BuildContext context) => Card(
    shape: plan.isFeatured
        ? RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppTheme.radius),
            side: BorderSide(color: context.scheme.primary, width: 2),
          )
        : null,
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 10,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(plan.name, style: context.text.titleLarge),
              if (activeUntil != null)
                const StatusChip.text('Active', Tone.success),
              if (plan.isFeatured)
                const StatusChip.text('Popular', Tone.primary),
              if (!plan.isActive)
                const StatusChip.text('Not on sale', Tone.neutral),
            ],
          ),
          const SizedBox(height: 10),
          Text(money(plan.price), style: context.text.displaySmall),
          Text(
            'for ${plural(plan.months, 'month')}',
            style: context.text.bodyMedium?.copyWith(
              color: context.colors.muted,
            ),
          ),
          if (activeUntil != null)
            Text(
              'Active until ${day(activeUntil)}',
              style: context.text.labelLarge?.copyWith(
                color: context.colors.success,
              ),
            ),
          const SizedBox(height: 14),
          Row(
            children: [
              Icon(
                Icons.check_rounded,
                size: 20,
                color: context.colors.success,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Up to ${plural(plan.maxListings, 'live listing')}',
                ),
              ),
            ],
          ),
          if (plan.description.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(plan.description),
          ],
          if (action != null) ...[const SizedBox(height: 18), action!],
        ],
      ),
    ),
  );
}

/// Plans for visitors who are thinking about becoming a supplier.
class PublicPlansScreen extends ConsumerWidget {
  const PublicPlansScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final signedIn = ref.watch(authProvider).isSignedIn;
    return Scaffold(
      appBar: AppBar(title: const Text('Plans for suppliers')),
      body: AsyncView(
        value: ref.watch(_publicPlansProvider),
        onRetry: () => ref.invalidate(_publicPlansProvider),
        builder: (plans) => RefreshPage(
          maxWidth: 1080,
          onRefresh: () => ref.refresh(_publicPlansProvider.future),
          children: [
            Text(
              'Get found by people planning events',
              style: context.text.headlineMedium,
            ),
            const SizedBox(height: 8),
            const Text(
              'Apply first. You choose and pay for a plan after our team has '
              'approved your business.',
            ),
            const SizedBox(height: 20),
            ColumnsWrap(
              minWidth: 280,
              children: [for (final plan in plans) PlanCard(plan: plan)],
            ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: () => unawaited(
                context.push(
                  signedIn
                      ? '/become-supplier'
                      : '/login?from=/become-supplier',
                ),
              ),
              child: const Text('Apply as a supplier'),
            ),
          ],
        ),
      ),
    );
  }
}

class SubscriptionScreen extends ConsumerWidget {
  const SubscriptionScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('My plan'), actions: const [BellButton()]),
    body: AsyncView(
      value: ref.watch(subscriptionProvider),
      onRetry: () => ref.invalidate(subscriptionProvider),
      builder: (status) => RefreshPage(
        maxWidth: 1080,
        onRefresh: () => Future.wait([
          ref.refresh(subscriptionProvider.future),
          ref.refresh(_plansProvider.future),
          ref.refresh(_historyProvider.future),
        ]),
        children: [
          _CurrentPlan(status: status),
          for (final next in status.upcoming)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Notice(
                'From ${day(next.startsAt)} to ${day(next.expiresAt)}.',
                title: '${next.planName} is next',
              ),
            ),
          Section(
            title: status.hasActivePlan ? 'Renew or change' : 'Choose a plan',
            children: [
              if (status.hasActivePlan) ...[
                Text(
                  'A new plan starts when the current one ends.',
                  style: context.text.bodySmall,
                ),
                const SizedBox(height: 12),
              ],
              AsyncView(
                value: ref.watch(_plansProvider),
                onRetry: () => ref.invalidate(_plansProvider),
                loading: const LinearProgressIndicator(),
                builder: (plans) => ColumnsWrap(
                  minWidth: 280,
                  children: [
                    // The active plan comes first.
                    for (final plan in [
                      ...plans.where((row) => row.id == status.current?.planId),
                      ...plans.where((row) => row.id != status.current?.planId),
                    ])
                      PlanCard(
                        plan: plan,
                        activeUntil: plan.id == status.current?.planId
                            ? status.current?.expiresAt
                            : null,
                        action: _BuyButton(
                          plan: plan,
                          renews: plan.id == status.current?.planId,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          Section(
            title: 'Earlier plans',
            actionLabel: 'Payments',
            onAction: () => unawaited(context.push('/supplier/payments')),
            children: [
              AsyncView(
                value: ref.watch(_historyProvider),
                onRetry: () => ref.invalidate(_historyProvider),
                loading: const LinearProgressIndicator(),
                builder: (history) => history.isEmpty
                    ? const Text('No plan bought yet.')
                    : AppCard(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Column(
                          children: [
                            for (final (index, row) in history.indexed) ...[
                              if (index > 0) const Divider(indent: 16),
                              ListTile(
                                title: Text(row.planName),
                                subtitle: Text(
                                  '${day(row.startsAt)} to '
                                  '${day(row.expiresAt)}, '
                                  '${money(row.pricePaid)}',
                                ),
                                trailing: StatusChip(row.status),
                              ),
                            ],
                          ],
                        ),
                      ),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

class _CurrentPlan extends StatelessWidget {
  const _CurrentPlan({required this.status});

  final SubscriptionStatus status;

  @override
  Widget build(BuildContext context) {
    final current = status.current;
    final white = context.text.bodyMedium?.copyWith(color: Colors.white70);
    return HeaderPanel(
      child: current == null
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'No active plan',
                  style: context.text.headlineSmall?.copyWith(
                    color: Colors.white,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Your listings are hidden until you buy one.',
                  style: white,
                ),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(current.planName, style: white),
                Text(
                  '${plural(status.daysLeft, 'day')} left',
                  style: context.text.headlineMedium?.copyWith(
                    color: Colors.white,
                  ),
                ),
                Text('Ends ${day(current.expiresAt)}', style: white),
                const SizedBox(height: 18),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    minHeight: 8,
                    value: status.listingsLimit == 0
                        ? 0
                        : (status.listingsUsed / status.listingsLimit)
                              .clamp(0, 1)
                              .toDouble(),
                    color: context.colors.headerAccent,
                    backgroundColor: Colors.white24,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  '${status.listingsUsed} of ${status.listingsLimit} listings '
                  'used',
                  style: white,
                ),
              ],
            ),
    );
  }
}

class _BuyButton extends ConsumerWidget {
  const _BuyButton({required this.plan, required this.renews});

  final Plan plan;
  final bool renews;

  Future<void> _buy(BuildContext context, WidgetRef ref) async {
    final sure = await confirmDialog(
      context,
      title: '${renews ? 'Renew' : 'Buy'} ${plan.name}?',
      message:
          '${money(plan.price)} for ${plural(plan.months, 'month')}. You pay '
          'on the next screen with Razorpay.',
      action: 'Go to payment',
    );
    if (!sure || !context.mounted) return;
    late CheckoutOutcome outcome;
    final opened = await runAction(
      context,
      () async => outcome = await ref.read(checkoutProvider).buy(plan.id),
    );
    if (!opened) return;
    ref.changed(Topic.subscription);
    if (!context.mounted) return;
    switch (outcome) {
      case CheckoutOutcome.paid:
        showToast(context, 'Payment received. ${plan.name} is yours.');
      case CheckoutOutcome.cancelled:
        showToast(context, 'Payment cancelled. Nothing was charged.');
      case CheckoutOutcome.failed:
        showToast(
          context,
          'Payment failed. Check payment history before trying again.',
          error: true,
        );
      case CheckoutOutcome.unconfirmed:
        final open = await confirmDialog(
          context,
          title: 'Payment is being confirmed',
          message:
              'Please do not pay again. Your plan starts by itself within a '
              'few minutes once Razorpay confirms the payment.',
          action: 'Payment history',
        );
        if (open && context.mounted) {
          unawaited(context.push('/supplier/payments'));
        }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => plan.priceValue < 1
      ? OutlinedButton(
          onPressed: () =>
              unawaited(context.push('/tickets/new?category=PAYMENT')),
          child: const Text('Ask our team to start it'),
        )
      : BusyButton(
          label: renews ? 'Renew' : 'Buy',
          onPressed: () => _buy(context, ref),
        );
}
