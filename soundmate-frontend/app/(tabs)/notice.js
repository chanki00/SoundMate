import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import ListCard from '../../components/ListCard';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { Text } from '../../components/Themed';
import { getNotices } from '../../src/api/notice';
import useUnitStore from '../../src/store/unitStore';
import { getRoomDisplayLabel } from '../../src/utils/room';

// ... (기존 레벨 상수 및 유틸 함수들은 동일하므로 생략) ...
// 기존 levelMap, normalizeLevelKey, pad, dateToStr, strToDate, startOfDayMs, endOfDayMs,
// trimTime, formatTimeRange, formatDateRangeText, endDateStrOrSelf, isRangeOverlap, isEventEnded 코드는 그대로 사용하세요.

const levelMap = {
  VERY_HIGH: { label: '매우 높음', color: '#E53935' },
  HIGH: { label: '높음', color: '#FB8C00' },
  NORMAL: { label: '보통', color: '#43A047' },
  DEFAULT: { label: '정보 없음', color: '#6B6B6B' },
};
const LEVEL_KEYS = ['VERY_HIGH', 'HIGH', 'NORMAL'];

// 유틸 (필요한 부분만 남김, 기존 코드 상단의 유틸 함수들 그대로 유지)
const normalizeLevelKey = val => (val || '').toUpperCase();
const pad = n => `${n}`.padStart(2, '0');
const dateToStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const strToDate = s => {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(v => parseInt(v, 10));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};
const startOfDayMs = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const endOfDayMs = d =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
const trimTime = time => (time ? time.slice(0, 5) : null);
const formatTimeRange = (startTime, endTime) => {
  const s = trimTime(startTime);
  const e = trimTime(endTime);
  if (s && e) return `${s} ~ ${e}`;
  if (s || e) return s || e;
  return '시간 정보 없음';
};
const formatDateRangeText = (startDateStr, endDateStr) => {
  if (startDateStr && endDateStr)
    return startDateStr === endDateStr ? startDateStr : `${startDateStr} ~ ${endDateStr}`;
  if (startDateStr || endDateStr) return startDateStr || endDateStr;
  return '날짜 정보 없음';
};
const endDateStrOrSelf = (startStr, endStr) => endStr || startStr;
const isRangeOverlap = (selStart, selEnd, noticeStartStr, noticeEndStr) => {
  if (!selStart && !selEnd) return true;
  const ns = strToDate(noticeStartStr);
  const ne = strToDate(endDateStrOrSelf(noticeStartStr, noticeEndStr));
  if (!ns && !ne) return false;
  const noticeStart = ns ? startOfDayMs(ns) : -Infinity;
  const noticeEnd = ne ? endOfDayMs(ne) : Infinity;
  let s = selStart ? startOfDayMs(selStart) : selEnd ? startOfDayMs(selEnd) : -Infinity;
  let e = selEnd ? endOfDayMs(selEnd) : selStart ? endOfDayMs(selStart) : Infinity;
  if (isFinite(s) && isFinite(e) && s > e) [s, e] = [e, s];
  return s <= noticeEnd && e >= noticeStart;
};

export default function NoticeScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const isMobile = width < 420;
  const TAB_BAR_HEIGHT = 65;

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const unitInfo = useUnitStore(state => state.unitInfo);
  const roomId = unitInfo?.roomId ?? null;
  const navTitle = getRoomDisplayLabel(unitInfo);
  const isRoomRegistered = Boolean(roomId);

  // 필터
  const [selectedLevels, setSelectedLevels] = useState([]);
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [selectedQuick, setSelectedQuick] = useState(null);

  // 캘린더 모달
  const [rangeModalOpen, setRangeModalOpen] = useState(false);
  const [tempStart, setTempStart] = useState(null);
  const [tempEnd, setTempEnd] = useState(null);

  const fetchNotices = useCallback(
    async (isRefresh = false) => {
      if (!roomId) {
        setEvents([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const data = await getNotices(roomId);
        const notices = Array.isArray(data)
          ? data
          : data?.data && Array.isArray(data.data)
            ? data.data
            : data?.items && Array.isArray(data.items)
              ? data.items
              : [];
        setEvents(notices);
      } catch (err) {
        setError('공지 정보를 불러오지 못했습니다. 다시 시도해주세요.');
        setEvents([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [roomId],
  );

  // 새로고침 핸들러
  const onRefresh = useCallback(() => {
    fetchNotices(true);
  }, [fetchNotices]);

  useFocusEffect(
    useCallback(() => {
      // 화면 진입 시 초기화
      setSelectedLevels([]);
      setStartDate(null);
      setEndDate(null);
      setSelectedQuick(null);
      setRangeModalOpen(false);
      setTempStart(null);
      setTempEnd(null);
      setError(null);

      fetchNotices();
    }, [fetchNotices]),
  );

  // 정렬 로직 (기존 동일)
  const sortedEvents = useMemo(() => {
    const arr = Array.isArray(events) ? [...events] : [];
    arr.sort((a, b) => {
      const dateA = a.startDate || '';
      const dateB = b.startDate || '';
      if (dateA < dateB) return -1;
      if (dateA > dateB) return 1;
      const timeA = a.startTime || '';
      const timeB = b.startTime || '';
      if (timeA < timeB) return -1;
      if (timeA > timeB) return 1;
      const idA = (a.noticeId ?? a.id ?? '').toString();
      const idB = (b.noticeId ?? b.id ?? '').toString();
      return idA.localeCompare(idB);
    });
    return arr;
  }, [events]);

  // 필터링 로직 (기존 동일)
  const filteredEvents = useMemo(() => {
    return sortedEvents.filter(item => {
      const passLevel =
        selectedLevels.length === 0 || selectedLevels.includes(normalizeLevelKey(item.noiseLevel));
      const passDate = isRangeOverlap(startDate, endDate, item.startDate, item.endDate);
      return passLevel && passDate;
    });
  }, [sortedEvents, selectedLevels, startDate, endDate]);

  const hasEvents = !loading && filteredEvents.length > 0;

  // ... (toggleLevel, openRangeModal, closeRangeModal, onPickDay, applyRange, applyToday, applyThisWeek, clearFilters, markedDates 기존 동일) ...
  // 기존 함수들 그대로 사용
  const toggleLevel = key => {
    setSelectedLevels(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));
  };
  const openRangeModal = () => {
    setTempStart(startDate);
    setTempEnd(endDate);
    setRangeModalOpen(true);
  };
  const closeRangeModal = () => setRangeModalOpen(false);
  const onPickDay = day => {
    const picked = strToDate(day.dateString);
    setSelectedQuick(null);
    if (!tempStart || (tempStart && tempEnd)) {
      setTempStart(picked);
      setTempEnd(null);
      return;
    }
    if (picked < tempStart) {
      setTempEnd(tempStart);
      setTempStart(picked);
    } else {
      setTempEnd(picked);
    }
  };
  const applyRange = () => {
    setStartDate(tempStart);
    setEndDate(tempEnd);
    setRangeModalOpen(false);
  };
  const applyToday = () => {
    const t = new Date();
    setStartDate(t);
    setEndDate(t);
    setSelectedQuick('today');
  };
  const applyThisWeek = () => {
    const s = new Date();
    const e = new Date();
    e.setDate(e.getDate() + 7);
    setStartDate(s);
    setEndDate(e);
    setSelectedQuick('week');
  };
  const clearFilters = () => {
    setSelectedLevels([]);
    setStartDate(null);
    setEndDate(null);
    setSelectedQuick(null);
  };
  const markedDates = useMemo(() => {
    const marks = {};
    if (tempStart) {
      const s = dateToStr(tempStart);
      marks[s] = { startingDay: true, color: '#F77735', textColor: '#FFFFFF' };
      if (tempEnd) {
        let d = new Date(tempStart);
        while (d <= tempEnd) {
          const key = dateToStr(d);
          marks[key] = { ...(marks[key] || {}), color: '#FFE9DA', textColor: '#242424' };
          d.setDate(d.getDate() + 1);
        }
        const e = dateToStr(tempEnd);
        marks[e] = { ...marks[e], endingDay: true, color: '#F77735', textColor: '#FFFFFF' };
        marks[s] = { ...marks[s], color: '#F77735', textColor: '#FFFFFF' };
      }
    }
    return marks;
  }, [tempStart, tempEnd]);

  // ✅ [수정됨] 리스트 상단에 위치할 새로고침 버튼 컴포넌트
  const RefreshButton = () => (
    <Pressable
      onPress={onRefresh}
      disabled={refreshing || loading || !isRoomRegistered}
      style={({ pressed }) => [
        styles.refreshButtonTop,
        (refreshing || loading || !isRoomRegistered) && styles.refreshButtonTopDisabled,
        pressed && !refreshing && !loading && isRoomRegistered && styles.refreshButtonTopPressed,
      ]}
      hitSlop={8}
      accessibilityLabel="새로고침"
    >
      <MaterialCommunityIcons
        name="refresh"
        size={18}
        color={refreshing || loading || !isRoomRegistered ? '#BFBFBF' : '#F77735'}
      />
      <Text
        style={[
          styles.refreshButtonText,
          (refreshing || loading || !isRoomRegistered) && styles.refreshButtonTextDisabled,
        ]}
      >
        {refreshing ? '새로고침 중...' : '새로고침'}
      </Text>
    </Pressable>
  );

  // FilterPane (기존 동일)
  const FilterPane = () => (
    <View style={[styles.filterBar, isWide && styles.filterBarWide]}>
      {/* ... (FilterPane 내부 내용은 기존 코드와 완전히 동일합니다) ... */}
      {/* 내용 생략 (위쪽 코드 참고하여 그대로 유지) */}
      <View style={{ gap: 14 }}>
        <View style={styles.filterRow}>
          <View style={styles.filterLabelRow}>
            <Text style={styles.filterLabel}>소음 수준</Text>
            <Pressable
              onPress={clearFilters}
              style={({ pressed }) => [styles.resetIconBtn, pressed && styles.resetIconBtnPressed]}
              hitSlop={8}
            >
              <MaterialCommunityIcons name="backup-restore" size={20} color="#6B6B6B" />
            </Pressable>
          </View>
          <View style={styles.chipsWrap}>
            {LEVEL_KEYS.map(k => {
              const active = selectedLevels.includes(k);
              return (
                <Pressable
                  key={k}
                  onPress={() => toggleLevel(k)}
                  style={({ pressed }) => [
                    styles.chip,
                    active && styles.chipActive,
                    pressed && styles.chipPressed,
                  ]}
                >
                  <View style={styles.chipDotWrap}>
                    <View style={[styles.chipDot, { backgroundColor: levelMap[k].color }]} />
                  </View>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {levelMap[k].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>기간</Text>
          <View style={styles.chipsWrap}>
            <Pressable
              onPress={applyToday}
              style={({ pressed }) => [
                styles.chip,
                selectedQuick === 'today' && styles.chipActive,
                pressed && styles.chipPressed,
              ]}
            >
              <Text style={[styles.chipText, selectedQuick === 'today' && styles.chipTextActive]}>
                오늘
              </Text>
            </Pressable>
            <Pressable
              onPress={applyThisWeek}
              style={({ pressed }) => [
                styles.chip,
                selectedQuick === 'week' && styles.chipActive,
                pressed && styles.chipPressed,
              ]}
            >
              <Text style={[styles.chipText, selectedQuick === 'week' && styles.chipTextActive]}>
                이번 주
              </Text>
            </Pressable>
            <Pressable
              onPress={openRangeModal}
              style={({ pressed }) => [
                styles.chip,
                (startDate || endDate) && styles.chipActive,
                pressed && styles.chipPressed,
              ]}
            >
              <Text style={[styles.chipText, (startDate || endDate) && styles.chipTextActive]}>
                {startDate || endDate
                  ? `${startDate ? dateToStr(startDate) : '?'} ~ ${endDate ? dateToStr(endDate) : '?'}`
                  : '기간 선택'}
              </Text>
              {(startDate || endDate) && (
                <Pressable
                  onPress={e => {
                    e.stopPropagation();
                    setStartDate(null);
                    setEndDate(null);
                    setSelectedQuick(null);
                  }}
                  hitSlop={10}
                  style={styles.clearX}
                >
                  <MaterialCommunityIcons name="close-circle" size={16} color="#BFBFBF" />
                </Pressable>
              )}
            </Pressable>
          </View>
        </View>
      </View>
      <View style={styles.leftFooter}>
        <Pressable
          onPress={() => router.push('/register')}
          style={({ pressed }) => [styles.fabButtonInline, pressed && styles.fabButtonPressed]}
        >
          <View style={styles.fabButtonContentInline}>
            <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
            <Text style={styles.fabTextInline}>일정 등록하기</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );

  // renderItem (기존 동일)
  const renderItem = ({ item }) => {
    const levelKey = normalizeLevelKey(item.noiseLevel);
    const levelInfo = levelMap[levelKey] || levelMap.DEFAULT;
    const displayUnit = item.roomLabel ?? (item.roomId ? `${item.roomId}호` : '전체 공지');
    const displayDate = formatDateRangeText(item.startDate, item.endDate);
    const displayTime = formatTimeRange(item.startTime, item.endTime);
    const isMyHome = item?.isMyRoom === true || (item?.roomId && item.roomId === roomId);

    return (
      <ListCard
        accentColor="#F77735"
        bgColor="#FFFFFF"
        borderColor="#F0CCB8"
        style={[styles.eventCard, { borderWidth: 0.01 }]}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.unitText}>{displayUnit}</Text>
          <Text style={styles.titleText} numberOfLines={2}>
            {item.content}
          </Text>
          {isMyHome && (
            <View style={styles.myBadge}>
              <MaterialCommunityIcons name="home-heart" size={14} color="#F77735" />
              <Text style={styles.myBadgeText}>우리 집</Text>
            </View>
          )}
        </View>
        <View style={styles.cardDetails}>
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="calendar-outline" size={18} color="#6B6B6B" />
            <Text style={styles.detailText}>{displayDate}</Text>
          </View>
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="clock-outline" size={18} color="#6B6B6B" />
            <Text style={styles.detailText}>{displayTime}</Text>
          </View>
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="volume-high" size={18} color={levelInfo.color} />
            <Text style={[styles.detailText, { color: levelInfo.color }]}>
              예상 소음 수준 : {levelMap[levelKey]?.label || '정보 없음'}
            </Text>
          </View>
        </View>
      </ListCard>
    );
  };

  return (
    <View style={styles.container}>
      <PageHeader
        title="소음 일정 공지"
        subtitle="주변 세대의 소음 일정을 확인해보세요!"
        rightSlot={
          <View style={styles.headerRightContainer}>
            {!isMobile && (
              <NavBar
                title={navTitle}
                showBottomBorder={false}
                onPressBell={() => {}}
                onPressReport={() => {}}
                bgColor="transparent"
                myRoomId={roomId ?? undefined}
              />
            )}
            {/* ⛔️ 기존 헤더의 중복된 새로고침 버튼 삭제됨 */}
          </View>
        }
      />

      {!isRoomRegistered ? (
        <View style={styles.stateContainer}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#BFBFBF" />
          <Text style={styles.stateText}>세대 정보가 없습니다. 먼저 세대를 등록해주세요.</Text>
        </View>
      ) : loading && !refreshing ? ( // refreshing 중일 때는 로딩 스피너 숨김 (리스트가 유지되도록)
        <View style={styles.stateContainer}>
          <ActivityIndicator size="large" color="#F77735" />
          <Text style={styles.stateText}>공지 정보를 불러오는 중입니다...</Text>
        </View>
      ) : error ? (
        <View style={styles.stateContainer}>
          <MaterialCommunityIcons name="alert-circle-outline" size={56} color="#BFBFBF" />
          <Text style={styles.stateText}>{error}</Text>
          <Pressable
            onPress={() => fetchNotices()}
            style={({ pressed }) => [styles.retryButton, pressed && styles.retryButtonPressed]}
          >
            <Text style={styles.retryButtonText}>다시 시도</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {isWide ? (
            <View style={styles.horizontalWrap}>
              {/* 왼쪽 패널 */}
              <View style={styles.leftPane}>
                <FilterPane />
              </View>

              {/* 오른쪽 리스트 */}
              <View style={styles.rightPane}>
                {/* ✅ [Wide] 리스트 상단 새로고침 버튼 */}
                <View style={styles.refreshButtonContainer}>
                  <RefreshButton />
                </View>

                {hasEvents ? (
                  <FlatList
                    data={filteredEvents}
                    keyExtractor={(item, index) => (item.noticeId ?? item.id ?? index).toString()}
                    contentContainerStyle={styles.listContainer}
                    renderItem={renderItem}
                    showsVerticalScrollIndicator
                    // ✅ [당겨서 새로고침] 추가
                    refreshControl={
                      <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={['#F77735']}
                        tintColor="#F77735"
                      />
                    }
                  />
                ) : (
                  // 빈 상태에서도 당겨서 새로고침 가능하도록 ScrollView 또는 FlatList 사용
                  <FlatList
                    data={[]}
                    renderItem={null}
                    contentContainerStyle={[styles.listContainer, { flex: 1 }]}
                    ListEmptyComponent={
                      <View style={styles.emptyState}>
                        <MaterialCommunityIcons
                          name="message-text-outline"
                          size={88}
                          color="#BFBFBF"
                          style={styles.emptyIcon}
                        />
                        <Text style={styles.emptyText}>등록된 소음 일정이 없습니다.</Text>
                      </View>
                    }
                    refreshControl={
                      <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={['#F77735']}
                        tintColor="#F77735"
                      />
                    }
                  />
                )}
              </View>
            </View>
          ) : (
            // 📱 모바일 화면
            <FlatList
              data={hasEvents ? filteredEvents : []}
              keyExtractor={(item, index) => (item.noticeId ?? item.id ?? index).toString()}
              contentContainerStyle={styles.listContainer}
              ListHeaderComponent={
                <View>
                  <View style={styles.filterHeaderWrapper}>
                    <FilterPane />
                  </View>
                  {/* ✅ [Mobile] 필터 하단 & 리스트 바로 상단에 새로고침 버튼 배치 */}
                  <View style={styles.refreshButtonContainer}>
                    <RefreshButton />
                  </View>
                </View>
              }
              renderItem={hasEvents ? renderItem : null}
              ListEmptyComponent={
                !hasEvents && (
                  <View style={styles.emptyState}>
                    <MaterialCommunityIcons
                      name="message-text-outline"
                      size={88}
                      color="#BFBFBF"
                      style={styles.emptyIcon}
                    />
                    <Text style={styles.emptyText}>등록된 소음 일정이 없습니다.</Text>
                  </View>
                )
              }
              showsVerticalScrollIndicator
              // ✅ [당겨서 새로고침] 추가
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={['#F77735']}
                  tintColor="#F77735"
                />
              }
            />
          )}
        </>
      )}

      {/* 모달 (기존 동일) */}
      <Modal
        visible={rangeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeRangeModal}
      >
        {/* ... (기존 모달 내용 동일) ... */}
        <TouchableWithoutFeedback onPress={closeRangeModal}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>
        <View style={[styles.modalWrap, { bottom: TAB_BAR_HEIGHT + 8 }]}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>기간 선택</Text>
              <Pressable onPress={closeRangeModal} hitSlop={10} style={styles.modalClose}>
                <MaterialCommunityIcons name="close" size={22} color="#6B6B6B" />
              </Pressable>
            </View>
            <Calendar
              onDayPress={d => onPickDay(d)}
              markedDates={markedDates}
              markingType="period"
              theme={{
                calendarBackground: '#FFFFFF',
                textSectionTitleColor: '#6B6B6B',
                monthTextColor: '#242424',
                arrowColor: '#242424',
                todayTextColor: '#F77735',
                dayTextColor: '#242424',
                textDisabledColor: '#C9C9C9',
                textDayFontSize: 15,
                textMonthFontSize: 18,
                textDayHeaderFontSize: 13,
              }}
              style={styles.calendar}
              firstDay={1}
            />
            <View style={styles.modalFooter}>
              <View style={styles.rangePreview}>
                <MaterialCommunityIcons name="calendar-range" size={18} color="#242424" />
                <Text style={styles.rangeText}>
                  {tempStart || tempEnd
                    ? `${tempStart ? dateToStr(tempStart) : '?'} ~ ${tempEnd ? dateToStr(tempEnd) : '?'}`
                    : '시작일을 선택한 뒤 종료일을 선택하세요'}
                </Text>
              </View>
              <View style={styles.modalButtons}>
                <Pressable
                  onPress={() => {
                    setTempStart(null);
                    setTempEnd(null);
                  }}
                  style={({ pressed }) => [
                    styles.modalBtn,
                    styles.modalBtnGhost,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <Text style={styles.modalBtnGhostText}>초기화</Text>
                </Pressable>
                <Pressable
                  onPress={applyRange}
                  style={({ pressed }) => [
                    styles.modalBtn,
                    styles.modalBtnPrimary,
                    pressed && { opacity: 0.95 },
                  ]}
                >
                  <Text style={styles.modalBtnPrimaryText}>적용</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // ... (기존 스타일 유지) ...
  container: { flex: 1, backgroundColor: '#FFF' },
  horizontalWrap: {
    flex: 1,
    flexDirection: 'row',
    gap: 20,
    paddingHorizontal: 120,
    paddingBottom: 24,
    paddingTop: 12,
  },
  leftPane: { width: 380, alignSelf: 'stretch' },
  rightPane: { flex: 1 },
  listContainer: { paddingHorizontal: 20, paddingBottom: 24 },
  filterBar: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F0F0F0',
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  filterBarWide: { flexGrow: 1, justifyContent: 'space-between', paddingBottom: 16 },
  filterHeaderWrapper: { marginTop: 24 }, // 모바일에서 필터 위 여백
  filterRow: { gap: 10 },
  filterLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  filterLabel: { fontSize: 15, color: '#6B6B6B', fontWeight: '700' },
  resetIconBtn: { padding: 4 },
  resetIconBtnPressed: { opacity: 0.6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#EAEAEA',
    backgroundColor: '#FAFAFA',
  },
  chipActive: { backgroundColor: '#FFF3EB', borderColor: '#F7C9A8' },
  chipPressed: { opacity: 0.9 },
  chipDotWrap: { width: 12, height: 12, borderRadius: 6, marginRight: 8, overflow: 'hidden' },
  chipDot: { width: '100%', height: '100%', borderRadius: 6 },
  chipText: { fontSize: 14, color: '#242424', fontWeight: '600' },
  chipTextActive: { color: '#C9652A' },
  clearX: { marginLeft: 8 },

  // 카드 스타일
  eventCard: { marginTop: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  unitText: { fontSize: 19, fontWeight: '800', color: '#F77735', marginRight: 12, minWidth: 72 },
  titleText: { fontSize: 18, fontWeight: '700', color: '#242424', flex: 1 },
  myBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#F7C9A8',
    backgroundColor: '#FFF3EB',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    marginLeft: 8,
  },
  myBadgeText: { fontSize: 12, fontWeight: '700', color: '#C9652A' },
  cardDetails: { gap: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 15, color: '#242424' },

  // 상태
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  stateText: { fontSize: 16, color: '#6B6B6B', textAlign: 'center' },
  retryButton: {
    backgroundColor: '#F77735',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  retryButtonPressed: { backgroundColor: '#C9652A' },
  retryButtonText: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  emptyIcon: { marginBottom: 8 },
  emptyText: { fontSize: 16, color: '#6B6B6B', marginBottom: 8 },

  leftFooter: { marginTop: 12, gap: 10 },
  fabButtonInline: {
    backgroundColor: '#F77735',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignSelf: 'flex-start',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
  },
  fabButtonPressed: { backgroundColor: '#C9652A' },
  fabButtonContentInline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fabTextInline: { fontSize: 15, color: '#FFFFFF', fontWeight: '800' },

  // 모달 스타일
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  modalWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16 },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    marginBottom: 10,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#242424' },
  modalClose: { padding: 8 },
  calendar: { borderRadius: 12, overflow: 'hidden' },
  modalFooter: { marginTop: 10, gap: 12 },
  rangePreview: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rangeText: { fontSize: 14, color: '#242424', fontWeight: '700' },
  modalButtons: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end' },
  modalBtn: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12 },
  modalBtnGhost: { borderWidth: 1, borderColor: '#EAEAEA', backgroundColor: '#FFFFFF' },
  modalBtnGhostText: { color: '#242424', fontWeight: '800', fontSize: 14 },
  modalBtnPrimary: { backgroundColor: '#F77735' },
  modalBtnPrimaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },

  headerRightContainer: { flexDirection: 'row', alignItems: 'center', gap: 12 },

  // ✅ 리스트 상단 새로고침 버튼 스타일
  refreshButtonContainer: {
    paddingHorizontal: 4,
    paddingTop: 12,
    paddingBottom: 8,
    alignItems: 'flex-end', // 오른쪽 정렬
  },
  refreshButtonTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    backgroundColor: '#FFFFFF',
  },
  refreshButtonTopPressed: {
    backgroundColor: '#FFF3EB',
    borderColor: '#F77735',
  },
  refreshButtonTopDisabled: {
    opacity: 0.5,
    backgroundColor: '#FAFAFA',
  },
  refreshButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B6B6B',
  },
  refreshButtonTextDisabled: {
    color: '#BFBFBF',
  },
});
