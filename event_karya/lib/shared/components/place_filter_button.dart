import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../data/models/common.dart';
import '../../features/customer/customer_providers.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import 'place_picker.dart';

/// The place that filters every public list.
class PlaceFilterButton extends ConsumerWidget {
  const PlaceFilterButton({super.key, this.color});

  final Color? color;

  Future<void> _choose(BuildContext context, WidgetRef ref) async {
    final places = ref.read(placeProvider.notifier);
    final current = ref.read(placeProvider);
    final choice = await showChoiceSheet<String>(
      context,
      title: 'Where is your event?',
      options: {
        'city': 'Choose a city or village',
        'state': 'Choose a whole state',
        if (!current.isEmpty) 'all': 'Show all of India',
      },
    );
    if (choice == null || !context.mounted) return;
    switch (choice) {
      case 'all':
        places.choose(const LocationFilter());
      case 'city':
        final city = await pickCity(context);
        if (city != null) {
          places.choose(
            LocationFilter(
              stateId: city.stateId,
              stateName: city.state,
              cityId: city.id,
              city: city.name,
            ),
          );
        }
      case 'state':
        final states = <Named>[];
        final loaded = await runAction(
          context,
          () async =>
              states.addAll(await ref.read(catalogRepositoryProvider).states()),
        );
        if (!loaded || !context.mounted) return;
        final state = await showChoiceSheet<Named>(
          context,
          title: 'Choose a state',
          options: {for (final state in states) state: state.name},
        );
        if (state != null) {
          places.choose(
            LocationFilter(stateId: state.id, stateName: state.name),
          );
        }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final place = ref.watch(placeProvider);
    return TextButton.icon(
      style: TextButton.styleFrom(
        foregroundColor: color ?? context.scheme.onSurface,
        padding: const EdgeInsets.symmetric(horizontal: 10),
      ),
      onPressed: () => _choose(context, ref),
      icon: const Icon(Icons.location_on_outlined, size: 19),
      label: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 150),
            child: Text(place.label, overflow: TextOverflow.ellipsis),
          ),
          const Icon(Icons.arrow_drop_down_rounded, size: 20),
        ],
      ),
    );
  }
}
