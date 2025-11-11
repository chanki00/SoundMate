// app/(tabs)/report.js
// 헤더/탭 고정 + 가운데 내용만 가로 스와이프(3페이지)
// 1페이지만 상단 infoCard(101호 | 기간) 노출
import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  Pressable,
} from 'react-native';
import { Text } from '../../components/Themed';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { G, Path, Circle } from 'react-native-svg';
import useUnitStore from '../../src/store/unitStore';
import { getRoomDisplayLabel } from '../../src/utils/room';

const COLORS = {
  text: '#1A1A1A',
  sub: '#6B6B6B',
  border: '#A36A43',
  bg: '#FCF5EF',
  tileBg: '#FCF5EF',
  brand: '#F77735',
  brandSoft: '#FFF3EC',
  blue: '#97A9C7',         // 동 평균 라인
  axis: '#E6E0DA',
};

const CONTENT_MAX_WIDTH = 900;
const SIDE_PAD = 24;
const TILE_GAP = 12;

function formatEnRange() {
  const start = 'Oct.22.2025';
  const end = 'Oct.29.2025';
  return `${start} - ${end}`;
}

export default function Report() {
  const { width } = useWindowDimensions();
  const screenWidth = width; // 페이징 기준 폭
  const contentWidth = Math.min(width, CONTENT_MAX_WIDTH);

  const pagerRef = useRef(null);
  const [page, setPage] = useState(0);

  const { roomId: roomIdParam } = useLocalSearchParams();
  const unitInfo = useUnitStore(state => state.unitInfo);
  const defaultRoomId = unitInfo?.roomId ?? null;
  const roomId = useMemo(() => {
    const n = Number(roomIdParam);
    if (Number.isFinite(n) && n > 0) {
      return n;
    }
    return defaultRoomId;
  }, [roomIdParam, defaultRoomId]);
  const navTitle = getRoomDisplayLabel(unitInfo);
  const roomLabel = unitInfo?.unit ? `${unitInfo.unit}호` : roomId ? `${roomId}호` : '세대 미등록';

  // 1페이지용 더미 데이터
  const dummy = {
    period: formatEnRange(),
    summary:
      '“Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Lorem ipsum dolor sit amet, consectetur adipiscing elit.”',
    stats: [
      { label: '최대음', value: 81, unit: 'dB' },
      { label: '주 평균', value: 50, unit: 'dB' },
      { label: '찔린 횟수', value: 7, unit: '회' },
      { label: '찌른 횟수', value: 10, unit: '회' },
    ],
  };

  // 4개 타일이 항상 한 줄로 들어가도록 폭 계산
  const tileWidth = Math.max(
    140,
    Math.floor((contentWidth - SIDE_PAD * 2 - TILE_GAP * 3) / 4)
  );

  const goTo = (next) => {
    const target = Math.max(0, Math.min(2, next)); // 0~2 (총 3페이지)
    setPage(target);
    pagerRef.current?.scrollTo({ x: screenWidth * target, y: 0, animated: true });
  };

  return (
    <View style={styles.screen}>
      {/* ⬆️ 헤더/탭은 고정 */}
      <PageHeader
        title="우리 집 소리 주간 리포트"
        subtitle={`지난 일주일 간 어떤 소리가 났는지 확인하세요.`}
        rightSlot={
          <NavBar
            title={navTitle}
            showBottomBorder={false}
            textColor={COLORS.text}
            iconColor={COLORS.text}
            bgColor="transparent"
            myRoomId={roomId ?? undefined}
          />
        }
      />

      {/* ⬇️ 가운데 내용만 가로 스와이프 (3페이지) */}
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
          setPage(idx);
        }}
      >
        {/* PAGE 1 */}
        <View style={[styles.page, { width: screenWidth }]}>
          <View style={[styles.centerWrap, { width: contentWidth }]}>
            {/* 🔸 상단 infoCard — 1페이지만 렌더 */}
            <View style={styles.infoCard}>
              <Text style={styles.infoRoom}>
                <Text style={styles.infoRoomStrong}>{roomLabel}</Text>
                <Text style={styles.infoPeriod}> | {dummy.period}</Text>
              </Text>
              <View style={styles.infoDivider} />
            </View>

            {/* 결과 요약 */}
            <View style={[styles.summaryWrap, { paddingHorizontal: SIDE_PAD }]}>
              <View style={styles.summaryIcon}>
                <MaterialCommunityIcons name="chart-line" size={28} color={COLORS.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryHeading}>SOUNDMATE의 리포트 결과</Text>
                <Text style={styles.summaryText}>{dummy.summary}</Text>
              </View>
            </View>

            {/* 섹션 타이틀 */}
            <View style={{ paddingHorizontal: SIDE_PAD }}>
              <Text style={styles.sectionTitle}>주간 요약</Text>
            </View>

            {/* 타일 4개 (한 줄) */}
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
        </View>

        {/* PAGE 2 — 일별 소음 그래프 */}
        <View style={[styles.page, { width: screenWidth }]}>
          <View style={[styles.centerWrap, { width: contentWidth }]}>
            <DailyNoiseSection contentWidth={contentWidth} />
          </View>
        </View>

        {/* PAGE 3 — 소리 유형 분석 (Top3 + 파이) */}
        <View style={[styles.page, { width: screenWidth }]}>
          <View style={[styles.centerWrap, { width: contentWidth }]}>
            <NoiseTypeSection
              // ⬇️ 이후 API 연동 시 props만 바꿔 끼우면 됩니다.
              data={{
                total: 250, // 전체 이벤트 수(옵션)
                top3: [
                  { label: '피아노 소리', ratio: 0.56, count: 140 },
                  { label: 'TV 소리', ratio: 0.32, count: 80 },
                  { label: '가구 이동 소리', ratio: 0.12, count: 30 },
                ],
              }}
              contentWidth={contentWidth}
            />
          </View>
        </View>
      </ScrollView>

      {/* ◀ / ▶ 플로팅 버튼 (페이지 전환) */}
      {page > 0 && (
        <View pointerEvents="box-none" style={[styles.navFloatWrap, { left: 16, right: undefined }]}>
          <Pressable
            onPress={() => goTo(page - 1)}
            style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.6 }]}
            accessibilityLabel="이전"
          >
            <MaterialCommunityIcons name="chevron-left" size={36} color={COLORS.border} />
          </Pressable>
        </View>
      )}
      {page < 2 && (
        <View pointerEvents="box-none" style={styles.navFloatWrap}>
          <Pressable
            onPress={() => goTo(page + 1)}
            style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.6 }]}
            accessibilityLabel="다음"
          >
            <MaterialCommunityIcons name="chevron-right" size={36} color={COLORS.border} />
          </Pressable>
        </View>
      )}

      {/* 페이지 인디케이터 (3개) */}
      <View style={styles.dots}>
        <View style={[styles.dot, page === 0 && styles.dotActive]} />
        <View style={[styles.dot, page === 1 && styles.dotActive]} />
        <View style={[styles.dot, page === 2 && styles.dotActive]} />
      </View>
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

/* ---------- 리포트2 섹션 ---------- */
function DailyNoiseSection({ contentWidth }) {
  const [metric, setMetric] = useState('duration'); // 'duration' | 'avg' | 'max'
  // 더미 데이터 (월~일) — API 연동 시 이 배열만 바꿔 끼우면 됩니다.
  const dataSets = {
    duration: { my: [46, 58, 60, 42, 30, 80, 72], avg: [52, 45, 32, 40, 38, 68, 74] },
    avg:      { my: [40, 52, 55, 50, 48, 66, 70], avg: [42, 44, 46, 45, 47, 60, 63] },
    max:      { my: [70, 72, 60, 55, 58, 82, 78], avg: [66, 64, 62, 60, 59, 75, 74] },
  };

  const chartWidth  = Math.min(contentWidth - SIDE_PAD * 2, 820);
  const chartHeight = 180;
  const paddingH = 8;
  const paddingV = 12;

  const series   = dataSets[metric];
  const maxValue = Math.max(...series.my, ...series.avg);
  const minValue = Math.min(...series.my, ...series.avg);
  const span     = Math.max(1, maxValue - minValue);

  const xStep = (chartWidth - paddingH * 2) / 6; // 7일
  const mapY = (v) => {
    const h = chartHeight - paddingV * 2;
    const norm = (v - minValue) / span; // 0~1
    return chartHeight - paddingV - norm * h;
  };

  const ptsMy  = series.my.map((v, i)  => ({ x: paddingH + i * xStep, y: mapY(v) }));
  const ptsAvg = series.avg.map((v, i) => ({ x: paddingH + i * xStep, y: mapY(v) }));

  // ✅ 선분: 중점(anchor=center) 기준으로 회전시키는 방식 — 끊김/오프셋 없음
  const LineSeg = ({ a, b, color }) => {
    const midX  = (a.x + b.x) / 2;
    const midY  = (a.y + b.y) / 2;
    const dx    = b.x - a.x;
    const dy    = b.y - a.y;
    const len   = Math.sqrt(dx * dx + dy * dy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return (
      <View
        style={{
          position: 'absolute',
          left: midX - len / 2,
          top:  midY - 1,            // 선 두께 2px 기준
          width: len,
          height: 2,
          backgroundColor: color,
          transform: [{ rotate: `${angle}deg` }],
          borderRadius: 2,
        }}
      />
    );
  };

  return (
    <View style={{ paddingHorizontal: SIDE_PAD, gap: 14 }}>
      {/* ⬇️ 타이틀/서브타이틀 — 리포트1 스타일 재사용 */}
      <Text style={styles.sectionTitle}>일별 소음 그래프</Text>
      <Text style={[styles.summaryText, { color: COLORS.sub, marginTop: -2 }]}>
        지난 주 우리 집의 일별 소리를 확인하고, 동 평균과 비교해보세요.
      </Text>

      {/* 세그먼트 탭 */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4, alignSelf: 'center' }}>
        {[
          { key: 'duration', label: '소리 지속 시간' },
          { key: 'avg', label: '평균 dB' },
          { key: 'max', label: '최대 dB' },
        ].map((t) => {
          const active = metric === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setMetric(t.key)}
              style={[styles.seg, active && styles.segActive]}
            >
              <Text style={[styles.segText, active && styles.segTextActive]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* 범례 */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24, marginTop: 6 }}>
        <Legend color={COLORS.brand} label="우리 집" />
        <Legend color={COLORS.blue}  label="동 평균" />
      </View>

      {/* 차트 */}
      <View style={{ height: chartHeight, width: chartWidth, marginTop: 8, alignSelf: 'flex-start' }}>
        {/* x축 */}
        <View style={[styles.hLine, { top: chartHeight - 1 }]} />
        {/* 우리 집 / 동 평균 라인 */}
        {ptsMy.slice(0, -1).map((p, i)  => <LineSeg key={`m-${i}`} a={p} b={ptsMy[i + 1]}  color={COLORS.brand} />)}
        {ptsAvg.slice(0, -1).map((p, i) => <LineSeg key={`a-${i}`} a={p} b={ptsAvg[i + 1]} color={COLORS.blue}  />)}
        {/* 포인트 */}
        {[ptsMy, ptsAvg].map((arr, idx) =>
          arr.map((p, i) => (
            <View
              key={`${idx}-${i}`}
              style={{
                position: 'absolute',
                left: p.x - 3,
                top:  p.y - 3,
                width: 6, height: 6, borderRadius: 6,
                backgroundColor: idx === 0 ? COLORS.brand : COLORS.blue,
              }}
            />
          ))
        )}
      </View>

      {/* 요일 pill — 각 점 아래 정렬 */}
      {(() => {
        const labels = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
        const pillW = 68;
        const pillH = 40;
        const yTop  = 6; // 차트 아래 여백
        return (
          <View style={{ width: chartWidth, height: pillH + yTop, alignSelf: 'flex-start', marginTop: 6 }}>
            {ptsMy.map((p, i) => (
              <View
                key={labels[i]}
                style={[
                  styles.dayPill,
                  {
                    position: 'absolute',
                    left: Math.max(0, Math.min(chartWidth - pillW, p.x - pillW / 2)),
                    top: yTop,
                    width: pillW,
                    height: pillH,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Text style={{ color: COLORS.border, fontWeight: '600' }}>{labels[i]}</Text>
              </View>
            ))}
          </View>
        );
      })()}

      {/* 하단 얇은 구분선 */}
      <View style={{ height: 1, backgroundColor: COLORS.axis, marginTop: 8 }} />
    </View>
  );
}

function Legend({ color, label }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 28, height: 3, borderRadius: 2, backgroundColor: color }} />
      <Text style={{ color: COLORS.sub, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

/* ---------- 리포트3: 소리 유형 분석 섹션 ---------- */
function NoiseTypeSection({ data, contentWidth }) {
  const { top3 = [], total } = data || {};

  // ratio 0~1 또는 0~100 모두 허용
  const norm = (r) => (r > 1 ? r / 100 : r);
  const items = top3.slice(0, 3).map((d) => ({
    ...d,
    ratio: Math.max(0, Math.min(1, norm(d.ratio))),
  }));

  // 선택 상태 (0번 기본 선택)
  const [active, setActive] = React.useState(0);

  // 레이아웃 비율 (왼쪽 카드 폭을 줄여서 이미지처럼)
  const GAP = 18;
  const leftW  = Math.min(420, contentWidth * 0.46);
  const rightW = contentWidth - SIDE_PAD * 2 - GAP - leftW;
  const pieSize = Math.min(rightW, 300);

  // 파이 각도 계산
  const sum = items.reduce((acc, v) => acc + v.ratio, 0) || 1;
  let acc = -90;
  const arcs = items.map((it, i) => {
    const sweep = (it.ratio / sum) * 360;
    const start = acc;
    const end = acc + sweep;
    acc = end;
    return { ...it, start, end, color: [COLORS.brand, '#AFC3DF', '#E6C56B'][i] };
  });

  const rOuter = pieSize / 2;
  const rInner = rOuter * 0.6;

  return (
    <View style={{ paddingHorizontal: SIDE_PAD, gap: 12 }}>
      <Text style={styles.sectionTitle}>소리 유형</Text>
      <Text style={[styles.summaryText, { color: COLORS.sub, marginTop: -2 }]}>
        우리 집에서 저번 주에 난 소리 유형 TOP 3를 확인하실 수 있어요.
      </Text>

      <View style={{ flexDirection: 'row', gap: GAP, alignItems: 'center' }}>
        {/* LEFT: 카드 리스트 */}
        <View style={{ width: leftW, gap: 12 }}>
          {items.map((it, idx) => {
            const isActive = active === idx;
            return (
              <Pressable
                key={it.label + idx}
                onPress={() => setActive(idx)}
                style={({ pressed }) => [
                  styles.noiseItem,
                  isActive && styles.noiseItemActive,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text
                  style={[
                    styles.noiseItemLabel,
                    isActive && { color: COLORS.brand },
                  ]}
                  numberOfLines={1}
                >
                  {it.label}
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                  <Text
                    style={[
                      styles.noiseItemPct,
                      isActive && { transform: [{ scale: 1.06 }] },
                    ]}
                  >
                    {Math.round(it.ratio * 100)}
                  </Text>
                  <Text style={styles.noiseItemPctUnit}>%</Text>
                </View>
              </Pressable>
            );
          })}

          {Number.isFinite(total) && (
            <Text style={{ color: COLORS.sub, marginTop: 2 }}>
              지난주 소리 이벤트 총 {total.toLocaleString()}건
            </Text>
          )}
        </View>

        {/* RIGHT: 도넛 파이 (조각 누르면 active 변경) */}
        <View style={{ width: rightW, alignItems: 'center', justifyContent: 'center' }}>
          <DonutPie
            size={pieSize}
            rOuter={rOuter}
            rInner={rInner}
            arcs={arcs}
            activeIndex={active}
            onSelect={(i) => setActive(i)}
          />
        </View>
      </View>

      <View style={{ height: 1, backgroundColor: COLORS.axis, marginTop: 6 }} />
    </View>
  );
}



/* ----- 파이(도넛) 컴포넌트: react-native-svg 사용 ----- */
function DonutPie({ size, rOuter, rInner, arcs, activeIndex = 0, onSelect }) {
  // SVG 패딩(조각을 바깥으로 살짝 내보낼 때 잘림 방지)
  const PAD = 12;
  const svgW = size + PAD * 2;
  const svgH = size + PAD * 2;
  const cx = PAD + size / 2;
  const cy = PAD + size / 2;

  const polar = (cx, cy, r, angleDeg) => {
    const rad = (Math.PI / 180) * angleDeg;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const arcPath = (start, end) => {
    const sa = start;
    const ea = end;
    const largeArc = Math.abs(ea - sa) > 180 ? 1 : 0;

    const p1 = polar(cx, cy, rOuter, sa);
    const p2 = polar(cx, cy, rOuter, ea);
    const p3 = polar(cx, cy, rInner, ea);
    const p4 = polar(cx, cy, rInner, sa);

    return [
      `M ${p1.x} ${p1.y}`,
      `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x} ${p2.y}`,
      `L ${p3.x} ${p3.y}`,
      `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x} ${p4.y}`,
      'Z',
    ].join(' ');
  };

  return (
    <Svg width={svgW} height={svgH}>
      {/* 배경 원 */}
      <Circle cx={cx} cy={cy} r={rOuter} fill="#FAF4EF" />

      {/* 각 조각 */}
      {arcs.map((seg, i) => {
        const mid = (seg.start + seg.end) / 2;
        const explode = i === activeIndex ? 12 : 4; // ⬅️ 활성 조각 더 많이 ‘튀어나오게’
        const dx = explode * Math.cos((Math.PI / 180) * mid);
        const dy = explode * Math.sin((Math.PI / 180) * mid);

        return (
          <G
            key={i}
            transform={`translate(${dx}, ${dy})`}
            onPress={() => onSelect?.(i)}
          >
            <Path
              d={arcPath(seg.start, seg.end)}
              fill={seg.color}
              stroke={i === activeIndex ? '#EADFD5' : '#F2EAE2'} // 활성 조각 테두리 진하게
              strokeWidth={i === activeIndex ? 5 : 3}
            />
          </G>
        );
      })}

      {/* 가운데 구멍 + 외곽선 */}
      <Circle cx={cx} cy={cy} r={rInner} fill="#FFFFFF" stroke="#F2EAE2" strokeWidth={6} />
    </Svg>
  );
}



/* ---------- styles ---------- */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },

  // 각 페이지 래퍼(세로 스크롤 없이 화면 한 장에 맞춤)
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 8,
    paddingBottom: 24,
  },

  centerWrap: {
    maxWidth: CONTENT_MAX_WIDTH,
    width: '100%',
    gap: 20,
    alignItems: 'stretch',
  },

  // 1페이지 전용 상단 infoCard
  infoCard: {
    backgroundColor: '#FFFFFFEE',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  infoDivider: {
    width: 32,
    height: 2,
    backgroundColor: COLORS.brand,
    marginTop: 6,
  },
  infoRoom: { fontSize: 30, color: COLORS.text },
  infoRoomStrong: { color: COLORS.brand, fontWeight: '800' },
  infoPeriod: { color: '#777', fontWeight: '500' },

  // 요약 영역 (1페이지)
  summaryWrap: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  summaryIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryHeading: { fontSize: 30, fontWeight: '700', color: COLORS.brand, marginBottom: 8 },
  summaryText: { fontSize: 22, lineHeight: 26, color: COLORS.text },

  // 섹션 타이틀 (전체 공용)
  sectionTitle: { fontSize: 30, fontWeight: '700', color: COLORS.brand, marginTop: 4, marginBottom: 0 },

  // 4개 타일 한 줄 (1페이지)
  tilesRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },
  tile: {
    backgroundColor: COLORS.tileBg,
    borderRadius: 26,
    paddingVertical: 20,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    marginBottom: 14,
  },
  pillText: { fontSize: 18, color: COLORS.border, fontWeight: '600' },

  valueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  valueText: { fontSize: 52, fontWeight: '900', color: COLORS.text },
  unitText: { fontSize: 20, color: COLORS.sub, marginBottom: 6 },

  // 좌/우 네비 버튼
  navFloatWrap: {
    position: 'absolute',
    right: 16, // 다음 버튼 위치
    top: '45%',
  },
  navBtn: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E1DA',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  // 페이지 인디케이터 (3개)
  dots: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#E0D8D1',
  },
  dotActive: {
    backgroundColor: COLORS.brand,
    width: 18,
  },

  // PAGE3 본문(예비)
  page3Body: {
    flex: 1,
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  page3Text: { fontSize: 28, fontWeight: '700', color: COLORS.brand },

  /* 리포트2: 세그먼트/축 */
  seg: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F3EAE3',
  },
  segActive: {
    backgroundColor: '#EFE6DF',
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  segText: { color: COLORS.sub, fontWeight: '700' },
  segTextActive: { color: COLORS.text },

  hLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: COLORS.axis,
  },

  dayPill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.axis,
    backgroundColor: '#FFFFFF',
  },

  /* 리포트3: 리스트 아이템(왼쪽) */
  noiseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: '#F7F0EA',
  },
  noiseItemLabel: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    maxWidth: '65%',
  },
  noiseItemPct: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.text,
    lineHeight: 30,
  },
  noiseItemPctUnit: {
    fontSize: 16,
    color: COLORS.text,
    opacity: 0.7,
    marginLeft: 1,
  },
  noiseItemActive: {
    backgroundColor: '#FFF7F1',          // 살짝 더 밝은 배경
    borderWidth: 2,
    borderColor: COLORS.brand,           // 주황 하이라이트
    transform: [{ scale: 1.02 }],        // 살짝 커진 느낌
  },

});
