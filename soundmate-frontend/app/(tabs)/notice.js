// app/(tabs)/notice.js  (PageHeader 적용본 · 다른 부분 절대 변경 없음)
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import ListCard from '../../components/ListCard';
import NavBar from '../../components/NavBar';
import PageHeader from '../../components/PageHeader';
import { Text } from '../../components/Themed';
import ToggleButton from '../../components/ToggleButton';
import { getNotices } from '../../src/api/notice';

const levelMap = {
  VERY_HIGH: { label: '매우 높음', color: '#E53935' },
  HIGH: { label: '높음', color: '#FB8C00' },
  NORMAL: { label: '보통', color: '#43A047' },
  LOW: { label: '낮음', color: '#1E88E5' },
  DEFAULT: { label: '정보 없음', color: '#6B6B6B' },
};

export default function NoticeScreen() {
  const [sortOrder, setSortOrder] = useState('latest'); // 'latest' 또는 'distance'
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchNotices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getNotices(1);
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch notices', err);
      setError('공지 정보를 불러오지 못했습니다. 다시 시도해주세요.');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  const formatDateRange = (startDate, endDate) => {
    if (startDate && endDate) {
      return startDate === endDate ? startDate : `${startDate} ~ ${endDate}`;
    }
    if (startDate || endDate) {
      return startDate || endDate;
    }
    return '날짜 정보 없음';
  };

  const trimTime = time => {
    if (!time) return null;
    return time.slice(0, 5);
  };

  const formatTimeRange = (startTime, endTime) => {
    const start = trimTime(startTime);
    const end = trimTime(endTime);

    if (start && end) {
      return `${start} ~ ${end}`;
    }
    if (start || end) {
      return start || end;
    }
    return '시간 정보 없음';
  };

  const getStartTimestamp = notice => {
    const date = notice?.startDate;
    const time = notice?.startTime || '00:00:00';
    if (!date) return 0;
    const timestamp = new Date(`${date}T${time}`).getTime();
    return Number.isNaN(timestamp) ? 0 : timestamp;
  };

  // 정렬된 이벤트 목록
  const sortedEvents = [...events].sort((a, b) => {
    if (sortOrder === 'latest') {
      // 최신순 정렬 (시작 일시 기준)
      return getStartTimestamp(b) - getStartTimestamp(a);
    } else {
      // 거리순 정렬 (실제로는 거리 계산 필요)
      const idA = (a.noticeId ?? a.id ?? '').toString();
      const idB = (b.noticeId ?? b.id ?? '').toString();
      return idA.localeCompare(idB);
    }
  });

  const hasEvents = !loading && sortedEvents.length > 0;

  return (
    <View style={styles.container}>
      {/* 상단 헤더 영역 (PageHeader로 통일) */}
      <PageHeader
        title="소음 이벤트"
        subtitle="등록된 주변 세대의 소음 이벤트를 확인해보세요!"
        rightSlot={
          <NavBar
            title="101 호"
            showBottomBorder={false}
            onPressBell={() => {}}
            onPressReport={() => {}}
            bgColor="transparent"
          />
        }
      />

      {/* 정렬 버튼 */}
      {hasEvents && (
        <View style={styles.sortContainer}>
          <ToggleButton
            options={[
              { label: '날짜 순', value: 'latest' },
              { label: '거리 순', value: 'distance' },
            ]}
            value={sortOrder}
            onValueChange={setSortOrder}
            activeColor="#FFFFFF"
            inactiveColor="#FFFFFF"
            containerColor="#EBEAE9"
            fullWidth={false}
            size="sm"
            style={styles.toggleButton}
          />
        </View>
      )}

      {/* 메인 콘텐츠 */}
      {loading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator size="large" color="#F77735" />
          <Text style={styles.stateText}>공지 정보를 불러오는 중입니다...</Text>
        </View>
      ) : error ? (
        <View style={styles.stateContainer}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#BFBFBF" />
          <Text style={styles.stateText}>{error}</Text>
          <Pressable
            onPress={fetchNotices}
            style={({ pressed }) => [styles.retryButton, pressed && styles.retryButtonPressed]}
          >
            <Text style={styles.retryButtonText}>다시 시도</Text>
          </Pressable>
        </View>
      ) : hasEvents ? (
        <FlatList
          data={sortedEvents}
          keyExtractor={(item, index) => (item.noticeId ?? item.id ?? index).toString()}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => {
            const levelKey = (item.noiseLevel || '').toUpperCase();
            const levelInfo = levelMap[levelKey] || levelMap.DEFAULT;
            const displayUnit =
              item.roomLabel ?? (item.roomId ? `${item.roomId}호` : '전체 공지');
            const displayDate = formatDateRange(item.startDate, item.endDate);
            const displayTime = formatTimeRange(item.startTime, item.endTime);
            return (
              <ListCard
                accentColor="#F77735"
                bgColor="#FFFFFF"
                borderColor="#BFBFBF"
                style={styles.eventCard}
              >
                {/* 상단: 호수 + 제목 */}
                <View style={styles.cardHeader}>
                  <Text style={styles.unitText}>{displayUnit}</Text>
                  <Text style={styles.titleText} numberOfLines={2}>
                    {item.content}
                  </Text>
                </View>

                {/* 하단: 날짜 / 시간 / 예상 소음 수준 */}
                <View style={styles.cardDetails}>
                  <View style={styles.detailRow}>
                    <MaterialCommunityIcons name="calendar-outline" size={16} color="#6B6B6B" />
                    <Text style={styles.detailText}>{displayDate}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <MaterialCommunityIcons name="clock-outline" size={16} color="#6B6B6B" />
                    <Text style={styles.detailText}>{displayTime}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <MaterialCommunityIcons name="volume-high" size={16} color={levelInfo.color} />
                    <Text style={[styles.detailText, { color: levelInfo.color }]}>
                      예상 소음 수준 : {levelInfo.label}
                    </Text>
                  </View>
                </View>
              </ListCard>
            );
          }}
          showsVerticalScrollIndicator={true}
        />
      ) : (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons
            name="message-text-outline"
            size={80}
            color="#BFBFBF"
            style={styles.emptyIcon}
          />
          <Text style={styles.emptyText}>등록된 소음 이벤트가 없습니다.</Text>
          
          {/* 플로팅 액션 버튼 - 빈 상태일 때만 표시 */}
          <View style={styles.fabContainer}>
            <Pressable
              onPress={() => router.push('/register')}
              style={({ pressed }) => [
                styles.fabButton,
                pressed && styles.fabButtonPressed,
              ]}
            >
              <View style={styles.fabButtonContent}>
                <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
                <Text style={styles.fabText}>이벤트 등록하기</Text>
              </View>
            </Pressable>
          </View>
        </View>
      )}

      {/* 플로팅 액션 버튼 - 이벤트가 있을 때 */}
      {hasEvents && !loading && !error && (
        <View style={styles.fabContainer}>
          <Pressable
            onPress={() => router.push('/register')}
            style={({ pressed }) => [
              styles.fabButton,
              pressed && styles.fabButtonPressed,
            ]}
          >
            <View style={styles.fabButtonContent}>
              <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
              <Text style={styles.fabText}>이벤트 등록하기</Text>
            </View>
          </Pressable>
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
  // 아래 스타일들은 기존 코드 보존을 위해 그대로 둠 (헤더는 PageHeader가 처리)
  headerContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#BFBFBF',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  backButton: {
    marginTop: 4,
  },
  headerContent: {
    flex: 1,
    gap: 8,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#242424',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B6B6B',
  },
  sortContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    alignItems: 'flex-start',
  },
  toggleButton: {
    alignSelf: 'flex-start',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 100, // 플로팅 버튼을 위한 여백
  },
  eventCard: {
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  unitText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F77735',
    marginRight: 12,
  },
  titleText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#242424',
    flex: 1,
  },
  cardDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#242424',
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  stateText: {
    fontSize: 16,
    color: '#6B6B6B',
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#F77735',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  retryButtonPressed: {
    backgroundColor: '#C9652A',
  },
  retryButtonText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingBottom: 100, // 버튼을 위한 여백
  },
  emptyIcon: {
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B6B6B',
    marginBottom: 40,
  },
  fabContainer: {
    position: 'absolute',
    right: 20,
    bottom: 40,
  },
  fabButton: {
    backgroundColor: '#F77735',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  fabButtonPressed: {
    backgroundColor: '#C9652A',
  },
  fabButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fabText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
