import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../data/models/listing.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import 'package_picks.dart';
import 'planner_state.dart';

/// Adds a listing to the plan, without the [skipped] services of a package.
/// When the plan already has this service, the user chooses between a backup supplier and a second service.
Future<void> addToPlan(
  BuildContext context,
  WidgetRef ref,
  ListingCard listing, {
  Set<int> skipped = const {},
}) async {
  final planner = ref.read(plannerProvider.notifier);
  final plan = ref.read(plannerProvider);
  if (plan.has(listing.id)) return context.go('/plan');

  final same = [
    for (final item in plan.items)
      if (item.categoryId == listing.category.id &&
          item.choices.length < Limits.suppliersPerService)
        item,
  ];
  final canAdd = plan.items.length < Limits.itemsPerRequest;
  if (same.isEmpty) {
    if (!canAdd) {
      showToast(
        context,
        'A cart can have up to ${Limits.itemsPerRequest} services.',
        error: true,
      );
      return;
    }
    planner.addService(listing);
  } else {
    final empty = same.where((item) => item.choices.isEmpty).firstOrNull;
    final choice =
        empty?.key ??
        await showChoiceSheet<String>(
          context,
          title: 'You already have ${listing.category.name}',
          options: {
            for (final item in same)
              item.key: item.choices.length == 1
                  ? 'Backup, if ${item.first!.business.isEmpty ? item.first!.title : item.first!.business} says no'
                  : 'Choice ${item.choices.length + 1} after ${item.first!.title}',
            if (canAdd) '': 'A separate ${listing.category.name} service',
          },
        );
    if (choice == null) return;
    if (choice.isEmpty) {
      planner.addService(listing);
    } else {
      planner.addChoice(choice, listing);
    }
  }
  ref.read(packagePicksProvider.notifier).add(listing, skipped: skipped);
  if (!context.mounted) return;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text('${listing.title} is in your cart.'),
        persist: false,
        action: SnackBarAction(
          label: 'Open cart',
          onPressed: () => context.go('/plan'),
        ),
      ),
    );
}
