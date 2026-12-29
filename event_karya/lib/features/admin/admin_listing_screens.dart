import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/listing.dart';
import '../../shared/components/app_shell.dart';
import '../../shared/components/category_art.dart';
import '../../shared/components/media_viewer.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../customer/browse/listing_screen.dart' show ListingDescription;
import '../supplier/listings/my_listings_screen.dart' show ListingRow;
import 'admin_account_screens.dart';
import 'admin_dashboard_screen.dart';

class AdminListingsScreen extends ConsumerStatefulWidget {
  const AdminListingsScreen({super.key});

  @override
  ConsumerState<AdminListingsScreen> createState() =>
      _AdminListingsScreenState();
}

class _AdminListingsScreenState extends ConsumerState<AdminListingsScreen> {
  String? _status = 'PENDING_APPROVAL';
  String _text = '';

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('Listings'),
      actions: const [BellButton()],
    ),
    drawer: const AdminDrawer(),
    body: PagedList<ListingCard>(
      filters: (_status, _text),
      topic: Topic.adminListings,
      header: AdminListHeader<String?>(
        hint: 'Title or business',
        onSearch: (value) => setState(() => _text = value),
        options: const {
          'PENDING_APPROVAL': 'To review',
          'APPROVED': 'Approved',
          'PAUSED': 'Paused',
          'REJECTED': 'Rejected',
          'DRAFT': 'Drafts',
          null: 'All',
        },
        selected: _status,
        onSelected: (value) => setState(() => _status = value),
      ),
      load: (page) => ref.read(adminRepositoryProvider).listings({
        'status': _status,
        'search': _text,
      }, page),
      empty: const EmptyState(
        icon: Icons.storefront_outlined,
        title: 'No listing here',
      ),
      item: (_, listing) => ListingRow(
        listing: listing,
        path: '/admin/listing/${listing.id}',
        caption: '${listing.category.name}, ${listing.businessName}',
      ),
    ),
  );
}

final _listingProvider = FutureProvider.autoDispose.family((ref, int id) {
  ref.watch(topicProvider(Topic.adminListings));
  return ref.watch(adminRepositoryProvider).listing(id);
});

class AdminListingScreen extends ConsumerWidget {
  const AdminListingScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Listing')),
    body: AsyncView(
      value: ref.watch(_listingProvider(id)),
      onRetry: () => ref.invalidate(_listingProvider(id)),
      builder: (listing) => _Body(listing: listing),
    ),
  );
}

class _Body extends ConsumerWidget {
  const _Body({required this.listing});

  final ListingDetail listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repository = ref.read(adminRepositoryProvider);
    final waiting = listing.status == 'PENDING_APPROVAL';
    final canReject =
        waiting || listing.status == 'APPROVED' || listing.status == 'PAUSED';
    return RefreshPage(
      onRefresh: () => ref.refresh(_listingProvider(listing.id).future),
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: AspectRatio(
            aspectRatio: 1.15,
            child: MediaGallery(
              media: listing.media,
              fallback: SamplePhoto(category: listing.category.name),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Text(listing.title, style: context.text.headlineMedium),
        const SizedBox(height: 8),
        Wrap(
          spacing: 12,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            StatusChip(listing.status),
            Text(
              '${listing.category.name}  ·  ${money(listing.price)} '
              '${priceUnit(listing.priceUnit)}',
            ),
          ],
        ),
        if (listing.statusReason.isNotEmpty) ...[
          const SizedBox(height: 14),
          Notice(listing.statusReason, title: 'Reason given'),
        ],
        const SizedBox(height: 16),
        if (canReject)
          Row(
            children: [
              Expanded(
                child: BusyButton(
                  label: waiting ? 'Reject' : 'Take offline',
                  outlined: true,
                  danger: true,
                  onPressed: () async {
                    final done = await showTextSheet(
                      context,
                      title: waiting
                          ? 'Reject this listing?'
                          : 'Take it offline?',
                      message: 'The supplier can read the reason.',
                      label: 'Reason',
                      action: waiting ? 'Reject' : 'Take offline',
                      danger: true,
                      onSubmit: (reason) => repository.listingAction(
                        listing.id,
                        'reject',
                        reason,
                      ),
                    );
                    if (done) ref.changed(Topic.adminListings);
                  },
                ),
              ),
              if (waiting) ...[
                const SizedBox(width: 12),
                Expanded(
                  child: BusyButton(
                    label: 'Approve',
                    onPressed: () => runAction(context, () async {
                      await repository.listingAction(listing.id, 'approve', '');
                      ref.changed(Topic.adminListings);
                    }, success: 'Listing approved.'),
                  ),
                ),
              ],
            ],
          ),
        ListingDescription(
          text: listing.description,
          category: listing.category.name,
        ),
        Section(
          title: 'Supplier and places',
          children: [
            AppCard(
              child: Column(
                children: [
                  InfoRow('Business', listing.businessName),
                  InfoRow('Email', listing.supplierEmail),
                  InfoRow(
                    'Status',
                    listing.supplierStatus.isEmpty
                        ? null
                        : statusLook(listing.supplierStatus).$1,
                  ),
                  InfoRow(
                    'Cities',
                    listing.servesAllCities
                        ? 'All cities in India'
                        : listing.cities.map((city) => city.label).join('\n'),
                  ),
                  InfoRow(
                    'Events',
                    listing.eventTypes.map((event) => event.name).join(', '),
                  ),
                  InfoRow(
                    'Sent for review',
                    listing.submittedAt == null
                        ? null
                        : dayTime(listing.submittedAt),
                  ),
                  InfoRow(
                    'Reviewed',
                    listing.reviewedAt == null
                        ? null
                        : '${dayTime(listing.reviewedAt)} '
                              '${listing.reviewedByEmail}',
                  ),
                ],
              ),
            ),
            if (listing.supplierId != null) ...[
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: () => unawaited(
                  context.push('/admin/supplier/${listing.supplierId}'),
                ),
                child: const Text('Open supplier'),
              ),
            ],
          ],
        ),
      ],
    );
  }
}
