// src/lib/firebaseWebPush.js
import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY;

let messaging;

/** 웹에서 FCM 토큰 발급 */
export async function getFcmTokenForWeb() {
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;

  const app = initializeApp(firebaseConfig);
  messaging = getMessaging(app);

  // 서비스워커 등록 (public/firebase-messaging-sw.js → /firebase-messaging-sw.js 로 서빙됨)
  const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');

  // 알림 권한
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  // FCM 토큰 발급
  const token = await getToken(messaging, {
    vapidKey: VAPID_PUBLIC_KEY,
    serviceWorkerRegistration: swReg,
  });

  return token;
}

/** 웹 포그라운드 메시지 수신 */
export function listenForegroundMessages(cb) {
  if (!messaging) return () => {};
  return onMessage(messaging, payload => cb?.(payload));
}
