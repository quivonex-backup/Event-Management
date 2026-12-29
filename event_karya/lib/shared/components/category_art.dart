import 'package:material_ui/material_ui.dart';

import '../../data/models/listing_text.dart';

/// The website's sample photo for a service category.
String categoryPhoto(String category) {
  bool has(String pattern) =>
      RegExp(pattern, caseSensitive: false).hasMatch(category);
  final name = has('anniversary')
      ? 'anniversary'
      : has('birthday')
      ? 'birthday'
      : has('corporate|conference')
      ? 'corporate'
      : has('mehndi|mehendi|henna')
      ? 'mehndi'
      : has('makeup|bridal|beauty|salon')
      ? 'makeup'
      : has('invit|card|stationery|print')
      ? 'invite'
      : has('cater|food|dining|sweet')
      ? 'catering'
      : has('tent|mandap')
      ? 'mandap'
      : has('light')
      ? 'lighiting'
      : has('decor|flor|flower|stage')
      ? 'decor'
      : has(r'\bband\b|brass|baraat|dhol')
      ? 'band'
      : has('music|dj|sound|anchor|choreo')
      ? 'dj'
      : has('video|cinema|film')
      ? 'video'
      : has('photo')
      ? 'photo'
      : isVenueCategory(category)
      ? 'venue'
      : 'reception';
  return 'assets/images/cat_$name.jpg';
}

String eventPhoto(String event) {
  bool has(String pattern) =>
      RegExp(pattern, caseSensitive: false).hasMatch(event);
  if (has('birth')) return 'assets/images/cat_birthday.jpg';
  if (has('anniversary')) return 'assets/images/cat_anniversary.jpg';
  if (has('marriage|wedding')) return 'assets/images/ev_wedding.jpg';
  if (has('haldi|holi|sangeet')) return 'assets/images/ev_gulal.jpg';
  if (has('reception')) return 'assets/images/ev_wedding.jpg';
  if (has('engage')) return 'assets/images/cat_engagement.png';
  if (has('corporate|conference|office')) {
    return 'assets/images/cat_corporate.jpg';
  }
  if (has('puja|house|religious')) return 'assets/images/cat_mandap.jpg';
  return 'assets/images/cat_reception.jpg';
}

/// Stands in for a listing photo. Labelled, so nobody takes it for the
/// supplier's own work.
class SamplePhoto extends StatelessWidget {
  const SamplePhoto({super.key, required this.category, this.label = true});

  final String category;

  final bool label;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      Image.asset(categoryPhoto(category), fit: BoxFit.cover, cacheWidth: 700),
      if (label)
        Positioned(
          left: 8,
          bottom: 8,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: Colors.black54,
              borderRadius: BorderRadius.circular(6),
            ),
            child: const Text(
              'Sample photo',
              style: TextStyle(color: Colors.white, fontSize: 11),
            ),
          ),
        ),
    ],
  );
}
