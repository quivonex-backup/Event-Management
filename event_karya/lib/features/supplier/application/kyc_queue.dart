import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/exceptions/api_exception.dart';
import '../../../core/network/api_client.dart';
import '../../../core/providers.dart';
import '../../authentication/auth_controller.dart';

typedef KycQueue = ({
  Map<String, UploadFile> waiting,
  bool busy,
  String? error,
});

/// Papers chosen in the application. The backend takes them only after the
/// application itself, so they wait here and are sent right behind it.
final kycQueueProvider = NotifierProvider<KycQueueController, KycQueue>(
  KycQueueController.new,
);

class KycQueueController extends Notifier<KycQueue> {
  @override
  KycQueue build() {
    // Never send one person's papers from another account.
    ref.watch(authProvider.select((auth) => auth.user?.id));
    return (waiting: const {}, busy: false, error: null);
  }

  Future<void> send(Map<String, UploadFile> files) async {
    state = (waiting: files, busy: false, error: null);
    await retry();
  }

  /// Sends what is still waiting. A paper leaves the queue once the server
  /// has it, so trying again never sends one twice.
  Future<void> retry() async {
    if (state.busy || state.waiting.isEmpty) return;
    state = (waiting: state.waiting, busy: true, error: null);
    final repository = ref.read(supplierRepositoryProvider);
    try {
      for (final MapEntry(:key, :value) in state.waiting.entries.toList()) {
        await repository.uploadDocument(key, value);
        state = (
          waiting: {...state.waiting}..remove(key),
          busy: true,
          error: null,
        );
      }
      state = (waiting: const {}, busy: false, error: null);
    } on ApiException catch (error) {
      state = (waiting: state.waiting, busy: false, error: error.message);
    }
    ref.read(topicProvider(Topic.account).notifier).changed();
  }
}
