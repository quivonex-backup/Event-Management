import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/constants/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/utils/format.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';

/// Opens a link, phone or mail app, and says so when the phone has none.
Future<void> openUri(BuildContext context, Uri uri) async {
  var opened = false;
  try {
    opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
  } on Exception {
    opened = false;
  }
  if (!opened && context.mounted) {
    showToast(context, 'No app on this phone can open this.', error: true);
  }
}

Future<void> callPhone(BuildContext context, String phone) => openUri(
  context,
  Uri(scheme: 'tel', path: phone.replaceAll(RegExp(r'[^\d+]'), '')),
);

Future<void> sendEmail(BuildContext context, String email, [String? subject]) =>
    openUri(
      context,
      Uri(
        scheme: 'mailto',
        path: email,
        query: subject == null
            ? null
            : 'subject=${Uri.encodeComponent(subject)}',
      ),
    );

/// Opens the phone's share sheet, where the user can store the file or send it
/// on. A browser downloads the file instead.
Future<void> shareBytes(
  String name,
  List<int> bytes, {
  required String mimeType,
}) => SharePlus.instance.share(
  ShareParams(
    files: [
      XFile.fromData(Uint8List.fromList(bytes), mimeType: mimeType, name: name),
    ],
    fileNameOverrides: [name],
  ),
);

/// Picks one document, or a photo from the camera or gallery. The size and
/// type are checked before anything is uploaded.
Future<UploadFile?> pickDocument(
  BuildContext context, {
  required List<String> extensions,
  required int maxBytes,
}) async {
  final source = await showAppSheet<String>(
    context,
    title: 'Add a file',
    builder: (context) => Column(
      children: [
        ListTile(
          leading: const Icon(Icons.photo_camera_outlined),
          title: const Text('Take a photo'),
          onTap: () => Navigator.pop(context, 'camera'),
        ),
        ListTile(
          leading: const Icon(Icons.photo_library_outlined),
          title: const Text('Choose a photo'),
          onTap: () => Navigator.pop(context, 'gallery'),
        ),
        ListTile(
          leading: const Icon(Icons.folder_open_outlined),
          title: const Text('Choose a file'),
          subtitle: Text(
            '${extensions.map((e) => e.toUpperCase()).join(', ')}, '
            'up to ${fileSize(maxBytes)}',
          ),
          onTap: () => Navigator.pop(context, 'file'),
        ),
      ],
    ),
  );
  if (source == null || !context.mounted) return null;
  if (source == 'file') {
    final file = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: extensions,
    );
    if (file == null || !context.mounted) return null;
    return _checked(context, file.xFile, file.name, extensions, maxBytes);
  }
  return pickPhoto(
    context,
    camera: source == 'camera',
    maxBytes: maxBytes,
    extensions: extensions,
  );
}

/// Photos are scaled down on the phone, so a modern camera's picture still
/// fits the upload limit.
Future<UploadFile?> pickPhoto(
  BuildContext context, {
  required bool camera,
  required int maxBytes,
  List<String> extensions = const ['jpg', 'jpeg', 'png', 'webp'],
  double maxSide = 2000,
}) async {
  final XFile? photo;
  try {
    photo = await ImagePicker().pickImage(
      source: camera ? ImageSource.camera : ImageSource.gallery,
      maxWidth: maxSide,
      maxHeight: maxSide,
      imageQuality: 85,
    );
  } on Exception {
    if (context.mounted) {
      showToast(
        context,
        'Allow ${AppConfig.appName} to use the '
        '${camera ? 'camera' : 'photos'} in the phone settings.',
        error: true,
      );
    }
    return null;
  }
  if (photo == null || !context.mounted) return null;
  return _checked(context, photo, photo.name, extensions, maxBytes);
}

/// Several listing photos at once.
Future<List<UploadFile>> pickPhotos(
  BuildContext context, {
  required int maxBytes,
}) async {
  final photos = await ImagePicker().pickMultiImage(
    maxWidth: 2000,
    maxHeight: 2000,
    imageQuality: 85,
  );
  final result = <UploadFile>[];
  for (final photo in photos) {
    if (!context.mounted) break;
    final file = await _checked(context, photo, photo.name, const [
      'jpg',
      'jpeg',
      'png',
      'webp',
    ], maxBytes);
    if (file != null) result.add(file);
  }
  return result;
}

Future<UploadFile?> pickVideo(
  BuildContext context, {
  required int maxBytes,
}) async {
  final file = await FilePicker.pickFile(
    type: FileType.custom,
    allowedExtensions: const ['mp4'],
  );
  if (file == null || !context.mounted) return null;
  return _checked(context, file.xFile, file.name, const ['mp4'], maxBytes);
}

Future<UploadFile?> pickCsv(BuildContext context) async {
  final file = await FilePicker.pickFile(
    type: FileType.custom,
    allowedExtensions: const ['csv'],
  );
  if (file == null || !context.mounted) return null;
  return _checked(context, file.xFile, file.name, const [
    'csv',
  ], 10 * Limits.mb);
}

Future<UploadFile?> _checked(
  BuildContext context,
  XFile file,
  String name,
  List<String> extensions,
  int maxBytes,
) async {
  String? problem;
  var size = 0;
  try {
    size = await file.length();
    final extension = name.split('.').last.toLowerCase();
    if (!extensions.contains(extension)) {
      problem =
          'Choose a ${extensions.map((e) => e.toUpperCase()).join(', ')} file.';
    } else if (size == 0) {
      problem = 'This file is empty.';
    } else if (size > maxBytes) {
      problem = 'This file is larger than ${fileSize(maxBytes)}.';
    }
  } on Object {
    problem = 'This file cannot be read. Save it on the phone first.';
  }
  if (problem != null) {
    if (context.mounted) showToast(context, problem, error: true);
    return null;
  }
  return UploadFile(open: file.openRead, name: name, size: size);
}
