// app/_layout.js (수정본)
import * as Font from 'expo-font';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useCallback, useEffect, useState } from 'react';
import { Platform, SafeAreaView, View } from 'react-native';
import { MD3LightTheme, Provider as PaperProvider, configureFonts } from 'react-native-paper';

// ✅ 웹 FCM 토큰 발급/리스너 + 서버 등록 API 임포트
//    (경로 별칭 @ 가 없다면 실제 상대경로로 바꿔주세요)
import PopUp from '../components/PopUp';
import { syncFcmToken } from '../src/api/fcmTokens';
import { getFcmTokenForWeb, listenForegroundMessages } from '../src/lib/firebaseWebPush.js';
import useNotificationQueueStore from '../src/store/notificationQueue';
import useUnitStore from '../src/store/unitStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

export default function RootLayout() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const unitInfo = useUnitStore(state => state.unitInfo);
  const hydrated = useUnitStore(state => state.hydrated);
  const loadUnitInfo = useUnitStore(state => state.loadUnitInfo);
  const roomId = unitInfo?.roomId ?? null;
  const segments = useSegments();
  const enqueueNotification = useNotificationQueueStore(state => state.enqueue);
  const shiftNotification = useNotificationQueueStore(state => state.shift);
  const notificationQueue = useNotificationQueueStore(state => state.queue);
  const currentNotification = useNotificationQueueStore(state =>
    state.queue.length ? state.queue[0] : null,
  );

  // 디버깅: 알림 큐 상태 추적
  useEffect(() => {
    if (notificationQueue.length > 0) {
      console.log('[PopUp Debug] Notification queue updated:', {
        queueLength: notificationQueue.length,
        currentNotification,
        visible: !!currentNotification,
        queue: notificationQueue,
      });
    }
  }, [notificationQueue, currentNotification]);

  const formatTimeLabel = useCallback(timestamp => {
    if (!timestamp) {
      return new Date().toLocaleString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) {
      return '방금 전';
    }
    return date.toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, []);

  const ensureObject = useCallback(value => {
    if (!value) return {};
    if (typeof value === 'object') return value;
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return {};
      }
    }
    return {};
  }, []);

  const normalizeNotificationPayload = useCallback(
    raw => {
      if (!raw) return null;
      
      // 🔍 디버깅: raw payload 전체 구조 확인
      console.log('[normalizeNotificationPayload] Raw payload structure:', {
        hasRequest: !!raw?.request,
        hasNotification: !!raw?.notification,
        hasContent: !!raw?.content,
        hasData: !!raw?.data,
        rawKeys: raw ? Object.keys(raw) : [],
      });

      const content = raw?.request?.content ?? raw?.notification ?? raw?.content ?? {};
      
      // Firebase 포그라운드 메시지의 경우 raw.data에 직접 접근
      const mergedData =
        raw?.data ??
        content?.data ??
        (raw?.request?.content ? raw?.request?.content?.data : undefined) ??
        {};
      const data = ensureObject(mergedData);

      // 🔍 디버깅: data 객체 확인
      console.log('[normalizeNotificationPayload] Extracted data:', {
        dataKeys: Object.keys(data),
        data,
      });

      // 타입 찾기: 더 많은 경로 확인
      const typeCandidate =
        data?.alarmType ??
        data?.type ??
        data?.category ??
        data?.alarm_type ??
        content?.data?.alarmType ??
        content?.data?.type ??
        content?.data?.category ??
        raw?.alarmType ??
        raw?.type;

      console.log('[normalizeNotificationPayload] Type candidate:', typeCandidate);

      const type = typeof typeCandidate === 'string' ? typeCandidate.trim().toUpperCase() : null;

      const fallbackTitle =
        type === 'SELF_WARNING' ? '내 소리 알림' : type === 'STING' ? '찌르기 알림' : '알림';
      const title = data?.title ?? content?.title ?? fallbackTitle;

      const fallbackMessage =
        type === 'SELF_WARNING'
          ? '내 소음 경고가 감지되었습니다.'
          : type === 'STING'
            ? '이웃이 조용히 해달라고 요청했어요.'
            : '';
      const message = data?.body ?? data?.message ?? content?.body ?? fallbackMessage;

      const timestamp =
        data?.sentAt ??
        data?.createdAt ??
        data?.timestamp ??
        content?.data?.sentAt ??
        content?.data?.createdAt ??
        raw?.sentAt ??
        raw?.createdAt ??
        Date.now();

      return {
        type,
        title,
        message,
        timestamp,
      };
    },
    [ensureObject],
  );

  const navigateByAlarmType = useCallback(
    type => {
      if (!type) return;
      const upper = type.toUpperCase();
      if (upper === 'SELF_WARNING') {
        router.push('/(tabs)/sound');
      } else if (upper === 'STING') {
        router.push('/(tabs)/sound');
      }
    },
    [router],
  );

  const handleAlarmPayload = useCallback(
    raw => {
      console.log('[handleAlarmPayload] raw payload:', raw);
      const normalized = normalizeNotificationPayload(raw);
      console.log('[handleAlarmPayload] normalized payload:', normalized);
      if (!normalized) {
        console.log('[handleAlarmPayload] normalized payload is empty, skip popup.');
        return;
      }
      if (!normalized.type) {
        console.log('[handleAlarmPayload] notification type missing, skip popup.');
        return;
      }
      const importantTypes = ['SELF_WARNING', 'STING'];
      if (!importantTypes.includes(normalized.type)) {
        console.log(
          `[handleAlarmPayload] notification type ${normalized.type} not handled, skip popup.`,
        );
        return;
      }

      console.log('[handleAlarmPayload] ✅ Enqueueing notification:', {
        type: normalized.type,
        title: normalized.title,
        message: normalized.message,
      });

      enqueueNotification({
        type: normalized.type,
        title: normalized.title,
        message: normalized.message,
        timeLabel: formatTimeLabel(normalized.timestamp),
      });

      console.log('[handleAlarmPayload] ✅ Notification enqueued successfully');
    },
    [enqueueNotification, formatTimeLabel, normalizeNotificationPayload],
  );

  const closePopup = useCallback(() => {
    shiftNotification();
  }, [shiftNotification]);

  const handleConfirm = useCallback(() => {
    if (!currentNotification?.type) {
      shiftNotification();
      return;
    }
    const type = currentNotification.type;
    shiftNotification();
    navigateByAlarmType(type);
  }, [currentNotification, navigateByAlarmType, shiftNotification]);

  useEffect(() => {
    (async () => {
      await Font.loadAsync({
        Pretendard: require('../assets/fonts/PretendardVariable.ttf'),
        'IBM Plex Sans': require('../assets/fonts/IBMPlexSans-Regular.ttf'),
      });
      setReady(true);
      try {
        await ScreenOrientation.unlockAsync(); // 시스템/manifest 기본 동작 따름 (orientation=default)
      } catch (e) {
        console.warn('unlockAsync failed', e);
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) {
      loadUnitInfo().catch(error => {
        console.warn('세대 정보 로드 실패:', error);
      });
    }
  }, [hydrated, loadUnitInfo]);

  const hasUnitInfo = Boolean(unitInfo?.building && unitInfo?.unit && unitInfo?.code);
  const isInRegisterFlow =
    segments[0] === 'household-register' ||
    (segments[0] === 'onboarding' && segments[1] === 'register-household');

  useEffect(() => {
    if (!ready) return;
    if (!hydrated) return;

    if (!hasUnitInfo && !isInRegisterFlow) {
      router.replace('/household-register');
      return;
    }

    if (hasUnitInfo && isInRegisterFlow) {
      router.replace('/(tabs)/home');
    }
  }, [ready, hydrated, hasUnitInfo, isInRegisterFlow, router]);

  // ✅ 앱 시작 시(웹일 때만) FCM 토큰 발급 & 서버 등록
  useEffect(() => {
    if (!ready) return;
    if (Platform.OS !== 'web') return;
    if (!roomId) {
      console.log('웹 FCM: roomId가 없어 토큰 등록을 건너뜁니다.');
      return;
    }

    let unsub = () => {};
    (async () => {
      try {
        const token = await getFcmTokenForWeb();
        if (token) {
          console.log('✅ Web FCM Token:', token);
          await syncFcmToken(roomId, token);
        } else {
          console.log('⚠️ 알림 권한 거부 or 미지원 브라우저');
        }

        // (선택) 웹 포그라운드 메시지 로그
        unsub = listenForegroundMessages(payload => {
          console.log('🔔 웹 포그라운드 메시지:', payload);
          handleAlarmPayload(payload);
        });
      } catch (e) {
        console.warn('웹 FCM 초기화 실패:', e);
      }
    })();

    return () => unsub();
  }, [handleAlarmPayload, ready, roomId]);

  // 네이티브 앱에서 포그라운드 알림 수신 핸들러
  useEffect(() => {
    if (!ready) return;
    if (Platform.OS === 'web') return;

    const receivedSub = Notifications.addNotificationReceivedListener(notification => {
      handleAlarmPayload(notification);
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener(response => {
      const normalized = normalizeNotificationPayload(response?.notification);
      if (normalized?.type) {
        navigateByAlarmType(normalized.type);
      }
    });

    return () => {
      receivedSub?.remove();
      responseSub?.remove();
    };
  }, [handleAlarmPayload, navigateByAlarmType, normalizeNotificationPayload, ready]);

  // react-native-paper 폰트 테마만 Pretendard로 설정
  const fontConfig = {
    web: {
      regular: { fontFamily: 'Pretendard', fontWeight: '400' },
      medium: { fontFamily: 'Pretendard', fontWeight: '500' },
      light: { fontFamily: 'Pretendard', fontWeight: '300' },
      thin: { fontFamily: 'Pretendard', fontWeight: '200' },
    },
    ios: {
      regular: { fontFamily: 'Pretendard', fontWeight: '400' },
      medium: { fontFamily: 'Pretendard', fontWeight: '500' },
      light: { fontFamily: 'Pretendard', fontWeight: '300' },
      thin: { fontFamily: 'Pretendard', fontWeight: '200' },
    },
    android: {
      regular: { fontFamily: 'Pretendard', fontWeight: '400' },
      medium: { fontFamily: 'Pretendard', fontWeight: '500' },
      light: { fontFamily: 'Pretendard', fontWeight: '300' },
      thin: { fontFamily: 'Pretendard', fontWeight: '200' },
    },
    default: {
      regular: { fontFamily: 'Pretendard', fontWeight: '400' },
      medium: { fontFamily: 'Pretendard', fontWeight: '500' },
      light: { fontFamily: 'Pretendard', fontWeight: '300' },
      thin: { fontFamily: 'Pretendard', fontWeight: '200' },
    },
  };

  const theme = {
    ...MD3LightTheme,
    fonts: configureFonts({ config: fontConfig }),
  };

  if (!ready) return null;

  return (
    <PaperProvider theme={theme}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
        {Platform.OS === 'web' && (
          <style>{`
            :root {
              --font-kr: Pretendard, -apple-system, BlinkMacSystemFont,
                'Segoe UI', Roboto, 'Helvetica Neue', Arial,
                'Apple SD Gothic Neo','Noto Sans KR', sans-serif;
              --font-en: 'IBM Plex Sans', sans-serif;
            }
            html, body, #root { font-family: var(--font-kr); }
            [lang="en"] { font-family: var(--font-en) !important; }
          `}</style>
        )}

        {/* ✅ 전역 NavBar 제거: 각 화면에서 필요 시 직접 렌더 */}
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false }}>
            {/* / → 메인(탭/헤더 없음, MainPage가 자체 NavBar 사용) */}
            <Stack.Screen name="index" options={{ headerShown: false }} />
            {/* /(tabs) → 탭 그룹(하단 탭 표시) */}
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: '알림' }} />
          </Stack>
        </View>
      </SafeAreaView>
      <PopUp
        visible={!!currentNotification}
        onClose={closePopup}
        onConfirm={handleConfirm}
        timeLabel={currentNotification?.timeLabel ?? ''}
        title={currentNotification?.title ?? '알림'}
        message={currentNotification?.message ?? ''}
        confirmText={currentNotification?.type === 'SELF_WARNING' ? '내 소리 확인' : '알림 확인'}
        cancelText="닫기"
      />
    </PaperProvider>
  );
}
