// app/(tabs)/sound.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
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

// 시간 필터 옵션
const TIME_FILTER_OPTIONS = [
  { label: '1시간 전', value: 1 },
  { label: '3시간 전', value: 3 },
  { label: '6시간 전', value: 6 },
  { label: '12시간 전', value: 12 },
  { label: '24시간 전', value: 24 },
];

export default function SoundScreen() {
  const [noiseEvents, setNoiseEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [timeFilter, setTimeFilter] = useState(1); // 기본값: 1시간 전
  const [showTimeFilter, setShowTimeFilter] = useState(false);
  const [expanded, setExpanded] = useState({});
  const unitInfo = useUnitStore(state => state.unitInfo);
  const roomId = unitInfo?.roomId ?? null;
  const navTitle = getRoomDisplayLabel(unitInfo);
  const isRoomRegistered = Boolean(roomId);
  const toggleExpand = (id) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };


  const formatAsKST = (date) => {
    return dayjs(date).format('YYYY-MM-DDTHH:mm:ss.SSS');
  };



  // 소음 이벤트 조회
  const fetchNoiseEvents = useCallback(async () => {
    if (!roomId) {
      setNoiseEvents([]);
      return;
    }
    try {
      setIsLoading(true);

      const end = dayjs().add(1, 'second').format('YYYY-MM-DDTHH:mm:ss.SSS');
      const start = formatAsKST(new Date(Date.now() - timeFilter * 60 * 60 * 1000));

      console.log('[sound] params', { roomId, start, end });
      const events = await getNoiseEvents(roomId, start, end);
      setNoiseEvents(events || []);
    } catch (error) {
      console.error('소음 이벤트 조회 실패:', error);
      Alert.alert('오류', '소음 이벤트를 불러오는데 실패했습니다.');
      setNoiseEvents([]);
    } finally {
      setIsLoading(false);
    }
  }, [roomId, timeFilter]);

  // 컴포넌트 마운트 시 및 시간 필터 변경 시 데이터 조회
  useEffect(() => {
    fetchNoiseEvents();
  }, [fetchNoiseEvents]);

  // 시간 포맷팅 (HH:mm)
  const formatTime = dateString => {
    if (!dateString) return '--:--';
    // const date = new Date(dateString);
    // const hours = String(date.getHours()).padStart(2, '0');
    // const minutes = String(date.getMinutes()).padStart(2, '0');
    // return `${hours}:${minutes}`;
    return dayjs(dateString).tz('Asia/Seoul').format('HH:mm');
  };

  // 데시벨 포맷팅
  const formatDb = db => {
    if (db === null || db === undefined) return '--';
    return `${Math.round(db)}dB`;
  };

  const hasEvents = noiseEvents.length > 0;
  const selectedFilterLabel =
    TIME_FILTER_OPTIONS.find(opt => opt.value === timeFilter)?.label || '1시간 전';

  return (
    <View style={styles.container}>
      {/* 상단 헤더 영역 (PageHeader 컴포넌트 사용) */}
      <PageHeader
        title="내 소음 이벤트"
        subtitle="우리 집에서 발생한 소음 이벤트를 확인해보세요."
        showBack={true}
        rightSlot={
          <NavBar
            title={navTitle}
            showBottomBorder={false}
            onPressBell={() => {}}
            onPressReport={() => {}}
            bgColor="transparent"
            myRoomId={roomId ?? undefined}
          />
        }
      />

      {/* 시간 필터 섹션 */}
      <View style={styles.filterContainer}>
        <MaterialCommunityIcons name="clock-outline" size={20} color="#6B6B6B" />
        <Text style={styles.filterLabel}>기준 시각</Text>
        <Pressable style={styles.filterButton} onPress={() => setShowTimeFilter(!showTimeFilter)}>
          <Text style={styles.filterButtonText}>{selectedFilterLabel}</Text>
          <MaterialCommunityIcons name="chevron-down" size={16} color="#6B6B6B" />
        </Pressable>
        <Text style={styles.filterSeparator}>~</Text>
        <Text style={styles.filterCurrent}>현재</Text>
      </View>

      {/* 시간 필터 드롭다운 */}
      {showTimeFilter && (
        <View style={styles.filterDropdown}>
          {TIME_FILTER_OPTIONS.map(option => (
            <Pressable
              key={option.value}
              style={[
                styles.filterOption,
                timeFilter === option.value && styles.filterOptionActive,
              ]}
              onPress={() => {
                setTimeFilter(option.value);
                setShowTimeFilter(false);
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
          data={noiseEvents}
          keyExtractor={(item, index) => item.id?.toString() || index.toString()}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => (
            <ListCard
              accentColor="#F77735"
              bgColor="#FFFFFF"
              borderColor="#BFBFBF"
              style={styles.eventCard}
            >
              <View style={styles.cardContent}>
                {/* 시간 */}
                <View style={styles.cardItem}>
                  <View style={styles.labelBadge}>
                    <Text style={styles.labelText}>시간</Text>
                  </View>
                  <Text style={styles.valueText}>{formatTime(item.startedAt)}</Text>
                </View>

                {/* 평균 */}
                <View style={styles.cardItem}>
                  <View style={styles.labelBadge}>
                    <Text style={styles.labelText}>평균</Text>
                  </View>
                  <Text style={styles.valueText}>{formatDb(item.avgDb)}</Text>
                </View>

                {/* 최대 */}
                <View style={styles.cardItem}>
                  <View style={styles.labelBadge}>
                    <Text style={styles.labelText}>최대</Text>
                  </View>
                  <Text style={styles.valueText}>{formatDb(item.maxDb)}</Text>
                </View>

                {/* 소음 종류 확인 버튼 */}
                <Pressable
                  style={styles.noiseTypeButton}
                  onPress={() => toggleExpand(item.id)}
                  disabled={!item.chips || item.chips.length === 0}
                >
                  <Text style={styles.noiseTypeButtonText}>
                    {item.chips && item.chips.length > 0 ? '소음 종류 확인' : '소음 정보 없음'}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={16} color="#6B6B6B" />
                </Pressable>
              </View>
                {/* 칩 영역 (펼침) */}
              {expanded[item.id] && item.chips && item.chips.length > 0 && (
                <View style={{ marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {item.chips.map((chip, idx) => (
                    <View key={idx} style={styles.chip}>
                      <Text style={styles.chipText}>{chip.text} {chip.percent}%</Text>
                    </View>
                  ))}
                </View>
              )}
            </ListCard>
          )}
          showsVerticalScrollIndicator={true}
        />
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>발생한 소음 이벤트가 없습니다.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  topTitle: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  topTitleText: {
    fontSize: 14,
    color: '#9E9E9E',
    textAlign: 'center',
  },
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 8,
  },
  filterLabel: {
    fontSize: 14,
    color: '#242424',
    marginLeft: 4,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#BFBFBF',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#242424',
  },
  filterSeparator: {
    fontSize: 14,
    color: '#242424',
    marginLeft: 4,
  },
  filterCurrent: {
    fontSize: 14,
    color: '#242424',
    marginLeft: 4,
  },
  filterDropdown: {
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFBFBF',
    borderRadius: 8,
    overflow: 'hidden',
  },
  filterOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  filterOptionActive: {
    backgroundColor: '#FCF5EF',
  },
  filterOptionText: {
    fontSize: 14,
    color: '#242424',
  },
  filterOptionTextActive: {
    color: '#F77735',
    fontWeight: '600',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
  },
  eventCard: {
    marginBottom: 12,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  cardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  labelBadge: {
    backgroundColor: '#F77735',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  labelText: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  valueText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#242424',
  },
  noiseTypeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#BFBFBF',
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    marginLeft: 'auto',
  },
  noiseTypeButtonText: {
    fontSize: 14,
    color: '#6B6B6B',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B6B6B',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B6B6B',
  },
  chip: {
    backgroundColor: '#FCF5EF',
    borderColor: '#F77735',
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  chipText: {
    fontSize: 12,
    color: '#F77735',
    fontWeight: '600',
  },
});
