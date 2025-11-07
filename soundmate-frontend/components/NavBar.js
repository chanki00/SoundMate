// components/NavBar.js
import React, { useState, useMemo } from 'react';
import { StyleSheet, View, Image, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Badge, IconButton } from 'react-native-paper';
import { Text } from './Themed';
import NotificationSheet from '../components/NotificationSheet';
import { router } from 'expo-router'; // ✅ 추가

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
  bellCount = 0,
  reportCount = 0,
  showBottomBorder = true,
  textColor = COLORS.text,
  iconColor = COLORS.icon,
  bgColor = COLORS.bg,
  leftLogoSource,
  onPressLeftLogo,
}) {
  const [notifOpen, setNotifOpen] = useState(false);

  const notifications = useMemo(
    () => [
      { id: '1', type: '찌르기', text: '조용히 해달라는 요청을 받았습니다 !', ago: '1분 전' },
      { id: '2', type: '내 소리', text: '내 소리 00dB이 감지되었습니다 !', ago: '3분 전' },
      { id: '3', type: '찌르기', text: '조용히 해달라는 요청을 받았습니다 !', ago: 'Oct/29/2025 10:29 PM' },
    ],
    []
  );

  const handleBellPress = () => {
    onPressBell && onPressBell();
    setNotifOpen(true);
  };

  // ✅ 리포트 아이콘 클릭 시 report.js로 이동
  const handleReportPress = () => {
    router.push('/report');
  };

  return (
    <>
      <View
        style={[
          styles.container,
          { backgroundColor: bgColor },
          showBottomBorder && { borderBottomWidth: 1, borderBottomColor: COLORS.border },
        ]}
      >
        {/* 왼쪽 로고 */}
        <View style={styles.leftWrap}>
          {leftLogoSource ? (
            <Pressable onPress={onPressLeftLogo} hitSlop={8} disabled={!onPressLeftLogo}>
              <View style={styles.logoBox}>
                <Image source={leftLogoSource} style={styles.logo} resizeMode="contain" />
              </View>
            </Pressable>
          ) : null}
        </View>

        {/* 오른쪽: 타이틀 + 아이콘 */}
        <View style={styles.rightWrap}>
          <Text style={[styles.title, { color: textColor }]}>{title}</Text>

          {/* 알림 아이콘 */}
          <NavIcon
            name="bell-outline"
            onPress={handleBellPress}
            count={bellCount}
            accessibilityLabel="알림"
            iconColor={iconColor}
          />

          {/* 리포트 아이콘 → report.js로 이동 */}
          <NavIcon
            name="file-document-outline"
            onPress={handleReportPress}
            count={reportCount}
            accessibilityLabel="리포트"
            iconColor={iconColor}
          />
        </View>
      </View>

      {/* 알림 패널 */}
      <NotificationSheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        topOffset={88}
        width={380}
        notifications={notifications}
      />
    </>
  );
}

function NavIcon({ name, onPress, count = 0, accessibilityLabel, iconColor, isS10 = false }) {
  const iconSize = isS10 ? 24 : 34;
  const buttonSize = isS10 ? 28 : 36;

  return (
    <View style={styles.iconWrap}>
      <IconButton
        icon={({ size }) => (
          <MaterialCommunityIcons name={name} size={iconSize} color={iconColor} />
        )}
        size={buttonSize}
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
      />
      {count > 0 && (
        <Badge style={styles.badge} size={isS10 ? 14 : 18}>
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 88,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: -50,
    paddingRight: 20,
  },
  leftWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingRight: 12,
  },
  logoBox: {
    width: 300,
    height: 64,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  rightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontWeight: '500',
    fontSize: 30,
    marginRight: 8,
  },
  iconWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: COLORS.primary,
  },
});
