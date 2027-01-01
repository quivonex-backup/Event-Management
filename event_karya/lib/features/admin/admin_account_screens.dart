import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/account.dart';
import '../../data/models/admin.dart';
import '../../shared/components/app_shell.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../authentication/auth_controller.dart';
import '../customer/events/event_screen.dart' show ContactButtons;
import '../supplier/application/supplier_profile_screens.dart'
    show DocumentTile;
import 'admin_dashboard_screen.dart';

/// Search box above a row of filter chips: the header of every admin list.
class AdminListHeader<T> extends StatelessWidget {
  const AdminListHeader({
    super.key,
    required this.hint,
    required this.onSearch,
    required this.options,
    required this.selected,
    required this.onSelected,
    this.counts = const {},
    this.initial = '',
  });

  final String hint;
  final ValueChanged<String> onSearch;
  final Map<T, String> options;
  final T selected;
  final ValueChanged<T> onSelected;
  final Map<T, int> counts;
  final String initial;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 2),
        child: SearchField(hint: hint, onChanged: onSearch, initial: initial),
      ),
      FilterChips<T>(
        options: options,
        selected: selected,
        onSelected: onSelected,
        counts: counts,
      ),
    ],
  );
}

class AdminSuppliersScreen extends ConsumerStatefulWidget {
  const AdminSuppliersScreen({super.key});

  @override
  ConsumerState<AdminSuppliersScreen> createState() =>
      _AdminSuppliersScreenState();
}

class _AdminSuppliersScreenState extends ConsumerState<AdminSuppliersScreen> {
  String? _status = 'PENDING';
  String _text = '';

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('Suppliers'),
      actions: const [BellButton()],
    ),
    drawer: const AdminDrawer(),
    body: PagedList<AdminSupplier>(
      filters: (_status, _text),
      topic: Topic.adminSuppliers,
      header: AdminListHeader<String?>(
        hint: 'Business, email or phone',
        onSearch: (value) => setState(() => _text = value),
        options: const {
          'PENDING': 'To review',
          'APPROVED': 'Approved',
          'REJECTED': 'Rejected',
          'BLOCKED': 'Blocked',
          null: 'All',
        },
        selected: _status,
        onSelected: (value) => setState(() => _status = value),
      ),
      load: (page) => ref.read(adminRepositoryProvider).suppliers({
        'approval_status': _status,
        'search': _text,
      }, page),
      empty: const EmptyState(
        icon: Icons.verified_user_outlined,
        title: 'No supplier here',
      ),
      item: (context, supplier) => AppCard(
        onTap: () => unawaited(context.push('/admin/supplier/${supplier.id}')),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(supplier.businessName, style: context.text.titleMedium),
                  Text(
                    [
                      supplier.city,
                      supplier.email,
                    ].where((part) => part.isNotEmpty).join('  ·  '),
                    style: context.text.bodySmall,
                  ),
                  Text(
                    'Applied ${ago(supplier.createdAt)}',
                    style: context.text.bodySmall,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            StatusChip(supplier.approvalStatus),
          ],
        ),
      ),
    ),
  );
}

final _supplierProvider = FutureProvider.autoDispose.family((ref, int id) {
  ref.watch(topicProvider(Topic.adminSuppliers));
  return ref.watch(adminRepositoryProvider).supplier(id);
});

class AdminSupplierScreen extends ConsumerWidget {
  const AdminSupplierScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Supplier')),
    body: AsyncView(
      value: ref.watch(_supplierProvider(id)),
      onRetry: () => ref.invalidate(_supplierProvider(id)),
      builder: (supplier) => _SupplierBody(supplier: supplier),
    ),
  );
}

class _SupplierBody extends ConsumerWidget {
  const _SupplierBody({required this.supplier});

  final AdminSupplier supplier;

  Future<void> _act(BuildContext context, WidgetRef ref, String action) async {
    final repository = ref.read(adminRepositoryProvider);
    final name = supplier.businessName;
    var done = false;
    if (action == 'approve') {
      final sure = await confirmDialog(
        context,
        title: 'Approve $name?',
        message: 'They can then buy a plan and publish listings.',
        action: 'Approve',
      );
      if (!sure || !context.mounted) return;
      done = await runAction(
        context,
        () => repository.supplierAction(supplier.id, action, ''),
      );
    } else {
      done = await showTextSheet(
        context,
        title: '${humanize(action)} $name?',
        message: 'The supplier can read the reason.',
        label: 'Reason',
        action: humanize(action),
        danger: true,
        onSubmit: (reason) =>
            repository.supplierAction(supplier.id, action, reason),
      );
    }
    if (!done) return;
    ref.changed(Topic.adminSuppliers);
    if (context.mounted) showToast(context, 'Saved.');
  }

  Future<void> _editConnectionFee(BuildContext context, WidgetRef ref) async {
    final limitCtrl = TextEditingController(text: '5');
    final feeCtrl = TextEditingController(text: '100');
    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Connection Fee Settings'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: limitCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Free customer limit',
                hintText: 'e.g. 5',
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: feeCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Extra connection fee (₹)',
                hintText: 'e.g. 100',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    final limit = int.tryParse(limitCtrl.text.trim());
    final fee = int.tryParse(feeCtrl.text.trim());
    limitCtrl.dispose();
    feeCtrl.dispose();
    if (saved != true || !context.mounted) return;
    if (limit == null || limit < 0 || fee == null || fee < 0) {
      showSnack(context, 'Enter valid non-negative numbers.', error: true);
      return;
    }
    try {
      await ref.read(apiClientProvider).postJson(
        ApiPaths.adminSupplierAction('connection-fee'),
        {
          'id': supplier.id,
          'free_customer_limit': limit,
          'extra_connection_fee': fee,
        },
      );
      if (context.mounted) {
        showSnack(context, 'Connection fee settings updated.');
      }
    } catch (e) {
      if (context.mounted) {
        showSnack(context, e.toString(), error: true);
      }
    }
  }

  Future<void> _activate(BuildContext context, WidgetRef ref) async {
    final done = await showAppSheet<bool>(
      context,
      title: 'Start a plan',
      builder: (_) => ActivatePlanForm(supplierId: supplier.id),
    );
    if (done != true) return;
    ref.changed(Topic.adminSubscriptions);
    if (context.mounted) showToast(context, 'Plan started.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = supplier.approvalStatus;
    return RefreshPage(
      onRefresh: () => ref.refresh(_supplierProvider(supplier.id).future),
      children: [
        Row(
          children: [
            Avatar(
              name: supplier.businessName,
              url: supplier.photoUrl,
              cacheKey: supplier.photoPath,
              radius: 28,
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    supplier.businessName,
                    style: context.text.headlineSmall,
                  ),
                  const SizedBox(height: 4),
                  StatusChip(status),
                ],
              ),
            ),
          ],
        ),
        if (supplier.statusReason.isNotEmpty) ...[
          const SizedBox(height: 14),
          Notice(supplier.statusReason, title: 'Reason given'),
        ],
        const SizedBox(height: 16),
        if (status != 'APPROVED')
          BusyButton(
            label: 'Approve',
            icon: Icons.check_rounded,
            onPressed: () => _act(context, ref, 'approve'),
          )
        else
          FilledButton(
            onPressed: () => _activate(context, ref),
            child: const Text('Start a plan by hand'),
          ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          icon: const Icon(Icons.currency_rupee_rounded),
          label: const Text('Connection Fee Settings'),
          onPressed: () => _editConnectionFee(context, ref),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            if (status == 'PENDING') ...[
              Expanded(
                child: BusyButton(
                  label: 'Reject',
                  outlined: true,
                  danger: true,
                  onPressed: () => _act(context, ref, 'reject'),
                ),
              ),
              const SizedBox(width: 12),
            ],
            if (status != 'BLOCKED')
              Expanded(
                child: BusyButton(
                  label: 'Block',
                  outlined: true,
                  danger: true,
                  onPressed: () => _act(context, ref, 'block'),
                ),
              ),
          ],
        ),
        Section(
          title: 'Documents',
          children: [
            if (supplier.documents.isEmpty)
              const Text('No document uploaded.')
            else
              for (final document in supplier.documents)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: DocumentTile(document: document),
                ),
          ],
        ),
        Section(
          title: 'Business',
          children: [
            AppCard(
              child: Column(
                children: [
                  InfoRow('Owner', supplier.ownerName),
                  InfoRow('Email', supplier.email),
                  InfoRow('Phone', supplier.phone),
                  InfoRow(
                    'Place',
                    [
                      supplier.address,
                      supplier.city,
                      supplier.state,
                      supplier.pincode,
                    ].where((part) => part.isNotEmpty).join(', '),
                  ),
                  InfoRow('About', supplier.about),
                  InfoRow(
                    'Bank account',
                    supplier.bankVerified
                        ? 'Verified, ${supplier.bankRegisteredName}, '
                              'ending in ${supplier.bankLast4}'
                        : 'Not verified',
                  ),
                  InfoRow('Applied', dayTime(supplier.createdAt)),
                  if (!supplier.isUserActive) const InfoRow('Login', 'Blocked'),
                  const SizedBox(height: 10),
                  ContactButtons(phone: supplier.phone, email: supplier.email),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        OutlinedButton(
          onPressed: () =>
              unawaited(context.push('/admin/user/${supplier.userId}')),
          child: const Text('Open the user account'),
        ),
      ],
    );
  }
}

/// Starts a plan that was paid outside the app.
class ActivatePlanForm extends ConsumerStatefulWidget {
  const ActivatePlanForm({super.key, required this.supplierId});

  final int supplierId;

  @override
  ConsumerState<ActivatePlanForm> createState() => _ActivatePlanFormState();
}

final adminPlansProvider = FutureProvider.autoDispose((ref) {
  ref.watch(topicProvider(Topic.adminPlans));
  return ref.watch(adminRepositoryProvider).plans();
});

class _ActivatePlanFormState extends ConsumerState<ActivatePlanForm>
    with FormErrors {
  final _note = TextEditingController();
  int? _plan;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AsyncView(
    value: ref.watch(adminPlansProvider),
    onRetry: () => ref.invalidate(adminPlansProvider),
    loading: const LinearProgressIndicator(),
    builder: (plans) => Form(
      key: formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AppDropdown<int>(
            label: 'Plan',
            value: _plan,
            options: {
              for (final plan in plans)
                if (plan.isActive)
                  plan.id:
                      '${plan.name}, ${plural(plan.months, 'month')}, '
                      '${money(plan.price)}',
            },
            validator: (value) => value == null ? 'Choose the plan.' : null,
            onChanged: (value) => setState(() => _plan = value),
          ),
          AppField(
            controller: _note,
            label: 'Payment note',
            hint: 'Cash, 2 December, receipt 14',
            maxLength: 500,
            error: errors['note'],
            validator: (value) =>
                (value ?? '').trim().isEmpty ? 'Write how it was paid.' : null,
          ),
          ...formErrorView,
          BusyButton(
            label: 'Start plan',
            onPressed: () async {
              final done = await submitForm(
                () => ref
                    .read(adminRepositoryProvider)
                    .activatePlan(widget.supplierId, _plan!, _note.text.trim()),
              );
              if (done && context.mounted) Navigator.pop(context, true);
            },
          ),
        ],
      ),
    ),
  );
}

class AdminUsersScreen extends ConsumerStatefulWidget {
  const AdminUsersScreen({super.key});

  @override
  ConsumerState<AdminUsersScreen> createState() => _AdminUsersScreenState();
}

class _AdminUsersScreenState extends ConsumerState<AdminUsersScreen> {
  String _tab = '';
  String _text = '';

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Users')),
    body: PagedList<AdminUser>(
      filters: (_tab, _text),
      topic: Topic.adminUsers,
      header: AdminListHeader<String>(
        hint: 'Name, email or phone',
        onSearch: (value) => setState(() => _text = value),
        options: const {
          '': 'All',
          'CUSTOMER': 'Customers',
          'SUPPLIER': 'Suppliers',
          'ADMIN': 'Admins',
          'blocked': 'Blocked',
        },
        selected: _tab,
        onSelected: (value) => setState(() => _tab = value),
      ),
      load: (page) => ref.read(adminRepositoryProvider).users({
        'role': _tab == 'blocked' || _tab.isEmpty ? null : _tab,
        'is_active': _tab == 'blocked' ? false : null,
        'search': _text,
      }, page),
      empty: const EmptyState(
        icon: Icons.people_outline_rounded,
        title: 'No user here',
      ),
      item: (context, user) => AppCard(
        onTap: () => unawaited(context.push('/admin/user/${user.id}')),
        child: Row(
          children: [
            Avatar(
              name: user.displayName,
              url: user.photoUrl,
              cacheKey: user.photoPath,
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(user.displayName, style: context.text.titleMedium),
                  Text(user.email, style: context.text.bodySmall),
                ],
              ),
            ),
            const SizedBox(width: 10),
            user.isActive
                ? StatusChip.text(roleLabel(user), Tone.neutral)
                : const StatusChip('BLOCKED'),
          ],
        ),
      ),
    ),
  );
}

String roleLabel(AppUser user) => switch (user.role) {
  UserRole.admin => 'Admin',
  UserRole.supplier => 'Supplier',
  UserRole.customer => user.isSupplier ? 'Customer and supplier' : 'Customer',
};

final _userProvider = FutureProvider.autoDispose.family((ref, int id) {
  ref.watch(topicProvider(Topic.adminUsers));
  return ref.watch(adminRepositoryProvider).user(id);
});

class AdminUserScreen extends ConsumerWidget {
  const AdminUserScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('User')),
    body: AsyncView(
      value: ref.watch(_userProvider(id)),
      onRetry: () => ref.invalidate(_userProvider(id)),
      builder: (user) => RefreshPage(
        maxWidth: 640,
        onRefresh: () => ref.refresh(_userProvider(id).future),
        children: [
          Center(
            child: Avatar(
              name: user.displayName,
              url: user.photoUrl,
              cacheKey: user.photoPath,
              radius: 42,
            ),
          ),
          const SizedBox(height: 12),
          Center(
            child: Text(
              user.displayName,
              textAlign: TextAlign.center,
              style: context.text.headlineSmall,
            ),
          ),
          const SizedBox(height: 18),
          AppCard(
            child: Column(
              children: [
                InfoRow('Email', user.email),
                InfoRow('Phone', user.phone),
                InfoRow('Role', roleLabel(user)),
                InfoRow(
                  'Supplier status',
                  user.supplierStatus == null
                      ? null
                      : statusLook(user.supplierStatus!).$1,
                ),
                InfoRow('Email verified', user.isVerified ? 'Yes' : 'No'),
                InfoRow('Joined', dayTime(user.joinedAt)),
                InfoRow(
                  'Last login',
                  user.lastLogin == null ? 'Never' : dayTime(user.lastLogin),
                ),
                InfoRow('Login', user.isActive ? 'Allowed' : 'Blocked'),
                const SizedBox(height: 10),
                ContactButtons(phone: user.phone, email: user.email),
              ],
            ),
          ),
          const SizedBox(height: 18),
          if (user.isSuperuser)
            const Notice('This owner account cannot be blocked.')
          else if (user.id != ref.watch(authProvider).user?.id)
            OutlinedButton(
              style: user.isActive
                  ? OutlinedButton.styleFrom(
                      foregroundColor: context.scheme.error,
                    )
                  : null,
              onPressed: () async {
                final block = user.isActive;
                final done = await showTextSheet(
                  context,
                  title: block ? 'Block this user?' : 'Unblock this user?',
                  message: block
                      ? 'They are signed out everywhere and cannot sign in.'
                      : 'They can sign in again.',
                  label: block ? 'Reason' : 'Reason (optional)',
                  action: block ? 'Block' : 'Unblock',
                  required: block,
                  danger: block,
                  onSubmit: (reason) => ref
                      .read(adminRepositoryProvider)
                      .setUserBlocked(user.id, blocked: block, reason: reason),
                );
                if (done) ref.changed(Topic.adminUsers, Topic.adminSuppliers);
              },
              child: Text(user.isActive ? 'Block user' : 'Unblock user'),
            ),
        ],
      ),
    ),
  );
}
