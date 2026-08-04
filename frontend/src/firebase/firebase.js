import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';

export const firebaseConfig = {
  apiKey: "AIzaSyBI3yYIbUHdrbFhbDu9k9qE5jnB_pIE5K0",
  authDomain: "petty-cash-60a48.firebaseapp.com",
  projectId: "petty-cash-60a48",
  storageBucket: "petty-cash-60a48.firebasestorage.app",
  messagingSenderId: "1038826612253",
  appId: "1:1038826612253:web:00f677565138efa17c48f4",
  measurementId: "G-Q6GQF1RHDJ"
};

export const VAPID_KEY = "BBgkRQctVQsMDL1eQk9Ji0fF3nzHwOAIfaN_y0Rrvkrxg46JH4aMJINY6XCMXctz3vwmSaDmFgN66A0rJLayVUk";

// Initialize Firebase
const app = initializeApp(firebaseConfig);

let messaging = null;

const initMessaging = async () => {
  try {
    const supported = await isSupported();
    if (supported) {
      messaging = getMessaging(app);
    } else {
      console.warn('FCM is not supported in this browser environment.');
    }
  } catch (err) {
    console.error('Error initializing FCM messaging:', err);
  }
};

initMessaging();

// Request notification permission & generate FCM Token
export const requestFcmToken = async () => {
  try {
    const supported = await isSupported();
    if (!supported) return null;

    if (!('Notification' in window)) {
      console.warn('Browser does not support notifications.');
      return null;
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('Notification permission not granted by user.');
      return null;
    }

    if (!messaging) {
      messaging = getMessaging(app);
    }

    // Register service worker if available
    let serviceWorkerRegistration = undefined;
    if ('serviceWorker' in navigator) {
      try {
        serviceWorkerRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      } catch (swErr) {
        console.warn('Failed to register service worker for FCM:', swErr);
      }
    }

    const currentToken = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration,
    });

    if (currentToken) {
      return currentToken;
    } else {
      console.warn('No registration token available. Request permission to generate one.');
      return null;
    }
  } catch (err) {
    console.error('Error requesting FCM token:', err);
    return null;
  }
};

// Handle Foreground Notifications
export const onForegroundMessage = (callback) => {
  if (!messaging) return () => {};
  return onMessage(messaging, (payload) => {
    console.log('Foreground FCM notification received:', payload);
    if (callback) callback(payload);
  });
};

export default app;
