import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/request.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../authentication/auth_controller.dart';
import 'decision_card.dart';

class EventsScreen extends ConsumerStatefulWidget {
  const EventsScreen({super.key});

  @override
  ConsumerState<EventsScreen> createState() => _EventsScreenState();
}

class _EventsScreenState extends ConsumerState<EventsScreen> {
  String? _status;

  static const _tabs = {
    null: 'All',
    'DRAFT': 'Drafts',
    'SUPPLIERS_CONTACTED': 'Asking suppliers',
    'CONFIRMED': 'Confirmed',
    'COMPLETED': 'Completed',
    'CANCELLED': 'Cancelled',
  };

  @override
  Widget build(BuildContext context) {
    final signedIn = ref.watch(authProvider).isSignedIn;
    final repository = ref.watch(customerRepositoryProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('My events'),
        actions: const [BellButton()],
      ),
      body: !signedIn
          ? EmptyState(
              icon: Icons.event_note_outlined,
              title: 'Follow your events here',
              message: 'Sign in to see your plans, quotes and suppliers.',
              actionLabel: 'Sign in',
              onAction: () => context.push('/login?from=/events'),
            )
          : PagedList<RequestCard>(
              filters: _status,
              topic: Topic.requests,
              header: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  FilterChips<String?>(
                    options: _tabs,
                    selected: _status,
                    onSelected: (value) => setState(() => _status = value),
                  ),
                  const Padding(
                    padding: EdgeInsets.fromLTRB(16, 8, 16, 0),
                    child: DecisionCard(),
                  ),
                ],
              ),
              load: (page) => repository.requests(status: _status, page: page),
              empty: EmptyState(
                icon: Icons.celebration_outlined,
                title: _status == null ? 'No event yet' : 'Nothing here',
                message: _status == null
                    ? 'Plan your first event and get quotes from suppliers.'
                    : null,
                actionLabel: 'Plan an event',
                onAction: _status == null ? () => context.go('/plan') : null,
              ),
              item: (context, request) => AppCard(
                onTap: () => unawaited(context.push('/event/${request.id}')),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            request.eventType.name,
                            style: context.text.titleLarge,
                          ),
                        ),
                        StatusChip(request.status),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(dayLong(request.eventDate)),
                    const SizedBox(height: 2),
                    Text(
                      [
                        request.city.name,
                        plural(request.itemCount, 'service'),
                        if (request.guestCount != null)
                          plural(request.guestCount!, 'guest'),
                      ].join('  ·  '),
                      style: context.text.bodySmall,
                    ),
                  ],
                ),
              ),
            ),
    );
  }
}
