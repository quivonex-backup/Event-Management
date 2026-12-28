import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/request.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';

/// How far an event request has come. Drawn on the dark header panel.
class StatusProgress extends StatelessWidget {
  const StatusProgress({super.key, required this.status});

  final String status;

  static const _steps = [
    ('Draft', ['DRAFT']),
    ('Asking suppliers', ['SUBMITTED', 'UNDER_REVIEW', 'SUPPLIERS_CONTACTED']),
    ('Confirmed', ['CONFIRMED']),
    ('Completed', ['COMPLETED']),
  ];

  @override
  Widget build(BuildContext context) {
    if (status == 'CANCELLED') return const SizedBox.shrink();
    final current = _steps.indexWhere((step) => step.$2.contains(status));
    return Semantics(
      label: 'Status: ${statusLook(status).$1}',
      excludeSemantics: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final (index, step) in _steps.indexed) ...[
            if (index > 0) const SizedBox(width: 6),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    height: 5,
                    decoration: BoxDecoration(
                      color: index <= current
                          ? context.colors.headerAccent
                          : Colors.white24,
                      borderRadius: BorderRadius.circular(3),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    step.$1,
                    style: context.text.labelSmall?.copyWith(
                      color: index == current ? Colors.white : Colors.white60,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class Timeline extends StatelessWidget {
  const Timeline({super.key, required this.entries});

  final List<TimelineEntry> entries;

  @override
  Widget build(BuildContext context) {
    if (entries.isEmpty) return const Text('Nothing has happened yet.');
    return Column(
      children: [
        for (final (index, entry) in entries.indexed)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  width: 24,
                  child: Column(
                    children: [
                      const SizedBox(height: 5),
                      Container(
                        width: 11,
                        height: 11,
                        decoration: BoxDecoration(
                          color: statusLook(entry.to).$2.of(context),
                          shape: BoxShape.circle,
                        ),
                      ),
                      if (index < entries.length - 1)
                        Expanded(
                          child: Container(
                            width: 2,
                            margin: const EdgeInsets.only(top: 4),
                            color: context.colors.line,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          statusLook(entry.to).$1,
                          style: context.text.titleSmall,
                        ),
                        if (entry.note.isNotEmpty) Text(entry.note),
                        Text(
                          dayTime(entry.createdAt),
                          style: context.text.bodySmall,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
