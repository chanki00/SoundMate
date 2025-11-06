// app/(tabs)/_layout.js
import { Tabs } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useWindowDimensions } from 'react-native';

export default function TabLayout() {
  const { width } = useWindowDimensions();
  const isS10 = width < 420; // 갤럭시 S10 (모바일) - 420px 미만

  return (
    <Tabs
      initialRouteName="home"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#F77735',
        tabBarInactiveTintColor: '#BFBFBF',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 0.5,
          borderTopColor: '#BFBFBF',
          height: isS10 ? 58 : 65,
          // 갤럭시 S10: 하단 마진 88px, 갤럭시 탭: 하단 마진 80px
          paddingBottom: isS10 ? 88 : 80,
          paddingTop: 12,
          justifyContent: 'center',
          alignItems: 'center',
        },
        tabBarLabelStyle: {
          fontSize: isS10 ? 10 : 12,
          marginTop: 6,
        },
        tabBarIconStyle: {
          alignSelf: 'center',
        },
      }}
    >
      {/* 🏠 홈 */}
      <Tabs.Screen
        name="home"
        options={{
          title: '홈',
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home-outline" color={color} size={size + 2} />
          ),
          // 갤럭시 S10일 때 하단 탭바 숨기기
          tabBarStyle: isS10
            ? {
                height: 0,
                paddingBottom: 0,
                paddingTop: 0,
                borderTopWidth: 0,
                elevation: 0,
                shadowOpacity: 0,
              }
            : undefined,
        }}
      />

      {/* 📊 리포트 */}
      <Tabs.Screen
        name="report"
        options={{
          title: '리포트',
          tabBarLabel: 'Report',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-line" color={color} size={size + 2} />
          ),
        }}
      />

      {/* 🔊 내 소리 이벤트 */}
      <Tabs.Screen
        name="sound"
        options={{
          title: '내 소리',
          tabBarLabel: 'My Sound',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-timeline-variant" color={color} size={size + 2} />
          ),
        }}
      />

      {/* ✋ 찌르기 */}
      <Tabs.Screen
        name="sting"
        options={{
          title: '찌르기',
          tabBarLabel: 'Sting',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="hand-pointing-right" color={color} size={size + 2} />
          ),
        }}
      />

      {/* 📢 이벤트 공지 */}
      <Tabs.Screen
        name="notice"
        options={{
          title: '공지',
          tabBarLabel: 'Notice',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="forum-outline" color={color} size={size + 2} />
          ),
        }}
      />

      {/* 등록 화면 - 하단 탭 숨김 */}
      <Tabs.Screen
        name="register"
        options={{
          href: null, // 탭에서 숨김
        }}
      />
    </Tabs>
  );
}
