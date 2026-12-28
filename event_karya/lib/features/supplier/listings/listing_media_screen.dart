import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/constants/app_config.dart';
import '../../../core/exceptions/api_exception.dart';
import '../../../core/network/api_client.dart';
import '../../../core/providers.dart';
import '../../../core/theme/app_theme.dart';
import '../../../data/models/listing.dart';
import '../../../shared/components/device_actions.dart';
import '../../../shared/components/media_viewer.dart';
import '../../../shared/widgets/async_view.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/forms.dart';
import '../supplier_providers.dart';

/// Photos and videos of one listing: add, order, choose the cover, delete.
class ListingMediaScreen extends ConsumerStatefulWidget {
  const ListingMediaScreen({super.key, required this.id});

  final int id;

  @override
  ConsumerState<ListingMediaScreen> createState() => _ListingMediaScreenState();
}

class _ListingMediaScreenState extends ConsumerState<ListingMediaScreen> {
  /// Files not uploaded yet. A finished file leaves the queue at once, so
  /// "Try again" sends only what is missing.
  final _queue = <UploadFile>[];
  int _total = 0;
  double _progress = 0;
  bool _uploading = false;
  String? _error;

  Future<void> _add(ListingDetail listing) async {
    final freeImages = Limits.listingImages - listing.images.length;
    final freeVideos = Limits.listingVideos - listing.videos.length;
    final kind = await showChoiceSheet<String>(
      context,
      title: 'Add photos or a video',
      options: {
        if (freeImages > 0) 'camera': 'Take a photo',
        if (freeImages > 0) 'gallery': 'Choose photos ($freeImages left)',
        if (freeVideos > 0) 'video': 'Choose an MP4 video, up to 50 MB',
      },
    );
    if (kind == null || !mounted) return;
    final files = <UploadFile>[];
    if (kind == 'gallery') {
      files.addAll(
        await pickPhotos(context, maxBytes: Limits.listingImageBytes),
      );
    } else {
      final file = kind == 'camera'
          ? await pickPhoto(
              context,
              camera: true,
              maxBytes: Limits.listingImageBytes,
            )
          : await pickVideo(context, maxBytes: Limits.listingVideoBytes);
      if (file != null) files.add(file);
    }
    if (files.isEmpty || !mounted) return;
    if (kind == 'gallery' && files.length > freeImages) {
      showToast(
        context,
        'Only the first $freeImages were taken. A listing has up to '
        '${Limits.listingImages} photos.',
        error: true,
      );
    }
    _queue.addAll(kind == 'gallery' ? files.take(freeImages) : files);
    await _upload();
  }

  Future<void> _upload() async {
    setState(() {
      _total = _queue.length;
      _uploading = true;
      _error = null;
    });
    final repository = ref.read(supplierRepositoryProvider);
    while (_queue.isNotEmpty && mounted) {
      final file = _queue.first;
      try {
        await repository.uploadMedia(
          widget.id,
          file,
          onProgress: (value) {
            if (mounted) setState(() => _progress = value);
          },
        );
      } on ApiException catch (error) {
        if (mounted) setState(() => _error = '${file.name}: ${error.message}');
        break;
      }
      _queue.remove(file);
    }
    if (!mounted) return;
    setState(() {
      _uploading = false;
      _progress = 0;
    });
    ref.changed(Topic.listings);
  }

  Future<void> _change(Future<void> Function() action, [String? done]) =>
      runAction(context, () async {
        await action();
        ref.changed(Topic.listings);
      }, success: done);

  Future<void> _open(ListingDetail listing, int index) async {
    final media = listing.media[index];
    final choice = await showChoiceSheet<String>(
      context,
      title: media.isVideo ? 'Video' : 'Photo ${index + 1}',
      options: {
        'view': media.isVideo ? 'Play' : 'View',
        if (!media.isVideo && !media.isCover) 'cover': 'Use as cover photo',
        if (index > 0) 'earlier': 'Move earlier',
        if (index < listing.media.length - 1) 'later': 'Move later',
        'delete': 'Delete',
      },
    );
    if (choice == null || !mounted) return;
    final repository = ref.read(supplierRepositoryProvider);
    switch (choice) {
      case 'view':
        openMedia(context, listing.media, index);
      case 'cover':
        await _change(() => repository.setCover(media.id), 'Cover changed.');
      case 'earlier' || 'later':
        final ids = [for (final row in listing.media) row.id];
        ids.insert(
          choice == 'earlier' ? index - 1 : index + 1,
          ids.removeAt(index),
        );
        await _change(() => repository.reorderMedia(listing.id, ids));
      case 'delete':
        final sure = await confirmDialog(
          context,
          title: 'Delete this ${media.isVideo ? 'video' : 'photo'}?',
          message: 'It cannot be brought back.',
          action: 'Delete',
          danger: true,
        );
        if (sure) await _change(() => repository.deleteMedia(media.id));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Photos and videos')),
    body: AsyncView(
      value: ref.watch(myListingProvider(widget.id)),
      onRetry: () => ref.invalidate(myListingProvider(widget.id)),
      builder: (listing) {
        final full =
            listing.images.length >= Limits.listingImages &&
            listing.videos.length >= Limits.listingVideos;
        return RefreshPage(
          onRefresh: () => ref.refresh(myListingProvider(widget.id).future),
          children: [
            Text(
              '${listing.images.length} of ${Limits.listingImages} photos, '
              '${listing.videos.length} of ${Limits.listingVideos} videos. '
              'Tap one to move it, delete it or make it the cover.',
              style: context.text.bodyMedium?.copyWith(
                color: context.colors.muted,
              ),
            ),
            const SizedBox(height: 16),
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                maxCrossAxisExtent: 200,
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
              ),
              itemCount: listing.media.length + (full || _uploading ? 0 : 1),
              itemBuilder: (context, index) => index == listing.media.length
                  ? _AddTile(onTap: () => _add(listing))
                  : _MediaTile(
                      media: listing.media[index],
                      onTap: () => _open(listing, index),
                    ),
            ),
            const SizedBox(height: 18),
            if (_uploading) ...[
              LinearProgressIndicator(value: _progress),
              const SizedBox(height: 8),
              Text(
                'Uploading ${_total - _queue.length + 1} of $_total',
                textAlign: TextAlign.center,
              ),
            ] else ...[
              if (_error != null) ...[
                Notice(
                  _error!,
                  title: '${_queue.length} not uploaded',
                  tone: Tone.error,
                  actionLabel: 'Try again',
                  onAction: _upload,
                ),
                TextButton(
                  onPressed: () => setState(() {
                    _queue.clear();
                    _error = null;
                  }),
                  child: const Text('Leave them out'),
                ),
              ],
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () => context.pop(),
                  child: const Text('Done'),
                ),
              ),
            ],
          ],
        );
      },
    ),
  );
}

class _AddTile extends StatelessWidget {
  const _AddTile({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: context.scheme.surfaceContainerHighest,
    borderRadius: BorderRadius.circular(14),
    child: InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: onTap,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.add_photo_alternate_outlined,
            size: 32,
            color: context.scheme.primary,
          ),
          const SizedBox(height: 6),
          const Text('Add'),
        ],
      ),
    ),
  );
}

class _MediaTile extends StatelessWidget {
  const _MediaTile({required this.media, required this.onTap});

  final ListingMedia media;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: media.isVideo ? 'Video' : 'Photo',
    child: GestureDetector(
      onTap: onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: Stack(
          fit: StackFit.expand,
          children: [
            media.isVideo
                ? const ColoredBox(
                    color: Color(0xFF1B1622),
                    child: Icon(
                      Icons.play_circle_outline_rounded,
                      color: Colors.white,
                      size: 44,
                    ),
                  )
                : AppImage(
                    url: media.url,
                    cacheKey: media.path,
                    fallback: const Icon(Icons.broken_image_outlined),
                  ),
            if (media.isCover)
              const Positioned(
                left: 8,
                top: 8,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: Colors.black54,
                    borderRadius: BorderRadius.all(Radius.circular(99)),
                  ),
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                    child: Text(
                      'Cover',
                      style: TextStyle(color: Colors.white, fontSize: 12),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}
