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

// 백그라운드 메시지 핸들링(선택)
const messaging = firebase.messaging();
messaging.onBackgroundMessage(payload => {
  // 필요 시 간단한 보여주기
  self.registration.showNotification(payload.notification?.title || '알림', {
    body: payload.notification?.body || '',
    icon: '/icon.png',
  });
});
