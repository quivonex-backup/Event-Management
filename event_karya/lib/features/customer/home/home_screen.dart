import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/common.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/components/category_art.dart';
import '../../../shared/components/place_filter_button.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../authentication/auth_controller.dart';
import '../customer_providers.dart';
import '../events/decision_card.dart';
import '../planner/planner_entry.dart';
import '../planner/planner_state.dart';
import 'home_sections.dart';
import 'welcome_card.dart';

final _nextEventProvider = FutureProvider.autoDispose((ref) async {
  ref.watch(topicProvider(Topic.requests));
  if (!ref.watch(authProvider.select((auth) => auth.isSignedIn))) return null;
  final page = await ref.watch(customerRepositoryProvider).requests();
  final today = DateUtils.dateOnly(DateTime.now());
  final open =
      page.items
          .where(
            (r) =>
                r.isOpen &&
                r.eventDate != null &&
                !r.eventDate!.isBefore(today),
          )
          .toList()
        ..sort((a, b) => a.eventDate!.compareTo(b.eventDate!));
  return open.firstOrNull;
});

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  static const _edge = EdgeInsets.symmetric(horizontal: 16);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(browseCategoriesProvider);
    final events = ref.watch(eventTypesProvider).value ?? const <Named>[];
    final next = ref.watch(_nextEventProvider).value;
    final plan = ref.watch(plannerProvider);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        body: RefreshIndicator(
          onRefresh: () => Future.wait([
            ref.refresh(browseCategoriesProvider.future),
            ref.refresh(homePackagesProvider.future),
            ref.refresh(pendingDecisionProvider.future),
          ]),
          child: ListView(
            padding: const EdgeInsets.only(bottom: 32),
            children: [
              const _Hero(),
              const Padding(
                padding: EdgeInsets.fromLTRB(16, 20, 16, 0),
                child: PageWidth(
                  max: 1080,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [WelcomeCard(), DecisionCard(), QuickPlanCard()],
                  ),
                ),
              ),
              if (next != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
                  child: PageWidth(
                    max: 1080,
                    child: AppCard(
                      onTap: () => unawaited(context.push('/event/${next.id}')),
                      child: Row(
                        children: [
                          _DateBlock(date: next.eventDate!),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${next.eventType.name} in ${next.city.name}',
                                  style: context.text.titleMedium,
                                ),
                                const SizedBox(height: 6),
                                StatusChip(next.status),
                              ],
                            ),
                          ),
                          const Icon(Icons.chevron_right_rounded),
                        ],
                      ),
                    ),
                  ),
                )
              else if (!plan.isEmpty)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
                  child: PageWidth(
                    max: 1080,
                    child: AppCard(
                      onTap: () => context.go('/plan'),
                      child: Row(
                        children: [
                          Icon(
                            Icons.shopping_cart_outlined,
                            color: context.scheme.primary,
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Continue your event plan',
                                  style: context.text.titleMedium,
                                ),
                                Text(
                                  '${plural(plan.items.length, 'service')} in your cart',
                                  style: context.text.bodySmall,
                                ),
                              ],
                            ),
                          ),
                          const Icon(Icons.chevron_right_rounded),
                        ],
                      ),
                    ),
                  ),
                ),
              const PackagesSection(loading: _RowSkeleton(width: 290)),
              Padding(
                padding: _edge,
                child: PageWidth(
                  max: 1080,
                  child: Section(
                    title: 'Services',
                    actionLabel: 'See all',
                    onAction: () => openServices(context),
                    children: const [],
                  ),
                ),
              ),
              SizedBox(
                height: 158,
                child: AsyncView(
                  value: categories,
                  onRetry: () => ref.invalidate(browseCategoriesProvider),
                  loading: const _RowSkeleton(width: 104),
                  builder: (rows) => _CategoryRow(rows: rows),
                ),
              ),
              const VenueSection(),
              const PillarsSection(),
              if (events.isNotEmpty) ...[
                Padding(
                  padding: _edge,
                  child: PageWidth(
                    max: 1080,
                    child: Section(
                      title: 'What are you celebrating?',
                      top: 32,
                      children: const [],
                    ),
                  ),
                ),
                SizedBox(
                  height: 128,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    padding: _edge,
                    itemCount: events.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 12),
                    itemBuilder: (context, index) =>
                        _EventCard(event: events[index]),
                  ),
                ),
              ],
              const FeaturedSection(loading: _RowSkeleton(width: 290)),
              const InvitationsSection(),
              const PopularSection(),
              const PackageIdeasSection(),
              const WorkflowSection(),
              const Padding(
                padding: EdgeInsets.fromLTRB(16, 28, 16, 0),
                child: PageWidth(
                  max: 1080,
                  child: _FeatureCard(
                    image: 'assets/images/cat_mandap.jpg',
                    title: 'Wedding ideas',
                    text: 'Settings and tips to start from.',
                    path: '/ideas',
                  ),
                ),
              ),
              const FaqSection(),
              const SupplierBanner(),
            ],
          ),
        ),
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero();

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    return Stack(
      children: [
        Positioned.fill(
          child: Image.asset(
            'assets/images/hero.jpg',
            fit: BoxFit.cover,
            alignment: const Alignment(.35, -.4),
          ),
        ),
        const Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                stops: [0, .28, .62, 1],
                colors: [
                  Color(0x99260A17),
                  Color(0x1A260A17),
                  Color(0x99260A17),
                  Color(0xF2260A17),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(16, top + 6, 8, 20),
          child: PageWidth(
            max: 1080,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    BrandMark(size: 38),
                    SizedBox(width: 4),
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: PlaceFilterButton(color: Colors.white),
                      ),
                    ),
                    BellButton(color: Colors.white),
                  ],
                ),
                const SizedBox(height: 128),
                const Text.rich(
                  TextSpan(
                    text: 'Make it\n',
                    children: [
                      TextSpan(
                        text: 'your celebration.',
                        style: TextStyle(
                          fontStyle: FontStyle.italic,
                          color: Color(0xFFFFA9C8),
                        ),
                      ),
                    ],
                  ),
                  style: TextStyle(
                    fontFamily: AppTheme.serif,
                    fontSize: 38,
                    height: 1.08,
                    letterSpacing: -.5,
                    color: Colors.white,
                  ),
                ),
                const SizedBox(height: 18),
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: Material(
                    color: context.scheme.surface,
                    borderRadius: BorderRadius.circular(14),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () => context.go('/services'),
                      child: Padding(
                        padding: const EdgeInsets.all(15),
                        child: Row(
                          children: [
                            Icon(
                              Icons.search_rounded,
                              color: context.scheme.primary,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                'Venues, caterers, photographers',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: context.text.bodyLarge?.copyWith(
                                  color: context.colors.muted,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// The website's oval category photos.
class _CategoryRow extends StatelessWidget {
  const _CategoryRow({required this.rows});

  final List<Category> rows;

  @override
  Widget build(BuildContext context) {
    final sorted = [
      ...rows.where((row) => (row.listingCount ?? 0) > 0),
      ...rows.where((row) => (row.listingCount ?? 0) == 0),
    ];
    return ListView.separated(
      scrollDirection: Axis.horizontal,
      padding: HomeScreen._edge,
      itemCount: sorted.length,
      separatorBuilder: (_, _) => const SizedBox(width: 12),
      itemBuilder: (context, index) {
        final row = sorted[index];
        final total = row.listingCount ?? 0;
        return SizedBox(
          width: 96,
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: () => openServices(context, category: row.id),
            child: Opacity(
              opacity: total == 0 ? .55 : 1,
              child: Column(
                children: [
                  ClipRRect(
                    borderRadius: const BorderRadius.all(
                      Radius.elliptical(48, 54),
                    ),
                    child: SizedBox(
                      width: 84,
                      height: 96,
                      child: SamplePhoto(category: row.name, label: false),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    row.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: context.text.labelMedium,
                  ),
                  Text(
                    total == 0 ? 'Coming soon' : plural(total, 'listing'),
                    maxLines: 1,
                    style: context.text.bodySmall?.copyWith(fontSize: 11.5),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _EventCard extends ConsumerWidget {
  const _EventCard({required this.event});

  final Named event;

  @override
  Widget build(BuildContext context, WidgetRef ref) => SizedBox(
    width: 148,
    child: Card(
      child: InkWell(
        onTap: () {
          ref
              .read(plannerEntryProvider.notifier)
              .start(ref.read(plannerProvider).copyWith(eventType: event));
          context.go('/plan');
        },
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              eventPhoto(event.name),
              fit: BoxFit.cover,
              alignment: const Alignment(0, -.5),
              cacheWidth: 500,
              errorBuilder: (context, error, stackTrace) => Image.asset(
                'assets/images/ev_wedding.jpg',
                fit: BoxFit.cover,
                alignment: const Alignment(0, -.5),
              ),
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  stops: [.35, 1],
                  colors: [Colors.transparent, Color(0xD9200A14)],
                ),
              ),
            ),
            Align(
              alignment: Alignment.bottomLeft,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(
                  event.name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: context.text.titleSmall?.copyWith(color: Colors.white),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _DateBlock extends StatelessWidget {
  const _DateBlock({required this.date});

  final DateTime date;

  @override
  Widget build(BuildContext context) {
    final days = DateUtils.dateOnly(
      date,
    ).difference(DateUtils.dateOnly(DateTime.now())).inDays;
    return Container(
      width: 64,
      padding: const EdgeInsets.symmetric(vertical: 10),
      decoration: BoxDecoration(
        gradient: context.colors.header,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        children: [
          Text(
            '$days',
            style: context.text.headlineSmall?.copyWith(color: Colors.white),
          ),
          Text(
            days == 1 ? 'day left' : 'days left',
            style: context.text.labelSmall?.copyWith(color: Colors.white),
          ),
        ],
      ),
    );
  }
}

class _FeatureCard extends StatelessWidget {
  const _FeatureCard({
    required this.image,
    required this.title,
    required this.text,
    required this.path,
  });

  final String image;
  final String title;
  final String text;
  final String path;

  @override
  Widget build(BuildContext context) => AppCard(
    padding: EdgeInsets.zero,
    onTap: () => unawaited(context.push(path)),
    child: Row(
      children: [
        Image.asset(
          image,
          width: 96,
          height: 96,
          fit: BoxFit.cover,
          cacheWidth: 300,
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(title, style: context.text.titleMedium),
              Text(text, style: context.text.bodySmall),
            ],
          ),
        ),
        const Icon(Icons.chevron_right_rounded),
        const SizedBox(width: 10),
      ],
    ),
  );
}

class _RowSkeleton extends StatelessWidget {
  const _RowSkeleton({required this.width});

  final double width;

  @override
  Widget build(BuildContext context) => ListView.separated(
    scrollDirection: Axis.horizontal,
    physics: const NeverScrollableScrollPhysics(),
    padding: HomeScreen._edge,
    itemCount: 5,
    separatorBuilder: (_, _) => const SizedBox(width: 12),
    itemBuilder: (_, _) => Container(
      width: width,
      decoration: BoxDecoration(
        color: context.scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(AppTheme.radius),
      ),
    ),
  );
}
