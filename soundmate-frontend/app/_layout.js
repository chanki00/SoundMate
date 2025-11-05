// app/_layout.js (최종본)
import * as Font from 'expo-font';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { SafeAreaView, View, Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import {
  Provider as PaperProvider,
  MD3LightTheme,
  configureFonts,
} from 'react-native-paper';

export default function RootLayout() {
  const [ready, setReady] = useState(false);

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
            <Stack.Screen
              name="modal"
              options={{ presentation: 'modal', title: '알림' }}
            />
          </Stack>
        </View>
      </SafeAreaView>
    </PaperProvider>
  );
}
