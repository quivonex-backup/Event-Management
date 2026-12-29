import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import '../../data/models/listing.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';

/// Swipeable photos and videos. A tap opens them full screen.
class MediaGallery extends StatefulWidget {
  const MediaGallery({super.key, required this.media, required this.fallback});

  final List<ListingMedia> media;
  final Widget fallback;

  @override
  State<MediaGallery> createState() => _MediaGalleryState();
}

class _MediaGalleryState extends State<MediaGallery> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    if (widget.media.isEmpty) return widget.fallback;
    return Stack(
      children: [
        PageView.builder(
          itemCount: widget.media.length,
          onPageChanged: (index) => setState(() => _index = index),
          itemBuilder: (context, index) {
            final media = widget.media[index];
            return GestureDetector(
              onTap: () => openMedia(context, widget.media, index),
              child: media.isVideo
                  ? _InlineVideo(url: media.url, isActive: index == _index)
                  : ColoredBox(
                      color: const Color(0xFF16131D),
                      child: Center(
                        child: AppImage(
                          url: media.url,
                          cacheKey: media.path,
                          fit: BoxFit.contain,
                          fallback: widget.fallback,
                        ),
                      ),
                    ),
            );
          },
        ),
        if (widget.media.length > 1)
          Positioned(
            right: 12,
            bottom: 12,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xB3000000),
                borderRadius: BorderRadius.circular(99),
              ),
              child: Text(
                '${_index + 1} / ${widget.media.length}',
                style: const TextStyle(color: Colors.white, fontSize: 12.5),
              ),
            ),
          ),
      ],
    );
  }
}

class _InlineVideo extends StatefulWidget {
  const _InlineVideo({required this.url, required this.isActive});

  final String? url;
  final bool isActive;

  @override
  State<_InlineVideo> createState() => _InlineVideoState();
}

class _InlineVideoState extends State<_InlineVideo> {
  VideoPlayerController? _video;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    if (widget.isActive) {
      unawaited(_init());
    }
  }

  @override
  void didUpdateWidget(_InlineVideo oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isActive != oldWidget.isActive) {
      if (widget.isActive) {
        if (_video == null) {
          unawaited(_init());
        } else {
          unawaited(_video?.play());
        }
      } else {
        unawaited(_video?.pause());
      }
    }
  }

  Future<void> _init() async {
    final url = widget.url;
    if (url == null) {
      if (mounted) setState(() => _failed = true);
      return;
    }
    final video = VideoPlayerController.networkUrl(Uri.parse(url));
    _video = video;
    try {
      await video.initialize();
      if (!mounted) return;
      await video.setLooping(true);
      await video.setVolume(0.0);
      if (widget.isActive) {
        await video.play();
      }
      if (mounted) setState(() {});
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    }
  }

  @override
  void dispose() {
    unawaited(_video?.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final video = _video;
    if (_failed) {
      return const ColoredBox(
        color: Color(0xFF1B1622),
        child: Center(
          child: Icon(
            Icons.videocam_off_outlined,
            color: Colors.white54,
            size: 48,
          ),
        ),
      );
    }
    if (video == null || !video.value.isInitialized) {
      return const ColoredBox(
        color: Color(0xFF1B1622),
        child: Center(
          child: CircularProgressIndicator(color: Colors.white),
        ),
      );
    }
    return ColoredBox(
      color: Colors.black,
      child: Center(
        child: AspectRatio(
          aspectRatio: video.value.aspectRatio,
          child: Stack(
            alignment: Alignment.bottomCenter,
            children: [
              VideoPlayer(video),
              VideoProgressIndicator(video, allowScrubbing: true),
              Positioned(
                right: 8,
                top: 8,
                child: IconButton(
                  icon: Icon(
                    video.value.volume == 0
                        ? Icons.volume_off_rounded
                        : Icons.volume_up_rounded,
                    color: Colors.white,
                  ),
                  onPressed: () => setState(() {
                    final newVol = video.value.volume == 0 ? 1.0 : 0.0;
                    unawaited(video.setVolume(newVol));
                  }),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

void openMedia(BuildContext context, List<ListingMedia> media, int index) {
  unawaited(
    Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (_) => _FullScreenMedia(media: media, start: index),
      ),
    ),
  );
}

class _FullScreenMedia extends StatefulWidget {
  const _FullScreenMedia({required this.media, required this.start});

  final List<ListingMedia> media;
  final int start;

  @override
  State<_FullScreenMedia> createState() => _FullScreenMediaState();
}

class _FullScreenMediaState extends State<_FullScreenMedia> {
  late final _pages = PageController(initialPage: widget.start);
  late int _current = widget.start;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.black,
    appBar: AppBar(
      backgroundColor: Colors.black,
      foregroundColor: Colors.white,
      shape: const Border(),
      leading: const CloseButton(),
    ),
    body: PageView.builder(
      controller: _pages,
      itemCount: widget.media.length,
      onPageChanged: (index) => setState(() => _current = index),
      itemBuilder: (context, index) {
        final media = widget.media[index];
        return media.isVideo
            ? _VideoPage(url: media.url, isActive: index == _current)
            : InteractiveViewer(
                child: Center(
                  child: AppImage(
                    url: media.url,
                    cacheKey: media.path,
                    fit: BoxFit.contain,
                    fallback: const Icon(
                      Icons.broken_image_outlined,
                      color: Colors.white54,
                      size: 56,
                    ),
                  ),
                ),
              );
      },
    ),
  );
}

class _VideoPage extends StatefulWidget {
  const _VideoPage({required this.url, required this.isActive});

  final String? url;
  final bool isActive;

  @override
  State<_VideoPage> createState() => _VideoPageState();
}

class _VideoPageState extends State<_VideoPage> {
  VideoPlayerController? _video;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    if (widget.isActive) {
      unawaited(_open());
    }
  }

  @override
  void didUpdateWidget(_VideoPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isActive != oldWidget.isActive) {
      if (widget.isActive) {
        if (_video == null) {
          unawaited(_open());
        } else {
          unawaited(_video?.play());
        }
      } else {
        unawaited(_video?.pause());
      }
    }
  }

  Future<void> _open() async {
    final url = widget.url;
    if (url == null) return setState(() => _failed = true);
    final video = VideoPlayerController.networkUrl(Uri.parse(url));
    _video = video;
    try {
      await video.initialize();
      if (!mounted) return;
      await video.setLooping(true);
      if (widget.isActive) {
        await video.play();
      }
      if (mounted) setState(() {});
    } on Exception {
      if (mounted) setState(() => _failed = true);
    }
  }

  @override
  void dispose() {
    unawaited(_video?.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final video = _video;
    if (_failed) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Notice('This video cannot be played.', tone: Tone.error),
        ),
      );
    }
    if (video == null || !video.value.isInitialized) {
      return const Center(
        child: CircularProgressIndicator(color: Colors.white),
      );
    }
    return Center(
      child: AspectRatio(
        aspectRatio: video.value.aspectRatio,
        child: GestureDetector(
          onTap: () => setState(
            () =>
                unawaited(video.value.isPlaying ? video.pause() : video.play()),
          ),
          child: Stack(
            alignment: Alignment.bottomCenter,
            children: [
              VideoPlayer(video),
              VideoProgressIndicator(video, allowScrubbing: true),
            ],
          ),
        ),
      ),
    );
  }
}
