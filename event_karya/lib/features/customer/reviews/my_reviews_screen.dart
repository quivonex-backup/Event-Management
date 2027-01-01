import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/engagement.dart';
import '../../../data/requests/support_requests.dart';
import '../../../shared/components/review_widgets.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';

class MyReviewsScreen extends ConsumerStatefulWidget {
  const MyReviewsScreen({super.key});

  @override
  ConsumerState<MyReviewsScreen> createState() => _MyReviewsScreenState();
}

class _MyReviewsScreenState extends ConsumerState<MyReviewsScreen> {
  List<ReviewToWrite> _open = const [];

  Future<void> _write(ReviewToWrite target) async {
    final review = await showAppSheet<Review>(
      context,
      title: 'Rate ${target.businessName}',
      builder: (_) => _ReviewForm(target: target),
    );
    if (review == null || !mounted) return;
    ref.changed(Topic.reviews);
    if (review.ticketId == null) {
      showToast(context, 'Thank you for your review.');
      return;
    }
    ref.changed(Topic.tickets);
    final open = await confirmDialog(
      context,
      title: 'We are sorry',
      message:
          'Our team will contact you about this. '
          'A support ticket has been created for you.',
      action: 'Open ticket',
    );
    if (open && mounted) await context.push('/ticket/${review.ticketId}');
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('My reviews')),
    body: PagedList<Review>(
      topic: Topic.reviews,
      load: (page) async {
        final (open, reviews) = await ref
            .read(customerRepositoryProvider)
            .reviews(page: page);
        if (mounted) setState(() => _open = open);
        return reviews;
      },
      header: _open.isEmpty
          ? null
          : Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
              child: Section(
                title: 'Waiting for your rating',
                top: 0,
                children: [
                  for (final target in _open)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: AppCard(
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    target.businessName,
                                    style: context.text.titleMedium,
                                  ),
                                  Text(
                                    '${target.service} for '
                                    '${target.eventType}, '
                                    '${day(target.eventDate)}',
                                    style: context.text.bodySmall,
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 12),
                            FilledButton(
                              onPressed: () => _write(target),
                              child: const Text('Rate'),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
      empty: _open.isEmpty
          ? const EmptyState(
              icon: Icons.star_outline_rounded,
              title: 'No reviews yet',
              message: 'You can rate your suppliers the day after your event.',
            )
          : const SizedBox.shrink(),
      item: (_, review) => ReviewCard(
        review: review,
        title: review.businessName,
        chips: [
          if (!review.delivered)
            const StatusChip.text('Not delivered', Tone.error),
        ],
      ),
    ),
  );
}

class _ReviewForm extends ConsumerStatefulWidget {
  const _ReviewForm({required this.target});

  final ReviewToWrite target;

  @override
  ConsumerState<_ReviewForm> createState() => _ReviewFormState();
}

class _ReviewFormState extends ConsumerState<_ReviewForm> with FormErrors {
  final _comment = TextEditingController();
  int _rating = 0;
  bool? _delivered;
  bool _tried = false;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() => _tried = true);
    if (_rating == 0 || _delivered == null) {
      validateForm();
      return;
    }
    late Review review;
    final sent = await submitForm(
      () async => review = await ref
          .read(customerRepositoryProvider)
          .writeReview(
            ReviewRequest(
              connectionId: widget.target.connectionId,
              rating: _rating,
              comment: _comment.text.trim(),
              delivered: _delivered!,
            ),
          ),
    );
    if (sent && mounted) Navigator.pop(context, review);
  }

  @override
  Widget build(BuildContext context) {
    final warn = context.text.bodySmall?.copyWith(color: context.scheme.error);
    return Form(
      key: formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (var star = 1; star <= 5; star++)
                IconButton(
                  tooltip: plural(star, 'star'),
                  iconSize: 38,
                  color: context.colors.star,
                  onPressed: () => setState(() => _rating = star),
                  icon: Icon(
                    star <= _rating
                        ? Icons.star_rounded
                        : Icons.star_outline_rounded,
                  ),
                ),
            ],
          ),
          if (_tried && _rating == 0)
            Text('Tap the stars.', textAlign: TextAlign.center, style: warn),
          const SizedBox(height: 14),
          Text('Was everything delivered?', style: context.text.titleSmall),
          const SizedBox(height: 8),
          SegmentedButton<bool>(
            emptySelectionAllowed: true,
            segments: const [
              ButtonSegment(value: true, label: Text('Yes')),
              ButtonSegment(value: false, label: Text('No')),
            ],
            selected: {?_delivered},
            onSelectionChanged: (value) =>
                setState(() => _delivered = value.firstOrNull),
          ),
          if (_tried && _delivered == null) Text('Choose one.', style: warn),
          const SizedBox(height: 18),
          AppField(
            controller: _comment,
            label: _delivered == false
                ? 'What went wrong?'
                : 'Your experience (optional)',
            lines: 4,
            maxLength: 2000,
            capital: TextCapitalization.sentences,
            error: errors['comment'],
            validator: (value) =>
                _delivered == false && (value ?? '').trim().isEmpty
                ? 'Please tell us what went wrong.'
                : null,
          ),
          ...formErrorView,
          BusyButton(label: 'Send review', onPressed: _send),
        ],
      ),
    );
  }
}
