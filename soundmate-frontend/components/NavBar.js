// components/NavBar.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Badge, IconButton } from 'react-native-paper';
import NotificationSheet from '../components/NotificationSheet';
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

  // ⬇️ 왼쪽 로고 관련 prop
  leftLogoSource,            // 예: require('../../assets/images/logo_black.png')
  onPressLeftLogo,           // 로고 눌렀을 때 (옵션)
  myRoomId = 1,
}) {
  // ✅ 알림 패널 열림 상태
  const [notifOpen, setNotifOpen] = useState(false);

  // // ✅ 데모용 알림 데이터 (실제 API 연결 시 교체 가능)
  // const notifications = useMemo(
  //   () => [
  //     { id: '1', type: '찌르기', text: '조용히 해달라는 요청을 받았습니다 !', ago: '1분 전' },
  //     { id: '2', type: '내 소리', text: '내 소리 00dB이 감지되었습니다 !', ago: '3분 전' },
  //     { id: '3', type: '찌르기', text: '조용히 해달라는 요청을 받았습니다 !', ago: 'Oct/29/2025 10:29 PM' },
  //   ],
  //   []
  // );

  // ✅ 벨 아이콘 클릭 핸들러
  const handleBellPress = () => {
    onPressBell && onPressBell();
    setNotifOpen(true);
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
        {/* 왼쪽: 로고 */}
        <View style={styles.leftWrap}>
          {leftLogoSource ? (
            <Pressable onPress={onPressLeftLogo} hitSlop={8} disabled={!onPressLeftLogo}>
              <View style={styles.logoBox}>
                <Image
                  source={leftLogoSource}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>
            </Pressable>
          ) : null}
        </View>

        {/* 오른쪽: 타이틀 + 아이콘들 */}
        <View style={styles.rightWrap}>
          <Text style={[styles.title, { color: textColor }]}>{title}</Text>

          {/* 알림 아이콘 */}
          <NavIcon
            name="bell-outline"
            onPress={handleBellPress} // ✅ 알림 패널 열기
            count={bellCount}
            accessibilityLabel="알림"
            iconColor={iconColor}
          />

          {/* 리포트 아이콘 */}
          <NavIcon
            name="file-document-outline"
            onPress={onPressReport}
            count={reportCount}
            accessibilityLabel="리포트"
            iconColor={iconColor}
          />
        </View>
      </View>

      {/* ✅ 알림 모달 패널 */}
      <NotificationSheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        topOffset={88}      // 네비게이션 높이만큼 아래 배치
        /** 내부에서 /api/alarms/list/{type} + unread-count 호출 */
        myRoomId={myRoomId}
        /** 선택: 초기 탭 지정 가능 ('전체' | '찌르기 알림' | '내 찌르기' | '내 소리') */
        initialTab="전체"
        width={380}         // 패널 너비 (태블릿 기준)
        // notifications={notifications}
      />
    </>
  );
}

function NavIcon({ name, onPress, count = 0, accessibilityLabel, iconColor, isS10 = false }) {
  const iconSize = isS10 ? 24 : 34; // 갤럭시 S10일 때 아이콘 크기 축소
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
    height: 88, // ⬆️ 상단바 높이
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between', // 좌/우 배치
    marginLeft: -50,
    paddingRight: 20,
  },

  leftWrap: {
    flex: 1,
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingRight: 12,
  },

  logoBox: {
    width: 300, // ✅ 태블릿 기준 넉넉하게 (320~360도 OK)
    height: 64, // ✅ container.height(88)의 ~73%
  },

  logo: {
    width: '100%',
    height: '100%',
  },

  rightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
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
