# Event Karya mobile app

Flutter app for customers, suppliers and admins of Event Karya. It uses the
existing Django backend (`/api/v1`) with no change to it. The React website and
the Expo project were only read as reference.

- [What is done and what is pending](docs/MODULES.md)
- [Testing report](docs/TESTING.md)

## You need

- Flutter 3.47 or newer (`flutter --version`; update with `flutter upgrade`).
  `flutter doctor` must be green for Android
- Android SDK 36 and JDK 17 or newer
- The Django backend running

## Run it

1. Start the backend so that a phone can reach it:

   ```sh
   python manage.py runserver 0.0.0.0:8000
   ```

   Add your computer's address to `DJANGO_ALLOWED_HOSTS` in the backend `.env`.

2. Start the app:

   ```sh
   flutter pub get
   # Android emulator (10.0.2.2 is your computer)
   flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000/api/v1
   # Real phone on the same Wi-Fi
   flutter run --dart-define=API_BASE_URL=http://192.168.1.10:8000/api/v1
   ```

   For a quick look in Chrome:

   ```sh
   flutter run -d chrome   # uses http://localhost:8000/api/v1
   ```

   Chrome is only for a preview. Supplier plans and the ₹100 order fee can be
   paid in the phone app only, and push notifications are off there.

The backend must be the latest version, with its migrations applied
(`python manage.py migrate`). The packages, the order fee, the KYC fields and
closing an account need it.

If `flutter pub get` says your SDK version is too old, update Flutter. Do not
lower the `sdk:` line in `pubspec.yaml`: it also switches off Dart features the
code uses, and hundreds of errors follow.

One login screen serves everybody. The backend decides the role, and the app
opens the customer, supplier or admin side.

## Settings

Give them with `--dart-define=NAME=value`, or copy `config/example.json` to
`config/production.json` and use `--dart-define-from-file=config/production.json`.
Only the example file is committed.

| Name | Meaning |
|---|---|
| `API_BASE_URL` | Backend address, ending in `/api/v1` |
| `SERVER_SETTINGS` | `true` shows the server address in Settings, for test builds. Leave it out for the store |
| `FIREBASE_*` | Push notifications. Without them push is off and the in-app list still works |

Never put server secrets here. The Razorpay key id comes from the backend with
each order, and the Razorpay secret stays on the server.

## Build the Android APK

Test build, where the server address can be typed in the app:

```sh
flutter build apk --release --dart-define=SERVER_SETTINGS=true
```

Live build:

```sh
flutter build apk --release --dart-define-from-file=config/production.json
flutter build appbundle --release --dart-define-from-file=config/production.json   # Play Store
```

The files are `build/app/outputs/flutter-apk/app-release.apk` and
`build/app/outputs/bundle/release/app-release.aab`. Plain `http://` addresses
work only in debug builds, in builds with `SERVER_SETTINGS=true`, or when
`API_BASE_URL` itself starts with `http://`.

### Signing key

Without a key of your own the APK is signed with the debug key. That is fine for
testing, but the Play Store refuses it.

```sh
keytool -genkey -v -keystore ~/event-karya.jks -keyalg RSA -keysize 2048 -validity 10000 -alias event-karya
```

Then create `android/key.properties` (ignored by git). Keep the key and its
passwords safe: updates must be signed with the same key.

```properties
storeFile=/home/you/event-karya.jks
storePassword=...
keyAlias=event-karya
keyPassword=...
```

## Architecture

```
lib/
  core/       API paths, client with token refresh, errors, secure storage, routes, themes
  data/       models (responses), requests (bodies), repositories (one per area)
  shared/     widgets and components used by all three sides
  features/   authentication, account, customer, supplier, admin, payments,
              subscriptions, notifications, support, legal
```

- State: Riverpod. A change such as "listing saved" reloads the screens that show it.
- Tokens are in the Android Keystore or iOS Keychain. An expired access token is
  renewed once, even if several calls fail together. A refused renewal signs out.
- `core/routes/app_router.dart` keeps each role on its own side. The backend
  checks the role again on every call.

## Tests

```sh
flutter test test/unit test/widget
# Against a TEST backend with the demo data. It creates records.
flutter test test/live --dart-define=LIVE_API=http://localhost:8000/api/v1
```
