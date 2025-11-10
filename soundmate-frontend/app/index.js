// app/index.js
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { getItem } from '../src/utils/storage';
import Home from './(tabs)/home';
import HouseholdRegisterScreen from './household-register';

/**
 * 웹(Firebase Web SDK)에서만 FCM 초기화/토큰 발급을 수행합니다.
 * 네이티브(iOS/Android)에선 실행되지 않습니다.
 * - firebase-messaging-sw.js 는 반드시 도메인 루트에서 200으로 서빙되어야 합니다.
 * - VAPID 공개키는 Firebase 콘솔 > Cloud Messaging > Web Push 인증서의 공개키로 교체하세요.
 */
async function setupWebFcm({ resetTokenOnce = false } = {}) {
  if (Platform.OS !== 'web') return; // RN 네이티브 환경 차단

  // 동적 import (웹 번들에만 포함)
  const { initializeApp } = await import('firebase/app');
  const { getMessaging, getToken, deleteToken, isSupported } = await import('firebase/messaging');

  // ✅ 앱/서비스워커와 "완전히 동일"한 설정 사용 (특히 messagingSenderId)
  const firebaseConfig = {
    apiKey: 'AIzaSyBZzzMmS-7b5wxecU2WG2eWVdXj0hkkO68',
    authDomain: 'soundmate-e3fb4.firebaseapp.com',
    projectId: 'soundmate-e3fb4',
    storageBucket: 'soundmate-e3fb4.firebasestorage.app',
    messagingSenderId: '893605826795',
    appId: '1:893605826795:web:8fcdfa3b4fa354cff0aeae',
  };

  // 🔑 반드시 실제 VAPID 공개키로 교체
  const VAPID_PUBLIC_KEY = 'YOUR_WEB_PUSH_PUBLIC_KEY';

  // 브라우저 지원 여부
  const supported = await isSupported().catch(() => false);
  if (!supported) {
    console.warn('This browser does not fully support Web Push/Service Worker.');
    return;
  }

  // 알림 권한
  if (Notification.permission !== 'granted') {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      console.warn('Push notification permission not granted by user.');
      return;
    }
  }

  // 서비스워커 등록 (루트 스코프 필수)
  const swReg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });

  // 앱/메시징 초기화
  const app = initializeApp(firebaseConfig);
  const messaging = getMessaging(app);

  // (선택) 개발 중 기존 토큰 1회 삭제 후 재발급하고 싶을 때 true로
  if (resetTokenOnce) {
    try {
      const ok = await deleteToken(messaging, {
        vapidKey: VAPID_PUBLIC_KEY,
        serviceWorkerRegistration: swReg,
      });
      console.log('🔄 Deleted old web FCM token:', ok);
    } catch (e) {
      console.warn('Delete token failed (ignored):', e);
    }
  }

  // 새 토큰 발급
  const token = await getToken(messaging, {
    vapidKey: VAPID_PUBLIC_KEY,
    serviceWorkerRegistration: swReg,
  });

  if (!token) {
    throw new Error('No registration token returned from FCM.');
  }

  console.log('🌐 Web FCM token:', token);
  // TODO: 필요 시 여기서 서버로 토큰 전송/저장 로직 호출
}

export default function Index() {
  const [isRegistered, setIsRegistered] = useState(null); // null = 로딩 중
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 1) 웹에서만 FCM 준비
    //    resetTokenOnce: 개발 중 1회 토큰 리셋 원하면 true로 바꿨다가 다시 false로
    setupWebFcm({ resetTokenOnce: false }).catch(err => {
      console.error('웹 FCM 초기화 실패:', err);
    });

    // 2) 기존 등록 상태 체크 (당신 로직 유지)
    checkRegistrationStatus();
  }, []);

  const checkRegistrationStatus = async () => {
    try {
      const unitInfoString = await getItem('unitInfo');
      if (unitInfoString) {
        const unitInfo = JSON.parse(unitInfoString);
        // building, unit, code가 모두 있어야 등록 완료로 간주
        if (unitInfo.building && unitInfo.unit && unitInfo.code) {
          setIsRegistered(true);
        } else {
          setIsRegistered(false);
        }
      } else {
        setIsRegistered(false);
      }
    } catch (error) {
      console.error('등록 상태 확인 실패:', error);
      setIsRegistered(false);
    } finally {
      setIsLoading(false);
    }
  };

  // 로딩 중
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F77735" />
      </View>
    );
  }

  // 등록되지 않았으면 등록 화면, 등록되었으면 홈 화면
  return isRegistered ? <Home /> : <HouseholdRegisterScreen />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
