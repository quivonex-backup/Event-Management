import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/listing.dart';
import '../../data/models/package.dart';
import '../../features/customer/customer_providers.dart';
import '../../features/customer/planner/planner_actions.dart';
import '../../features/customer/planner/planner_state.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import 'category_art.dart';

/// Price with its unit, as one line of text.
class PriceText extends StatelessWidget {
  const PriceText({
    super.key,
    required this.price,
    required this.unit,
    this.large = false,
  });

  final String price;
  final String unit;
  final bool large;

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      text: money(price),
      style: large ? context.text.headlineSmall : context.text.titleMedium,
      children: [
        TextSpan(text: '  ${priceUnit(unit)}', style: context.text.bodySmall),
      ],
    ),
    maxLines: 1,
    overflow: TextOverflow.ellipsis,
  );
}

/// A public listing with its save and add-to-plan buttons.
class ListingTile extends ConsumerWidget {
  const ListingTile({super.key, required this.listing});

  /// Works for one column on a phone and several on a tablet.
  static const grid = SliverGridDelegateWithMaxCrossAxisExtent(
    maxCrossAxisExtent: 420,
    mainAxisExtent: 326,
    mainAxisSpacing: 14,
    crossAxisSpacing: 14,
  );

  final ListingCard listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final planned = ref.watch(
      plannerProvider.select((plan) => plan.has(listing.id)),
    );
    final services = packageServices(listing);
    return AppCard(
      padding: EdgeInsets.zero,
      onTap: () => unawaited(context.push('/listing/${listing.id}')),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Stack(
              fit: StackFit.expand,
              children: [
                AppImage(
                  url: listing.cover?.url,
                  cacheKey: listing.cover?.path,
                  fallback: SamplePhoto(category: listing.category.name),
                ),
                if (isPackageListing(listing))
                  Positioned(
                    left: 8,
                    top: 8,
                    child: PackageBadge(services: services.length),
                  ),
                Positioned(
                  right: 8,
                  top: 8,
                  child: SaveButton(listingId: listing.id),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        services.isEmpty
                            ? listing.category.name
                            : services.map((row) => row.category).join(' · '),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: context.text.labelMedium?.copyWith(
                          color: context.scheme.primary,
                        ),
                      ),
                    ),
                    RatingLabel(
                      average: listing.ratingAverage,
                      count: listing.ratingCount,
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                Text(
                  listing.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: context.text.titleMedium,
                ),
                Text(
                  [
                    listing.businessName,
                    listing.supplierCity,
                  ].where((part) => part.isNotEmpty).join(', '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: context.text.bodySmall,
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: PriceText(
                        price: listing.price,
                        unit: listing.priceUnit,
                      ),
                    ),
                    planned
                        ? TextButton.icon(
                            onPressed: () => context.go('/plan'),
                            icon: const Icon(Icons.check_rounded, size: 18),
                            label: const Text('In cart'),
                          )
                        : FilledButton.tonal(
                            style: FilledButton.styleFrom(
                              minimumSize: const Size(48, 42),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                              ),
                            ),
                            onPressed: () => addToPlan(context, ref, listing),
                            child: const Text('Add to cart'),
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

/// Marks a listing that bundles several services.
class PackageBadge extends StatelessWidget {
  const PackageBadge({super.key, required this.services});

  final int services;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(
      color: context.scheme.primary,
      borderRadius: BorderRadius.circular(99),
    ),
    child: Text(
      services > 1 ? 'Package · $services services' : 'Package',
      style: context.text.labelMedium?.copyWith(
        color: context.scheme.onPrimary,
      ),
    ),
  );
}

class SaveButton extends ConsumerWidget {
  const SaveButton({super.key, required this.listingId});

  final int listingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final saved = ref.watch(
      shortlistProvider.select((ids) => ids.contains(listingId)),
    );
    return IconButton(
      tooltip: saved ? 'Remove from shortlist' : 'Save to shortlist',
      style: IconButton.styleFrom(
        backgroundColor: context.scheme.surface.withValues(alpha: .92),
        foregroundColor: saved
            ? context.scheme.primary
            : context.scheme.onSurface,
      ),
      onPressed: () {
        final now = ref.read(shortlistProvider.notifier).toggle(listingId);
        showToast(
          context,
          now ? 'Saved to your shortlist.' : 'Removed from your shortlist.',
        );
      },
      icon: Icon(
        saved ? Icons.favorite_rounded : Icons.favorite_outline_rounded,
        size: 21,
      ),
    );
  }
}
