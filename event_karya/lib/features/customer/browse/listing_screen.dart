import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/exceptions/api_exception.dart';
import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/engagement.dart';
import '../../../data/models/listing_text.dart';
import '../../../data/models/package.dart';
import '../../../data/repositories/package_repository.dart';
import '../../../data/requests/package_requests.dart';
import '../../../shared/components/category_art.dart';
import '../../../shared/components/listing_card.dart';
import '../../../shared/components/media_viewer.dart';
import '../../../shared/components/review_widgets.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import 'package_services_card.dart';
import '../customer_providers.dart';
import '../planner/package_picks.dart';
import '../planner/planner_actions.dart';
import '../planner/planner_state.dart';

final _listingReviewsProvider = FutureProvider.autoDispose.family(
  (ref, int id) =>
      ref.watch(catalogRepositoryProvider).reviews(id, pageSize: 3),
);

/// The listing with its package details, narrowed to the chosen place.
final _packageDetailProvider = FutureProvider.autoDispose
    .family<PackageDetail, int>(
      (ref, id) => ref
          .watch(packageRepositoryProvider)
          .listing(id, ref.watch(placeProvider)),
    );

/// Other packages, shown below a package as on the website.
final _otherPackagesProvider = FutureProvider.autoDispose
    .family<List<PackageListing>, (int, int)>((ref, key) async {
      final (id, category) = key;
      final repository = ref.watch(packageRepositoryProvider);
      for (final search in [
        PackageSearch(isPackage: true, categoryId: category),
        const PackageSearch(isPackage: true),
      ]) {
        final result = await repository.search(search, pageSize: 12);
        final others = result.items.where((row) => row.id != id).take(8);
        if (others.isNotEmpty) return others.toList();
      }
      return const [];
    });

class ListingScreen extends ConsumerStatefulWidget {
  const ListingScreen({super.key, required this.id});

  final int id;

  @override
  ConsumerState<ListingScreen> createState() => _ListingScreenState();
}

class _ListingScreenState extends ConsumerState<ListingScreen> {
  /// Package services the customer does not want, before it is in the cart.
  Set<int> _skipped = const {};

  void _toggle(int index, int total) => setState(() {
    final next = {..._skipped};
    if (!next.remove(index)) next.add(index);
    if (next.length < total) _skipped = next;
  });

  @override
  Widget build(BuildContext context) {
    final id = widget.id;
    final value = ref.watch(_packageDetailProvider(id));
    final error = value.error;
    if (!value.hasValue && error is ApiException && error.isNotFound) {
      return Scaffold(
        appBar: AppBar(),
        body: EmptyState(
          icon: Icons.storefront_outlined,
          title: 'This service is not available',
          message: 'The supplier may have paused it.',
          actionLabel: 'See other services',
          onAction: () => context.go('/services'),
        ),
      );
    }
    return Scaffold(
      appBar: AppBar(
        title: Text(value.value?.category.name ?? ''),
        actions: [
          if (value.hasValue) ...[
            _CompareButton(id: id),
            SaveButton(listingId: id),
            const SizedBox(width: 8),
          ],
        ],
      ),
      body: AsyncView(
        value: value,
        onRetry: () => ref.invalidate(_packageDetailProvider(id)),
        builder: (listing) => _ListingBody(
          listing: listing,
          skipped: _skipped,
          onToggle: (index) => _toggle(index, listing.services.length),
        ),
      ),
      bottomNavigationBar: value.hasValue
          ? _PlanBar(listing: value.requireValue, skipped: _skipped)
          : null,
    );
  }
}

class _CompareButton extends ConsumerWidget {
  const _CompareButton({required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final chosen = ref.watch(compareProvider.select((ids) => ids.contains(id)));
    return IconButton(
      tooltip: chosen ? 'Remove from comparison' : 'Add to comparison',
      color: chosen ? context.scheme.primary : null,
      onPressed: () {
        final changed = ref.read(compareProvider.notifier).toggle(id);
        if (!changed) {
          showToast(
            context,
            'You can compare ${CompareController.most} services at a time.',
            error: true,
          );
          return;
        }
        final total = ref.read(compareProvider).length;
        if (chosen || total < 2) {
          showToast(
            context,
            chosen
                ? 'Removed from the comparison.'
                : 'Added. Choose one more service to compare.',
          );
        } else {
          unawaited(context.push('/compare'));
        }
      },
      icon: const Icon(Icons.compare_arrows_rounded),
    );
  }
}

class _PlanBar extends ConsumerWidget {
  const _PlanBar({required this.listing, required this.skipped});

  final PackageDetail listing;
  final Set<int> skipped;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final planned = ref.watch(
      plannerProvider.select((plan) => plan.has(listing.id)),
    );
    // The price of the ticked services, once they have prices.
    final guests = ref.watch(plannerProvider.select((plan) => plan.guests));
    final chosen = PackagePick(
      title: listing.title,
      services: packageServices(listing),
      skipped: planned
          ? ref.watch(packagePicksProvider)[listing.id]?.skipped ?? const {}
          : skipped,
    ).totalFor(guests);
    return BottomBar(
      max: 1080,
      children: [
        Expanded(
          child: PriceText(
            price: chosen > 0 ? '$chosen' : listing.price,
            unit: chosen > 0 ? 'PER_PACKAGE' : listing.priceUnit,
            large: true,
          ),
        ),
        const SizedBox(width: 12),
        planned
            ? OutlinedButton.icon(
                onPressed: () => context.go('/plan'),
                icon: const Icon(Icons.check_rounded, size: 19),
                label: const Text('In your cart'),
              )
            : FilledButton(
                onPressed: () =>
                    addToPlan(context, ref, listing, skipped: skipped),
                child: const Text('Add to cart'),
              ),
      ],
    );
  }
}

class _ListingBody extends ConsumerWidget {
  const _ListingBody({
    required this.listing,
    required this.skipped,
    required this.onToggle,
  });

  final PackageDetail listing;
  final Set<int> skipped;
  final ValueChanged<int> onToggle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final place = ref.watch(placeProvider);
    final reviews = ref.watch(_listingReviewsProvider(listing.id)).value;
    final supplier = listing.supplier;
    final services = packageServices(listing);
    final pick = ref.watch(packagePicksProvider)[listing.id];
    final planned = ref.watch(
      plannerProvider.select((plan) => plan.has(listing.id)),
    );
    final related = services.isEmpty
        ? listing.related
        : ref
                  .watch(
                    _otherPackagesProvider((listing.id, listing.category.id)),
                  )
                  .value ??
              const <PackageListing>[];
    return RefreshPage(
      maxWidth: 860,
      onRefresh: () => ref.refresh(_packageDetailProvider(listing.id).future),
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
        if (services.isNotEmpty) ...[
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              PackageBadge(services: services.length),
              for (final service in services)
                StatusChip.text(service.category, Tone.primary),
            ],
          ),
        ],
        const SizedBox(height: 18),
        Text(listing.title, style: context.text.headlineMedium),
        const SizedBox(height: 8),
        Wrap(
          spacing: 14,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            RatingLabel(
              average: listing.ratingAverage,
              count: listing.ratingCount,
            ),
            Text(
              [
                listing.businessName,
                listing.supplierCity,
              ].where((part) => part.isNotEmpty).join(', '),
              style: context.text.bodyMedium?.copyWith(
                color: context.colors.muted,
              ),
            ),
          ],
        ),
        if (place.cityId != null && !listing.serves(place.cityId!)) ...[
          const SizedBox(height: 14),
          Notice(
            'This supplier does not serve ${place.city}.',
            tone: Tone.warning,
          ),
        ],
        if (services.isNotEmpty)
          PackageServicesCard(
            services: services,
            skipped: planned ? pick?.skipped ?? const {} : skipped,
            onToggle: planned
                ? (index) => ref
                      .read(packagePicksProvider.notifier)
                      .toggle(listing.id, index)
                : onToggle,
          ),
        ListingDescription(
          text: listing.description,
          category: listing.category.name,
        ),
        if (listing.eventTypes.isNotEmpty)
          Section(
            title: 'Good for',
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final event in listing.eventTypes)
                    Chip(label: Text(event.name)),
                ],
              ),
            ],
          ),
        Section(
          title: 'Serves',
          children: [
            Text(
              listing.servesAllCities
                  ? 'All cities in India'
                  : listing.cities.map((city) => city.name).join(', '),
            ),
          ],
        ),
        if (supplier != null)
          Section(
            title: 'About the supplier',
            children: [
              AppCard(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Avatar(
                      name: supplier.businessName,
                      url: supplier.photoUrl,
                      cacheKey: supplier.photoPath,
                      radius: 26,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            supplier.businessName,
                            style: context.text.titleMedium,
                          ),
                          Text(
                            [
                              supplier.city,
                              supplier.state,
                            ].where((part) => part.isNotEmpty).join(', '),
                            style: context.text.bodySmall,
                          ),
                          if (supplier.about.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text(supplier.about),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'You get the phone and email once you accept their answer to '
                'your plan.',
                style: context.text.bodySmall,
              ),
            ],
          ),
        if (reviews != null)
          Section(
            title: 'Reviews',
            actionLabel: 'See all',
            onAction: reviews.$1.count > 0
                ? () =>
                      unawaited(context.push('/listing/${listing.id}/reviews'))
                : null,
            children: [
              if (reviews.$1.count == 0)
                const Text('No reviews yet.')
              else ...[
                ReviewSummaryCard(summary: reviews.$1),
                for (final review in reviews.$2.items)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: ReviewCard(review: review),
                  ),
              ],
            ],
          ),
        if (related.isNotEmpty)
          Section(
            title: services.isEmpty ? 'Similar services' : 'Other packages',
            children: [
              SizedBox(
                height: 326,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: related.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 14),
                  itemBuilder: (_, index) => SizedBox(
                    width: 280,
                    child: ListingTile(listing: related[index]),
                  ),
                ),
              ),
            ],
          ),
      ],
    );
  }
}

/// The description with its menus, venue details and prices as real tables.
class ListingDescription extends StatelessWidget {
  const ListingDescription({
    super.key,
    required this.text,
    required this.category,
  });

  final String text;
  final String category;

  @override
  Widget build(BuildContext context) {
    final content = ListingText.decode(text);
    final venue = content.venue;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!venue.isEmpty)
          Section(
            title: 'Venue',
            children: [
              InfoRow('Type', venue.type),
              InfoRow('Setting', venue.setting),
              InfoRow(
                'Guests',
                venue.capacity.isEmpty
                    ? null
                    : 'Up to ${count(int.tryParse(venue.capacity) ?? 0)}',
              ),
              InfoRow('Address', venue.address),
              for (final rate in venue.rates.entries)
                InfoRow(rate.key, money(rate.value)),
            ],
          ),
        if (content.menus.isNotEmpty)
          Section(
            title: 'Menus',
            children: [
              for (final menu in content.menus)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                menu.name,
                                style: context.text.titleMedium,
                              ),
                            ),
                            Text(
                              '${money(menu.price)} per plate',
                              style: context.text.labelLarge,
                            ),
                          ],
                        ),
                        if (menu.items.isNotEmpty) ...[
                          const SizedBox(height: 6),
                          Text(menu.items),
                        ],
                      ],
                    ),
                  ),
                ),
            ],
          ),
        if (content.locations.isNotEmpty)
          Section(
            title: 'Prices by venue',
            children: [
              for (final rate in content.locations)
                InfoRow(
                  rate.name,
                  [
                    if (rate.inside.isNotEmpty) 'Inside ${money(rate.inside)}',
                    if (rate.outside.isNotEmpty)
                      'Outside ${money(rate.outside)}',
                  ].join('\n'),
                ),
            ],
          ),
        if (content.description.isNotEmpty)
          Section(title: 'Details', children: [Text(content.description)]),
        if (content.extraEvents.isNotEmpty || content.extraCities.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Column(
              children: [
                InfoRow('Also for', content.extraEvents.join(', ')),
                InfoRow('Also in', content.extraCities.join(', ')),
              ],
            ),
          ),
      ],
    );
  }
}

class ListingReviewsScreen extends ConsumerWidget {
  const ListingReviewsScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final summary = ref.watch(_listingReviewsProvider(id)).value?.$1;
    return Scaffold(
      appBar: AppBar(title: const Text('Reviews')),
      body: PagedList<Review>(
        header: summary == null
            ? null
            : Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
                child: ReviewSummaryCard(summary: summary),
              ),
        load: (page) async =>
            (await ref.read(catalogRepositoryProvider).reviews(id, page: page))
                .$2,
        empty: const EmptyState(
          icon: Icons.star_outline_rounded,
          title: 'No reviews yet',
        ),
        item: (_, review) => ReviewCard(review: review),
      ),
    );
  }
}
