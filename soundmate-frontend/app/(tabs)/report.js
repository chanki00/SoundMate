// app/(tabs)/report.js
// Weekly Report (Dummy-only / API 없음)
import React, { useMemo } from 'react';
import { View, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { Text } from '../../components/Themed';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';

const COLORS = {
  text: '#242424',
  sub: '#6B6B6B',
  border: '#E6E6E6',
  tileBg: '#FFFFFF',
  brand: '#F77735',
  brandSoft: '#FFF3EC',
  bg: '#FFFFFF',
};

const CONTENT_MAX_WIDTH = 900;
const SIDE_PAD = 24;
const TILE_GAP = 12;

function formatEnRange(days = 7) {
  const end = new Date(2025, 9, 29);   // 이미지 기준 2025-10-29
  const start = new Date(2025, 9, 22); // 이미지 기준 2025-10-22
  const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const f = (d) => `${M[d.getMonth()]}.${String(d.getDate()).padStart(2, '0')}.${d.getFullYear()}`;
  return `${f(start)} - ${f(end)}`;
}

export default function Report() {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, CONTENT_MAX_WIDTH);

  const { roomId: roomIdParam } = useLocalSearchParams();
  const roomId = useMemo(() => {
    const n = Number(roomIdParam);
    return Number.isFinite(n) && n > 0 ? n : 101;
  }, [roomIdParam]);

  // 🔸 더미 데이터 (이미지와 동일 값)
  const dummy = {
    period: formatEnRange(7),
    summary:
      '“Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Lorem ipsum dolor sit amet, consectetur adipiscing elit.”',
    stats: [
      { label: '최대음', value: 81, unit: 'dB' },
      { label: '주 평균', value: 50, unit: 'dB' },
      { label: '찔린 횟수', value: 7, unit: '회' },
      { label: '찌른 횟수', value: 10, unit: '회' },
    ],
  };

  // 4타일이 한 줄로 들어가도록 폭 계산
  const tileWidth = Math.max(
    120,
    Math.floor((contentWidth - SIDE_PAD * 2 - TILE_GAP * 3) / 4)
  );

  return (
    <View style={styles.screen}>
      {/* 헤더는 그대로 사용 */}
      <PageHeader
        title="10월 3주차 리포트"
        subtitle={`${roomId}호의 ${dummy.period} 주간 소리 리포트`}
        rightSlot={
          <NavBar
            title={`${roomId}호`}
            showBottomBorder={false}
            textColor={COLORS.text}
            iconColor={COLORS.text}
            bgColor="transparent"
          />
        }
      />

      <ScrollView contentContainerStyle={styles.scrollOuter}>
        <View style={[styles.centerWrap, { width: contentWidth }]}>
          {/* 날짜 라인 */}
          <View style={{ paddingHorizontal: SIDE_PAD }}>
            <Text style={styles.dateLine}>
              {roomId}호의 {dummy.period} 주간 소리 리포트
            </Text>
          </View>

          {/* 결과 요약 (아이콘 + 제목 + 문장) */}
          <View style={[styles.summaryWrap, { paddingHorizontal: SIDE_PAD }]}>
            <View style={styles.summaryIcon}>
              <MaterialCommunityIcons name="chart-bar" size={24} color={COLORS.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryHeading}>SOUNDMATE의 리포트 결과</Text>
              <Text style={styles.summaryText}>{dummy.summary}</Text>
            </View>
          </View>

          {/* 섹션 타이틀 */}
          <View style={{ paddingHorizontal: SIDE_PAD }}>
            <Text style={styles.sectionTitle}>내 소리 주간 요약</Text>
          </View>

          {/* 4개 타일 — 한 줄 정렬 */}
          <View
            style={[
              styles.tilesRow,
              { paddingHorizontal: SIDE_PAD, columnGap: TILE_GAP },
            ]}
          >
            {dummy.stats.map((s) => (
              <StatTile key={s.label} style={{ width: tileWidth }} {...s} />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function StatTile({ label, value, unit, style }) {
  return (
    <View style={[styles.tile, style]}>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{label}</Text>
      </View>
      <View style={styles.valueRow}>
        <Text style={styles.valueText}>{value}</Text>
        <Text style={styles.unitText}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },

  // 중앙 정렬
  scrollOuter: {
    alignItems: 'center',
    paddingBottom: 32,
    paddingTop: 6,
  },
  centerWrap: {
    maxWidth: CONTENT_MAX_WIDTH,
    width: '100%',
    gap: 16,
  },

  // 상단 날짜 라인
  dateLine: {
    fontSize: 12.5,
    color: '#7A7A7A',
    marginBottom: 6,
  },

  // 요약 영역
  summaryWrap: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  summaryHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.brand,
    marginBottom: 6,
  },
  summaryText: { fontSize: 14, lineHeight: 22, color: COLORS.text },

  // 섹션 타이틀
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.brand,
    marginTop: 4,
    marginBottom: 2,
  },

  // 타일 행 — 한 줄
  tilesRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },
  tile: {
    backgroundColor: COLORS.tileBg,
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FAFAFA',
    marginBottom: 12,
  },
  pillText: { fontSize: 12.5, color: '#8A8A8A' },

  valueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  valueText: { fontSize: 34, fontWeight: '800', color: COLORS.text },
  unitText: { fontSize: 14, color: COLORS.sub, marginBottom: 4 },
});

