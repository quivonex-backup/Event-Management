import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/lead.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../../customer/events/event_screen.dart';
import '../supplier_providers.dart';

class LeadsScreen extends ConsumerStatefulWidget {
  const LeadsScreen({super.key});

  @override
  ConsumerState<LeadsScreen> createState() => _LeadsScreenState();
}

class _LeadsScreenState extends ConsumerState<LeadsScreen> {
  String? _status;

  static const _tabs = {
    null: 'All',
    'SENT': 'New',
    'VIEWED': 'Viewed',
    'QUOTED': 'Quoted',
    'ACCEPTED': 'Accepted',
    'DECLINED': 'Declined',
    'EXPIRED': 'Expired',
    'CANCELLED': 'Cancelled',
  };

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Leads'), actions: const [BellButton()]),
    body: PagedList<LeadCard>(
      filters: _status,
      topic: Topic.leads,
      header: FilterChips<String?>(
        options: _tabs,
        selected: _status,
        onSelected: (value) => setState(() => _status = value),
      ),
      load: (page) => ref
          .read(supplierRepositoryProvider)
          .leads(status: _status, page: page),
      empty: EmptyState(
        icon: Icons.mark_email_unread_outlined,
        title: _status == null ? 'No lead yet' : 'Nothing here',
        message: _status == null
            ? 'Customers who choose your listing appear here.'
            : null,
      ),
      item: (context, lead) => AppCard(
        onTap: () => unawaited(context.push('/supplier/lead/${lead.id}')),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${lead.eventType} in ${lead.city}',
                    style: context.text.titleMedium,
                  ),
                ),
                StatusChip(lead.isExpired ? 'EXPIRED' : lead.status),
              ],
            ),
            const SizedBox(height: 6),
            Text(dayLong(lead.eventDate)),
            Text(
              '${lead.category}  ·  ${lead.listingTitle}',
              style: context.text.bodySmall,
            ),
            if (lead.canAnswer) ...[
              const SizedBox(height: 8),
              _Deadline(lead.expiresAt),
            ],
          ],
        ),
      ),
    ),
  );
}

class _Deadline extends StatelessWidget {
  const _Deadline(this.until);

  final DateTime? until;

  @override
  Widget build(BuildContext context) {
    final urgent =
        until != null && until!.difference(DateTime.now()).inHours < 6;
    return Row(
      children: [
        Icon(
          Icons.schedule_rounded,
          size: 17,
          color: urgent ? context.scheme.error : context.colors.warning,
        ),
        const SizedBox(width: 6),
        Text(
          'Answer in time: ${timeLeft(until)}',
          style: context.text.labelMedium?.copyWith(
            color: urgent ? context.scheme.error : context.colors.warning,
          ),
        ),
      ],
    );
  }
}

class LeadScreen extends ConsumerWidget {
  const LeadScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final value = ref.watch(leadProvider(id));
    final lead = value.value;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          lead?.category.isNotEmpty == true ? lead!.category : 'Lead Details',
        ),
      ),
      body: AsyncView(
        value: value,
        onRetry: () => ref.invalidate(leadProvider(id)),
        builder: (lead) => _LeadBody(lead: lead),
      ),
      bottomNavigationBar: lead != null && lead.canAnswer
          ? _AnswerBar(lead: lead)
          : null,
    );
  }
}

class _AnswerBar extends ConsumerWidget {
  const _AnswerBar({required this.lead});

  final LeadDetail lead;

  Future<void> _decline(BuildContext context, WidgetRef ref) async {
    final done = await showTextSheet(
      context,
      title: 'Decline this lead?',
      message: 'The next supplier is asked. You cannot take it back.',
      label: 'Reason (optional)',
      action: 'Decline',
      required: false,
      danger: true,
      onSubmit: (reason) =>
          ref.read(supplierRepositoryProvider).declineLead(lead.id, reason),
    );
    if (done) ref.changed(Topic.leads);
  }

  Future<void> _answer(BuildContext context, WidgetRef ref) async {
    final done = await showAppSheet<bool>(
      context,
      title: 'Answer this lead',
      builder: (_) => _AnswerForm(lead: lead),
    );
    if (done != true) return;
    ref.changed(Topic.leads);
    if (context.mounted) {
      showToast(context, 'Sent. The customer decides next.');
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => BottomBar(
    children: [
      Expanded(
        child: OutlinedButton(
          onPressed: () => _decline(context, ref),
          child: const Text('Decline'),
        ),
      ),
      const SizedBox(width: 12),
      Expanded(
        child: FilledButton(
          onPressed: () => _answer(context, ref),
          child: const Text('Accept or quote'),
        ),
      ),
    ],
  );
}

/// Accept at the listed price, or send another price.
class _AnswerForm extends ConsumerStatefulWidget {
  const _AnswerForm({required this.lead});

  final LeadDetail lead;

  @override
  ConsumerState<_AnswerForm> createState() => _AnswerFormState();
}

class _AnswerFormState extends ConsumerState<_AnswerForm> with FormErrors {
  final _price = TextEditingController();
  final _message = TextEditingController();
  bool _quote = false;

  @override
  void dispose() {
    _price.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final repository = ref.read(supplierRepositoryProvider);
    final message = _message.text.trim();
    final sent = await submitForm(
      () => _quote
          ? repository.quoteLead(widget.lead.id, _price.text.trim(), message)
          : repository.acceptLead(widget.lead.id, message),
    );
    if (sent && mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) => Form(
    key: formKey,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SegmentedButton<bool>(
          segments: const [
            ButtonSegment(value: false, label: Text('My listed price')),
            ButtonSegment(value: true, label: Text('Another price')),
          ],
          selected: {_quote},
          onSelectionChanged: (value) => setState(() => _quote = value.first),
        ),
        const SizedBox(height: 18),
        if (_quote)
          AppField(
            controller: _price,
            label: 'Your total price',
            prefix: '₹ ',
            keyboard: TextInputType.number,
            formatters: AppField.money,
            error: errors['quoted_price'],
            validator: (value) =>
                Validators.amount(value, label: 'price', max: Limits.maxBudget),
          ),
        AppField(
          controller: _message,
          label: 'Message (optional)',
          hint: 'What is included, and what you need to know',
          lines: 3,
          maxLength: 1000,
          capital: TextCapitalization.sentences,
          error: errors['message'],
        ),
        ...formErrorView,
        BusyButton(
          label: _quote ? 'Send quote' : 'Accept lead',
          onPressed: _send,
        ),
      ],
    ),
  );
}

class _LeadBody extends ConsumerWidget {
  const _LeadBody({required this.lead});

  final LeadDetail lead;

  (String, String, Tone)? get _state {
    final waiting = lead.decision == 'PENDING';
    return switch (lead.status) {
      _ when lead.isExpired || lead.status == 'EXPIRED' => (
        'Time is up',
        'This lead was not answered in time.',
        Tone.neutral,
      ),
      'ACCEPTED' || 'QUOTED' when lead.connection != null => (
        'You got this job',
        'The customer has your phone and email too.',
        Tone.success,
      ),
      'ACCEPTED' || 'QUOTED' when lead.decision == 'REJECTED' => (
        'The customer said no',
        lead.rejectionReason,
        Tone.neutral,
      ),
      'ACCEPTED' || 'QUOTED' when lead.decision == 'EXPIRED' => (
        'No decision',
        'The customer did not decide in time.',
        Tone.neutral,
      ),
      'ACCEPTED' || 'QUOTED' => (
        'Waiting for the customer',
        waiting && lead.decisionDeadline != null
            ? 'They can decide until ${dayTime(lead.decisionDeadline)}.'
            : 'You are told as soon as they decide.',
        Tone.info,
      ),
      'DECLINED' => ('You declined', lead.declineReason, Tone.neutral),
      'CANCELLED' => (
        'Cancelled',
        'The customer or our team closed this lead.',
        Tone.neutral,
      ),
      _ => null,
    };
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = _state;
    final connection = lead.connection;
    return RefreshPage(
      onRefresh: () => ref.refresh(leadProvider(lead.id).future),
      children: [
        HeaderPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${lead.eventType} in ${lead.city}',
                style: context.text.headlineMedium?.copyWith(
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 4),
              Text(dayLong(lead.eventDate)),
              Text(
                lead.quantity == 1
                    ? lead.category
                    : '${lead.category} × ${count(lead.quantity)}',
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        if (lead.canAnswer) _Deadline(lead.expiresAt),
        if (state != null)
          state.$2.isEmpty
              ? Notice(state.$1, tone: state.$3)
              : Notice(state.$2, title: state.$1, tone: state.$3),
        if (connection != null)
          Section(
            title: 'Customer',
            children: [
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InfoRow('Name', connection.customerName),
                    InfoRow('Phone', connection.customerPhone),
                    InfoRow('Email', connection.customerEmail),
                    InfoRow(
                      'Agreed price',
                      connection.agreedPrice == null
                          ? null
                          : money(connection.agreedPrice),
                    ),
                    InfoRow('Address', connection.venueAddress),
                    InfoRow('Landmark', connection.landmark),
                    InfoRow(
                      'Job done',
                      connection.jobDoneAt == null
                          ? null
                          : dayTime(connection.jobDoneAt),
                    ),
                    const SizedBox(height: 10),
                    ContactButtons(
                      phone: connection.customerPhone,
                      email: connection.customerEmail,
                    ),
                  ],
                ),
              ),
              if (lead.canMarkDone) ...[
                const SizedBox(height: 12),
                BusyButton(
                  label: 'Mark job as done',
                  icon: Icons.task_alt_rounded,
                  onPressed: () async {
                    final sure = await confirmDialog(
                      context,
                      title: 'Is the job done?',
                      message: 'The customer can rate you after this.',
                      action: 'Yes, done',
                    );
                    if (!sure || !context.mounted) return;
                    await runAction(context, () async {
                      await ref
                          .read(supplierRepositoryProvider)
                          .markDone(lead.id);
                      ref.changed(Topic.leads);
                    }, success: 'Marked as done.');
                  },
                ),
              ],
            ],
          ),
        Section(
          title: 'What the customer needs',
          children: [
            AppCard(
              child: Column(
                children: [
                  InfoRow('Service', lead.category),
                  InfoRow('Your listing', lead.listingTitle),
                  InfoRow('Quantity', count(lead.quantity)),
                  InfoRow(
                    'Guests',
                    lead.guestCount == null ? null : count(lead.guestCount!),
                  ),
                  InfoRow(
                    'City',
                    [
                      lead.city,
                      lead.state,
                    ].where((part) => part.isNotEmpty).join(', '),
                  ),
                  InfoRow(
                    'Venue',
                    [
                      lead.venueType,
                      lead.venue,
                      lead.venuePincode,
                    ].where((part) => part.isNotEmpty).join(', '),
                  ),
                  InfoRow('Notes', lead.itemNotes),
                  InfoRow('From our team', lead.adminMessage),
                ],
              ),
            ),
          ],
        ),
        if (lead.quotedPrice != null || lead.supplierMessage.isNotEmpty)
          Section(
            title: 'Your answer',
            children: [
              AppCard(
                child: Column(
                  children: [
                    InfoRow(
                      'Price',
                      lead.quotedPrice == null
                          ? 'As listed'
                          : money(lead.quotedPrice),
                    ),
                    InfoRow('Message', lead.supplierMessage),
                  ],
                ),
              ),
            ],
          ),
      ],
    );
  }
}
