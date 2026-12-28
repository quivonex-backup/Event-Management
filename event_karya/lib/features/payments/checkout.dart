import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';

import '../../core/exceptions/api_exception.dart';
import '../../core/providers.dart';
import '../../core/utils/json.dart';

enum CheckoutOutcome { paid, cancelled, failed, unconfirmed }

sealed class GatewayResult {}

class GatewaySuccess extends GatewayResult {
  GatewaySuccess(this.orderId, this.paymentId, this.signature);

  final String orderId;
  final String paymentId;
  final String signature;
}

class GatewayFailure extends GatewayResult {
  GatewayFailure({required this.cancelled});

  final bool cancelled;
}

/// Opens Razorpay's own payment screen and waits for its answer.
typedef PaymentGateway = Future<GatewayResult> Function(JsonMap checkout);

final paymentGatewayProvider = Provider<PaymentGateway>((_) => _openRazorpay);

Future<GatewayResult> _openRazorpay(JsonMap checkout) async {
  final result = Completer<GatewayResult>();
  final razorpay = Razorpay();
  void finish(GatewayResult value) {
    if (!result.isCompleted) result.complete(value);
  }

  razorpay
    ..on(
      Razorpay.EVENT_PAYMENT_SUCCESS,
      (PaymentSuccessResponse response) => finish(
        GatewaySuccess(
          response.orderId ?? '',
          response.paymentId ?? '',
          response.signature ?? '',
        ),
      ),
    )
    ..on(
      Razorpay.EVENT_PAYMENT_ERROR,
      (PaymentFailureResponse response) => finish(
        GatewayFailure(cancelled: response.code == Razorpay.PAYMENT_CANCELLED),
      ),
    );
  try {
    razorpay.open(checkout);
    return await result.future;
  } finally {
    razorpay.clear();
  }
}

final checkoutProvider = Provider(CheckoutService.new);

/// The website's payment steps: the server makes the order, Razorpay takes
/// the money, the server checks the signature. The app never decides on its
/// own that something is paid.
class CheckoutService {
  const CheckoutService(this._ref);

  final Ref _ref;

  Future<CheckoutOutcome> buy(int planId) async {
    if (kIsWeb) {
      // Before the order is made: Razorpay's plugin is for phones only.
      throw const ApiException('Plans can be bought in the phone app only.');
    }
    final repository = _ref.read(supplierRepositoryProvider);
    final order = await repository.createOrder(planId);
    final answer = await _ref.read(paymentGatewayProvider)(order.checkout);
    switch (answer) {
      case GatewayFailure(:final cancelled):
        return cancelled ? CheckoutOutcome.cancelled : CheckoutOutcome.failed;
      case GatewaySuccess(:final orderId, :final paymentId, :final signature):
        try {
          final payment = await repository.verifyPayment(
            orderId: orderId.isEmpty ? order.payment.orderId : orderId,
            paymentId: paymentId,
            signature: signature,
          );
          return payment.status == 'PAID'
              ? CheckoutOutcome.paid
              : CheckoutOutcome.unconfirmed;
        } on ApiException {
          // Money may have moved. Razorpay also tells the server directly.
          return CheckoutOutcome.unconfirmed;
        }
    }
  }
}
