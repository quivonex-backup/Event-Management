import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_config.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/validators.dart';
import '../../data/models/account.dart';
import '../../data/models/common.dart';
import '../../data/requests/account_requests.dart';
import '../../data/requests/support_requests.dart';
import '../../shared/components/app_shell.dart';
import '../../shared/components/device_actions.dart';
import '../../shared/components/place_picker.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../authentication/auth_controller.dart';

final customerProfileProvider = FutureProvider.autoDispose<CustomerProfile>((
  ref,
) {
  ref.watch(topicProvider(Topic.account));
  return ref.watch(authRepositoryProvider).customerProfile();
});

class MenuItem {
  const MenuItem(this.icon, this.title, this.path, {this.subtitle, this.badge});

  final IconData icon;
  final String title;
  final String path;
  final String? subtitle;
  final int? badge;
}

/// A titled card of links.
class MenuCard extends StatelessWidget {
  const MenuCard({super.key, required this.title, required this.items});

  final String title;
  final List<MenuItem> items;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 22),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text(title, style: context.text.titleSmall),
        ),
        Card(
          child: Column(
            children: [
              for (final (index, item) in items.indexed) ...[
                if (index > 0) const Divider(indent: 56),
                ListTile(
                  leading: Icon(item.icon),
                  title: Text(item.title),
                  subtitle: item.subtitle == null ? null : Text(item.subtitle!),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if ((item.badge ?? 0) > 0)
                        Badge(label: Text('${item.badge}')),
                      const SizedBox(width: 6),
                      const Icon(Icons.chevron_right_rounded, size: 21),
                    ],
                  ),
                  onTap: () => unawaited(context.push(item.path)),
                ),
              ],
            ],
          ),
        ),
      ],
    ),
  );
}

/// Name, photo and email on the brand panel.
class AccountHeader extends StatelessWidget {
  const AccountHeader({super.key, required this.user, this.caption});

  final AppUser user;
  final String? caption;

  @override
  Widget build(BuildContext context) => HeaderPanel(
    child: Row(
      children: [
        Avatar(
          name: user.displayName,
          url: user.photoUrl,
          cacheKey: user.photoPath,
          radius: 30,
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                user.displayName,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: context.text.titleLarge?.copyWith(color: Colors.white),
              ),
              Text(
                caption ?? user.email,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: context.text.bodyMedium?.copyWith(color: Colors.white70),
              ),
            ],
          ),
        ),
        IconButton(
          tooltip: 'Edit profile',
          onPressed: () => unawaited(context.push('/profile')),
          icon: const Icon(Icons.edit_outlined),
        ),
      ],
    ),
  );
}

const commonLinks = [
  MenuItem(Icons.tune_rounded, 'Settings', '/settings'),
  MenuItem(Icons.support_agent_rounded, 'Contact us', '/contact'),
  MenuItem(Icons.info_outline_rounded, 'About', '/about'),
  MenuItem(Icons.privacy_tip_outlined, 'Privacy Policy', '/legal/privacy'),
  MenuItem(Icons.gavel_rounded, 'Terms and Conditions', '/legal/terms'),
];

class SignOutButton extends ConsumerWidget {
  const SignOutButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Padding(
    padding: const EdgeInsets.only(top: 24),
    child: BusyButton(
      label: 'Sign out',
      icon: Icons.logout_rounded,
      outlined: true,
      onPressed: () async {
        final sure = await confirmDialog(
          context,
          title: 'Sign out?',
          message: 'Your cart stays on this phone.',
          action: 'Sign out',
        );
        if (sure) await ref.read(authProvider.notifier).logout();
      },
    ),
  );
}

class CustomerAccountScreen extends ConsumerWidget {
  const CustomerAccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Account'),
        actions: const [BellButton()],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          PageWidth(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (user == null)
                  const _GuestPanel()
                else ...[
                  AccountHeader(user: user),
                  if (!user.isVerified) ...[
                    const SizedBox(height: 12),
                    Notice(
                      'Verify your email to keep your account safe.',
                      tone: Tone.warning,
                      actionLabel: 'Verify now',
                      onAction: () => context.push('/verify-email'),
                    ),
                  ],
                  const SizedBox(height: 12),
                  const _BusinessCard(),
                  const MenuCard(
                    title: 'My events',
                    items: [
                      MenuItem(
                        Icons.favorite_outline_rounded,
                        'Shortlist',
                        '/shortlist',
                      ),
                      MenuItem(
                        Icons.star_outline_rounded,
                        'My reviews',
                        '/reviews',
                      ),
                      MenuItem(
                        Icons.forum_outlined,
                        'Help tickets',
                        '/tickets',
                      ),
                    ],
                  ),
                ],
                MenuCard(
                  title: 'For your celebration',
                  items: [
                    const MenuItem(
                      Icons.lightbulb_outline_rounded,
                      'Wedding ideas',
                      '/ideas',
                    ),
                    const MenuItem(
                      Icons.mail_outline_rounded,
                      'Invitation cards',
                      '/invitations',
                    ),
                    if (user == null)
                      const MenuItem(
                        Icons.storefront_outlined,
                        'Plans for suppliers',
                        '/plans',
                      ),
                  ],
                ),
                const MenuCard(title: 'Event Karya', items: commonLinks),
                if (user != null) const SignOutButton(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _GuestPanel extends StatelessWidget {
  const _GuestPanel();

  @override
  Widget build(BuildContext context) => HeaderPanel(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Plan with an account',
          style: context.text.headlineSmall?.copyWith(color: Colors.white),
        ),
        const SizedBox(height: 6),
        const Text('Send your plan to suppliers and follow every answer.'),
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: context.colors.headerEnd,
                ),
                onPressed: () => context.push('/login'),
                child: const Text('Sign in'),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: OutlinedButton(
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white54),
                ),
                onPressed: () => context.push('/register'),
                child: const Text('Register'),
              ),
            ),
          ],
        ),
      ],
    ),
  );
}

/// Apply as a supplier, or switch to the supplier side.
class _BusinessCard extends ConsumerWidget {
  const _BusinessCard();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isSupplier = ref.watch(authProvider).user?.isSupplier ?? false;
    return AppCard(
      onTap: () => isSupplier
          ? ref.read(authProvider.notifier).switchView(supplier: true)
          : unawaited(context.push('/become-supplier')),
      child: Row(
        children: [
          Icon(Icons.storefront_outlined, color: context.scheme.primary),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isSupplier ? 'Switch to my business' : 'Become a supplier',
                  style: context.text.titleMedium,
                ),
                Text(
                  isSupplier
                      ? 'Leads, listings and your plan'
                      : 'Offer your services to people planning events',
                  style: context.text.bodySmall,
                ),
              ],
            ),
          ),
          const Icon(Icons.arrow_forward_rounded, size: 20),
        ],
      ),
    );
  }
}

/// Personal details for every role, and the event planning details that only
/// customers and suppliers have.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    if (user == null) return const Scaffold();
    return Scaffold(
      appBar: AppBar(title: const Text('My profile')),
      body: user.isAdmin
          ? _ProfileForm(user: user)
          : AsyncView(
              value: ref.watch(customerProfileProvider),
              onRetry: () => ref.invalidate(customerProfileProvider),
              builder: (profile) => _ProfileForm(user: user, profile: profile),
            ),
    );
  }
}

class _ProfileForm extends ConsumerStatefulWidget {
  const _ProfileForm({required this.user, this.profile});

  final AppUser user;
  final CustomerProfile? profile;

  @override
  ConsumerState<_ProfileForm> createState() => _ProfileFormState();
}

class _ProfileFormState extends ConsumerState<_ProfileForm> with FormErrors {
  late final _first = TextEditingController(text: widget.user.firstName);
  late final _last = TextEditingController(text: widget.user.lastName);
  late final _phone = TextEditingController(text: widget.user.phone);
  late final _pincode = TextEditingController(text: widget.profile?.pincode);
  late final _address = TextEditingController(text: widget.profile?.address);
  late City? _city = switch (widget.profile) {
    CustomerProfile(cityId: final int id, :final city, :final stateId?) => City(
      id,
      city,
      stateId: stateId,
      state: widget.profile!.state,
    ),
    _ => null,
  };

  @override
  void dispose() {
    for (final field in [_first, _last, _phone, _pincode, _address]) {
      field.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final saved = await submitForm(() async {
      final repository = ref.read(authRepositoryProvider);
      final user = await repository.updateMe(
        firstName: _first.text.trim(),
        lastName: _last.text.trim(),
        phone: _phone.text.replaceAll(RegExp(r'[\s-]'), ''),
      );
      if (widget.profile != null) {
        await repository.updateCustomerProfile(
          CustomerProfileRequest(
            fullName: '${_first.text.trim()} ${_last.text.trim()}'.trim(),
            cityId: _city?.id,
            pincode: _pincode.text,
            address: _address.text.trim(),
          ),
        );
      }
      ref.read(authProvider.notifier).setUser(user);
      ref.changed(Topic.account);
    });
    if (saved && mounted) showToast(context, 'Profile saved.');
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    padding: const EdgeInsets.fromLTRB(20, 20, 20, 40),
    child: PageWidth(
      max: 560,
      child: Form(
        key: formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const _PhotoEditor(),
            const SizedBox(height: 24),
            if (widget.profile != null) ...[
              ListenableBuilder(
                listenable: Listenable.merge([
                  _first,
                  _phone,
                  _pincode,
                  _address,
                ]),
                builder: (_, _) => _CompletionCard(
                  fields: {
                    'Name': _first.text.trim().isNotEmpty,
                    'Phone': _phone.text.trim().isNotEmpty,
                    'Email': widget.user.email.isNotEmpty,
                    'State': _city != null,
                    'City': _city != null,
                    'Pincode': _pincode.text.length == 6,
                    'Address': _address.text.trim().isNotEmpty,
                  },
                ),
              ),
              const SizedBox(height: 24),
            ],
            Text('Contact', style: context.text.titleLarge),
            const SizedBox(height: 14),
            AppField(
              controller: _first,
              label: 'First name',
              capital: TextCapitalization.words,
              error: errors['first_name'] ?? errors['full_name'],
              maxLength: 150,
              validator: (value) =>
                  Validators.personName(value, label: 'First name', min: 1),
            ),
            AppField(
              controller: _last,
              label: 'Last name (optional)',
              capital: TextCapitalization.words,
              error: errors['last_name'],
              maxLength: 150,
              validator: (value) => Validators.personName(
                value,
                label: 'Last name',
                min: 1,
                optional: true,
              ),
            ),
            AppField(
              controller: _phone,
              label: 'Phone number',
              keyboard: TextInputType.phone,
              error: errors['phone'],
              // Customers and suppliers are called on it, as on the website.
              validator: (value) =>
                  Validators.phone(value, optional: widget.profile == null),
            ),
            InfoRow('Email', widget.user.email),
            if (widget.profile != null) ...[
              const SizedBox(height: 18),
              Text('Place and address', style: context.text.titleLarge),
              const SizedBox(height: 4),
              Text(
                'Fills in the place when you plan an event.',
                style: context.text.bodySmall,
              ),
              const SizedBox(height: 14),
              PlaceFields(
                city: _city,
                pincode: _pincode,
                cityError: errors['city_id'],
                pincodeError: errors['pincode'],
                onCity: (city) => setState(() => _city = city),
              ),
              AppField(
                controller: _address,
                label: 'Address',
                lines: 2,
                maxLength: 500,
                capital: TextCapitalization.sentences,
                error: errors['address'],
                validator: (value) => Validators.title(value, 'Address'),
              ),
            ],
            const SizedBox(height: 8),
            BusyButton(label: 'Save profile', onPressed: _save),
          ],
        ),
      ),
    ),
  );
}

/// How much of the profile is filled in, and what is still missing.
class _CompletionCard extends StatelessWidget {
  const _CompletionCard({required this.fields});

  final Map<String, bool> fields;

  @override
  Widget build(BuildContext context) {
    final missing = [
      for (final field in fields.entries)
        if (!field.value) field.key,
    ];
    final part = 1 - missing.length / fields.length;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  missing.isEmpty
                      ? 'Your profile is complete'
                      : 'Complete your profile',
                  style: context.text.titleMedium,
                ),
              ),
              Text('${(part * 100).round()}%', style: context.text.titleMedium),
            ],
          ),
          const SizedBox(height: 10),
          LinearProgressIndicator(
            value: part,
            minHeight: 8,
            borderRadius: BorderRadius.circular(4),
            color: missing.isEmpty ? context.colors.success : null,
          ),
          if (missing.isNotEmpty) ...[
            const SizedBox(height: 12),
            Text('Still needed', style: context.text.bodySmall),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                for (final field in missing)
                  StatusChip.text(field, Tone.warning),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _PhotoEditor extends ConsumerStatefulWidget {
  const _PhotoEditor();

  @override
  ConsumerState<_PhotoEditor> createState() => _PhotoEditorState();
}

class _PhotoEditorState extends ConsumerState<_PhotoEditor> {
  bool _busy = false;

  Future<void> _change(Future<AppUser?> Function() action, String done) async {
    setState(() => _busy = true);
    await runAction(context, () async {
      final user = await action();
      if (user == null) return;
      ref.read(authProvider.notifier).setUser(user);
      if (mounted) showToast(context, done);
    });
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _open(AppUser user) async {
    final choice = await showChoiceSheet<String>(
      context,
      title: 'Profile photo',
      options: {
        'camera': 'Take a photo',
        'gallery': 'Choose from gallery',
        if (user.photoUrl != null) 'delete': 'Remove photo',
      },
    );
    if (choice == null || !mounted) return;
    final repository = ref.read(authRepositoryProvider);
    if (choice == 'delete') {
      return _change(repository.deletePhoto, 'Photo removed.');
    }
    final file = await pickPhoto(
      context,
      camera: choice == 'camera',
      maxBytes: Limits.photoBytes,
      maxSide: 900,
    );
    if (file != null && mounted) {
      await _change(() => repository.uploadPhoto(file), 'Photo updated.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user!;
    return Center(
      child: Semantics(
        button: true,
        label: 'Change profile photo',
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: _busy ? null : () => _open(user),
          child: Stack(
            alignment: Alignment.center,
            children: [
              Avatar(
                name: user.displayName,
                url: user.photoUrl,
                cacheKey: user.photoPath,
                radius: 50,
              ),
              if (_busy) const CircularProgressIndicator(),
              Positioned(
                right: 0,
                bottom: 0,
                child: CircleAvatar(
                  radius: 17,
                  backgroundColor: context.scheme.primary,
                  child: Icon(
                    Icons.photo_camera_outlined,
                    size: 17,
                    color: context.scheme.onPrimary,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// For people who cannot receive the code by email: asks the team to delete
/// the account.
class DeleteAccountScreen extends ConsumerWidget {
  const DeleteAccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Delete my account')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          PageWidth(
            max: 560,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Ask our team to delete your account',
                  style: context.text.headlineSmall,
                ),
                const SizedBox(height: 12),
                const Text(
                  'This opens a help ticket. Our team checks that it is you '
                  'and then deletes your account and personal details. '
                  'Records we must keep by law, such as paid invoices, stay.',
                ),
                const SizedBox(height: 12),
                const Text(
                  'Cancel open event requests and finish running jobs first. '
                  'You can keep using the app until the team answers.',
                ),
                const SizedBox(height: 24),
                BusyButton(
                  label: 'Send deletion request',
                  danger: true,
                  onPressed: () async {
                    final sure = await confirmDialog(
                      context,
                      title: 'Send the request?',
                      message:
                          'Our team will delete ${auth.user?.email}. This '
                          'cannot be undone once it is done.',
                      action: 'Send request',
                      danger: true,
                    );
                    if (!sure || !context.mounted) return;
                    final router = GoRouter.of(context);
                    await runAction(context, () async {
                      final ticket = await ref
                          .read(inboxRepositoryProvider(auth.scope))
                          .createTicket(
                            TicketRequest(
                              subject: 'Delete my account',
                              category: 'ACCOUNT',
                              message:
                                  'Please delete my account '
                                  '(${auth.user?.email}) and my personal '
                                  'details. Sent from the mobile app.',
                            ),
                          );
                      ref.changed(Topic.tickets);
                      router.pushReplacement('/ticket/${ticket.id}');
                    }, success: 'Request sent.');
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
