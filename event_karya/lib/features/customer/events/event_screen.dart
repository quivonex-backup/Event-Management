import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/event_timing.dart';
import '../../../data/models/listing.dart';
import '../../../data/models/request.dart';
import '../../../data/requests/event_requests.dart';
import '../../../data/models/common.dart';
import '../../../shared/components/device_actions.dart';
import '../../../shared/components/timeline.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../customer_providers.dart';
import '../planner/planner_state.dart';

class EventScreen extends ConsumerWidget {
  const EventScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final value = ref.watch(requestProvider(id));
    final request = value.value;
    return Scaffold(
      appBar: AppBar(
        title: Text(request?.eventType.name ?? 'Event'),
        actions: [if (request != null) _EventMenu(request: request)],
      ),
      body: AsyncView(
        value: value,
        onRetry: () => ref.invalidate(requestProvider(id)),
        builder: (request) => _EventBody(request: request),
      ),
    );
  }
}

class _EventMenu extends ConsumerWidget {
  const _EventMenu({required this.request});

  final RequestDetail request;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repository = ref.read(customerRepositoryProvider);
    return PopupMenuButton<String>(
      tooltip: 'More',
      itemBuilder: (_) => [
        const PopupMenuItem(value: 'help', child: Text('Get help')),
        if (request.isDraft)
          const PopupMenuItem(value: 'delete', child: Text('Delete draft')),
        if (request.isOpen)
          const PopupMenuItem(value: 'cancel', child: Text('Cancel event')),
      ],
      onSelected: (value) async {
        switch (value) {
          case 'help':
            unawaited(context.push('/tickets/new?request=${request.id}'));
          case 'delete':
            final sure = await confirmDialog(
              context,
              title: 'Delete this draft?',
              message: 'It cannot be brought back.',
              action: 'Delete',
              danger: true,
            );
            if (!sure || !context.mounted) return;
            final router = GoRouter.of(context);
            final done = await runAction(
              context,
              () => repository.delete(request.id),
              success: 'Draft deleted.',
            );
            if (!done) return;
            if (ref.read(plannerProvider).requestId == request.id) {
              ref.read(plannerProvider.notifier).clear();
            }
            router.pop();
            ref.read(topicProvider(Topic.requests).notifier).changed();
          case 'cancel':
            final done = await showTextSheet(
              context,
              title: 'Cancel this event?',
              message: 'Suppliers who were asked are told. This is final.',
              label: 'Reason',
              action: 'Cancel event',
              danger: true,
              maxLength: 1000,
              onSubmit: (reason) => repository.cancel(request.id, reason),
            );
            if (done) ref.changed(Topic.requests);
        }
      },
    );
  }
}

class _EventBody extends ConsumerWidget {
  const _EventBody({required this.request});

  final RequestDetail request;

  Future<void> _edit(BuildContext context, WidgetRef ref) async {
    final plan = ref.read(plannerProvider);
    if (!plan.isEmpty && plan.requestId != request.id) {
      final sure = await confirmDialog(
        context,
        title: 'Replace the open plan?',
        message: 'Your cart has another event that was not sent.',
        action: 'Open this draft',
      );
      if (!sure || !context.mounted) return;
    }
    ref.read(plannerProvider.notifier).open(request);
    context.go('/plan');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (timing, notes) = EventTiming.fromNotes(request.notes);
    final waiting = request.items
        .where((item) => item.waitingLead != null)
        .length;
    return RefreshPage(
      onRefresh: () => ref.refresh(requestProvider(request.id).future),
      children: [
        HeaderPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                request.eventType.name,
                style: context.text.headlineMedium?.copyWith(
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 4),
              Text(dayLong(request.eventDate)),
              Text(request.city.label),
              const SizedBox(height: 18),
              StatusProgress(status: request.status),
            ],
          ),
        ),
        if (request.status == 'CANCELLED')
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Notice(
              request.cancelReason.isEmpty
                  ? 'This event was cancelled.'
                  : request.cancelReason,
              title: 'Cancelled',
              tone: Tone.error,
            ),
          ),
        if (request.isDraft)
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Notice(
              'Suppliers cannot see it yet. Open it to finish and send.',
              title: 'This is a draft',
              tone: Tone.warning,
              actionLabel: 'Open in planner',
              onAction: () => _edit(context, ref),
            ),
          ),
        if (waiting > 0)
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Notice(
              'Read the answer below and accept it or ask the next supplier.',
              title: waiting == 1
                  ? 'A supplier answered'
                  : '$waiting suppliers answered',
              tone: Tone.success,
            ),
          ),
        if (request.canConfirm)
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: BusyButton(
              label: 'Confirm this event',
              icon: Icons.check_rounded,
              onPressed: () => runAction(context, () async {
                await ref.read(customerRepositoryProvider).confirm(request.id);
                ref.changed(Topic.requests);
              }, success: 'Event confirmed.'),
            ),
          ),
        if (request.status == 'COMPLETED')
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Notice(
              'Tell others how your suppliers did.',
              title: 'Your event is done',
              tone: Tone.success,
              actionLabel: 'Write a review',
              onAction: () => context.push('/reviews'),
            ),
          ),
        if (request.connections.isNotEmpty)
          Section(
            title: 'Your suppliers',
            children: [
              for (final connection in request.connections)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: ConnectionCard(connection: connection),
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
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Estimated total',
                    style: context.text.titleMedium,
                  ),
                ),
                Text(
                  money(request.estimatedTotal),
                  style: context.text.titleLarge,
                ),
              ],
            ),
          ],
        ),
        Section(
          title: 'Details',
          children: [
            AppCard(
              child: Column(
                children: [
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
                  InfoRow('Venue', request.venueLine),
                  InfoRow('Pincode', request.venuePincode),
                  InfoRow('Notes', notes),
                ],
              ),
            ),
          ],
        ),
        Section(
          title: 'History',
          children: [
            AsyncView(
              value: ref.watch(requestTimelineProvider(request.id)),
              onRetry: () =>
                  ref.invalidate(requestTimelineProvider(request.id)),
              loading: const LinearProgressIndicator(),
              builder: (entries) => Timeline(entries: entries),
            ),
          ],
        ),
      ],
    );
  }
}

class _ItemCard extends ConsumerWidget {
  const _ItemCard({required this.request, required this.item});

  final RequestDetail request;
  final RequestItem item;

  Future<void> _decide(
    BuildContext context,
    WidgetRef ref,
    RequestLead lead, {
    required bool accept,
  }) async {
    final repository = ref.read(customerRepositoryProvider);
    if (accept) {
      final sure = await confirmDialog(
        context,
        title: 'Accept ${lead.businessName}?',
        message:
            'You both get each other\'s phone and email. No other supplier '
            'is asked for ${item.category.name}.',
        action: 'Accept',
      );
      if (!sure || !context.mounted) return;
      await runAction(context, () async {
        await repository.decide(lead.id, accept: true);
        ref.changed(Topic.requests, Topic.notifications);
      }, success: 'Accepted. Their contact is on this page now.');
    } else {
      final done = await showTextSheet(
        context,
        title: 'Ask the next supplier?',
        message: '${lead.businessName} will be told no.',
        label: 'Reason (optional)',
        action: 'Reject this answer',
        required: false,
        danger: true,
        onSubmit: (reason) =>
            repository.decide(lead.id, accept: false, reason: reason),
      );
      if (done) ref.changed(Topic.requests);
    }
  }

  Future<void> _addSupplier(BuildContext context, WidgetRef ref) async {
    final listing = await showAppSheet<ListingCard>(
      context,
      title: 'Choose another ${item.category.name}',
      builder: (_) => _SupplierSearch(
        categoryId: item.category.id,
        city: request.city,
        exclude: {for (final row in item.rankedListings) row.id},
      ),
    );
    if (listing == null || !context.mounted) return;
    await runAction(context, () async {
      await ref.read(customerRepositoryProvider).addSuppliers(item.id, [
        listing.id,
      ]);
      ref.changed(Topic.requests);
    }, success: '${listing.businessName} is asked now.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lead = item.waitingLead;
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
              if (!request.isDraft && request.status != 'CANCELLED')
                StatusChip(item.selectionStatus),
            ],
          ),
          if (item.notes.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(item.notes, style: context.text.bodySmall),
          ],
          const SizedBox(height: 8),
          if (ranked.isEmpty) const Text('Our team finds a supplier for you.'),
          for (final (index, listing) in ranked.indexed)
            _ChoiceRow(item: item, listing: listing, index: index),
          if (lead != null) ...[
            const Divider(height: 24),
            Text(
              lead.quotedPrice == null
                  ? '${lead.businessName} is available'
                  : '${lead.businessName} offers ${money(lead.quotedPrice)}',
              style: context.text.titleMedium,
            ),
            if (lead.supplierMessage.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(lead.supplierMessage),
            ],
            if (lead.decisionDeadline != null) ...[
              const SizedBox(height: 4),
              Text(
                'Decide in time: ${timeLeft(lead.decisionDeadline)}',
                style: context.text.bodySmall?.copyWith(
                  color: context.colors.warning,
                ),
              ),
            ],
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: BusyButton(
                    label: 'Not for me',
                    outlined: true,
                    onPressed: () => _decide(context, ref, lead, accept: false),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: BusyButton(
                    label: 'Accept',
                    onPressed: () => _decide(context, ref, lead, accept: true),
                  ),
                ),
              ],
            ),
          ],
          if (item.selectionStatus == 'EXHAUSTED' && request.isOpen) ...[
            const SizedBox(height: 8),
            BusyButton(
              label: 'Choose another supplier',
              outlined: true,
              onPressed: () => _addSupplier(context, ref),
            ),
          ],
        ],
      ),
    );
  }
}

class _ChoiceRow extends StatelessWidget {
  const _ChoiceRow({
    required this.item,
    required this.listing,
    required this.index,
  });

  final RequestItem item;
  final ListingRef listing;
  final int index;

  @override
  Widget build(BuildContext context) {
    final preference = item.preferences
        .where((row) => row.listing.id == listing.id)
        .firstOrNull;
    final lead = preference == null
        ? null
        : item.leads
              .where((row) => row.businessName == preference.businessName)
              .firstOrNull;
    final state = switch (lead?.status) {
      null => index == 0 ? null : 'Asked later',
      'SENT' || 'VIEWED' => 'Asked, answer due ${dayTime(lead!.expiresAt)}',
      'ACCEPTED' || 'QUOTED' => switch (lead!.decision) {
        'ACCEPTED' => 'You accepted',
        'REJECTED' => 'You said no',
        'EXPIRED' => 'No decision in time',
        _ => 'Answered',
      },
      'DECLINED' =>
        lead!.declineReason.isEmpty
            ? 'Not available'
            : 'Not available: ${lead.declineReason}',
      'EXPIRED' => 'Did not answer in time',
      _ => 'Cancelled',
    };
    return InkWell(
      onTap: () => context.push('/listing/${listing.id}'),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 24,
              child: Text('${index + 1}.', style: context.text.titleSmall),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(listing.title, style: context.text.titleSmall),
                  Text(
                    [
                      ?preference?.businessName,
                      '${money(listing.price)} ${priceUnit(listing.priceUnit)}',
                    ].join('  ·  '),
                    style: context.text.bodySmall,
                  ),
                  if (state != null) Text(state, style: context.text.bodySmall),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Listings of one service that serve the event's city.
class _SupplierSearch extends ConsumerWidget {
  const _SupplierSearch({
    required this.categoryId,
    required this.city,
    required this.exclude,
  });

  final int categoryId;
  final City city;
  final Set<int> exclude;

  @override
  Widget build(BuildContext context, WidgetRef ref) => SizedBox(
    height: MediaQuery.sizeOf(context).height * .6,
    child: PagedList<ListingCard>(
      load: (page) async {
        final result = await ref
            .read(catalogRepositoryProvider)
            .searchListings(
              ListingSearch(
                categoryId: categoryId,
                place: LocationFilter(cityId: city.id),
              ),
              page: page,
            );
        return Paged(
          items: [
            for (final row in result.items)
              if (!exclude.contains(row.id)) row,
          ],
          count: result.count,
          page: result.page,
          totalPages: result.totalPages,
        );
      },
      empty: EmptyState(
        icon: Icons.search_off_rounded,
        title: 'No other supplier in ${city.name}',
        message: 'Write to our team, they can look for one.',
      ),
      item: (context, listing) => AppCard(
        onTap: () => Navigator.pop(context, listing),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(listing.title, style: context.text.titleSmall),
            Text(
              '${listing.businessName}  ·  ${money(listing.price)} '
              '${priceUnit(listing.priceUnit)}',
              style: context.text.bodySmall,
            ),
          ],
        ),
      ),
    ),
  );
}

class ConnectionCard extends StatelessWidget {
  const ConnectionCard({super.key, required this.connection});

  final ConnectedSupplier connection;

  @override
  Widget build(BuildContext context) => AppCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Avatar(
              name: connection.businessName,
              url: connection.photoUrl,
              cacheKey: connection.photoUrl == null
                  ? null
                  : 'supplier${connection.supplierId}',
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    connection.businessName,
                    style: context.text.titleMedium,
                  ),
                  Text(
                    [
                      connection.category,
                      connection.ownerName,
                      connection.city,
                    ].where((part) => part.isNotEmpty).join('  ·  '),
                    style: context.text.bodySmall,
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        InfoRow(
          'Agreed price',
          connection.agreedPrice == null ? null : money(connection.agreedPrice),
        ),
        InfoRow('Phone', connection.phone),
        InfoRow('Email', connection.email),
        const SizedBox(height: 8),
        ContactButtons(phone: connection.phone, email: connection.email),
      ],
    ),
  );
}

class ContactButtons extends StatelessWidget {
  const ContactButtons({super.key, required this.phone, required this.email});

  final String phone;
  final String email;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      if (phone.isNotEmpty)
        Expanded(
          child: FilledButton.icon(
            onPressed: () => callPhone(context, phone),
            icon: const Icon(Icons.phone_rounded, size: 19),
            label: const Text('Call'),
          ),
        ),
      if (phone.isNotEmpty && email.isNotEmpty) const SizedBox(width: 12),
      if (email.isNotEmpty)
        Expanded(
          child: OutlinedButton.icon(
            onPressed: () => sendEmail(context, email),
            icon: const Icon(Icons.mail_outline_rounded, size: 19),
            label: const Text('Email'),
          ),
        ),
    ],
  );
}
