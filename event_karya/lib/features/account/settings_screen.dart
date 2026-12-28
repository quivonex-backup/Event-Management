import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/api_paths.dart';
import '../../core/constants/app_config.dart';
import '../../core/exceptions/api_exception.dart';
import '../../core/network/api_client.dart';
import '../../core/providers.dart';
import '../../core/storage/session_store.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/async_view.dart';
import '../../shared/widgets/common.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/forms.dart';
import '../authentication/auth_controller.dart';
import 'theme_mode.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mode = ref.watch(themeModeProvider);
    final user = ref.watch(authProvider).user;
    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          PageWidth(
            max: 560,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Appearance', style: context.text.titleMedium),
                const SizedBox(height: 10),
                SegmentedButton<ThemeMode>(
                  segments: const [
                    ButtonSegment(
                      value: ThemeMode.system,
                      label: Text('Phone'),
                      icon: Icon(Icons.phone_android_rounded),
                    ),
                    ButtonSegment(
                      value: ThemeMode.light,
                      label: Text('Light'),
                      icon: Icon(Icons.light_mode_outlined),
                    ),
                    ButtonSegment(
                      value: ThemeMode.dark,
                      label: Text('Dark'),
                      icon: Icon(Icons.dark_mode_outlined),
                    ),
                  ],
                  selected: {mode},
                  onSelectionChanged: (value) =>
                      ref.read(themeModeProvider.notifier).choose(value.first),
                ),
                if (user != null) ...[
                  const SizedBox(height: 28),
                  Row(
                    children: [
                      Expanded(
                        child: Text('Account', style: context.text.titleMedium),
                      ),
                      const StatusChip.text('Active', Tone.success),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Card(
                    child: Column(
                      children: [
                        ListTile(
                          leading: const Icon(Icons.lock_outline_rounded),
                          title: const Text('Change password'),
                          trailing: const Icon(Icons.chevron_right_rounded),
                          onTap: () => context.push('/password'),
                        ),
                        if (!user.isAdmin) ...[
                          const Divider(indent: 56),
                          ListTile(
                            leading: const Icon(
                              Icons.pause_circle_outline_rounded,
                            ),
                            title: const Text('Deactivate my account'),
                            subtitle: const Text(
                              'Close it for now and come back any time',
                            ),
                            trailing: const Icon(Icons.chevron_right_rounded),
                            onTap: () => context.push('/deactivate-account'),
                          ),
                          const Divider(indent: 56),
                          ListTile(
                            leading: Icon(
                              Icons.delete_outline_rounded,
                              color: context.scheme.error,
                            ),
                            title: const Text('Delete my account'),
                            subtitle: const Text(
                              'Deleted for good after 7 days',
                            ),
                            trailing: const Icon(Icons.chevron_right_rounded),
                            onTap: () => context.push('/delete-account'),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
                if (AppConfig.allowServerChange) const _ServerCard(),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Test builds only (`SERVER_SETTINGS=true`): choose the backend address.
class _ServerCard extends ConsumerStatefulWidget {
  const _ServerCard();

  @override
  ConsumerState<_ServerCard> createState() => _ServerCardState();
}

class _ServerCardState extends ConsumerState<_ServerCard> with FormErrors {
  late final _url = TextEditingController(
    text: ref.read(apiClientProvider).baseUrl,
  );

  @override
  void dispose() {
    _url.dispose();
    super.dispose();
  }

  /// `192.168.1.5:8000` becomes `http://192.168.1.5:8000/api/v1/`.
  static String _complete(String value) {
    var url = value.trim();
    if (!url.contains('://')) url = 'http://$url';
    if (!url.endsWith('/')) url = '$url/';
    return url.contains('/api/v1') ? url : '${url}api/v1/';
  }

  Future<void> _save() async {
    final url = _complete(_url.text);
    final working = await submitForm(() async {
      // A separate client, so a wrong address never touches the session.
      final probe = ApiClient(store: MemorySessionStore(), baseUrl: url);
      final health = await probe.getMap(ApiPaths.health);
      if (health['status'] != 'ok') {
        throw const ApiException('This address is not an Event Karya server.');
      }
    });
    if (!working || !mounted) return;
    await ref.read(authProvider.notifier).logout();
    await ref.read(prefsProvider).setString(PrefKeys.serverUrl, url);
    ref.read(apiClientProvider).baseUrl = url;
    ref.read(catalogRepositoryProvider).clearCache();
    if (mounted) {
      _url.text = url;
      showToast(context, 'Connected to the server.');
    }
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 28),
    child: Form(
      key: formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Server (test build)', style: context.text.titleMedium),
          const SizedBox(height: 10),
          AppField(
            controller: _url,
            label: 'Backend address',
            hint: 'http://192.168.1.5:8000',
            helper: 'The computer running Django, on the same Wi-Fi.',
            keyboard: TextInputType.url,
            validator: (value) =>
                Uri.tryParse(_complete(value ?? ''))?.host.isEmpty ?? true
                ? 'Enter a server address.'
                : null,
          ),
          BusyButton(
            label: 'Check and use this server',
            outlined: true,
            onPressed: _save,
          ),
        ],
      ),
    ),
  );
}
