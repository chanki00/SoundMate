// app/(tabs)/_layout.js — 아이콘·라벨 크기 살짝 키운 버전
import { Tabs } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { View, Pressable, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function CustomTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isS10 = width < 420;

  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute.key]?.options ?? {};
  const shouldHideTabBar =
    focusedOptions.tabBarStyle &&
    (Array.isArray(focusedOptions.tabBarStyle)
      ? focusedOptions.tabBarStyle.some(style => style?.display === 'none')
      : focusedOptions.tabBarStyle.display === 'none');

  if (shouldHideTabBar) {
    return null;
  }

  const activeColor = '#F77735';
  const inactiveColor = '#BFBFBF';
  const ICON_SIZE = isS10 ? 26 : 28;   // ✅ 기존보다 +4씩 키움
  const LABEL_SIZE = isS10 ? 13 : 14;  // ✅ 기존보다 +2씩 키움

  return (
    <View
      style={{
        backgroundColor: '#fff',
        borderTopWidth: 0.5,
        borderTopColor: '#BFBFBF',
        paddingBottom: (insets.bottom || 0) + 10,
        paddingTop: 6,
        minHeight: isS10 ? 68 : 72,
        flexDirection: 'row',
        alignItems: 'center',
        elevation: 8,
        shadowOpacity: 0.06,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: -2 },
      }}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const tint = focused ? activeColor : inactiveColor;

        const labelText =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title || route.name;

        const icon = options.tabBarIcon
          ? options.tabBarIcon({ focused, color: tint, size: ICON_SIZE })
          : <MaterialCommunityIcons name="dots-horizontal" color={tint} size={ICON_SIZE} />;

        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 6,
            }}
          >
            {/* 모바일: 아이콘만, 데스크톱: 아이콘 + 라벨 */}
            {isS10 ? (
              icon
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {icon}
                <Text
                  style={{
                    marginLeft: 8,           // 아이콘-라벨 간격 조금 더 확보
                    fontSize: LABEL_SIZE,
                    lineHeight: LABEL_SIZE + 3,
                    color: tint,
                    fontWeight: focused ? '600' : '500', // ✅ 강조 효과
                    includeFontPadding: false,
                  }}
                  allowFontScaling={false}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {labelText}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      initialRouteName="home"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#F77735',
        tabBarInactiveTintColor: '#BFBFBF',
      }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: '홈',
          tabBarLabel: 'Home',
          tabBarStyle: { display: 'none' },
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home-outline" color={color} size={size || 28} />
          ),
        }}
      />
      <Tabs.Screen
        name="sting"
        options={{
          title: '찌르기',
          tabBarLabel: 'Sting',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="hand-pointing-right" color={color} size={size || 28} />
          ),
        }}
      />
      <Tabs.Screen
        name="report"
        options={{
          title: '리포트',
          tabBarLabel: 'Report',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-line" color={color} size={size || 28} />
          ),
        }}
      />
      <Tabs.Screen
        name="sound"
        options={{
          title: '내 소리',
          tabBarLabel: 'My Sound',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="chart-timeline-variant"
              color={color}
              size={size || 28}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="notice"
        options={{
          title: '공지',
          tabBarLabel: 'Notice',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="forum-outline" color={color} size={size || 28} />
          ),
        }}
      />
    </Tabs>
  );
}
