import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/common.dart';
import '../../../data/models/package.dart';
import '../../../data/repositories/package_repository.dart';
import '../../../data/requests/package_requests.dart';
import '../../../shared/components/listing_card.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../../authentication/auth_controller.dart';
import '../customer_providers.dart';
import '../planner/planner_entry.dart';
import '../planner/planner_state.dart';

const homeEdge = EdgeInsets.symmetric(horizontal: 16);

/// Opens the search with these filters, also when the same link was opened
/// before and its filters were changed since.
void openServices(
    BuildContext context, {
      int? category,
      int? event,
      String? search,
      String? max,
      bool? packages,
    }) => context.go(
  Uri(
    path: '/services',
    queryParameters: {
      if (category != null) 'category': '$category',
      if (event != null) 'event': '$event',
      'search': ?search,
      if (max != null && max.isNotEmpty) 'max': max,
      if (packages != null) 'package': packages ? '1' : '0',
      'visit': '${DateTime.now().millisecondsSinceEpoch}',
    },
  ).toString(),
);

/// A home section with a short line under its title.
class HomeSection extends StatelessWidget {
  const HomeSection({
    super.key,
    required this.title,
    this.text,
    this.actionLabel,
    this.onAction,
    this.wide = false,
    required this.child,
  });

  final String title;
  final String? text;
  final String? actionLabel;
  final VoidCallback? onAction;

  /// True when [child] scrolls sideways and reaches the screen edges.
  final bool wide;
  final Widget child;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Padding(
        padding: homeEdge,
        child: PageWidth(
          max: 1080,
          child: Section(
            title: title,
            top: 32,
            actionLabel: actionLabel,
            onAction: onAction,
            children: [
              if (text != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: Text(
                    text!,
                    style: context.text.bodyMedium?.copyWith(
                      color: context.colors.muted,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
      if (wide)
        child
      else
        Padding(
          padding: homeEdge,
          child: PageWidth(max: 1080, child: child),
        ),
    ],
  );
}

/// "Plan Your Event" on Home. It starts as one button. A tap opens the
/// website's planning form: event, date, people, budget and whether to take a
/// package or choose every service.
class QuickPlanCard extends ConsumerStatefulWidget {
  const QuickPlanCard({super.key});

  @override
  ConsumerState<QuickPlanCard> createState() => _QuickPlanCardState();
}

class _QuickPlanCardState extends ConsumerState<QuickPlanCard>
    with AutomaticKeepAliveClientMixin {
  static const _duration = Duration(milliseconds: 320);

  final _form = GlobalKey<FormState>();
  late Named? _event = ref.read(plannerProvider).eventType;
  late DateTime? _date = ref.read(plannerProvider).date;
  late final _guests = TextEditingController(
    text: ref.read(plannerProvider).guests?.toString(),
  );
  late final _budget = TextEditingController(
    text: ref.read(plannerProvider).budget,
  );
  bool _package = true;
  bool _open = false;

  /// Keeps an open form and its entries when Home is scrolled.
  @override
  bool get wantKeepAlive => true;

  @override
  void dispose() {
    _guests.dispose();
    _budget.dispose();
    super.dispose();
  }

  Duration get _speed =>
      MediaQuery.disableAnimationsOf(context) ? Duration.zero : _duration;

  Future<void> _expand() async {
    final speed = _speed;
    setState(() => _open = true);
    await Future<void>.delayed(speed + const Duration(milliseconds: 40));
    if (!mounted || !_open) return;
    // Brings the whole form into view. On a small screen its top wins.
    for (final policy in const [
      ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
      ScrollPositionAlignmentPolicy.keepVisibleAtStart,
    ]) {
      if (!mounted) return;
      await Scrollable.ensureVisible(
        context,
        duration: speed,
        curve: Curves.easeOutCubic,
        alignmentPolicy: policy,
      );
    }
  }

  void _collapse() {
    FocusScope.of(context).unfocus();
    setState(() => _open = false);
  }

  void _start() {
    FocusScope.of(context).unfocus();
    if (!_form.currentState!.validate()) return;
    final plan = ref.read(plannerProvider);
    ref
        .read(plannerEntryProvider.notifier)
        .start(
      plan.copyWith(
        eventType: _event,
        date: () => _date,
        guests: () => int.tryParse(_guests.text) ?? plan.guests,
        budget: _budget.text.isEmpty ? null : _budget.text,
      ),
    );
    openServices(
      context,
      event: _event?.id,
      max: _budget.text,
      packages: _package ? true : null,
    );
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return AnimatedSize(
      duration: _speed,
      curve: Curves.easeInOutCubic,
      alignment: Alignment.topCenter,
      child: AnimatedSwitcher(
        duration: _speed,
        switchInCurve: Curves.easeOut,
        switchOutCurve: Curves.easeIn,
        // The size follows the new child, the old one only fades out.
        layoutBuilder: (current, previous) => Stack(
          alignment: Alignment.topCenter,
          children: [
            for (final child in previous)
              Positioned(top: 0, left: 0, right: 0, child: child),
            ?current,
          ],
        ),
        child: _open
            ? KeyedSubtree(key: const ValueKey(true), child: _planForm(context))
            : _PlanButton(key: const ValueKey(false), onTap: _expand),
      ),
    );
  }

  Widget _planForm(BuildContext context) {
    final events = ref.watch(eventTypesProvider);
    final types = events.value ?? const <Named>[];
    return AppCard(
      child: Form(
        key: _form,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Plan Your Perfect Event',
                    style: context.text.titleLarge,
                  ),
                ),
                IconButton(
                  tooltip: 'Close the form',
                  onPressed: _collapse,
                  icon: const Icon(Icons.keyboard_arrow_up_rounded),
                ),
              ],
            ),
            const SizedBox(height: 14),
            if (events.hasError && !events.isLoading) ...[
              Notice(
                'Could not load the event types.',
                tone: Tone.error,
                actionLabel: 'Try again',
                onAction: () => ref.invalidate(eventTypesProvider),
              ),
              const SizedBox(height: 14),
            ],
            ColumnsWrap(
              // Two fields in a row, or one on a narrow phone.
              minWidth: 165,
              gap: 14,
              children: [
                _PlanField(
                  child: DropdownButtonFormField<Named>(
                    key: ValueKey(types.length),
                    initialValue: types.contains(_event) ? _event : null,
                    isExpanded: true,
                    borderRadius: BorderRadius.circular(14),
                    dropdownColor: context.scheme.surface,
                    style: context.text.bodyLarge?.copyWith(fontSize: 15),
                    decoration: _look('Event type', Icons.celebration_outlined),
                    autovalidateMode: AutovalidateMode.onUserInteractionIfError,
                    validator: (value) =>
                    value == null ? 'Choose the event type.' : null,
                    // Long names wrap in the list and are cut in the field.
                    selectedItemBuilder: (_) => [
                      for (final type in types)
                        Text(type.name, overflow: TextOverflow.ellipsis),
                    ],
                    items: [
                      for (final type in types)
                        DropdownMenuItem(value: type, child: Text(type.name)),
                    ],
                    onChanged: (value) => _event = value,
                  ),
                ),
                _PlanField(child: _dateField(context)),
                _PlanField(
                  child: TextFormField(
                    controller: _guests,
                    keyboardType: TextInputType.number,
                    textInputAction: TextInputAction.next,
                    inputFormatters: AppField.digits(6),
                    decoration: _look('People', Icons.groups_outlined),
                    autovalidateMode: AutovalidateMode.onUserInteractionIfError,
                    validator: (value) => (value ?? '').isEmpty
                        ? 'Enter the number of people.'
                        : Validators.wholeNumber(
                      value,
                      min: 1,
                      max: Limits.maxGuests,
                    ),
                  ),
                ),
                _PlanField(
                  child: TextFormField(
                    controller: _budget,
                    keyboardType: TextInputType.number,
                    textInputAction: TextInputAction.done,
                    inputFormatters: AppField.digits(8),
                    decoration: _look(
                      'Budget',
                      Icons.account_balance_wallet_outlined,
                      prefix: '₹ ',
                    ),
                    autovalidateMode: AutovalidateMode.onUserInteractionIfError,
                    validator: (value) =>
                        Validators.amount(value, label: 'budget'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    child: _PlanChoice(
                      icon: Icons.inventory_2_outlined,
                      label: 'Package',
                      selected: _package,
                      onTap: () => setState(() => _package = true),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _PlanChoice(
                      icon: Icons.checklist_rounded,
                      label: 'Choose Myself',
                      selected: !_package,
                      onTap: () => setState(() => _package = false),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            FilledButton(
              style: FilledButton.styleFrom(
                minimumSize: const Size.fromHeight(52),
              ),
              onPressed: _start,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(_package ? 'View Packages' : 'Start Planning'),
                  const SizedBox(width: 8),
                  const Icon(Icons.arrow_forward_rounded, size: 20),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _dateField(BuildContext context) => FormField<DateTime>(
    initialValue: _date,
    autovalidateMode: AutovalidateMode.onUserInteractionIfError,
    validator: (value) => value == null
        ? 'Choose the event date.'
        : value.isBefore(_tomorrow)
        ? 'Choose a date from tomorrow.'
        : null,
    builder: (field) => Semantics(
      button: true,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () => _pickDate(field),
        child: InputDecorator(
          isEmpty: field.value == null,
          decoration: _look(
            'Event date',
            Icons.calendar_month_outlined,
          ).copyWith(errorText: field.errorText),
          child: field.value == null
              ? null
              : Text(
            day(field.value),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: context.text.bodyLarge?.copyWith(fontSize: 15),
          ),
        ),
      ),
    ),
  );

  DateTime get _tomorrow =>
      DateUtils.dateOnly(DateTime.now()).add(const Duration(days: 1));

  Future<void> _pickDate(FormFieldState<DateTime> field) async {
    final first = _tomorrow;
    final last = DateTime(first.year + 5, first.month, first.day);
    final saved = field.value;
    final picked = await showDatePicker(
      context: context,
      firstDate: first,
      lastDate: last,
      initialDate: saved == null || saved.isBefore(first) || saved.isAfter(last)
          ? first
          : saved,
    );
    if (picked == null || !mounted) return;
    _date = picked;
    field.didChange(picked);
  }

  static InputDecoration _look(String label, IconData icon, {String? prefix}) =>
      InputDecoration(
        labelText: label,
        prefixText: prefix,
        prefixIcon: Icon(icon, size: 20),
        prefixIconConstraints: const BoxConstraints(minWidth: 40),
        contentPadding: const EdgeInsets.fromLTRB(0, 15, 10, 15),
      );
}

/// The only thing people see of the form before they open it.
class _PlanButton extends StatelessWidget {
  const _PlanButton({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: Material(
      clipBehavior: Clip.antiAlias,
      borderRadius: BorderRadius.circular(20),
      child: Ink(
        decoration: BoxDecoration(gradient: context.colors.header),
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: Colors.white24,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(
                    Icons.calendar_month_rounded,
                    color: Colors.white,
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Plan Your Event',
                        style: context.text.titleLarge?.copyWith(
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        "Let's plan your perfect event",
                        style: context.text.bodyMedium?.copyWith(
                          color: Colors.white,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                const Icon(
                  Icons.keyboard_arrow_down_rounded,
                  color: Colors.white,
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

/// Keeps a field at the top of its row when its neighbour shows an error.
class _PlanField extends StatelessWidget {
  const _PlanField({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [child],
  );
}

/// One of the two ways to plan.
class _PlanChoice extends StatelessWidget {
  const _PlanChoice({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = context.scheme;
    final color = selected ? scheme.onPrimaryContainer : scheme.onSurface;
    return Semantics(
      inMutuallyExclusiveGroup: true,
      checked: selected,
      child: Material(
        color: selected ? scheme.primaryContainer : Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(
            color: selected ? scheme.primary : context.colors.line,
            width: selected ? 2 : 1,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  selected ? Icons.check_circle_rounded : icon,
                  size: 20,
                  color: selected ? scheme.primary : color,
                ),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                    label,
                    textAlign: TextAlign.center,
                    style: context.text.titleSmall?.copyWith(color: color),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

final homePackagesProvider = FutureProvider.autoDispose<List<PackageListing>>((
    ref,
    ) async {
  final result = await ref
      .watch(packageRepositoryProvider)
      .search(
    PackageSearch(isPackage: true, place: ref.watch(placeProvider)),
    pageSize: 8,
  );
  return result.items;
});

class PackagesSection extends ConsumerWidget {
  const PackagesSection({super.key, required this.loading});

  final Widget loading;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final packages = ref.watch(homePackagesProvider);
    final none = packages.value?.isEmpty ?? false;
    return HomeSection(
      title: 'Ready-made packages',
      text: 'Several services together from one verified supplier.',
      actionLabel: 'See all',
      onAction: none ? null : () => openServices(context, packages: true),
      wide: !none,
      child: none
          ? AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'No package in ${ref.watch(placeProvider).label} yet',
              style: context.text.titleMedium,
            ),
            const SizedBox(height: 4),
            const Text(
              'Put your own together: add the services you need to your '
                  'cart and send one request.',
            ),
            const SizedBox(height: 12),
            FilledButton.tonal(
              onPressed: () => context.go('/plan'),
              child: const Text('Make your event plan'),
            ),
          ],
        ),
      )
          : ListingRow(
        rows: packages,
        loading: loading,
        onRetry: () => ref.invalidate(homePackagesProvider),
      ),
    );
  }
}

/// Listing cards next to each other.
class ListingRow extends StatelessWidget {
  const ListingRow({
    super.key,
    required this.rows,
    required this.loading,
    required this.onRetry,
  });

  final AsyncValue<List<PackageListing>> rows;
  final Widget loading;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 326,
    child: AsyncView(
      value: rows,
      onRetry: onRetry,
      loading: loading,
      builder: (rows) => ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: homeEdge,
        itemCount: rows.length,
        separatorBuilder: (_, _) => const SizedBox(width: 14),
        itemBuilder: (_, index) =>
            SizedBox(width: 300, child: ListingTile(listing: rows[index])),
      ),
    ),
  );
}

typedef _FeaturedFilter = ({int? category, String? max, String sort});

final _featuredProvider = FutureProvider.autoDispose
    .family<List<PackageListing>, _FeaturedFilter>((ref, filter) async {
  final result = await ref
      .watch(packageRepositoryProvider)
      .search(
    PackageSearch(
      categoryId: filter.category,
      maxPrice: filter.max,
      sort: filter.sort,
      place: ref.watch(placeProvider),
    ),
    pageSize: 8,
  );
  return result.items;
});

/// New suppliers with the website's quick filters.
class FeaturedSection extends ConsumerStatefulWidget {
  const FeaturedSection({super.key, required this.loading});

  final Widget loading;

  @override
  ConsumerState<FeaturedSection> createState() => _FeaturedSectionState();
}

class _FeaturedSectionState extends ConsumerState<FeaturedSection> {
  static const _FeaturedFilter _start = (
  category: null,
  max: null,
  sort: 'newest',
  );
  _FeaturedFilter _filter = _start;

  Widget _menu<T>({
    required String label,
    required Map<T, String> options,
    required T value,
    required ValueChanged<T> onChanged,
  }) => ActionChip(
    avatar: const Icon(Icons.expand_more_rounded, size: 18),
    label: Text(options[value] ?? label),
    onPressed: () async {
      // A record, because null is one of the values.
      final choice = await showChoiceSheet<(T,)>(
        context,
        title: label,
        options: {for (final row in options.entries) (row.key,): row.value},
        selected: (value,),
      );
      if (choice != null) onChanged(choice.$1);
    },
  );

  @override
  Widget build(BuildContext context) {
    final place = ref.watch(placeProvider);
    final categories = ref.watch(categoriesProvider).value ?? const [];
    final rows = ref.watch(_featuredProvider(_filter));
    return HomeSection(
      title: 'Featured in ${place.label}',
      text: 'Compare prices, save favourites and fill your cart.',
      actionLabel: 'See all',
      onAction: () => openServices(context),
      wide: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: homeEdge,
            child: Row(
              spacing: 8,
              children: [
                _menu<int?>(
                  label: 'Category',
                  options: {
                    null: 'All categories',
                    for (final row in categories) row.id: row.name,
                  },
                  value: _filter.category,
                  onChanged: (value) => setState(
                        () => _filter = (
                    category: value,
                    max: _filter.max,
                    sort: _filter.sort,
                    ),
                  ),
                ),
                _menu<String?>(
                  label: 'Budget',
                  options: const {
                    null: 'Any budget',
                    '25000': 'Under ₹25,000',
                    '75000': 'Under ₹75,000',
                    '200000': 'Under ₹2 lakh',
                  },
                  value: _filter.max,
                  onChanged: (value) => setState(
                        () => _filter = (
                    category: _filter.category,
                    max: value,
                    sort: _filter.sort,
                    ),
                  ),
                ),
                _menu<String>(
                  label: 'Sort by',
                  options: const {
                    'newest': 'Newest first',
                    'price_low': 'Price: low to high',
                    'price_high': 'Price: high to low',
                  },
                  value: _filter.sort,
                  onChanged: (value) => setState(
                        () => _filter = (
                    category: _filter.category,
                    max: _filter.max,
                    sort: value,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          if (rows.value?.isEmpty ?? false)
            Padding(
              padding: homeEdge,
              child: Notice(
                'Nothing in ${place.label} matches. Try another place or '
                    'fewer filters.',
                actionLabel: _filter == _start ? null : 'Reset filters',
                onAction: _filter == _start
                    ? null
                    : () => setState(() => _filter = _start),
              ),
            )
          else
            ListingRow(
              rows: rows,
              loading: widget.loading,
              onRetry: () => ref.invalidate(_featuredProvider),
            ),
        ],
      ),
    );
  }
}

/// Photo tiles that open a search.
class _SearchTiles extends StatelessWidget {
  const _SearchTiles({required this.tiles});

  /// Label, search text and photo.
  final List<(String, String, String)> tiles;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 132,
    child: ListView.separated(
      scrollDirection: Axis.horizontal,
      padding: homeEdge,
      itemCount: tiles.length,
      separatorBuilder: (_, _) => const SizedBox(width: 12),
      itemBuilder: (context, index) {
        final (label, search, photo) = tiles[index];
        return PhotoTile(
          label: label,
          image: 'assets/images/$photo.jpg',
          onTap: () => openServices(context, search: search),
        );
      },
    ),
  );
}

class PhotoTile extends StatelessWidget {
  const PhotoTile({
    super.key,
    required this.label,
    required this.image,
    required this.onTap,
    this.width = 160,
  });

  final String label;
  final String image;
  final VoidCallback onTap;
  final double width;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: width,
    child: Card(
      child: InkWell(
        onTap: onTap,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              image,
              fit: BoxFit.cover,
              alignment: const Alignment(0, -.4),
              cacheWidth: 500,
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
                  label,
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

class VenueSection extends StatelessWidget {
  const VenueSection({super.key});

  @override
  Widget build(BuildContext context) => const HomeSection(
    title: 'Find a venue',
    text: 'Halls, lawns and resorts near you.',
    wide: true,
    child: _SearchTiles(
      tiles: [
        ('Banquet halls', 'banquet', 'cat_venue'),
        ('Gardens and lawns', 'lawn', 'cat_mandap'),
        ('Wedding resorts', 'resort', 'ev_palace'),
        ('Party halls', 'party hall', 'cat_birthday'),
        ('Destination venues', 'destination', 'hero'),
        ('Hotels', 'hotel', 'cat_reception'),
      ],
    ),
  );
}

class PopularSection extends StatelessWidget {
  const PopularSection({super.key});

  @override
  Widget build(BuildContext context) => const HomeSection(
    title: 'Popular searches',
    wide: true,
    child: _SearchTiles(
      tiles: [
        ('Wedding venues', 'wedding', 'ev_palace'),
        ('Bridal makeup', 'makeup', 'cat_makeup'),
        ('Candid photography', 'photo', 'cat_photo'),
        ('Wedding films', 'video', 'cat_video'),
        ('Mandap and flowers', 'mandap', 'cat_mandap'),
        ('Mehndi artists', 'meh', 'cat_mehndi'),
        ('Wedding caterers', 'cater', 'cat_catering'),
        ('Sangeet DJ and sound', 'dj', 'cat_dj'),
        ('Band and baraat', 'band', 'cat_band'),
        ('Lights and stage', 'light', 'cat_lighiting'),
        ('Birthday parties', 'birthday', 'cat_birthday'),
      ],
    ),
  );
}

class PillarsSection extends StatelessWidget {
  const PillarsSection({super.key});

  static const _pillars = [
    (
    Icons.verified_user_outlined,
    'Checked suppliers',
    'Our team checks every business before it goes live.',
    ),
    (
    Icons.bolt_rounded,
    'One request',
    'Write your event once. Suppliers answer with real prices.',
    ),
    (
    Icons.inventory_2_outlined,
    'All in one package',
    'Venue, decor, food and photos in one place.',
    ),
    (
    Icons.currency_rupee_rounded,
    'First event free',
    'Your first request costs nothing. Later ones cost ₹100.',
    ),
  ];

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 32, 16, 0),
    child: PageWidth(
      max: 1080,
      child: ColumnsWrap(
        minWidth: 150,
        children: [
          for (final (icon, title, text) in _pillars)
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icon, color: context.scheme.primary),
                  const SizedBox(height: 10),
                  Text(title, style: context.text.titleSmall),
                  const SizedBox(height: 2),
                  Text(text, style: context.text.bodySmall),
                ],
              ),
            ),
        ],
      ),
    ),
  );
}

class InvitationsSection extends StatelessWidget {
  const InvitationsSection({super.key});

  static const _designs = [
    ('Shubh Vivah', 'shubh_vivah'),
    ('Mandap', 'mandap'),
    ('Marigold', 'marigold'),
    ('Palace', 'palace'),
    ('Classic', 'classic'),
    ('Garden', 'garden'),
    ('Moonlit', 'moonlit'),
    ('Neelkanth', 'neelkanth'),
    ('Royal Udaipur', 'royal_udaipur'),
    ('Jaipur Pink', 'jaipur_pink'),
    ('Sangeet Night', 'sangeet_night'),
    ('Banaras', 'banaras'),
  ];

  @override
  Widget build(BuildContext context) => HomeSection(
    title: 'Digital invitation cards',
    text: 'Pick a design, add your names and share it.',
    actionLabel: 'All designs',
    onAction: () => unawaited(context.push('/invitations')),
    wide: true,
    child: SizedBox(
      height: 210,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: homeEdge,
        itemCount: _designs.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, index) => PhotoTile(
          label: _designs[index].$1,
          image: 'assets/images/invitations/${_designs[index].$2}.jpg',
          width: 150,
          onTap: () => unawaited(context.push('/invitations')),
        ),
      ),
    ),
  );
}

/// How a booking works, one step at a time.
class WorkflowSection extends StatefulWidget {
  const WorkflowSection({super.key});

  @override
  State<WorkflowSection> createState() => _WorkflowSectionState();
}

class _WorkflowSectionState extends State<WorkflowSection> {
  static const _steps = [
    (
    'Choose services',
    'Find venues, caterers, photographers and decorators by city, event and '
        'budget.',
    'Find services',
    '/services',
    ),
    (
    'Fill your cart',
    'Add your favourites to one event plan with your date, guests and place, '
        'and send it once.',
    'Open my cart',
    '/plan',
    ),
    (
    'Compare answers',
    'Suppliers read your plan and answer with a price. Follow every answer '
        'in My events.',
    'My events',
    '/events',
    ),
    (
    'Connect and celebrate',
    'Accept the answer that fits you best. You both get each other\'s phone '
        'and email.',
    'Start planning',
    '/plan',
    ),
  ];

  int _open = 0;

  @override
  Widget build(BuildContext context) {
    final (title, text, action, path) = _steps[_open];
    return HomeSection(
      title: 'How Event Karya works',
      child: AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                for (final (index, step) in _steps.indexed) ...[
                  if (index > 0)
                    Expanded(
                      child: Divider(
                        color: index <= _open
                            ? context.scheme.primary
                            : context.colors.line,
                      ),
                    ),
                  Semantics(
                    button: true,
                    selected: index == _open,
                    label: 'Step ${index + 1}, ${step.$1}',
                    child: InkWell(
                      customBorder: const CircleBorder(),
                      onTap: () => setState(() => _open = index),
                      child: Padding(
                        padding: const EdgeInsets.all(4),
                        child: CircleAvatar(
                          radius: 20,
                          backgroundColor: index == _open
                              ? context.scheme.primary
                              : context.scheme.primaryContainer,
                          child: Text(
                            '${index + 1}',
                            style: context.text.titleSmall?.copyWith(
                              color: index == _open
                                  ? context.scheme.onPrimary
                                  : context.scheme.primary,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
            const SizedBox(height: 14),
            Text(title, style: context.text.titleMedium),
            const SizedBox(height: 4),
            Text(text),
            const SizedBox(height: 12),
            FilledButton.tonal(
              onPressed: () => context.go(path),
              child: Text(action),
            ),
          ],
        ),
      ),
    );
  }
}

/// Starting points for the most common events.
class PackageIdeasSection extends StatelessWidget {
  const PackageIdeasSection({super.key});

  static const _ideas = [
    (
    'Complete wedding',
    'Venue, catering, decor and photos',
    'Everything for the big day in one request.',
    'cat_decor',
    ),
    (
    'Birthdays and family',
    'Decor, DJ and photography',
    'For birthdays, anniversaries and family functions.',
    'cat_anniversary',
    ),
    (
    'Your own mix',
    'Make your event plan',
    'Choose date, city and budget, then add only what you need.',
    'cat_lighiting',
    ),
  ];

  @override
  Widget build(BuildContext context) => HomeSection(
    title: 'Event packages',
    text: 'Services that go well together, or build your own.',
    child: ColumnsWrap(
      minWidth: 280,
      children: [
        for (final (tag, title, text, image) in _ideas)
          AppCard(
            padding: EdgeInsets.zero,
            onTap: () => context.go('/plan'),
            child: Row(
              children: [
                Image.asset(
                  'assets/images/$image.jpg',
                  width: 104,
                  height: 124,
                  fit: BoxFit.cover,
                  cacheWidth: 320,
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          tag,
                          style: context.text.labelMedium?.copyWith(
                            color: context.scheme.primary,
                          ),
                        ),
                        Text(title, style: context.text.titleSmall),
                        const SizedBox(height: 2),
                        Text(text, style: context.text.bodySmall),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 12),
              ],
            ),
          ),
      ],
    ),
  );
}

class FaqSection extends StatelessWidget {
  const FaqSection({super.key});

  static const _faqs = [
    (
    'How do I plan an event?',
    'Choose your celebration, city, date and guests, add services or a '
        'ready-made package to your cart, and send one request.',
    ),
    (
    'Do I pay when I send a request?',
    'Your first event request is free. Each later request has an order fee '
        'of ₹100, paid with Razorpay when you send it.',
    ),
    (
    'How soon do suppliers answer?',
    'Your first choice is asked right away. The time depends on the event '
        'and on the supplier. You get a notification for every answer.',
    ),
    (
    'Are the suppliers checked?',
    'Yes. Our team checks every business and every listing before customers '
        'can see them.',
    ),
    (
    'How can I offer my services?',
    'Create an account, open Become a supplier, send your business and KYC '
        'details, choose a plan and publish your listings.',
    ),
  ];

  @override
  Widget build(BuildContext context) => HomeSection(
    title: 'Questions and answers',
    child: Card(
      child: Column(
        children: [
          for (final (index, (question, answer)) in _faqs.indexed) ...[
            if (index > 0) const Divider(),
            ExpansionTile(
              shape: const Border(),
              title: Text(question, style: context.text.titleSmall),
              childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              expandedAlignment: Alignment.topLeft,
              children: [Text(answer)],
            ),
          ],
          const Divider(),
          ListTile(
            leading: const Icon(Icons.support_agent_rounded),
            title: const Text('Something else? Contact us'),
            trailing: const Icon(Icons.chevron_right_rounded),
            onTap: () => unawaited(context.push('/contact')),
          ),
        ],
      ),
    ),
  );
}

/// Invites businesses to join, or opens the supplier side.
class SupplierBanner extends ConsumerWidget {
  const SupplierBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    final isSupplier = user?.isSupplier ?? false;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 32, 16, 0),
      child: PageWidth(
        max: 1080,
        child: HeaderPanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Bring your business to the celebration',
                style: context.text.titleLarge?.copyWith(color: Colors.white),
              ),
              const SizedBox(height: 6),
              const Text(
                'Get checked once, publish your services and packages, and '
                    'meet people planning events near you.',
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: Colors.white,
                      foregroundColor: context.colors.headerEnd,
                    ),
                    onPressed: () => isSupplier
                        ? ref
                        .read(authProvider.notifier)
                        .switchView(supplier: true)
                        : unawaited(
                      context.push(
                        user == null
                            ? '/register?from=/become-supplier'
                            : '/become-supplier',
                      ),
                    ),
                    child: Text(
                      isSupplier ? 'Open my business' : 'Register my business',
                    ),
                  ),
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: Colors.white,
                      side: const BorderSide(color: Colors.white54),
                    ),
                    onPressed: () => unawaited(context.push('/plans')),
                    child: const Text('View plans'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
