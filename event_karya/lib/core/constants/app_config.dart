/// Build-time settings. Pass them with `--dart-define` (see README.md).
/// Nothing in this file may hold a secret: the values end up in the app.
abstract final class AppConfig {
  static const appName = 'Event Karya';

  /// Backend base, including `/api/v1`.
  static const defaultApiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://192.168.31.91:8000/api/v1',
  );

  /// Lets a tester change the server address inside the app. Keep it off in
  /// store builds.
  static const allowServerChange = bool.fromEnvironment('SERVER_SETTINGS');

  /// Firebase client values. Push stays off until all four are given.
  static const firebaseApiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const firebaseAppId = String.fromEnvironment('FIREBASE_APP_ID');
  static const firebaseSenderId = String.fromEnvironment('FIREBASE_SENDER_ID');
  static const firebaseProjectId = String.fromEnvironment(
    'FIREBASE_PROJECT_ID',
  );

  static const pushConfigured =
      firebaseApiKey != '' &&
      firebaseAppId != '' &&
      firebaseSenderId != '' &&
      firebaseProjectId != '';

  static const supportEmail = 'support@eventkarya.in';
  static const supportPhone = '+91 20 4850 9900';
}

/// Limits enforced by the backend, checked in the app before uploading.
abstract final class Limits {
  static const mb = 1024 * 1024;
  static const photoBytes = 2 * mb;
  static const documentBytes = 5 * mb;
  static const listingImageBytes = 5 * mb;
  static const listingVideoBytes = 50 * mb;
  static const listingImages = 10;
  static const listingVideos = 2;
  static const kycDocuments = 10;
  static const itemsPerRequest = 30;
  static const maxQuantity = 1000;
  static const maxGuests = 100000;
  static const maxBudget = 9999999999.0;

  /// Listing, package and plan prices.
  static const maxPrice = 99999999.99;
  static const listingText = 5000;
  static const citiesPerListing = 100;
  static const suppliersPerService = 20;
}
