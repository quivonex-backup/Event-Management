import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/common.dart';
import '../../../data/models/listing.dart';
import '../../../data/models/listing_text.dart';
import '../../../data/models/package.dart';
import '../../../data/repositories/package_repository.dart';
import '../../../data/requests/package_requests.dart';
import '../../../shared/components/place_picker.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../../customer/customer_providers.dart';
import '../application/business_rows.dart';
import '../supplier_providers.dart';

/// Creates a draft, or changes a listing. Photos come on the next screen, so
/// a failed upload never creates the listing twice.
class ListingFormScreen extends ConsumerWidget {
  const ListingFormScreen({super.key, this.id});

  final int? id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(id == null ? 'New listing' : 'Edit listing')),
    body: id == null
        ? const _ListingForm()
        : AsyncView(
            value: ref.watch(myListingProvider(id!)),
            onRetry: () => ref.invalidate(myListingProvider(id!)),
            builder: (listing) => _ListingForm(listing: listing),
          ),
  );
}

/// Text controllers of one repeated row: a menu or a venue rate.
class _RowFields {
  _RowFields(String a, String b, String c)
    : first = TextEditingController(text: a),
      second = TextEditingController(text: b),
      third = TextEditingController(text: c);

  final TextEditingController first;
  final TextEditingController second;
  final TextEditingController third;

  void dispose() {
    first.dispose();
    second.dispose();
    third.dispose();
  }
}

class _ListingForm extends ConsumerStatefulWidget {
  const _ListingForm({this.listing});

  final ListingDetail? listing;

  @override
  ConsumerState<_ListingForm> createState() => _ListingFormState();
}

class _ListingFormState extends ConsumerState<_ListingForm> with FormErrors {
  late final _saved = ListingText.decode(widget.listing?.description ?? '');
  late Named? _category = widget.listing?.category;
  late String _unit = widget.listing?.priceUnit ?? 'PER_EVENT';
  late bool _allCities = widget.listing?.servesAllCities ?? false;
  late List<City> _cities = [...?widget.listing?.cities];
  late final Set<Named> _events = {...?widget.listing?.eventTypes};

  late final _title = TextEditingController(text: widget.listing?.title);
  late final _price = TextEditingController(text: widget.listing?.price);
  late final _description = TextEditingController(text: _saved.description);

  late final _venueType = TextEditingController(text: _saved.venue.type);
  late String _setting = _saved.venue.setting;
  late final _capacity = TextEditingController(text: _saved.venue.capacity);
  late final _address = TextEditingController(text: _saved.venue.address);
  late final _veg = TextEditingController(text: _saved.venue.veg);
  late final _nonVeg = TextEditingController(text: _saved.venue.nonVeg);
  late final _rental = TextEditingController(text: _saved.venue.rental);

  late final List<_RowFields> _menus = [
    for (final row in _saved.menus) _RowFields(row.name, row.price, row.items),
  ];
  late final List<_RowFields> _rates = [
    for (final row in _saved.locations)
      _RowFields(row.name, row.inside, row.outside),
  ];

  late bool _isPackage =
      widget.listing != null && packageServices(widget.listing!).isNotEmpty;
  late final List<BusinessRow> _services = [
    if (widget.listing != null)
      for (final row in packageServices(widget.listing!)) BusinessRow(row),
  ];

  /// The package price follows its rows until the supplier types another one.
  late String _lastTotal = widget.listing == null
      ? ''
      : _amount(businessTotal(_services));

  static String _amount(double value) => value == value.roundToDouble()
      ? value.toStringAsFixed(0)
      : value.toStringAsFixed(2);

  /// A package has no venue or menu form of its own.
  bool get _isVenue =>
      !_isPackage && _category != null && isVenueCategory(_category!.name);
  bool get _perPlate =>
      !_isPackage &&
      _category != null &&
      (_isVenue || isFoodCategory(_category!.name));

  @override
  void dispose() {
    for (final field in [
      _title,
      _price,
      _description,
      _venueType,
      _capacity,
      _address,
      _veg,
      _nonVeg,
      _rental,
    ]) {
      field.dispose();
    }
    for (final row in [..._menus, ..._rates]) {
      row.dispose();
    }
    for (final row in _services) {
      row.dispose();
    }
    super.dispose();
  }

  void _chooseCategory(Named? value) => setState(() {
    _category = value;
    if (_unit == 'PER_PLATE' && !_perPlate) _unit = 'PER_EVENT';
    if (_isVenue) {
      _allCities = false;
      if (_cities.length > 1) _cities = [_cities.first];
    }
  });

  void _chooseType(bool isPackage) => setState(() {
    _isPackage = isPackage;
    errors = const {};
    while (isPackage && _services.length < 2) {
      _services.add(BusinessRow());
    }
    if (isPackage) _unit = 'PER_PACKAGE';
    if (!isPackage && _unit == 'PER_PACKAGE') _unit = 'PER_EVENT';
  });

  /// The backend files a package under one category: the first of its rows
  /// that is in the list.
  Named? _packageCategory() {
    final categories = ref.read(categoriesProvider).value ?? <Category>[];
    for (final row in _services) {
      for (final category in categories) {
        if (category.name == row.category) return category;
      }
    }
    return null;
  }

  /// Fills in the price from the rows, as long as it was not typed by hand.
  void _followTotal() {
    if (!_isPackage) return;
    final total = _amount(businessTotal(_services));
    final typed = double.tryParse(_price.text);
    final last = double.tryParse(_lastTotal);
    if (_price.text.isEmpty || typed == last) {
      _price.text = total == '0' ? '' : total;
    }
    _lastTotal = total;
  }

  Future<void> _addCity() async {
    final city = await pickCity(context);
    if (city == null || !mounted) return;
    setState(() {
      if (_isVenue) {
        _cities = [city];
      } else if (!_cities.contains(city)) {
        _cities.add(city);
      }
      errors = {...errors}..remove('city_ids');
    });
  }

  Future<void> _save() async {
    if (_isPackage) _category = _packageCategory();
    // The fields show their own messages. These have no field.
    final chosen = {
      if (_category == null && _isPackage)
        'category_id': 'Choose at least one category from the list.',
      if (!_allCities && _cities.isEmpty)
        'city_ids': _isVenue
            ? 'Choose the city of this venue.'
            : 'Choose at least one city, or all cities.',
      if (!_allCities && _cities.length > Limits.citiesPerListing)
        'city_ids':
            'Choose up to ${Limits.citiesPerListing} cities, or all cities.',
    };
    if (chosen.isNotEmpty) {
      final valid = validateForm();
      setState(() => errors = chosen);
      showToast(
        context,
        valid ? chosen.values.first : 'Please check the marked fields.',
        error: true,
      );
      return;
    }
    late ListingDetail saved;
    final done = await submitForm(() async {
      saved = await ref
          .read(packageRepositoryProvider)
          .saveListing(
            PackageListingRequest(
              id: widget.listing?.id,
              categoryId: _category!.id,
              title: _title.text.trim(),
              price: _price.text.trim(),
              priceUnit: _unit,
              description: _text().encode(),
              eventTypeIds: [for (final event in _events) event.id],
              cityIds: [for (final city in _cities) city.id],
              servesAllCities: _allCities,
              services: [
                if (_isPackage)
                  for (final row in _services) row.value,
              ],
            ),
          );
    });
    if (!done || !mounted) return;
    ref.changed(Topic.listings);
    showToast(context, 'Listing saved as a draft.');
    final router = GoRouter.of(context);
    if (widget.listing != null) {
      router.pop();
    } else {
      router.pushReplacement('/supplier/listing/${saved.id}');
      await router.push('/supplier/listing/${saved.id}/media');
    }
  }

  /// Menus, venue details and package rows are sent inside the description.
  String? _checkDescription(String? value) {
    final problem = Validators.title(value, 'This text');
    if (problem != null) return problem;
    final text = _text().encode();
    final length = _isPackage
        ? PackageText.write(text, [
            for (final row in _services) row.value,
          ]).length
        : text.length;
    return length > Limits.listingText
        ? 'All texts of this listing together are '
              '${length - Limits.listingText} letters too long.'
        : null;
  }

  ListingText _text() => ListingText(
    description: _description.text.trim(),
    extraEvents: _saved.extraEvents,
    extraCities: _allCities ? const [] : _saved.extraCities,
    menus: [
      if (_perPlate)
        for (final row in _menus)
          ListingMenu(
            name: row.first.text.trim(),
            price: row.second.text.trim(),
            // One line, because the website reads it back line by line.
            items: row.third.text.trim().replaceAll(RegExp(r'\s*\n\s*'), ', '),
          ),
    ],
    locations: [
      for (final row in _rates)
        LocationRate(
          name: row.first.text.trim(),
          inside: row.second.text.trim(),
          outside: row.third.text.trim(),
        ),
    ],
    venue: !_isVenue
        ? const VenueDetails()
        : VenueDetails(
            type: _venueType.text.trim(),
            setting: _setting,
            capacity: _capacity.text.trim(),
            address: _address.text.trim().replaceAll(RegExp(r'\s*\n\s*'), ', '),
            veg: _veg.text.trim(),
            nonVeg: _nonVeg.text.trim(),
            rental: _unit == 'PER_EVENT' ? '' : _rental.text.trim(),
          ),
  );

  @override
  Widget build(BuildContext context) {
    final categories = ref.watch(categoriesProvider);
    final events = ref.watch(eventTypesProvider).value ?? const <Named>[];
    final units = {
      for (final unit in priceUnits.entries)
        if (unit.key != 'PER_PLATE' || _perPlate) unit.key: unit.value,
    };
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 40),
      child: PageWidth(
        max: 640,
        child: Form(
          key: formKey,
          onChanged: _followTotal,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (categories.hasError && !categories.isLoading) ...[
                Notice(
                  'Could not load the categories.',
                  tone: Tone.error,
                  actionLabel: 'Try again',
                  onAction: () => ref.invalidate(categoriesProvider),
                ),
                const SizedBox(height: 14),
              ],
              Text('What are you listing?', style: context.text.titleLarge),
              const SizedBox(height: 12),
              BusinessTypeSwitch(isPackage: _isPackage, onChanged: _chooseType),
              if (_isPackage) ...[
                BusinessRowsEditor(
                  isPackage: true,
                  showTypes: false,
                  rows: _services,
                  error: errors['category_id'] ?? errors['package_businesses'],
                  onType: _chooseType,
                  onChanged: () => setState(_followTotal),
                ),
                const SizedBox(height: 24),
                Text('The package', style: context.text.titleLarge),
                const SizedBox(height: 14),
              ] else
                AppDropdown<Named>(
                  label: 'Category',
                  value: _category,
                  options: {
                    for (final category in categories.value ?? <Category>[])
                      category: category.name,
                  },
                  error: errors['category_id'],
                  validator: (value) =>
                      value == null ? 'Choose the category.' : null,
                  onChanged: _chooseCategory,
                ),
              AppField(
                controller: _title,
                label: _isPackage
                    ? 'Package title'
                    : _isVenue
                    ? 'Venue name'
                    : 'Title',
                hint: _isPackage
                    ? 'Complete wedding package'
                    : _isVenue
                    ? 'Grand Garden Banquet Hall'
                    : 'Candid wedding photography',
                maxLength: 150,
                capital: TextCapitalization.words,
                error: errors['title'],
                validator: (value) =>
                    Validators.title(value, _isVenue ? 'Name' : 'Title'),
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: AppField(
                      controller: _price,
                      label: 'Price',
                      prefix: '₹ ',
                      keyboard: TextInputType.number,
                      formatters: AppField.money,
                      error: errors['price'],
                      validator: (value) =>
                          Validators.amount(value, label: 'price'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: AppDropdown<String>(
                      label: 'Price is',
                      value: _unit,
                      options: units,
                      error: errors['price_unit'],
                      onChanged: (value) => setState(() => _unit = value!),
                    ),
                  ),
                ],
              ),
              AppField(
                controller: _description,
                label: 'What the price includes',
                hint: 'Hours, team, equipment, extra charges',
                lines: 5,
                maxLength: 4000,
                capital: TextCapitalization.sentences,
                error: errors['description'],
                validator: _checkDescription,
              ),
              if (_isVenue) ..._venueFields(context),
              if (_perPlate) ..._menuFields(context),
              ..._cityFields(context),
              if (events.isNotEmpty) ...[
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: Text('Good for', style: context.text.titleLarge),
                    ),
                    TextButton(
                      onPressed: () => setState(
                        () => _events.length == events.length
                            ? _events.clear()
                            : _events.addAll(events),
                      ),
                      child: Text(
                        _events.length == events.length
                            ? 'Clear all'
                            : 'Select all',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    for (final event in events)
                      FilterChip(
                        label: Text(event.name),
                        selected: _events.contains(event),
                        onSelected: (on) => setState(
                          () => on ? _events.add(event) : _events.remove(event),
                        ),
                      ),
                  ],
                ),
              ],
              ..._rateFields(context),
              const SizedBox(height: 24),
              BusyButton(
                label: widget.listing == null
                    ? 'Save and add photos'
                    : 'Save changes',
                onPressed: _save,
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _venueFields(BuildContext context) {
    final types = ref.watch(venueTypesProvider).value ?? const [];
    AppField rate(TextEditingController field, String label) => AppField(
      controller: field,
      label: '$label (optional)',
      prefix: '₹ ',
      keyboard: TextInputType.number,
      formatters: AppField.money,
      validator: (value) =>
          Validators.amount(value, optional: true, label: 'rate'),
    );
    return [
      const SizedBox(height: 10),
      Text('Venue details', style: context.text.titleLarge),
      const SizedBox(height: 14),
      AppField(
        controller: _venueType,
        label: 'Venue type',
        hint: 'Banquet hall, lawn, resort',
        maxLength: 80,
        capital: TextCapitalization.sentences,
        validator: (value) => Validators.title(value, 'Venue type'),
        suffix: types.isEmpty
            ? null
            : IconButton(
                tooltip: 'Choose from the list',
                icon: const Icon(Icons.expand_more_rounded),
                onPressed: () async {
                  final type = await showChoiceSheet<String>(
                    context,
                    title: 'Venue type',
                    options: {for (final row in types) row.name: row.name},
                    selected: _venueType.text,
                  );
                  if (type != null) _venueType.text = type;
                },
              ),
      ),
      AppDropdown<String>(
        label: 'Setting',
        value: _setting.isEmpty ? null : _setting,
        options: const {
          'Indoor': 'Indoor',
          'Outdoor': 'Outdoor',
          'Indoor and outdoor': 'Indoor and outdoor',
        },
        validator: (value) => value == null ? 'Choose the setting.' : null,
        onChanged: (value) => setState(() => _setting = value!),
      ),
      AppField(
        controller: _capacity,
        label: 'Most guests',
        keyboard: TextInputType.number,
        formatters: AppField.digits(6),
        validator: (value) =>
            Validators.wholeNumber(value, min: 1, max: 100000),
      ),
      AppField(
        controller: _address,
        label: 'Address customers see',
        lines: 2,
        maxLength: 300,
        capital: TextCapitalization.sentences,
        validator: (value) => Validators.title(value, 'Address'),
      ),
      rate(_veg, ListingText.vegLabel),
      rate(_nonVeg, ListingText.nonVegLabel),
      if (_unit != 'PER_EVENT') rate(_rental, ListingText.rentalLabel),
    ];
  }

  List<Widget> _menuFields(BuildContext context) => [
    const SizedBox(height: 10),
    Text('Menus (optional)', style: context.text.titleLarge),
    const SizedBox(height: 10),
    for (final row in _menus)
      _RepeatCard(
        key: ObjectKey(row),
        onRemove: () => _remove(_menus, row),
        children: [
          AppField(
            controller: row.first,
            label: 'Menu name',
            maxLength: 120,
            capital: TextCapitalization.words,
            validator: (value) => Validators.title(value, 'Menu name'),
          ),
          AppField(
            controller: row.second,
            label: 'Price per plate',
            prefix: '₹ ',
            keyboard: TextInputType.number,
            formatters: AppField.money,
            validator: (value) => Validators.amount(value, label: 'price'),
          ),
          AppField(
            controller: row.third,
            label: 'Dishes (optional)',
            lines: 2,
            maxLength: 500,
            capital: TextCapitalization.sentences,
          ),
        ],
      ),
    OutlinedButton.icon(
      onPressed: () => setState(() => _menus.add(_RowFields('', '', ''))),
      icon: const Icon(Icons.add_rounded),
      label: const Text('Add a menu'),
    ),
  ];

  List<Widget> _rateFields(BuildContext context) => [
    const SizedBox(height: 20),
    Text('Other prices by venue (optional)', style: context.text.titleLarge),
    const SizedBox(height: 4),
    Text(
      'Only if you charge more or less at a certain venue.',
      style: context.text.bodySmall,
    ),
    const SizedBox(height: 10),
    for (final row in _rates)
      _RepeatCard(
        key: ObjectKey(row),
        onRemove: () => _remove(_rates, row),
        children: [
          AppField(
            controller: row.first,
            label: 'Venue or area',
            maxLength: 120,
            capital: TextCapitalization.words,
            validator: (value) => Validators.title(value, 'Venue or area'),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final (index, field) in [row.second, row.third].indexed) ...[
                if (index > 0) const SizedBox(width: 12),
                Expanded(
                  child: AppField(
                    controller: field,
                    label: index == 0 ? 'Inside' : 'Outside',
                    prefix: '₹ ',
                    keyboard: TextInputType.number,
                    formatters: AppField.money,
                    validator: (value) {
                      if (row.second.text.isEmpty && row.third.text.isEmpty) {
                        return 'Enter one of the two.';
                      }
                      return Validators.amount(
                        value,
                        optional: true,
                        label: 'rate',
                      );
                    },
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    OutlinedButton.icon(
      onPressed: () => setState(() => _rates.add(_RowFields('', '', ''))),
      icon: const Icon(Icons.add_rounded),
      label: const Text('Add a venue price'),
    ),
  ];

  void _remove(List<_RowFields> rows, _RowFields row) {
    setState(() => rows.remove(row));
    // The fields are still on screen until the next frame.
    WidgetsBinding.instance.addPostFrameCallback((_) => row.dispose());
  }

  List<Widget> _cityFields(BuildContext context) => [
    const SizedBox(height: 20),
    Text(_isVenue ? 'City' : 'Where you work', style: context.text.titleLarge),
    if (!_isVenue)
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('All cities in India'),
        value: _allCities,
        onChanged: (value) => setState(() {
          _allCities = value;
          errors = {...errors}..remove('city_ids');
        }),
      ),
    if (!_allCities) ...[
      const SizedBox(height: 6),
      Wrap(
        spacing: 8,
        runSpacing: 4,
        children: [
          for (final city in _cities)
            InputChip(
              label: Text(city.label),
              deleteButtonTooltipMessage: 'Remove ${city.name}',
              onDeleted: () => setState(() => _cities.remove(city)),
            ),
        ],
      ),
      if (errors['city_ids'] != null)
        Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Text(
            errors['city_ids']!,
            style: context.text.bodySmall?.copyWith(
              color: context.scheme.error,
            ),
          ),
        ),
      const SizedBox(height: 8),
      OutlinedButton.icon(
        onPressed: _addCity,
        icon: const Icon(Icons.add_location_alt_outlined, size: 20),
        label: Text(
          _isVenue && _cities.isNotEmpty ? 'Change city' : 'Add a city',
        ),
      ),
    ],
  ];
}

class _RepeatCard extends StatelessWidget {
  const _RepeatCard({
    super.key,
    required this.children,
    required this.onRemove,
  });

  final List<Widget> children;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...children,
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              onPressed: onRemove,
              icon: const Icon(Icons.delete_outline_rounded, size: 19),
              label: const Text('Remove'),
            ),
          ),
        ],
      ),
    ),
  );
}
