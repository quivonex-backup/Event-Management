import 'package:event_karya/core/constants/app_config.dart';
import 'package:event_karya/core/utils/validators.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  void check(
    String name,
    String? Function(String?) validator, {
    required List<String> good,
    required List<String?> bad,
  }) => test(name, () {
    for (final value in good) {
      expect(validator(value), isNull, reason: '"$value" is right');
    }
    for (final value in bad) {
      expect(validator(value), isNotNull, reason: '"$value" is wrong');
    }
  });

  check(
    'email',
    Validators.email,
    good: ['a@b.in', ' name.last+tag@mail.example.com ', 'A_B@X-Y.co.in'],
    bad: [
      null,
      '',
      '   ',
      'name',
      'name@mail',
      'a@b..com',
      'a..b@mail.com',
      '.a@mail.com',
      'a,b@mail.com',
      'a b@mail.com',
      'a@-mail.com',
      'a@mail.c',
      '${'a' * 250}@mail.com',
    ],
  );
  check(
    'phone',
    Validators.phone,
    good: ['9876543210', '+91 98765 43210', '98765-43210', '02048509900'],
    bad: [
      null,
      '',
      '12345',
      '987654321',
      '98765abcde',
      '9' * 14,
      '++919876543',
    ],
  );
  check(
    'optional phone',
    (value) => Validators.phone(value, optional: true),
    good: ['', '9876543210'],
    bad: ['12345'],
  );
  check(
    'person name',
    Validators.personName,
    good: ['Kalia', 'A. D\'Souza', 'गौरव', 'Anne-Marie'],
    bad: [null, '', '  ', '12345', 'Ravi2', '...', 'A'],
  );
  check(
    'title',
    Validators.title,
    good: ['24 Frames', 'लग्न', 'DJ'],
    bad: [null, '', '  ', '---', '!!!'],
  );
  check(
    'password',
    Validators.password,
    good: ['letters12', 'a b c d e'],
    bad: [null, '', 'short1', '1234567890', 'a' * 129],
  );
  check(
    'code',
    Validators.otp,
    good: ['012345'],
    bad: [null, '', '12345', 'abcdef'],
  );
  check(
    'pincode',
    Validators.pincode,
    good: ['411001'],
    bad: [null, '', '011001', '41100', '4110011'],
  );
  check(
    'amount',
    Validators.amount,
    good: ['1', '99.50', '${Limits.maxPrice}'],
    bad: [null, '', '0', '0.00', '1.234', '1.2.3', '.', '100000000', '1e5'],
  );
  check(
    'amount that may be 0',
    (value) => Validators.amount(value, zero: true),
    good: ['0', '10'],
    bad: ['', '-1'],
  );
  check(
    'Aadhaar number',
    Validators.aadhaar,
    good: ['', '234567890123', '2345 6789 0123'],
    bad: ['12345', '123456789012', '012345678901', 'XXXXXXXX1234'],
  );
  check(
    'link',
    Validators.link,
    good: ['', 'example.com', 'https://www.example.co.in/a?b=c'],
    bad: [
      'example',
      'my shop.com',
      'ftp://example.com',
      'https://',
      'https://a..com',
      '@handle',
      'https://example.com/${'a' * 500}',
    ],
  );
  check(
    'link to one site',
    (value) => Validators.link(value, sites: const ['instagram.com']),
    good: ['instagram.com/shop', 'https://www.instagram.com/shop'],
    bad: ['facebook.com/shop', 'notinstagram.com/shop'],
  );
  check(
    'IFSC',
    Validators.ifsc,
    good: ['HDFC0001234', 'hdfc0001234'],
    bad: [null, '', 'HDFC1001234', 'HDFC000123'],
  );
}
