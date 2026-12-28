import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../features/authentication/auth_controller.dart';
import '../../features/customer/planner/planner_state.dart';
import '../../features/supplier/supplier_providers.dart';
import '../widgets/common.dart';

class ShellTab {
  const ShellTab(this.label, this.icon, this.activeIcon, {this.badge = 0});

  final String label;
  final IconData icon;
  final IconData activeIcon;
  final int badge;
}

/// Bottom bar on phones, side rail on tablets.
class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.shell, required this.tabs});

  final StatefulNavigationShell shell;
  final List<ShellTab> tabs;

  void _open(int index) =>
      shell.goBranch(index, initialLocation: index == shell.currentIndex);

  static Widget _icon(ShellTab tab, {required bool active}) => Badge(
    isLabelVisible: tab.badge > 0,
    label: Text('${tab.badge}'),
    child: Icon(active ? tab.activeIcon : tab.icon),
  );

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 840;
    // Back goes to the first tab before it leaves the app.
    return PopScope(
      canPop: shell.currentIndex == 0,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) _open(0);
      },
      child: Scaffold(
        body: wide
            ? Row(
                children: [
                  SafeArea(
                    child: NavigationRail(
                      selectedIndex: shell.currentIndex,
                      onDestinationSelected: _open,
                      labelType: NavigationRailLabelType.all,
                      leading: const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: BrandMark(size: 44),
                      ),
                      destinations: [
                        for (final tab in tabs)
                          NavigationRailDestination(
                            icon: _icon(tab, active: false),
                            selectedIcon: _icon(tab, active: true),
                            label: Text(tab.label),
                          ),
                      ],
                    ),
                  ),
                  const VerticalDivider(),
                  Expanded(child: shell),
                ],
              )
            : shell,
        bottomNavigationBar: wide
            ? null
            : DecoratedBox(
                decoration: BoxDecoration(
                  border: Border(top: BorderSide(color: context.colors.line)),
                ),
                child: NavigationBar(
                  selectedIndex: shell.currentIndex,
                  onDestinationSelected: _open,
                  destinations: [
                    for (final tab in tabs)
                      NavigationDestination(
                        icon: _icon(tab, active: false),
                        selectedIcon: _icon(tab, active: true),
                        label: tab.label,
                      ),
                  ],
                ),
              ),
      ),
    );
  }
}

class CustomerShell extends ConsumerWidget {
  const CustomerShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context, WidgetRef ref) => AppShell(
    shell: shell,
    tabs: [
      const ShellTab('Home', Icons.home_outlined, Icons.home_rounded),
      const ShellTab('Services', Icons.search_rounded, Icons.search_rounded),
      ShellTab(
        'Cart',
        Icons.shopping_cart_outlined,
        Icons.shopping_cart_rounded,
        badge: ref.watch(plannerProvider.select((plan) => plan.items.length)),
      ),
      const ShellTab(
        'My events',
        Icons.event_note_outlined,
        Icons.event_note_rounded,
      ),
      const ShellTab('Account', Icons.person_outline, Icons.person_rounded),
    ],
  );
}

class SupplierShell extends ConsumerWidget {
  const SupplierShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final newLeads = ref.watch(
      supplierDashboardProvider.select((data) => data.value?.newLeads ?? 0),
    );
    return AppShell(
      shell: shell,
      tabs: [
        const ShellTab(
          'Dashboard',
          Icons.space_dashboard_outlined,
          Icons.space_dashboard_rounded,
        ),
        ShellTab(
          'Leads',
          Icons.mark_email_unread_outlined,
          Icons.mark_email_unread_rounded,
          badge: newLeads,
        ),
        const ShellTab(
          'Listings',
          Icons.storefront_outlined,
          Icons.storefront_rounded,
        ),
        const ShellTab(
          'Plan',
          Icons.workspace_premium_outlined,
          Icons.workspace_premium_rounded,
        ),
        const ShellTab('Account', Icons.person_outline, Icons.person_rounded),
      ],
    );
  }
}

class AdminShell extends StatelessWidget {
  const AdminShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) => AppShell(
    shell: shell,
    tabs: const [
      ShellTab(
        'Dashboard',
        Icons.space_dashboard_outlined,
        Icons.space_dashboard_rounded,
      ),
      ShellTab('Requests', Icons.inbox_outlined, Icons.inbox_rounded),
      ShellTab(
        'Suppliers',
        Icons.verified_user_outlined,
        Icons.verified_user_rounded,
      ),
      ShellTab('Listings', Icons.storefront_outlined, Icons.storefront_rounded),
      ShellTab('More', Icons.menu_rounded, Icons.menu_open_rounded),
    ],
  );
}

final unreadCountProvider = FutureProvider.autoDispose<int>((ref) {
  ref.watch(topicProvider(Topic.notifications));
  final auth = ref.watch(authProvider);
  if (!auth.isSignedIn) return Future.value(0);
  return ref.watch(inboxRepositoryProvider(auth.scope)).unreadCount();
});

/// The bell with the unread count, shown on every main tab.
class BellButton extends ConsumerWidget {
  const BellButton({super.key, this.color});

  final Color? color;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(authProvider.select((auth) => auth.isSignedIn))) {
      return const SizedBox.shrink();
    }
    final unread = ref.watch(unreadCountProvider).value ?? 0;
    return IconButton(
      tooltip: unread == 0 ? 'Notifications' : 'Notifications, $unread new',
      color: color,
      onPressed: () => unawaited(context.push('/notifications')),
      icon: Badge(
        isLabelVisible: unread > 0,
        label: Text(unread > 99 ? '99+' : '$unread'),
        child: const Icon(Icons.notifications_none_rounded),
      ),
    );
  }
}
