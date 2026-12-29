import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/listing.dart';
import '../../../data/models/package.dart';
import '../../../data/repositories/package_repository.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/components/category_art.dart';
import '../../../shared/components/media_viewer.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../../customer/browse/listing_screen.dart' show ListingDescription;
import '../application/business_rows.dart';
import '../supplier_providers.dart';

/// Photo, title, status and price of a listing. The supplier's and the
/// admin's lists both use it.
class ListingRow extends StatelessWidget {
  const ListingRow({
    super.key,
    required this.listing,
    required this.path,
    this.caption,
  });

  final ListingCard listing;
  final String path;
  final String? caption;

  @override
  Widget build(BuildContext context) => AppCard(
    padding: const EdgeInsets.all(12),
    onTap: () => unawaited(context.push(path)),
    child: Row(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: SizedBox.square(
            dimension: 76,
            child: AppImage(
              url: listing.cover?.url,
              cacheKey: listing.cover?.path,
              fallback: SamplePhoto(
                category: listing.category.name,
                label: false,
              ),
            ),
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                listing.title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: context.text.titleMedium,
              ),
              const SizedBox(height: 2),
              Text(
                caption ??
                    switch (packageServices(listing)) {
                      [] when isPackageListing(listing) => 'Package',
                      [] => listing.category.name,
                      final rows =>
                        'Package, ${plural(rows.length, 'service')}',
                    },
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: context.text.bodySmall,
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 10,
                runSpacing: 4,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  StatusChip(listing.status),
                  Text(
                    '${money(listing.price)} ${priceUnit(listing.priceUnit)}',
                    style: context.text.labelMedium,
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

class MyListingsScreen extends ConsumerStatefulWidget {
  const MyListingsScreen({super.key});

  @override
  ConsumerState<MyListingsScreen> createState() => _MyListingsScreenState();
}

class _MyListingsScreenState extends ConsumerState<MyListingsScreen> {
  String? _status;

  static const _tabs = {
    null: 'All',
    'APPROVED': 'Live',
    'PENDING_APPROVAL': 'In review',
    'DRAFT': 'Drafts',
    'REJECTED': 'Rejected',
    'PAUSED': 'Paused',
  };

  @override
  Widget build(BuildContext context) {
    final hasPlan =
        ref.watch(supplierDashboardProvider).value?.hasActivePlan ?? true;
    return Scaffold(
      appBar: AppBar(
        title: const Text('My listings'),
        actions: const [BellButton()],
      ),
      body: PagedList<PackageListing>(
        filters: _status,
        topic: Topic.listings,
        header: Column(
          children: [
            if (!hasPlan)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
                child: Notice(
                  'You need an active plan to send listings for review.',
                  tone: Tone.warning,
                  actionLabel: 'See plans',
                  onAction: () => context.go('/supplier/plan'),
                ),
              ),
            FilterChips<String?>(
              options: _tabs,
              selected: _status,
              onSelected: (value) => setState(() => _status = value),
            ),
          ],
        ),
        load: (page) => ref
            .read(packageRepositoryProvider)
            .myListings(status: _status, page: page),
        empty: EmptyState(
          icon: Icons.storefront_outlined,
          title: _status == null ? 'No listing yet' : 'Nothing here',
          message: _status == null
              ? 'Add a service with photos and a price so customers find you.'
              : null,
        ),
        item: (_, listing) => ListingRow(
          listing: listing,
          path: '/supplier/listing/${listing.id}',
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => unawaited(context.push('/supplier/listing/new')),
        icon: const Icon(Icons.add_rounded),
        label: const Text('Add listing'),
      ),
    );
  }
}

/// One listing with everything its owner can do in its current status.
class MyListingScreen extends ConsumerWidget {
  const MyListingScreen({super.key, required this.id});

  final int id;

  Future<void> _delete(BuildContext context, WidgetRef ref) async {
    final sure = await confirmDialog(
      context,
      title: 'Delete this listing?',
      message: 'Its photos and videos are deleted too.',
      action: 'Delete',
      danger: true,
    );
    if (!sure || !context.mounted) return;
    final router = GoRouter.of(context);
    final done = await runAction(
      context,
      () => ref.read(supplierRepositoryProvider).deleteListing(id),
      success: 'Listing deleted.',
    );
    if (!done) return;
    router.pop();
    ref.changed(Topic.listings);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final value = ref.watch(myListingProvider(id));
    final locked = value.value?.status == 'PENDING_APPROVAL';
    return Scaffold(
      appBar: AppBar(
        title: Text(value.value?.title ?? 'Listing Details'),
        actions: [
          if (value.hasValue && !locked)
            IconButton(
              tooltip: 'Delete listing',
              onPressed: () => _delete(context, ref),
              icon: const Icon(Icons.delete_outline_rounded),
            ),
        ],
      ),
      body: AsyncView(
        value: value,
        onRetry: () => ref.invalidate(myListingProvider(id)),
        builder: (listing) => _ListingBody(listing: listing),
      ),
    );
  }
}

class _ListingBody extends ConsumerWidget {
  const _ListingBody({required this.listing});

  final ListingDetail listing;

  Future<void> _edit(BuildContext context, String path) async {
    if (listing.status == 'APPROVED' || listing.status == 'PAUSED') {
      final sure = await confirmDialog(
        context,
        title: 'Change a live listing?',
        message:
            'Customers stop seeing it when you save a change. Send it for '
            'review again afterwards.',
        action: 'Continue',
      );
      if (!sure || !context.mounted) return;
    }
    unawaited(context.push(path));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repository = ref.read(supplierRepositoryProvider);
    final locked = listing.status == 'PENDING_APPROVAL';
    final base = '/supplier/listing/${listing.id}';
    final (text, tone) = switch (listing.status) {
      'APPROVED' => ('Customers can see and choose it.', Tone.success),
      'PENDING_APPROVAL' => (
        'Our team is checking it. You can change it after they decide.',
        Tone.warning,
      ),
      'REJECTED' => (
        listing.statusReason.isEmpty
            ? 'Correct it and send it again.'
            : listing.statusReason,
        Tone.error,
      ),
      'PAUSED' => ('Hidden from customers until you resume it.', Tone.neutral),
      _ => (
        listing.images.isEmpty
            ? 'Add at least one photo, then send it for review.'
            : 'Send it for review when it is ready.',
        Tone.info,
      ),
    };
    return RefreshPage(
      onRefresh: () => ref.refresh(myListingProvider(listing.id).future),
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
        const SizedBox(height: 4),
        Text(
          '${listing.category.name}  ·  ${money(listing.price)} '
          '${priceUnit(listing.priceUnit)}',
        ),
        const SizedBox(height: 14),
        Notice(text, title: statusLook(listing.status).$1, tone: tone),
        const SizedBox(height: 14),
        if (listing.status == 'DRAFT' || listing.status == 'REJECTED') ...[
          BusyButton(
            label: 'Send for review',
            icon: Icons.send_rounded,
            onPressed: listing.images.isEmpty
                ? null
                : () => runAction(context, () async {
                    await repository.submitListing(listing.id);
                    ref.changed(Topic.listings);
                  }, success: 'Sent. Our team checks it now.'),
          ),
          const SizedBox(height: 10),
        ],
        if (listing.status == 'APPROVED' || listing.status == 'PAUSED') ...[
          BusyButton(
            label: listing.status == 'APPROVED' ? 'Pause' : 'Resume',
            icon: listing.status == 'APPROVED'
                ? Icons.pause_rounded
                : Icons.play_arrow_rounded,
            outlined: listing.status == 'APPROVED',
            onPressed: () => runAction(
              context,
              () async {
                await (listing.status == 'APPROVED'
                    ? repository.pauseListing(listing.id)
                    : repository.resumeListing(listing.id));
                ref.changed(Topic.listings);
              },
              success: listing.status == 'APPROVED'
                  ? 'Listing paused.'
                  : 'Listing is live again.',
            ),
          ),
          const SizedBox(height: 10),
        ],
        if (!locked)
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => _edit(context, '$base/edit'),
                  icon: const Icon(Icons.edit_outlined, size: 19),
                  label: const Text('Edit details'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => _edit(context, '$base/media'),
                  icon: const Icon(Icons.photo_library_outlined, size: 19),
                  label: Text('Photos (${listing.media.length})'),
                ),
              ),
            ],
          ),
        if (packageServices(listing) case final rows when rows.isNotEmpty)
          Section(
            title: 'In this package',
            children: [BusinessList(services: rows)],
          ),
        ListingDescription(
          text: listing.description,
          category: listing.category.name,
        ),
        Section(
          title: 'Where and for what',
          children: [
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
            InfoRow('Last change', dayTime(listing.updatedAt)),
          ],
        ),
      ],
    );
  }
}
