import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import '../../core/utils/validators.dart';
import '../../data/models/admin.dart';
import '../../data/models/engagement.dart';
import '../../shared/components/review_widgets.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';

class AdminReviewsScreen extends ConsumerStatefulWidget {
  const AdminReviewsScreen({super.key, this.filter = ''});

  final String filter;

  @override
  ConsumerState<AdminReviewsScreen> createState() => _AdminReviewsScreenState();
}

class _AdminReviewsScreenState extends ConsumerState<AdminReviewsScreen> {
  static const _tabs = {
    '': 'All',
    'undelivered': 'Not delivered',
    'low': '1 and 2 stars',
    'hidden': 'Hidden',
  };

  late String _tab = _tabs.containsKey(widget.filter) ? widget.filter : '';

  Future<void> _toggle(Review review) async {
    final repository = ref.read(adminRepositoryProvider);
    final done = review.isHidden
        ? await runAction(
            context,
            () => repository.setReviewHidden(review.id, hidden: false),
            success: 'The review is public again.',
          )
        : await showTextSheet(
            context,
            title: 'Hide this review?',
            message: 'It no longer counts in the rating.',
            label: 'Reason',
            action: 'Hide review',
            danger: true,
            onSubmit: (reason) => repository.setReviewHidden(
              review.id,
              hidden: true,
              reason: reason,
            ),
          );
    if (done) ref.changed(Topic.adminReviews);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Reviews')),
    body: PagedList<Review>(
      filters: _tab,
      topic: Topic.adminReviews,
      header: FilterChips<String>(
        options: _tabs,
        selected: _tab,
        onSelected: (value) => setState(() => _tab = value),
      ),
      load: (page) => ref.read(adminRepositoryProvider).reviews({
        'delivered': _tab == 'undelivered' ? false : null,
        'max_rating': _tab == 'low' ? 2 : null,
        'is_hidden': _tab == 'hidden' ? true : null,
      }, page),
      empty: const EmptyState(
        icon: Icons.star_outline_rounded,
        title: 'No review here',
      ),
      item: (context, review) => ReviewCard(
        review: review,
        title: '${review.businessName}, by ${review.customerName}',
        chips: [
          if (!review.delivered)
            const StatusChip.text('Not delivered', Tone.error),
          if (review.isHidden)
            StatusChip.text(
              review.hiddenReason.isEmpty
                  ? 'Hidden'
                  : 'Hidden: ${review.hiddenReason}',
              Tone.neutral,
            ),
        ],
        actions: [
          TextButton(
            onPressed: () => _toggle(review),
            child: Text(review.isHidden ? 'Show again' : 'Hide'),
          ),
          if (review.requestId != null)
            TextButton(
              onPressed: () =>
                  unawaited(context.push('/admin/request/${review.requestId}')),
              child: const Text('Request'),
            ),
          for (final ticket in review.ticketIds)
            TextButton(
              onPressed: () => unawaited(context.push('/ticket/$ticket')),
              child: const Text('View Ticket'),
            ),
        ],
      ),
    ),
  );
}

class BroadcastScreen extends ConsumerStatefulWidget {
  const BroadcastScreen({super.key});

  @override
  ConsumerState<BroadcastScreen> createState() => _BroadcastScreenState();
}

class _BroadcastScreenState extends ConsumerState<BroadcastScreen>
    with FormErrors {
  static const _audiences = {
    'ALL': 'Everyone',
    'CUSTOMER': 'Customers',
    'SUPPLIER': 'Suppliers',
  };

  final _title = TextEditingController();
  final _body = TextEditingController();
  String _audience = 'ALL';
  bool _email = false;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (!formKey.currentState!.validate()) return;
    final sure = await confirmDialog(
      context,
      title: 'Send to ${_audiences[_audience]!.toLowerCase()}?',
      message:
          'They are notified at once${_email ? ' and get an email' : ''}. It '
          'cannot be taken back.',
      action: 'Send',
    );
    if (!sure || !mounted) return;
    var sent = 0;
    final done = await submitForm(
      () async => sent = await ref
          .read(adminRepositoryProvider)
          .broadcast(
            audience: _audience,
            title: _title.text.trim(),
            body: _body.text.trim(),
            email: _email,
          ),
    );
    if (!done || !mounted) return;
    _title.clear();
    _body.clear();
    formKey.currentState!.reset();
    showToast(context, 'Sent to ${plural(sent, 'user')}.');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Announcement')),
    body: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 40),
      child: PageWidth(
        max: 560,
        child: Form(
          key: formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AppDropdown<String>(
                label: 'Send to',
                value: _audience,
                options: _audiences,
                onChanged: (value) => setState(() => _audience = value!),
              ),
              AppField(
                controller: _title,
                label: 'Title',
                maxLength: 150,
                capital: TextCapitalization.sentences,
                error: errors['title'],
                validator: (value) => Validators.required(value, 'Title'),
              ),
              AppField(
                controller: _body,
                label: 'Message',
                lines: 5,
                maxLength: 2000,
                capital: TextCapitalization.sentences,
                error: errors['body'],
                validator: (value) => Validators.required(value, 'Message'),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Send as email too'),
                value: _email,
                onChanged: (value) => setState(() => _email = value),
              ),
              const SizedBox(height: 12),
              BusyButton(
                label: 'Send announcement',
                icon: Icons.campaign_outlined,
                onPressed: _send,
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class AuditLogScreen extends ConsumerStatefulWidget {
  const AuditLogScreen({super.key});

  @override
  ConsumerState<AuditLogScreen> createState() => _AuditLogScreenState();
}

class _AuditLogScreenState extends ConsumerState<AuditLogScreen> {
  static const _actions = {
    '': 'All actions',
    'supplier.approve': 'Supplier approved',
    'supplier.reject': 'Supplier rejected',
    'supplier.block': 'Supplier blocked',
    'user.block': 'User blocked',
    'user.unblock': 'User unblocked',
    'listing.approve': 'Listing approved',
    'listing.reject': 'Listing rejected',
    'request.assign': 'Request assigned',
    'request.status': 'Request status changed',
    'request.update': 'Request changed',
    'request.send_leads': 'Suppliers asked',
    'request.connect': 'Supplier connected',
    'subscription.activate': 'Plan started',
    'subscription.extend': 'Plan extended',
    'subscription.cancel': 'Plan cancelled',
    'review.hide': 'Review hidden',
    'ticket.status': 'Ticket status changed',
    'notification.broadcast': 'Announcement sent',
    'export.csv': 'Export downloaded',
  };

  String _action = '';
  DateTime? _from;
  DateTime? _to;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Activity')),
    body: PagedList<AuditEntry>(
      filters: (_action, _from, _to),
      header: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
        child: Column(
          children: [
            AppDropdown<String>(
              label: 'Action',
              value: _action,
              options: _actions,
              onChanged: (value) => setState(() => _action = value!),
            ),
            Row(
              children: [
                Expanded(
                  child: DateField(
                    label: 'From',
                    value: _from,
                    last: _to ?? DateTime.now(),
                    clearable: true,
                    onChanged: (value) => setState(() => _from = value),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DateField(
                    label: 'To',
                    value: _to,
                    first: _from,
                    last: DateTime.now(),
                    clearable: true,
                    onChanged: (value) => setState(() => _to = value),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
      load: (page) => ref.read(adminRepositoryProvider).auditLog({
        'action': _action,
        'date_from': _from == null ? null : apiDate(_from!),
        'date_to': _to == null ? null : apiDate(_to!),
      }, page),
      empty: const EmptyState(
        icon: Icons.history_rounded,
        title: 'No activity here',
      ),
      item: (context, entry) => AppCard(
        padding: EdgeInsets.zero,
        child: ExpansionTile(
          shape: const Border(),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
          title: Text(
            _actions[entry.action] ??
                humanize(entry.action.replaceAll('.', ' ')),
            style: context.text.titleSmall,
          ),
          subtitle: Text(
            '${entry.actor}\n${dayTime(entry.createdAt)}',
            style: context.text.bodySmall,
          ),
          children: [
            InfoRow('Item', '${entry.targetType} ${entry.targetId}'),
            InfoRow('Reason', entry.reason),
            InfoRow('Before', _lines(entry.before)),
            InfoRow('After', _lines(entry.after)),
            InfoRow('IP address', entry.ipAddress),
          ],
        ),
      ),
    ),
  );

  static String _lines(JsonMap values) => [
    for (final entry in values.entries)
      if ('${entry.value ?? ''}'.isNotEmpty)
        '${humanize(entry.key)}: ${entry.value}',
  ].join('\n');
}
