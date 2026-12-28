import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/exceptions/api_exception.dart';
import '../../../core/routes/app_router.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/validators.dart';
import '../../../data/models/common.dart';
import '../../../data/models/event_timing.dart';
import '../../../data/models/request.dart';
import '../../../shared/components/app_shell.dart';
import '../../../shared/components/place_picker.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../../account/account_screens.dart';
import '../../authentication/auth_controller.dart';
import '../../payments/checkout.dart';
import '../../payments/order_fee.dart';
import '../customer_providers.dart';
import '../home/home_sections.dart';
import 'package_picks.dart';
import 'planner_entry.dart';
import 'planner_state.dart';

/// Four steps: the event, the place, the services, review and send.
class PlannerScreen extends ConsumerStatefulWidget {
  const PlannerScreen({super.key});

  @override
  ConsumerState<PlannerScreen> createState() => _PlannerScreenState();
}

class _PlannerScreenState extends ConsumerState<PlannerScreen> {
  int _step = 0;
  var _details = GlobalKey<_DetailsStepState>();
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    final plan = ref.read(plannerProvider);
    if (plan.items.isNotEmpty) _step = plan.date == null ? 2 : 3;
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  /// A new key makes the details form read the plan again after it was
  /// cleared or replaced.
  void _resetForm() => _details = GlobalKey<_DetailsStepState>();

  void _go(int step) {
    // The details must be right before the review. Services can be added
    // at any time.
    if (_step < 2 && step != _step) {
      final right = _details.currentState?.store() ?? true;
      if (!right && step > _step && step != 2) return;
    }
    FocusScope.of(context).unfocus();
    setState(() => _step = step);
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  Future<void> _clear() async {
    final sure = await confirmDialog(
      context,
      title: 'Start a new plan?',
      message: ref.read(plannerProvider).requestId == null
          ? 'The details and services on this phone will be removed.'
          : 'Your saved draft stays in My events.',
      action: 'Start new',
      danger: true,
    );
    if (!sure || !mounted) return;
    ref.read(plannerProvider.notifier).clear();
    setState(() {
      _step = 0;
      _resetForm();
    });
  }

  @override
  Widget build(BuildContext context) {
    final plan = ref.watch(plannerProvider);
    ref.listen(plannerProvider.select((plan) => plan.requestId), (old, now) {
      // A draft was opened from My events, or the plan was sent.
      if (old != now) {
        setState(() {
          _resetForm();
          if (now == null) _step = 0;
        });
      }
    });
    ref.listen(plannerEntryProvider, (_, _) {
      setState(() {
        _resetForm();
        _step = 0;
      });
    });
    return Scaffold(
      appBar: AppBar(
        title: Text(
          plan.requestId == null ? 'Make your event plan' : 'Event Plan',
        ),
        actions: [
          if (!plan.isEmpty)
            IconButton(
              tooltip: 'Start a new plan',
              onPressed: _clear,
              icon: const Icon(Icons.restart_alt_rounded),
            ),
          const BellButton(),
        ],
      ),
      body: Column(
        children: [
          _StepBar(step: _step, onTap: _go, plan: plan),
          Expanded(
            child: SingleChildScrollView(
              controller: _scroll,
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
              child: PageWidth(
                max: 640,
                child: switch (_step) {
                  0 || 1 => _DetailsStep(
                    key: _details,
                    place: _step == 1,
                    onNext: () => _go(_step == 0 ? 1 : 2),
                    onBack: () => _go(0),
                    onCart: () => _go(2),
                  ),
                  2 => _ServicesStep(onNext: () => _go(3)),
                  _ => _ReviewStep(onEdit: _go),
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StepBar extends StatelessWidget {
  const _StepBar({required this.step, required this.onTap, required this.plan});

  final int step;
  final ValueChanged<int> onTap;
  final EventPlan plan;

  /// The website's progress: how much of what suppliers need is filled in.
  int get _percent {
    final today = DateUtils.dateOnly(DateTime.now());
    final done = [
      plan.eventType != null,
      plan.date != null && plan.date!.isAfter(today),
      (plan.guests ?? 0) > 0,
      plan.city != null,
      Validators.pincode(plan.pincode) == null,
      plan.items.isNotEmpty && plan.items.every((i) => i.choices.isNotEmpty),
    ];
    return (done.where((ok) => ok).length * 100 / done.length).round();
  }

  @override
  Widget build(BuildContext context) {
    final services = plan.items.length;
    final labels = [
      'Event',
      'Location',
      services == 0 ? 'Cart' : 'Cart ($services)',
      'Review',
    ];
    const titles = [
      'Event and timing',
      'Location',
      'Services in your cart',
      'Review and send',
    ];
    return Material(
      color: context.scheme.surface,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    'Step ${step + 1} of 4: ${titles[step]}',
                    style: context.text.titleSmall,
                  ),
                ),
                StatusChip.text('$_percent% done', Tone.primary),
              ],
            ),
          ),
          LinearProgressIndicator(
            value: _percent / 100,
            minHeight: 4,
            semanticsLabel: 'Plan completed',
          ),
          Row(
            children: [
              for (final (index, label) in labels.indexed)
                Expanded(
                  child: Semantics(
                    selected: index == step,
                    button: true,
                    child: InkWell(
                      onTap: () => onTap(index),
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 13),
                        decoration: BoxDecoration(
                          border: Border(
                            bottom: BorderSide(
                              width: index == step ? 3 : 1,
                              color: index == step
                                  ? context.scheme.primary
                                  : context.colors.line,
                            ),
                          ),
                        ),
                        child: Text(
                          label,
                          textAlign: TextAlign.center,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: context.text.labelLarge?.copyWith(
                            color: index == step
                                ? context.scheme.primary
                                : context.colors.muted,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/// The cart in one line, on the steps before it.
class _CartStrip extends ConsumerWidget {
  const _CartStrip({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final plan = ref.watch(plannerProvider);
    if (plan.items.isEmpty) return const SizedBox.shrink();
    final total = plan.totalWith(ref.watch(packagePicksProvider));
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: AppCard(
        onTap: onTap,
        child: Row(
          children: [
            Icon(Icons.shopping_cart_outlined, color: context.scheme.primary),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${plural(plan.items.length, 'service')} in your cart',
                    style: context.text.titleSmall,
                  ),
                  Text(
                    'Estimated total ${money(total)}',
                    style: context.text.bodySmall,
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right_rounded),
          ],
        ),
      ),
    );
  }
}

class _DetailsStep extends ConsumerStatefulWidget {
  const _DetailsStep({
    super.key,
    required this.place,
    required this.onNext,
    required this.onBack,
    required this.onCart,
  });

  /// False: event and timing. True: where it is.
  final bool place;
  final VoidCallback onNext;
  final VoidCallback onBack;
  final VoidCallback onCart;

  @override
  ConsumerState<_DetailsStep> createState() => _DetailsStepState();
}

class _DetailsStepState extends ConsumerState<_DetailsStep> with FormErrors {
  late EventPlan _plan = ref.read(plannerProvider);
  late final _pincode = TextEditingController(text: _plan.pincode);
  late final _venue = TextEditingController(text: _plan.venue);
  late final _address = TextEditingController(text: _plan.address);
  late final _landmark = TextEditingController(text: _plan.landmark);
  late final _guests = TextEditingController(text: _plan.guests?.toString());
  late final _budget = TextEditingController(text: _plan.budget);
  late final _notes = TextEditingController(text: _plan.notes);

  List<TextEditingController> get _fields => [
    _pincode,
    _venue,
    _address,
    _landmark,
    _guests,
    _budget,
    _notes,
  ];

  @override
  void initState() {
    super.initState();
    if (_plan.city == null) unawaited(_useProfilePlace());
  }

  /// Starts from the place in the profile, or the chosen browse place.
  Future<void> _useProfilePlace() async {
    final place = ref.read(placeProvider);
    if (place.cityId != null) {
      _plan = _plan.copyWith(
        city: () => City(
          place.cityId!,
          place.city!,
          stateId: place.stateId ?? 0,
          state: place.stateName ?? '',
        ),
      );
      return;
    }
    if (!ref.read(authProvider).isSignedIn) return;
    try {
      final profile = await ref.read(customerProfileProvider.future);
      if (!mounted || profile.cityId == null || _plan.city != null) return;
      setState(
        () => _plan = _plan.copyWith(
          city: () => City(
            profile.cityId!,
            profile.city,
            stateId: profile.stateId ?? 0,
            state: profile.state,
          ),
        ),
      );
    } on Exception {
      // Only a shortcut: the user can still choose the place.
    }
  }

  @override
  void dispose() {
    for (final field in _fields) {
      field.dispose();
    }
    super.dispose();
  }

  /// Keeps what was typed. Returns whether the step is complete.
  bool store() {
    _plan = _plan.copyWith(
      pincode: _pincode.text,
      venue: _venue.text.trim(),
      address: _address.text.trim(),
      landmark: _landmark.text.trim(),
      guests: () => int.tryParse(_guests.text),
      budget: _budget.text.trim(),
      notes: _notes.text.trim(),
      items: ref.read(plannerProvider).items,
    );
    ref.read(plannerProvider.notifier).setDetails(_plan);
    return validateForm();
  }

  Future<void> _pickTime({required bool start}) async {
    final current = start ? _plan.timing.start : _plan.timing.end;
    final parts = current.split(':');
    final picked = await showTimePicker(
      context: context,
      initialTime: parts.length == 2
          ? TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1]))
          : const TimeOfDay(hour: 18, minute: 0),
    );
    if (picked == null) return;
    final value =
        '${picked.hour.toString().padLeft(2, '0')}:'
        '${picked.minute.toString().padLeft(2, '0')}';
    setState(() {
      final timing = _plan.timing;
      _plan = _plan.copyWith(
        timing: EventTiming(
          period: start ? EventTiming.periodAt(value) : timing.period,
          start: start ? value : timing.start,
          end: start ? timing.end : value,
        ),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final events = ref.watch(eventTypesProvider);
    final venueTypes = ref.watch(venueTypesProvider).value ?? const [];
    final timing = _plan.timing;
    return Form(
      key: formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (events.hasError && !events.isLoading) ...[
            Notice(
              'Could not load the event types.',
              tone: Tone.error,
              actionLabel: 'Try again',
              onAction: () => ref.invalidate(eventTypesProvider),
            ),
            const SizedBox(height: 14),
          ],
          if (!widget.place) ...[
            Text('Tell us about your event', style: context.text.titleLarge),
            const SizedBox(height: 14),
            AppDropdown<Named>(
              label: 'What are you planning?',
              value: _plan.eventType,
              options: {
                for (final event in events.value ?? <Named>[])
                  event: event.name,
              },
              validator: (value) =>
                  value == null ? 'Choose an event type.' : null,
              onChanged: (value) =>
                  setState(() => _plan = _plan.copyWith(eventType: value)),
            ),
            DateField(
              label: 'Event date',
              value: _plan.date,
              first: DateTime.now().add(const Duration(days: 1)),
              validator: (value) => value == null
                  ? 'Choose the date.'
                  // A saved plan can hold a date that has passed.
                  : DateUtils.dateOnly(value).isAfter(DateTime.now())
                  ? null
                  : 'Choose a date from tomorrow.',
              onChanged: (value) =>
                  setState(() => _plan = _plan.copyWith(date: () => value)),
            ),
            AppField(
              controller: _guests,
              label: 'Guests',
              keyboard: TextInputType.number,
              formatters: AppField.digits(6),
              onChanged: (_) => setState(() {}),
              validator: (value) =>
                  Validators.wholeNumber(value, min: 1, max: Limits.maxGuests),
            ),
            AppField(
              controller: _budget,
              label: 'Budget (optional)',
              prefix: '₹ ',
              keyboard: TextInputType.number,
              formatters: AppField.money,
              onChanged: (_) => setState(() {}),
              validator: (value) => Validators.amount(
                value,
                optional: true,
                max: Limits.maxBudget,
                label: 'budget',
              ),
            ),
            _QuickPicks(
              values: const [50000, 100000, 250000, 500000],
              label: (value) => money(value),
              selected: int.tryParse(_budget.text),
              onSelected: (value) => setState(() => _budget.text = '$value'),
            ),
            AppDropdown<String>(
              label: 'Time of day (optional)',
              value: timing.period.isEmpty ? null : timing.period,
              options: {for (final period in eventPeriods) period: period},
              onChanged: (value) => setState(
                () =>
                    _plan = _plan.copyWith(timing: EventTiming(period: value!)),
              ),
            ),
            if (timing.period.isNotEmpty && timing.period != 'Not decided')
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: PickerField(
                      label: 'Starts (optional)',
                      value: timing.start,
                      icon: Icons.schedule_rounded,
                      onTap: () => _pickTime(start: true),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: PickerField(
                      label: 'Ends (optional)',
                      value: timing.end,
                      icon: Icons.schedule_rounded,
                      enabled: timing.start.isNotEmpty,
                      helper: timing.endsNextDay ? 'Next day' : null,
                      validator: (value) =>
                          timing.start.isNotEmpty && value == timing.start
                          ? 'Choose another time than the start.'
                          : null,
                      onTap: () => _pickTime(start: false),
                    ),
                  ),
                ],
              ),
          ] else ...[
            Text('Where is it?', style: context.text.titleLarge),
            const SizedBox(height: 4),
            Text(
              'Suppliers check whether they can come to this place.',
              style: context.text.bodySmall,
            ),
            const SizedBox(height: 14),
            PlaceFields(
              key: ValueKey(_plan.city?.stateId),
              city: _plan.city,
              pincode: _pincode,
              pincodeLabel: 'Venue pincode (needed to send)',
              pincodeOptional: true,
              onCity: (city) =>
                  setState(() => _plan = _plan.copyWith(city: () => city)),
            ),
            if (venueTypes.isNotEmpty)
              AppDropdown<int>(
                label: 'Venue type (optional)',
                value: _plan.venueType?.id ?? 0,
                options: {
                  0: 'Not chosen',
                  for (final type in venueTypes) type.id: type.name,
                },
                onChanged: (value) => setState(
                  () => _plan = _plan.copyWith(
                    venueType: () => venueTypes
                        .where((type) => type.id == value)
                        .firstOrNull,
                  ),
                ),
              ),
            AppField(
              controller: _venue,
              label: 'Venue name (optional)',
              maxLength: 255,
              capital: TextCapitalization.words,
            ),
            AppField(
              controller: _address,
              label: 'Venue address (optional)',
              maxLength: 500,
              capital: TextCapitalization.sentences,
            ),
            AppField(
              controller: _landmark,
              label: 'Landmark (optional)',
              maxLength: 150,
              capital: TextCapitalization.sentences,
            ),
            AppField(
              controller: _notes,
              label: 'Notes for suppliers (optional)',
              lines: 3,
              maxLength: 2800,
              capital: TextCapitalization.sentences,
            ),
            const OrderFeeCard(),
          ],
          const SizedBox(height: 14),
          _CartStrip(onTap: widget.onCart),
          Row(
            children: [
              if (widget.place) ...[
                OutlinedButton(
                  onPressed: widget.onBack,
                  child: const Text('Back'),
                ),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: FilledButton(
                  onPressed: () {
                    if (store()) widget.onNext();
                  },
                  child: Text(
                    widget.place ? 'Next: services' : 'Next: location',
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Common amounts, one tap each.
class _QuickPicks extends StatelessWidget {
  const _QuickPicks({
    required this.values,
    required this.label,
    required this.selected,
    required this.onSelected,
  });

  final List<int> values;
  final String Function(int value) label;
  final int? selected;
  final ValueChanged<int> onSelected;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 16),
    child: Wrap(
      spacing: 8,
      runSpacing: 4,
      children: [
        for (final value in values)
          ChoiceChip(
            label: Text(label(value)),
            selected: value == selected,
            onSelected: (_) => onSelected(value),
          ),
      ],
    ),
  );
}

class _ServicesStep extends ConsumerWidget {
  const _ServicesStep({required this.onNext});

  final VoidCallback onNext;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final plan = ref.watch(plannerProvider);
    if (plan.items.isEmpty) {
      return EmptyState(
        icon: Icons.storefront_outlined,
        title: 'Your cart is empty',
        message:
            'Choose a ready-made package, or find a supplier you like and tap '
            'Add to cart. A second supplier for the same service is a backup.',
        actionLabel: 'Find services',
        onAction: () => context.go('/services'),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Suppliers are asked one at a time, in your order.',
          style: context.text.bodyMedium?.copyWith(color: context.colors.muted),
        ),
        const SizedBox(height: 14),
        for (final item in plan.items)
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: _ServiceCard(item: item),
          ),
        OutlinedButton.icon(
          onPressed: () => context.go('/services'),
          icon: const Icon(Icons.add_rounded),
          label: const Text('Add another service'),
        ),
        TextButton(
          onPressed: () => openServices(context, packages: true),
          child: const Text('See ready-made packages'),
        ),
        const SizedBox(height: 20),
        _TotalRow(plan: plan),
        const SizedBox(height: 16),
        FilledButton(onPressed: onNext, child: const Text('Next: review')),
      ],
    );
  }
}

class _TotalRow extends ConsumerWidget {
  const _TotalRow({required this.plan});

  final EventPlan plan;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Row(
    children: [
      Expanded(child: Text('Estimated total', style: context.text.titleMedium)),
      Text(
        money(plan.totalWith(ref.watch(packagePicksProvider))),
        style: context.text.headlineSmall,
      ),
    ],
  );
}

class _ServiceCard extends ConsumerWidget {
  const _ServiceCard({required this.item});

  final PlanItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final planner = ref.read(plannerProvider.notifier);
    final pick = ref.watch(packagePicksProvider)[item.first?.listingId];
    final guests = ref.watch(plannerProvider.select((plan) => plan.guests));
    final note = PackagePicksController.ownNote(item.notes);
    return AppCard(
      padding: const EdgeInsets.fromLTRB(16, 8, 8, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  pick == null
                      ? item.categoryName
                      : 'Package: ${item.categoryName}',
                  style: context.text.titleMedium,
                ),
              ),
              IconButton(
                tooltip: 'Remove ${item.categoryName}',
                onPressed: () => planner.removeItem(item.key),
                icon: const Icon(Icons.delete_outline_rounded, size: 21),
              ),
            ],
          ),
          if (item.choices.isEmpty)
            Padding(
              padding: const EdgeInsets.only(right: 8, bottom: 8),
              child: Notice(
                'Choose a supplier before you send the plan.',
                tone: Tone.warning,
                actionLabel: 'Find ${item.categoryName}',
                onAction: () =>
                    openServices(context, category: item.categoryId),
              ),
            ),
          for (final (index, choice) in item.choices.indexed)
            Row(
              children: [
                CircleAvatar(
                  radius: 13,
                  backgroundColor: index == 0
                      ? context.scheme.primary
                      : context.scheme.surfaceContainerHighest,
                  child: Text(
                    '${index + 1}',
                    style: context.text.labelMedium?.copyWith(
                      color: index == 0
                          ? context.scheme.onPrimary
                          : context.scheme.onSurface,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: InkWell(
                    onTap: () => context.push('/listing/${choice.listingId}'),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(choice.title, style: context.text.titleSmall),
                          Text(
                            [
                              if (choice.business.isNotEmpty) choice.business,
                              '${money(choice.price)} ${priceUnit(choice.unit)}',
                            ].join('  ·  '),
                            style: context.text.bodySmall,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                if (index > 0)
                  IconButton(
                    tooltip: 'Move ${choice.title} up',
                    onPressed: () =>
                        planner.moveChoice(item.key, index, index - 1),
                    icon: const Icon(Icons.arrow_upward_rounded, size: 20),
                  ),
                if (item.choices.length > 1)
                  IconButton(
                    tooltip: 'Remove ${choice.title}',
                    onPressed: () =>
                        planner.removeChoice(item.key, choice.listingId),
                    icon: const Icon(Icons.close_rounded, size: 20),
                  ),
              ],
            ),
          if (pick != null)
            _PackageServices(
              pick: pick,
              guests: guests,
              onToggle: (index) => ref
                  .read(packagePicksProvider.notifier)
                  .toggle(item.first!.listingId, index),
            ),
          const SizedBox(height: 6),
          if (pick == null)
            Row(
              children: [
                Text(
                  item.isPerPlate ? 'Plates' : 'Quantity',
                  style: context.text.bodyMedium,
                ),
                const Spacer(),
                QuantityStepper(
                  value: item.quantity,
                  onChanged: (value) => planner.updateItem(
                    item.key,
                    (row) => row.copyWith(quantity: value),
                  ),
                ),
                const SizedBox(width: 8),
              ],
            ),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              style: TextButton.styleFrom(padding: EdgeInsets.zero),
              onPressed: () => showTextSheet(
                context,
                title: 'Note for ${item.categoryName}',
                label: 'What should the supplier know?',
                action: 'Save note',
                initial: note,
                required: false,
                // The backend's limit, less the lines of a package.
                maxLength: 1000 - (item.notes.length - note.length),
                onSubmit: (text) async => planner.updateItem(
                  item.key,
                  (row) => row.copyWith(
                    notes: ref
                        .read(packagePicksProvider.notifier)
                        .notesFor(row, text.trim()),
                  ),
                ),
              ),
              icon: const Icon(Icons.edit_note_rounded, size: 21),
              label: Text(
                note.isEmpty ? 'Add a note' : note,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The services of a package, to keep or leave out.
class _PackageServices extends StatelessWidget {
  const _PackageServices({
    required this.pick,
    required this.guests,
    required this.onToggle,
  });

  final PackagePick pick;
  final int? guests;
  final ValueChanged<int> onToggle;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const Divider(height: 20),
      Text('In this package', style: context.text.labelLarge),
      for (final (index, service) in pick.services.indexed)
        CheckboxListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          value: !pick.skipped.contains(index),
          onChanged: pick.chosen.length == 1 && !pick.skipped.contains(index)
              ? null
              : (_) => onToggle(index),
          title: Text(service.category, style: context.text.titleSmall),
          subtitle: service.details.isEmpty ? null : Text(service.details),
          secondary: service.priceValue > 0
              ? Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: Text(
                    money(service.totalFor(guests)),
                    style: context.text.labelLarge,
                  ),
                )
              : null,
        ),
    ],
  );
}

/// Minus, number, plus. The number itself can be typed.
class QuantityStepper extends StatelessWidget {
  const QuantityStepper({
    super.key,
    required this.value,
    required this.onChanged,
  });

  final int value;
  final ValueChanged<int> onChanged;

  Future<void> _type(BuildContext context) => showTextSheet(
    context,
    title: 'Quantity',
    label: 'From 1 to ${Limits.maxQuantity}',
    action: 'Set',
    initial: '$value',
    maxLength: 4,
    digits: AppField.digits(4),
    validator: (value) =>
        Validators.wholeNumber(value, min: 1, max: Limits.maxQuantity),
    onSubmit: (text) async {
      final number = int.tryParse(text);
      if (number != null) onChanged(number.clamp(1, Limits.maxQuantity));
    },
  );

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      IconButton.outlined(
        tooltip: 'Less',
        onPressed: value > 1 ? () => onChanged(value - 1) : null,
        icon: const Icon(Icons.remove_rounded, size: 19),
      ),
      InkWell(
        onTap: () => _type(context),
        borderRadius: BorderRadius.circular(8),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 52, minHeight: 44),
          child: Center(
            widthFactor: 1,
            child: Text(count(value), style: context.text.titleMedium),
          ),
        ),
      ),
      IconButton.outlined(
        tooltip: 'More',
        onPressed: value < Limits.maxQuantity
            ? () => onChanged(value + 1)
            : null,
        icon: const Icon(Icons.add_rounded, size: 19),
      ),
    ],
  );
}

class _ReviewStep extends ConsumerStatefulWidget {
  const _ReviewStep({required this.onEdit});

  final ValueChanged<int> onEdit;

  @override
  ConsumerState<_ReviewStep> createState() => _ReviewStepState();
}

class _ReviewStepState extends ConsumerState<_ReviewStep> {
  bool _agreed = false;

  /// The server's message once it asked for the repeat order fee.
  String? _feeDue;

  /// What still stops the plan from being saved, with the step to fix it.
  List<(String, int)> _problems(EventPlan plan, {required bool sending}) {
    final tomorrow = DateUtils.dateOnly(
      DateTime.now(),
    ).add(const Duration(days: 1));
    return [
      if (plan.eventType == null) ('Choose the event type.', 0),
      if (plan.date == null)
        ('Choose the event date.', 0)
      else if (plan.date!.isBefore(tomorrow))
        ('The event date must be in the future.', 0),
      if (plan.city == null) ('Choose the city or village.', 1),
      if (sending) ...[
        if (plan.guests == null) ('Add the number of guests.', 0),
        if (Validators.pincode(plan.pincode) != null)
          ('Add the 6-digit venue pincode.', 1),
        if (plan.items.isEmpty) ('Add at least one service.', 2),
        for (final item in plan.items)
          if (item.choices.isEmpty)
            ('Choose a supplier for ${item.categoryName}.', 2),
      ],
    ];
  }

  Future<void> _save({required bool send}) async {
    final planner = ref.read(plannerProvider.notifier);
    final router = GoRouter.of(context);
    final messenger = ScaffoldMessenger.of(context);
    ref.read(packagePicksProvider.notifier).writeNotes();
    RequestDetail? result;
    final done = await runAction(context, () async {
      try {
        result = await (send ? planner.send() : planner.save());
      } on ApiException catch (error) {
        if (!send || !OrderFeeService.isDue(error)) rethrow;
        setState(() => _feeDue = error.fields['submission_fee']);
        if (await _payFee()) result = await planner.send();
      }
    });
    final request = result;
    if (!done || request == null) return;
    if (!send) {
      messenger.showSnackBar(
        const SnackBar(content: Text('Draft saved in My events.')),
      );
      return;
    }
    router.go('/events');
    unawaited(router.push('/event/${request.id}'));
    final root = rootNavigatorKey.currentContext;
    if (root != null && root.mounted) await showSentDialog(root, request);
  }

  /// Every event after the first one costs ₹100 to send. True once it is
  /// paid.
  Future<bool> _payFee() async {
    final id = ref.read(plannerProvider).requestId;
    if (id == null || !mounted) return false;
    final outcome = await showAppSheet<CheckoutOutcome>(
      context,
      title: '₹100 order fee',
      builder: (_) => _FeeSheet(requestId: id, message: _feeDue!),
    );
    if (outcome == CheckoutOutcome.paid && mounted) {
      setState(() => _feeDue = null);
    }
    return outcome == CheckoutOutcome.paid;
  }

  @override
  Widget build(BuildContext context) {
    final plan = ref.watch(plannerProvider);
    final signedIn = ref.watch(authProvider).isSignedIn;
    final problems = _problems(plan, sending: true);
    final canSave = _problems(plan, sending: false).isEmpty;
    final picks = ref.watch(packagePicksProvider);
    final over = plan.budgetValue == null
        ? 0.0
        : plan.totalWith(picks) - plan.budgetValue!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!signedIn) ...[
          Notice(
            'Sign in to save or send your plan. It stays on this phone.',
            title: 'You are not signed in',
            tone: Tone.warning,
            actionLabel: 'Sign in',
            onAction: () => context.push('/login?from=/plan'),
          ),
          const SizedBox(height: 14),
        ],
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      plan.eventType?.name ?? 'Your event',
                      style: context.text.titleLarge,
                    ),
                  ),
                  TextButton(
                    onPressed: () => widget.onEdit(0),
                    child: const Text('Edit event'),
                  ),
                  TextButton(
                    onPressed: () => widget.onEdit(1),
                    child: const Text('Edit place'),
                  ),
                ],
              ),
              InfoRow('Date', plan.date == null ? null : dayLong(plan.date)),
              InfoRow('Time', plan.timing.describe()),
              InfoRow(
                'Guests',
                plan.guests == null ? null : count(plan.guests!),
              ),
              InfoRow(
                'Budget',
                plan.budget.isEmpty ? null : money(plan.budget),
              ),
              InfoRow('City', plan.city?.label),
              InfoRow(
                'Venue',
                [
                  ?plan.venueType?.name,
                  plan.venue,
                  plan.address,
                  plan.landmark,
                  plan.pincode,
                ].where((part) => part.isNotEmpty).join(', '),
              ),
              InfoRow('Notes', plan.notes),
            ],
          ),
        ),
        const SizedBox(height: 14),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('Services', style: context.text.titleLarge),
                  ),
                  TextButton(
                    onPressed: () => widget.onEdit(2),
                    child: const Text('Edit'),
                  ),
                ],
              ),
              for (final item in plan.items) ...[
                const SizedBox(height: 8),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.quantity == 1
                                ? item.categoryName
                                : '${item.categoryName} × '
                                      '${count(item.quantity)}',
                            style: context.text.titleSmall,
                          ),
                          for (final (index, choice) in item.choices.indexed)
                            Text(
                              '${index + 1}. ${choice.title}'
                              '${choice.business.isEmpty ? '' : ', ${choice.business}'}',
                              style: context.text.bodySmall,
                            ),
                          if (picks[item.first?.listingId] case final pick?)
                            for (final service in pick.chosen)
                              Text(
                                service.priceValue > 0
                                    ? '✓ ${service.category}, '
                                          '${money(service.totalFor(plan.guests))}'
                                    : '✓ ${service.category}',
                                style: context.text.bodySmall,
                              ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Text(
                      item.choices.isEmpty
                          ? '—'
                          : money(plan.itemTotal(item, picks)),
                      style: context.text.labelLarge,
                    ),
                  ],
                ),
              ],
              const Divider(height: 28),
              _TotalRow(plan: plan),
              const SizedBox(height: 4),
              Text(
                'From first choices. Suppliers may quote another price.',
                style: context.text.bodySmall,
              ),
            ],
          ),
        ),
        if (plan.budgetValue != null && plan.items.isNotEmpty) ...[
          const SizedBox(height: 14),
          Notice(
            over > 0
                ? '${money(over)} over your budget of ${money(plan.budget)}.'
                : '${money(-over)} below your budget of ${money(plan.budget)}.',
            tone: over > 0 ? Tone.warning : Tone.success,
          ),
        ],
        if (plan.repeatedCategories.isNotEmpty) ...[
          const SizedBox(height: 14),
          Notice(
            'You plan ${plan.repeatedCategories.join(', ')} more than once. '
            'The total counts all of them.',
            tone: Tone.warning,
          ),
        ],
        if (plan.items.any((item) => item.isPerPlate) &&
            (plan.guests ?? 0) > Limits.maxQuantity) ...[
          const SizedBox(height: 14),
          Notice(
            'A plan holds up to ${count(Limits.maxQuantity)} plates per '
            'service. Suppliers quote for your full guest count.',
          ),
        ],
        if (problems.isNotEmpty) ...[
          const SizedBox(height: 14),
          Notice(
            problems.map((problem) => problem.$1).join('\n'),
            title: 'Before you can send it',
            tone: Tone.warning,
            actionLabel: 'Complete it',
            onAction: () => widget.onEdit(problems.first.$2),
          ),
        ],
        const SizedBox(height: 14),
        OrderFeeCard(due: _feeDue),
        const SizedBox(height: 10),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          value: _agreed,
          onChanged: (value) => setState(() => _agreed = value!),
          title: const Text(
            'Contact my suppliers one at a time for each service, in the '
            'order I chose.',
          ),
          subtitle: const Text(
            'If one says no, or does not answer in time, the next one is '
            'asked. You decide on every answer.',
          ),
        ),
        const SizedBox(height: 12),
        BusyButton(
          label: 'Send plan',
          icon: Icons.send_rounded,
          onPressed: signedIn && _agreed && problems.isEmpty
              ? () => _save(send: true)
              : null,
        ),
        const SizedBox(height: 10),
        BusyButton(
          label: 'Save as draft',
          outlined: true,
          onPressed: signedIn && canSave ? () => _save(send: false) : null,
        ),
      ],
    );
  }
}

/// What sending costs: nothing the first time, ₹100 after that.
class OrderFeeCard extends StatelessWidget {
  const OrderFeeCard({super.key, this.due});

  /// Set once the server has asked for the fee.
  final String? due;

  @override
  Widget build(BuildContext context) => AppCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 10,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text('Event order fee', style: context.text.titleSmall),
            due == null
                ? const StatusChip.text('Free the first time', Tone.success)
                : const StatusChip.text('₹100 to pay', Tone.warning),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          due ??
              'Your first event order is free. Each later one has a fee of '
                  '₹100, paid when you send it.',
          style: context.text.bodySmall,
        ),
      ],
    ),
  );
}

class _FeeSheet extends ConsumerStatefulWidget {
  const _FeeSheet({required this.requestId, required this.message});

  final int requestId;
  final String message;

  @override
  ConsumerState<_FeeSheet> createState() => _FeeSheetState();
}

class _FeeSheetState extends ConsumerState<_FeeSheet> {
  String? _problem;

  Future<void> _pay() async {
    setState(() => _problem = null);
    try {
      final outcome = await ref.read(orderFeeProvider).pay(widget.requestId);
      if (!mounted) return;
      if (outcome == CheckoutOutcome.paid) {
        return Navigator.pop(context, outcome);
      }
      setState(
        () => _problem = switch (outcome) {
          CheckoutOutcome.cancelled =>
            'You closed the payment. Nothing was paid.',
          CheckoutOutcome.failed =>
            'The payment did not go through. Try again.',
          _ =>
            'We could not confirm your payment yet. Tap the button again: '
                'we check it first and you do not pay twice.',
        },
      );
    } on ApiException catch (error) {
      if (mounted) setState(() => _problem = error.message);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(widget.message),
      const SizedBox(height: 8),
      Text(
        'Your plan is saved as a draft. It is sent right after the payment.',
        style: context.text.bodySmall,
      ),
      if (_problem != null) ...[
        const SizedBox(height: 14),
        Notice(_problem!, tone: Tone.warning),
      ],
      const SizedBox(height: 18),
      BusyButton(
        label: 'Pay ₹100 with Razorpay',
        icon: Icons.lock_outline_rounded,
        onPressed: _pay,
      ),
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Not now'),
      ),
    ],
  );
}

Future<void> showSentDialog(BuildContext context, RequestDetail request) =>
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        icon: Icon(
          Icons.check_circle_rounded,
          size: 52,
          color: context.colors.success,
        ),
        title: const Text('Your request is sent'),
        content: Text(
          'Your first choices for ${request.eventType.name} are being asked '
          'now. You get a notification for every answer.',
          textAlign: TextAlign.center,
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Track request'),
          ),
        ],
      ),
    );
