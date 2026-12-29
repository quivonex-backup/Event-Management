import 'dart:math';

import 'package:fl_chart/fl_chart.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';

/// Grouped bars per period, with a legend and a tap tooltip.
class TrendChart extends StatelessWidget {
  const TrendChart({
    super.key,
    required this.labels,
    required this.series,
    this.isMoney = false,
    this.height = 210,
    this.colorOffset = 0,
  });

  final List<String> labels;

  /// Series name to one value per label.
  final Map<String, List<double>> series;
  final bool isMoney;
  final double height;
  final int colorOffset;

  String _text(double value) => isMoney ? money(value) : count(value);

  @override
  Widget build(BuildContext context) {
    final colors = context.colors.chart;
    Color colorOf(int index) => colors[(index + colorOffset) % colors.length];
    final names = series.keys.toList();
    final highest = series.values.expand((v) => v).fold<double>(0, max);
    final step = _niceStep(highest);
    final top = max(step, (highest / step).ceil() * step);
    final skip = (labels.length / 7).ceil();
    final small = context.text.bodySmall?.copyWith(fontSize: 11);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (names.length > 1) ...[
          Wrap(
            spacing: 16,
            runSpacing: 6,
            children: [
              for (final (index, name) in names.indexed)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        color: colorOf(index),
                        borderRadius: BorderRadius.circular(3),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(name, style: context.text.bodySmall),
                  ],
                ),
            ],
          ),
          const SizedBox(height: 16),
        ],
        Semantics(
          label: [
            for (final name in names)
              '$name: ${[for (final (i, label) in labels.indexed) '$label ${_text(series[name]![i])}'].join(', ')}',
          ].join('. '),
          child: SizedBox(
            height: height,
            child: LayoutBuilder(
              builder: (context, box) {
                final slot = (box.maxWidth - 44) / max(1, labels.length);
                final width = (slot * .66 / names.length).clamp(3.0, 18.0);
                return BarChart(
                  BarChartData(
                    maxY: top.toDouble(),
                    minY: 0,
                    borderData: FlBorderData(show: false),
                    gridData: FlGridData(
                      drawVerticalLine: false,
                      horizontalInterval: step.toDouble(),
                      getDrawingHorizontalLine: (_) =>
                          FlLine(color: context.colors.line, strokeWidth: 1),
                    ),
                    titlesData: FlTitlesData(
                      topTitles: const AxisTitles(),
                      rightTitles: const AxisTitles(),
                      leftTitles: AxisTitles(
                        sideTitles: SideTitles(
                          showTitles: true,
                          reservedSize: 44,
                          interval: step.toDouble(),
                          getTitlesWidget: (value, _) => Text(
                            isMoney ? moneyShort(value) : count(value),
                            style: small,
                          ),
                        ),
                      ),
                      bottomTitles: AxisTitles(
                        sideTitles: SideTitles(
                          showTitles: true,
                          reservedSize: 26,
                          getTitlesWidget: (value, _) {
                            final index = value.toInt();
                            return index >= labels.length || index % skip != 0
                                ? const SizedBox.shrink()
                                : Padding(
                                    padding: const EdgeInsets.only(top: 8),
                                    child: Text(labels[index], style: small),
                                  );
                          },
                        ),
                      ),
                    ),
                    barTouchData: BarTouchData(
                      touchTooltipData: BarTouchTooltipData(
                        fitInsideHorizontally: true,
                        fitInsideVertically: true,
                        getTooltipColor: (_) => context.scheme.inverseSurface,
                        getTooltipItem: (group, _, rod, index) =>
                            BarTooltipItem(
                              '${labels[group.x]}\n${names[index]}: '
                              '${_text(rod.toY)}',
                              TextStyle(
                                color: context.scheme.onInverseSurface,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                      ),
                    ),
                    barGroups: [
                      for (var i = 0; i < labels.length; i++)
                        BarChartGroupData(
                          x: i,
                          barsSpace: 2,
                          barRods: [
                            for (final (index, name) in names.indexed)
                              BarChartRodData(
                                toY: series[name]![i],
                                color: colorOf(index),
                                width: width,
                                borderRadius: const BorderRadius.vertical(
                                  top: Radius.circular(4),
                                ),
                              ),
                          ],
                        ),
                    ],
                  ),
                );
              },
            ),
          ),
        ),
      ],
    );
  }

  /// A round grid step giving at most five lines, never below one.
  static num _niceStep(double highest) {
    if (highest <= 4) return 1;
    final rough = highest / 4;
    final base = pow(10, (log(rough) / ln10).floor());
    for (final factor in [1, 2, 5, 10]) {
      if (base * factor >= rough) return max(1, base * factor);
    }
    return base * 10;
  }
}

/// A labelled bar per row, for "how many of each" lists.
class ShareBars extends StatelessWidget {
  const ShareBars({super.key, required this.rows, this.format = count});

  final Map<String, num> rows;
  final String Function(num value) format;

  @override
  Widget build(BuildContext context) {
    final highest = rows.values.fold<num>(0, max);
    return Column(
      children: [
        for (final row in rows.entries)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 7),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(row.key, style: context.text.bodyMedium),
                    ),
                    Text(format(row.value), style: context.text.labelLarge),
                  ],
                ),
                const SizedBox(height: 6),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: highest == 0 ? 0 : row.value / highest,
                    minHeight: 8,
                    color: context.colors.chart.first,
                    backgroundColor: context.scheme.surfaceContainerHighest,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
