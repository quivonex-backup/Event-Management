import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../data/models/engagement.dart';
import '../../../shared/components/review_widgets.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';

class SupplierReviewsScreen extends ConsumerStatefulWidget {
  const SupplierReviewsScreen({super.key});

  @override
  ConsumerState<SupplierReviewsScreen> createState() =>
      _SupplierReviewsScreenState();
}

class _SupplierReviewsScreenState extends ConsumerState<SupplierReviewsScreen> {
  int? _rating;
  ReviewSummary? _summary;

  Future<void> _reply(Review review) async {
    final done = await showTextSheet(
      context,
      title: review.reply.isEmpty ? 'Reply in public' : 'Edit your reply',
      message: 'Everyone who opens your listing can read it.',
      label: 'Your reply',
      action: 'Post reply',
      initial: review.reply,
      maxLength: 1000,
      onSubmit: (text) =>
          ref.read(supplierRepositoryProvider).replyToReview(review.id, text),
    );
    if (done) ref.changed(Topic.reviews);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Reviews')),
    body: PagedList<Review>(
      filters: _rating,
      topic: Topic.reviews,
      load: (page) async {
        final (summary, reviews) = await ref
            .read(supplierRepositoryProvider)
            .reviews(rating: _rating, page: page);
        if (mounted) setState(() => _summary = summary);
        return reviews;
      },
      header: Column(
        children: [
          if (_summary != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
              child: ReviewSummaryCard(summary: _summary!),
            ),
          FilterChips<int?>(
            options: const {
              null: 'All',
              5: '5 stars',
              4: '4 stars',
              3: '3 stars',
              2: '2 stars',
              1: '1 star',
            },
            selected: _rating,
            onSelected: (value) => setState(() => _rating = value),
          ),
        ],
      ),
      empty: const EmptyState(
        icon: Icons.star_outline_rounded,
        title: 'No review here',
        message: 'Customers can rate you after their event.',
      ),
      item: (_, review) => ReviewCard(
        review: review,
        chips: [
          if (review.isHidden)
            const StatusChip.text('Hidden by our team', Tone.neutral),
          if (!review.delivered)
            const StatusChip.text('Not delivered', Tone.error),
        ],
        actions: [
          TextButton(
            onPressed: () => _reply(review),
            child: Text(review.reply.isEmpty ? 'Reply' : 'Edit reply'),
          ),
        ],
      ),
    ),
  );
}
