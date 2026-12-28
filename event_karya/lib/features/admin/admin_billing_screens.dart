import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../core/utils/validators.dart';
import '../../data/models/billing.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../payments/payments_screen.dart';
import '../subscriptions/plans_screens.dart' show PlanCard;
import 'admin_account_screens.dart';

class AdminPlansScreen extends ConsumerWidget {
  const AdminPlansScreen({super.key});

  Future<void> _edit(BuildContext context, WidgetRef ref, [Plan? plan]) async {
    final saved = await showAppSheet<bool>(
      context,
      title: plan == null ? 'New plan' : 'Edit ${plan.name}',
      builder: (_) => _PlanForm(plan: plan),
    );
    if (saved != true) return;
    ref.changed(Topic.adminPlans);
    if (context.mounted) showToast(context, 'Plan saved.');
  }

  Future<void> _delete(BuildContext context, WidgetRef ref, Plan plan) async {
    final sure = await confirmDialog(
      context,
      title: 'Delete ${plan.name}?',
      message: 'A plan that somebody bought cannot be deleted.',
      action: 'Delete',
      danger: true,
    );
    if (!sure || !context.mounted) return;
    final repository = ref.read(adminRepositoryProvider);
    try {
      await repository.deletePlan(plan.id);
      if (context.mounted) showToast(context, 'Plan deleted.');
    } on ApiException catch (error) {
      if (!context.mounted) return;
      if (error.statusCode != 409) {
        showToast(context, error.message, error: true);
        return;
      }
      final hide = await confirmDialog(
        context,
        title: 'This plan is in use',
        message:
            'It cannot be deleted. You can stop selling it; suppliers who '
            'have it keep it.',
        action: 'Stop selling',
      );
      if (!hide || !context.mounted) return;
      await runAction(
        context,
        () => repository.savePlan(plan.id, {'is_active': false}),
        success: 'The plan is no longer sold.',
      );
    }
    ref.changed(Topic.adminPlans);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Plans')),
    body: AsyncView(
      value: ref.watch(adminPlansProvider),
      onRetry: () => ref.invalidate(adminPlansProvider),
      builder: (plans) => RefreshPage(
        maxWidth: 1080,
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
        onRefresh: () => ref.refresh(adminPlansProvider.future),
        children: [
          if (plans.isEmpty)
            const EmptyState(icon: Icons.sell_outlined, title: 'No plan yet'),
          ColumnsWrap(
            minWidth: 280,
            children: [
              for (final plan in plans)
                PlanCard(
                  plan: plan,
                  action: Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => _edit(context, ref, plan),
                          child: const Text('Edit'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      IconButton(
                        tooltip: 'Delete ${plan.name}',
                        onPressed: () => _delete(context, ref, plan),
                        icon: const Icon(Icons.delete_outline_rounded),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ],
      ),
    ),
    floatingActionButton: FloatingActionButton.extended(
      onPressed: () => _edit(context, ref),
      icon: const Icon(Icons.add_rounded),
      label: const Text('New plan'),
    ),
  );
}

class _PlanForm extends ConsumerStatefulWidget {
  const _PlanForm({this.plan});

  final Plan? plan;

  @override
  ConsumerState<_PlanForm> createState() => _PlanFormState();
}

class _PlanFormState extends ConsumerState<_PlanForm> with FormErrors {
  late final _name = TextEditingController(text: widget.plan?.name);
  late final _price = TextEditingController(text: widget.plan?.price);
  late final _listings = TextEditingController(
    text: widget.plan?.maxListings.toString(),
  );
  late final _order = TextEditingController(
    text: '${widget.plan?.sortOrder ?? 0}',
  );
  late final _about = TextEditingController(text: widget.plan?.description);
  late int _months = widget.plan?.months ?? 1;
  late bool _featured = widget.plan?.isFeatured ?? false;
  late bool _active = widget.plan?.isActive ?? true;

  @override
  void dispose() {
    for (final field in [_name, _price, _listings, _order, _about]) {
      field.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Form(
    key: formKey,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppField(
          controller: _name,
          label: 'Name',
          maxLength: 100,
          capital: TextCapitalization.words,
          error: errors['name'],
          validator: (value) => Validators.required(value, 'Name'),
        ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: AppField(
                controller: _price,
                label: 'Price',
                prefix: '₹ ',
                keyboard: TextInputType.number,
                formatters: AppField.money,
                error: errors['price'],
                // A free plan is allowed: the team starts it by hand.
                validator: (value) =>
                    RegExp(r'^\d+(\.\d{1,2})?$').hasMatch(value ?? '')
                    ? null
                    : 'Enter a price.',
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: AppDropdown<int>(
                label: 'Length',
                value: _months,
                options: {
                  for (final months in const [1, 3, 6, 12])
                    months: plural(months, 'month'),
                },
                error: errors['duration_months'],
                onChanged: (value) => setState(() => _months = value!),
              ),
            ),
          ],
        ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: AppField(
                controller: _listings,
                label: 'Live listings',
                keyboard: TextInputType.number,
                formatters: AppField.digits(4),
                error: errors['max_active_listings'],
                validator: (value) =>
                    Validators.wholeNumber(value, min: 1, max: 1000),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: AppField(
                controller: _order,
                label: 'Position in the list',
                keyboard: TextInputType.number,
                formatters: AppField.digits(4),
                error: errors['sort_order'],
                validator: (value) =>
                    Validators.wholeNumber(value, min: 0, max: 9999),
              ),
            ),
          ],
        ),
        AppField(
          controller: _about,
          label: 'Description',
          lines: 2,
          maxLength: 2000,
          capital: TextCapitalization.sentences,
          error: errors['description'],
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Mark as popular'),
          value: _featured,
          onChanged: (value) => setState(() => _featured = value),
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('On sale'),
          value: _active,
          onChanged: (value) => setState(() => _active = value),
        ),
        const SizedBox(height: 10),
        ...formErrorView,
        BusyButton(
          label: 'Save plan',
          onPressed: () async {
            final done = await submitForm(
              () =>
                  ref.read(adminRepositoryProvider).savePlan(widget.plan?.id, {
                    'name': _name.text.trim(),
                    'price': _price.text.trim(),
                    'duration_months': _months,
                    'max_active_listings': int.parse(_listings.text),
                    'sort_order': int.parse(_order.text),
                    'description': _about.text.trim(),
                    'is_featured': _featured,
                    'is_active': _active,
                  }),
            );
            if (done && context.mounted) Navigator.pop(context, true);
          },
        ),
      ],
    ),
  );
}

class AdminSubscriptionsScreen extends ConsumerStatefulWidget {
  const AdminSubscriptionsScreen({super.key});

  @override
  ConsumerState<AdminSubscriptionsScreen> createState() =>
      _AdminSubscriptionsScreenState();
}

class _AdminSubscriptionsScreenState
    extends ConsumerState<AdminSubscriptionsScreen> {
  String _tab = 'ACTIVE';
  String _text = '';

  Future<void> _open(Subscription row) async {
    final repository = ref.read(adminRepositoryProvider);
    final running = row.status == 'ACTIVE' || row.status == 'PENDING';
    final choice = await showChoiceSheet<String>(
      context,
      title: '${row.businessName}, ${row.planName}',
      options: {
        if (row.status == 'ACTIVE') 'extend': 'Extend',
        if (running) 'cancel': 'Cancel the plan',
        if (row.supplierId != null) 'supplier': 'Open supplier',
      },
    );
    if (choice == null || !mounted) return;
    switch (choice) {
      case 'supplier':
        unawaited(context.push('/admin/supplier/${row.supplierId}'));
      case 'extend':
        final done = await showAppSheet<bool>(
          context,
          title: 'Extend ${row.planName}',
          builder: (_) => _ExtendForm(id: row.id),
        );
        if (done == true) ref.changed(Topic.adminSubscriptions);
      case 'cancel':
        final done = await showTextSheet(
          context,
          title: 'Cancel this plan?',
          message:
              'The listings of ${row.businessName} are hidden if they have no '
              'other plan. Money is not refunded here.',
          label: 'Reason',
          action: 'Cancel the plan',
          danger: true,
          onSubmit: (reason) => repository.cancelSubscription(row.id, reason),
        );
        if (done) ref.changed(Topic.adminSubscriptions);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Subscriptions')),
    body: PagedList<Subscription>(
      filters: (_tab, _text),
      topic: Topic.adminSubscriptions,
      header: AdminListHeader<String>(
        hint: 'Business or email',
        onSearch: (value) => setState(() => _text = value),
        options: const {
          'ACTIVE': 'Active',
          'expiring': 'Ending in 7 days',
          'PENDING': 'Upcoming',
          'EXPIRED': 'Expired',
          'CANCELLED': 'Cancelled',
          '': 'All',
        },
        selected: _tab,
        onSelected: (value) => setState(() => _tab = value),
      ),
      load: (page) => ref.read(adminRepositoryProvider).subscriptions({
        'status': _tab == 'expiring' ? null : _tab,
        'expiring_within_days': _tab == 'expiring' ? 7 : null,
        'search': _text,
      }, page),
      empty: const EmptyState(
        icon: Icons.workspace_premium_outlined,
        title: 'No subscription here',
        message: 'Start a plan by hand from the supplier\'s page.',
      ),
      item: (context, row) => AppCard(
        onTap: () => _open(row),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(row.businessName, style: context.text.titleMedium),
                  Text(
                    '${row.planName}, ${day(row.startsAt)} to '
                    '${day(row.expiresAt)}',
                    style: context.text.bodySmall,
                  ),
                  Text(
                    [
                      money(row.pricePaid),
                      if (row.source.isNotEmpty) humanize(row.source),
                      if (row.note.isNotEmpty) row.note,
                    ].join('  ·  '),
                    style: context.text.bodySmall,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            StatusChip(row.status),
          ],
        ),
      ),
    ),
  );
}

class _ExtendForm extends ConsumerStatefulWidget {
  const _ExtendForm({required this.id});

  final int id;

  @override
  ConsumerState<_ExtendForm> createState() => _ExtendFormState();
}

class _ExtendFormState extends ConsumerState<_ExtendForm> with FormErrors {
  final _days = TextEditingController(text: '7');
  final _reason = TextEditingController();

  @override
  void dispose() {
    _days.dispose();
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Form(
    key: formKey,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppField(
          controller: _days,
          label: 'Extra days',
          keyboard: TextInputType.number,
          formatters: AppField.digits(3),
          error: errors['days'],
          validator: (value) => Validators.wholeNumber(value, min: 1, max: 365),
        ),
        AppField(
          controller: _reason,
          label: 'Reason',
          maxLength: 500,
          error: errors['reason'],
          validator: (value) => Validators.required(value, 'Reason'),
        ),
        ...formErrorView,
        BusyButton(
          label: 'Extend',
          onPressed: () async {
            final done = await submitForm(
              () => ref
                  .read(adminRepositoryProvider)
                  .extendSubscription(
                    widget.id,
                    int.parse(_days.text),
                    _reason.text.trim(),
                  ),
            );
            if (done && context.mounted) Navigator.pop(context, true);
          },
        ),
      ],
    ),
  );
}

class AdminPaymentsScreen extends ConsumerStatefulWidget {
  const AdminPaymentsScreen({super.key});

  @override
  ConsumerState<AdminPaymentsScreen> createState() =>
      _AdminPaymentsScreenState();
}

class _AdminPaymentsScreenState extends ConsumerState<AdminPaymentsScreen> {
  String? _status;
  String _text = '';

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Payments')),
    body: PagedList<Payment>(
      filters: (_status, _text),
      header: AdminListHeader<String?>(
        hint: 'Invoice, payment id, business or email',
        onSearch: (value) => setState(() => _text = value),
        options: paymentTabs,
        selected: _status,
        onSelected: (value) => setState(() => _status = value),
      ),
      load: (page) => ref.read(adminRepositoryProvider).payments({
        'status': _status,
        'search': _text,
      }, page),
      empty: const EmptyState(
        icon: Icons.receipt_long_outlined,
        title: 'No payment here',
      ),
      item: (context, payment) => PaymentRow(
        payment: payment,
        title: payment.businessName,
        onTap: () => unawaited(context.push('/admin/payment/${payment.id}')),
      ),
    ),
  );
}

final _paymentProvider = FutureProvider.autoDispose.family(
  (ref, int id) => ref.watch(adminRepositoryProvider).payment(id),
);

class AdminPaymentScreen extends ConsumerWidget {
  const AdminPaymentScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Payment')),
    body: AsyncView(
      value: ref.watch(_paymentProvider(id)),
      onRetry: () => ref.invalidate(_paymentProvider(id)),
      builder: (payment) => RefreshPage(
        maxWidth: 640,
        onRefresh: () => ref.refresh(_paymentProvider(id).future),
        children: [
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        money(payment.amount),
                        style: context.text.headlineMedium,
                      ),
                    ),
                    StatusChip(payment.status),
                  ],
                ),
                const SizedBox(height: 10),
                InfoRow('Business', payment.businessName),
                InfoRow('Email', payment.supplierEmail),
                InfoRow(
                  'Plan',
                  '${payment.planName}, ${plural(payment.months, 'month')}',
                ),
                InfoRow('Razorpay order', payment.orderId),
                InfoRow('Razorpay payment', payment.paymentId),
                InfoRow('Confirmed by', humanize(payment.confirmedBy)),
                InfoRow('Failure', payment.failureReason),
                InfoRow('Ordered', dayTime(payment.createdAt)),
                InfoRow(
                  'Paid',
                  payment.paidAt == null ? null : dayTime(payment.paidAt),
                ),
              ],
            ),
          ),
          if (payment.supplierId != null) ...[
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: () => unawaited(
                context.push('/admin/supplier/${payment.supplierId}'),
              ),
              child: const Text('Open supplier'),
            ),
          ],
          if (payment.invoice != null)
            Section(
              title: 'Invoice',
              children: [
                InvoiceCard(invoice: payment.invoice!),
                const SizedBox(height: 14),
                InvoiceActions(invoice: payment.invoice!),
              ],
            ),
        ],
      ),
    ),
  );
}
