import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/constants/package_paths.dart';
import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/utils/json.dart';
import '../../data/models/package.dart';
import '../customer/customer_providers.dart';
import 'checkout.dart';

final orderFeeProvider = Provider(OrderFeeService.new);

/// The fee for every event request after the first one. The server decides
/// when it is due and checks the payment, as on the website.
class OrderFeeService {
  const OrderFeeService(this._ref);

  final Ref _ref;

  static const _pendingKey = 'pending_order_fee';

  /// True when the server refused to send a plan because the fee is open.
  static bool isDue(ApiException error) =>
      error.fields.containsKey('submission_fee');

  Future<CheckoutOutcome> pay(int requestId) async {
    // A payment that was made but not confirmed, for example because the
    // connection dropped, is confirmed first. Nobody pays twice.
    final pending = readSaved(_ref.read(prefsProvider).getString(_pendingKey));
    if (pending.integerOrNull('id') == requestId) {
      try {
        await _confirm(pending);
        return CheckoutOutcome.paid;
      } on ApiException catch (error) {
        // Only a refused payment is given up. The rest can be tried again.
        if (error.statusCode != 400) rethrow;
        await _ref.read(prefsProvider).remove(_pendingKey);
      }
    }
    final order = FeeOrder.fromJson(
      await _ref.read(apiClientProvider).postMap(PackagePaths.feeOrder, {
        'id': requestId,
      }),
    );
    if (order.alreadyPaid) return CheckoutOutcome.paid;
    if (kIsWeb) {
      // Razorpay's plugin is for phones only.
      throw const ApiException('The fee can be paid in the phone app only.');
    }
    final answer = await _ref.read(paymentGatewayProvider)(order.checkout);
    switch (answer) {
      case GatewayFailure(:final cancelled):
        return cancelled ? CheckoutOutcome.cancelled : CheckoutOutcome.failed;
      case GatewaySuccess(:final orderId, :final paymentId, :final signature):
        final body = {
          'id': requestId,
          'razorpay_order_id': orderId.isEmpty ? order.orderId : orderId,
          'razorpay_payment_id': paymentId,
          'razorpay_signature': signature,
        };
        await _ref.read(prefsProvider).setString(_pendingKey, jsonEncode(body));
        try {
          await _confirm(body);
          return CheckoutOutcome.paid;
        } on ApiException {
          return CheckoutOutcome.unconfirmed;
        }
    }
  }

  Future<void> _confirm(JsonMap body) async {
    await _ref.read(apiClientProvider).post(PackagePaths.feeVerify, body);
    await _ref.read(prefsProvider).remove(_pendingKey);
  }
}
