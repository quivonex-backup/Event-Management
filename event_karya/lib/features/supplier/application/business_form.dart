import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/network/api_client.dart';
import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/json.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/common.dart';
import '../../../data/models/package.dart';
import '../../../data/requests/package_requests.dart';
import '../../../shared/components/device_actions.dart';
import '../../../shared/components/place_picker.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/forms.dart';
import '../../authentication/auth_controller.dart';
import 'business_rows.dart';

/// The supplier application in two steps, or with a [profile] the same
/// details on one page to change them.
class BusinessForm extends ConsumerStatefulWidget {
  const BusinessForm({super.key, this.profile, required this.onSave});

  final BusinessProfile? profile;
  final Future<void> Function(
    BusinessProfileRequest request,
    Map<String, UploadFile> papers,
  )
  onSave;

  @override
  ConsumerState<BusinessForm> createState() => _BusinessFormState();
}

class _BusinessFormState extends ConsumerState<BusinessForm> with FormErrors {
  late final _isNew = widget.profile == null;
  late final String _draftKey =
      'supplier_application_${ref.read(authProvider).user?.id}';
  late final JsonMap _draft = _isNew ? _readDraft() : const {};
  late final _prefs = ref.read(prefsProvider);

  TextEditingController _field(String key, String? saved) =>
      TextEditingController(text: _draft.textOrNull(key) ?? saved);

  late final _business = _field('business', widget.profile?.businessName);
  late final _owner = _field(
    'owner',
    widget.profile?.ownerName ?? ref.read(authProvider).user?.name,
  );
  late final _pincode = _field('pincode', widget.profile?.pincode);
  late final _address = _field('address', widget.profile?.address);
  late final _map = _field('map', widget.profile?.googleMapUrl);
  late final _about = _field('about', widget.profile?.about);
  late final _aadhaar = TextEditingController(
    text: widget.profile?.aadhaarNumber,
  );
  late final _visiting = _field('visiting', widget.profile?.visitingCard);
  late final _shopAct = _field('shop_act', widget.profile?.shopActNumber);
  late final _instagram = _field('instagram', widget.profile?.instagramUrl);
  late final _facebook = _field('facebook', widget.profile?.facebookUrl);
  late final _youtube = _field('youtube', widget.profile?.youtubeUrl);
  late final _website = _field('website', widget.profile?.websiteUrl);
  late City? _city = _savedCity();
  late bool _isPackage = _isNew
      ? _draft.flag('is_package')
      : widget.profile!.isPackage;
  late final List<BusinessRow> _rows = [
    for (final row
        in _isNew
            ? _draft.list('rows', PackageService.fromJson)
            : widget.profile!.businesses)
      BusinessRow(row),
  ];
  final _papers = <String, UploadFile>{};
  int _step = 0;

  Map<String, TextEditingController> get _drafted => {
    'business': _business,
    'owner': _owner,
    'pincode': _pincode,
    'address': _address,
    'map': _map,
    'about': _about,
    'visiting': _visiting,
    'shop_act': _shopAct,
    'instagram': _instagram,
    'facebook': _facebook,
    'youtube': _youtube,
    'website': _website,
  };

  @override
  void initState() {
    super.initState();
    if (_isNew && _rows.isEmpty) _rows.add(BusinessRow());
  }

  @override
  void dispose() {
    for (final field in [..._drafted.values, _aadhaar]) {
      field.dispose();
    }
    for (final row in _rows) {
      row.dispose();
    }
    super.dispose();
  }

  JsonMap _readDraft() {
    final saved = ref.read(prefsProvider).getString(_draftKey);
    if (saved == null) return const {};
    try {
      return jsonDecode(saved) as JsonMap;
    } on FormatException {
      return const {};
    }
  }

  City? _savedCity() {
    if (_draft.integerOrNull('city_id') case final int id) {
      return City(
        id,
        _draft.text('city'),
        stateId: _draft.integer('state_id'),
        state: _draft.text('state'),
      );
    }
    final profile = widget.profile;
    return profile?.cityId == null
        ? null
        : City(
            profile!.cityId!,
            profile.city,
            stateId: profile.stateId ?? 0,
            state: profile.state,
          );
  }

  /// Keeps an unsent application on this phone. The Aadhaar number and the
  /// papers are left out on purpose.
  void _saveDraft() {
    if (!_isNew) return;
    unawaited(
      _prefs.setString(
        _draftKey,
        jsonEncode({
          for (final MapEntry(:key, :value) in _drafted.entries)
            key: value.text,
          if (_city case final city?) ...{
            'city_id': city.id,
            'city': city.name,
            'state_id': city.stateId,
            'state': city.state,
          },
          'is_package': _isPackage,
          'rows': [
            for (final row in _rows)
              if (!row.isEmpty) row.value.toJson(),
          ],
        }),
      ),
    );
  }

  Future<void> _next() async {
    if (await submitForm(() async {}) && mounted) setState(() => _step = 1);
  }

  Future<void> _save() async {
    final rows = [
      for (final row in _isPackage ? _rows : _rows.take(1))
        if (!row.isEmpty) row.value,
    ];
    if (_isPackage && rows.length < 2) {
      validateForm();
      setState(
        () => errors = {
          'business_details': 'A package needs at least two businesses.',
        },
      );
      return;
    }
    final saved = await submitForm(
      () => widget.onSave(
        BusinessProfileRequest(
          businessName: _business.text.trim(),
          ownerName: _owner.text.trim(),
          cityId: _city!.id,
          pincode: _pincode.text,
          address: _address.text.trim(),
          about: _about.text.trim(),
          aadhaarNumber: _aadhaar.text.replaceAll(' ', ''),
          visitingCard: _visiting.text.trim(),
          shopActNumber: _shopAct.text.trim(),
          googleMapUrl: _link(_map.text),
          instagramUrl: _link(_instagram.text),
          facebookUrl: _link(_facebook.text),
          youtubeUrl: _link(_youtube.text),
          websiteUrl: _link(_website.text),
          businesses: rows,
        ),
        _papers,
      ),
    );
    if (saved) {
      if (_isNew) unawaited(_prefs.remove(_draftKey));
    } else if (mounted &&
        _step == 1 &&
        errors.keys.any((field) => field != 'business_details')) {
      // The field the server refused is on the first page.
      setState(() => _step = 0);
    }
  }

  static String _link(String value) {
    final link = value.trim();
    return link.isEmpty || link.contains('://') ? link : 'https://$link';
  }

  Future<void> _pick(String type) async {
    final file = await pickDocument(
      context,
      extensions: const ['pdf', 'jpg', 'jpeg', 'png'],
      maxBytes: Limits.documentBytes,
    );
    if (file != null && mounted) setState(() => _papers[type] = file);
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: _step == 0,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) setState(() => _step = 0);
    },
    child: SingleChildScrollView(
      key: ValueKey(_step),
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 40),
      child: PageWidth(
        max: 600,
        child: Form(
          key: formKey,
          onChanged: _saveDraft,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: _isNew
                ? [
                    Text(
                      'Step ${_step + 1} of 2',
                      style: context.text.labelLarge?.copyWith(
                        color: context.scheme.primary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    LinearProgressIndicator(value: (_step + 1) / 2),
                    const SizedBox(height: 20),
                    if (_step == 0) ...[
                      ..._details(context),
                      const SizedBox(height: 10),
                      BusyButton(label: 'Continue', onPressed: _next),
                    ] else ...[
                      ..._services(context),
                      const SizedBox(height: 24),
                      BusyButton(label: 'Send application', onPressed: _save),
                      const SizedBox(height: 8),
                      TextButton(
                        onPressed: () => setState(() => _step = 0),
                        child: const Text('Back to business details'),
                      ),
                    ],
                  ]
                : [
                    ..._details(context),
                    const SizedBox(height: 10),
                    ..._services(context),
                    const SizedBox(height: 24),
                    BusyButton(
                      label: 'Save business profile',
                      onPressed: _save,
                    ),
                  ],
          ),
        ),
      ),
    ),
  );

  Widget _title(String title, [String? text]) => Padding(
    padding: const EdgeInsets.only(top: 14, bottom: 14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: context.text.titleLarge),
        if (text != null) Text(text, style: context.text.bodySmall),
      ],
    ),
  );

  List<Widget> _details(BuildContext context) => [
    if (_isNew)
      const Text(
        'Our team checks every supplier before customers can see them.',
      ),
    _title('Business and place'),
    AppField(
      controller: _business,
      label: 'Business name',
      maxLength: 150,
      capital: TextCapitalization.words,
      error: errors['business_name'],
      validator: (value) => Validators.title(value, 'Business name'),
    ),
    AppField(
      controller: _owner,
      label: 'Owner name',
      maxLength: 150,
      capital: TextCapitalization.words,
      error: errors['owner_name'],
      validator: (value) => Validators.personName(value, label: 'Owner name'),
    ),
    PlaceFields(
      city: _city,
      pincode: _pincode,
      cityError: errors['city_id'],
      pincodeError: errors['pincode'],
      onCity: (city) {
        setState(() => _city = city);
        _saveDraft();
      },
    ),
    AppField(
      controller: _address,
      label: 'Business address (optional)',
      lines: 2,
      maxLength: 500,
      capital: TextCapitalization.sentences,
      error: errors['address'],
    ),
    _linkField(
      _map,
      'Google Maps link',
      'google_map_url',
      Icons.map_outlined,
      check: _checkMap,
    ),
    AppField(
      controller: _about,
      label: 'About your business (optional)',
      hint: 'Your experience, team and style of work',
      lines: 4,
      maxLength: 2000,
      capital: TextCapitalization.sentences,
      error: errors['about'],
    ),
    _title('KYC papers', 'Only our team can see these.'),
    AppField(
      controller: _aadhaar,
      label: 'Aadhaar number (optional)',
      keyboard: TextInputType.number,
      formatters: AppField.digits(12),
      error: errors['aadhaar_number'],
      validator: Validators.aadhaar,
    ),
    if (_isNew) _paper('AADHAAR_CARD'),
    AppField(
      controller: _visiting,
      label: 'Visiting card details (optional)',
      maxLength: 255,
      error: errors['visiting_card_details'],
    ),
    if (_isNew) _paper('VISITING_CARD'),
    AppField(
      controller: _shopAct,
      label: 'Shop Act license number (optional)',
      maxLength: 100,
      capital: TextCapitalization.characters,
      error: errors['shop_act_license_number'],
    ),
    if (_isNew) _paper('SHOP_ACT_LICENSE'),
    _title('Links', 'They help our team to know your work.'),
    _linkField(
      _instagram,
      'Instagram',
      'instagram_url',
      Icons.photo_camera_outlined,
      check: (value) => Validators.link(
        value,
        label: 'Instagram',
        sites: const ['instagram.com', 'instagr.am'],
      ),
    ),
    _linkField(
      _facebook,
      'Facebook',
      'facebook_url',
      Icons.groups_outlined,
      check: (value) => Validators.link(
        value,
        label: 'Facebook',
        sites: const ['facebook.com', 'fb.com', 'fb.me', 'fb.watch'],
      ),
    ),
    _linkField(
      _youtube,
      'YouTube',
      'youtube_url',
      Icons.play_circle_outline_rounded,
    ),
    _linkField(_website, 'Website', 'website_url', Icons.language_rounded),
  ];

  Widget _linkField(
    TextEditingController field,
    String label,
    String name,
    IconData icon, {
    FormFieldValidator<String> check = Validators.link,
  }) => AppField(
    controller: field,
    label: '$label (optional)',
    icon: icon,
    keyboard: TextInputType.url,
    error: errors[name],
    validator: check,
  );

  /// Google Maps has many addresses, such as google.co.in and goo.gl.
  static String? _checkMap(String? value) {
    final problem = Validators.link(value);
    if (problem != null || (value ?? '').trim().isEmpty) return problem;
    return RegExp(
          r'(^|\.)(google\.[a-z.]+|goo\.gl|g\.co|g\.page|share\.google)$',
        ).hasMatch(Uri.parse(_link(value!)).host)
        ? null
        : 'This is not a Google Maps link.';
  }

  Widget _paper(String type) {
    final file = _papers[type];
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: file == null
          ? OutlinedButton.icon(
              onPressed: () => _pick(type),
              icon: const Icon(Icons.attach_file_rounded, size: 19),
              label: Text('Add ${kycPapers[type]} photo or PDF'),
            )
          : InputChip(
              avatar: const Icon(Icons.check_circle_rounded, size: 18),
              label: Text(file.name, overflow: TextOverflow.ellipsis),
              onPressed: () => _pick(type),
              deleteButtonTooltipMessage: 'Remove ${file.name}',
              onDeleted: () => setState(() => _papers.remove(type)),
            ),
    );
  }

  List<Widget> _services(BuildContext context) => [
    _title(
      'What you offer',
      _isNew
          ? 'We prepare your first listing from this when you are approved.'
          : 'Your listings keep their own details and prices.',
    ),
    if (_rows.isEmpty)
      OutlinedButton.icon(
        onPressed: () => setState(() => _rows.add(BusinessRow())),
        icon: const Icon(Icons.add_rounded),
        label: const Text('Add what you offer'),
      )
    else
      BusinessRowsEditor(
        isPackage: _isPackage,
        rows: _rows,
        error: errors['business_details'],
        onType: (value) {
          setState(() {
            _isPackage = value;
            errors = const {};
            while (value && _rows.length < 2) {
              _rows.add(BusinessRow());
            }
          });
          _saveDraft();
        },
        onChanged: () {
          setState(() {});
          _saveDraft();
        },
      ),
  ];
}
