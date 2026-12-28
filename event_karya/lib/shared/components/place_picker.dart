import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/utils/validators.dart';
import '../../data/models/common.dart';
import '../../data/repositories/catalog_repository.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';

/// Search sheet for one city or village. Returns null when closed.
Future<City?> pickCity(BuildContext context, {int? stateId}) =>
    showAppSheet<City>(
      context,
      title: 'Choose a city or village',
      builder: (_) => _CitySearch(stateId: stateId),
    );

class _CitySearch extends ConsumerStatefulWidget {
  const _CitySearch({this.stateId});

  final int? stateId;

  @override
  ConsumerState<_CitySearch> createState() => _CitySearchState();
}

class _CitySearchState extends ConsumerState<_CitySearch> {
  List<City>? _rows;
  Object? _error;
  String _query = '';

  @override
  void initState() {
    super.initState();
    unawaited(_load(''));
  }

  Future<void> _load(String text) async {
    setState(() {
      _query = text;
      _rows = null;
      _error = null;
    });
    try {
      final result = await ref
          .read(catalogRepositoryProvider)
          .searchCities(stateId: widget.stateId, text: text);
      if (mounted && text == _query) setState(() => _rows = result.items);
    } on ApiException catch (error) {
      if (mounted && text == _query) setState(() => _error = error);
    }
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    height: MediaQuery.sizeOf(context).height * .55,
    child: Column(
      children: [
        SearchField(hint: 'Type a name, for example Pune', onChanged: _load),
        const SizedBox(height: 8),
        Expanded(
          child: _error != null
              ? SingleChildScrollView(
                  child: ErrorState(
                    error: _error!,
                    onRetry: () => _load(_query),
                  ),
                )
              : _rows == null
              ? const Center(child: CircularProgressIndicator())
              : _rows!.isEmpty
              ? const Center(child: Text('No place found with this name.'))
              : ListView.builder(
                  itemCount: _rows!.length,
                  itemBuilder: (context, index) => ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                    leading: const Icon(Icons.location_on_outlined),
                    title: Text(_rows![index].name),
                    subtitle: Text(_rows![index].state),
                    onTap: () => Navigator.pop(context, _rows![index]),
                  ),
                ),
        ),
      ],
    ),
  );
}

/// Pincode, state, district, taluka and city in one block. A known pincode
/// fills the rest; everything can also be chosen by hand.
class PlaceFields extends ConsumerStatefulWidget {
  const PlaceFields({
    super.key,
    required this.city,
    required this.pincode,
    required this.onCity,
    this.pincodeLabel = 'Pincode',
    this.pincodeOptional = false,
    this.cityError,
    this.pincodeError,
  });

  final City? city;
  final TextEditingController pincode;
  final ValueChanged<City?> onCity;
  final String pincodeLabel;
  final bool pincodeOptional;
  final String? cityError;
  final String? pincodeError;

  @override
  ConsumerState<PlaceFields> createState() => _PlaceFieldsState();
}

class _PlaceFieldsState extends ConsumerState<PlaceFields> {
  Named? _state;
  Named? _district;
  Named? _taluka;
  List<Named> _states = const [];
  List<Named> _districts = const [];
  List<Named> _talukas = const [];
  List<Place> _matches = const [];
  String? _pinNote;
  bool _checking = false;

  CatalogRepository _catalog() => ref.read(catalogRepositoryProvider);

  @override
  void initState() {
    super.initState();
    final city = widget.city;
    if (city != null && city.stateId != 0) {
      _state = Named(city.stateId, city.state);
    }
    unawaited(_start());
  }

  Future<void> _start() async {
    try {
      final states = await _catalog().states();
      if (mounted) setState(() => _states = states);
    } on ApiException {
      // The city search below works without the state list.
    }
    if (_state != null) await _loadDistricts(_state!.id);
  }

  Future<void> _loadDistricts(int stateId) async {
    try {
      final rows = await _catalog().districts(stateId);
      if (mounted && _state?.id == stateId) setState(() => _districts = rows);
    } on ApiException {
      // Districts only narrow the search.
    }
  }

  Future<void> _loadTalukas(int districtId) async {
    try {
      final rows = await _catalog().talukas(districtId);
      if (mounted && _district?.id == districtId) {
        setState(() => _talukas = rows);
      }
    } on ApiException {
      // Same: optional narrowing.
    }
  }

  Future<void> _pincodeChanged(String value) async {
    setState(() {
      _matches = const [];
      _pinNote = null;
    });
    if (Validators.pincode(value) != null) return;
    setState(() => _checking = true);
    try {
      final places = await _catalog().placesForPincode(value);
      if (!mounted || widget.pincode.text != value) return;
      setState(() => _matches = places);
      if (places.isEmpty) {
        setState(
          () => _pinNote = 'We do not know this pincode yet. Choose the place.',
        );
      } else if (places.length == 1) {
        _usePlace(places.single);
      } else if (!places.any((place) => place.id == widget.city?.id)) {
        widget.onCity(null);
        setState(
          () => _pinNote = '${places.length} places share it. Choose yours.',
        );
      }
    } on ApiException {
      if (mounted) {
        setState(() => _pinNote = 'Could not check it. Choose the place.');
      }
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  void _usePlace(Place place) {
    setState(() {
      _state = place.state;
      _district = place.district;
      _taluka = place.taluka;
      _districts = const [];
      _talukas = const [];
    });
    unawaited(_loadDistricts(place.state.id));
    if (place.district != null) unawaited(_loadTalukas(place.district!.id));
    widget.onCity(place.city);
  }

  void _pickState(Named? value) {
    if (value == null || value == _state) return;
    setState(() {
      _state = value;
      _district = null;
      _taluka = null;
      _districts = const [];
      _talukas = const [];
    });
    widget.onCity(null);
    unawaited(_loadDistricts(value.id));
  }

  Future<void> _pickCity() async {
    if (_matches.length > 1) {
      final place = await showChoiceSheet<Place>(
        context,
        title: 'Places in ${widget.pincode.text}',
        options: {for (final place in _matches) place: place.name},
      );
      if (place != null) _usePlace(place);
      return;
    }
    if (_district != null) {
      final cities = <City>[];
      final loaded = await runAction(
        context,
        () async => cities.addAll(
          await _catalog().citiesByParent(
            districtId: _district!.id,
            talukaId: _taluka?.id,
          ),
        ),
      );
      if (!loaded || !mounted) return;
      if (cities.isNotEmpty) {
        final city = await showChoiceSheet<City>(
          context,
          title: 'Choose a city or village',
          options: {for (final city in cities) city: city.name},
          selected: widget.city,
        );
        if (city != null) widget.onCity(city);
        return;
      }
    }
    if (!mounted) return;
    final city = await pickCity(context, stateId: _state?.id);
    if (city == null) return;
    if (_state?.id != city.stateId) {
      setState(() => _state = Named(city.stateId, city.state));
      unawaited(_loadDistricts(city.stateId));
    }
    widget.onCity(city);
  }

  Map<Named, String> _options(List<Named> rows) => {
    for (final row in rows) row: row.name,
  };

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      AppField(
        controller: widget.pincode,
        label: widget.pincodeLabel,
        helper: _pinNote,
        error: widget.pincodeError,
        keyboard: TextInputType.number,
        formatters: AppField.digits(6),
        validator: (value) =>
            Validators.pincode(value, optional: widget.pincodeOptional),
        onChanged: _pincodeChanged,
        suffix: _checking
            ? const Padding(
                padding: EdgeInsets.all(14),
                child: SizedBox.square(
                  dimension: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              )
            : null,
      ),
      PickerField(
        label: 'State',
        value: _state?.name,
        onTap: () async => _pickState(
          await showChoiceSheet<Named>(
            context,
            title: 'Choose a state',
            options: _options(_states),
            selected: _state,
          ),
        ),
      ),
      if (_districts.isNotEmpty)
        PickerField(
          label: 'District (optional)',
          value: _district?.name,
          onTap: () async {
            final value = await showChoiceSheet<Named>(
              context,
              title: 'Choose a district',
              options: _options(_districts),
              selected: _district,
            );
            if (value == null || value == _district) return;
            setState(() {
              _district = value;
              _taluka = null;
              _talukas = const [];
            });
            widget.onCity(null);
            unawaited(_loadTalukas(value.id));
          },
        ),
      if (_talukas.isNotEmpty)
        PickerField(
          label: 'Taluka (optional)',
          value: _taluka?.name,
          onTap: () async {
            final value = await showChoiceSheet<Named>(
              context,
              title: 'Choose a taluka',
              options: _options(_talukas),
              selected: _taluka,
            );
            if (value == null || value == _taluka) return;
            setState(() => _taluka = value);
            widget.onCity(null);
          },
        ),
      PickerField(
        label: 'City or village',
        value: widget.city?.label,
        icon: Icons.search_rounded,
        error: widget.cityError,
        validator: (_) =>
            widget.city == null ? 'Choose the city or village.' : null,
        onTap: _pickCity,
      ),
    ],
  );
}
