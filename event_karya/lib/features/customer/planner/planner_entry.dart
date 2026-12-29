import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'planner_state.dart';

/// Raised when another screen fills in the plan, so that an open planner
/// shows the new details from its first step.
final plannerEntryProvider = NotifierProvider<PlannerEntry, int>(
  PlannerEntry.new,
);

class PlannerEntry extends Notifier<int> {
  @override
  int build() => 0;

  void start(EventPlan plan) {
    ref.read(plannerProvider.notifier).setDetails(plan);
    state++;
  }
}
