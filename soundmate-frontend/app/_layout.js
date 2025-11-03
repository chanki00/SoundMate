import * as Font from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { SafeAreaView, View, Text as RNText, Platform } from 'react-native';
import {
  Provider as PaperProvider,
  MD3LightTheme,
  configureFonts,
} from 'react-native-paper';
import NavBar from '../components/NavBar'; // 폴더명 맞게 수정해줘!

export default function RootLayout() {
  const pathname = usePathname();
  const hideNavOnModal = pathname?.startsWith('/modal');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      await Font.loadAsync({
        Pretendard: require('../assets/fonts/PretendardVariable.ttf'),
        'IBM Plex Sans': require('../assets/fonts/IBMPlexSans-Regular.ttf'),
      });

      console.log('✅ Pretendard & IBM Plex Sans loaded');

      // RN Text 기본 전역 폰트 설정
      if (!RNText.defaultProps) RNText.defaultProps = {};
      RNText.defaultProps.style = [
        RNText.defaultProps.style,
        {
          fontFamily: 'Pretendard',
          color: '#242424',
        },
      ];

      setReady(true);
    })();
  }, []);

  // Paper 폰트 설정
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
              --text-color: #242424;
            }

            html, body, #root {
              font-family: var(--font-kr);
              color: var(--text-color);
            }

            /* 영어(라틴문자)만 IBM Plex Sans */
            [role="text"], * {
              color: var(--text-color);
              font-family: var(--font-kr);
            }

            /* 영어 영역만 감지해서 별도 폰트로 덮기 */
            /* 오탐 방지: 영어 단어로만 구성된 경우만 IBM Plex Sans 적용 */
            [lang="en"] {
              font-family: var(--font-en) !important;
            }

            /* Pretendard 기본값 유지 */
            html, body, #root, [role="text"] {
              font-family: var(--font-kr) !important;
              color: var(--text-color);
            }

            }
          `}</style>
        )}

        {!hideNavOnModal && <NavBar title="101호" showBottomBorder />}
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false }}>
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
