import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';
import '../../data/models/common.dart';
import 'feedback.dart';

/// Loading, error and data states of one provider. Data already on screen
/// stays there while it is loaded again.
class AsyncView<T> extends StatelessWidget {
  const AsyncView({
    super.key,
    required this.value,
    required this.onRetry,
    required this.builder,
    this.loading,
  });

  final AsyncValue<T> value;
  final VoidCallback onRetry;
  final Widget Function(T data) builder;
  final Widget? loading;

  @override
  Widget build(BuildContext context) {
    final current = value;
    if (current.hasError && !current.isLoading && !current.hasValue) {
      return Center(
        child: SingleChildScrollView(
          child: ErrorState(error: current.error!, onRetry: onRetry),
        ),
      );
    }
    if (current.hasValue) return builder(current.requireValue);
    return loading ?? const SingleChildScrollView(child: Skeleton());
  }
}

/// Keeps content readable on tablets.
class PageWidth extends StatelessWidget {
  const PageWidth({super.key, required this.child, this.max = 760});

  final Widget child;
  final double max;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topCenter,
    child: ConstrainedBox(
      constraints: BoxConstraints(maxWidth: max),
      child: child,
    ),
  );
}

/// A pull-to-refresh page made of stacked sections.
class RefreshPage extends StatelessWidget {
  const RefreshPage({
    super.key,
    required this.onRefresh,
    required this.children,
    this.maxWidth = 760,
    this.padding = const EdgeInsets.fromLTRB(16, 16, 16, 32),
  });

  final Future<void> Function() onRefresh;
  final List<Widget> children;
  final double maxWidth;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => RefreshIndicator(
    onRefresh: onRefresh,
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: padding.copyWith(
        bottom: padding.bottom + MediaQuery.paddingOf(context).bottom,
      ),
      children: [
        for (final child in children)
          PageWidth(
            max: maxWidth,
            // Short texts start at the left edge. Use Center to centre one.
            child: Align(
              alignment: AlignmentDirectional.topStart,
              heightFactor: 1,
              child: child,
            ),
          ),
      ],
    ),
  );
}

/// An endless list over a paged backend search.
class PagedList<T> extends ConsumerStatefulWidget {
  const PagedList({
    super.key,
    required this.load,
    required this.item,
    required this.empty,
    this.filters,
    this.topic,
    this.header,
    this.onPage,
    this.maxWidth = 760,
    this.grid,
    this.skeletonHeight = 104,
  });

  final Future<Paged<T>> Function(int page) load;
  final Widget Function(BuildContext context, T item) item;
  final Widget empty;

  /// Loads from page one whenever this value changes.
  final Object? filters;

  /// Loads again whenever this topic changes.
  final Topic? topic;

  /// Scrolls away with the list.
  final Widget? header;
  final void Function(Paged<T> page)? onPage;
  final double maxWidth;

  /// Shows cards in columns instead of rows.
  final SliverGridDelegate? grid;
  final double skeletonHeight;

  @override
  ConsumerState<PagedList<T>> createState() => _PagedListState<T>();
}

class _PagedListState<T> extends ConsumerState<PagedList<T>> {
  final _items = <T>[];
  int _page = 0;
  bool _hasMore = true;
  bool _loading = false;
  Object? _error;

  /// Answers of an older filter are dropped.
  int _run = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void didUpdateWidget(PagedList<T> old) {
    super.didUpdateWidget(old);
    if (old.filters != widget.filters) {
      _items.clear();
      unawaited(_restart());
    }
  }

  Future<void> _restart() {
    _run++;
    _page = 0;
    _hasMore = true;
    _loading = false;
    return _load();
  }

  Future<void> _load() async {
    if (_loading || !_hasMore) return;
    _loading = true;
    _error = null;
    if (_page > 0 || _items.isEmpty) setState(() {});
    final run = _run;
    try {
      final result = await widget.load(_page + 1);
      if (!mounted || run != _run) return;
      setState(() {
        if (_page == 0) _items.clear();
        _items.addAll(result.items);
        _page++;
        _hasMore = result.hasMore;
        _loading = false;
      });
      widget.onPage?.call(result);
    } on Object catch (error) {
      if (!mounted || run != _run) return;
      setState(() {
        _error = error;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.topic != null) {
      ref.listen(topicProvider(widget.topic!), (_, _) => _restart());
    }
    final width = MediaQuery.sizeOf(context).width;
    final side = width > widget.maxWidth + 32
        ? (width - widget.maxWidth) / 2
        : 16.0;

    final Widget body;
    if (_items.isEmpty) {
      body = SliverToBoxAdapter(
        child: _error != null
            ? ErrorState(error: _error!, onRetry: _load)
            : _loading
            ? PageWidth(
                max: widget.maxWidth,
                child: Skeleton(height: widget.skeletonHeight),
              )
            : widget.empty,
      );
    } else {
      final builder = SliverChildBuilderDelegate(
        (context, index) => widget.item(context, _items[index]),
        childCount: _items.length,
      );
      body = SliverPadding(
        padding: EdgeInsets.fromLTRB(side, 12, side, 0),
        sliver: widget.grid != null
            ? SliverGrid(delegate: builder, gridDelegate: widget.grid!)
            : SliverList.separated(
                itemCount: _items.length,
                separatorBuilder: (_, _) => const SizedBox(height: 12),
                itemBuilder: (context, index) =>
                    widget.item(context, _items[index]),
              ),
      );
    }

    return NotificationListener<ScrollNotification>(
      onNotification: (scroll) {
        if (scroll.metrics.axis == Axis.vertical &&
            scroll.metrics.extentAfter < 500 &&
            _error == null) {
          unawaited(_load());
        }
        return false;
      },
      child: RefreshIndicator(
        onRefresh: _restart,
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            if (widget.header != null)
              SliverToBoxAdapter(
                child: PageWidth(max: widget.maxWidth, child: widget.header!),
              ),
            body,
            SliverToBoxAdapter(
              child: Padding(
                padding: EdgeInsets.only(
                  top: 20,
                  bottom: 24 + MediaQuery.paddingOf(context).bottom,
                ),
                child: Center(child: _footer(context)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _footer(BuildContext context) {
    if (_items.isEmpty) return const SizedBox.shrink();
    if (_error != null) {
      return TextButton.icon(
        onPressed: _load,
        icon: const Icon(Icons.refresh),
        label: const Text('Could not load more. Try again'),
      );
    }
    if (_hasMore) {
      return _loading
          ? const SizedBox.square(
              dimension: 24,
              child: CircularProgressIndicator(strokeWidth: 2.4),
            )
          : TextButton(onPressed: _load, child: const Text('Load more'));
    }
    return _items.length > 8
        ? Text('That is everything', style: context.text.bodySmall)
        : const SizedBox.shrink();
  }
}

/// The bar with the main action at the bottom of a page.
class BottomBar extends StatelessWidget {
  const BottomBar({super.key, required this.children, this.max = 720});

  final List<Widget> children;
  final double max;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: context.scheme.surface,
      border: Border(top: BorderSide(color: context.colors.line)),
    ),
    child: SafeArea(
      top: false,
      // Without a height factor the bar would take the whole page.
      child: Align(
        heightFactor: 1,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: max),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            child: Row(children: children),
          ),
        ),
      ),
    ),
  );
}
