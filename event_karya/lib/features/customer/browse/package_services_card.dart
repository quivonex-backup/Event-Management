import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format.dart';
import '../../../data/models/package.dart';
import '../../../shared/widgets/common.dart';

/// What a package holds, with a tick for every service the customer wants.
class PackageServicesCard extends StatelessWidget {
  const PackageServicesCard({
    super.key,
    required this.services,
    required this.skipped,
    required this.onToggle,
  });

  final List<PackageService> services;
  final Set<int> skipped;
  final ValueChanged<int> onToggle;

  @override
  Widget build(BuildContext context) {
    final onlyOne = services.length - skipped.length == 1;
    return Section(
      title: 'Choose from this package',
      children: [
        AppCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            children: [
              for (final (index, service) in services.indexed) ...[
                if (index > 0) const Divider(indent: 16),
                CheckboxListTile(
                  controlAffinity: ListTileControlAffinity.leading,
                  value: !skipped.contains(index),
                  onChanged: onlyOne && !skipped.contains(index)
                      ? null
                      : (_) => onToggle(index),
                  title: Text(service.category),
                  subtitle: Text(
                    service.details.isEmpty
                        ? 'Ask the supplier what is included.'
                        : service.details,
                  ),
                  secondary: service.priceValue > 0
                      ? Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              money(service.price),
                              style: context.text.labelLarge,
                            ),
                            Text(
                              priceUnit(
                                service.priceUnit.isEmpty
                                    ? 'PER_EVENT'
                                    : service.priceUnit,
                              ),
                              style: context.text.bodySmall,
                            ),
                          ],
                        )
                      : null,
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
