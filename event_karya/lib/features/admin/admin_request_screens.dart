import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_config.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import '../../core/utils/validators.dart';
import '../../data/models/common.dart';
import '../../data/models/event_timing.dart';
import '../../data/models/request.dart';
import '../../shared/components/app_shell.dart';
import '../../shared/components/place_filter_button.dart';
import '../../shared/components/timeline.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../customer/customer_providers.dart';
import '../customer/events/event_screen.dart' show ContactButtons;
import '../support/ticket_screens.dart' show pickAdmin;
import 'admin_account_screens.dart';
import 'admin_dashboard_screen.dart';

final _countsProvider = FutureProvider.autoDispose((ref) {
  ref.watch(topicProvider(Topic.adminRequests));
  return ref.watch(adminRepositoryProvider).requestCounts();
});

class AdminRequestsScreen extends ConsumerStatefulWidget {
  const AdminRequestsScreen({super.key});

  @override
  ConsumerState<AdminRequestsScreen> createState() =>
      _AdminRequestsScreenState();
}

class _AdminRequestsScreenState extends ConsumerState<AdminRequestsScreen> {
  static const _tabs = {
    '': 'All',
    'unassigned': 'Unassigned',
    'SUBMITTED': 'Submitted',
    'UNDER_REVIEW': 'Under review',
    'SUPPLIERS_CONTACTED': 'Suppliers contacted',
    'CONFIRMED': 'Confirmed',
    'COMPLETED': 'Completed',
    'CANCELLED': 'Cancelled',
  };

  String _tab = '';
  String _text = '';
  DateTimeRange? _dates;

  @override
  Widget build(BuildContext context) {
    final place = ref.watch(placeProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Requests'),
        actions: [
          const PlaceFilterButton(),
          IconButton(
            tooltip: 'Event dates',
            onPressed: () async {
              final now = DateTime.now();
              final dates = await showDateRangePicker(
                context: context,
                initialDateRange: _dates,
                firstDate: DateTime(now.year - 2),
                lastDate: DateTime(now.year + 3, 12, 31),
              );
              if (dates != null) setState(() => _dates = dates);
            },
            icon: const Icon(Icons.date_range_outlined),
          ),
          const BellButton(),
        ],
      ),
      drawer: const AdminDrawer(),
      body: PagedList<RequestCard>(
        filters: (_tab, _text, _dates, place.stateId, place.cityId),
        topic: Topic.adminRequests,
        header: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AdminListHeader<String>(
              hint: 'Customer name, email, or phone',
              onSearch: (value) => setState(() => _text = value),
              options: _tabs,
              counts: ref.watch(_countsProvider).value ?? const {},
              selected: _tab,
              onSelected: (value) => setState(() => _tab = value),
            ),
            if (_dates != null)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: InputChip(
                  label: Text('${day(_dates!.start)} to ${day(_dates!.end)}'),
                  onDeleted: () => setState(() => _dates = null),
                ),
              ),
          ],
        ),
        load: (page) => ref.read(adminRepositoryProvider).requests({
          'status': _tab == 'unassigned' ? null : _tab,
          'unassigned': _tab == 'unassigned' ? true : null,
          'search': _text,
          ...place.toJson(),
          'date_from': _dates == null ? null : apiDate(_dates!.start),
          'date_to': _dates == null ? null : apiDate(_dates!.end),
        }, page),
        empty: const EmptyState(
          icon: Icons.inbox_outlined,
          title: 'No request here',
        ),
        item: (context, request) => AppCard(
          onTap: () => unawaited(context.push('/admin/request/${request.id}')),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      request.eventType.name,
                      style: context.text.titleMedium,
                    ),
                  ),
                  StatusChip(request.status),
                ],
              ),
              const SizedBox(height: 6),
              Text('${day(request.eventDate)}, ${request.city.name}'),
              Text(
                [
                  request.customerEmail,
                  plural(request.itemCount, 'service'),
                  request.assignedToEmail ?? 'Unassigned',
                ].where((part) => part.isNotEmpty).join('  ·  '),
                style: context.text.bodySmall,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

final _requestProvider = FutureProvider.autoDispose.family((ref, int id) {
  ref.watch(topicProvider(Topic.adminRequests));
  return ref.watch(adminRepositoryProvider).request(id);
});

class AdminRequestScreen extends ConsumerWidget {
  const AdminRequestScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Request')),
    body: AsyncView(
      value: ref.watch(_requestProvider(id)),
      onRetry: () => ref.invalidate(_requestProvider(id)),
      builder: (request) => _RequestBody(request: request),
    ),
  );
}

class _RequestBody extends ConsumerWidget {
  const _RequestBody({required this.request});

  final RequestDetail request;

  /// The moves the backend allows from each status.
  static const _moves = {
    'SUBMITTED': ['UNDER_REVIEW', 'SUPPLIERS_CONTACTED', 'CANCELLED'],
    'UNDER_REVIEW': ['SUPPLIERS_CONTACTED', 'CANCELLED'],
    'SUPPLIERS_CONTACTED': ['CONFIRMED', 'CANCELLED'],
    'CONFIRMED': ['COMPLETED', 'CANCELLED'],
  };

  Future<void> _changeStatus(BuildContext context, WidgetRef ref) async {
    final status = await showChoiceSheet<String>(
      context,
      title: 'New status',
      options: {
        for (final status in _moves[request.status]!)
          status: statusLook(status).$1,
      },
    );
    if (status == null || !context.mounted) return;
    final cancel = status == 'CANCELLED';
    final done = await showTextSheet(
      context,
      title: cancel ? 'Cancel this request?' : statusLook(status).$1,
      message: cancel ? 'Suppliers who were asked are told.' : null,
      label: cancel ? 'Reason' : 'Note for the timeline (optional)',
      action: cancel ? 'Cancel request' : 'Change status',
      required: cancel,
      danger: cancel,
      onSubmit: (note) => ref
          .read(adminRepositoryProvider)
          .changeRequestStatus(request.id, status, note),
    );
    if (done) ref.changed(Topic.adminRequests);
  }

  Future<void> _assign(BuildContext context, WidgetRef ref) async {
    final admin = await pickAdmin(context, ref, request.assignedToId);
    if (admin == null || !context.mounted) return;
    await runAction(context, () async {
      await ref
          .read(adminRepositoryProvider)
          .assignRequest(request.id, admin == 0 ? null : admin);
      ref.changed(Topic.adminRequests);
    }, success: 'Saved.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (timing, notes) = EventTiming.fromNotes(request.notes);
    return RefreshPage(
      onRefresh: () => ref.refresh(_requestProvider(request.id).future),
      children: [
        HeaderPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${request.eventType.name} in ${request.city.name}',
                style: context.text.headlineSmall?.copyWith(
                  color: Colors.white,
                ),
              ),
              Text(dayLong(request.eventDate)),
              const SizedBox(height: 16),
              StatusProgress(status: request.status),
            ],
          ),
        ),
        const SizedBox(height: 14),
        if (request.status == 'CANCELLED')
          Notice(
            request.cancelReason.isEmpty ? 'No reason.' : request.cancelReason,
            title: 'Cancelled',
            tone: Tone.error,
          ),
        if (_moves.containsKey(request.status))
          Row(
            children: [
              Expanded(
                child: FilledButton(
                  onPressed: () => _changeStatus(context, ref),
                  child: const Text('Change status'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton(
                  onPressed: () => unawaited(
                    showAppSheet<bool>(
                      context,
                      title: 'Change details',
                      builder: (_) => _DetailsForm(request: request),
                    ),
                  ),
                  child: const Text('Edit details'),
                ),
              ),
            ],
          ),
        Section(
          title: 'Customer',
          actionLabel: 'Open user',
          onAction: request.customerId == null
              ? null
              : () => unawaited(
                  context.push('/admin/user/${request.customerId}'),
                ),
          children: [
            AppCard(
              child: Column(
                children: [
                  InfoRow('Name', request.customerName),
                  InfoRow('Phone', request.customerPhone),
                  InfoRow('Email', request.customerContactEmail),
                  const SizedBox(height: 8),
                  ContactButtons(
                    phone: request.customerPhone,
                    email: request.customerContactEmail,
                  ),
                ],
              ),
            ),
          ],
        ),
        Section(
          title: 'Details',
          children: [
            AppCard(
              child: Column(
                children: [
                  InfoRow(
                    'Handled by',
                    null,
                    child: InkWell(
                      onTap: () => _assign(context, ref),
                      child: Text(
                        request.assignedToEmail ?? 'Nobody, tap to assign',
                        style: context.text.bodyMedium?.copyWith(
                          color: context.scheme.primary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  InfoRow('Time', timing.describe()),
                  InfoRow(
                    'Guests',
                    request.guestCount == null
                        ? null
                        : count(request.guestCount!),
                  ),
                  InfoRow(
                    'Budget',
                    request.budget == null ? null : money(request.budget),
                  ),
                  InfoRow('Estimated total', money(request.estimatedTotal)),
                  InfoRow('City', request.city.label),
                  InfoRow('Venue', request.venueLine),
                  InfoRow('Pincode', request.venuePincode),
                  InfoRow('Notes', notes),
                ],
              ),
            ),
          ],
        ),
        Section(
          title: 'Services',
          children: [
            for (final item in request.items)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _ItemCard(request: request, item: item),
              ),
          ],
        ),
        Section(
          title: 'Team notes',
          actionLabel: 'Add note',
          onAction: () async {
            final done = await showTextSheet(
              context,
              title: 'Add a team note',
              message: 'Only admins can read it.',
              label: 'Note',
              action: 'Save note',
              maxLength: 2000,
              onSubmit: (text) => ref
                  .read(adminRepositoryProvider)
                  .addRequestNote(request.id, text),
            );
            if (done) ref.changed(Topic.adminRequests);
          },
          children: [
            if (request.adminNotes.isEmpty) const Text('No note yet.'),
            for (final note in request.adminNotes)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(note.text),
                      const SizedBox(height: 4),
                      Text(
                        '${note.author}, ${dayTime(note.createdAt)}',
                        style: context.text.bodySmall,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
        Section(
          title: 'History',
          children: [Timeline(entries: request.history)],
        ),
      ],
    );
  }
}

class _ItemCard extends ConsumerWidget {
  const _ItemCard({required this.request, required this.item});

  final RequestDetail request;
  final RequestItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ranked = item.rankedListings;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  item.quantity == 1
                      ? item.category.name
                      : '${item.category.name} × ${count(item.quantity)}',
                  style: context.text.titleMedium,
                ),
              ),
              StatusChip(item.selectionStatus),
            ],
          ),
          if (item.notes.isNotEmpty) Text(item.notes),
          if (ranked.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              "Customer's order: "
              '${ranked.map((listing) => listing.title).join(', ')}',
              style: context.text.bodySmall,
            ),
          ],
          for (final lead in item.leads) ...[
            const Divider(height: 24),
            _LeadRow(lead: lead),
          ],
          if (request.isOpen) ...[
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: () async {
                final sent = await showAppSheet<int>(
                  context,
                  title: 'Ask suppliers for ${item.category.name}',
                  builder: (_) => _SendLeads(itemId: item.id),
                );
                if (sent == null) return;
                ref.changed(Topic.adminRequests);
                if (context.mounted) {
                  showToast(context, 'Sent to ${plural(sent, 'supplier')}.');
                }
              },
              icon: const Icon(Icons.person_search_outlined, size: 20),
              label: const Text('Find suppliers'),
            ),
          ],
        ],
      ),
    );
  }
}

class _LeadRow extends ConsumerWidget {
  const _LeadRow({required this.lead});

  final RequestLead lead;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          Expanded(
            child: Text(lead.businessName, style: context.text.titleSmall),
          ),
          lead.isConnected
              ? const StatusChip.text('Connected', Tone.success)
              : StatusChip(lead.status),
        ],
      ),
      Text(lead.listing, style: context.text.bodySmall),
      if (lead.quotedPrice != null) Text('Quote ${money(lead.quotedPrice)}'),
      if (lead.supplierMessage.isNotEmpty) Text(lead.supplierMessage),
      if (lead.declineReason.isNotEmpty) Text(lead.declineReason),
      if (lead.waitsForCustomer)
        Text('Waiting for the customer', style: context.text.bodySmall)
      else if (lead.status == 'SENT' || lead.status == 'VIEWED')
        Text(
          'Answer due ${dayTime(lead.expiresAt)}',
          style: context.text.bodySmall,
        ),
      if (lead.isPositive && !lead.isConnected)
        TextButton(
          style: TextButton.styleFrom(padding: EdgeInsets.zero),
          onPressed: () async {
            final done = await showAppSheet<bool>(
              context,
              title: 'Connect ${lead.businessName}',
              builder: (_) => _ConnectForm(lead: lead),
            );
            if (done != true) return;
            ref.changed(Topic.adminRequests);
            if (context.mounted) showToast(context, 'Connected.');
          },
          child: const Text('Connect with the customer'),
        ),
    ],
  );
}

final _suggestionsProvider = FutureProvider.autoDispose.family(
  (ref, int itemId) =>
      ref.watch(adminRepositoryProvider).suggestSuppliers(itemId),
);

class _SendLeads extends ConsumerStatefulWidget {
  const _SendLeads({required this.itemId});

  final int itemId;

  @override
  ConsumerState<_SendLeads> createState() => _SendLeadsState();
}

class _SendLeadsState extends ConsumerState<_SendLeads> with FormErrors {
  final _message = TextEditingController();
  final _chosen = <int>{};

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AsyncView(
    value: ref.watch(_suggestionsProvider(widget.itemId)),
    onRetry: () => ref.invalidate(_suggestionsProvider(widget.itemId)),
    loading: const LinearProgressIndicator(),
    builder: (rows) => rows.isEmpty
        ? const Text('No live listing of this service serves the city.')
        : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final row in rows)
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  value: row.alreadySent || _chosen.contains(row.listingId),
                  onChanged:
                      row.alreadySent ||
                          (_chosen.length >= Limits.suppliersPerService &&
                              !_chosen.contains(row.listingId))
                      ? null
                      : (on) => setState(
                          () => on!
                              ? _chosen.add(row.listingId)
                              : _chosen.remove(row.listingId),
                        ),
                  title: Text('${row.businessName}: ${row.title}'),
                  subtitle: Text(
                    [
                      '${money(row.price)} ${priceUnit(row.priceUnit)}',
                      if (row.alreadySent) 'already asked',
                      if (row.withinBudget == false) 'over budget',
                    ].join(', '),
                  ),
                ),
              const SizedBox(height: 10),
              AppField(
                controller: _message,
                label: 'Message to suppliers (optional)',
                lines: 2,
                maxLength: 1000,
                capital: TextCapitalization.sentences,
              ),
              ...formErrorView,
              BusyButton(
                label: _chosen.isEmpty
                    ? 'Choose suppliers'
                    : 'Send to ${_chosen.length}',
                onPressed: _chosen.isEmpty
                    ? null
                    : () async {
                        final sent = await submitForm(
                          () => ref
                              .read(adminRepositoryProvider)
                              .sendLeads(
                                widget.itemId,
                                _chosen.toList(),
                                _message.text.trim(),
                              ),
                        );
                        if (sent && context.mounted) {
                          Navigator.pop(context, _chosen.length);
                        }
                      },
              ),
            ],
          ),
  );
}

class _ConnectForm extends ConsumerStatefulWidget {
  const _ConnectForm({required this.lead});

  final RequestLead lead;

  @override
  ConsumerState<_ConnectForm> createState() => _ConnectFormState();
}

class _ConnectFormState extends ConsumerState<_ConnectForm> with FormErrors {
  late final _price = TextEditingController(text: widget.lead.quotedPrice);
  final _fee = TextEditingController();

  @override
  void dispose() {
    _price.dispose();
    _fee.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Form(
    key: formKey,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'The customer and the supplier get each other\'s phone and email.',
        ),
        const SizedBox(height: 16),
        AppField(
          controller: _price,
          label: 'Agreed price (optional)',
          prefix: '₹ ',
          keyboard: TextInputType.number,
          formatters: AppField.money,
          error: errors['agreed_price'],
          validator: (value) => Validators.amount(
            value,
            optional: true,
            max: Limits.maxBudget,
            label: 'price',
          ),
        ),
        AppField(
          controller: _fee,
          label: 'Platform fee (optional)',
          prefix: '₹ ',
          keyboard: TextInputType.number,
          formatters: AppField.money,
          error: errors['platform_fee'],
          validator: (value) => Validators.amount(
            value,
            optional: true,
            max: Limits.maxBudget,
            label: 'fee',
          ),
        ),
        ...formErrorView,
        BusyButton(
          label: 'Connect',
          onPressed: () async {
            final done = await submitForm(
              () => ref
                  .read(adminRepositoryProvider)
                  .connect(
                    widget.lead.id,
                    agreedPrice: _price.text.trim(),
                    fee: _fee.text.trim(),
                  ),
            );
            if (done && context.mounted) Navigator.pop(context, true);
          },
        ),
      ],
    ),
  );
}

class _DetailsForm extends ConsumerStatefulWidget {
  const _DetailsForm({required this.request});

  final RequestDetail request;

  @override
  ConsumerState<_DetailsForm> createState() => _DetailsFormState();
}

class _DetailsFormState extends ConsumerState<_DetailsForm> with FormErrors {
  late DateTime? _date = widget.request.eventDate;
  late int _venueType = widget.request.venueType?.id ?? 0;
  late final _venue = TextEditingController(text: widget.request.venue);
  late final _address = TextEditingController(
    text: widget.request.venueAddress,
  );
  late final _landmark = TextEditingController(text: widget.request.landmark);
  late final _pincode = TextEditingController(
    text: widget.request.venuePincode,
  );
  late final _guests = TextEditingController(
    text: widget.request.guestCount?.toString(),
  );
  final _note = TextEditingController();

  @override
  void dispose() {
    for (final field in [
      _venue,
      _address,
      _landmark,
      _pincode,
      _guests,
      _note,
    ]) {
      field.dispose();
    }
    super.dispose();
  }

  /// Only what changed, so an old event date does not block a new address.
  JsonMap get _changes {
    final old = widget.request;
    return {
      if (_date != old.eventDate) 'event_date': apiDate(_date!),
      if (_venueType != (old.venueType?.id ?? 0))
        'venue_type_id': _venueType == 0 ? null : _venueType,
      if (_venue.text.trim() != old.venue) 'venue': _venue.text.trim(),
      if (_address.text.trim() != old.venueAddress)
        'venue_address': _address.text.trim(),
      if (_landmark.text.trim() != old.landmark)
        'landmark': _landmark.text.trim(),
      if (_pincode.text != old.venuePincode) 'venue_pincode': _pincode.text,
      if (int.tryParse(_guests.text) != old.guestCount)
        'guest_count': int.tryParse(_guests.text),
    };
  }

  @override
  Widget build(BuildContext context) {
    final types = ref.watch(venueTypesProvider).value ?? const <Named>[];
    return Form(
      key: formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          DateField(
            label: 'Event date',
            value: _date,
            error: errors['event_date'],
            validator: (value) =>
                value == null ||
                    value == widget.request.eventDate ||
                    value.isAfter(DateTime.now())
                ? null
                : 'Choose a date from tomorrow.',
            onChanged: (value) => setState(() => _date = value),
          ),
          AppField(
            controller: _guests,
            label: 'Guests',
            keyboard: TextInputType.number,
            formatters: AppField.digits(6),
            error: errors['guest_count'],
            validator: (value) => Validators.wholeNumber(
              value,
              min: 1,
              max: Limits.maxGuests,
              optional: widget.request.guestCount == null,
            ),
          ),
          AppDropdown<int>(
            label: 'Venue type',
            value: _venueType,
            options: {
              0: 'Not chosen',
              for (final type in types) type.id: type.name,
            },
            error: errors['venue_type_id'],
            onChanged: (value) => setState(() => _venueType = value!),
          ),
          AppField(
            controller: _venue,
            label: 'Venue name',
            maxLength: 255,
            error: errors['venue'],
          ),
          AppField(
            controller: _address,
            label: 'Venue address',
            maxLength: 500,
            error: errors['venue_address'],
          ),
          AppField(
            controller: _landmark,
            label: 'Landmark',
            maxLength: 150,
            error: errors['landmark'],
          ),
          AppField(
            controller: _pincode,
            label: 'Venue pincode',
            keyboard: TextInputType.number,
            formatters: AppField.digits(6),
            error: errors['venue_pincode'],
            validator: (value) => Validators.pincode(value, optional: true),
          ),
          AppField(
            controller: _note,
            label: 'Why? The customer sees this',
            maxLength: 500,
            error: errors['note'],
            validator: (value) => Validators.required(value, 'A note'),
          ),
          ...formErrorView,
          BusyButton(
            label: 'Save changes',
            onPressed: () async {
              final done = await submitForm(
                () => ref.read(adminRepositoryProvider).updateRequest(
                  widget.request.id,
                  {..._changes, 'note': _note.text.trim()},
                ),
              );
              if (!done || !context.mounted) return;
              ref.changed(Topic.adminRequests);
              Navigator.pop(context, true);
            },
          ),
        ],
      ),
    );
  }
}
