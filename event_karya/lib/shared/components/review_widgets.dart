import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/engagement.dart';
import '../widgets/common.dart';

class ReviewSummaryCard extends StatelessWidget {
  const ReviewSummaryCard({super.key, required this.summary});

  final ReviewSummary summary;

  @override
  Widget build(BuildContext context) => AppCard(
    child: Row(
      children: [
        Column(
          children: [
            Text(
              summary.average?.toStringAsFixed(1) ?? '—',
              style: context.text.displaySmall,
            ),
            RatingStars(summary.average ?? 0),
            const SizedBox(height: 4),
            Text(
              plural(summary.count, 'review'),
              style: context.text.bodySmall,
            ),
          ],
        ),
        const SizedBox(width: 24),
        Expanded(
          child: Column(
            children: [
              for (final row in summary.stars.entries)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 2),
                  child: Row(
                    children: [
                      SizedBox(
                        width: 14,
                        child: Text(
                          '${row.key}',
                          style: context.text.labelMedium,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            value: summary.count == 0
                                ? 0
                                : row.value / summary.count,
                            minHeight: 7,
                            color: context.colors.star,
                            backgroundColor:
                                context.scheme.surfaceContainerHighest,
                          ),
                        ),
                      ),
                      SizedBox(
                        width: 32,
                        child: Text(
                          '${row.value}',
                          textAlign: TextAlign.end,
                          style: context.text.bodySmall,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    ),
  );
}

class ReviewCard extends StatelessWidget {
  const ReviewCard({
    super.key,
    required this.review,
    this.title,
    this.chips = const [],
    this.actions = const [],
  });

  final Review review;

  /// Defaults to the customer's name.
  final String? title;
  final List<Widget> chips;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => AppCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                title ??
                    (review.customerName.isEmpty
                        ? 'Customer'
                        : review.customerName),
                style: context.text.titleSmall,
              ),
            ),
            RatingStars(review.rating),
          ],
        ),
        const SizedBox(height: 2),
        Text(
          [
            review.service,
            review.eventType,
            day(review.createdAt),
          ].where((part) => part.isNotEmpty).join('  ·  '),
          style: context.text.bodySmall,
        ),
        if (chips.isNotEmpty) ...[
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 6, children: chips),
        ],
        if (review.comment.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text(review.comment),
        ],
        if (review.reply.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: context.scheme.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text("Supplier's reply", style: context.text.labelMedium),
                const SizedBox(height: 3),
                Text(review.reply),
              ],
            ),
          ),
        ],
        if (actions.isNotEmpty) ...[
          const SizedBox(height: 6),
          Wrap(spacing: 8, children: actions),
        ],
      ],
    ),
  );
}
