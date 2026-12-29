import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/common.dart';
import '../../../data/models/package.dart';
import '../../../data/repositories/package_repository.dart';
import '../../../data/requests/event_requests.dart';
import '../../../data/requests/package_requests.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/components/listing_card.dart';
import '../../../shared/components/place_filter_button.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../customer_providers.dart';

/// Search over all public listings.
class ServicesScreen extends ConsumerStatefulWidget {
  const ServicesScreen({
    super.key,
    this.categoryId,
    this.eventTypeId,
    this.text = '',
    this.maxPrice,
    this.packages,
    this.visit,
  });

  final int? categoryId;
  final int? eventTypeId;

  /// A search to start with, for example from Home.
  final String text;
  final String? maxPrice;

  /// True: ready-made packages only. False: single services only.
  final bool? packages;

  /// Changes with every opened link, so the same link works twice.
  final String? visit;

  @override
  ConsumerState<ServicesScreen> createState() => _ServicesScreenState();
}

class _ServicesScreenState extends ConsumerState<ServicesScreen> {
  late String _text = widget.text;
  late bool? _packages = widget.packages;
  late int? _category = widget.categoryId;
  late int? _event = widget.eventTypeId;
  String? _min;
  late String? _max = widget.maxPrice;
  String _sort = 'newest';
  int? _found;

  @override
  void didUpdateWidget(ServicesScreen old) {
    super.didUpdateWidget(old);
    // Opened again from a category tile on Home.
    if (old.categoryId != widget.categoryId ||
        old.eventTypeId != widget.eventTypeId ||
        old.visit != widget.visit ||
        old.packages != widget.packages) {
      _category = widget.categoryId;
      _event = widget.eventTypeId;
      _text = widget.text;
      _packages = widget.packages;
      _min = null;
      _max = widget.maxPrice;
      _found = null;
    }
  }

  PackageSearch _search(LocationFilter place) => PackageSearch(
    isPackage: _packages,
    text: _text,
    categoryId: _category,
    eventTypeId: _event,
    minPrice: _min,
    maxPrice: _max,
    sort: _sort,
    place: place,
  );

  Future<void> _openFilters() async {
    final result = await showAppSheet<(int?, String?, String?, String)>(
      context,
      title: 'Filter and sort',
      builder: (_) =>
          _FilterSheet(event: _event, min: _min, max: _max, sort: _sort),
    );
    if (result == null) return;
    setState(() {
      _event = result.$1;
      _min = result.$2;
      _max = result.$3;
      _sort = result.$4;
      _found = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final place = ref.watch(placeProvider);
    final categories = ref.watch(categoriesProvider).value ?? const [];
    final event = ref
        .watch(eventTypesProvider)
        .value
        ?.where((row) => row.id == _event)
        .firstOrNull;
    final search = _search(place);
    final repository = ref.watch(packageRepositoryProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Services'),
        actions: const [PlaceFilterButton(), BellButton()],
      ),
      body: PagedList<PackageListing>(
        filters: (
          _text,
          _packages,
          _category,
          _event,
          _min,
          _max,
          _sort,
          place.stateId,
          place.cityId,
        ),
        maxWidth: 1080,
        grid: ListingTile.grid,
        skeletonHeight: 300,
        load: (page) => repository.search(search, page: page),
        onPage: (page) => setState(() => _found = page.count),
        header: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
              child: Row(
                children: [
                  Expanded(
                    child: SearchField(
                      hint: 'Photographer, banquet hall, DJ',
                      initial: _text,
                      onChanged: (value) => setState(() {
                        _text = value;
                        _found = null;
                      }),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Badge(
                    isLabelVisible: search.filterCount > 0,
                    label: Text('${search.filterCount}'),
                    child: IconButton.outlined(
                      tooltip: 'Filter and sort',
                      onPressed: _openFilters,
                      style: IconButton.styleFrom(
                        minimumSize: const Size(52, 52),
                        side: BorderSide(color: context.colors.line),
                        backgroundColor: context.scheme.surface,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      icon: const Icon(Icons.tune_rounded),
                    ),
                  ),
                ],
              ),
            ),
            _TypeSwitch(
              packages: _packages,
              onChanged: (value) => setState(() {
                _packages = value;
                _found = null;
              }),
            ),
            if (event != null)
              _EventServices(
                event: event,
                categories: categories,
                selected: _category,
                packages: _packages ?? false,
                onSelected: (value) => setState(() {
                  _category = value;
                  _found = null;
                }),
                onClear: () => setState(() {
                  _event = null;
                  _category = null;
                  _found = null;
                }),
              )
            else if (search.isStart && categories.isNotEmpty)
              _PackageBanner(
                onOpen: () => setState(() {
                  _packages = true;
                  _found = null;
                }),
              ),
            FilterChips<int?>(
              options: {
                null: 'All',
                for (final category in categories) category.id: category.name,
              },
              selected: _category,
              onSelected: (value) => setState(() {
                _category = value;
                _found = null;
              }),
            ),
            if (_found != null && _found! > 0)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
                child: Text(
                  '${plural(_found!, 'listing')} in ${place.label}',
                  style: context.text.bodySmall,
                ),
              ),
          ],
        ),
        empty: EmptyState(
          icon: Icons.search_off_rounded,
          title: _packages ?? false ? 'No package found' : 'No service found',
          message: place.isEmpty
              ? 'Try another word or fewer filters.'
              : 'Nothing in ${place.label} matches. Try fewer filters or a '
                    'nearby city.',
          actionLabel: 'Clear filters',
          onAction: () => setState(() {
            _text = '';
            _packages = null;
            _category = null;
            _event = null;
            _min = null;
            _max = null;
            _sort = 'newest';
          }),
        ),
        item: (_, listing) => ListingTile(listing: listing),
      ),
      floatingActionButton: const _CompareBar(),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
    );
  }
}

extension on PackageSearch {
  /// Nothing is chosen yet, so there is room to suggest packages.
  bool get isStart =>
      text.isEmpty &&
      categoryId == null &&
      isPackage == null &&
      filterCount == 0;
}

/// All listings, packages, or single services.
class _TypeSwitch extends StatelessWidget {
  const _TypeSwitch({required this.packages, required this.onChanged});

  final bool? packages;
  final ValueChanged<bool?> onChanged;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
    child: SizedBox(
      width: double.infinity,
      child: SegmentedButton<int>(
        showSelectedIcon: false,
        segments: const [
          ButtonSegment(value: 0, label: Text('All')),
          ButtonSegment(value: 1, label: Text('Packages')),
          ButtonSegment(value: 2, label: Text('Services')),
        ],
        selected: {
          switch (packages) {
            null => 0,
            true => 1,
            false => 2,
          },
        },
        onSelectionChanged: (value) => onChanged(switch (value.first) {
          1 => true,
          2 => false,
          _ => null,
        }),
      ),
    ),
  );
}

class _PackageBanner extends StatelessWidget {
  const _PackageBanner({required this.onOpen});

  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
    child: AppCard(
      padding: EdgeInsets.zero,
      onTap: onOpen,
      child: Row(
        children: [
          Image.asset(
            'assets/images/cat_catering.jpg',
            width: 96,
            height: 96,
            fit: BoxFit.cover,
            cacheWidth: 300,
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Ready-made packages', style: context.text.titleMedium),
                Text(
                  'Several services together from one verified supplier.',
                  style: context.text.bodySmall,
                ),
              ],
            ),
          ),
          const Icon(Icons.chevron_right_rounded),
          const SizedBox(width: 10),
        ],
      ),
    ),
  );
}

/// The services people usually need for the chosen event.
class _EventServices extends StatelessWidget {
  const _EventServices({
    required this.event,
    required this.categories,
    required this.selected,
    required this.packages,
    required this.onSelected,
    required this.onClear,
  });

  final Named event;
  final List<Category> categories;
  final int? selected;
  final bool packages;
  final ValueChanged<int?> onSelected;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final useful = servicesForEvent(event.name, categories);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
      child: AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    packages
                        ? 'Packages for ${event.name}'
                        : 'Services for ${event.name}',
                    style: context.text.titleMedium,
                  ),
                ),
                TextButton(onPressed: onClear, child: const Text('Show all')),
              ],
            ),
            Wrap(
              spacing: 8,
              runSpacing: 4,
              children: [
                for (final category in useful)
                  ChoiceChip(
                    label: Text(category.name),
                    selected: category.id == selected,
                    onSelected: (on) => onSelected(on ? category.id : null),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// The website's list of recommended services per kind of event.
List<Category> servicesForEvent(String event, List<Category> categories) {
  bool has(String pattern) =>
      RegExp(pattern, caseSensitive: false).hasMatch(event);
  final names = has('sangeet|cocktail|dj night')
      ? 'Venue|DJ|Sound|Lighting|Decoration|Catering|Photography|Videography|Choreograph|Anchor'
      : has('haldi|mehndi')
      ? 'Venue|Decoration|Mehe?ndi|Catering|Photography|Videography|Band|DJ'
      : has('engagement')
      ? 'Venue|Catering|Decoration|Photography|Videography|Makeup|DJ|Sound|Lighting'
      : has('marriage|wedding|reception|vivah')
      ? 'Venue|Catering|Decoration|Photography|Videography|Makeup|Mehe?ndi|Band|DJ|Lighting|Sound'
      : has('baby|naming|cradle|mundan')
      ? 'Venue|Catering|Decoration|Photography|Videography|Pandit|Makeup'
      : has('housewarming|griha|puja|pooja|religious')
      ? 'Catering|Decoration|Photography|Pandit|Tent|Flower'
      : has('corporate|conference|seminar|launch|meeting')
      ? 'Venue|Catering|Photography|Videography|Sound|Lighting|Stage|Anchor'
      : has('festival|cultural|exhibition|fair')
      ? 'Venue|Tent|Stage|Sound|Lighting|Decoration|Catering|Photography'
      : 'Venue|Catering|Decoration|Photography|Videography|Sound|Lighting|DJ';
  final pattern = RegExp(names, caseSensitive: false);
  return [
    for (final category in categories)
      if (pattern.hasMatch(category.name)) category,
  ];
}

class _CompareBar extends ConsumerWidget {
  const _CompareBar();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final chosen = ref.watch(compareProvider);
    if (chosen.isEmpty) return const SizedBox.shrink();
    return FloatingActionButton.extended(
      onPressed: () => context.push('/compare'),
      icon: const Icon(Icons.compare_arrows_rounded),
      label: Text('Compare ${chosen.length}'),
    );
  }
}

class _FilterSheet extends ConsumerStatefulWidget {
  const _FilterSheet({
    required this.event,
    required this.min,
    required this.max,
    required this.sort,
  });

  final int? event;
  final String? min;
  final String? max;
  final String sort;

  @override
  ConsumerState<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends ConsumerState<_FilterSheet> {
  final _form = GlobalKey<FormState>();
  late int? _event = widget.event;
  late String _sort = widget.sort;
  late final _min = TextEditingController(text: widget.min);
  late final _max = TextEditingController(text: widget.max);

  @override
  void dispose() {
    _min.dispose();
    _max.dispose();
    super.dispose();
  }

  String? _checkMax(String? value) {
    final problem = Validators.amount(value, optional: true, label: 'price');
    if (problem != null) return problem;
    final low = double.tryParse(_min.text);
    final high = double.tryParse(value ?? '');
    return low != null && high != null && high < low
        ? 'Must be more than the lowest price.'
        : null;
  }

  @override
  Widget build(BuildContext context) {
    final events = ref.watch(eventTypesProvider).value ?? const [];
    return Form(
      key: _form,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AppDropdown<String>(
            label: 'Sort by',
            value: _sort,
            options: ListingSearch.sorts,
            onChanged: (value) => setState(() => _sort = value!),
          ),
          AppDropdown<int>(
            label: 'Event type',
            value: _event ?? 0,
            options: {
              0: 'Any event',
              for (final event in events) event.id: event.name,
            },
            onChanged: (value) =>
                setState(() => _event = value == 0 ? null : value),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: AppField(
                  controller: _min,
                  label: 'Lowest price',
                  prefix: '₹ ',
                  keyboard: TextInputType.number,
                  formatters: AppField.money,
                  validator: (value) =>
                      Validators.amount(value, optional: true, label: 'price'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: AppField(
                  controller: _max,
                  label: 'Highest price',
                  prefix: '₹ ',
                  keyboard: TextInputType.number,
                  formatters: AppField.money,
                  validator: _checkMax,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          FilledButton(
            onPressed: () {
              if (!_form.currentState!.validate()) return;
              Navigator.pop(context, (
                _event,
                _min.text.isEmpty ? null : _min.text,
                _max.text.isEmpty ? null : _max.text,
                _sort,
              ));
            },
            child: const Text('Show results'),
          ),
          TextButton(
            onPressed: () =>
                Navigator.pop(context, (null, null, null, 'newest')),
            child: const Text('Clear filters'),
          ),
        ],
      ),
    );
  }
}
