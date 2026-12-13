import { registerNotificationDevice, unregisterNotificationDevice } from "../api/platform";

type Scope = "customer" | "supplier";

const SDK = "https://www.gstatic.com/firebasejs/12.7.0";
const DEVICE_KEY = "event-karya.web-notification-device";
const APP_NAME = "event-karya-notifications";
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

export function supportsWebNotifications() {
  return Object.values(config).every(Boolean) && Boolean(vapidKey) &&
    window.isSecureContext && "Notification" in window && "serviceWorker" in navigator;
}

function readDevice(): { userId: number; token: string } | null {
  try {
    return JSON.parse(localStorage.getItem(DEVICE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function webNotificationsEnabled(userId: number) {
  return readDevice()?.userId === userId && window.Notification?.permission === "granted";
}

async function firebaseMessaging() {
  const appUrl = `${SDK}/firebase-app.js`;
  const messagingUrl = `${SDK}/firebase-messaging.js`;
  const [appSdk, messagingSdk] = await Promise.all([
    import(/* @vite-ignore */ appUrl),
    import(/* @vite-ignore */ messagingUrl),
  ]);
  if (!await messagingSdk.isSupported()) throw new Error("Browser notifications are unavailable on this device.");
  const app = appSdk.getApps().some((item: { name: string }) => item.name === APP_NAME)
    ? appSdk.getApp(APP_NAME)
    : appSdk.initializeApp(config, APP_NAME);
  return { sdk: messagingSdk, instance: messagingSdk.getMessaging(app) };
}

export async function enableWebNotifications(scope: Scope, userId: number) {
  if (!supportsWebNotifications()) throw new Error("Browser notifications are unavailable.");
  if (await Notification.requestPermission() !== "granted") {
    throw new Error("Enable site notifications in your browser settings to continue.");
  }
  const { sdk, instance } = await firebaseMessaging();
  const script = new URL(`${import.meta.env.BASE_URL}firebase-messaging-sw.js`, window.location.origin);
  script.searchParams.set("config", JSON.stringify(config));

  const worker = await navigator.serviceWorker.register(script, {
    scope: new URL("event-karya-push/", script).pathname,
  });
  if (!worker.active) {
    const activating = worker.installing ?? worker.waiting;
    if (activating) await new Promise<void>((resolve, reject) => {
      function check() {
        if (activating?.state === "activated") {
          activating.removeEventListener("statechange", check);
          resolve();
        } else if (activating?.state === "redundant") {
          activating.removeEventListener("statechange", check);
          reject(new Error("Browser notification setup could not be completed."));
        }
      }
      activating.addEventListener("statechange", check);
      check();
    });
  }
  const token: string = await sdk.getToken(instance, { vapidKey, serviceWorkerRegistration: worker });
  await registerNotificationDevice(scope, token);
  localStorage.setItem(DEVICE_KEY, JSON.stringify({ userId, token }));
}

export async function disableWebNotifications(scope: Scope, userId: number) {
  const device = readDevice();
  if (!device || device.userId !== userId) return;
  await unregisterNotificationDevice(scope, device.token);
  localStorage.removeItem(DEVICE_KEY);
}
