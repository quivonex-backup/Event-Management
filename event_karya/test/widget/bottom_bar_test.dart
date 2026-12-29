import 'package:event_karya/core/theme/app_theme.dart';
import 'package:event_karya/shared/widgets/async_view.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('the bottom bar leaves the page visible', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.of(AppSide.customer, Brightness.light),
        home: Scaffold(
          body: const Text('Page'),
          bottomNavigationBar: BottomBar(
            children: [
              const Expanded(child: Text('Price')),
              FilledButton(onPressed: () {}, child: const Text('Add')),
            ],
          ),
        ),
      ),
    );
    expect(tester.getSize(find.byType(BottomBar)).height, lessThan(100));
    expect(tester.getTopLeft(find.byType(BottomBar)).dy, greaterThan(400));
  });
}
