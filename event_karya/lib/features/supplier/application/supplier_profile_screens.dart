import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/exceptions/api_exception.dart';
import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/account.dart';
import '../../../data/models/package.dart';
import '../../../data/requests/account_requests.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/components/device_actions.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../../account/account_screens.dart';
import '../../authentication/auth_controller.dart';
import '../supplier_providers.dart';
import 'business_form.dart';
import 'business_rows.dart';
import 'kyc_queue.dart';

/// A customer applies here. The same login then works on both sides. As on
/// the website, the personal profile comes first.
class BecomeSupplierScreen extends ConsumerWidget {
  const BecomeSupplierScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Become a supplier')),
    body: AsyncView(
      value: ref.watch(customerProfileProvider),
      onRetry: () => ref.invalidate(customerProfileProvider),
      builder: (profile) => !profile.isComplete
          ? EmptyState(
              icon: Icons.person_outline_rounded,
              title: 'Complete your profile first',
              message:
                  'Add your phone number, city, pincode and address. The '
                  'supplier form opens after that.',
              actionLabel: 'Open my profile',
              onAction: () => context.push('/profile'),
            )
          : BusinessForm(
              onSave: (request, papers) async {
                final router = GoRouter.of(context);
                final queue = ref.read(kycQueueProvider.notifier);
                await ref.read(authProvider.notifier).applyAsSupplier(request);
                router.go('/supplier/application');
                unawaited(queue.send(papers));
              },
            ),
    ),
  );
}

class BusinessProfileScreen extends ConsumerWidget {
  const BusinessProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Business profile')),
    body: AsyncView(
      value: ref.watch(supplierProfileProvider),
      onRetry: () => ref.invalidate(supplierProfileProvider),
      builder: (profile) => BusinessForm(
        profile: profile,
        onSave: (request, _) async {
          await ref.read(supplierRepositoryProvider).updateProfile(request);
          ref.changed(Topic.account, Topic.listings);
          if (context.mounted) showToast(context, 'Business profile saved.');
        },
      ),
    ),
  );
}

/// What a supplier sees until the team approves the business.
class ApplicationScreen extends ConsumerWidget {
  const ApplicationScreen({super.key});

  Future<void> _refresh(WidgetRef ref) async {
    await ref.read(authProvider.notifier).refreshUser();
    await Future.wait([
      ref.refresh(supplierProfileProvider.future),
      ref.refresh(kycDocumentsProvider.future),
    ]);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final approved = ref.watch(authProvider).user?.isApprovedSupplier ?? false;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Your application'),
        actions: const [BellButton()],
      ),
      body: AsyncView(
        value: ref.watch(supplierProfileProvider),
        onRetry: () => ref.invalidate(supplierProfileProvider),
        builder: (profile) {
          final documents = ref.watch(kycDocumentsProvider).value ?? const [];
          final (title, text, tone) = switch (profile.approvalStatus) {
            'APPROVED' => (
              'You are approved',
              'Buy a plan and publish your first listing.',
              Tone.success,
            ),
            'REJECTED' => (
              'Not approved yet',
              profile.statusReason.isEmpty
                  ? 'Correct your details and documents, then write to us.'
                  : profile.statusReason,
              Tone.error,
            ),
            'BLOCKED' => (
              'Your business is blocked',
              profile.statusReason.isEmpty
                  ? 'Please contact our team.'
                  : profile.statusReason,
              Tone.error,
            ),
            _ => (
              'We are checking your business',
              documents.isEmpty
                  ? 'Add your documents so that our team can start.'
                  : 'You get a notification when the team has decided.',
              Tone.warning,
            ),
          };
          return RefreshPage(
            maxWidth: 640,
            onRefresh: () => _refresh(ref),
            children: [
              HeaderPanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      profile.businessName,
                      style: context.text.headlineMedium?.copyWith(
                        color: Colors.white,
                      ),
                    ),
                    Text(
                      [
                        profile.ownerName,
                        profile.city,
                      ].where((part) => part.isNotEmpty).join(', '),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              Notice(text, title: title, tone: tone),
              const _PaperUploads(),
              if (approved) ...[
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: () => context.go('/supplier'),
                    child: const Text('Open my dashboard'),
                  ),
                ),
              ],
              const SizedBox(height: 14),
              _StepRow(
                title: 'Business profile',
                subtitle: 'Name, place and what you do',
                done: profile.cityId != null && profile.ownerName.isNotEmpty,
                path: '/supplier/profile',
              ),
              _StepRow(
                title: 'Documents',
                subtitle: documents.isEmpty
                    ? 'Aadhaar, visiting card and Shop Act license'
                    : plural(documents.length, 'document'),
                done: documents.isNotEmpty,
                path: '/supplier/kyc',
              ),
              if (profile.hasBankCheck)
                _StepRow(
                  title: 'Bank account',
                  subtitle: profile.bankVerified
                      ? 'Verified, ending in ${profile.bankLast4}'
                      : 'Verify where payments should go',
                  done: profile.bankVerified,
                  path: '/supplier/bank',
                ),
              _SubmittedDetails(profile: profile),
              const SizedBox(height: 16),
              if (profile.approvalStatus == 'REJECTED' ||
                  profile.approvalStatus == 'BLOCKED')
                OutlinedButton(
                  onPressed: () =>
                      context.push('/tickets/new?category=ACCOUNT'),
                  child: const Text('Write to our team'),
                ),
              if (!approved)
                TextButton(
                  onPressed: () => ref
                      .read(authProvider.notifier)
                      .switchView(supplier: false),
                  child: const Text('Plan my own event instead'),
                ),
              TextButton(
                onPressed: () => context.push('/supplier/account'),
                child: const Text('Account and settings'),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// Papers from the application that are still on their way.
class _PaperUploads extends ConsumerWidget {
  const _PaperUploads();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final queue = ref.watch(kycQueueProvider);
    if (queue.waiting.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: queue.busy
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const LinearProgressIndicator(),
                const SizedBox(height: 8),
                Text('Sending ${plural(queue.waiting.length, 'document')}'),
              ],
            )
          : Notice(
              queue.error ?? 'Please try again.',
              title: 'Some documents were not sent',
              tone: Tone.error,
              actionLabel: 'Try again',
              onAction: () => ref.read(kycQueueProvider.notifier).retry(),
            ),
    );
  }
}

/// What the supplier sent with the application.
class _SubmittedDetails extends StatelessWidget {
  const _SubmittedDetails({required this.profile});

  final BusinessProfile profile;

  @override
  Widget build(BuildContext context) {
    final links = {
      'Google Maps': profile.googleMapUrl,
      'Instagram': profile.instagramUrl,
      'Facebook': profile.facebookUrl,
      'YouTube': profile.youtubeUrl,
      'Website': profile.websiteUrl,
    }..removeWhere((_, link) => link.isEmpty);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (profile.businesses.isNotEmpty)
          Section(
            title: profile.isPackage ? 'Your package' : 'Your service',
            children: [BusinessList(services: profile.businesses)],
          ),
        if (links.isNotEmpty)
          Section(
            title: 'Your links',
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 4,
                children: [
                  for (final MapEntry(:key, :value) in links.entries)
                    ActionChip(
                      avatar: const Icon(Icons.open_in_new_rounded, size: 17),
                      label: Text(key),
                      onPressed: () => openUri(context, Uri.parse(value)),
                    ),
                ],
              ),
            ],
          ),
      ],
    );
  }
}

class _StepRow extends StatelessWidget {
  const _StepRow({
    required this.title,
    required this.subtitle,
    required this.done,
    required this.path,
  });

  final String title;
  final String subtitle;
  final bool done;
  final String path;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: AppCard(
      onTap: () => unawaited(context.push(path)),
      child: Row(
        children: [
          Icon(
            done
                ? Icons.check_circle_rounded
                : Icons.radio_button_unchecked_rounded,
            color: done ? context.colors.success : context.scheme.outline,
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: context.text.titleMedium),
                Text(subtitle, style: context.text.bodySmall),
              ],
            ),
          ),
          const Icon(Icons.chevron_right_rounded),
        ],
      ),
    ),
  );
}

class KycScreen extends ConsumerStatefulWidget {
  const KycScreen({super.key});

  @override
  ConsumerState<KycScreen> createState() => _KycScreenState();
}

class _KycScreenState extends ConsumerState<KycScreen> {
  double? _progress;

  Future<void> _add() async {
    final type = await showChoiceSheet<String>(
      context,
      title: 'What is this document?',
      options: {...kycPapers, ...KycDocument.types},
    );
    if (type == null || !mounted) return;
    final file = await pickDocument(
      context,
      extensions: const ['pdf', 'jpg', 'jpeg', 'png'],
      maxBytes: Limits.documentBytes,
    );
    if (file == null || !mounted) return;
    setState(() => _progress = 0);
    await runAction(context, () async {
      await ref
          .read(supplierRepositoryProvider)
          .uploadDocument(
            type,
            file,
            onProgress: (value) {
              if (mounted) setState(() => _progress = value);
            },
          );
      ref.changed(Topic.account);
    }, success: 'Document added.');
    if (mounted) setState(() => _progress = null);
  }

  Future<void> _delete(KycDocument document) async {
    final sure = await confirmDialog(
      context,
      title: 'Delete this document?',
      message: document.name,
      action: 'Delete',
      danger: true,
    );
    if (!sure || !mounted) return;
    await runAction(context, () async {
      await ref.read(supplierRepositoryProvider).deleteDocument(document.id);
      ref.changed(Topic.account);
    }, success: 'Document deleted.');
  }

  @override
  Widget build(BuildContext context) {
    final approved = ref.watch(authProvider).user?.isApprovedSupplier ?? false;
    return Scaffold(
      appBar: AppBar(title: const Text('Documents')),
      body: AsyncView(
        value: ref.watch(kycDocumentsProvider),
        onRetry: () => ref.invalidate(kycDocumentsProvider),
        builder: (documents) => RefreshPage(
          maxWidth: 640,
          onRefresh: () => ref.refresh(kycDocumentsProvider.future),
          children: [
            const Text(
              'Only our team can see these. PDF, JPG or PNG, up to 5 MB each.',
            ),
            const SizedBox(height: 16),
            if (approved) ...[
              Notice(
                'Now add your listings so customers can find you.',
                title: 'Your business is approved',
                tone: Tone.success,
                actionLabel: 'My listings',
                onAction: () => context.go('/supplier/listings'),
              ),
              const SizedBox(height: 16),
            ],
            for (final document in documents)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: DocumentTile(
                  document: document,
                  onDelete: approved ? null : () => _delete(document),
                ),
              ),
            if (documents.isEmpty)
              const EmptyState(
                icon: Icons.badge_outlined,
                title: 'No document yet',
                message:
                    'Add your Aadhaar Card, Visiting Card and Shop Act License.',
              ),
            const SizedBox(height: 10),
            if (_progress != null)
              Column(
                children: [
                  LinearProgressIndicator(value: _progress),
                  const SizedBox(height: 8),
                  const Text('Uploading'),
                ],
              )
            else if (documents.length < Limits.kycDocuments)
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: _add,
                  icon: const Icon(Icons.add_rounded),
                  label: const Text('Add a document'),
                ),
              )
            else
              const Notice('You have added the most documents allowed (10).'),
          ],
        ),
      ),
    );
  }
}

/// One KYC file. Also used on the admin's supplier page.
class DocumentTile extends StatelessWidget {
  const DocumentTile({super.key, required this.document, this.onDelete});

  final KycDocument document;
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) => AppCard(
    padding: const EdgeInsets.fromLTRB(14, 10, 4, 10),
    child: Row(
      children: [
        Icon(
          document.contentType == 'application/pdf'
              ? Icons.picture_as_pdf_outlined
              : Icons.image_outlined,
          color: context.scheme.primary,
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                kycPapers[document.type] ?? document.typeLabel,
                style: context.text.titleSmall,
              ),
              Text(
                '${document.name}  ·  ${fileSize(document.sizeBytes)}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: context.text.bodySmall,
              ),
            ],
          ),
        ),
        if (document.url != null)
          IconButton(
            tooltip: 'Open ${document.name}',
            onPressed: () => openUri(context, Uri.parse(document.url!)),
            icon: const Icon(Icons.open_in_new_rounded, size: 20),
          ),
        if (onDelete != null)
          IconButton(
            tooltip: 'Delete ${document.name}',
            onPressed: onDelete,
            icon: const Icon(Icons.delete_outline_rounded, size: 21),
          ),
      ],
    ),
  );
}

class BankScreen extends ConsumerStatefulWidget {
  const BankScreen({super.key});

  @override
  ConsumerState<BankScreen> createState() => _BankScreenState();
}

class _BankScreenState extends ConsumerState<BankScreen> with FormErrors {
  final _holder = TextEditingController();
  final _account = TextEditingController();
  final _confirm = TextEditingController();
  final _ifsc = TextEditingController();
  Notice? _result;
  bool _changing = false;

  @override
  void dispose() {
    for (final field in [_holder, _account, _confirm, _ifsc]) {
      field.dispose();
    }
    super.dispose();
  }

  Future<void> _verify() async {
    setState(() {
      _result = null;
      errors = const {};
    });
    if (!validateForm()) return;
    FocusScope.of(context).unfocus();
    try {
      final check = await ref
          .read(supplierRepositoryProvider)
          .verifyBank(
            BankCheckRequest(
              accountNumber: _account.text.trim(),
              ifsc: _ifsc.text.trim().toUpperCase(),
              holderName: _holder.text.trim(),
            ),
          );
      ref.changed(Topic.account);
      if (!mounted) return;
      setState(() {
        if (check.verified) _changing = false;
        _result = check.verified
            ? const Notice('Your account is verified.', tone: Tone.success)
            : check.isPending
            ? const Notice(
                'The bank is still checking. Look here again in a few minutes.',
                title: 'Not finished yet',
                tone: Tone.warning,
              )
            : const Notice(
                'The bank could not verify this account. Check the details.',
                tone: Tone.error,
              );
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      // The provider's own wording is not meant for suppliers.
      final unavailable = error.message.contains('not configured');
      setState(() {
        errors = error.fields;
        _result = Notice(
          unavailable
              ? 'Bank verification is unavailable. Please contact support.'
              : error.isNetwork || error.fields.isNotEmpty
              ? error.message
              : 'We could not verify this account. Check the details and try '
                    'again.',
          tone: Tone.error,
          actionLabel: unavailable ? 'Contact support' : null,
          onAction: unavailable
              ? () => context.push('/tickets/new?category=ACCOUNT')
              : null,
        );
      });
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Bank account')),
    body: AsyncView(
      value: ref.watch(supplierProfileProvider),
      onRetry: () => ref.invalidate(supplierProfileProvider),
      builder: (profile) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 40),
        child: PageWidth(
          max: 560,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (profile.bankVerified && !_changing) ...[
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const StatusChip.text('Verified', Tone.success),
                      const SizedBox(height: 10),
                      InfoRow('Account holder', profile.bankRegisteredName),
                      InfoRow('Account', 'Ending in ${profile.bankLast4}'),
                      InfoRow('IFSC', profile.bankIfsc),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                OutlinedButton(
                  onPressed: () => setState(() => _changing = true),
                  child: const Text('Use another account'),
                ),
              ] else
                Form(
                  key: formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text(
                        'We check the account with your bank. You may receive '
                        '₹1 as part of the check.',
                      ),
                      const SizedBox(height: 18),
                      AppField(
                        controller: _holder,
                        label: 'Account holder name',
                        maxLength: 150,
                        capital: TextCapitalization.words,
                        error: errors['account_holder_name'],
                        validator: (value) =>
                            RegExp('[A-Za-z]').allMatches(value ?? '').length <
                                2
                            ? 'Enter the name as the bank has it.'
                            : null,
                      ),
                      AppField(
                        controller: _account,
                        label: 'Account number',
                        keyboard: TextInputType.number,
                        formatters: AppField.digits(18),
                        error: errors['account_number'],
                        validator: Validators.accountNumber,
                      ),
                      AppField(
                        controller: _confirm,
                        label: 'Account number again',
                        keyboard: TextInputType.number,
                        formatters: AppField.digits(18),
                        validator: (value) => (value ?? '').isEmpty
                            ? 'Enter the account number again.'
                            : value == _account.text
                            ? null
                            : 'The account numbers do not match.',
                      ),
                      AppField(
                        controller: _ifsc,
                        label: 'IFSC code',
                        hint: 'HDFC0001234',
                        maxLength: 11,
                        capital: TextCapitalization.characters,
                        error: errors['ifsc'],
                        validator: Validators.ifsc,
                      ),
                      const SizedBox(height: 6),
                      BusyButton(label: 'Verify account', onPressed: _verify),
                    ],
                  ),
                ),
              if (_result != null) ...[const SizedBox(height: 16), _result!],
            ],
          ),
        ),
      ),
    ),
  );
}

class SupplierAccountScreen extends ConsumerWidget {
  const SupplierAccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;
    if (user == null) return const Scaffold();
    final profile = ref.watch(supplierProfileProvider).value;
    final tickets = ref.watch(supplierDashboardProvider).value?.openTickets;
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
                AccountHeader(user: user, caption: profile?.businessName),
                const SizedBox(height: 12),
                AppCard(
                  onTap: () => ref
                      .read(authProvider.notifier)
                      .switchView(supplier: false),
                  child: Row(
                    children: [
                      Icon(
                        Icons.celebration_outlined,
                        color: context.scheme.primary,
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Text(
                          'Switch to planning an event',
                          style: context.text.titleMedium,
                        ),
                      ),
                      const Icon(Icons.arrow_forward_rounded, size: 20),
                    ],
                  ),
                ),
                MenuCard(
                  title: 'My business',
                  items: [
                    const MenuItem(
                      Icons.storefront_outlined,
                      'Business profile',
                      '/supplier/profile',
                    ),
                    MenuItem(
                      Icons.badge_outlined,
                      'Documents',
                      '/supplier/kyc',
                      subtitle: profile == null
                          ? null
                          : statusLook(profile.approvalStatus).$1,
                    ),
                    if (profile?.hasBankCheck ?? false)
                      MenuItem(
                        Icons.account_balance_outlined,
                        'Bank account',
                        '/supplier/bank',
                        subtitle: profile!.bankVerified
                            ? 'Verified'
                            : 'Not verified',
                      ),
                    if (user.isApprovedSupplier) ...const [
                      MenuItem(
                        Icons.star_outline_rounded,
                        'Reviews',
                        '/supplier/reviews',
                      ),
                      MenuItem(
                        Icons.receipt_long_outlined,
                        'Payments and invoices',
                        '/supplier/payments',
                      ),
                    ],
                    MenuItem(
                      Icons.forum_outlined,
                      'Help tickets',
                      '/tickets',
                      badge: tickets,
                    ),
                  ],
                ),
                const MenuCard(title: 'Event Karya', items: commonLinks),
                const SignOutButton(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
