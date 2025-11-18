// app/(tabs)/home.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NavBar from '../../components/NavBar';
import { Text } from '../../components/Themed';
import useUnitStore from '../../src/store/unitStore';
import { getRoomDisplayLabel } from '../../src/utils/room';

// ✅ 로고 경로 맞게 변경
const LOGO = require('../../assets/images/logo_white.png');

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const isS10 = width < 420; // 갤럭시 S10 (모바일) - 420px 미만
  const isTab = width >= 420; // 갤럭시 탭 (태블릿) - 420px 이상
  const unitInfo = useUnitStore(state => state.unitInfo);
  const navTitle = getRoomDisplayLabel(unitInfo);
  
  // 홈 화면에서는 탭바가 숨겨져 있지만, 마지막 버튼이 잘리지 않도록 최소한의 여백만 추가
  // 기존 스타일의 paddingBottom: 24를 유지하고, SafeArea 하단 여백만 추가 (홀펀치 디스플레이 대응)
  const bottomPadding = 24 + (insets.bottom > 0 ? insets.bottom : 0);

  // 🔧 전체 영역 너비 및 간격 설정
  const contentMaxW = Math.min(width * 0.92, 1080);
  const colsGap = isWide ? 32 : 20;

  const leftW = isWide ? Math.min(width * 0.46, 560) : '100%';
  const rightW = isWide ? Math.min(width * 0.34, 380) : '100%';

  // 갤럭시 S10: 로고 크기를 240*200으로 고정
  // 갤럭시 탭: 기존 반응형 크기 유지
  const logoW = isS10 ? 240 : Math.min(width * (isWide ? 0.42 : 0.68), 540);
  const logoH = isS10 ? 200 : undefined; // S10일 때만 높이 지정
  const logoRatio = isS10 ? undefined : 2.2; // S10은 width/height 직접 지정, 탭은 aspectRatio 사용

  const cardMinH = isWide ? 110 : 96; // 버튼 높이감 조정 가능

  return (
    <LinearGradient
      colors={['#F77735', '#E4A148']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.gradient,
        {
          // 하단: 기존 24px + SafeArea 하단 여백 (홀펀치 디스플레이 대응)
          paddingBottom: bottomPadding,
          // 상단: SafeArea 상단 여백은 NavBar의 paddingTop과 겹치지 않도록 처리
          // NavBar가 상단에 있으므로 gradient 자체의 paddingTop은 최소화
          paddingTop: 0,
        },
      ]}
    >
      {/* 상단 NavBar */}
      {/* SafeArea 상단 여백 + 기존 여백 */}
      <View style={{ paddingTop: Math.max(isS10 ? 20 : 8, insets.top || (isS10 ? 20 : 8)) }}>
        <NavBar
          title={navTitle}
          showBottomBorder={false}
          textColor="#FFFFFF"
          iconColor="#FFFFFF"
          bgColor="transparent"
        />
      </View>

      {/* 메인 콘텐츠 */}
      <View
        style={[
          styles.content,
          isWide && styles.contentWide,
          isWide && {
            maxWidth: contentMaxW,
            alignSelf: 'center',
            gap: colsGap,
          },
        ]}
      >
        {/* 왼쪽: 로고 영역 */}
        <View
          style={[
            styles.left,
            isWide ? styles.leftWide : styles.leftNarrow,
            isWide && { width: leftW },
            !isWide && { marginBottom: 24 }, // 모바일일 때 텍스트와 버튼 사이 마진
          ]}
        >
          <Image
            source={LOGO}
            style={[
              styles.logo,
              // 갤럭시 S10: 240*200 고정 크기
              // 갤럭시 탭: width와 aspectRatio 사용
              isS10 ? { width: logoW, height: logoH } : { width: logoW, aspectRatio: logoRatio },
            ]}
            resizeMode="contain"
          />
          {/* 갤럭시 S10: 로고와 텍스트 사이 간격 12px */}
          <View style={{ height: isS10 ? 12 : 16 }} />
          <Text style={styles.copyHeader}>더 나은 삶을 위해</Text>
          <Text style={styles.copyBody}>소음을 기록하고, 평화를 설계합니다.</Text>
        </View>

        {/* 오른쪽: 버튼들 */}
        <View
          style={[
            styles.right,
            isWide ? styles.rightWide : styles.rightNarrow,
            isWide && { width: rightW, alignSelf: 'center' },
          ]}
        >
          <MenuButton
            icon="hand-pointing-right"
            title="찌르기"
            subtitle="소음이 예상되는 세대에 조용히 요청"
            onPress={() => router.push('/sting')}
            minHeight={cardMinH}
          />
          <MenuButton
            icon="chart-bar"
            title="주간 리포트"
            subtitle="우리 집 소리 분석 주간 리포트"
            onPress={() => router.push('/report')}
            minHeight={cardMinH}
          />
          <MenuButton
            icon="chart-timeline-variant"
            title="내 소리 이벤트"
            subtitle="우리 집에서 발생한 소음 이벤트 기록"
            onPress={() => router.push('/sound')}
            minHeight={cardMinH}
          />
          <MenuButton
            icon="forum-outline"
            title="소음 일정 공지"
            subtitle="소음 관련 공지 확인 및 등록"
            onPress={() => router.push('/notice')}
            minHeight={cardMinH}
          />
        </View>
      </View>
    </LinearGradient>
  );
}

/** ---------- 재사용 버튼 ---------- */
function MenuButton({ icon, title, subtitle, onPress, minHeight }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        minHeight && { minHeight },
        pressed && { opacity: 0.9 },
      ]}
    >
      <View style={styles.cardInner}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name={icon} size={32} color="#FFFFFF" />
        </View>
        <View style={styles.textCol}>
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

  content: { flex: 1 },
  contentWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 왼쪽
  left: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 12,
    paddingRight: 12,
  },
  leftWide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 24,
    paddingRight: 24,
  },
  leftNarrow: { paddingTop: 8 },
  logo: { marginBottom: -20, marginTop: -20 },
  copyHeader: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', marginBottom: 6 },
  copyBody: { color: '#FFFFFF', fontSize: 20, opacity: 0.95 },

  // 오른쪽 버튼 그룹
  right: { gap: 14 },
  rightWide: {},
  rightNarrow: {},

  /** ---------- 버튼 카드 ---------- */
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12, // ✅ 위아래 동일 여백으로 대칭감 유지
    paddingHorizontal: 14,
    justifyContent: 'center', // ✅ 내부 콘텐츠 세로축 가운데 정렬 (핵심)
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },

  cardInner: {
    flexDirection: 'row',
    alignItems: 'center', // ✅ 아이콘과 텍스트 세로 가운데
    gap: 16,
  },

  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F77735',
    alignItems: 'center',
    justifyContent: 'center',
  },

  textCol: {
    flex: 1,
    justifyContent: 'center', // ✅ 텍스트 수직 가운데
  },

  // 텍스트 설정 (폰트 내부 여백 최소화)
  cardTitle: {
    color: '#1F1F1F',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 2,
    includeFontPadding: false,
    textAlignVertical: 'center', // (Android)
  },
  cardSubtitle: {
    color: '#6B6B6B',
    fontSize: 13,
    lineHeight: 16,
    includeFontPadding: false,
    textAlignVertical: 'center', // (Android)
  },
});
