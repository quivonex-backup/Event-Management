import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/common.dart';
import '../../../data/models/package.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../../customer/customer_providers.dart';

/// The fields of one business: what it is, what it includes and its price.
class BusinessRow {
  BusinessRow([PackageService? saved])
    : category = saved?.category ?? '',
      unit = saved == null || saved.priceUnit.isEmpty
          ? 'PER_EVENT'
          : saved.priceUnit,
      details = TextEditingController(text: saved?.details),
      price = TextEditingController(text: saved?.price);

  String category;
  String unit;

  /// The supplier types a category that is not in the list.
  bool typed = false;
  final TextEditingController details;
  final TextEditingController price;

  bool get isEmpty =>
      category.trim().isEmpty &&
      details.text.trim().isEmpty &&
      price.text == '';

  PackageService get value => PackageService(
    category: category.trim(),
    details: details.text.trim(),
    price: price.text.trim(),
    priceUnit: unit,
  );

  void dispose() {
    details.dispose();
    price.dispose();
  }
}

/// The usual way each kind of service is priced.
String usualUnit(String category) {
  bool has(String words) =>
      RegExp(words, caseSensitive: false).hasMatch(category);
  if (has('cater|food|meal|tiffin')) return 'PER_PLATE';
  if (has('dj|band|sound|anchor|emcee')) return 'PER_HOUR';
  if (has('venue|hall|lawn|resort')) return 'PER_DAY';
  return 'PER_EVENT';
}

double businessTotal(Iterable<BusinessRow> rows) =>
    rows.fold(0, (sum, row) => sum + (double.tryParse(row.price.text) ?? 0));

/// Single business or package, then one card for every business.
class BusinessRowsEditor extends ConsumerWidget {
  const BusinessRowsEditor({
    super.key,
    required this.isPackage,
    required this.rows,
    required this.onType,
    required this.onChanged,
    this.showTypes = true,
    this.error,
  });

  final bool isPackage;

  /// Changed in place. [onChanged] follows every change.
  final List<BusinessRow> rows;
  final ValueChanged<bool> onType;
  final VoidCallback onChanged;
  final bool showTypes;
  final String? error;

  void _remove(BusinessRow row) {
    rows.remove(row);
    onChanged();
    // The fields are still on screen until the next frame.
    WidgetsBinding.instance.addPostFrameCallback((_) => row.dispose());
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(categoriesProvider).value ?? <Category>[];
    final shown = isPackage ? rows : rows.take(1);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (showTypes)
          BusinessTypeSwitch(isPackage: isPackage, onChanged: onType),
        for (final (index, row) in shown.indexed)
          Padding(
            key: ObjectKey(row),
            padding: const EdgeInsets.only(bottom: 12),
            child: _BusinessCard(
              title: isPackage ? 'Business ${index + 1}' : 'Your business',
              row: row,
              categories: [for (final category in categories) category.name],
              onChanged: onChanged,
              onRemove: isPackage && rows.length > 1
                  ? () => _remove(row)
                  : null,
            ),
          ),
        if (error != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Notice(error!, tone: Tone.error),
          ),
        if (isPackage) ...[
          OutlinedButton.icon(
            onPressed: () {
              rows.add(BusinessRow());
              onChanged();
            },
            icon: const Icon(Icons.add_rounded),
            label: const Text('Add another business'),
          ),
          const SizedBox(height: 12),
          ListenableBuilder(
            listenable: Listenable.merge([for (final row in rows) row.price]),
            builder: (context, _) => Row(
              children: [
                const Expanded(child: Text('Package total')),
                Text(
                  money(businessTotal(rows)),
                  style: context.text.titleLarge,
                ),
              ],
            ),
          ),
          if (rows.any((row) => row.unit == 'PER_PLATE'))
            Text(
              'Food counts here as one plate. Customers see it for their '
              'number of guests.',
              style: context.text.bodySmall,
            ),
        ],
      ],
    );
  }
}

class BusinessTypeSwitch extends StatelessWidget {
  const BusinessTypeSwitch({
    super.key,
    required this.isPackage,
    required this.onChanged,
  });

  final bool isPackage;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SegmentedButton<bool>(
          segments: const [
            ButtonSegment(value: false, label: Text('Single service')),
            ButtonSegment(value: true, label: Text('Package')),
          ],
          selected: {isPackage},
          onSelectionChanged: (value) => onChanged(value.first),
        ),
        const SizedBox(height: 8),
        Text(
          isPackage
              ? 'Several services that customers book together.'
              : 'One service with its own price.',
          style: context.text.bodySmall,
        ),
      ],
    ),
  );
}

class _BusinessCard extends StatelessWidget {
  const _BusinessCard({
    required this.title,
    required this.row,
    required this.categories,
    required this.onChanged,
    this.onRemove,
  });

  static const _other = 'other';

  final String title;
  final BusinessRow row;
  final List<String> categories;
  final VoidCallback onChanged;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final typed =
        row.typed ||
        (row.category.isNotEmpty &&
            categories.isNotEmpty &&
            !categories.contains(row.category));
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(title, style: context.text.titleMedium)),
              if (onRemove != null)
                IconButton(
                  tooltip: 'Remove $title',
                  onPressed: onRemove,
                  icon: const Icon(Icons.delete_outline_rounded, size: 21),
                ),
            ],
          ),
          const SizedBox(height: 10),
          AppDropdown<String>(
            label: 'Category',
            value: typed
                ? _other
                : row.category.isEmpty
                ? null
                : row.category,
            options: {
              for (final name in categories) name: name,
              _other: 'Other (type it)',
            },
            validator: (value) => value == null ? 'Choose the category.' : null,
            onChanged: (value) {
              row
                ..typed = value == _other
                ..category = value == _other ? '' : value!
                ..unit = usualUnit(value!);
              onChanged();
            },
          ),
          if (typed)
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: TextFormField(
                initialValue: row.category,
                maxLength: 100,
                autovalidateMode: AutovalidateMode.onUserInteractionIfError,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Name of the category',
                  counterText: '',
                ),
                validator: (value) => Validators.title(value, 'The category'),
                onChanged: (value) {
                  row
                    ..typed = true
                    ..category = value;
                },
              ),
            ),
          AppField(
            controller: row.details,
            label: 'What is included (optional)',
            hint: 'Hours, team, equipment, menu',
            lines: 2,
            maxLength: 1000,
            capital: TextCapitalization.sentences,
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: AppField(
                  controller: row.price,
                  label: 'Price',
                  prefix: '₹ ',
                  keyboard: TextInputType.number,
                  formatters: AppField.money,
                  validator: (value) =>
                      Validators.amount(value, label: 'price'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: AppDropdown<String>(
                  label: 'Price is',
                  value: row.unit,
                  options: priceUnits,
                  onChanged: (value) {
                    row.unit = value!;
                    onChanged();
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// The businesses of a listing or an application, to read.
class BusinessList extends StatelessWidget {
  const BusinessList({super.key, required this.services});

  final List<PackageService> services;

  @override
  Widget build(BuildContext context) => AppCard(
    padding: const EdgeInsets.symmetric(vertical: 4),
    child: Column(
      children: [
        for (final (index, service) in services.indexed) ...[
          if (index > 0) const Divider(indent: 16),
          ListTile(
            title: Text(service.category),
            subtitle: service.details.isEmpty ? null : Text(service.details),
            trailing: service.priceValue <= 0
                ? null
                : Text(
                    '${money(service.price)}\n'
                    '${priceUnit(service.priceUnit.isEmpty ? 'PER_EVENT' : service.priceUnit)}',
                    textAlign: TextAlign.end,
                    style: context.text.labelMedium,
                  ),
          ),
        ],
      ],
    ),
  );
}
