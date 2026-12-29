import 'package:cached_network_image/cached_network_image.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/format.dart';
import 'feedback.dart';

/// White panel with a hairline border, the app's main container.
class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(16),
    this.margin = EdgeInsets.zero,
    this.color,
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsets padding;
  final EdgeInsets margin;
  final Color? color;

  @override
  Widget build(BuildContext context) => Card(
    margin: margin,
    color: color,
    child: InkWell(
      onTap: onTap,
      child: Padding(padding: padding, child: child),
    ),
  );
}

/// A titled group of content with an optional link on the right.
class Section extends StatelessWidget {
  const Section({
    super.key,
    required this.title,
    required this.children,
    this.actionLabel,
    this.onAction,
    this.top = 24,
  });

  final String title;
  final List<Widget> children;
  final String? actionLabel;
  final VoidCallback? onAction;
  final double top;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.only(top: top),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Semantics(
                header: true,
                child: Text(title, style: context.text.titleLarge),
              ),
            ),
            if (onAction != null)
              TextButton(onPressed: onAction, child: Text(actionLabel!)),
          ],
        ),
        SizedBox(height: onAction != null ? 4 : 12),
        ...children,
      ],
    ),
  );
}

/// Label on the left, value on the right; long values wrap.
class InfoRow extends StatelessWidget {
  const InfoRow(this.label, this.value, {super.key, this.child});

  final String label;
  final String? value;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    if (child == null && (value == null || value!.isEmpty)) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 2,
            child: Text(
              label,
              style: context.text.bodyMedium?.copyWith(
                color: context.colors.muted,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            flex: 3,
            child:
                child ??
                SelectableText(
                  value!,
                  style: context.text.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w500,
                  ),
                ),
          ),
        ],
      ),
    );
  }
}

/// Wording and colour of every status the backend sends.
(String, Tone) statusLook(String status) => switch (status) {
  'DRAFT' => ('Draft', Tone.neutral),
  'SUBMITTED' => ('Submitted', Tone.info),
  'UNDER_REVIEW' => ('Under review', Tone.info),
  'SUPPLIERS_CONTACTED' => ('Suppliers contacted', Tone.primary),
  'CONFIRMED' => ('Confirmed', Tone.success),
  'COMPLETED' => ('Completed', Tone.success),
  'CANCELLED' => ('Cancelled', Tone.error),
  'PENDING_APPROVAL' => ('In review', Tone.warning),
  'APPROVED' => ('Approved', Tone.success),
  'REJECTED' => ('Rejected', Tone.error),
  'BLOCKED' => ('Blocked', Tone.error),
  'PAUSED' => ('Paused', Tone.neutral),
  'PENDING' => ('Pending', Tone.warning),
  'ACTIVE' => ('Active', Tone.success),
  'EXPIRED' => ('Expired', Tone.neutral),
  'SENT' => ('New', Tone.primary),
  'VIEWED' => ('Viewed', Tone.info),
  'ACCEPTED' => ('Accepted', Tone.success),
  'QUOTED' => ('Quoted', Tone.info),
  'DECLINED' => ('Declined', Tone.neutral),
  'SEARCHING' => ('Asking suppliers', Tone.info),
  'WAITING_CUSTOMER' => ('Your decision', Tone.primary),
  'EXHAUSTED' => ('No supplier left', Tone.warning),
  'CREATED' => ('Not paid', Tone.warning),
  'PAID' => ('Paid', Tone.success),
  'FAILED' => ('Failed', Tone.error),
  'OPEN' => ('Open', Tone.info),
  'IN_PROGRESS' => ('In progress', Tone.info),
  'WAITING_FOR_USER' => ('Waiting for reply', Tone.warning),
  'RESOLVED' => ('Resolved', Tone.success),
  'CLOSED' => ('Closed', Tone.neutral),
  'HIGH' => ('High priority', Tone.error),
  _ => (humanize(status), Tone.neutral),
};

class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key}) : label = null, tone = null;
  const StatusChip.text(String this.label, this.tone, {super.key})
    : status = '';

  final String status;
  final String? label;
  final Tone? tone;

  @override
  Widget build(BuildContext context) {
    final look = statusLook(status);
    final color = (tone ?? look.$2).of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Text(
        label ?? look.$1,
        style: context.text.labelMedium?.copyWith(color: color),
      ),
    );
  }
}

/// An image from the backend. Its links change every few minutes, so the
/// stored file path is the cache key, not the link.
class AppImage extends StatelessWidget {
  const AppImage({
    super.key,
    required this.url,
    required this.cacheKey,
    required this.fallback,
    this.fit = BoxFit.cover,
  });

  final String? url;
  final String? cacheKey;
  final Widget fallback;
  final BoxFit fit;

  @override
  Widget build(BuildContext context) {
    final link = url;
    if (link == null) return fallback;
    return CachedNetworkImage(
      imageUrl: link,
      cacheKey: cacheKey,
      fit: fit,
      width: double.infinity,
      height: double.infinity,
      fadeInDuration: const Duration(milliseconds: 200),
      placeholder: (context, _) =>
          ColoredBox(color: context.scheme.surfaceContainerHighest),
      errorWidget: (_, _, _) => fallback,
    );
  }
}

class Avatar extends StatelessWidget {
  const Avatar({
    super.key,
    required this.name,
    this.url,
    this.cacheKey,
    this.radius = 22,
  });

  final String name;
  final String? url;
  final String? cacheKey;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final letters = initials(name);
    final fallback = ColoredBox(
      color: context.scheme.primaryContainer,
      child: Center(
        child: letters.isEmpty
            ? Icon(
                Icons.person_outline,
                size: radius,
                color: context.scheme.primary,
              )
            : Text(
                letters,
                style: context.text.titleMedium?.copyWith(
                  fontSize: radius * .7,
                  color: context.scheme.primary,
                ),
              ),
      ),
    );
    return ClipOval(
      child: SizedBox.square(
        dimension: radius * 2,
        child: AppImage(url: url, cacheKey: cacheKey, fallback: fallback),
      ),
    );
  }
}

class RatingStars extends StatelessWidget {
  const RatingStars(this.value, {super.key, this.size = 16});

  final num value;
  final double size;

  @override
  Widget build(BuildContext context) => Semantics(
    label: '$value out of 5 stars',
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 1; i <= 5; i++)
          Icon(
            value >= i - .25
                ? Icons.star_rounded
                : value >= i - .75
                ? Icons.star_half_rounded
                : Icons.star_outline_rounded,
            size: size,
            color: context.colors.star,
          ),
      ],
    ),
  );
}

/// `★ 4.3 (12)`, or nothing when there are no reviews yet.
class RatingLabel extends StatelessWidget {
  const RatingLabel({super.key, required this.average, required this.count});

  final double? average;
  final int count;

  @override
  Widget build(BuildContext context) {
    if (average == null) return const SizedBox.shrink();
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(Icons.star_rounded, size: 17, color: context.colors.star),
        const SizedBox(width: 3),
        Text(average!.toStringAsFixed(1), style: context.text.labelLarge),
        Text(' ($count)', style: context.text.bodySmall),
      ],
    );
  }
}

/// A number with its meaning, for dashboards.
class StatTile extends StatelessWidget {
  const StatTile({
    super.key,
    required this.label,
    required this.value,
    required this.icon,
    this.tone = Tone.neutral,
    this.onTap,
  });

  final String label;
  final String value;
  final IconData icon;
  final Tone tone;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => AppCard(
    onTap: onTap,
    padding: const EdgeInsets.all(14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          children: [
            Icon(icon, size: 18, color: tone.of(context)),
            const Spacer(),
            if (onTap != null)
              Icon(
                Icons.chevron_right_rounded,
                size: 18,
                color: context.scheme.outline,
              ),
          ],
        ),
        const SizedBox(height: 10),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Text(value, style: context.text.headlineSmall),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: context.text.bodySmall,
        ),
      ],
    ),
  );
}

/// Lays children out in equal columns that fit the width.
class ColumnsWrap extends StatelessWidget {
  const ColumnsWrap({
    super.key,
    required this.children,
    this.minWidth = 150,
    this.gap = 12,
  });

  final List<Widget> children;
  final double minWidth;
  final double gap;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final columns = ((box.maxWidth + gap) / (minWidth + gap)).floor().clamp(
        1,
        children.isEmpty ? 1 : children.length,
      );
      final rows = <Widget>[];
      for (var i = 0; i < children.length; i += columns) {
        rows.add(
          Padding(
            padding: EdgeInsets.only(top: i == 0 ? 0 : gap),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var c = 0; c < columns; c++) ...[
                    if (c > 0) SizedBox(width: gap),
                    Expanded(
                      child: i + c < children.length
                          ? children[i + c]
                          : const SizedBox.shrink(),
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      }
      return Column(children: rows);
    },
  );
}

/// A horizontal row of single-choice filters. A null key means "all".
class FilterChips<T> extends StatelessWidget {
  const FilterChips({
    super.key,
    required this.options,
    required this.selected,
    required this.onSelected,
    this.counts = const {},
  });

  final Map<T, String> options;
  final T selected;
  final ValueChanged<T> onSelected;
  final Map<T, int> counts;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 56,
    child: ListView.separated(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      itemCount: options.length,
      separatorBuilder: (_, _) => const SizedBox(width: 8),
      itemBuilder: (context, index) {
        final entry = options.entries.elementAt(index);
        final active = entry.key == selected;
        final amount = counts[entry.key];
        return ChoiceChip(
          label: Text(
            amount == null || amount == 0
                ? entry.value
                : '${entry.value}  $amount',
          ),
          labelStyle: context.text.labelLarge?.copyWith(
            fontSize: 13.5,
            fontWeight: active ? FontWeight.w600 : FontWeight.w500,
            color: active ? context.scheme.primary : context.scheme.onSurface,
          ),
          side: BorderSide(
            color: active ? context.scheme.primary : context.colors.line,
          ),
          selected: active,
          onSelected: (_) => onSelected(entry.key),
        );
      },
    ),
  );
}

/// Dark brand panel behind dashboard and account headers.
class HeaderPanel extends StatelessWidget {
  const HeaderPanel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
  });

  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: padding,
    decoration: BoxDecoration(
      gradient: context.colors.header,
      borderRadius: BorderRadius.circular(20),
    ),
    child: DefaultTextStyle.merge(
      style: const TextStyle(color: Colors.white),
      child: IconTheme.merge(
        data: const IconThemeData(color: Colors.white),
        child: child,
      ),
    ),
  );
}

class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 40});

  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    padding: EdgeInsets.all(size * .13),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(size * .26),
      border: Border.all(color: context.colors.line),
    ),
    child: Image.asset('assets/images/mark.png', fit: BoxFit.contain),
  );
}
