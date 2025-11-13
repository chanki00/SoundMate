/* Firebase v9 compat in SW */
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

// 👉 당신의 firebaseConfig 그대로 붙여넣기
firebase.initializeApp({
  apiKey: 'AIzaSyBZzzMmS-7b5wxecU2WG2eWVdXj0hkkO68',
  authDomain: 'soundmate-e3fb4.firebaseapp.com',
  projectId: 'soundmate-e3fb4',
  storageBucket: 'soundmate-e3fb4.firebasestorage.app',
  messagingSenderId: '893605826795',
  appId: '1:893605826795:web:8fcdfa3b4fa354cff0aeae',
});

const messaging = firebase.messaging();

function showNotificationFromPayload(payload) {
  const title = payload.notification?.title || '알림';
  const options = {
    body: payload.notification?.body || '',
    icon: '/icon.png',
    data: {
      link: payload.fcmOptions?.link || payload.data?.link || '/',
      ...payload.data,
    },
  };

  return self.registration.showNotification(title, options);
}

self.showNotificationFromPayload = showNotificationFromPayload;

messaging.onBackgroundMessage(payload => {
  // 디버그 로그
  console.log('[SW] onBackgroundMessage', payload);

  showNotificationFromPayload(payload);
});

// 알림 클릭 시 탭 열기/포커스
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.link || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(wins => {
      const win = wins.find(w => w.url.includes(url));
      if (win) return win.focus();
      return clients.openWindow(url);
    }),
  );
});

self.addEventListener('message', event => {
  const payload = event.data?.payload;
  if (event.data?.type === 'SHOW_NOTIFICATION' && payload) {
    showNotificationFromPayload(payload);
  }
});
