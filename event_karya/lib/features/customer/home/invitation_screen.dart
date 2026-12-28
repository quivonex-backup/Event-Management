import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/components/device_actions.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../customer_providers.dart';

const _designs = [
  'Shubh Vivah',
  'Mandap',
  'Marigold',
  'Palace',
  'Classic',
  'Garden',
  'Moonlit',
  'Minimal',
  'Pastel',
  'Neelkanth',
  'New Beginnings',
  'At Last',
  'Beyond Words',
  'Sangeet Night',
  'Haldi Glow',
  'Mehndi',
  'Royal Udaipur',
  'Lotus Pond',
  'Banaras',
  'Jaipur Pink',
];

/// The website's choice of designs for each kind of event.
List<String> _designsFor(String event) {
  bool has(String pattern) =>
      RegExp(pattern, caseSensitive: false).hasMatch(event);
  if (has('haldi')) return ['Haldi Glow', 'Marigold', 'Jaipur Pink', 'Garden'];
  if (has('mehe?ndi')) return ['Mehndi', 'Garden', 'Neelkanth', 'Lotus Pond'];
  if (has('sangeet|cocktail')) {
    return ['Sangeet Night', 'Moonlit', 'Palace', 'Neelkanth'];
  }
  if (has('engagement|anniversary|reception')) {
    return [
      'At Last',
      'Beyond Words',
      'Royal Udaipur',
      'Moonlit',
      'Garden',
      'Classic',
    ];
  }
  if (has('birthday|party')) {
    return ['Pastel', 'Moonlit', 'Jaipur Pink', 'Sangeet Night', 'Garden'];
  }
  if (has('baby|naming')) {
    return ['New Beginnings', 'Pastel', 'Garden', 'Lotus Pond'];
  }
  if (has('corporate|conference|business')) {
    return ['Minimal', 'Classic', 'Neelkanth', 'Palace'];
  }
  if (has('house|puja|religious')) {
    return ['Marigold', 'Mandap', 'Banaras', 'Lotus Pond'];
  }
  if (has('wedding|marriage')) return _designs;
  return ['Classic', 'Minimal', 'Garden', 'Moonlit', 'Pastel', 'Palace'];
}

/// Fill in names, date and place, pick a design, share the picture.
class InvitationScreen extends ConsumerStatefulWidget {
  const InvitationScreen({super.key});

  @override
  ConsumerState<InvitationScreen> createState() => _InvitationScreenState();
}

class _InvitationScreenState extends ConsumerState<InvitationScreen>
    with FormErrors {
  static const _fallbackEvents = [
    'Wedding',
    'Engagement',
    'Birthday',
    'Anniversary',
    'Baby shower',
    'Housewarming',
    'Corporate event',
  ];

  final _card = GlobalKey();
  final _names = TextEditingController();
  final _venue = TextEditingController();
  String _event = 'Wedding';
  String _design = _designs.first;
  bool _saveTheDate = false;
  DateTime? _date;

  @override
  void dispose() {
    _names.dispose();
    _venue.dispose();
    super.dispose();
  }

  Future<void> _share() async {
    if (!validateForm()) {
      showToast(context, 'Please check the marked fields.', error: true);
      return;
    }
    final boundary =
        _card.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    // 1500 pixels wide, sharp enough for WhatsApp and small prints.
    final image = await boundary.toImage(
      pixelRatio: 1500 / boundary.size.width,
    );
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    await shareBytes(
      '${_event.toLowerCase().replaceAll(RegExp('[^a-z0-9]+'), '-')}-invitation.png',
      data!.buffer.asUint8List(),
      mimeType: 'image/png',
    );
  }

  @override
  Widget build(BuildContext context) {
    final types = ref.watch(eventTypesProvider).value ?? const [];
    final events = <String>{
      ...types.isEmpty ? _fallbackEvents : types.map((type) => type.name),
      'Haldi',
      'Mehndi',
      'Sangeet',
      _event,
    };
    final designs = _designsFor(_event);
    return Scaffold(
      appBar: AppBar(title: const Text('Invitation cards')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 40),
        children: [
          PageWidth(
            max: 520,
            child: Form(
              key: formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  RepaintBoundary(
                    key: _card,
                    child: InvitationCard(
                      design: _design,
                      event: _event,
                      names: _names.text.trim(),
                      venue: _venue.text.trim(),
                      date: _date,
                      saveTheDate: _saveTheDate,
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    height: 104,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: designs.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 10),
                      itemBuilder: (context, index) {
                        final design = designs[index];
                        final active = design == _design;
                        return Semantics(
                          button: true,
                          selected: active,
                          label: design,
                          child: GestureDetector(
                            onTap: () => setState(() => _design = design),
                            child: Container(
                              padding: const EdgeInsets.all(3),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  width: 2,
                                  color: active
                                      ? context.scheme.primary
                                      : Colors.transparent,
                                ),
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(8),
                                child: Image.asset(
                                  InvitationCard.artwork(design),
                                  width: 75,
                                  fit: BoxFit.cover,
                                  cacheWidth: 220,
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: 18),
                  AppDropdown<String>(
                    label: 'Event',
                    value: _event,
                    options: {for (final event in events) event: event},
                    onChanged: (value) => setState(() {
                      _event = value!;
                      if (!_designsFor(_event).contains(_design)) {
                        _design = _designsFor(_event).first;
                      }
                    }),
                  ),
                  AppField(
                    controller: _names,
                    label: 'Names',
                    hint: 'Veera & Aarav',
                    maxLength: 60,
                    capital: TextCapitalization.words,
                    validator: (value) => (value ?? '').trim().isEmpty
                        ? 'Add the names.'
                        : Validators.title(value, 'This text'),
                    onChanged: (_) => setState(() {}),
                  ),
                  DateField(
                    label: 'Date',
                    value: _date,
                    first: DateTime.now(),
                    validator: (value) =>
                        value == null ? 'Choose the date.' : null,
                    onChanged: (value) => setState(() => _date = value),
                  ),
                  AppField(
                    controller: _venue,
                    label: 'Place',
                    hint: 'Udaipur, Rajasthan',
                    maxLength: 80,
                    capital: TextCapitalization.words,
                    validator: (value) => Validators.title(value, 'Place'),
                    onChanged: (_) => setState(() {}),
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Save the date card'),
                    value: _saveTheDate,
                    onChanged: (value) => setState(() => _saveTheDate = value),
                  ),
                  const SizedBox(height: 8),
                  BusyButton(
                    label: 'Share the card',
                    icon: Icons.ios_share_rounded,
                    onPressed: _share,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Drawn on a 600 by 750 canvas with the website's text positions.
class InvitationCard extends StatelessWidget {
  const InvitationCard({
    super.key,
    required this.design,
    required this.event,
    required this.names,
    required this.venue,
    required this.date,
    required this.saveTheDate,
  });

  final String design;
  final String event;
  final String names;
  final String venue;
  final DateTime? date;
  final bool saveTheDate;

  static String artwork(String design) =>
      'assets/images/invitations/'
      '${design.toLowerCase().replaceAll(' ', '_')}.jpg';

  String get _sample {
    bool has(String pattern) =>
        RegExp(pattern, caseSensitive: false).hasMatch(event);
    if (has(
      'wedding|engagement|marriage|anniversary|reception|haldi|mehe?ndi|'
      'sangeet',
    )) {
      return 'Veera & Aarav';
    }
    if (has('corporate|business|conference')) return 'Annual Summit';
    return has('birthday') ? 'Aarav' : 'The Sharma Family';
  }

  @override
  Widget build(BuildContext context) {
    final dark = const [
      'Moonlit',
      'Neelkanth',
      'Sangeet Night',
    ].contains(design);
    final accent = Color(dark ? 0xFFF7CF82 : 0xFF98601D);
    final ink = Color(
      dark
          ? 0xFFFFF5DE
          : const ['Garden', 'Mehndi', 'New Beginnings'].contains(design)
          ? 0xFF234E40
          : 0xFF782537,
    );
    final shift = switch (design) {
      'Palace' || 'Banaras' => -65.0,
      'Sangeet Night' => -38.0,
      'Shubh Vivah' => 25.0,
      _ => 0.0,
    };

    Widget line(
      String text, {
      required double top,
      required double size,
      required double width,
      Color? color,
      double spacing = 0,
      bool italic = false,
    }) => Positioned(
      top: top + shift,
      left: (600 - width) / 2,
      width: width,
      height: size * 1.35,
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          text,
          textScaler: TextScaler.noScaling,
          style: TextStyle(
            fontFamily: AppTheme.serif,
            fontStyle: italic ? FontStyle.italic : FontStyle.normal,
            fontSize: size,
            height: 1.2,
            letterSpacing: spacing,
            color: color ?? ink,
          ),
        ),
      ),
    );

    return ClipRRect(
      borderRadius: BorderRadius.circular(14),
      child: AspectRatio(
        aspectRatio: 600 / 750,
        child: FittedBox(
          child: SizedBox(
            width: 600,
            height: 750,
            child: Stack(
              children: [
                Positioned.fill(
                  child: Image.asset(artwork(design), fit: BoxFit.fill),
                ),
                line(
                  saveTheDate ? 'SAVE THE DATE' : 'YOU ARE INVITED',
                  top: 216,
                  size: 20,
                  width: 365,
                  spacing: 3,
                  color: accent,
                ),
                line(event, top: 258, size: 34, width: 365),
                Positioned(
                  top: 318 + shift,
                  left: 216,
                  width: 168,
                  child: Row(
                    children: [
                      Expanded(child: Container(height: 1, color: accent)),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 9),
                        child: Transform.rotate(
                          angle: .785,
                          child: Container(width: 8, height: 8, color: accent),
                        ),
                      ),
                      Expanded(child: Container(height: 1, color: accent)),
                    ],
                  ),
                ),
                line(
                  names.isEmpty ? _sample : names,
                  top: 344,
                  size: 62,
                  width: 415,
                  italic: true,
                ),
                line(
                  dayLong(date ?? DateTime(DateTime.now().year + 1, 12, 12)),
                  top: 441,
                  size: 22,
                  width: 400,
                ),
                line(
                  venue.isEmpty ? 'Udaipur, Rajasthan' : venue,
                  top: 486,
                  size: 23,
                  width: 315,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
