import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:event_karya/core/network/api_client.dart';
import 'package:event_karya/core/providers.dart';
import 'package:event_karya/core/storage/session_store.dart';
import 'package:event_karya/core/theme/app_theme.dart';
import 'package:event_karya/data/models/account.dart';
import 'package:event_karya/features/account/account_screens.dart';
import 'package:event_karya/features/authentication/auth_controller.dart';
import 'package:event_karya/features/authentication/password_screens.dart';
import 'package:event_karya/features/authentication/register_screen.dart';
import 'package:event_karya/features/customer/home/invitation_screen.dart';
import 'package:event_karya/features/customer/planner/planner_screen.dart';
import 'package:event_karya/features/supplier/application/business_form.dart';
import 'package:event_karya/features/supplier/listings/listing_form_screen.dart';
import 'package:event_karya/features/support/ticket_screens.dart';
import 'package:event_karya/shared/widgets/forms.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Answers every call from memory and remembers what was sent.
class _Backend implements HttpClientAdapter {
  final answers = <String, (int, Object)>{};
  final calls = <(String, String)>[];

  /// Calls that save something, not the ones that only load lists.
  Iterable<(String, String)> get saves => calls.where(
    (call) =>
        call.$1 != 'GET' && !call.$2.contains(RegExp('catalog|browse|notif')),
  );

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? body,
    Future<void>? cancel,
  ) async {
    calls.add((options.method, options.path));
    final answer = answers.entries
        .where((entry) => options.path.contains(entry.key))
        .firstOrNull
        ?.value;
    return ResponseBody.fromString(
      jsonEncode(answer?.$2 ?? const {'results': <Object>[]}),
      answer?.$1 ?? 200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  late _Backend backend;

  Future<ProviderContainer> open(
    WidgetTester tester,
    Widget page, {
    bool signedIn = true,
  }) async {
    // A tall phone, so that whole forms are built and can be tapped.
    tester.view
      ..physicalSize = const Size(420, 900)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    final container = ProviderContainer(
      overrides: [
        prefsProvider.overrideWithValue(prefs),
        apiClientProvider.overrideWithValue(
          ApiClient(
            store: MemorySessionStore(),
            baseUrl: 'http://test/api/v1',
            dio: Dio()..httpClientAdapter = backend,
          ),
        ),
      ],
    );
    addTearDown(container.dispose);
    if (signedIn) {
      container
          .read(authProvider.notifier)
          .setUser(
            AppUser.fromJson({
              'id': 1,
              'email': 'test@example.com',
              'first_name': 'Test',
              'role': 'CUSTOMER',
              'is_customer': true,
            }),
          );
    }
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp.router(
          theme: AppTheme.of(AppSide.customer, Brightness.light),
          routerConfig: GoRouter(
            routes: [GoRoute(path: '/', builder: (_, _) => page)],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    return container;
  }

  Finder field(String label) => find.widgetWithText(TextFormField, label);

  Future<void> type(WidgetTester tester, String label, String text) async {
    await tester.ensureVisible(field(label));
    await tester.enterText(field(label), text);
    await tester.pump();
  }

  Future<void> tap(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text));
    await tester.pumpAndSettle();
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  setUp(() => backend = _Backend());

  testWidgets('sign-up asks for a real email before sending a code', (
    tester,
  ) async {
    await open(tester, const RegisterScreen(), signedIn: false);
    await tap(tester, 'Send code');
    expect(find.text('Enter your email.'), findsOneWidget);
    await type(tester, 'Email', 'a@b..com');
    expect(find.text('Enter a valid email address.'), findsOneWidget);
    await tap(tester, 'Send code');
    expect(backend.saves, isEmpty);
    await type(tester, 'Email', 'a@b.com');
    expect(find.text('Enter a valid email address.'), findsNothing);
    await tap(tester, 'Send code');
    expect(backend.saves, hasLength(1));
  });

  testWidgets('the server message goes away when the field is edited', (
    tester,
  ) async {
    backend.answers['auth/'] = (
      400,
      {
        'message': 'Please correct the errors.',
        'errors': {
          'email': ['Already used.'],
        },
      },
    );
    await open(tester, const RegisterScreen(), signedIn: false);
    await type(tester, 'Email', 'a@b.com');
    await tap(tester, 'Send code');
    expect(find.text('Already used.'), findsOneWidget);
    await type(tester, 'Email', 'c@b.com');
    expect(find.text('Already used.'), findsNothing);
  });

  testWidgets('a new password must be new and typed twice', (tester) async {
    await open(tester, const ChangePasswordScreen());
    final button = find.widgetWithText(BusyButton, 'Change password');
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(find.text('Enter your current password.'), findsOneWidget);
    expect(find.text('Enter a password.'), findsOneWidget);
    expect(find.text('Enter the new password again.'), findsOneWidget);
    await type(tester, 'Current password', 'secret-12');
    await type(tester, 'New password', 'secret-12');
    await type(tester, 'New password again', 'secret-13');
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(find.textContaining('different from the old one'), findsOneWidget);
    expect(find.text('The passwords do not match.'), findsOneWidget);
    expect(backend.saves, isEmpty);
  });

  testWidgets('the profile needs a phone number, place and address', (
    tester,
  ) async {
    backend.answers['customer/profile'] = (200, {'full_name': 'Test'});
    await open(tester, const ProfileScreen());
    await tap(tester, 'Save profile');
    expect(find.text('Enter your phone number.'), findsOneWidget);
    expect(find.text('Enter a valid 6-digit pincode.'), findsOneWidget);
    expect(find.text('Choose the city or village.'), findsOneWidget);
    expect(find.text('Address is required.'), findsOneWidget);
    expect(backend.saves, isEmpty);
    // The first wrong field was scrolled back into view.
    expect(tester.getTopLeft(field('Phone number')).dy, greaterThan(0));
  });

  testWidgets('a complete profile is saved', (tester) async {
    backend.answers['customer/profile'] = (
      200,
      {
        'full_name': 'Test',
        'city_id': 5,
        'city': 'Pune',
        'state_id': 2,
        'state': 'Maharashtra',
        'pincode': '411001',
        'address': 'Main road',
      },
    );
    await open(tester, const ProfileScreen());
    await type(tester, 'Phone number', '+91 98765 43210');
    await tap(tester, 'Save profile');
    expect(backend.saves.map((call) => call.$1), ['PATCH', 'PATCH']);
  });

  testWidgets('a ticket needs a topic, a subject and a message', (
    tester,
  ) async {
    await open(tester, const NewTicketScreen());
    await tap(tester, 'Send');
    expect(find.text('Choose a topic.'), findsOneWidget);
    expect(find.text('A subject is required.'), findsOneWidget);
    expect(find.text('A message is required.'), findsOneWidget);
    expect(backend.saves, isEmpty);
  });

  testWidgets('an invitation shows its missing fields', (tester) async {
    await open(tester, const InvitationScreen());
    await tap(tester, 'Share the card');
    expect(find.text('Add the names.'), findsOneWidget);
    expect(find.text('Choose the date.'), findsOneWidget);
    expect(find.text('Place is required.'), findsOneWidget);
  });

  testWidgets('the planner stops at missing event details', (tester) async {
    await open(tester, const PlannerScreen());
    await tap(tester, 'Next: location');
    expect(find.text('Choose an event type.'), findsOneWidget);
    expect(find.text('Choose the date.'), findsOneWidget);
    expect(find.textContaining('Enter a whole number'), findsOneWidget);
    expect(find.text('Where is it?'), findsNothing);
  });

  testWidgets('the supplier application checks its first page', (tester) async {
    var saved = false;
    await open(
      tester,
      Scaffold(body: BusinessForm(onSave: (_, _) async => saved = true)),
    );
    await type(tester, 'Business name', '---');
    await type(tester, 'Aadhaar number (optional)', '1234');
    await type(tester, 'Instagram (optional)', 'facebook.com/me');
    await type(tester, 'Google Maps link (optional)', 'example.com');
    await tap(tester, 'Continue');
    expect(
      find.text('Business name needs letters or numbers.'),
      findsOneWidget,
    );
    expect(find.text('An Aadhaar number has 12 digits.'), findsOneWidget);
    expect(find.text('This is not an Instagram link.'), findsOneWidget);
    expect(find.text('This is not a Google Maps link.'), findsOneWidget);
    expect(find.text('Choose the city or village.'), findsOneWidget);
    expect(find.text('Step 1 of 2'), findsOneWidget);
    expect(saved, isFalse);
    // Real map links of both kinds are fine.
    for (final link in ['maps.app.goo.gl/x', 'www.google.co.in/maps/x']) {
      await type(tester, 'Google Maps link (optional)', link);
      expect(find.text('This is not a Google Maps link.'), findsNothing);
    }
  });

  testWidgets('a listing shows every missing field at once', (tester) async {
    await open(tester, const ListingFormScreen());
    await tap(tester, 'Save and add photos');
    expect(find.text('Choose the category.'), findsOneWidget);
    expect(find.text('Title is required.'), findsOneWidget);
    expect(find.text('Enter the price.'), findsOneWidget);
    expect(find.text('This text is required.'), findsOneWidget);
    expect(
      find.text('Choose at least one city, or all cities.'),
      findsOneWidget,
    );
    expect(backend.saves, isEmpty);
  });

  testWidgets('a number sheet refuses a number that is too large', (
    tester,
  ) async {
    String? result;
    await open(
      tester,
      Scaffold(
        body: Builder(
          builder: (context) => TextButton(
            onPressed: () => showTextSheet(
              context,
              title: 'Quantity',
              label: 'Number',
              action: 'Set',
              digits: AppField.digits(4),
              validator: (value) => value == '5' ? null : 'Not this one.',
              onSubmit: (text) async => result = text,
            ),
            child: const Text('Open'),
          ),
        ),
      ),
    );
    await tap(tester, 'Open');
    await type(tester, 'Number', '9999');
    await tap(tester, 'Set');
    expect(find.text('Not this one.'), findsOneWidget);
    expect(result, isNull);
    await type(tester, 'Number', '5');
    await tap(tester, 'Set');
    expect(result, '5');
  });
}
