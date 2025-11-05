// app/(tabs)/home.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import NavBar from '../../components/NavBar';
import { Text } from '../../components/Themed';

// ⬇️ 로고 경로 선택: 실제 위치에 맞춰 하나로 바꿔주세요.
// const LOGO = require('../../images/logo_white.png');            // 예: /images 폴더에 있을 때
const LOGO = require('../../assets/images/logo_white.png'); // 예: /assets/images 폴더에 있을 때
export default function Home() {
  const { width, height } = useWindowDimensions();
  const isWide = width >= 420; // 갤럭시 탭 (태블릿)
  const isS10 = width < 420; // 갤럭시 S10 (모바일) - 420px 미만
  // 갤럭시 S10: 로고 크기를 240*200으로 고정
  // 갤럭시 탭: 기존 반응형 크기 유지
  const logoW = isS10 ? 240 : Math.min(width * 0.32, 400);
  const logoH = isS10 ? 200 : undefined; // S10일 때만 높이 지정
  const logoRatio = isS10 ? undefined : 2.2; // S10은 width/height 직접 지정, 탭은 aspectRatio 사용

  return (
    <LinearGradient
      colors={['#F77735', '#E4A148']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      {/* 상단 NavBar (화이트 모드) */}
      {/* 갤럭시 S10일 때만 네비게이션 바 위치 15px 아래로 */}
      <View style={{ paddingTop: isS10 ? 19 : 4 }}>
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
            style={[
              // 갤럭시 S10: 120*100 고정 크기
              // 갤럭시 탭: width와 aspectRatio 사용
              isS10 ? { width: logoW, height: logoH } : { width: logoW, aspectRatio: logoRatio },
              isS10 ? { marginBottom: -8, marginTop: -8 } : { marginBottom: -12, marginTop: -12 },
            ]} // 갤럭시 S10일 때만 여백 조정
            resizeMode="contain"
          />
          {/* 갤럭시 S10 기준: 로고와 텍스트 간격 조정 */}
          <View style={{ height: 12 }} />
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
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.cardInner}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons
            name={icon}
            size={28}
            color="#FFFFFF"
            style={{ tintColor: '#FFFFFF' }}
          />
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
  // 갤럭시 S10 기준: 하단 패딩 조정 (탭바와 겹치지 않도록)
  gradient: { flex: 1, paddingHorizontal: 20, paddingBottom: 20 },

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
    paddingLeft: 24, // 태블릿에서 살짝 여백
    paddingRight: 24,
    paddingTop: 0,
  },
  leftNarrow: {
    paddingTop: 8,
  },

  // ✅ 로고는 사이즈를 동적으로 주므로 고정 크기 제거
  // 로고 세로 크기 축소: 갤럭시 S10일 때만 여백 조정
  // logo 스타일은 동적으로 적용됨 (아래에서 처리)

  // 텍스트 (로고 바로 아래) - 갤럭시 S10 기준: 폰트 크기 조정
  copyHeader: { color: '#FFFFFF', fontSize: 20, fontWeight: '700', marginBottom: 4 },
  copyBody: { color: '#FFFFFF', fontSize: 18, opacity: 0.95 },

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
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F77735',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: '#1F1F1F', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  cardSubtitle: { color: '#6B6B6B', fontSize: 12, lineHeight: 16 },
});
