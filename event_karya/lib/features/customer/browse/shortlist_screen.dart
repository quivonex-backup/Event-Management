import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/listing.dart';
import '../../../data/models/listing_text.dart';
import '../../../shared/components/category_art.dart';
import '../../../shared/components/listing_card.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../customer_providers.dart';
import '../planner/planner_actions.dart';

class ShortlistScreen extends ConsumerWidget {
  const ShortlistScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ids = ref.watch(shortlistProvider);
    final key = ids.join(',');
    return Scaffold(
      appBar: AppBar(
        title: const Text('Shortlist'),
        actions: [
          if (ref.watch(compareProvider).length > 1)
            TextButton(
              onPressed: () => context.push('/compare'),
              child: const Text('Compare'),
            ),
        ],
      ),
      body: ids.isEmpty
          ? EmptyState(
              icon: Icons.favorite_outline_rounded,
              title: 'Nothing saved yet',
              message: 'Tap the heart on a service to keep it here.',
              actionLabel: 'Browse services',
              onAction: () => context.go('/services'),
            )
          : AsyncView(
              value: ref.watch(savedListingsProvider(key)),
              onRetry: () => ref.invalidate(savedListingsProvider(key)),
              builder: (rows) => RefreshPage(
                onRefresh: () => ref.refresh(savedListingsProvider(key).future),
                children: [
                  for (final (id, listing) in rows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: listing == null
                          ? AppCard(
                              child: Row(
                                children: [
                                  const Expanded(
                                    child: Text(
                                      'A saved service is no longer available.',
                                    ),
                                  ),
                                  TextButton(
                                    onPressed: () => ref
                                        .read(shortlistProvider.notifier)
                                        .toggle(id),
                                    child: const Text('Remove'),
                                  ),
                                ],
                              ),
                            )
                          : _SavedRow(listing: listing),
                    ),
                ],
              ),
            ),
    );
  }
}

class _SavedRow extends ConsumerWidget {
  const _SavedRow({required this.listing});

  final ListingDetail listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final compared = ref.watch(compareProvider).contains(listing.id);
    return AppCard(
      padding: const EdgeInsets.all(12),
      onTap: () => context.push('/listing/${listing.id}'),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox.square(
              dimension: 88,
              child: AppImage(
                url: listing.images.firstOrNull?.url,
                cacheKey: listing.images.firstOrNull?.path,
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
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        listing.title,
                        style: context.text.titleMedium,
                      ),
                    ),
                    SaveButton(listingId: listing.id),
                  ],
                ),
                Text(listing.businessName, style: context.text.bodySmall),
                PriceText(price: listing.price, unit: listing.priceUnit),
                Wrap(
                  spacing: 4,
                  children: [
                    TextButton(
                      style: TextButton.styleFrom(padding: EdgeInsets.zero),
                      onPressed: () => addToPlan(context, ref, listing),
                      child: const Text('Add to cart'),
                    ),
                    TextButton(
                      onPressed: () {
                        if (!ref
                            .read(compareProvider.notifier)
                            .toggle(listing.id)) {
                          showToast(
                            context,
                            'You can compare ${CompareController.most} '
                            'services at a time.',
                            error: true,
                          );
                        }
                      },
                      child: Text(compared ? 'Comparing' : 'Compare'),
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
}

/// Up to three services next to each other.
class CompareScreen extends ConsumerWidget {
  const CompareScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final key = ref.watch(compareProvider).join(',');
    return Scaffold(
      appBar: AppBar(title: const Text('Compare')),
      body: key.isEmpty
          ? EmptyState(
              icon: Icons.compare_arrows_rounded,
              title: 'Nothing to compare',
              message: 'Open a service and tap the compare arrows.',
              actionLabel: 'Browse services',
              onAction: () => context.go('/services'),
            )
          : AsyncView(
              value: ref.watch(savedListingsProvider(key)),
              onRetry: () => ref.invalidate(savedListingsProvider(key)),
              builder: (rows) => _CompareTable(
                listings: [for (final (_, listing) in rows) ?listing],
              ),
            ),
    );
  }
}

class _CompareTable extends ConsumerWidget {
  const _CompareTable({required this.listings});

  final List<ListingDetail> listings;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final texts = {
      for (final row in listings) row.id: ListingText.decode(row.description),
    };
    final rows = <String, String Function(ListingDetail)>{
      'Price': (l) => '${money(l.price)}\n${priceUnit(l.priceUnit)}',
      'Rating': (l) => l.ratingAverage == null
          ? 'No reviews'
          : '★ ${l.ratingAverage!.toStringAsFixed(1)} (${l.ratingCount})',
      'Service': (l) => l.category.name,
      'Supplier': (l) => '${l.businessName}\n${l.supplierCity}',
      'Serves': (l) => l.servesAllCities
          ? 'All cities'
          : l.cities.map((city) => city.name).join(', '),
      'Good for': (l) => l.eventTypes.map((event) => event.name).join(', '),
      if (texts.values.any((text) => text.venue.capacity.isNotEmpty))
        'Guests': (l) => texts[l.id]!.venue.capacity,
      'Photos': (l) => '${l.images.length}',
    };
    return LayoutBuilder(
      builder: (context, box) {
        const labelWidth = 84.0;
        final column = ((box.maxWidth - 32 - labelWidth) / listings.length)
            .clamp(140.0, 320.0);
        Widget cell(Widget child) => SizedBox(
          width: column,
          child: Padding(padding: const EdgeInsets.all(8), child: child),
        );
        return SingleChildScrollView(
          padding: const EdgeInsets.symmetric(vertical: 16),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(width: labelWidth),
                    for (final listing in listings)
                      cell(
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(12),
                              child: AspectRatio(
                                aspectRatio: 4 / 3,
                                child: AppImage(
                                  url: listing.images.firstOrNull?.url,
                                  cacheKey: listing.images.firstOrNull?.path,
                                  fallback: SamplePhoto(
                                    category: listing.category.name,
                                    label: false,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(listing.title, style: context.text.titleSmall),
                          ],
                        ),
                      ),
                  ],
                ),
                for (final row in rows.entries)
                  DecoratedBox(
                    decoration: BoxDecoration(
                      border: Border(
                        top: BorderSide(color: context.colors.line),
                      ),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SizedBox(
                          width: labelWidth,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            child: Text(row.key, style: context.text.bodySmall),
                          ),
                        ),
                        for (final listing in listings)
                          cell(Text(row.value(listing))),
                      ],
                    ),
                  ),
                Row(
                  children: [
                    const SizedBox(width: labelWidth),
                    for (final listing in listings)
                      cell(
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            FilledButton(
                              style: FilledButton.styleFrom(
                                padding: EdgeInsets.zero,
                                minimumSize: const Size(48, 44),
                              ),
                              onPressed: () => addToPlan(context, ref, listing),
                              child: const Text('Add to cart'),
                            ),
                            TextButton(
                              onPressed: () => ref
                                  .read(compareProvider.notifier)
                                  .toggle(listing.id),
                              child: const Text('Remove'),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
