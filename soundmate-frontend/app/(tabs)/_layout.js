// app/(tabs)/_layout.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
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
          // 갤럭시 S10: 홈 버튼에 가려지지 않도록 하단 여백 두 배로 증가
          // 탭일 때는 원래 높이 유지 (58px)
          height: isS10 ? 58 : 58,
          paddingBottom: isS10 ? 90 : 6, // S10: 홈 버튼 위로 올리기 위해 44px (22px의 두 배)
          paddingTop: isS10 ? 4 : 4,
        },
        tabBarLabelStyle: {
          fontSize: isS10 ? 10 : 11,
          marginTop: isS10 ? -1 : -2,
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
            <MaterialCommunityIcons name="home-outline" color={color} size={24} />
          ),
        }}
      />

      {/* 📊 리포트 */}
      <Tabs.Screen
        name="report"
        options={{
          title: '리포트',
          tabBarLabel: 'Report',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-line" color={color} size={24} />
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
            <MaterialCommunityIcons name="chart-timeline-variant" color={color} size={24} />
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
            <MaterialCommunityIcons name="hand-pointing-right" color={color} size={24} />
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
            <MaterialCommunityIcons name="forum-outline" color={color} size={24} />
          ),
        }}
      />
    </Tabs>
  );
}
