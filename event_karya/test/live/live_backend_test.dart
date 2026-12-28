/// Runs the app's own API code against a real backend with the demo data:
///
///   flutter test test/live --dart-define=LIVE_API=http://localhost:8000/api/v1
///
/// It creates requests, listings and tickets, so never point it at a
/// production server. Payments use a signature made here, not real money.
library;

import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:event_karya/core/exceptions/api_exception.dart';
import 'package:event_karya/core/network/api_client.dart';
import 'package:event_karya/core/providers.dart';
import 'package:event_karya/core/storage/session_store.dart';
import 'package:event_karya/data/models/listing_text.dart';
import 'package:event_karya/data/models/package.dart';
import 'package:event_karya/data/repositories/account_control_repository.dart';
import 'package:event_karya/data/repositories/package_repository.dart';
import 'package:event_karya/data/requests/account_requests.dart';
import 'package:event_karya/data/requests/event_requests.dart';
import 'package:event_karya/data/requests/listing_requests.dart';
import 'package:event_karya/data/requests/package_requests.dart';
import 'package:event_karya/data/requests/support_requests.dart';
import 'package:event_karya/features/authentication/auth_controller.dart';
import 'package:event_karya/features/customer/planner/planner_state.dart';
import 'package:event_karya/features/payments/checkout.dart';
import 'package:event_karya/features/payments/order_fee.dart';
import 'package:event_karya/features/supplier/application/kyc_queue.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _api = String.fromEnvironment('LIVE_API');
const _password = String.fromEnvironment(
  'LIVE_PASSWORD',
  defaultValue: 'Demo@12345',
);

/// Only for the payment test: the test server's Razorpay key secret, and the
/// server log that holds the emailed codes.
const _paymentSecret = String.fromEnvironment('LIVE_PAYMENT_SECRET');
const _serverLog = String.fromEnvironment('LIVE_SERVER_LOG');

/// A 1x1 PNG.
final _png = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGA'
  'WjR9awAAAABJRU5ErkJggg==',
);

Future<ProviderContainer> _app([String? email]) async {
  SharedPreferences.setMockInitialValues({});
  final container = ProviderContainer(
    overrides: [
      prefsProvider.overrideWithValue(await SharedPreferences.getInstance()),
      sessionStoreProvider.overrideWithValue(MemorySessionStore()),
      apiClientProvider.overrideWith(
        (ref) =>
            ApiClient(store: ref.watch(sessionStoreProvider), baseUrl: _api),
      ),
      paymentGatewayProvider.overrideWithValue((checkout) async {
        final order = checkout['order_id'] as String;
        final payment = 'pay_${DateTime.now().millisecondsSinceEpoch}';
        return GatewaySuccess(
          order,
          payment,
          Hmac(
            sha256,
            utf8.encode(_paymentSecret),
          ).convert(utf8.encode('$order|$payment')).toString(),
        );
      }),
    ],
  );
  addTearDown(container.dispose);
  if (email != null) {
    await container.read(authRepositoryProvider).login(email, _password);
  }
  return container;
}

Future<UploadFile> _file(String name, List<int> bytes) async {
  final folder = await Directory.systemTemp.createTemp('event_karya');
  addTearDown(() => folder.delete(recursive: true));
  final file = await File('${folder.path}/$name').writeAsBytes(bytes);
  return UploadFile(open: file.openRead, name: name, size: bytes.length);
}

Matcher _status(int code) => throwsA(
  isA<ApiException>().having((e) => e.statusCode, 'statusCode', code),
);

String _code(String email) => RegExp(r'\b\d{6}\b')
    .allMatches(File(_serverLog).readAsStringSync().split('To: $email').last)
    .first
    .group(0)!;

void main() {
  group('live backend', skip: _api.isEmpty ? 'LIVE_API is not set' : null, () {
    test('register with a code, verify, change and reset password', () async {
      final app = await _app();
      final auth = app.read(authRepositoryProvider);
      final email = 'live${DateTime.now().millisecondsSinceEpoch}@example.com';
      await auth.sendRegisterCode(email);
      await expectLater(auth.verifyRegisterCode(email, '000000'), _status(400));
      final token = await auth.verifyRegisterCode(email, _code(email));
      final account = RegisterRequest(
        email: email,
        password: _password,
        otpToken: token,
        fullName: 'Live Test',
        phone: '+919800011122',
      );
      await auth.register(account);
      await app.read(authProvider.notifier).firstLogin(account);
      final user = app.read(authProvider).user!;
      expect(user.name, 'Live Test');
      expect(user.isAdmin, isFalse);

      final photo = await auth.uploadPhoto(await _file('me.png', _png));
      expect(photo.photoUrl, isNotNull);
      expect((await auth.deletePhoto()).photoUrl, isNull);

      await expectLater(
        auth.changePassword('wrong-one', 'Next@12345'),
        _status(400),
      );
      await auth.changePassword(_password, 'Next@12345');
      await expectLater(
        auth.login(email, _password),
        throwsA(isA<ApiException>()),
      );

      await auth.forgotPassword(email);
      await auth.resetPassword(email, _code(email), 'Third@12345');
      expect((await auth.login(email, 'Third@12345')).email, email);

      final refresh = app.read(apiClientProvider).refreshToken!;
      await auth.logout();
      final stale = MemorySessionStore()
        ..tokens = SessionTokens(access: 'expired', refresh: refresh);
      final old = ApiClient(store: stale, baseUrl: _api);
      await old.restore();
      await expectLater(old.getMap('auth/me/'), _status(401));
    }, skip: _serverLog.isEmpty ? 'LIVE_SERVER_LOG is not set' : null);

    test('an expired access token is renewed without a new login', () async {
      final app = await _app('customer1@demo.com');
      final client = app.read(apiClientProvider);
      await client.saveTokens(
        SessionTokens(access: 'expired', refresh: client.refreshToken!),
      );
      final results = await Future.wait([
        app.read(authRepositoryProvider).me(),
        app.read(authRepositoryProvider).me(),
      ]);
      expect(results.first.email, 'customer1@demo.com');
    });

    test('each role is refused the other roles\' data', () async {
      final customer = await _app('customer1@demo.com');
      final supplier = await _app('supplier1@demo.com');
      final guest = await _app();
      final refused = _status(403);
      for (final app in [customer, supplier]) {
        final admin = app.read(adminRepositoryProvider);
        await expectLater(admin.dashboard(), refused);
        await expectLater(admin.users({}, 1), refused);
        await expectLater(admin.payments({}, 1), refused);
      }
      await expectLater(
        customer.read(supplierRepositoryProvider).leads(),
        refused,
      );
      await expectLater(
        guest.read(customerRepositoryProvider).requests(),
        _status(401),
      );
    });

    test('places, categories and listing search', () async {
      final catalog = (await _app()).read(catalogRepositoryProvider);
      expect(await catalog.categories(), isNotEmpty);
      expect(await catalog.eventTypes(), isNotEmpty);
      expect((await catalog.states()).length, greaterThan(30));
      final cities = await catalog.searchCities(text: 'pun');
      expect(cities.items, isNotEmpty);
      final all = await catalog.searchListings(
        const ListingSearch(sort: 'price_low'),
      );
      final prices = [for (final row in all.items) row.priceValue];
      expect(prices, [...prices]..sort());
      final one = await catalog.listing(all.items.first.id);
      expect(one.title, all.items.first.title);
      final (summary, _) = await catalog.reviews(one.id);
      expect(summary.stars.keys, [5, 4, 3, 2, 1]);
      await expectLater(catalog.listing(99999999), _status(404));
    });

    test('plan, answer, reject, quote, accept, done: the whole job', () async {
      final customer = await _app('customer2@demo.com');
      final catalog = customer.read(catalogRepositoryProvider);
      final orders = customer.read(customerRepositoryProvider);
      final suppliers = [
        for (var i = 1; i <= 4; i++) await _app('supplier$i@demo.com'),
      ];

      // A second supplier for the same service, so that there is a next choice.
      final live = await catalog.searchListings(const ListingSearch());
      final photo = live.items.firstWhere(
        (l) => l.category.name == 'Photography' && l.title != 'Second choice',
      );
      final first = await catalog.listing(photo.id);
      final city = first.cities.firstWhere((c) => c.name == 'Pune');
      final rival = suppliers[1].read(supplierRepositoryProvider);
      final added = await rival.saveListing(
        ListingRequest(
          categoryId: (await catalog.categories())
              .firstWhere((c) => c.name == first.category.name)
              .id,
          title: 'Second choice',
          price: '40000',
          priceUnit: 'PER_DAY',
          description: 'Live test',
          eventTypeIds: const [],
          cityIds: [city.id],
          servesAllCities: false,
        ),
      );
      await rival.uploadMedia(added.id, await _file('a.png', _png));
      await rival.submitListing(added.id);
      await (await _app(
        'admin@demo.com',
      )).read(adminRepositoryProvider).listingAction(added.id, 'approve', '');
      final second = await catalog.listing(added.id);

      final planner = customer.read(plannerProvider.notifier);
      final event = (await catalog.eventTypes()).first;
      planner.setDetails(
        EventPlan(
          eventType: event,
          date: DateTime.now().add(const Duration(days: 60)),
          city: city,
          guests: 150,
          budget: '250000',
          notes: 'Live test',
        ),
      );
      planner.addService(second);
      final draft = await planner.save();
      expect(draft.status, 'DRAFT');
      expect(draft.items.single.rankedListings.single.id, second.id);

      // Change the order, then save the same draft again.
      final key = customer.read(plannerProvider).items.single.key;
      planner.addChoice(key, first);
      planner.moveChoice(key, 1, 0);
      final changed = await planner.save();
      expect(changed.id, draft.id);
      expect(
        [for (final l in changed.items.single.rankedListings) l.id],
        [first.id, second.id],
      );
      expect(
        double.parse(changed.estimatedTotal),
        first.priceValue * changed.items.single.quantity,
      );

      // The backend wants a pincode before it contacts anybody.
      await expectLater(planner.send(), _status(400));
      planner.setDetails(
        customer.read(plannerProvider).copyWith(pincode: '411001'),
      );
      // Every event after the first one has an order fee. The server refuses
      // to send the plan until its payment is verified.
      final sent = await planner.send().onError<ApiException>((error, _) async {
        expect(OrderFeeService.isDue(error), isTrue, reason: error.message);
        expect(
          await customer.read(orderFeeProvider).pay(draft.id),
          CheckoutOutcome.paid,
        );
        return planner.send();
      });
      expect(sent.status, 'SUPPLIERS_CONTACTED');
      expect(customer.read(plannerProvider).isEmpty, isTrue);

      Future<(ProviderContainer, int)> leadFor(String business) async {
        for (final app in suppliers) {
          final repository = app.read(supplierRepositoryProvider);
          if ((await repository.profile()).businessName != business) continue;
          for (final lead in (await repository.leads(pageSize: 50)).items) {
            if ((await repository.lead(lead.id)).requestId == sent.id) {
              return (app, lead.id);
            }
          }
        }
        fail('$business has no lead');
      }

      final (one, firstLead) = await leadFor(first.businessName);
      await expectLater(leadFor(second.businessName), throwsA(anything));
      await one
          .read(supplierRepositoryProvider)
          .acceptLead(firstLead, 'Available');
      var now = await orders.request(sent.id);
      expect(now.items.single.waitingLead!.id, firstLead);
      expect(now.connections, isEmpty);
      await orders.decide(firstLead, accept: false, reason: 'Other style');

      // The next choice is asked by itself.
      final (two, secondLead) = await leadFor(second.businessName);
      final work = two.read(supplierRepositoryProvider);
      expect((await work.lead(secondLead)).connection, isNull);
      await work.quoteLead(secondLead, '45000', 'With two assistants');
      now = await orders.request(sent.id);
      expect(now.items.single.waitingLead!.quotedPrice, '45000.00');
      await orders.decide(secondLead, accept: true);
      now = await orders.request(sent.id);
      expect(now.status, 'CONFIRMED');
      expect(now.connections.single.phone, isNotEmpty);
      final won = await work.lead(secondLead);
      expect(won.connection!.customerEmail, 'customer2@demo.com');
      await work.markDone(secondLead);
      expect((await work.lead(secondLead)).connection!.jobDoneAt, isNotNull);
      expect(await orders.timeline(sent.id), isNotEmpty);
      await rival.pauseListing(added.id);
      expect(
        await customer.read(inboxRepositoryProvider('customer')).unreadCount(),
        greaterThan(0),
      );
    });

    test('cancel a sent request and delete a draft', () async {
      final app = await _app('customer3@demo.com');
      final catalog = app.read(catalogRepositoryProvider);
      final orders = app.read(customerRepositoryProvider);
      final city = (await catalog.searchCities(text: 'pun')).items.first;
      final draft = await orders.saveDetails(
        EventDetailsRequest(
          eventTypeId: (await catalog.eventTypes()).first.id,
          eventDate: DateTime.now().add(const Duration(days: 30)),
          cityId: city.id,
        ),
      );
      await orders.delete(draft.id);
      await expectLater(orders.request(draft.id), _status(404));
    });

    test('listing: draft, photos, review by admin, pause, resume', () async {
      final app = await _app('supplier1@demo.com');
      final admin = (await _app(
        'admin@demo.com',
      )).read(adminRepositoryProvider);
      final repository = app.read(supplierRepositoryProvider);
      final catalog = app.read(catalogRepositoryProvider);
      final city = (await catalog.searchCities(text: 'pun')).items.first;
      final category = (await catalog.categories()).first;
      ListingRequest request({int? id, String title = 'Live test'}) =>
          ListingRequest(
            id: id,
            categoryId: category.id,
            title: title,
            price: '12500.50',
            priceUnit: 'PER_DAY',
            description: const ListingText(
              description: 'Everything included.',
              locations: [LocationRate(name: 'Taj', inside: '15000')],
            ).encode(),
            eventTypeIds: const [],
            cityIds: [city.id],
            servesAllCities: false,
          );
      final draft = await repository.saveListing(request());
      expect(draft.status, 'DRAFT');
      await expectLater(repository.submitListing(draft.id), _status(400));
      final progress = <double>[];
      for (final name in ['a.png', 'b.png']) {
        await repository.uploadMedia(
          draft.id,
          await _file(name, _png),
          onProgress: progress.add,
        );
      }
      expect(progress.last, 1);
      var now = await repository.listing(draft.id);
      final ids = [for (final m in now.media) m.id];
      await repository.reorderMedia(draft.id, ids.reversed.toList());
      await repository.setCover(ids.last);
      now = await repository.listing(draft.id);
      expect(now.media.where((m) => m.isCover).single.id, ids.last);
      await repository.deleteMedia(ids.first);

      await repository.submitListing(draft.id);
      await admin.listingAction(draft.id, 'reject', 'Better photo please');
      now = await repository.listing(draft.id);
      expect(
        (now.status, now.statusReason),
        ('REJECTED', 'Better photo please'),
      );
      now = await repository.saveListing(
        request(id: draft.id, title: 'Live test, better'),
      );
      expect(now.id, draft.id);
      await repository.submitListing(draft.id);
      await admin.listingAction(draft.id, 'approve', '');
      expect((await catalog.listing(draft.id)).title, 'Live test, better');
      await repository.pauseListing(draft.id);
      await expectLater(catalog.listing(draft.id), _status(404));
      await repository.resumeListing(draft.id);
      await repository.pauseListing(draft.id);
      await repository.deleteListing(draft.id);
      await expectLater(repository.listing(draft.id), _status(404));
    });

    test('apply as supplier, documents, admin approval', () async {
      final app = await _app('customer4@demo.com');
      final admin = (await _app(
        'admin@demo.com',
      )).read(adminRepositoryProvider);
      final auth = app.read(authRepositoryProvider);
      final repository = app.read(supplierRepositoryProvider);
      final catalog = app.read(catalogRepositoryProvider);
      final pune = (await catalog.searchCities(text: 'pune')).items.first;
      var user = await auth.me();
      final request = SupplierProfileRequest(
        businessName: 'Live Decor',
        ownerName: 'Live Owner',
        cityId: pune.id,
        pincode: '411001',
        address: 'FC Road',
        about: 'Flowers',
      );
      if (!user.isSupplier) user = await auth.applyAsSupplier(request);
      expect(user.isSupplier, isTrue);
      final profile = await repository.updateProfile(request);
      expect(profile.about, 'Flowers');
      if (profile.approvalStatus == 'PENDING') {
        await repository.uploadDocument(
          'ID_PROOF',
          await _file('id.png', _png),
        );
        final documents = await repository.documents();
        expect(documents.last.typeLabel, 'ID proof');
        await repository.deleteDocument(documents.last.id);
        await repository.uploadDocument(
          'ID_PROOF',
          await _file('id.png', _png),
        );
        expect((await admin.supplier(profile.id)).documents, isNotEmpty);
        await admin.supplierAction(profile.id, 'reject', 'Need address proof');
        expect((await repository.profile()).statusReason, 'Need address proof');
        await admin.supplierAction(profile.id, 'approve', '');
      }
      expect((await auth.me()).isApprovedSupplier, isTrue);
      expect((await repository.dashboard()).businessName, 'Live Decor');
      await expectLater(
        repository.verifyBank(
          const BankCheckRequest(
            accountNumber: '123456789012',
            ifsc: 'HDFC0001234',
            holderName: 'Live Owner',
          ),
        ),
        throwsA(isA<ApiException>()),
        reason: 'RazorpayX is not set up on the test server',
      );
    });

    test(
      'package listing: rows, search filter, change, back to single',
      () async {
        final app = await _app('supplier1@demo.com');
        final repository = app.read(supplierRepositoryProvider);
        final packages = app.read(packageRepositoryProvider);
        final catalog = app.read(catalogRepositoryProvider);
        final decoration = (await catalog.categories()).firstWhere(
          (c) => c.name == 'Decoration',
        );
        PackageListingRequest request(
          List<PackageService> services, [
          int? id,
        ]) => PackageListingRequest(
          id: id,
          categoryId: decoration.id,
          title: 'Live package',
          price: '95000',
          priceUnit: 'PER_PACKAGE',
          description: 'Live test',
          eventTypeIds: const [],
          cityIds: const [],
          servesAllCities: true,
          services: services,
        );
        const rows = [
          PackageService(
            category: 'Decoration',
            details: 'Stage and entrance',
            price: '60000',
          ),
          PackageService(
            category: 'Catering',
            price: '350',
            priceUnit: 'PER_PLATE',
          ),
        ];
        final saved = await packages.saveListing(request(rows));
        final mine = await packages.myListing(saved.id);
        expect(mine.isPackage, isTrue);
        expect(
          [for (final row in mine.services) row.category],
          ['Decoration', 'Catering'],
        );
        expect(mine.services.last.totalFor(100), 35000);
        expect(mine.services.first.details, 'Stage and entrance');
        expect(mine.description, 'Live test');
        expect(
          (await packages.myListings()).items
              .firstWhere((row) => row.id == saved.id)
              .isPackage,
          isTrue,
        );

        await repository.uploadMedia(saved.id, await _file('a.png', _png));
        await repository.submitListing(saved.id);
        await (await _app(
          'admin@demo.com',
        )).read(adminRepositoryProvider).listingAction(saved.id, 'approve', '');
        final guest = (await _app()).read(packageRepositoryProvider);
        Future<List<int>> found({required bool isPackage}) async {
          final page = await guest.search(
            PackageSearch(isPackage: isPackage, text: 'Live package'),
          );
          expect(page.items.every((row) => row.isPackage == isPackage), isTrue);
          return [for (final row in page.items) row.id];
        }

        expect(await found(isPackage: true), contains(saved.id));
        expect(await found(isPackage: false), isNot(contains(saved.id)));
        expect((await guest.listing(saved.id)).services, hasLength(2));

        await packages.saveListing(request(const [], saved.id));
        expect((await packages.myListing(saved.id)).isPackage, isFalse);
        await repository.deleteListing(saved.id);
      },
    );

    test('new account: apply with KYC, deactivate, activate, delete', () async {
      final app = await _app();
      final auth = app.read(authRepositoryProvider);
      final session = app.read(authProvider.notifier);
      final control = app.read(accountControlProvider);
      final email = 'close${DateTime.now().millisecondsSinceEpoch}@example.com';
      await auth.sendRegisterCode(email);
      final account = RegisterRequest(
        email: email,
        password: _password,
        otpToken: await auth.verifyRegisterCode(email, _code(email)),
        fullName: 'Live Close',
        phone: '+919800011133',
      );
      await auth.register(account);
      await session.firstLogin(account);

      final pune =
          (await app.read(catalogRepositoryProvider).searchCities(text: 'pune'))
              .items
              .first;
      await session.applyAsSupplier(
        BusinessProfileRequest(
          businessName: 'Live Close Events',
          ownerName: 'Live Close',
          cityId: pune.id,
          pincode: '411001',
          address: 'FC Road',
          about: '',
          aadhaarNumber: '123412341234',
          shopActNumber: 'SA-1',
          googleMapUrl: 'https://maps.google.com/?q=pune',
          instagramUrl: 'https://instagram.com/live',
          businesses: const [
            PackageService(category: 'Venue', price: '50000'),
            PackageService(category: 'Magic show', price: '9000'),
          ],
        ),
      );
      final profile = await app
          .read(packageRepositoryProvider)
          .businessProfile();
      expect(profile.aadhaarNumber, '123412341234');
      expect(profile.instagramUrl, 'https://instagram.com/live');
      expect(profile.websiteUrl, isEmpty);
      expect(profile.isPackage, isTrue);
      expect(profile.businesses.last.price, startsWith('9000'));

      final queue = app.read(kycQueueProvider.notifier);
      await queue.send({
        for (final type in kycPapers.keys) type: await _file('$type.png', _png),
      });
      expect(app.read(kycQueueProvider).error, isNull);
      expect(app.read(kycQueueProvider).waiting, isEmpty);
      final documents = await app.read(supplierRepositoryProvider).documents();
      expect({for (final row in documents) row.type}, kycPapers.keys.toSet());

      await control.sendDeactivateCode();
      await expectLater(control.deactivate('000000'), _status(400));
      await control.deactivate(_code(email));
      await session.logout();
      await expectLater(auth.login(email, _password), _status(403));
      await expectLater(auth.login(email, 'wrong'), throwsA(anything));

      await control.sendActivateCode(email, _password);
      await control.activate(email, _password, _code(email));
      await session.login(email, _password);
      expect(app.read(authProvider).user!.email, email);

      await control.sendDeleteCode();
      final date = await control.delete(_code(email));
      expect(date!.difference(DateTime.now()).inDays, inInclusiveRange(6, 7));
      await session.logout();
      await expectLater(auth.login(email, _password), _status(403));
    }, skip: _serverLog.isEmpty ? 'LIVE_SERVER_LOG is not set' : null);

    test('buy a plan: order, signature check, invoice', () async {
      final app = await _app('supplier2@demo.com');
      final repository = app.read(supplierRepositoryProvider);
      final plan = (await repository.plans()).firstWhere(
        (p) => p.priceValue >= 1,
      );
      final before = (await repository.subscriptionHistory()).length;

      // A wrong signature must not start a plan.
      final order = await repository.createOrder(plan.id);
      expect(
        order.checkout['amount'],
        (double.parse(order.payment.amount) * 100).round(),
      );
      await expectLater(
        repository.verifyPayment(
          orderId: order.payment.orderId,
          paymentId: 'pay_x',
          signature: 'forged',
        ),
        _status(400),
      );
      expect((await repository.subscriptionHistory()).length, before);

      final outcome = await app.read(checkoutProvider).buy(plan.id);
      expect(outcome, CheckoutOutcome.paid);
      expect((await repository.subscriptionHistory()).length, before + 1);
      final paid = (await repository.payments(status: 'PAID')).items.first;
      final invoice = await repository.invoice(paid.id);
      expect(invoice.number, paid.invoiceNumber);
      expect(invoice.amount, paid.amount);
    }, skip: _paymentSecret.isEmpty ? 'LIVE_PAYMENT_SECRET is not set' : null);

    test('review, reply, hidden and shown again by admin', () async {
      final customer = await _app('customer5@demo.com');
      final orders = customer.read(customerRepositoryProvider);
      final (waiting, before) = await orders.reviews();
      if (waiting.isEmpty) {
        markTestSkipped('Every demo job is rated. Seed the demo data again.');
        return;
      }
      final review = await orders.writeReview(
        ReviewRequest(
          connectionId: waiting.first.connectionId,
          rating: 4,
          comment: 'Live test',
          delivered: true,
        ),
      );
      final (_, after) = await orders.reviews();
      expect(after.count, before.count + 1);

      final supplier = (await _app(
        'supplier2@demo.com',
      )).read(supplierRepositoryProvider);
      await supplier.replyToReview(review.id, 'Thank you');
      final (summary, page) = await supplier.reviews(rating: 4);
      expect(page.items.first.reply, 'Thank you');
      expect(summary.stars[4], greaterThan(0));

      final admin = (await _app(
        'admin@demo.com',
      )).read(adminRepositoryProvider);
      await admin.setReviewHidden(review.id, hidden: true, reason: 'Live test');
      expect((await admin.reviews({}, 1)).items.first.isHidden, isTrue);
      await admin.setReviewHidden(review.id, hidden: false, reason: '');
    });

    test('tickets between a customer and the team', () async {
      final customer = await _app('customer1@demo.com');
      final admin = await _app('admin@demo.com');
      final mine = customer.read(inboxRepositoryProvider('customer'));
      final team = admin.read(inboxRepositoryProvider('admin'));
      final created = await mine.createTicket(
        const TicketRequest(
          subject: 'Live test',
          category: 'OTHER',
          message: 'Hello',
        ),
        file: await _file('shot.png', _png),
      );
      expect(created.messages.first.isImage, isTrue);
      await team.reply(created.id, 'We are looking');
      final staff = await admin.read(authRepositoryProvider).me();
      await admin
          .read(adminRepositoryProvider)
          .assignTicket(created.id, adminId: staff.id, priority: 'HIGH');
      await admin
          .read(adminRepositoryProvider)
          .changeTicketStatus(created.id, 'RESOLVED', 'Done');
      final read = await mine.ticket(created.id);
      expect(read.messages.any((m) => m.isStaff), isTrue);
      await mine.closeTicket(created.id);
      expect((await mine.ticket(created.id)).isClosed, isTrue);

      final inbox = await mine.notifications();
      await mine.markRead([inbox.items.first.id]);
      await mine.markAllRead();
      expect(await mine.unreadCount(), 0);
      await mine.registerDevice('live-test-token', 'ANDROID');
      await mine.unregisterDevice('live-test-token');
    });

    test('every admin list, report and export answers', () async {
      final admin = (await _app(
        'admin@demo.com',
      )).read(adminRepositoryProvider);
      final dashboard = await admin.dashboard();
      expect(dashboard.trends, hasLength(12));
      final users = await admin.users({'role': 'CUSTOMER'}, 1);
      final user = await admin.user(users.items.last.id);
      await admin.setUserBlocked(user.id, blocked: true, reason: 'Live test');
      expect((await admin.user(user.id)).isActive, isFalse);
      await admin.setUserBlocked(user.id, blocked: false, reason: '');

      await admin.suppliers({'approval_status': 'APPROVED'}, 1);
      await admin.listings({'status': 'APPROVED'}, 1);
      await admin.subscriptions({'expiring_within_days': 7}, 1);
      await admin.payments({'search': 'demo'}, 1);
      await admin.reviews({'max_rating': 2, 'delivered': false}, 1);
      await admin.auditLog({'action': 'user.block'}, 1);
      final counts = await admin.requestCounts();
      expect(counts, isNotEmpty);

      final reports = await admin.reports();
      expect(reports.map((r) => r.key), contains('revenue'));
      for (final report in reports) {
        final data = await admin.report(report.path, {
          'date_from': '2026-01-01',
          'date_to': '2026-12-31',
        });
        expect(data, isNotEmpty, reason: report.key);
      }
      for (final kind in [
        'users',
        'suppliers',
        'payments',
        'requests',
        'audit-logs',
      ]) {
        final file = await admin.export('admin/exports/$kind/', {});
        expect(file.name, endsWith('.csv'));
        expect(file.bytes, isNotEmpty);
      }
    });

    test('admin works on a request', () async {
      final admin = await _app('admin@demo.com');
      final repository = admin.read(adminRepositoryProvider);
      final open = (await repository.requests({
        'status': 'SUPPLIERS_CONTACTED',
      }, 1)).items;
      final card = open.isNotEmpty
          ? open.first
          : (await repository.requests({}, 1)).items.first;
      final me = await admin.read(authRepositoryProvider).me();
      await repository.assignRequest(card.id, me.id);
      await repository.addRequestNote(card.id, 'Live test note');
      final request = await repository.request(card.id);
      expect(request.assignedToId, me.id);
      expect(request.adminNotes.map((n) => n.text), contains('Live test note'));
      expect(request.customerContactEmail, isNotEmpty);
      await repository.suggestSuppliers(request.items.first.id);
      if (request.isOpen) {
        await repository.updateRequest(card.id, {
          'landmark': 'Near the lake',
          'note': 'Customer called',
        });
        expect((await repository.request(card.id)).landmark, 'Near the lake');
      }
    });

    test('admin plans and master data', () async {
      final admin = (await _app(
        'admin@demo.com',
      )).read(adminRepositoryProvider);
      final stamp = '${DateTime.now().millisecondsSinceEpoch}';
      await admin.savePlan(null, {
        'name': 'Live $stamp',
        'price': '99.00',
        'duration_months': 3,
        'max_active_listings': 2,
        'is_active': false,
      });
      final plan = (await admin.plans()).firstWhere(
        (p) => p.name == 'Live $stamp',
      );
      await admin.savePlan(plan.id, {'price': '149.00'});
      await admin.deletePlan(plan.id);
      expect((await admin.plans()).any((p) => p.id == plan.id), isFalse);

      for (final kind in ['categories', 'event-types', 'venue-types']) {
        await admin.catalogSave(kind, null, {'name': 'Live $stamp'});
        final row = (await admin.catalogList(
          kind,
        )).firstWhere((r) => r['name'] == 'Live $stamp');
        final id = row['id'] as int;
        await admin.catalogSave(kind, id, {'is_active': false});
        await admin.catalogAction(kind, id, 'delete');
      }
      final state = (await admin.catalogList('states')).first['id'] as int;
      await admin.catalogSave('districts', null, {
        'name': 'Live $stamp',
        'state_id': state,
      });
      final district =
          (await admin.catalogList('districts', {
                'state_id': state,
              })).firstWhere((r) => r['name'] == 'Live $stamp')['id']
              as int;
      await admin.catalogAction('districts', district, 'deactivate');
      await admin.catalogSearch('cities', {'search': 'pun'}, 1);
      await admin.catalogSearch('pincodes', {'pincode': '411'}, 1);

      final sample = await admin.csvSample('states');
      expect(utf8.decode(sample.bytes), contains('gst_code'));
      final check = await admin.importCsv(
        'states',
        await _file('states.csv', sample.bytes),
        dryRun: true,
      );
      // The sample rows are in the database already, so nothing would change.
      expect(check.created, 0);
      final pincodes = await _file(
        'pincodes.csv',
        utf8.encode('pincode,area_name,city,state_code\n411001,Camp,Pune,MH\n'),
      );
      await admin.importCsv('pincodes', pincodes, dryRun: false);
      final places = await (await _app())
          .read(catalogRepositoryProvider)
          .placesForPincode('411001');
      expect(places.single.name, 'Pune');
      try {
        await admin.importCsv(
          'cities',
          await _file('cities.csv', utf8.encode('name,state_code\nX,ZZ\n')),
          dryRun: true,
        );
        fail('row errors expected');
      } on ApiException catch (error) {
        expect(error.raw['rows'], isA<List<Object?>>());
      }
    });
  });
}
