import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:printing/printing.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import '../../data/models/billing.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import 'invoice_pdf.dart';

const paymentTabs = {
  null: 'All',
  'PAID': 'Paid',
  'CREATED': 'Not paid',
  'FAILED': 'Failed',
  'EXPIRED': 'Expired',
};

class PaymentsScreen extends ConsumerStatefulWidget {
  const PaymentsScreen({super.key});

  @override
  ConsumerState<PaymentsScreen> createState() => _PaymentsScreenState();
}

class _PaymentsScreenState extends ConsumerState<PaymentsScreen> {
  String? _status;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Payments')),
    body: PagedList<Payment>(
      filters: _status,
      topic: Topic.subscription,
      header: FilterChips<String?>(
        options: paymentTabs,
        selected: _status,
        onSelected: (value) => setState(() => _status = value),
      ),
      load: (page) => ref
          .read(supplierRepositoryProvider)
          .payments(status: _status, page: page),
      empty: const EmptyState(
        icon: Icons.receipt_long_outlined,
        title: 'No payment here',
        message: 'Payments for your plans appear here.',
      ),
      item: (context, payment) => PaymentRow(
        payment: payment,
        onTap: payment.status == 'PAID'
            ? () => unawaited(context.push('/supplier/invoice/${payment.id}'))
            : null,
      ),
    ),
  );
}

class PaymentRow extends StatelessWidget {
  const PaymentRow({super.key, required this.payment, this.onTap, this.title});

  final Payment payment;
  final VoidCallback? onTap;
  final String? title;

  @override
  Widget build(BuildContext context) => AppCard(
    onTap: onTap,
    child: Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title ?? payment.planName, style: context.text.titleMedium),
              Text(
                [
                  if (title != null) payment.planName,
                  dayTime(payment.paidAt ?? payment.createdAt),
                  ?payment.invoiceNumber,
                ].join('  ·  '),
                style: context.text.bodySmall,
              ),
              if (payment.failureReason.isNotEmpty)
                Text(
                  payment.failureReason,
                  style: context.text.bodySmall?.copyWith(
                    color: context.scheme.error,
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(width: 12),
        Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(money(payment.amount), style: context.text.titleMedium),
            const SizedBox(height: 4),
            StatusChip(payment.status),
          ],
        ),
      ],
    ),
  );
}

final _invoiceProvider = FutureProvider.autoDispose.family(
  (ref, int id) => ref.watch(supplierRepositoryProvider).invoice(id),
);

class InvoiceScreen extends ConsumerWidget {
  const InvoiceScreen({super.key, required this.id});

  final int id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: const Text('Invoice')),
    body: AsyncView(
      value: ref.watch(_invoiceProvider(id)),
      onRetry: () => ref.invalidate(_invoiceProvider(id)),
      builder: (invoice) => RefreshPage(
        maxWidth: 640,
        onRefresh: () => ref.refresh(_invoiceProvider(id).future),
        children: [
          InvoiceCard(invoice: invoice),
          const SizedBox(height: 20),
          InvoiceActions(invoice: invoice),
        ],
      ),
    ),
  );
}

class InvoiceActions extends StatelessWidget {
  const InvoiceActions({super.key, required this.invoice});

  final Invoice invoice;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: BusyButton(
          label: 'Print',
          icon: Icons.print_outlined,
          outlined: true,
          onPressed: () => Printing.layoutPdf(
            name: invoice.number,
            onLayout: (_) => invoicePdf(invoice),
          ),
        ),
      ),
      const SizedBox(width: 12),
      Expanded(
        child: BusyButton(
          label: 'Share PDF',
          icon: Icons.ios_share_rounded,
          onPressed: () async => Printing.sharePdf(
            bytes: await invoicePdf(invoice),
            filename:
                '${invoice.number.replaceAll(RegExp('[^A-Za-z0-9-]'), '-')}'
                '.pdf',
          ),
        ),
      ),
    ],
  );
}

class InvoiceCard extends StatelessWidget {
  const InvoiceCard({super.key, required this.invoice});

  final Invoice invoice;

  @override
  Widget build(BuildContext context) => AppCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(invoice.number, style: context.text.titleLarge),
        Text(invoiceDate(invoice.date), style: context.text.bodySmall),
        const SizedBox(height: 16),
        Text('From', style: context.text.bodySmall),
        Text(invoiceSeller(invoice).where((l) => l.isNotEmpty).join('\n')),
        const SizedBox(height: 14),
        Text('To', style: context.text.bodySmall),
        Text(invoiceBuyer(invoice).join('\n')),
        const Divider(height: 32),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(invoice.description),
                  Text(invoicePeriod(invoice), style: context.text.bodySmall),
                ],
              ),
            ),
            Text(money(invoice.amount), style: context.text.titleLarge),
          ],
        ),
        const Divider(height: 32),
        InfoRow('Payment', invoice.paymentId),
        InfoRow(
          'Paid on',
          invoice.paidAt == null ? null : dayTime(invoice.paidAt),
        ),
        if (invoice.note.isNotEmpty)
          Text(invoice.note, style: context.text.bodySmall),
      ],
    ),
  );
}
