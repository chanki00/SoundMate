// components/NavBar.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Badge, IconButton } from 'react-native-paper';
import NotificationSheet from '../components/NotificationSheet';
import { getUnreadAlarmCount } from '../src/api/alarm';
import useUnitStore from '../src/store/unitStore';
import { getRoomDisplayLabel } from '../src/utils/room';
import { Text } from './Themed';

const COLORS = {
  text: '#242424',
  icon: '#242424',
  border: '#BFBFBF',
  bg: '#FFFFFF',
  primary: '#F77735',
};

export default function NavBar({
  title,
  onPressBell,
  bellCount = 0, // 숫자 뱃지 필요 시 대비(사용 안 해도 OK)
  reportCount = 0,
  showBottomBorder = true,
  textColor = COLORS.text,
  iconColor = COLORS.icon,
  bgColor = COLORS.bg,

  // ⬇️ 왼쪽 로고 관련 prop
  leftLogoSource, // 예: require('../../assets/images/logo_black.png')
  onPressLeftLogo, // 로고 눌렀을 때 (옵션)
  myRoomId: myRoomIdProp,
}) {
  const unitInfo = useUnitStore(state => state.unitInfo);
  const derivedTitle = title ?? getRoomDisplayLabel(unitInfo);
  const resolvedRoomId = myRoomIdProp ?? unitInfo?.roomId ?? null;
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // ✅ 공통 갱신 함수: 프로젝트의 getRequest를 통해 baseURL/헤더 유지
  const fetchUnreadCount = useCallback(async () => {
    try {
      if (!resolvedRoomId) {
        setUnreadCount(0);
        return;
      }
      const res = await getUnreadAlarmCount(resolvedRoomId);
      // getRequest 반환 형태 안전하게 처리 (res.data 또는 res)
      const data = res?.data ?? res;
      setUnreadCount(Number(data?.unreadCount ?? 0));
    } catch (e) {
      // 실패 시 조용히 무시(표식만 미노출)
      // console.log(e);
    }
  }, [resolvedRoomId]);

  // 1) 최초 마운트 & myRoomId 변경 시
  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  // 2) 화면 다시 포커스될 때마다(탭 전환/뒤로가기 후 등)
  useFocusEffect(
    useCallback(() => {
      fetchUnreadCount();
    }, [fetchUnreadCount]),
  );

  // 3) 알림 시트가 닫히면(읽음 반영됐을 가능성) 다시 조회
  useEffect(() => {
    if (!notifOpen) fetchUnreadCount();
  }, [notifOpen, fetchUnreadCount]);

  // 4) (선택) 30초 폴링
  useEffect(() => {
    const timer = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(timer);
  }, [fetchUnreadCount]);

  const handleBellPress = () => {
    onPressBell && onPressBell();
    setNotifOpen(true);
  };

  const handleReportPress = () => {
    router.push('/report');
  };

  const { width } = useWindowDimensions();
  const isCompact = width < 420;
  const isExtraCompact = width < 360;

  return (
    <>
      <View
        style={[
          styles.container,
          isCompact && styles.containerCompact,
          isExtraCompact && styles.containerExtraCompact,
          { backgroundColor: bgColor },
          showBottomBorder && { borderBottomWidth: 1, borderBottomColor: COLORS.border },
        ]}
      >
        {/* 왼쪽 로고 */}
        <View style={styles.leftWrap}>
          {leftLogoSource ? (
            <Pressable onPress={onPressLeftLogo} hitSlop={8} disabled={!onPressLeftLogo}>
              <View
                style={[
                  styles.logoBox,
                  isCompact && styles.logoBoxCompact,
                  isExtraCompact && styles.logoBoxExtraCompact,
                ]}
              >
                <Image
                  source={leftLogoSource}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>
            </Pressable>
          ) : null}
        </View>

        {/* 오른쪽: 타이틀 + 아이콘 */}
        <View style={[styles.rightWrap, isCompact && styles.rightWrapCompact]}>
          <Text
            style={[
              styles.title,
              isCompact && styles.titleCompact,
              isExtraCompact && styles.titleExtraCompact,
              { color: textColor },
            ]}
            numberOfLines={1}
          >
            {derivedTitle}
          </Text>

          {/* 알림 아이콘: 빨간 점(showDot) */}
          <NavIcon
            name="bell-outline"
            onPress={handleBellPress}
            showDot={unreadCount > 0}
            accessibilityLabel="알림"
            iconColor={iconColor}
            isCompact={isCompact}
            isExtraCompact={isExtraCompact}
          />

          {/* 리포트 아이콘: 숫자 뱃지 유지 가능 */}
          <NavIcon
            name="file-document-outline"
            onPress={handleReportPress}
            count={reportCount}
            accessibilityLabel="리포트"
            iconColor={iconColor}
            isCompact={isCompact}
            isExtraCompact={isExtraCompact}
          />
        </View>
      </View>

      {/* 알림 패널 */}
      <NotificationSheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        topOffset={isExtraCompact ? 60 : isCompact ? 68 : 88} // 네비게이션 높이만큼 아래 배치
        /** 내부에서 /api/alarms/list/{type} + unread-count 호출 */
        myRoomId={resolvedRoomId || undefined}
        /** 선택: 초기 탭 지정 가능 ('전체' | '찌르기 알림' | '내 찌르기' | '내 소리') */
        initialTab="전체"
        width={380}
      />
    </>
  );
}

function NavIcon({
  name,
  onPress,
  count = 0,
  accessibilityLabel,
  iconColor,
  showDot = false,
  isCompact = false,
  isExtraCompact = false,
}) {
  const iconSize = isExtraCompact ? 22 : isCompact ? 26 : 34;
  const buttonSize = isExtraCompact ? 26 : isCompact ? 30 : 36;

  return (
    <View style={styles.iconWrap}>
      <IconButton
        icon={() => <MaterialCommunityIcons name={name} size={iconSize} color={iconColor} />}
        size={buttonSize}
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        style={styles.iconButton} // ✅ 추가: 내부 여백 줄이기
      />

      {count > 0 && (
        <Badge style={styles.badge} size={isExtraCompact ? 12 : isCompact ? 14 : 18}>
          {count > 99 ? '99+' : count}
        </Badge>
      )}

      {/* 🔴 더 튀는 빨간 점 */}
      {showDot && <View style={styles.dot} />}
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
  containerCompact: {
    height: 72,
    marginLeft: -20,
    paddingRight: 16,
  },
  containerExtraCompact: {
    height: 60,
    marginLeft: -10,
    paddingRight: 12,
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
  logoBoxCompact: {
    width: 220,
    height: 52,
  },
  logoBoxExtraCompact: {
    width: 180,
    height: 44,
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
  rightWrapCompact: {
    gap: 6,
  },
  title: {
    fontWeight: '500',
    fontSize: 30,
    marginRight: 8,
  },
  titleCompact: {
    fontSize: 24,
    marginRight: 6,
  },
  titleExtraCompact: {
    fontSize: 20,
    marginRight: 4,
  },
  iconWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },

  // ✅ 아이콘 버튼 자체 여백 줄이기 (점이 더 가까이 붙게)
  iconButton: {
    margin: 0,
  },

  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: COLORS.primary,
    zIndex: 2,
  },

  // 🔴 더 눈에 띄는 빨간 점
  dot: {
    position: 'absolute',
    // 👉 아이콘에 더 붙게(top/right를 줄였어)
    top: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FF3B30', // 더 쨍한 빨강
    zIndex: 3,

    // 살짝 링 느낌이 좋으면 주고, 너무 과하면 borderWidth 줄이거나 0으로 바꿔도 됨
    borderWidth: 2,
    borderColor: '#FFFFFF',

    // 그림자 효과 (iOS 중심, 안드로이드는 elevation)
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 4,
    elevation: 4,
  },
});
