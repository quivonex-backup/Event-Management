import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import '../../core/utils/validators.dart';
import '../../data/models/admin.dart';
import '../../data/models/engagement.dart';
import '../../data/requests/support_requests.dart';
import '../../shared/components/device_actions.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../authentication/auth_controller.dart';

const _attachmentTypes = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

final ticketProvider = FutureProvider.autoDispose.family<Ticket, int>((
  ref,
  id,
) {
  ref.watch(topicProvider(Topic.tickets));
  final scope = ref.watch(authProvider.select((auth) => auth.scope));
  return ref.watch(inboxRepositoryProvider(scope)).ticket(id);
});

/// One list for all roles. Admins get their inbox tabs and a search.
class TicketsScreen extends ConsumerStatefulWidget {
  const TicketsScreen({super.key});

  @override
  ConsumerState<TicketsScreen> createState() => _TicketsScreenState();
}

class _TicketsScreenState extends ConsumerState<TicketsScreen> {
  String _tab = '';
  String _search = '';

  static const _userTabs = {
    '': 'All',
    'OPEN': 'Open',
    'WAITING_FOR_USER': 'Waiting for me',
    'RESOLVED': 'Resolved',
    'CLOSED': 'Closed',
  };
  static const _adminTabs = {
    '': 'All',
    'OPEN': 'To answer',
    'MINE': 'Mine',
    'UNASSIGNED': 'Unassigned',
    'HIGH': 'High priority',
    'NOT_DELIVERED': 'Not delivered',
    'RESOLVED': 'Resolved',
    'CLOSED': 'Closed',
  };

  JsonMap _filters(AuthState auth) => {
    if (_search.isNotEmpty) 'search': _search,
    ...switch (_tab) {
      '' => const <String, dynamic>{},
      'MINE' => {'assigned_to_id': auth.user!.id, 'status': 'OPEN_ANY'},
      'UNASSIGNED' => {'unassigned': true, 'status': 'OPEN_ANY'},
      'HIGH' => {'priority': 'HIGH', 'status': 'OPEN_ANY'},
      'NOT_DELIVERED' => {'category': 'DELIVERY', 'status': 'OPEN_ANY'},
      final status => {'status': status},
    },
  };

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final isAdmin = auth.user?.isAdmin ?? false;
    final repository = ref.watch(inboxRepositoryProvider(auth.scope));
    return Scaffold(
      appBar: AppBar(title: Text(isAdmin ? 'Support tickets' : 'Help tickets')),
      floatingActionButton: isAdmin
          ? null
          : FloatingActionButton.extended(
              onPressed: () => context.push('/tickets/new'),
              icon: const Icon(Icons.add_rounded),
              label: const Text('New ticket'),
            ),
      body: PagedList<TicketCard>(
        filters: (_tab, _search, auth.scope),
        topic: Topic.tickets,
        header: Column(
          children: [
            if (isAdmin)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: SearchField(
                  hint: 'Subject or email',
                  onChanged: (value) => setState(() => _search = value),
                ),
              ),
            FilterChips<String>(
              options: isAdmin ? _adminTabs : _userTabs,
              selected: _tab,
              onSelected: (value) => setState(() => _tab = value),
            ),
          ],
        ),
        load: (page) => repository.tickets(filters: _filters(auth), page: page),
        empty: EmptyState(
          icon: Icons.forum_outlined,
          title: 'No tickets here',
          message: isAdmin
              ? 'Messages from customers and suppliers show up here.'
              : 'Have a question or a problem? Write to our team.',
        ),
        item: (context, ticket) => AppCard(
          onTap: () => unawaited(context.push('/ticket/${ticket.id}')),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(ticket.subject, style: context.text.titleMedium),
              const SizedBox(height: 4),
              Text(
                [
                  TicketCard.categories[ticket.category] ?? ticket.category,
                  if (isAdmin) ticket.userEmail,
                  ago(ticket.lastMessageAt ?? ticket.createdAt),
                ].join('  ·  '),
                style: context.text.bodySmall,
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  StatusChip(ticket.status),
                  if (isAdmin && ticket.priority == 'HIGH')
                    const StatusChip('HIGH'),
                  if (isAdmin && ticket.assignedToEmail == null)
                    const StatusChip.text('Unassigned', Tone.warning),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class NewTicketScreen extends ConsumerStatefulWidget {
  const NewTicketScreen({super.key, this.requestId, this.category});

  final int? requestId;
  final String? category;

  @override
  ConsumerState<NewTicketScreen> createState() => _NewTicketScreenState();
}

class _NewTicketScreenState extends ConsumerState<NewTicketScreen>
    with FormErrors {
  final _subject = TextEditingController();
  final _message = TextEditingController();
  late String? _category =
      widget.category ?? (widget.requestId == null ? null : 'REQUEST');
  UploadFile? _file;

  static const _hints = {
    'REQUEST': 'Tell us your event date, city and what you need help with.',
    'LISTING': 'Give the business name and describe what happened.',
    'PAYMENT':
        'Give the payment date and reference. Leave out card numbers and PINs.',
    'ACCOUNT': 'Describe the problem. Leave out passwords and codes.',
    'DELIVERY': 'Tell us which service was not delivered as agreed.',
  };

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final router = GoRouter.of(context);
    final scope = ref.read(authProvider).scope;
    late Ticket ticket;
    final sent = await submitForm(
      () async => ticket = await ref
          .read(inboxRepositoryProvider(scope))
          .createTicket(
            TicketRequest(
              subject: _subject.text.trim(),
              category: _category!,
              message: _message.text.trim(),
              requestId: widget.requestId,
            ),
            file: _file,
          ),
    );
    if (!sent) return;
    ref.changed(Topic.tickets);
    unawaited(router.pushReplacement('/ticket/${ticket.id}'));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('New ticket')),
    body: SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: PageWidth(
        max: 560,
        child: Form(
          key: formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (widget.requestId != null) ...[
                const Notice('This ticket is about your event.'),
                const SizedBox(height: 16),
              ],
              AppDropdown<String>(
                label: 'What is it about?',
                value: _category,
                options: TicketCard.categories,
                error: errors['category'],
                validator: (value) => value == null ? 'Choose a topic.' : null,
                onChanged: (value) => setState(() => _category = value),
              ),
              AppField(
                controller: _subject,
                label: 'Subject',
                maxLength: 150,
                capital: TextCapitalization.sentences,
                error: errors['subject'],
                validator: (value) => Validators.title(value, 'A subject'),
              ),
              AppField(
                controller: _message,
                label: 'Message',
                helper: _hints[_category],
                lines: 5,
                maxLength: 5000,
                capital: TextCapitalization.sentences,
                error: errors['message'],
                validator: (value) => Validators.title(value, 'A message'),
              ),
              _AttachmentPicker(
                file: _file,
                onChanged: (file) => setState(() => _file = file),
              ),
              const SizedBox(height: 16),
              BusyButton(label: 'Send', onPressed: _send),
            ],
          ),
        ),
      ),
    ),
  );
}

class _AttachmentPicker extends StatelessWidget {
  const _AttachmentPicker({required this.file, required this.onChanged});

  final UploadFile? file;
  final ValueChanged<UploadFile?> onChanged;

  @override
  Widget build(BuildContext context) => file != null
      ? InputChip(
          avatar: const Icon(Icons.attach_file_rounded, size: 18),
          label: Text('${file!.name} (${fileSize(file!.size)})'),
          onDeleted: () => onChanged(null),
        )
      : Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () async {
              final picked = await pickDocument(
                context,
                extensions: _attachmentTypes,
                maxBytes: Limits.documentBytes,
              );
              if (picked != null) onChanged(picked);
            },
            icon: const Icon(Icons.attach_file_rounded),
            label: const Text('Attach a file (optional)'),
          ),
        );
}

class TicketScreen extends ConsumerWidget {
  const TicketScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final ticket = ref.watch(ticketProvider(id));
    final auth = ref.watch(authProvider);
    final isAdmin = auth.user?.isAdmin ?? false;
    final data = ticket.value;
    return Scaffold(
      appBar: AppBar(
        title: Text(data?.subject ?? 'Ticket'),
        actions: [
          if (data != null && isAdmin) _AdminTicketMenu(ticket: data),
          if (data != null && !isAdmin && !data.isClosed)
            TextButton(
              onPressed: () async {
                final sure = await confirmDialog(
                  context,
                  title: 'Is your problem solved?',
                  message: 'A closed ticket cannot be opened again.',
                  action: 'Close ticket',
                );
                if (!sure || !context.mounted) return;
                await runAction(context, () async {
                  await ref
                      .read(inboxRepositoryProvider(auth.scope))
                      .closeTicket(id);
                  ref.changed(Topic.tickets);
                }, success: 'Ticket closed.');
              },
              child: const Text('Close'),
            ),
        ],
      ),
      body: AsyncView(
        value: ticket,
        onRetry: () => ref.invalidate(ticketProvider(id)),
        builder: (ticket) => Column(
          children: [
            Expanded(
              child: RefreshIndicator(
                onRefresh: () => ref.refresh(ticketProvider(id).future),
                child: ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    PageWidth(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          _TicketHeader(ticket: ticket, isAdmin: isAdmin),
                          const SizedBox(height: 16),
                          for (final message in ticket.messages)
                            _Bubble(
                              message: message,
                              mine: message.isStaff == isAdmin,
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (ticket.isClosed)
              SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Text(
                    isAdmin
                        ? 'This ticket is closed.'
                        : 'This ticket is closed. Open a new one if you '
                              'still need help.',
                    textAlign: TextAlign.center,
                    style: context.text.bodySmall,
                  ),
                ),
              )
            else
              _ReplyBar(ticketId: id, scope: auth.scope),
          ],
        ),
      ),
    );
  }
}

class _TicketHeader extends StatelessWidget {
  const _TicketHeader({required this.ticket, required this.isAdmin});

  final Ticket ticket;
  final bool isAdmin;

  @override
  Widget build(BuildContext context) => AppCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(ticket.subject, style: context.text.titleLarge),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            StatusChip(ticket.status),
            StatusChip.text(
              TicketCard.categories[ticket.category] ?? ticket.category,
              Tone.neutral,
            ),
            if (isAdmin && ticket.priority == 'HIGH') const StatusChip('HIGH'),
          ],
        ),
        if (isAdmin) ...[
          const SizedBox(height: 8),
          InfoRow('From', '${ticket.userEmail} (${humanize(ticket.role)})'),
          InfoRow('Phone', ticket.userPhone),
          InfoRow('Assigned to', ticket.assignedToEmail ?? 'Nobody yet'),
        ],
        if (ticket.requestId != null)
          TextButton.icon(
            style: TextButton.styleFrom(padding: EdgeInsets.zero),
            onPressed: isAdmin
                ? () => context.push('/admin/request/${ticket.requestId}')
                : null,
            icon: const Icon(Icons.event_note_outlined, size: 19),
            label: const Text('View Event'),
          ),
      ],
    ),
  );
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message, required this.mine});

  final TicketMessage message;
  final bool mine;

  @override
  Widget build(BuildContext context) => Align(
    alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
    child: Container(
      constraints: BoxConstraints(
        maxWidth: MediaQuery.sizeOf(context).width.clamp(0, 760) * .8,
      ),
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: mine
            ? context.scheme.primaryContainer
            : context.scheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(16).copyWith(
          bottomRight: mine ? const Radius.circular(4) : null,
          bottomLeft: mine ? null : const Radius.circular(4),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!mine)
            Padding(
              padding: const EdgeInsets.only(bottom: 3),
              child: Text(message.author, style: context.text.labelMedium),
            ),
          SelectableText(message.text),
          if (message.attachmentUrl != null) ...[
            const SizedBox(height: 8),
            if (message.isImage)
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: SizedBox(
                  height: 160,
                  child: AppImage(
                    url: message.attachmentUrl,
                    cacheKey: message.attachmentPath,
                    fallback: const Icon(Icons.broken_image_outlined),
                  ),
                ),
              ),
            TextButton.icon(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () =>
                  openUri(context, Uri.parse(message.attachmentUrl!)),
              icon: const Icon(Icons.attach_file_rounded, size: 18),
              label: Text(message.attachmentName),
            ),
          ],
          const SizedBox(height: 4),
          Text(ago(message.createdAt), style: context.text.labelSmall),
        ],
      ),
    ),
  );
}

class _ReplyBar extends ConsumerStatefulWidget {
  const _ReplyBar({required this.ticketId, required this.scope});

  final int ticketId;
  final String scope;

  @override
  ConsumerState<_ReplyBar> createState() => _ReplyBarState();
}

class _ReplyBarState extends ConsumerState<_ReplyBar> {
  final _text = TextEditingController();
  UploadFile? _file;
  bool _busy = false;
  bool _missing = false;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _text.text.trim();
    if (_busy) return;
    if (text.isEmpty) {
      setState(() => _missing = true);
      return;
    }
    setState(() => _busy = true);
    final sent = await runAction(context, () async {
      await ref
          .read(inboxRepositoryProvider(widget.scope))
          .reply(widget.ticketId, text, file: _file);
      ref.changed(Topic.tickets);
    });
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (sent) {
        _text.clear();
        _file = null;
      }
    });
  }

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: context.scheme.surface,
      border: Border(top: BorderSide(color: context.colors.line)),
    ),
    child: SafeArea(
      top: false,
      child: PageWidth(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(4, 8, 8, 8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (_file != null)
                Padding(
                  padding: const EdgeInsets.only(left: 12, bottom: 6),
                  child: InputChip(
                    label: Text(_file!.name),
                    onDeleted: () => setState(() => _file = null),
                  ),
                ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  IconButton(
                    tooltip: 'Attach a file',
                    onPressed: () async {
                      final file = await pickDocument(
                        context,
                        extensions: _attachmentTypes,
                        maxBytes: Limits.documentBytes,
                      );
                      if (file != null && mounted) setState(() => _file = file);
                    },
                    icon: const Icon(Icons.attach_file_rounded),
                  ),
                  Expanded(
                    child: TextField(
                      controller: _text,
                      minLines: 1,
                      maxLines: 5,
                      maxLength: 5000,
                      textCapitalization: TextCapitalization.sentences,
                      onChanged: (_) {
                        if (_missing) setState(() => _missing = false);
                      },
                      decoration: InputDecoration(
                        hintText: 'Write a reply',
                        errorText: _missing ? 'Write a message first.' : null,
                        counterText: '',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    tooltip: 'Send',
                    onPressed: _busy ? null : _send,
                    icon: _busy
                        ? const SizedBox.square(
                            dimension: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.send_rounded),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _AdminTicketMenu extends ConsumerWidget {
  const _AdminTicketMenu({required this.ticket});

  final Ticket ticket;

  @override
  Widget build(BuildContext context, WidgetRef ref) => PopupMenuButton<String>(
    tooltip: 'Manage ticket',
    itemBuilder: (_) => [
      const PopupMenuItem(value: 'assign', child: Text('Assign to')),
      const PopupMenuItem(value: 'priority', child: Text('Set priority')),
      if (!ticket.isClosed)
        const PopupMenuItem(value: 'status', child: Text('Change status')),
      const PopupMenuItem(value: 'user', child: Text('Open user')),
    ],
    onSelected: (value) async {
      final repository = ref.read(adminRepositoryProvider);
      switch (value) {
        case 'user':
          if (ticket.userId != null) {
            unawaited(context.push('/admin/user/${ticket.userId}'));
          }
        case 'assign':
          final chosen = await pickAdmin(context, ref, ticket.assignedToId);
          if (chosen == null || !context.mounted) return;
          await runAction(context, () async {
            await repository.assignTicket(
              ticket.id,
              adminId: chosen == 0 ? null : chosen,
            );
            ref.changed(Topic.tickets);
          }, success: 'Ticket assigned.');
        case 'priority':
          final priority = await showChoiceSheet<String>(
            context,
            title: 'Priority',
            options: const {'LOW': 'Low', 'NORMAL': 'Normal', 'HIGH': 'High'},
            selected: ticket.priority,
          );
          if (priority == null || !context.mounted) return;
          await runAction(context, () async {
            await repository.assignTicket(
              ticket.id,
              adminId: ticket.assignedToId,
              priority: priority,
            );
            ref.changed(Topic.tickets);
          }, success: 'Priority changed.');
        case 'status':
          final status = await showChoiceSheet<String>(
            context,
            title: 'New status',
            options: {
              for (final status in const [
                'OPEN',
                'IN_PROGRESS',
                'WAITING_FOR_USER',
                'RESOLVED',
                'CLOSED',
              ])
                if (status != ticket.status) status: statusLook(status).$1,
            },
          );
          if (status == null || !context.mounted) return;
          final done = await showTextSheet(
            context,
            title: statusLook(status).$1,
            label: 'Note for the user (optional)',
            action: 'Change status',
            required: false,
            onSubmit: (note) =>
                repository.changeTicketStatus(ticket.id, status, note),
          );
          if (done) ref.changed(Topic.tickets);
      }
    },
  );
}

/// Asks which admin takes over. Returns 0 for "nobody", null when closed.
Future<int?> pickAdmin(
  BuildContext context,
  WidgetRef ref,
  int? selected,
) async {
  final admins = <AdminUser>[];
  final loaded = await runAction(
    context,
    () async => admins.addAll(await ref.read(adminRepositoryProvider).admins()),
  );
  if (!loaded || !context.mounted) return null;
  return showChoiceSheet<int>(
    context,
    title: 'Assign to',
    options: {
      0: 'Nobody',
      for (final admin in admins)
        admin.id: admin.name.isEmpty
            ? admin.email
            : '${admin.name} (${admin.email})',
    },
    selected: selected ?? 0,
  );
}
