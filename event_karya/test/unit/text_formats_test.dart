import 'package:event_karya/core/utils/format.dart';
import 'package:event_karya/core/utils/validators.dart';
import 'package:event_karya/data/models/event_timing.dart';
import 'package:event_karya/data/models/listing_text.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('ListingText', () {
    test('keeps every part in one round trip', () {
      const text = ListingText(
        description: 'Two halls.\n\nFree parking.',
        menus: [
          ListingMenu(name: 'Gold', price: '850', items: 'Paneer, Dal'),
          ListingMenu(name: 'Silver', price: '600.50'),
        ],
        locations: [LocationRate(name: 'Taj', inside: '1000', outside: '')],
        extraEvents: ['Munj', 'Barsa'],
        venue: VenueDetails(
          type: 'Lawn',
          setting: 'Outdoor',
          capacity: '500',
          address: 'Baner, Pune',
          veg: '700',
        ),
      );
      final back = ListingText.decode(text.encode());
      expect(back.encode(), text.encode());
      expect(back.description, text.description);
      expect(back.menus.first.items, 'Paneer, Dal');
      expect(back.locations.single.inside, '1000');
      expect(back.extraEvents, ['Munj', 'Barsa']);
      expect(back.venue.veg, '700');
      expect(back.venue.isReady, isTrue);
    });

    test('leaves plain text alone', () {
      const plain = 'Menu pricing\nask us\n\nVenue details\nby phone';
      expect(ListingText.decode(plain).encode(), plain);
      expect(ListingText.decode('').description, '');
    });
  });

  group('EventTiming', () {
    test('round trip with the next day and notes', () {
      const timing = EventTiming(period: 'Night', start: '21:30', end: '02:00');
      final notes = timing.toNotes('Vegetarian only');
      expect(
        notes,
        'Event timing: Night from 21:30 to 02:00 (next day)\nVegetarian only',
      );
      final (back, rest) = EventTiming.fromNotes(notes);
      expect(back.describe(), timing.describe());
      expect(rest, 'Vegetarian only');
    });

    test('ordinary notes are not timing', () {
      final (timing, rest) = EventTiming.fromNotes('Event timing: soon');
      expect(timing.period, isEmpty);
      expect(rest, 'Event timing: soon');
    });
  });

  test('money uses Indian grouping', () {
    expect(money('1234567.00'), '₹12,34,567');
    expect(money('499.50'), '₹499.50');
  });

  test('answer time is never negative or zero hours', () {
    expect(responseTime(-0.004), 'Under 1 min');
    expect(responseTime(0.5), '30 min');
    expect(responseTime(3.46), '3.5 h');
    expect(responseTime(72), '3 days');
  });

  test('validators follow the backend rules', () {
    expect(Validators.pincode('411045'), isNull);
    expect(Validators.pincode('011045'), isNotNull);
    expect(Validators.amount('10.555'), isNotNull);
    expect(Validators.amount('0'), isNotNull);
    expect(Validators.ifsc('hdfc0001234'), isNull);
    expect(Validators.ifsc('HDFC1001234'), isNotNull);
    expect(Validators.accountNumber('12345678'), isNotNull);
    expect(Validators.phone('+91 98765-43210'), isNull);
    expect(Validators.password('12345678'), isNotNull);
  });
}
