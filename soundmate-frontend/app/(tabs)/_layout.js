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
          // 갤럭시 S10: 홈 버튼에 가려지지 않도록 하단 여백 설정
          // 탭일 때는 하단 마진 80px
          height: isS10 ? 58 : 65,
          paddingBottom: isS10 ? 88 : 80, // S10: 하단 마진 88px, 탭: 하단 마진 80px
          paddingTop: isS10 ? 12 : 12, // 상단 패딩 증가로 아이콘과 라벨 중앙 정렬
          justifyContent: 'center', // 수직 중앙 정렬
          alignItems: 'center', // 수평 중앙 정렬
        },
        tabBarLabelStyle: {
          fontSize: isS10 ? 10 : 12,
          marginTop: 6, // 아이콘과 라벨 간 간격
        },
        tabBarIconStyle: {
          alignSelf: 'center', // 아이콘 중앙 정렬
        },
      }}
    >
      {/* �� 홈 */}
      <Tabs.Screen
        name="home"
        options={{
          title: '홈',
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home-outline" color={color} size={size + 2} />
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
