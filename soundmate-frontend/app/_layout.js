// app/_layout.js (수정본)
import * as Font from 'expo-font';
import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useState } from 'react';
import { Platform, SafeAreaView, View } from 'react-native';
import { MD3LightTheme, Provider as PaperProvider, configureFonts } from 'react-native-paper';

// ✅ 웹 FCM 토큰 발급/리스너 + 서버 등록 API 임포트
//    (경로 별칭 @ 가 없다면 실제 상대경로로 바꿔주세요)
import { getFcmTokenForWeb, listenForegroundMessages } from '../src/lib/firebaseWebPush.js';
import useUnitStore from '../src/store/unitStore';
import { syncFcmToken } from '../src/api/fcmTokens';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const unitInfo = useUnitStore(state => state.unitInfo);
  const roomId = unitInfo?.roomId ?? null;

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
          // 여기서 토스트/배지 갱신 등 UI 처리 가능
        });
      } catch (e) {
        console.warn('웹 FCM 초기화 실패:', e);
      }
    })();

    return () => unsub();
  }, [ready, roomId]);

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
    </PaperProvider>
  );
}
