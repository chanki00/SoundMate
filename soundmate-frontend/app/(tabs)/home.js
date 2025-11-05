// app/(tabs)/home.js
import React from 'react';
import { View, Image, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text } from '../../components/Themed';
import NavBar from '../../components/NavBar';


// ⬇️ 로고 경로 선택: 실제 위치에 맞춰 하나로 바꿔주세요.
// const LOGO = require('../../images/logo_white.png');            // 예: /images 폴더에 있을 때
const LOGO = require('../../assets/images/logo_white.png');        // 예: /assets/images 폴더에 있을 때
; 

export default function Home() {
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const logoW = Math.min(width * (isWide ? 0.42 : 0.68), 540); // 화면폭 기준 가변
  const logoRatio = 2.2; // 가로:세로 비율(대략)

  return (
    <LinearGradient
      colors={['#F77735', '#E4A148']}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      {/* 상단 NavBar (화이트 모드) */}
      <View style={{ paddingTop: 8 }}>
        <NavBar
          title="101 호"
          showBottomBorder={false}
          textColor="#FFFFFF"
          iconColor="#FFFFFF"
          bgColor="transparent"
        />
      </View>

      {/* 메인 콘텐츠 */}
      <View style={[styles.content, isWide && styles.contentWide]}>
        {/* 왼쪽: 로고 및 카피 */}
        <View style={[styles.left, isWide ? styles.leftWide : styles.leftNarrow]}>
          <Image
            source={LOGO}
            style={[styles.logo, { width: logoW, aspectRatio: logoRatio }]}  // 가로:세로 비율 유지
            resizeMode="contain"
          />
          <View style={{ height: 16 }} />
          <Text style={styles.copyHeader}>더 나은 삶을 위해</Text>
          <Text style={styles.copyBody}>소음을 기록하고, 평화를 설계합니다.</Text>
        </View>

        {/* 오른쪽: 기능 버튼 */}
        <View style={[styles.right, isWide ? styles.rightWide : styles.rightNarrow]}>
          <MenuButton
            icon="hand-pointing-right"
            title="찌르기"
            subtitle="소음이 예상되는 세대에\n찌르기를 요청하세요"
            onPress={() => router.push('/sting')}
          />
          <MenuButton
            icon="chart-bar"
            title="리포트"
            subtitle="이벤트·데시벨 기반 분석"
            onPress={() => router.push('/report')}
          />
          <MenuButton
            icon="chart-timeline-variant"
            title="내 소리 이벤트"
            subtitle="발생한 소음 이벤트 기록"
            onPress={() => router.push('/sound')}
          />
          <MenuButton
            icon="forum-outline"
            title="이벤트 공지"
            subtitle="관리자 공지 및 커뮤니티"
            onPress={() => router.push('/notice')}
          />
        </View>
      </View>
    </LinearGradient>
  );
}

/** ---------- 재사용 버튼 ---------- */
function MenuButton({ icon, title, subtitle, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
      <View style={styles.cardInner}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name={icon} size={28} color="#FFFFFF" style={{ tintColor: '#FFFFFF' }} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{title}</Text>
          {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

/** ---------- 스타일 ---------- */
const styles = StyleSheet.create({
  gradient: { flex: 1, paddingHorizontal: 20, paddingBottom: 24 },

  content: { flex: 1, gap: 24 },
  contentWide: { flexDirection: 'row', alignItems: 'center' },

  // ✅ 왼쪽 영역 중앙 배치 + 좌우 여백은 반응형으로 살짝만
  left: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 12,
    paddingRight: 12,
    paddingTop: 0,
  },
  leftWide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 24,   // 태블릿에서 살짝 여백
    paddingRight: 24,
    paddingTop: 0,
  },
  leftNarrow: {
    paddingTop: 8,
  },

  // ✅ 로고는 사이즈를 동적으로 주므로 고정 크기 제거
  logo: { marginBottom: -20, marginTop: -20 },

  // 텍스트 (로고 바로 아래)
  copyHeader: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', marginBottom: 6 },
  copyBody: { color: '#FFFFFF', fontSize: 20, opacity: 0.95 },

  // 오른쪽 영역 기존 유지
  right: { gap: 14 },
  rightWide: { flex: 1 },
  rightNarrow: {},

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  cardInner: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconCircle: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: '#F77735',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: '#1F1F1F', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  cardSubtitle: { color: '#6B6B6B', fontSize: 12, lineHeight: 16 },
});
