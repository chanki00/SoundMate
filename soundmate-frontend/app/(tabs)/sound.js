// app/(tabs)/sound.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import ListCard from '../../components/ListCard';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { Text } from '../../components/Themed';
import { getNoiseEvents } from '../../src/api/sound';
import useUnitStore from '../../src/store/unitStore';
import { getRoomDisplayLabel } from '../../src/utils/room';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.tz.setDefault('Asia/Seoul');
dayjs.locale('ko');

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const COLORS = {
  text: '#1A1A1A',
  sub: '#8B8B8B',
  primary: '#F77735',
  border: '#EAEAEA',
  chipOutline: '#E48E57',
  btnBg: '#F2F2F2',
  bg: '#FFFDFB',
};

const TIME_FILTER_OPTIONS = [
  { label: '1시간 전', value: 1 },
  { label: '3시간 전', value: 3 },
  { label: '6시간 전', value: 6 },
  { label: '12시간 전', value: 12 },
  { label: '24시간 전', value: 24 },
];

// ===== 타임존 안전 파싱 유틸 =====
const hasTZ = s => typeof s === 'string' && /(?:Z|[+\-]\d{2}:\d{2})$/.test(s);
const toUtc = s => {
  if (!s) return dayjs.invalid();
  // 오프셋 있으면 그대로 파싱→UTC, 없으면 KST로 가정→UTC
  return hasTZ(s) ? dayjs(s).utc() : dayjs.tz(s, 'Asia/Seoul').utc();
};
const toLocalKst = s => {
  if (!s) return dayjs.invalid();
  // 오프셋 있으면 해당 타임존→KST, 없으면 KST로 가정
  return hasTZ(s) ? dayjs(s).tz('Asia/Seoul') : dayjs.tz(s, 'Asia/Seoul');
};

// ===== 키 생성 =====
const safeKey = (item, idx) =>
  item?.id?.toString?.() ||
  `${item?.startedAt ?? 't'}-${item?.endedAt ?? 'e'}-${item?.maxDb ?? 'm'}-${item?.avgDb ?? 'a'}-${idx ?? 'i'}`;

export default function SoundScreen() {
  const [noiseEvents, setNoiseEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [timeFilter, setTimeFilter] = useState(1);
  const [showTimeFilter, setShowTimeFilter] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [err, setErr] = useState('');
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const listRef = useRef(null);
  const [showToTop, setShowToTop] = useState(false);
  const TO_TOP_THRESHOLD = 220;
  const filterBtnRef = useRef(null);
  const [ddPos, setDdPos] = useState({ top: 0, left: 0, width: 260 });
  const unitInfo = useUnitStore(state => state.unitInfo);
  const roomId = unitInfo?.roomId ?? null;
  const navTitle = getRoomDisplayLabel(unitInfo);
  const isRoomRegistered = Boolean(roomId);
  const toggleExpand = id => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };
  const fetchNoiseEvents = useCallback(async () => {
    if (!roomId) {
      setNoiseEvents([]);
      return;
    }

    try {
      setIsLoading(true);
      setErr('');

      const nowKst = dayjs(); // 현재 시각 (KST)
      const startKst = nowKst.subtract(timeFilter, 'hour');

      setFromText(startKst.format('HH:mm'));
      setToText(nowKst.format('HH:mm'));

      const startUtcISO = startKst.utc().toISOString();
      const endUtcISO = nowKst.utc().add(1, 'second').toISOString();

      console.log('[sound] params(UTC ISO)', { roomId, start: startUtcISO, end: endUtcISO });

      const raw = await getNoiseEvents(roomId, startUtcISO, endUtcISO);

      const startUtc = dayjs(startUtcISO);
      const endUtc = dayjs(endUtcISO);
      const filteredEvents = (Array.isArray(raw) ? raw : []).filter(ev => {
        const tUtc = toUtc(ev?.startedAt);
        if (!tUtc.isValid()) return false;
        return !tUtc.isBefore(startUtc) && tUtc.isBefore(endUtc);
      });

      setNoiseEvents(filteredEvents);
    } catch (error) {
      console.error('소리 이벤트 조회 실패:', error);
      setErr('소리 이벤트를 불러오는데 실패했습니다.');
      setNoiseEvents([]);
      Alert.alert('오류', '소리 이벤트를 불러오는데 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [roomId, timeFilter]);

  const selectedFilterLabel =
    TIME_FILTER_OPTIONS.find(opt => opt.value === timeFilter)?.label || '1시간 전';

  useEffect(() => {
    fetchNoiseEvents();
  }, [fetchNoiseEvents]);

  const formatTime = dateString => {
    const d = toLocalKst(dateString);
    return d.isValid() ? d.format('HH:mm') : '--:--';
  };
  const formatDb = db => {
    if (db === null || db === undefined) return '--';
    return Math.round(db);
  };
  const formatDateLabel = isoDate => {
    const d = toLocalKst(isoDate);
    return d.isValid() ? d.format('M월 D일 (dd)') : '';
  };

  // 드롭다운 열기
  const openDropdown = () => {
    const winW = Dimensions.get('window').width;
    const PANEL_MIN = 220;
    const PANEL_MAX = 360;

    filterBtnRef.current?.measureInWindow((x, y, w, h) => {
      const panelWidth = Math.min(PANEL_MAX, Math.max(PANEL_MIN, w + 40));
      let left = x;
      if (left + panelWidth + 12 > winW) left = winW - panelWidth - 12;
      if (left < 12) left = 12;

      const DROP_OFFSET_Y = 22;
      setDdPos({ top: y + h + DROP_OFFSET_Y, left, width: panelWidth });
      setShowTimeFilter(true);
    });
  };
  const closeDropdown = () => setShowTimeFilter(false);

  // 스크롤 이벤트: 우하단 "맨위로" 버튼 표시/숨김
  const handleScroll = e => {
    const y = e?.nativeEvent?.contentOffset?.y ?? 0;
    if (!showToTop && y > TO_TOP_THRESHOLD) setShowToTop(true);
    else if (showToTop && y <= TO_TOP_THRESHOLD) setShowToTop(false);
  };
  const scrollToTop = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  // 날짜 구분 아이템 삽입 (KST 기준)
  const decoratedData = useMemo(() => {
    if (!Array.isArray(noiseEvents) || noiseEvents.length === 0) return [];
    // 정렬이 필요하면 아래 주석 해제
    // const sorted = [...noiseEvents].sort((a, b) => toLocalKst(b.startedAt).valueOf() - toLocalKst(a.startedAt).valueOf());
    const sorted = noiseEvents;

    const out = [];
    let currentDate = null;
    sorted.forEach(ev => {
      const d = toLocalKst(ev.startedAt).format('YYYY-MM-DD');
      if (d !== currentDate) {
        currentDate = d;
        out.push({ _type: 'date', date: d });
      }
      out.push(ev);
    });
    return out;
  }, [noiseEvents]);
  const hasEvents = decoratedData.length > 0;

  return (
    <View style={styles.screen}>
      <PageHeader
        title="내 소리 이벤트"
        subtitle="우리 집에서 발생한 소리 이벤트를 확인해보세요."
        showBack={true}
        rightSlot={
          <NavBar
            title={navTitle}
            showBottomBorder={false}
            textColor="#242424"
            iconColor="#242424"
            bgColor="transparent"
            myRoomId={roomId ?? undefined}
          />
        }
      />

      {/* 상단 바: 기준시각 + 새로고침 + 시간범위 선택 */}
      <View style={styles.centerTime}>
        <MaterialCommunityIcons
          name="clock-time-four-outline"
          size={26}
          color={COLORS.sub}
          style={{ marginRight: 8 }}
        />
        <Text style={styles.timeLabel}>기준 시각</Text>
        <Text style={styles.timeText}>
          &nbsp;{fromText} ~ {toText}
        </Text>

        <Pressable onPress={fetchNoiseEvents} style={styles.headerBtn} hitSlop={8}>
          <MaterialCommunityIcons name="refresh" size={20} color={COLORS.sub} />
        </Pressable>

        <Pressable
          ref={filterBtnRef}
          onPress={openDropdown}
          style={[styles.headerBtn, styles.filterBtn]}
          hitSlop={8}
        >
          <Text style={styles.headerBtnText}>{selectedFilterLabel}</Text>
          <MaterialCommunityIcons name="chevron-down" size={18} color={COLORS.sub} />
        </Pressable>
      </View>

      {/* 시간 필터 드롭다운 */}
      {showTimeFilter && (
        <>
          <Pressable style={styles.backdrop} onPress={closeDropdown} />
          <View
            style={[
              styles.dropdownOverlay,
              { top: ddPos.top, left: ddPos.left, width: ddPos.width },
            ]}
          >
            {TIME_FILTER_OPTIONS.map(option => (
              <Pressable
                key={option.value}
                style={[
                  styles.filterOption,
                  timeFilter === option.value && styles.filterOptionActive,
                ]}
                onPress={() => {
                  setTimeFilter(option.value);
                  closeDropdown();
                }}
              >
                <Text
                  style={[
                    styles.filterOptionText,
                    timeFilter === option.value && styles.filterOptionTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {!!err && (
        <View style={{ paddingTop: 8, alignItems: 'center' }}>
          <Text style={{ color: 'crimson' }}>{err}</Text>
        </View>
      )}
      {isLoading && (
        <View style={{ paddingTop: 12, alignItems: 'center' }}>
          <ActivityIndicator />
        </View>
      )}

      {/* 메인 콘텐츠 */}
      {!isRoomRegistered ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>세대 정보가 없습니다. 먼저 세대를 등록해주세요.</Text>
        </View>
      ) : isLoading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>로딩 중...</Text>
        </View>
      ) : hasEvents ? (
        <FlatList
          ref={listRef}
          data={decoratedData}
          keyExtractor={(item, index) =>
            item?._type === 'date' ? `date-${item.date}` : safeKey(item, index)
          }
          extraData={expanded}
          style={styles.list}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={true}
          removeClippedSubviews={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          renderItem={({ item, index }) => {
            if (item?._type === 'date') {
              const label = formatDateLabel(item.date);
              return (
                <View style={styles.dateDividerWrap}>
                  <View style={styles.dateDividerLine} />
                  <View style={styles.dateChip}>
                    <Text style={styles.dateChipText}>{label}</Text>
                  </View>
                  <View style={styles.dateDividerLine} />
                </View>
              );
            }

            const k = safeKey(item, index);
            const isOpen = !!expanded[k];

            return (
              <ListCard
                accentColor={COLORS.primary}
                bgColor="#FFFFFF"
                borderColor={isOpen ? COLORS.primary : COLORS.border}
                style={styles.cardWrap}
              >
                <View style={styles.cardTop}>
                  {/* 좌측 정보 */}
                  <View style={{ flex: 1 }}>
                    <View style={styles.inline}>
                      <View style={[styles.filledPill, { marginRight: 8 }]}>
                        <Text style={styles.filledPillText}>시간</Text>
                      </View>
                      <Text allowFontScaling={false} style={styles.mainNum}>
                        {formatTime(item.startedAt)}
                      </Text>

                      <View style={[styles.filledPill, { marginLeft: 18, marginRight: 8 }]}>
                        <Text style={styles.filledPillText}>평균</Text>
                      </View>
                      <Text allowFontScaling={false} style={styles.mainNum}>
                        {formatDb(item.avgDb)}
                      </Text>
                      <Text style={styles.mainUnit}>dB</Text>

                      <View style={[styles.filledPill, { marginLeft: 18, marginRight: 8 }]}>
                        <Text style={styles.filledPillText}>최대</Text>
                      </View>
                      <Text allowFontScaling={false} style={styles.mainNum}>
                        {formatDb(item.maxDb)}
                      </Text>
                      <Text style={styles.mainUnit}>dB</Text>
                    </View>

                    {/* 펼침 칩 */}
                    {isOpen && item.chips && item.chips.length > 0 && (
                      <View style={[styles.inline, { marginTop: 10, flexWrap: 'wrap' }]}>
                        {item.chips.map((chip, idx) => (
                          <View
                            key={`${k}-chip-${idx}`}
                            style={[styles.outlinedChip, idx > 0 && { marginLeft: 8 }]}
                          >
                            <Text style={styles.outlinedChipText}>
                              {chip.text} {chip.percent}%
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>

                  {/* 우측: 고정 위치 토글 */}
                  <Pressable
                    style={styles.typeBtn}
                    onPress={() => toggleExpand(k)}
                    hitSlop={8}
                    disabled={!item.chips || item.chips.length === 0}
                    accessibilityRole="button"
                    accessibilityLabel="소리 종류 확인"
                  >
                    <Text
                      style={[
                        styles.typeBtnText,
                        (!item.chips || item.chips.length === 0) && { color: COLORS.sub },
                      ]}
                    >
                      {item.chips && item.chips.length > 0 ? '소리 종류 확인' : '소리 정보 없음'}
                    </Text>
                    <MaterialCommunityIcons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={22}
                      color={COLORS.sub}
                    />
                  </Pressable>
                </View>
              </ListCard>
            );
          }}
        />
      ) : !isLoading ? (
        <View style={[styles.listContainer, { flex: 1 }]}>
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="volume-off"
              size={88}
              color="#BFBFBF"
              style={styles.emptyIcon}
            />
            <Text style={styles.emptyText}>발생한 소리 이벤트가 없습니다.</Text>
          </View>
        </View>
      ) : null}

      {/* 우하단 맨위로 버튼 */}
      {showToTop && (
        <Pressable
          onPress={scrollToTop}
          style={styles.toTopBtn}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="맨 위로 이동"
        >
          <MaterialCommunityIcons name="arrow-up" size={50} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

/* ============ styles ============ */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg, position: 'relative' },

  centerTime: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    marginBottom: 8,
  },
  timeLabel: { color: COLORS.sub, fontSize: 18, fontWeight: '600', marginRight: 4 },
  timeText: { color: COLORS.text, fontSize: 20, fontWeight: '700' },

  headerBtn: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerBtnText: { color: COLORS.sub, fontSize: 14 },

  filterBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },

  // 백드롭
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.08)',
    zIndex: 999,
    elevation: 10,
  },

  // 드롭다운 패널(버튼 바로 아래)
  dropdownOverlay: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFBFBF',
    borderRadius: 12,
    overflow: 'hidden',
    zIndex: 1000,
    elevation: 11,
  },

  list: { flex: 1, alignSelf: 'stretch' },

  body: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24 },

  // 날짜 구분선 + 칩
  dateDividerWrap: {
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 2,
  },
  dateDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EDEDED',
  },
  dateChip: {
    marginHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#EEE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dateChipText: {
    fontSize: 12,
    color: COLORS.sub,
    fontWeight: '600',
  },

  cardWrap: {
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
    borderRadius: 22,
    marginVertical: 8,
    flexShrink: 0,
  },

  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },

  inline: { flexDirection: 'row', alignItems: 'center' },

  filledPill: {
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  filledPillText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },

  mainNum: { fontSize: 26, fontWeight: '700', color: COLORS.text },
  mainUnit: { fontSize: 18, color: COLORS.text, marginLeft: 2 },

  outlinedChip: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.chipOutline,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  outlinedChipText: { fontSize: 14, color: COLORS.chipOutline, fontWeight: '600' },

  typeBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: COLORS.btnBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  typeBtnText: { fontSize: 14, color: COLORS.text, marginRight: 6 },

  filterOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  filterOptionActive: { backgroundColor: '#FCF5EF' },
  filterOptionText: { fontSize: 14, color: '#242424' },
  filterOptionTextActive: { color: COLORS.primary, fontWeight: '600' },

  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  emptyText: { fontSize: 16, color: COLORS.sub },

    listContainer: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 40,             
    paddingBottom: 300, 
  },
  emptyIcon: {
    marginBottom: 12,
  },


  // 우하단 플로팅 "맨위로" 버튼
  toTopBtn: {
    position: 'absolute',
    right: 18,
    bottom: 22,
    width: 100,
    height: 100,
    borderRadius: 99,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    // iOS shadow
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    // Android elevation
    elevation: 6,
  },
});
