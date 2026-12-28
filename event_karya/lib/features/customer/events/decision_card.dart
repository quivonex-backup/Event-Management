import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/request.dart';
import '../../../shared/widgets/common.dart';
import '../../authentication/auth_controller.dart';

/// The first supplier answer that waits for this customer's decision.
final pendingDecisionProvider =
    FutureProvider.autoDispose<(RequestCard, RequestItem, RequestLead)?>((
      ref,
    ) async {
      ref.watch(topicProvider(Topic.requests));
      ref.watch(topicProvider(Topic.notifications));
      if (!ref.watch(authProvider.select((auth) => auth.isSignedIn))) {
        return null;
      }
      final repository = ref.watch(customerRepositoryProvider);
      final page = await repository.requests(status: 'SUPPLIERS_CONTACTED');
      for (final card in page.items.take(5)) {
        final request = await repository.request(card.id);
        for (final item in request.items) {
          if (item.waitingLead case final lead?) return (request, item, lead);
        }
      }
      return null;
    });

/// Asks for the decision on Home and in My events, as the website does on
/// every page.
class DecisionCard extends ConsumerWidget {
  const DecisionCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final waiting = ref.watch(pendingDecisionProvider).value;
    if (waiting == null) return const SizedBox.shrink();
    final (request, item, lead) = waiting;
    void open() => unawaited(context.push('/event/${request.id}'));
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: AppCard(
        color: context.scheme.primaryContainer,
        onTap: open,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              lead.quotedPrice == null
                  ? '${lead.businessName} accepted your request'
                  : '${lead.businessName} offers ${money(lead.quotedPrice)}',
              style: context.text.titleMedium,
            ),
            const SizedBox(height: 4),
            Text('${item.category.name} for your ${request.eventType.name}'),
            if (lead.decisionDeadline != null)
              Text(
                'Decide by ${dayTime(lead.decisionDeadline)}',
                style: context.text.bodySmall,
              ),
            const SizedBox(height: 12),
            FilledButton(onPressed: open, child: const Text('Read and decide')),
          ],
        ),
      ),
    );
  }
}
