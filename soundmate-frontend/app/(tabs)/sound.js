// app/(tabs)/sound.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import React, { useCallback, useMemo, useRef, useState } from 'react';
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
  useWindowDimensions,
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

// ===== 키 생성 =====
const safeKey = (item, idx) =>
  item?.id?.toString?.() ||
  `${item?.startedAt ?? 't'}-${item?.endedAt ?? 'e'}-${item?.maxDb ?? 'm'}-${item?.avgDb ?? 'a'}-${idx ?? 'i'}`;

export default function SoundScreen() {
  const { width } = useWindowDimensions();
  const isMobile = width < 420;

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

  // 서버 범위만 사용
  const fetchNoiseEvents = useCallback(async () => {
    if (!roomId) {
      setNoiseEvents([]);
      return;
    }

    try {
      setIsLoading(true);
      setErr('');

      const nowKst = dayjs();
      const startKst = nowKst.subtract(timeFilter, 'hour');

      setFromText(startKst.format('HH:mm'));
      setToText(nowKst.format('HH:mm'));

      const startKstISO = startKst.format();
      const endKstISO = nowKst.add(1, 'second').format();

      const raw = await getNoiseEvents(roomId, startKstISO, endKstISO);
      const events = Array.isArray(raw) ? raw : [];

      setNoiseEvents(events);
    } catch (error) {
      setErr('소리 이벤트를 불러오는데 실패했습니다.');
      setNoiseEvents([]);
      Alert.alert('오류', '소리 이벤트를 불러오는데 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [roomId, timeFilter]);

  const selectedFilterLabel =
    TIME_FILTER_OPTIONS.find(opt => opt.value === timeFilter)?.label || '1시간 전';

  // 홈에서 진입할 때마다 상태 초기화 및 데이터 새로고침
  useFocusEffect(
    useCallback(() => {
      // 상태 초기화
      setTimeFilter(1);
      setExpanded({});
      setShowTimeFilter(false);
      setShowToTop(false);
      setErr('');

      // 스크롤 위치 초기화
      if (listRef.current) {
        listRef.current.scrollToOffset({ offset: 0, animated: false });
      }

      // timeFilter가 1로 초기화된 후 데이터 새로고침을 위해
      // 별도로 1시간 필터로 데이터를 불러옴
      if (roomId) {
        const refreshData = async () => {
          try {
            setIsLoading(true);
            setErr('');

            const nowKst = dayjs();
            const startKst = nowKst.subtract(1, 'hour');

            setFromText(startKst.format('HH:mm'));
            setToText(nowKst.format('HH:mm'));

            const startKstISO = startKst.format();
            const endKstISO = nowKst.add(1, 'second').format();

            const raw = await getNoiseEvents(roomId, startKstISO, endKstISO);
            const events = Array.isArray(raw) ? raw : [];

            setNoiseEvents(events);
          } catch (error) {
            setErr('소리 이벤트를 불러오는데 실패했습니다.');
            setNoiseEvents([]);
          } finally {
            setIsLoading(false);
          }
        };
        refreshData();
      }
    }, [roomId]),
  );

  const formatTime = dateString => {
    const d = dayjs.tz(dateString, 'Asia/Seoul');
    return d.isValid() ? d.format('HH:mm') : '--:--';
  };

  const formatDb = db => {
    if (db === null || db === undefined) return '--';
    return Math.round(db);
  };

  const formatDateLabel = isoDate => {
    const d = dayjs.tz(isoDate, 'Asia/Seoul');
    return d.isValid() ? d.format('M월 D일 (dd)') : '';
  };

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

  const handleScroll = e => {
    const y = e?.nativeEvent?.contentOffset?.y ?? 0;
    if (!showToTop && y > TO_TOP_THRESHOLD) setShowToTop(true);
    else if (showToTop && y <= TO_TOP_THRESHOLD) setShowToTop(false);
  };

  const scrollToTop = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const decoratedData = useMemo(() => {
    const events = Array.isArray(noiseEvents) ? noiseEvents : [];

    const out = [];
    let currentDate = null;
    events.forEach(ev => {
      const d = dayjs.tz(ev.startedAt, 'Asia/Seoul').format('YYYY-MM-DD');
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
          !isMobile ? (
            <NavBar
              title={navTitle}
              showBottomBorder={false}
              textColor="#242424"
              iconColor="#242424"
              bgColor="transparent"
              myRoomId={roomId ?? undefined}
            />
          ) : null
        }
      />

      {/* 상단 기준시각 바 */}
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

      {/* 드롭다운 */}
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

      {/* 에러/로딩 */}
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

      {/* CONTENT */}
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
          contentContainerStyle={[styles.body, isMobile && styles.bodyMobile]}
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
            const hasChips = Array.isArray(item.chips) && item.chips.length > 0;

            return (
              <ListCard
                accentColor={COLORS.primary}
                bgColor="#FFFFFF"
                borderColor={COLORS.border} // 열려 있어도 테두리는 그대로
                style={styles.cardWrap}
                reduceMobilePadding={true}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    {/* 상단 정보 (시간 / 평균 / 최대) */}
                    <View style={styles.inline}>
                      <View
                        style={[
                          styles.filledPill,
                          { marginRight: 8 },
                          isMobile && styles.filledPillMobile,
                        ]}
                      >
                        <Text style={styles.filledPillText}>시간</Text>
                      </View>
                      <Text style={[styles.mainNum, isMobile && styles.mainNumMobile]}>
                        {formatTime(item.startedAt)}
                      </Text>

                      <View
                        style={[
                          styles.filledPill,
                          { marginLeft: isMobile ? 8 : 18, marginRight: 8 },
                          isMobile && styles.filledPillMobile,
                        ]}
                      >
                        <Text style={styles.filledPillText}>평균</Text>
                      </View>
                      <Text style={[styles.mainNum, isMobile && styles.mainNumMobile]}>
                        {formatDb(item.avgDb)}
                      </Text>
                      <Text style={[styles.mainUnit, isMobile && styles.mainUnitMobile]}>dB</Text>

                      <View
                        style={[
                          styles.filledPill,
                          { marginLeft: isMobile ? 8 : 18, marginRight: 8 },
                          isMobile && styles.filledPillMobile,
                        ]}
                      >
                        <Text style={styles.filledPillText}>최대</Text>
                      </View>
                      <Text style={[styles.mainNum, isMobile && styles.mainNumMobile]}>
                        {formatDb(item.maxDb)}
                      </Text>
                      <Text style={[styles.mainUnit, isMobile && styles.mainUnitMobile]}>dB</Text>
                    </View>

                    {/* 🔥 펼치면: 아래에 한 줄로 라벨 + 모든 소음 종류 나열 */}
                    {isOpen &&
                      (hasChips ? (
                        <View style={{ marginTop: 10 }}>
                          <View style={[styles.inline, { flexWrap: 'wrap' }]}>
                            <View style={[styles.filledPill, { marginRight: 12 }]}>
                              <Text style={styles.filledPillText}>예상 소음 종류</Text>
                            </View>

                            {item.chips.map((chip, idx) => (
                              <Text
                                key={`${k}-chip-${idx}`}
                                style={[
                                  styles.noiseTypeText,
                                  isMobile && styles.noiseTypeTextMobile,
                                  idx > 0 && { marginLeft: 12 },
                                ]}
                              >
                                {chip.text} {chip.percent}%
                              </Text>
                            ))}
                          </View>
                        </View>
                      ) : (
                        <View style={{ marginTop: 10 }}>
                          <Text style={{ color: COLORS.sub, fontSize: 14 }}>소음 정보 없음</Text>
                        </View>
                      ))}
                  </View>

                  {/* 우측: chevron (가장 오른쪽) */}
                  {hasChips && (
                    <Pressable
                      onPress={() => toggleExpand(k)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={isOpen ? '접기' : '펼치기'}
                    >
                      <MaterialCommunityIcons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={24}
                        color={COLORS.sub}
                      />
                    </Pressable>
                  )}
                </View>
              </ListCard>
            );
          }}
        />
      ) : (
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
      )}

      {showToTop && (
        <Pressable onPress={scrollToTop} style={styles.toTopBtn} hitSlop={10}>
          <MaterialCommunityIcons name="arrow-up" size={50} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

/* ============ styles ============ */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF', position: 'relative' },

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

  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.08)',
    zIndex: 999,
    elevation: 10,
  },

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
  bodyMobile: {
    paddingHorizontal: 12, // 모바일에서 좌우 여백 줄여서 카드 너비 확대
  },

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

  // sting.js 스타일 pill (시간/평균/최대/예상 소음 종류 공통)
  filledPill: {
    backgroundColor: 'transparent',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  filledPillMobile: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  filledPillText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },

  mainNum: { fontSize: 26, fontWeight: '700', color: COLORS.text },
  mainNumMobile: { fontSize: 18 },
  mainUnit: { fontSize: 18, color: COLORS.text, marginLeft: 2 },
  mainUnitMobile: { fontSize: 12 },

  noiseTypeText: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.text,
  },
  noiseTypeTextMobile: { fontSize: 14 },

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
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  typeBtnText: { fontSize: 16, color: '#8B8B8B', marginRight: 6 },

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
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
});
