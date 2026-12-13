/* Firebase displays backend notification messages using this service worker. */
importScripts("https://www.gstatic.com/firebasejs/12.7.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.7.0/firebase-messaging-compat.js");

const config = new URL(self.location.href).searchParams.get("config");
if (config) {
  firebase.initializeApp(JSON.parse(config));
  firebase.messaging();
}
