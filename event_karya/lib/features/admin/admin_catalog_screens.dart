import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/network/api_client.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import '../../core/utils/validators.dart';
import '../../data/models/admin.dart';
import '../../data/models/common.dart';
import '../../shared/components/device_actions.dart';
import '../../shared/components/place_picker.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../account/account_screens.dart';

enum _Parent { none, state, district, city }

/// What the backend offers for each kind of master data.
class _Kind {
  const _Kind(
    this.title,
    this.one, {
    this.parent = _Parent.none,
    this.hasDescription = false,
    this.hasIcon = false,
    this.hasCsv = false,
    this.isPaged = false,
    this.canDelete = true,
  });

  final String title;
  final String one;
  final _Parent parent;
  final bool hasDescription;
  final bool hasIcon;
  final bool hasCsv;

  /// Cities and pincodes are searched on the server, page by page.
  final bool isPaged;

  /// Districts and talukas can only be switched off.
  final bool canDelete;
}

const _kinds = {
  'categories': _Kind(
    'Service categories',
    'category',
    hasDescription: true,
    hasIcon: true,
  ),
  'event-types': _Kind('Event types', 'event type', hasIcon: true),
  'venue-types': _Kind('Venue types', 'venue type', hasIcon: true),
  'states': _Kind('States', 'state', hasCsv: true),
  'districts': _Kind(
    'Districts',
    'district',
    parent: _Parent.state,
    canDelete: false,
  ),
  'talukas': _Kind(
    'Talukas',
    'taluka',
    parent: _Parent.district,
    canDelete: false,
  ),
  'cities': _Kind(
    'Cities and villages',
    'city',
    parent: _Parent.state,
    hasCsv: true,
    isPaged: true,
  ),
  'pincodes': _Kind(
    'Pincodes',
    'pincode',
    parent: _Parent.city,
    hasCsv: true,
    isPaged: true,
  ),
};

class CatalogMenuScreen extends StatelessWidget {
  const CatalogMenuScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Categories and places')),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
      children: const [
        PageWidth(
          child: Column(
            children: [
              MenuCard(
                title: 'What customers choose',
                items: [
                  MenuItem(
                    Icons.category_outlined,
                    'Service categories',
                    '/admin/catalog/categories',
                  ),
                  MenuItem(
                    Icons.celebration_outlined,
                    'Event types',
                    '/admin/catalog/event-types',
                  ),
                  MenuItem(
                    Icons.location_city_outlined,
                    'Venue types',
                    '/admin/catalog/venue-types',
                  ),
                ],
              ),
              MenuCard(
                title: 'Places',
                items: [
                  MenuItem(
                    Icons.map_outlined,
                    'States',
                    '/admin/catalog/states',
                  ),
                  MenuItem(
                    Icons.layers_outlined,
                    'Districts',
                    '/admin/catalog/districts',
                  ),
                  MenuItem(
                    Icons.account_tree_outlined,
                    'Talukas',
                    '/admin/catalog/talukas',
                  ),
                  MenuItem(
                    Icons.holiday_village_outlined,
                    'Cities and villages',
                    '/admin/catalog/cities',
                  ),
                  MenuItem(
                    Icons.pin_drop_outlined,
                    'Pincodes',
                    '/admin/catalog/pincodes',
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

final _statesProvider = FutureProvider.autoDispose((ref) async {
  ref.watch(topicProvider(Topic.adminCatalog));
  final rows = await ref.watch(adminRepositoryProvider).catalogList('states');
  return [for (final row in rows) Named.fromJson(row)];
});

final _districtsProvider = FutureProvider.autoDispose.family((
  ref,
  int stateId,
) async {
  ref.watch(topicProvider(Topic.adminCatalog));
  final rows = await ref.watch(adminRepositoryProvider).catalogList(
    'districts',
    {'state_id': stateId},
  );
  return [for (final row in rows) Named.fromJson(row)];
});

class CatalogListScreen extends ConsumerStatefulWidget {
  const CatalogListScreen({super.key, required this.kind});

  final String kind;

  @override
  ConsumerState<CatalogListScreen> createState() => _CatalogListScreenState();
}

class _CatalogListScreenState extends ConsumerState<CatalogListScreen> {
  int? _state;
  int? _district;
  String _text = '';

  _Kind get _kind => _kinds[widget.kind]!;

  bool get _needsState =>
      _kind.parent == _Parent.state || _kind.parent == _Parent.district;

  Future<Paged<JsonMap>> _load(int page) async {
    final repository = ref.read(adminRepositoryProvider);
    if (_kind.isPaged) {
      final isPin = RegExp(r'^\d+$').hasMatch(_text);
      return repository.catalogSearch(widget.kind, {
        'state_id': _state,
        if (widget.kind == 'pincodes' && isPin)
          'pincode': _text
        else
          'search': _text,
      }, page);
    }
    final parent = switch (_kind.parent) {
      _Parent.state => {'state_id': ?_state},
      _Parent.district => {'state_id': ?_state, 'district_id': ?_district},
      _ => null,
    };
    final rows = await repository.catalogList(widget.kind, parent);
    final query = _text.toLowerCase();
    final found = [
      for (final row in rows)
        if (row.text('name').toLowerCase().contains(query)) row,
    ];
    return Paged(items: found, count: found.length, page: 1, totalPages: 1);
  }

  Future<void> _edit([JsonMap? row]) async {
    final saved = await showAppSheet<bool>(
      context,
      title: row == null ? 'New ${_kind.one}' : 'Edit ${_nameOf(row)}',
      builder: (_) => _RowForm(
        kindKey: widget.kind,
        kind: _kind,
        row: row,
        stateId: _state,
        districtId: _district,
      ),
    );
    if (saved == true) ref.changed(Topic.adminCatalog);
  }

  String _nameOf(JsonMap row) =>
      widget.kind == 'pincodes' ? row.text('pincode') : row.text('name');

  Future<void> _setActive(JsonMap row, {required bool active}) =>
      runAction(context, () async {
        final repository = ref.read(adminRepositoryProvider);
        final id = row.integer('id');
        await (_kind.canDelete
            ? repository.catalogSave(widget.kind, id, {'is_active': active})
            : repository.catalogAction(
                widget.kind,
                id,
                active ? 'reactivate' : 'deactivate',
              ));
        ref.changed(Topic.adminCatalog);
      }, success: active ? 'Shown again.' : 'Hidden from users.');

  Future<void> _delete(JsonMap row) async {
    final sure = await confirmDialog(
      context,
      title: 'Delete ${_nameOf(row)}?',
      message: 'It cannot be brought back.',
      action: 'Delete',
      danger: true,
    );
    if (!sure || !mounted) return;
    try {
      await ref
          .read(adminRepositoryProvider)
          .catalogAction(widget.kind, row.integer('id'), 'delete');
      if (mounted) showToast(context, 'Deleted.');
      ref.changed(Topic.adminCatalog);
    } on ApiException catch (error) {
      if (!mounted) return;
      if (error.statusCode != 409) {
        showToast(context, error.message, error: true);
        return;
      }
      final hide = await confirmDialog(
        context,
        title: '${_nameOf(row)} is in use',
        message: 'It cannot be deleted. You can hide it from users instead.',
        action: 'Hide it',
      );
      if (hide && mounted) await _setActive(row, active: false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_kinds.containsKey(widget.kind)) {
      return Scaffold(
        appBar: AppBar(),
        body: const EmptyState(
          icon: Icons.category_outlined,
          title: 'This list does not exist',
        ),
      );
    }
    final states = _needsState || _kind.isPaged
        ? ref.watch(_statesProvider).value ?? const <Named>[]
        : const <Named>[];
    final districts = _kind.parent == _Parent.district && _state != null
        ? ref.watch(_districtsProvider(_state!)).value ?? const <Named>[]
        : const <Named>[];
    // Talukas have no list for all of India.
    final waitsForParent =
        (_kind.parent == _Parent.district && _district == null) ||
        (widget.kind == 'districts' && _state == null);
    return Scaffold(
      appBar: AppBar(
        title: Text(_kind.title),
        actions: [
          if (_kind.hasCsv)
            IconButton(
              tooltip: 'Import CSV',
              onPressed: () async {
                await showAppSheet<void>(
                  context,
                  title: 'Import ${_kind.title.toLowerCase()}',
                  builder: (_) => _ImportForm(kind: widget.kind),
                );
                ref.changed(Topic.adminCatalog);
              },
              icon: const Icon(Icons.upload_file_outlined),
            ),
        ],
      ),
      body: PagedList<JsonMap>(
        filters: (_state, _district, _text),
        topic: Topic.adminCatalog,
        skeletonHeight: 64,
        header: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
          child: Column(
            children: [
              if (states.isNotEmpty)
                AppDropdown<int>(
                  label: 'State',
                  value: _state ?? 0,
                  options: {
                    0: waitsForParent ? 'Choose a state' : 'All states',
                    for (final state in states) state.id: state.name,
                  },
                  onChanged: (value) => setState(() {
                    _state = value == 0 ? null : value;
                    _district = null;
                  }),
                ),
              if (districts.isNotEmpty)
                AppDropdown<int>(
                  label: 'District',
                  value: _district,
                  options: {
                    for (final district in districts)
                      district.id: district.name,
                  },
                  onChanged: (value) => setState(() => _district = value),
                ),
              SearchField(
                hint: widget.kind == 'pincodes'
                    ? 'Pincode or area'
                    : 'Search by name',
                onChanged: (value) => setState(() => _text = value),
              ),
            ],
          ),
        ),
        load: (page) => waitsForParent
            ? Future.value(
                const Paged(items: [], count: 0, page: 1, totalPages: 1),
              )
            : _load(page),
        empty: EmptyState(
          icon: Icons.category_outlined,
          title: waitsForParent
              ? 'Choose a ${_state == null ? 'state' : 'district'} first'
              : 'Nothing here',
        ),
        item: (context, row) {
          final active = row.flagOrNull('is_active') ?? true;
          final details = widget.kind == 'pincodes'
              ? [row.text('area_name'), row.text('city'), row.text('state')]
              : [
                  row['state'] is Map
                      ? row.child('state').text('name')
                      : row.text('state'),
                  row['district'] is Map
                      ? row.child('district').text('name')
                      : row.text('district'),
                  row.text('code'),
                  row.text('description'),
                ];
          return AppCard(
            padding: const EdgeInsets.fromLTRB(16, 8, 4, 8),
            onTap: () => _edit(row),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _nameOf(row),
                        style: context.text.titleMedium?.copyWith(
                          color: active ? null : context.colors.muted,
                        ),
                      ),
                      if (details.any((text) => text.isNotEmpty))
                        Text(
                          details.where((text) => text.isNotEmpty).join(', '),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: context.text.bodySmall,
                        ),
                    ],
                  ),
                ),
                if (!active) const StatusChip.text('Hidden', Tone.neutral),
                PopupMenuButton<String>(
                  tooltip: 'Actions for ${_nameOf(row)}',
                  onSelected: (action) async => switch (action) {
                    'edit' => _edit(row),
                    'delete' => _delete(row),
                    _ => _setActive(row, active: !active),
                  },
                  itemBuilder: (_) => [
                    const PopupMenuItem(value: 'edit', child: Text('Edit')),
                    PopupMenuItem(
                      value: 'active',
                      child: Text(active ? 'Hide from users' : 'Show again'),
                    ),
                    if (_kind.canDelete)
                      const PopupMenuItem(
                        value: 'delete',
                        child: Text('Delete'),
                      ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
      floatingActionButton: waitsForParent
          ? null
          : FloatingActionButton.extended(
              onPressed: _edit,
              icon: const Icon(Icons.add_rounded),
              label: Text('Add ${_kind.one}'),
            ),
    );
  }
}

class _RowForm extends ConsumerStatefulWidget {
  const _RowForm({
    required this.kindKey,
    required this.kind,
    required this.row,
    required this.stateId,
    required this.districtId,
  });

  final String kindKey;
  final _Kind kind;
  final JsonMap? row;
  final int? stateId;
  final int? districtId;

  @override
  ConsumerState<_RowForm> createState() => _RowFormState();
}

class _RowFormState extends ConsumerState<_RowForm> with FormErrors {
  late final JsonMap _row = widget.row ?? {};
  late final _name = TextEditingController(text: _row.text('name'));
  late final _icon = TextEditingController(text: _row.text('icon'));
  late final _about = TextEditingController(text: _row.text('description'));
  late final _order = TextEditingController(
    text: '${_row.integer('sort_order')}',
  );
  late final _code = TextEditingController(
    text: _row.text(_isPincode ? 'pincode' : 'code'),
  );
  late final _gst = TextEditingController(text: _row.text('gst_code'));
  late final _area = TextEditingController(text: _row.text('area_name'));
  late int? _state = _row.integerOrNull('state_id') ?? widget.stateId;
  late City? _city = _row.integerOrNull('city_id') == null
      ? null
      : City(
          _row.integer('city_id'),
          _row.text('city'),
          stateId: _row.integer('state_id'),
          state: _row.text('state'),
        );

  bool get _isState => widget.kindKey == 'states';
  bool get _isPincode => widget.kindKey == 'pincodes';

  @override
  void dispose() {
    for (final field in [_name, _icon, _about, _order, _code, _gst, _area]) {
      field.dispose();
    }
    super.dispose();
  }

  JsonMap get _values => _isPincode
      ? {
          'code': _code.text,
          'city_id': _city?.id,
          'area_name': _area.text.trim(),
        }
      : {
          'name': _name.text.trim(),
          if (_isState) ...{
            'code': _code.text.trim().toUpperCase(),
            'gst_code': _gst.text,
          },
          if (widget.kind.parent == _Parent.state) 'state_id': _state,
          if (widget.kind.parent == _Parent.district)
            'district_id':
                _row.integerOrNull('district_id') ?? widget.districtId,
          if (widget.kind.hasIcon) ...{
            'icon': _icon.text.trim(),
            'sort_order': int.tryParse(_order.text) ?? 0,
          },
          if (widget.kind.hasDescription) 'description': _about.text.trim(),
        };

  Future<void> _save() async {
    if (_isPincode && _city == null) {
      setState(() => errors = {'city_id': 'Choose the city.'});
      return;
    }
    final done = await submitForm(
      () => ref
          .read(adminRepositoryProvider)
          .catalogSave(widget.kindKey, _row.integerOrNull('id'), _values),
    );
    if (done && mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final states = widget.kind.parent == _Parent.state
        ? ref.watch(_statesProvider).value ?? const <Named>[]
        : const <Named>[];
    return Form(
      key: formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_isPincode) ...[
            AppField(
              controller: _code,
              label: 'Pincode',
              keyboard: TextInputType.number,
              formatters: AppField.digits(6),
              error: errors['code'],
              validator: Validators.pincode,
            ),
            PickerField(
              label: 'City or village',
              value: _city?.label,
              icon: Icons.search_rounded,
              error: errors['city_id'],
              onTap: () async {
                final city = await pickCity(context);
                if (city != null) setState(() => _city = city);
              },
            ),
            AppField(
              controller: _area,
              label: 'Area (optional)',
              maxLength: 150,
              capital: TextCapitalization.words,
              error: errors['area_name'],
            ),
          ] else
            AppField(
              controller: _name,
              label: 'Name',
              maxLength: 100,
              capital: TextCapitalization.words,
              error: errors['name'],
              validator: (value) => Validators.required(value, 'Name'),
            ),
          if (states.isNotEmpty)
            AppDropdown<int>(
              label: 'State',
              value: _state,
              options: {for (final state in states) state.id: state.name},
              error: errors['state_id'],
              validator: (value) => value == null ? 'Choose the state.' : null,
              onChanged: (value) => setState(() => _state = value),
            ),
          if (_isState) ...[
            AppField(
              controller: _code,
              label: 'Short code',
              hint: 'MH',
              maxLength: 5,
              capital: TextCapitalization.characters,
              error: errors['code'],
              validator: (value) => Validators.required(value, 'Short code'),
            ),
            AppField(
              controller: _gst,
              label: 'GST code (optional)',
              hint: '27',
              keyboard: TextInputType.number,
              formatters: AppField.digits(2),
              error: errors['gst_code'],
              validator: (value) => (value ?? '').length == 1
                  ? 'Use the 2-digit GST state code.'
                  : null,
            ),
          ],
          if (widget.kind.hasDescription)
            AppField(
              controller: _about,
              label: 'Description (optional)',
              lines: 2,
              maxLength: 500,
              capital: TextCapitalization.sentences,
              error: errors['description'],
            ),
          if (widget.kind.hasIcon) ...[
            AppField(
              controller: _icon,
              label: 'Icon name (optional)',
              maxLength: 50,
              error: errors['icon'],
            ),
            AppField(
              controller: _order,
              label: 'Position in the list',
              keyboard: TextInputType.number,
              formatters: AppField.digits(4),
              error: errors['sort_order'],
            ),
          ],
          ...formErrorView,
          BusyButton(label: 'Save', onPressed: _save),
        ],
      ),
    );
  }
}

/// Checks the file on the server first, then imports the same file.
class _ImportForm extends ConsumerStatefulWidget {
  const _ImportForm({required this.kind});

  final String kind;

  @override
  ConsumerState<_ImportForm> createState() => _ImportFormState();
}

class _ImportFormState extends ConsumerState<_ImportForm> {
  UploadFile? _file;
  ImportResult? _check;
  ImportResult? _done;
  ApiException? _error;

  Future<void> _run({required bool dryRun}) async {
    setState(() {
      _error = null;
      if (dryRun) _check = null;
    });
    try {
      final result = await ref
          .read(adminRepositoryProvider)
          .importCsv(widget.kind, _file!, dryRun: dryRun);
      if (mounted) {
        setState(() => dryRun ? _check = result : _done = result);
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error);
    }
  }

  List<String> get _rowErrors => [
    for (final row in asMaps(_error?.raw['rows']))
      'Row ${row.integer('row')}: '
          '${row.child('errors').values.expand((e) => e is List ? e : [e]).join(' ')}',
  ];

  @override
  Widget build(BuildContext context) {
    if (_done != null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Notice(
            '${count(_done!.created)} new and ${count(_done!.updated)} updated.',
            title: 'Import finished',
            tone: Tone.success,
          ),
          const SizedBox(height: 14),
          FilledButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Close'),
          ),
        ],
      );
    }
    final rowErrors = _rowErrors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('Existing rows are updated, new ones are added.'),
        const SizedBox(height: 14),
        BusyButton(
          label: 'Download a sample file',
          icon: Icons.download_outlined,
          outlined: true,
          onPressed: () => runAction(context, () async {
            final file = await ref
                .read(adminRepositoryProvider)
                .csvSample(widget.kind);
            await shareBytes(file.name, file.bytes, mimeType: 'text/csv');
          }),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: () async {
            final file = await pickCsv(context);
            if (file == null || !mounted) return;
            setState(() => _file = file);
            await _run(dryRun: true);
          },
          icon: const Icon(Icons.attach_file_rounded, size: 20),
          label: Text(_file?.name ?? 'Choose a CSV file'),
        ),
        const SizedBox(height: 14),
        if (_error != null)
          Notice(
            [
              ...rowErrors.take(20),
              if (rowErrors.length > 20) '${rowErrors.length - 20} more',
              if (rowErrors.isEmpty) 'Correct the file and choose it again.',
            ].join('\n'),
            title: _error!.message,
            tone: Tone.error,
          )
        else if (_check != null) ...[
          Notice(
            '${count(_check!.created)} new and ${count(_check!.updated)} to '
            'update, out of ${count(_check!.total)} rows.',
            title: 'The file is fine',
            tone: Tone.success,
          ),
          const SizedBox(height: 14),
          BusyButton(label: 'Import now', onPressed: () => _run(dryRun: false)),
        ] else if (_file != null)
          const LinearProgressIndicator(),
      ],
    );
  }
}
