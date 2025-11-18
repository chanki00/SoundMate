import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  UIManager,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path } from 'react-native-svg';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { Text } from '../../components/Themed';
import TogglePillGroup from '../../components/ToggleButton';
import {
  getWeeklyAvgDbDaily,
  getWeeklyData,
  getWeeklyDurationDaily,
  getWeeklyMaxDbDaily,
  getWeeklyNoiseType,
  getWeeklySummaryLine,
} from '../../src/api/report';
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
  blue: '#97A9C7', // 다른 세대 라인
  axis: '#E6E0DA',
};

const CONTENT_MAX_WIDTH = 900;
const SIDE_PAD = 24;
const TILE_GAP = 12;

const FALLBACK_PERIOD = '---';
const FALLBACK_SUMMARY =
  '“Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Lorem ipsum dolor sit amet, consectetur adipiscing elit.”';

// ✅ 네이티브에 RNSVGCircle 뷰가 실제로 있는지 체크
const hasRNSVGCircle =
  !!UIManager.getViewManagerConfig && !!UIManager.getViewManagerConfig('RNSVGCircle');

function formatPeriodLabelFromBuckets(rawBuckets) {
  const buckets = Array.isArray(rawBuckets) ? rawBuckets.filter(Boolean) : [];
  if (!buckets.length) {
    return FALLBACK_PERIOD;
  }
  const sorted = [...new Set(buckets)].sort();
  const toKst = dateStr => {
    const [year, month, day] = dateStr.split('-');
    if (!year || !month || !day) {
      return null;
    }
    return `${year}.${month}.${day}`;
  };
  const start = toKst(sorted[0]);
  const end = toKst(sorted[sorted.length - 1]);
  if (!start || !end) {
    return FALLBACK_PERIOD;
  }
  return `${start} ~ ${end}`;
}

function normalizeNumber(value) {
  return typeof value === 'number' ? value : null;
}

function formatWeekdayLabel(bucket) {
  if (!bucket) {
    return '';
  }
  const date = new Date(`${bucket}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return bucket;
  }
  const labels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return labels[date.getDay()] || bucket;
}

function buildWeeklyDailySeries(summary, roomId) {
  if (!summary?.data) {
    return null;
  }
  const meKey = String(roomId);
  const household = summary.data[meKey];
  const others = summary.data['다른세대'];
  if (!household || !others) {
    return null;
  }

  const buckets = Object.keys(household).sort();
  if (!buckets.length) {
    return null;
  }

  return {
    buckets,
    dayLabels: buckets.map(bucket => formatWeekdayLabel(bucket)),
    series: {
      my: buckets.map(bucket => normalizeNumber(household[bucket])),
      building: buckets.map(bucket => normalizeNumber(others[bucket])),
    },
  };
}

// (현재 사용 안 하는 함수지만 원래 코드 유지)
function buildDurationSeries(summary, roomId) {
  if (!summary?.data) {
    return null;
  }
  const meKey = String(roomId);
  const household = summary.data[meKey];
  const others = summary.data['다른세대'];
  if (!household || !others) {
    return null;
  }

  const buckets = Object.keys(household).sort();
  if (!buckets.length) {
    return null;
  }

  return {
    labels: buckets,
    displayLabels: buckets.map(bucket => formatDailyLabel(bucket)),
    series: {
      my: buckets.map(bucket => normalizeNumber(household[bucket])),
      building: buckets.map(bucket => normalizeNumber(others[bucket])),
    },
  };
}

export default function Report() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const screenWidth = width; // 페이징 기준 폭
  const contentWidth = Math.min(width, CONTENT_MAX_WIDTH);
  const isMobile = width < 420;

  const pagerRef = useRef(null);
  const [page, setPage] = useState(0);

  // ▶ 양옆 넘김 버튼을 컨텐츠 영역 기준으로 살짝 안쪽에 배치
  const navSideMargin = Math.max(10, (screenWidth - contentWidth) / 3.5);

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
  const roomNumber = unitInfo?.unit ?? unitInfo?.roomNumber ?? unitInfo?.room_number;
  const roomLabel = roomNumber ? `${roomNumber}호` : roomId ? `${roomId}호` : '세대 미등록';

  const [weeklyData, setWeeklyData] = useState(null);
  const [weeklySummaryLine, setWeeklySummaryLine] = useState(null);
  const [weeklyNoiseType, setWeeklyNoiseType] = useState(null);
  const [weeklyAvgDbDaily, setWeeklyAvgDbDaily] = useState(null);
  const [weeklyMaxDbDaily, setWeeklyMaxDbDaily] = useState(null);
  const [weeklyDurationDaily, setWeeklyDurationDaily] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMap, setErrorMap] = useState({});

  // ▶ 리포트 들어올 때마다 무조건 1페이지로 초기화
  useEffect(() => {
    setPage(0);
    if (pagerRef.current) {
      pagerRef.current.scrollTo({ x: 0, y: 0, animated: false });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchReportApis = async () => {
      if (!roomId) {
        console.warn('[ReportAPI] roomId가 정의되지 않아 호출을 건너뜁니다.');
        return;
      }

      // 🔹 새로 불러올 때는 기존 데이터 비워서 "이상한 이전 데이터" 안 보이게
      setWeeklyData(null);
      setWeeklySummaryLine(null);
      setWeeklyNoiseType(null);
      setWeeklyAvgDbDaily(null);
      setWeeklyMaxDbDaily(null);
      setWeeklyDurationDaily(null);

      setIsLoading(true);
      setErrorMap({});

      const setters = {
        weeklyData: setWeeklyData,
        weeklySummaryLine: setWeeklySummaryLine,
        weeklyNoiseType: setWeeklyNoiseType,
        weeklyAvgDbDaily: setWeeklyAvgDbDaily,
        weeklyMaxDbDaily: setWeeklyMaxDbDaily,
        weeklyDurationDaily: setWeeklyDurationDaily,
      };

      const requests = [
        ['weeklyData', () => getWeeklyData(roomId)],
        ['weeklySummaryLine', () => getWeeklySummaryLine(roomId)],
        ['weeklyNoiseType', () => getWeeklyNoiseType(roomId)],
        ['weeklyAvgDbDaily', () => getWeeklyAvgDbDaily(roomId)],
        ['weeklyMaxDbDaily', () => getWeeklyMaxDbDaily(roomId)],
        ['weeklyDurationDaily', () => getWeeklyDurationDaily(roomId)],
      ];

      const results = await Promise.allSettled(requests.map(([, runner]) => runner()));
      if (cancelled) {
        return;
      }

      const nextErrors = {};
      results.forEach((result, idx) => {
        const key = requests[idx][0];
        if (result.status === 'fulfilled') {
          setters[key]?.(result.value);
          console.log(`[ReportAPI] ${key} 응답`, result.value);
        } else {
          nextErrors[key] = true;
          console.error(`[ReportAPI] ${key} 호출 실패`, result.reason);
        }
      });
      setErrorMap(nextErrors);
      setIsLoading(false);
    };

    fetchReportApis();

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  const summaryText = weeklySummaryLine?.summary || FALLBACK_SUMMARY;
  const stats = weeklyData
    ? [
        { label: '최대 dB', value: weeklyData.weeklyMaxDb, unit: 'dB' },
        { label: '평균 dB', value: weeklyData.weeklyAvgDb, unit: 'dB' },
        { label: '찔린 횟수', value: weeklyData.stungCount, unit: '회' },
        { label: '찌른 횟수', value: weeklyData.stingCount, unit: '회' },
      ]
    : [];

  const dailySeries = useMemo(() => {
    const avgSeries = buildWeeklyDailySeries(weeklyAvgDbDaily, roomId);
    const maxSeries = buildWeeklyDailySeries(weeklyMaxDbDaily, roomId);
    const durationSeries = buildWeeklyDailySeries(weeklyDurationDaily, roomId);
    if (!avgSeries && !maxSeries && !durationSeries) {
      return null;
    }

    const buckets = avgSeries?.buckets || maxSeries?.buckets || durationSeries?.buckets || [];
    const dayLabels =
      avgSeries?.dayLabels || maxSeries?.dayLabels || durationSeries?.dayLabels || [];

    return {
      buckets,
      dayLabels,
      avg: avgSeries?.series,
      max: maxSeries?.series,
      duration: durationSeries?.series,
    };
  }, [weeklyAvgDbDaily, weeklyMaxDbDaily, weeklyDurationDaily, roomId]);

  const periodLabel = useMemo(
    () => formatPeriodLabelFromBuckets(dailySeries?.buckets),
    [dailySeries],
  );

  const chartError = Boolean(
    errorMap.weeklyAvgDbDaily && errorMap.weeklyMaxDbDaily && errorMap.weeklyDurationDaily,
  );

  // 타일 폭 계산: 모바일은 2x2 그리드, 데스크톱은 4개 한 줄
  const tileWidth = isMobile
    ? Math.max(140, Math.floor((contentWidth - SIDE_PAD * 2 - TILE_GAP) / 2))
    : Math.max(140, Math.floor((contentWidth - SIDE_PAD * 2 - TILE_GAP * 3) / 4));

  const goTo = next => {
    const target = Math.max(0, Math.min(2, next)); // 0~2 (총 3페이지)
    setPage(target);
    pagerRef.current?.scrollTo({ x: screenWidth * target, y: 0, animated: true });
  };

  // 🔸 "처음 로딩 중"일 때는 아예 리포트 본문을 안 보여주고 로딩 화면만
  const isInitialLoading =
    isLoading &&
    !weeklyData &&
    !weeklySummaryLine &&
    !weeklyNoiseType &&
    !weeklyAvgDbDaily &&
    !weeklyMaxDbDaily &&
    !weeklyDurationDaily;

  return (
    <View style={styles.screen}>
      {/* ⬆️ 헤더/탭은 고정 */}
      <PageHeader
        title="주간 리포트"
        subtitle={`우리 집에서 지난 일주일 간 어떤 소리가 났는지 확인하세요.`}
        rightSlot={
          !isMobile ? (
            <NavBar
              title={navTitle}
              showBottomBorder={false}
              textColor={COLORS.text}
              iconColor={COLORS.text}
              bgColor="transparent"
              myRoomId={roomId ?? undefined}
            />
          ) : null
        }
      />

      {isInitialLoading ? (
        // ✅ 처음 로딩 중 화면
        <View style={styles.initialLoadingWrap}>
          <ActivityIndicator size="large" color={COLORS.brand} />
          <Text style={styles.initialLoadingText}>주간 리포트를 불러오는 중입니다...</Text>
        </View>
      ) : (
        <>
          {/* ⬇️ 가운데 내용만 가로 스와이프 (3페이지) */}
          <ScrollView
            ref={pagerRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={e => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
              setPage(idx);
            }}
          >
            {/* PAGE 1 */}
            <ScrollView
              style={[styles.page, { width: screenWidth }]}
              contentContainerStyle={[
                styles.pageContent,
                { paddingBottom: Math.max(32, insets.bottom + 32) },
              ]}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled={true}
            >
              <View style={[styles.centerWrap, { width: contentWidth }]}>
                {/* 🔸 상단 infoCard — 1페이지만 렌더 */}
                <View style={styles.infoCard}>
                  <Text style={styles.infoRoom}>
                    <Text style={styles.infoRoomStrong}>{roomLabel}</Text>
                    <Text style={styles.infoPeriod}> | {periodLabel}</Text>
                  </Text>
                  <View style={styles.infoDivider} />
                </View>

                {/* 결과 요약 */}
                <View
                  style={[styles.summaryWrap, { paddingHorizontal: SIDE_PAD, marginBottom: 28 }]}
                >
                  <View style={styles.summaryIcon}>
                    <MaterialCommunityIcons name="chart-line" size={30} color={COLORS.brand} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.summaryHeading}>SOUNDMATE의 리포트 AI 요약</Text>
                    <Text style={styles.summaryText}>{summaryText}</Text>
                  </View>
                </View>

                {/* 섹션 타이틀 */}
                <View style={{ paddingHorizontal: SIDE_PAD }}>
                  <Text style={styles.sectionTitle}>우리 집 소리 이벤트</Text>
                </View>

                {/* 타일 4개 (모바일: 2x2 그리드, 데스크톱: 한 줄) */}
                <View
                  style={[
                    styles.tilesRow,
                    {
                      paddingHorizontal: SIDE_PAD,
                      columnGap: TILE_GAP,
                      rowGap: isMobile ? TILE_GAP : 0,
                      flexWrap: isMobile ? 'wrap' : 'nowrap',
                    },
                  ]}
                >
                  {stats.map(s => (
                    <StatTile key={s.label} style={{ width: tileWidth }} {...s} />
                  ))}
                </View>
              </View>
            </ScrollView>

            {/* PAGE 2 — 일별 소음 그래프 */}
            <ScrollView
              style={[styles.page, { width: screenWidth }]}
              contentContainerStyle={[
                styles.pageContent,
                { paddingBottom: Math.max(32, insets.bottom + 32) },
              ]}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled={true}
            >
              <View style={[styles.centerWrap, { width: contentWidth }]}>
                <DailyNoiseSection
                  contentWidth={contentWidth}
                  series={dailySeries}
                  loading={isLoading && !dailySeries}
                  error={chartError}
                />
              </View>
            </ScrollView>

            {/* PAGE 3 — 소리 유형 분석 (Top3 + 파이) */}
            <ScrollView
              style={[styles.page, { width: screenWidth }]}
              contentContainerStyle={[
                styles.pageContent,
                { paddingBottom: Math.max(32, insets.bottom + 32) },
              ]}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled={true}
            >
              <View style={[styles.centerWrap, { width: contentWidth }]}>
                <NoiseTypeSection
                  data={weeklyNoiseType}
                  isLoading={isLoading && !weeklyNoiseType}
                  error={errorMap.weeklyNoiseType}
                  contentWidth={contentWidth}
                />
              </View>
            </ScrollView>
          </ScrollView>

          {/* ◀ / ▶ 플로팅 버튼 (페이지 전환) - 모바일에서는 숨김 */}
          {!isMobile && page > 0 && (
            <View
              pointerEvents="box-none"
              style={[styles.navFloatWrap, { left: navSideMargin, right: undefined }]}
            >
              <Pressable
                onPress={() => goTo(page - 1)}
                style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.6 }]}
                accessibilityLabel="이전"
              >
                <MaterialCommunityIcons name="chevron-left" size={44} color={COLORS.border} />
              </Pressable>
            </View>
          )}
          {!isMobile && page < 2 && (
            <View
              pointerEvents="box-none"
              style={[styles.navFloatWrap, { right: navSideMargin, left: undefined }]}
            >
              <Pressable
                onPress={() => goTo(page + 1)}
                style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.6 }]}
                accessibilityLabel="다음"
              >
                <MaterialCommunityIcons name="chevron-right" size={44} color={COLORS.border} />
              </Pressable>
            </View>
          )}

          {/* 페이지 인디케이터 (3개) */}
          <View style={styles.dots}>
            <View style={[styles.dot, page === 0 && styles.dotActive]} />
            <View style={[styles.dot, page === 1 && styles.dotActive]} />
            <View style={[styles.dot, page === 2 && styles.dotActive]} />
          </View>
        </>
      )}
    </View>
  );
}

function StatTile({ label, value, unit, style }) {
  const displayValue = value === null || value === undefined || Number.isNaN(value) ? '-' : value;
  return (
    <View style={[styles.tile, style]}>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{label}</Text>
      </View>
      <View style={styles.valueRow}>
        <Text style={styles.valueText}>{displayValue}</Text>
        <Text style={styles.unitText}>{unit}</Text>
      </View>
    </View>
  );
}

/* ---------- 리포트2 섹션 ---------- */
function DailyNoiseSection({ contentWidth, series, loading, error }) {
  const { width } = useWindowDimensions();
  const isMobile = width < 420;

  const metricOptions = useMemo(() => {
    if (!series) {
      return [];
    }
    const options = [];
    if (series.avg) {
      options.push({ key: 'avg', label: '평균 dB' });
    }
    if (series.max) {
      options.push({ key: 'max', label: '최대 dB' });
    }
    if (series.duration) {
      options.push({ key: 'duration', label: '지속 시간(분)' });
    }
    return options;
  }, [series]);

  const [metric, setMetric] = useState(metricOptions[0]?.key || 'avg');

  // ✅ 선택된 포인트 상태 (툴팁용: 좌표 포함)
  const [selectedPoint, setSelectedPoint] = useState(null);
  // selectedPoint: { series: 'my' | 'building', index, value, x, y }

  useEffect(() => {
    if (!metricOptions.length) return;
    if (!metricOptions.some(option => option.key === metric)) {
      setMetric(metricOptions[0].key);
    }
  }, [metricOptions, metric]);

  const activeSeries = series?.[metric];

  const chartWidth = Math.min(contentWidth - SIDE_PAD * 2, 820);
  const chartHeight = 200;
  const paddingH = 2; // 축과 그래프 간격 더 줄임 (x축 값 간격 줄이기)
  const paddingV = 12;

  if (loading && !series) {
    return (
      <View style={{ paddingHorizontal: SIDE_PAD, gap: 8 }}>
        <Text style={styles.sectionTitle}>일별 소음 그래프</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub }]}>
          데이터를 불러오는 중입니다...
        </Text>
      </View>
    );
  }

  if (error && !series) {
    return (
      <View style={{ paddingHorizontal: SIDE_PAD, gap: 8 }}>
        <Text style={styles.sectionTitle}>일별 소음 그래프</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub }]}>
          그래프 데이터를 불러오지 못했습니다.
        </Text>
      </View>
    );
  }

  if (!series || !activeSeries) {
    return (
      <View style={{ paddingHorizontal: SIDE_PAD, gap: 8 }}>
        <Text style={styles.sectionTitle}>일별 소음 그래프</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub }]}>표시할 데이터가 없습니다.</Text>
      </View>
    );
  }

  const myValues = activeSeries.my || [];
  const buildingValues = activeSeries.building || [];
  const numericValues = [...myValues, ...buildingValues].filter(value => typeof value === 'number');

  if (!numericValues.length) {
    return (
      <View style={{ paddingHorizontal: SIDE_PAD, gap: 8 }}>
        <Text style={styles.sectionTitle}>일별 소음 그래프</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub }]}>집계된 값이 없습니다.</Text>
      </View>
    );
  }

  // 🔹 실제 데이터 min/max
  const realMin = Math.min(...numericValues);
  const realMax = Math.max(...numericValues);

  // 🔹 Y축용 min/max를 10단위에 맞춰 스냅
  let yMin = Math.floor(realMin / 10) * 10;
  let yMax = Math.ceil(realMax / 10) * 10;
  if (yMax === yMin) {
    yMax = yMin + 10;
  }
  const span = yMax - yMin;

  // ✅ Y축 눈금: 10 단위로 깔끔하게 (min / mid / max)
  const midRaw = (yMin + yMax) / 2;
  const mid10 = Math.round(midRaw / 10) * 10;
  const rawTicks = [yMin, mid10, yMax];
  const yTicks = Array.from(new Set(rawTicks)).sort((a, b) => a - b);

  const labels = series.dayLabels || [];
  const xStep = myValues.length > 1 ? (chartWidth - paddingH * 2) / (myValues.length - 1) : 0;

  const mapY = value => {
    const h = chartHeight - paddingV * 2;
    const norm = (value - yMin) / span; // 🔹 스냅된 yMin/yMax 기준으로 맵핑
    return chartHeight - paddingV - norm * h;
  };

  const pointsMy = myValues.map((value, index) => {
    if (typeof value !== 'number') return null;
    return {
      x: paddingH + xStep * index,
      y: mapY(value),
    };
  });

  const pointsBuilding = buildingValues.map((value, index) => {
    if (typeof value !== 'number') return null;
    return {
      x: paddingH + xStep * index,
      y: mapY(value),
    };
  });

  const lineSegments = points =>
    points
      .map((point, index) => {
        const nextPoint = points[index + 1];
        if (!point || !nextPoint) return null;
        return { point, nextPoint, index };
      })
      .filter(Boolean);

  // ✅ 선분: 중점(anchor=center) 기준 회전
  const LineSeg = ({ a, b, color }) => {
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return (
      <View
        style={{
          position: 'absolute',
          left: midX - len / 2,
          top: midY - 1,
          width: len,
          height: 2,
          backgroundColor: color,
          transform: [{ rotate: `${angle}deg` }],
          borderRadius: 2,
        }}
      />
    );
  };

  // ✅ 툴팁 단위 (수치 + 단위만)
  const unitLabel = metric === 'duration' ? '분' : 'dB';

  // ✅ 포인트 근처 툴팁
  const renderTooltip = () => {
    if (!selectedPoint) return null;

    const tooltipWidth = 90;
    const tooltipHeight = 32;
    const margin = 8;

    const px = selectedPoint.x;
    const py = selectedPoint.y;

    let top = py - tooltipHeight - margin;
    if (top < 4) {
      top = py + margin;
    }

    let left = px - tooltipWidth / 2;
    if (left < 0) left = 0;
    if (left + tooltipWidth > chartWidth) {
      left = chartWidth - tooltipWidth;
    }

    return (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left,
          top,
          width: tooltipWidth,
          height: tooltipHeight,
          borderRadius: 10,
          backgroundColor: '#FFFFFFEE',
          borderWidth: 1,
          borderColor: COLORS.border,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 6,
          shadowColor: '#000',
          shadowOpacity: 0.12,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 2 },
        }}
      >
        <Text
          style={{
            fontSize: 14,
            fontWeight: '700',
            color: COLORS.text,
          }}
        >
          {selectedPoint.value}
          {unitLabel && ` ${unitLabel}`}
        </Text>
      </View>
    );
  };

  return (
    // ✅ 바깥 영역 터치 시 선택 해제
    <Pressable onPress={() => setSelectedPoint(null)} style={{ paddingHorizontal: SIDE_PAD }}>
      <View style={{ gap: 12 }}>
        {/* 타이틀/서브타이틀 */}
        <Text style={styles.sectionTitle}>일별 소음 그래프</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub, marginTop: -2 }]}>
          지난 주 우리 집의 일별 소리를 확인하고, 다른 세대와 비교해보세요.
        </Text>

        {/* 세그먼트 탭 */}
        <View
          style={{
            marginTop: 4,
            alignSelf: 'center',
            paddingHorizontal: isMobile ? SIDE_PAD : 0,
          }}
        >
          <TogglePillGroup
            options={metricOptions.map(opt => ({ label: opt.label, value: opt.key }))}
            value={metric}
            onValueChange={value => {
              setMetric(value);
              setSelectedPoint(null);
            }}
            size="sm"
            fullWidth={true}
            activeColor="#FFFFFF"
            activeTextColor={COLORS.border}
            inactiveColor="#FFFFFF"
            inactiveBackgroundColor="#EBEAE9"
            containerColor="#EBEAE9"
            style={{ alignSelf: 'center', minWidth: isMobile ? 320 : 400 }}
          />
        </View>

        {/* 범례 */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 20,
            marginTop: 4,
            alignSelf: 'center', // 차트와 중앙 정렬
          }}
        >
          <Legend color={COLORS.brand} label="우리 집" />
          <Legend color={COLORS.blue} label="다른 세대" />
        </View>

        {/* 차트 영역 */}
        <View
          style={{
            marginTop: 8,
            alignSelf: 'center',
            marginHorizontal: isMobile ? 0 : 12,
            paddingLeft: 30, // Y축 라벨을 위한 왼쪽 여백
            paddingRight: 8, // 오른쪽 여백 추가
          }}
        >
          <Pressable
            onPress={() => setSelectedPoint(null)}
            style={{
              height: chartHeight,
              width: chartWidth,
            }}
          >
            {/* ✅ Y축 눈금 & 가이드라인 (10의 자리 단위로 표시) */}
            {yTicks.map((v, idx) => {
              const y = mapY(v);
              return (
                <View
                  key={`yt-${idx}`}
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: y,
                  }}
                >
                  {/* 가로 라인 */}
                  <View
                    style={{
                      position: 'absolute',
                      left: paddingH + 4,
                      right: 0,
                      height: 1,
                      backgroundColor: COLORS.axis,
                      opacity: 0.5,
                    }}
                  />
                  {/* 값 라벨: 그래프 왼쪽 바깥 */}
                  <Text
                    style={{
                      position: 'absolute',
                      left: -26,
                      top: -10,
                      fontSize: 11,
                      color: COLORS.sub,
                      backgroundColor: 'transparent',
                    }}
                  >
                    {v}
                  </Text>
                </View>
              );
            })}

            {/* x축 */}
            <View style={[styles.hLine, { top: chartHeight - 1, left: paddingH + 4, right: 0 }]} />

            {/* 선분 */}
            {lineSegments(pointsMy).map(({ point, nextPoint, index }) => (
              <LineSeg key={`m-${index}`} a={point} b={nextPoint} color={COLORS.brand} />
            ))}
            {lineSegments(pointsBuilding).map(({ point, nextPoint, index }) => (
              <LineSeg key={`b-${index}`} a={point} b={nextPoint} color={COLORS.blue} />
            ))}

            {/* 포인트 (터치 가능) */}
            {[pointsMy, pointsBuilding].map((arr, idxSeries) =>
              arr.map((p, i) => {
                if (!p) return null;
                const seriesKey = idxSeries === 0 ? 'my' : 'building';
                const value = seriesKey === 'my' ? myValues[i] : buildingValues[i];
                const isActive =
                  selectedPoint && selectedPoint.series === seriesKey && selectedPoint.index === i;

                return (
                  <Pressable
                    key={`${idxSeries}-${i}`}
                    onPress={e => {
                      e.stopPropagation?.();
                      setSelectedPoint(prev => {
                        // 같은 포인트 다시 누르면 해제
                        if (prev && prev.series === seriesKey && prev.index === i) {
                          return null;
                        }
                        return {
                          series: seriesKey,
                          index: i,
                          value,
                          x: p.x,
                          y: p.y,
                        };
                      });
                    }}
                    style={{
                      position: 'absolute',
                      left: p.x - 12,
                      top: p.y - 12,
                      width: 24,
                      height: 24,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    hitSlop={4}
                  >
                    <View
                      style={{
                        width: isActive ? 10 : 6,
                        height: isActive ? 10 : 6,
                        borderRadius: 999,
                        backgroundColor: idxSeries === 0 ? COLORS.brand : COLORS.blue,
                        borderWidth: isActive ? 2 : 0,
                        borderColor: '#FFFFFF',
                      }}
                    />
                  </Pressable>
                );
              }),
            )}

            {/* ✅ 포인트 근처 툴팁 */}
            {renderTooltip()}
          </Pressable>

          {/* 요일 pill */}
          {(() => {
            const count = labels.length || myValues.length;
            const pillW = count > 0 ? Math.min(72, Math.max(36, chartWidth / count - 10)) : 60; // 간격 줄임 (20 -> 10)
            const pillH = 28;
            const yTop = 2;

            return (
              <View
                style={{
                  width: chartWidth,
                  height: pillH + yTop,
                  marginTop: 2,
                }}
              >
                {Array.from({ length: count }).map((_, i) => {
                  const baseX = paddingH + xStep * i;
                  const centerX = Number.isFinite(baseX) ? baseX : chartWidth / 2;
                  const labelText = labels[i] || `D${i + 1}`;
                  const displayLabel = isMobile && labelText.length > 0 ? labelText[0] : labelText;
                  return (
                    <View
                      key={`${labels[i] || `D${i + 1}`}-${i}`}
                      style={[
                        styles.dayPill,
                        {
                          position: 'absolute',
                          left: centerX - pillW / 2,
                          top: yTop,
                          width: pillW,
                          height: pillH,
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: COLORS.border,
                          fontWeight: '600',
                          fontSize: 14,
                          textAlign: 'center',
                        }}
                      >
                        {displayLabel}
                      </Text>
                    </View>
                  );
                })}
              </View>
            );
          })()}

          {/* 하단 구분선 */}
          <View
            style={{
              height: 1,
              backgroundColor: COLORS.axis,
              marginTop: 8,
              width: chartWidth,
            }}
          />
        </View>
      </View>
    </Pressable>
  );
}

function Legend({ color, label }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 26, height: 3, borderRadius: 2, backgroundColor: color }} />
      <Text style={{ color: COLORS.sub, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </View>
  );
}

/* ---------- 리포트3: 소리 유형 분석 섹션 ---------- */
function NoiseTypeSection({ data, contentWidth, isLoading, error }) {
  const { top3 = [], total } = data || {};

  // ratio 0~1 또는 0~100 모두 허용
  const norm = r => (r > 1 ? r / 100 : r);
  const items = top3.slice(0, 3).map(d => ({
    ...d,
    ratio: Math.max(0, Math.min(1, norm(d.ratio))),
  }));

  // 선택 상태 (0번 기본 선택)
  const [active, setActive] = React.useState(0);

  // 레이아웃 비율 (왼쪽 카드 폭을 줄여서 이미지처럼)
  const GAP = 16;
  const leftW = Math.min(420, contentWidth * 0.46);
  const rightW = contentWidth - SIDE_PAD * 2 - GAP - leftW;
  const pieSize = Math.min(rightW, 270);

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

  if (isLoading && !items.length) {
    return (
      <View style={{ paddingHorizontal: SIDE_PAD, gap: 8 }}>
        <Text style={styles.sectionTitle}>소리 유형</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub }]}>
          데이터를 불러오는 중입니다...
        </Text>
      </View>
    );
  }

  if (error && !items.length) {
    return (
      <View style={{ paddingHorizontal: SIDE_PAD, gap: 8 }}>
        <Text style={styles.sectionTitle}>소리 유형</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub }]}>
          소리 유형 데이터를 불러오지 못했습니다.
        </Text>
      </View>
    );
  }

  if (!items.length) {
    return (
      <View style={{ paddingHorizontal: SIDE_PAD, gap: 8 }}>
        <Text style={styles.sectionTitle}>소리 유형</Text>
        <Text style={[styles.summaryText, { color: COLORS.sub }]}>
          표시할 소리 유형이 없습니다.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ paddingHorizontal: SIDE_PAD, gap: 10 }}>
      <Text style={styles.sectionTitle}>소리 유형</Text>
      <Text style={[styles.summaryText, { color: COLORS.sub, marginTop: -2 }]}>
        우리 집에서 저번 주에 난 소리 유형 TOP 3를 확인하실 수 있어요.
      </Text>

      <View style={{ flexDirection: 'row', gap: GAP, alignItems: 'center' }}>
        {/* LEFT: 카드 리스트 */}
        <View style={{ width: leftW, gap: 10 }}>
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
                  style={[styles.noiseItemLabel, isActive && { color: COLORS.brand }]}
                  numberOfLines={1}
                >
                  {it.label}
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
                  <Text style={[styles.noiseItemPct, isActive && { transform: [{ scale: 1.04 }] }]}>
                    {Math.round(it.ratio * 100)}
                  </Text>
                  <Text style={styles.noiseItemPctUnit}>%</Text>
                </View>
              </Pressable>
            );
          })}

          {Number.isFinite(total) && (
            <Text style={{ color: COLORS.sub, marginTop: 2, fontSize: 14 }}>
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
            onSelect={i => setActive(i)}
          />
        </View>
      </View>

      <View style={{ height: 1, backgroundColor: COLORS.axis, marginTop: 6 }} />
    </View>
  );
}

/* ----- 파이(도넛) 컴포넌트: react-native-svg 사용 ----- */
function DonutPie({ size, rOuter, rInner, arcs, activeIndex = 0, onSelect }) {
  // ✅ 네이티브에 SVG 뷰 매니저가 없으면, 안전하게 텍스트 카드만 렌더
  if (!hasRNSVGCircle) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: COLORS.axis,
          backgroundColor: '#FAF4EF',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
      >
        <Text
          style={{
            textAlign: 'center',
            color: COLORS.sub,
            fontSize: 16,
            lineHeight: 22,
          }}
        >
          현재 실행 중인 앱 환경에서는{'\n'}
          차트 모듈을 사용할 수 없어요.{'\n\n'}
          소리 유형 TOP3는 왼쪽 카드에서{'\n'}
          텍스트로 확인해주세요.
        </Text>
      </View>
    );
  }

  // SVG 패딩(조각을 바깥으로 살짝 내보낼 때 잘림 방지)
  const PAD = 10;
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
        const explode = i === activeIndex ? 11 : 4;
        const dx = explode * Math.cos((Math.PI / 180) * mid);
        const dy = explode * Math.sin((Math.PI / 180) * mid);

        return (
          <G key={i} transform={`translate(${dx}, ${dy})`} onPress={() => onSelect?.(i)}>
            <Path
              d={arcPath(seg.start, seg.end)}
              fill={seg.color}
              stroke={i === activeIndex ? '#EADFD5' : '#F2EAE2'}
              strokeWidth={i === activeIndex ? 4 : 3}
            />
          </G>
        );
      })}

      {/* 가운데 구멍 + 외곽선 */}
      <Circle cx={cx} cy={cy} r={rInner} fill="#FFFFFF" stroke="#F2EAE2" strokeWidth={5} />
    </Svg>
  );
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },

  // 🔹 처음 로딩 중일 때 중앙 로딩 화면
  initialLoadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SIDE_PAD,
  },
  initialLoadingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.sub,
  },

  // 각 페이지 래퍼 — 헤더에서 조금 떨어져 가운데 쪽 배치
  page: {
    flex: 1,
  },
  pageContent: {
    paddingTop: 32,
    paddingBottom: 32,
    alignItems: 'center',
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
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  infoDivider: {
    width: 28,
    height: 2,
    backgroundColor: COLORS.brand,
    marginTop: 4,
  },
  infoRoom: { fontSize: 24, color: COLORS.text },
  infoRoomStrong: { color: COLORS.brand, fontWeight: '800' },
  infoPeriod: { color: '#777', fontWeight: '500', fontSize: 20 },

  // 요약 영역 (1페이지)
  summaryWrap: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  summaryIcon: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: COLORS.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryHeading: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.brand,
    marginBottom: 6,
  },
  summaryText: { fontSize: 18, lineHeight: 23, color: COLORS.text },

  // 섹션 타이틀 (전체 공용)
  sectionTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.brand,
    marginTop: 4,
    marginBottom: 0,
  },

  // 4개 타일 (1페이지) - 모바일: 2x2 그리드, 데스크톱: 한 줄
  tilesRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap', // 인라인 스타일로 모바일일 때 'wrap'으로 오버라이드
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },
  tile: {
    backgroundColor: COLORS.tileBg,
    borderRadius: 22,
    paddingVertical: 32,
    paddingHorizontal: 18,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  // ⬇️ 데시벨 타일 폰트는 유지
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    marginBottom: 32,
  },
  pillText: { fontSize: 14, color: COLORS.border, fontWeight: '600' },

  valueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, alignSelf: 'flex-end' },
  valueText: { fontSize: 34, fontWeight: '900', color: COLORS.text },
  unitText: { fontSize: 14, color: COLORS.sub, marginBottom: 3 },

  // 좌/우 네비 버튼 — 더 크고, 약간 안쪽으로
  navFloatWrap: {
    position: 'absolute',
    top: '45%',
    transform: [{ translateY: -32 }],
  },
  navBtn: {
    width: 60,
    height: 60,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E1DA',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },

  // 페이지 인디케이터 (3개)
  dots: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 4,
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
    width: 14,
  },

  /* 리포트2: 세그먼트/축 */
  seg: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F3EAE3',
  },
  segActive: {
    backgroundColor: '#EFE6DF',
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  segText: { color: COLORS.sub, fontWeight: '600', fontSize: 15 },
  segTextActive: { color: COLORS.text },

  hLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: COLORS.axis,
  },

  dayPill: {
    paddingVertical: 4,
    paddingHorizontal: 11,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },

  /* 리포트3: 리스트 아이템(왼쪽) */
  noiseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#F7F0EA',
  },
  noiseItemLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    maxWidth: '65%',
  },
  noiseItemPct: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.text,
    lineHeight: 30,
  },
  noiseItemPctUnit: {
    fontSize: 13,
    color: COLORS.text,
    opacity: 0.7,
    marginLeft: 1,
  },
  noiseItemActive: {
    backgroundColor: '#FFF7F1',
    borderWidth: 1.5,
    borderColor: COLORS.brand,
    transform: [{ scale: 1.01 }],
  },
});
