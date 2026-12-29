import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../customer_providers.dart';

class _Idea {
  const _Idea(this.image, this.title, this.tip, this.service, this.action);

  final String image;
  final String title;
  final String tip;

  /// Matches the backend's category names.
  final String service;
  final String action;
}

/// The website's illustrated wedding ideas, each linked to a service.
class IdeasScreen extends ConsumerWidget {
  const IdeasScreen({super.key});

  static const _ideas = [
    _Idea(
      'cat_mandap',
      'Lakeside mandap',
      'Frame the water with light drapes and leave the centre open for the '
          'view.',
      'decor|mandap',
      'Find decorators',
    ),
    _Idea(
      'ev_palace',
      'Palace courtyard',
      'Use parasols for shaded seating and repeat the fabric pattern on table '
          'linens.',
      'venue',
      'Browse venues',
    ),
    _Idea(
      'cat_photo',
      'Beach ceremony',
      'Share a shot list with your photographer and plan portraits around the '
          'changing light.',
      'photo',
      'Find photographers',
    ),
    _Idea(
      'cat_invite',
      'Seasonal flowers',
      'Choose two main colours and ask your florist which local flowers will '
          'be in season.',
      'decor|floral',
      'Find decorators',
    ),
    _Idea(
      'cat_reception',
      'Outdoor reception',
      'Keep centrepieces low so guests can talk across the table. Confirm '
          'space for serving dishes.',
      'cater',
      'Find caterers',
    ),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(categoriesProvider).value ?? const [];
    return Scaffold(
      appBar: AppBar(title: const Text('Wedding ideas')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 40),
        children: [
          PageWidth(
            max: 1080,
            child: ColumnsWrap(
              minWidth: 300,
              gap: 16,
              children: [
                for (final idea in _ideas)
                  AppCard(
                    padding: EdgeInsets.zero,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        AspectRatio(
                          aspectRatio: 16 / 10,
                          child: Image.asset(
                            'assets/images/${idea.image}.jpg',
                            fit: BoxFit.cover,
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(idea.title, style: context.text.titleLarge),
                              const SizedBox(height: 4),
                              Text(idea.tip),
                              TextButton(
                                style: TextButton.styleFrom(
                                  padding: EdgeInsets.zero,
                                ),
                                onPressed: () {
                                  final match = categories
                                      .where(
                                        (c) => RegExp(
                                          idea.service,
                                          caseSensitive: false,
                                        ).hasMatch(c.name),
                                      )
                                      .firstOrNull;
                                  context.go(
                                    match == null
                                        ? '/services'
                                        : '/services?category=${match.id}',
                                  );
                                },
                                child: Text(idea.action),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
