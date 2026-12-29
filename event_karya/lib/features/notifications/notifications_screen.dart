import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/engagement.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../authentication/auth_controller.dart';
import 'notification_links.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  bool _unreadOnly = false;

  static IconData _icon(String kind) => switch (kind.split('.').first) {
    'request' => Icons.event_note_outlined,
    'lead' => Icons.mark_email_unread_outlined,
    'listing' => Icons.storefront_outlined,
    'review' => Icons.star_outline_rounded,
    'ticket' => Icons.forum_outlined,
    'payment' || 'subscription' => Icons.workspace_premium_outlined,
    'supplier' => Icons.verified_user_outlined,
    'announcement' => Icons.campaign_outlined,
    _ => Icons.notifications_none_rounded,
  };

  static final _idRegex = RegExp(r'\s*#[0-9]+');

  static String _cleanText(String text) {
    return text.replaceAll(_idRegex, '').replaceAll(RegExp(r'\s+'), ' ').trim();
  }

  Future<void> _open(AppNotification item) async {
    final auth = ref.read(authProvider);
    if (!item.isRead) {
      unawaited(
        ref
            .read(inboxRepositoryProvider(auth.scope))
            .markRead([item.id])
            .then(
              (_) {
                if (mounted) ref.changed(Topic.notifications);
              },
              onError: (_) {
                // Stays unread; the next visit can mark it.
              },
            ),
      );
    }
    final link = notificationLink(auth.side, item.data, item.kind);
    if (link != null) {
      await context.push(link);
    } else {
      await showAppSheet<void>(
        context,
        title: _cleanText(item.title),
        builder: (context) => Text(_cleanText(item.body)),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final repository = ref.watch(inboxRepositoryProvider(auth.scope));
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          PopupMenuButton<String>(
            onSelected: (value) async {
              if (value == 'delete') {
                final sure = await confirmDialog(
                  context,
                  title: 'Delete all notifications?',
                  message: 'They cannot be brought back.',
                  action: 'Delete all',
                  danger: true,
                );
                if (!sure || !context.mounted) return;
              }
              await runAction(context, () async {
                await (value == 'read'
                    ? repository.markAllRead()
                    : repository.deleteAllNotifications());
                ref.changed(Topic.notifications);
              });
            },
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'read', child: Text('Mark all as read')),
              PopupMenuItem(value: 'delete', child: Text('Delete all')),
            ],
          ),
        ],
      ),
      body: PagedList<AppNotification>(
        filters: (_unreadOnly, auth.scope),
        topic: Topic.notifications,
        header: FilterChips<bool>(
          options: const {false: 'All', true: 'Unread'},
          selected: _unreadOnly,
          onSelected: (value) => setState(() => _unreadOnly = value),
        ),
        load: (page) =>
            repository.notifications(unreadOnly: _unreadOnly, page: page),
        empty: const EmptyState(
          icon: Icons.notifications_none_rounded,
          title: 'You are up to date',
          message: 'News about your requests and account shows up here.',
        ),
        item: (context, item) => Dismissible(
          key: ValueKey(item.id),
          direction: DismissDirection.endToStart,
          background: Container(
            alignment: Alignment.centerRight,
            padding: const EdgeInsets.only(right: 24),
            decoration: BoxDecoration(
              color: context.scheme.error.withValues(alpha: .14),
              borderRadius: BorderRadius.circular(AppTheme.radius),
            ),
            child: Icon(
              Icons.delete_outline_rounded,
              color: context.scheme.error,
            ),
          ),
          confirmDismiss: (_) => runAction(
            context,
            () => repository.deleteNotifications([item.id]),
          ),
          onDismissed: (_) => ref.changed(Topic.notifications),
          child: AppCard(
            onTap: () => _open(item),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  _icon(item.kind),
                  color: item.isRead
                      ? context.colors.muted
                      : context.scheme.primary,
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _cleanText(item.title),
                        style: context.text.titleSmall?.copyWith(
                          fontWeight: item.isRead
                              ? FontWeight.w500
                              : FontWeight.w700,
                        ),
                      ),
                      if (item.body.isNotEmpty) ...[
                        const SizedBox(height: 3),
                        Text(
                          _cleanText(item.body),
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: context.text.bodyMedium,
                        ),
                      ],
                      const SizedBox(height: 6),
                      Text(ago(item.createdAt), style: context.text.bodySmall),
                    ],
                  ),
                ),
                if (!item.isRead)
                  Semantics(
                    label: 'Unread',
                    child: Container(
                      width: 9,
                      height: 9,
                      margin: const EdgeInsets.only(left: 8, top: 5),
                      decoration: BoxDecoration(
                        color: context.scheme.primary,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
