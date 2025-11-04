// components/NavBar.js
import React from 'react';
import { StyleSheet, View, Image, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Badge, IconButton } from 'react-native-paper';
import { Text } from './Themed';

const COLORS = {
  text: '#242424',
  icon: '#242424',
  border: '#BFBFBF',
  bg: '#FFFFFF',
  primary: '#F77735',
};

export default function NavBar({
  title = '101호',
  onPressBell,
  onPressReport,
  bellCount = 0,
  reportCount = 0,
  showBottomBorder = true,
  textColor = COLORS.text,
  iconColor = COLORS.icon,
  bgColor = COLORS.bg,

  // ⬇️ 추가: 왼쪽 로고 관련 prop
  leftLogoSource,            // 예: require('../../assets/images/logo_black.png')
  onPressLeftLogo,           // 로고 눌렀을 때 (옵션)
  leftLogoStyle,             // 개별 페이지에서 사이즈 조절하고 싶으면
}) {
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: bgColor },
        showBottomBorder && { borderBottomWidth: 1, borderBottomColor: COLORS.border },
      ]}
    >
      {/* 왼쪽: 로고 (있으면 렌더링) */}
      <View style={styles.leftWrap}>
        {leftLogoSource ? (
          <Pressable onPress={onPressLeftLogo} hitSlop={8} disabled={!onPressLeftLogo}>
            <Image
              source={leftLogoSource}
              style={[styles.logo, leftLogoStyle]}
              resizeMode="contain"
            />
          </Pressable>
        ) : null}
      </View>

      {/* 오른쪽: 타이틀 + 아이콘들 */}
      <View style={styles.rightWrap}>
        <Text style={[styles.title, { color: textColor }]}>{title}</Text>

        <NavIcon
          name="bell-outline"
          onPress={onPressBell}
          count={bellCount}
          accessibilityLabel="알림"
          iconColor={iconColor}
        />
        <NavIcon
          name="file-document-outline"
          onPress={onPressReport}
          count={reportCount}
          accessibilityLabel="리포트"
          iconColor={iconColor}
        />
      </View>
    </View>
  );
}

function NavIcon({ name, onPress, count = 0, accessibilityLabel, iconColor }) {
  return (
    <View style={styles.iconWrap}>
      <IconButton
        icon={({ size }) => <MaterialCommunityIcons name={name} size={size ?? 22} color={iconColor} />}
        size={26}
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
      />
      {count > 0 && (
        <Badge style={styles.badge} size={16}>
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between', // 좌: 로고 / 우: 타이틀+아이콘
  },
  leftWrap: {
    minWidth: 80,             // 로고 없을 때도 레이아웃 안정화
    justifyContent: 'center',
  },
  logo: {
    width: 80,
    height: 28,
  },
  rightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    fontWeight: '600',
    marginRight: 4,
  },
  iconWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: COLORS.primary,
  },
});
