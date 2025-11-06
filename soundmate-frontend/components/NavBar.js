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

  // ⬇️ 왼쪽 로고 관련 prop
  leftLogoSource,            // 예: require('../../assets/images/logo_black.png')
  onPressLeftLogo,           // 로고 눌렀을 때 (옵션)
  // leftLogoStyle,           // ⚠️ 테스트 중에는 크기 덮어쓰기 방지 위해 잠시 비활성화
}) {
  return (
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
            {/* ✅ 로고 크기는 'logoBox'에서 확정 */}
            <View style={styles.logoBox}>
              <Image
                source={leftLogoSource}
                style={styles.logo}
                // style={[styles.logo, leftLogoStyle]} // ← 필요 시 이 줄로 바꿔서 사용
                resizeMode="contain"
              />
            </View>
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
        icon={({ size }) => (
          <MaterialCommunityIcons name={name} size={34} color={iconColor} />
        )}
        size={36}
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
      />
      {count > 0 && (
        <Badge style={styles.badge} size={18}>
          {count > 99 ? '99+' : count}
        </Badge>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 88,                 // ⬆️ 상단바 높이
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between', // 좌/우 배치
    marginLeft: -50,
    paddingRight: 20,
  },

  // ⬇️ 왼쪽이 공간을 넉넉히 가져가게
  leftWrap: {
    flex: 1,                    // ★ 로고 영역 확장
    flexShrink: 0,              // ★ 줄어들지 않게
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingRight: 12,
  },

  // ⬇️ '로고 크기'는 여기서 확정 (원하는 값으로 조절)
  logoBox: {
    width: 300,                 // ✅ 태블릿 기준 넉넉하게 (원하면 320~360도 OK)
    height: 64,                 // ✅ container.height(88)의 ~73%
    // debug용으로 확인하고 싶으면 주석 해제
    // backgroundColor: '#ffeeee',
  },

  // 이미지 자체는 박스 100% 채우기 + 비율 유지
  logo: {
    width: '100%',
    height: '100%',
  },

  // ⬇️ 오른쪽은 필요할 때 살짝 줄어들도록
  rightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,              // 공간 부족 시 오른쪽이 먼저 수축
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

