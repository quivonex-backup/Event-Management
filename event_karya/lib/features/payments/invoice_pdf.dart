import 'dart:typed_data';

import 'package:flutter/services.dart' show rootBundle;
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../../core/utils/format.dart';
import '../../core/utils/json.dart';
import '../../data/models/billing.dart';

/// The invoice as an A4 PDF, from the values the server sent.
Future<Uint8List> invoicePdf(Invoice invoice) async {
  final font = pw.Font.ttf(await rootBundle.load('assets/fonts/Inter.ttf'));
  final document = pw.Document(
    title: invoice.number,
    theme: pw.ThemeData.withFont(base: font, bold: font),
  );
  const muted = PdfColor.fromInt(0xFF6B6470);
  const brand = PdfColor.fromInt(0xFF9B1D54);

  pw.Widget party(String title, List<String> lines) => pw.Expanded(
    child: pw.Column(
      crossAxisAlignment: pw.CrossAxisAlignment.start,
      children: [
        pw.Text(title, style: const pw.TextStyle(color: muted, fontSize: 9)),
        pw.SizedBox(height: 4),
        for (final line in lines)
          if (line.isNotEmpty)
            pw.Padding(
              padding: const pw.EdgeInsets.only(bottom: 2),
              child: pw.Text(line),
            ),
      ],
    ),
  );

  document.addPage(
    pw.Page(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.all(48),
      build: (_) => pw.Column(
        crossAxisAlignment: pw.CrossAxisAlignment.start,
        children: [
          pw.Row(
            mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
            children: [
              pw.Text(
                'Invoice',
                style: const pw.TextStyle(fontSize: 26, color: brand),
              ),
              pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.end,
                children: [
                  pw.Text(invoice.number),
                  pw.Text(
                    invoiceDate(invoice.date),
                    style: const pw.TextStyle(color: muted),
                  ),
                ],
              ),
            ],
          ),
          pw.SizedBox(height: 28),
          pw.Row(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              party('From', invoiceSeller(invoice)),
              pw.SizedBox(width: 24),
              party('To', invoiceBuyer(invoice)),
            ],
          ),
          pw.SizedBox(height: 28),
          pw.Divider(color: PdfColors.grey300),
          pw.Padding(
            padding: const pw.EdgeInsets.symmetric(vertical: 8),
            child: pw.Row(
              children: [
                pw.Expanded(
                  child: pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.start,
                    children: [
                      pw.Text(invoice.description),
                      pw.Text(
                        invoicePeriod(invoice),
                        style: const pw.TextStyle(color: muted, fontSize: 10),
                      ),
                    ],
                  ),
                ),
                pw.Text(money(invoice.amount)),
              ],
            ),
          ),
          pw.Divider(color: PdfColors.grey300),
          pw.Row(
            mainAxisAlignment: pw.MainAxisAlignment.end,
            children: [
              pw.Text('Total paid   '),
              pw.Text(
                money(invoice.amount),
                style: const pw.TextStyle(fontSize: 17),
              ),
            ],
          ),
          pw.SizedBox(height: 28),
          if (invoice.paymentId.isNotEmpty)
            pw.Text(
              'Payment ${invoice.paymentId}, ${dayTime(invoice.paidAt)}',
              style: const pw.TextStyle(color: muted, fontSize: 10),
            ),
          if (invoice.note.isNotEmpty)
            pw.Text(
              invoice.note,
              style: const pw.TextStyle(color: muted, fontSize: 10),
            ),
        ],
      ),
    ),
  );
  return document.save();
}

String invoiceDate(String value) {
  final date = DateTime.tryParse(value);
  return date == null ? value : day(date);
}

String invoicePeriod(Invoice invoice) =>
    invoice.periodFrom.isEmpty || invoice.periodTo.isEmpty
    ? ''
    : '${invoiceDate(invoice.periodFrom)} to ${invoiceDate(invoice.periodTo)}';

List<String> invoiceSeller(Invoice invoice) => [
  invoice.seller.text('name'),
  invoice.seller.text('address'),
  if (invoice.seller.text('gstin').isNotEmpty)
    'GSTIN ${invoice.seller.text('gstin')}',
];

List<String> invoiceBuyer(Invoice invoice) => [
  for (final key in const [
    'business_name',
    'owner_name',
    'address',
    'city',
    'email',
    'phone',
  ])
    if (invoice.buyer.text(key).isNotEmpty) invoice.buyer.text(key),
];
