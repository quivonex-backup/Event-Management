import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import '../../data/models/admin.dart';
import '../../shared/components/device_actions.dart';
import '../../shared/components/trend_chart.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';

final _reportsProvider = FutureProvider.autoDispose(
  (ref) => ref.watch(adminRepositoryProvider).reports(),
);

/// Downloads a CSV and opens the share sheet to store or send it.
Future<void> _export(
  BuildContext context,
  WidgetRef ref,
  String path,
  JsonMap filters,
) => runAction(context, () async {
  final file = await ref.read(adminRepositoryProvider).export(path, filters);
  await shareBytes(file.name, file.bytes, mimeType: 'text/csv');
});

/// The backend describes its reports, so a new one appears by itself.
class ReportsScreen extends ConsumerWidget {
  const ReportsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Reports')),
    body: AsyncView(
      value: ref.watch(_reportsProvider),
      onRetry: () => ref.invalidate(_reportsProvider),
      builder: (reports) => RefreshPage(
        onRefresh: () => ref.refresh(_reportsProvider.future),
        children: [
          for (final report in reports)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: AppCard(
                onTap: () =>
                    unawaited(context.push('/admin/report/${report.key}')),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(report.title, style: context.text.titleMedium),
                          Text(
                            report.description,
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
        ],
      ),
    ),
  );
}

class ReportScreen extends ConsumerWidget {
  const ReportScreen({super.key, required this.reportKey});

  final String reportKey;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final reports = ref.watch(_reportsProvider);
    final report = reports.value
        ?.where((row) => row.key == reportKey)
        .firstOrNull;
    return Scaffold(
      appBar: AppBar(title: Text(report?.title ?? 'Report')),
      body: AsyncView(
        value: reports,
        onRetry: () => ref.invalidate(_reportsProvider),
        builder: (_) => report == null
            ? const EmptyState(
                icon: Icons.bar_chart_rounded,
                title: 'This report does not exist',
              )
            : _Report(report: report),
      ),
    );
  }
}

class _Report extends ConsumerStatefulWidget {
  const _Report({required this.report});

  final ReportInfo report;

  @override
  ConsumerState<_Report> createState() => _ReportState();
}

class _ReportState extends ConsumerState<_Report> {
  final JsonMap _filters = {};
  late Future<JsonMap> _data = _load();

  Future<JsonMap> _load() =>
      ref.read(adminRepositoryProvider).report(widget.report.path, _filters);

  void _set(String name, Object? value) => setState(() {
    _filters[name] = value;
    _data = _load();
  });

  DateTime? _day(String name) =>
      _filters[name] == null ? null : DateTime.parse('${_filters[name]}');

  Widget _filter(ReportFilter filter) {
    final value = _filters[filter.name];
    final label = humanize(filter.name);
    if (filter.type == 'date') {
      return DateField(
        label: label,
        value: value == null ? null : DateTime.parse('$value'),
        // The server refuses a range that ends before it starts.
        first: filter.name == 'date_to' ? _day('date_from') : null,
        last: filter.name == 'date_from'
            ? _day('date_to') ?? DateTime.now()
            : DateTime.now(),
        clearable: true,
        onChanged: (date) =>
            _set(filter.name, date == null ? null : apiDate(date)),
      );
    }
    final choices = filter.type == 'choice'
        ? filter.choices
        : const ['10', '25', '50', '100'];
    return AppDropdown<String>(
      label: label,
      value: value == null ? '' : '$value',
      options: {
        '': 'Standard',
        for (final choice in choices) choice: humanize(choice),
      },
      onChanged: (choice) => _set(
        filter.name,
        choice!.isEmpty
            ? null
            : filter.type == 'number'
            ? int.parse(choice)
            : choice,
      ),
    );
  }

  @override
  Widget build(BuildContext context) => RefreshPage(
    maxWidth: 1080,
    onRefresh: () async {
      setState(() => _data = _load());
      try {
        await _data;
      } on Exception {
        // The page itself shows the problem.
      }
    },
    children: [
      ColumnsWrap(
        children: [for (final filter in widget.report.filters) _filter(filter)],
      ),
      if (widget.report.exportPath != null)
        BusyButton(
          label: 'Export as CSV',
          icon: Icons.download_outlined,
          outlined: true,
          onPressed: () => _export(context, ref, widget.report.exportPath!, {
            for (final name in const ['date_from', 'date_to'])
              name: _filters[name],
          }),
        ),
      const SizedBox(height: 16),
      FutureBuilder(
        future: _data,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const LinearProgressIndicator();
          }
          if (snapshot.hasError) {
            return ErrorState(
              error: snapshot.error!,
              onRetry: () => setState(() => _data = _load()),
            );
          }
          return ReportView(data: snapshot.data!);
        },
      ),
    ],
  );
}

/// Draws any report by the shape of its data: single values as tiles, months
/// as charts, groups as bars and rows as cards.
class ReportView extends StatelessWidget {
  const ReportView({super.key, required this.data});

  final JsonMap data;

  static const _labels = {
    'rows': 'By period',
    'results': 'Suppliers',
    'by_month': 'By month',
    'open_by_admin': 'Open tickets by admin',
    'stars': 'By stars',
    'previous_period': 'Period before',
  };

  static const _moneyKeys = {
    'total_online',
    'total_manual',
    'online',
    'manual',
    'amount',
  };

  static String label(String key) =>
      _labels[key] ??
      humanize(
        key
            .replaceAll('__name', '')
            .replaceAll('_percent', ' %')
            .replaceAll('avg_', 'average_'),
      );

  /// `total` is money in the revenue report and a number elsewhere. The
  /// backend sends money as text.
  static String show(String key, Object? value) {
    if (value == null || value == '') return '—';
    if (_moneyKeys.contains(key) || (key == 'total' && value is String)) {
      return money(value);
    }
    if (value is num) {
      if (key.endsWith('_percent')) return '${_short(value)}%';
      if (key.endsWith('_hours')) return '${_short(value)} h';
      return value is int ? count(value) : _short(value);
    }
    if (value is bool) return value ? 'Yes' : 'No';
    final date = key.endsWith('_at') ? DateTime.tryParse('$value') : null;
    return date == null ? '$value' : dayTime(date);
  }

  static String _short(num value) =>
      value == value.roundToDouble() ? count(value) : value.toStringAsFixed(1);

  static bool _isNumber(Object? value) =>
      value is num || (value is String && double.tryParse(value) != null);

  @override
  Widget build(BuildContext context) {
    final tiles = <String, Object?>{};
    final sections = <Widget>[];
    void read(JsonMap source) {
      for (final entry in source.entries) {
        final value = entry.value;
        if (value is Map && entry.key == 'summary') {
          read(asMap(value));
        } else if (value is Map) {
          sections.add(_group(entry.key, asMap(value)));
        } else if (value is List) {
          sections.add(_rows(entry.key, asMaps(value)));
        } else {
          tiles[entry.key] = value;
        }
      }
    }

    read(data);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (tiles.isNotEmpty)
          ColumnsWrap(
            children: [
              for (final entry in tiles.entries)
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        show(entry.key, entry.value),
                        style: context.text.headlineSmall,
                      ),
                      Text(label(entry.key), style: context.text.bodySmall),
                    ],
                  ),
                ),
            ],
          ),
        ...sections,
      ],
    );
  }

  Widget _group(String key, JsonMap values) {
    final isRange = values.containsKey('date_from');
    return Section(
      title: label(key),
      children: [
        AppCard(
          child: isRange
              ? Column(
                  children: [
                    for (final entry in values.entries)
                      InfoRow(label(entry.key), show(entry.key, entry.value)),
                  ],
                )
              : ShareBars(
                  rows: {
                    for (final entry in values.entries)
                      if (_isNumber(entry.value) &&
                          !entry.key.endsWith('_percent'))
                        key == 'stars'
                                ? plural(int.parse(entry.key), 'star')
                                : statusLook(entry.key).$1:
                            values.number(entry.key) ?? 0,
                  },
                ),
        ),
      ],
    );
  }

  Widget _rows(String key, List<JsonMap> rows) {
    if (rows.isEmpty) {
      return Section(
        title: label(key),
        children: const [Text('Nothing in this period.')],
      );
    }
    final first = rows.first;
    final time = first.containsKey('month')
        ? 'month'
        : first.containsKey('period')
        ? 'period'
        : null;
    if (time != null) return _charts(key, rows, time);

    // One name and one number: bars. Anything richer: a card per row.
    final names = first.keys.where((k) => k.endsWith('name')).toList();
    final numbers = first.keys
        .where((k) => first[k] is num && !k.endsWith('_id'))
        .toList();
    if (names.length == 1 && numbers.length == 1 && first.length == 2) {
      return Section(
        title: label(key),
        children: [
          AppCard(
            child: ShareBars(
              rows: {
                for (final row in rows)
                  row.text(names.single): row.number(numbers.single) ?? 0,
              },
            ),
          ),
        ],
      );
    }
    return Section(
      title: label(key),
      children: [
        for (final row in rows)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: _RowCard(row: row),
          ),
      ],
    );
  }

  /// Values with different units get their own chart.
  Widget _charts(String key, List<JsonMap> rows, String time) {
    final all = rows.first.keys.where((k) => k != time).toList();
    final isMoney = all.any(_moneyKeys.contains);
    final groups = <String, List<String>>{
      if (isMoney)
        'Money': all.where(_moneyKeys.contains).toList()
      else
        'Numbers': [
          for (final k in all)
            if (!k.startsWith('average')) k,
        ],
      for (final k in all)
        if (k.startsWith('average')) label(k): [k],
    };
    return Section(
      title: label(key),
      children: [
        for (final group in groups.entries)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (group.value.length == 1) ...[
                    Text(label(group.value.single)),
                    const SizedBox(height: 12),
                  ],
                  TrendChart(
                    isMoney: group.key == 'Money',
                    labels: [
                      for (final row in rows)
                        row.text(time).length == 7
                            ? monthShort(row.text(time))
                            : row.text(time).substring(5),
                    ],
                    series: {
                      for (final k in group.value)
                        label(k): [for (final row in rows) row.number(k) ?? 0],
                    },
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class _RowCard extends StatelessWidget {
  const _RowCard({required this.row});

  final JsonMap row;

  @override
  Widget build(BuildContext context) {
    final supplier = row.integerOrNull('supplier_id');
    final title = [
      'business_name',
      'plan_name',
      'email',
    ].map(row.text).where((text) => text.isNotEmpty).firstOrNull;
    final values = row.entries.where(
      (entry) =>
          entry.key != 'tickets' &&
          !entry.key.endsWith('_id') &&
          entry.value != title,
    );
    return AppCard(
      onTap: supplier == null
          ? null
          : () => unawaited(context.push('/admin/supplier/$supplier')),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title ?? '', style: context.text.titleMedium),
          const SizedBox(height: 6),
          Wrap(
            spacing: 18,
            runSpacing: 6,
            children: [
              for (final entry in values)
                Text(
                  '${ReportView.label(entry.key)}: '
                  '${ReportView.show(entry.key, entry.value)}',
                  style: context.text.bodySmall,
                ),
            ],
          ),
          for (final ticket in asMaps(row['tickets']))
            TextButton(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () =>
                  unawaited(context.push('/ticket/${ticket.integer('id')}')),
              child: Text(
                'Ticket (${statusLook(ticket.text('status')).$1.toLowerCase()})',
              ),
            ),
        ],
      ),
    );
  }
}

class ExportsScreen extends ConsumerStatefulWidget {
  const ExportsScreen({super.key});

  @override
  ConsumerState<ExportsScreen> createState() => _ExportsScreenState();
}

class _ExportsScreenState extends ConsumerState<ExportsScreen> {
  /// Title, filter name and filter values of each export.
  static const _exports = <String, (String, String?, List<String>)>{
    'users': ('Users', 'role', ['CUSTOMER', 'SUPPLIER', 'ADMIN']),
    'suppliers': (
      'Suppliers',
      'status',
      ['PENDING', 'APPROVED', 'REJECTED', 'BLOCKED'],
    ),
    'payments': (
      'Payments',
      'status',
      ['CREATED', 'PAID', 'FAILED', 'EXPIRED'],
    ),
    'requests': (
      'Event requests',
      'status',
      [
        'SUBMITTED',
        'UNDER_REVIEW',
        'SUPPLIERS_CONTACTED',
        'CONFIRMED',
        'COMPLETED',
        'CANCELLED',
      ],
    ),
    'audit-logs': ('Activity', null, []),
  };

  String _kind = 'users';
  String _value = '';
  DateTime? _from;
  DateTime? _to;

  @override
  Widget build(BuildContext context) {
    final (_, filter, values) = _exports[_kind]!;
    return Scaffold(
      appBar: AppBar(title: const Text('Exports')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: PageWidth(
          max: 560,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'CSV files open in Excel. They hold personal details, so share '
                'them with care.',
              ),
              const SizedBox(height: 18),
              AppDropdown<String>(
                label: 'What to export',
                value: _kind,
                options: {
                  for (final entry in _exports.entries)
                    entry.key: entry.value.$1,
                },
                onChanged: (value) => setState(() {
                  _kind = value!;
                  _value = '';
                }),
              ),
              if (filter != null)
                AppDropdown<String>(
                  label: humanize(filter),
                  value: _value,
                  options: {
                    '': 'All',
                    for (final value in values) value: statusLook(value).$1,
                  },
                  onChanged: (value) => setState(() => _value = value!),
                ),
              Row(
                children: [
                  Expanded(
                    child: DateField(
                      label: 'From',
                      value: _from,
                      last: _to ?? DateTime.now(),
                      clearable: true,
                      onChanged: (value) => setState(() => _from = value),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DateField(
                      label: 'To',
                      value: _to,
                      first: _from,
                      last: DateTime.now(),
                      clearable: true,
                      onChanged: (value) => setState(() => _to = value),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              BusyButton(
                label: 'Download CSV',
                icon: Icons.download_outlined,
                onPressed: () =>
                    _export(context, ref, 'admin/exports/$_kind/', {
                      ?filter: _value,
                      'date_from': _from == null ? null : apiDate(_from!),
                      'date_to': _to == null ? null : apiDate(_to!),
                    }),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
