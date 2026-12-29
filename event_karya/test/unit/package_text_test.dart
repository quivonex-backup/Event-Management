import 'package:event_karya/data/models/package.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const rows = [
    PackageService(
      category: 'Decoration (stage)',
      details: 'Flowers\nLights',
      price: '60000',
    ),
    PackageService(
      category: 'Catering',
      price: '350.50',
      priceUnit: 'PER_PLATE',
    ),
  ];

  test('package rows survive a trip through the description', () {
    final json = PackageText.read({
      'is_package': true,
      'description': PackageText.write('Our best package.', rows),
      'package_businesses': <Object>[],
    });
    expect(json['description'], 'Our best package.');
    final back = json['package_businesses'] as List;
    expect(back.first, {
      'category': 'Decoration (stage)',
      'details': 'Flowers, Lights',
      'price': '60000',
      'price_unit': 'PER_EVENT',
    });
    expect((back.last as Map)['price_unit'], 'PER_PLATE');
  });

  test('a single service keeps its text', () {
    final json = {
      'is_package': false,
      'description': PackageText.write('Text', rows),
    };
    expect(PackageText.read(json), same(json));
  });

  test('food in a package is priced by the guests', () {
    expect(rows.last.totalFor(100), 35050);
    expect(rows.first.totalFor(100), 60000);
  });
}
