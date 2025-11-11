// app/(tabs)/notice-map-test.js
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, FlatList } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import PageHeader from '../../components/PageHeader';
import { Text } from '../../components/Themed';
import ListCard from '../../components/ListCard';

import BuildingNoticeMap from '../../components/BuildingNoticeMap';
import { getNotices } from '../../src/api/notice';
import { mapLinearId } from '../../src/utils/aptMapping';

const levelMap = {
  VERY_HIGH: { label: '매우 높음', color: '#E53935' },
  HIGH: { label: '높음', color: '#FB8C00' },
  NORMAL: { label: '보통', color: '#43A047' },
  LOW: { label: '낮음', color: '#1E88E5' },
  DEFAULT: { label: '정보 없음', color: '#6B6B6B' },
};

export default function NoticeMapTest() {
  const [viewMode, setViewMode] = useState('map'); // 'map' | 'list'
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchNotices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getNotices(1); // 기존 notice와 동일 데이터
      setEvents(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
      setError('공지 정보를 불러오지 못했습니다.');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchNotices(); }, [fetchNotices]);

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const idA = (a.noticeId ?? a.id ?? '').toString();
      const idB = (b.noticeId ?? b.id ?? '').toString();
      return idA.localeCompare(idB);
    });
  }, [events]);

  const mappedForMap = useMemo(
    () =>
      sortedEvents.map(e => {
        const linearId = Number(e.roomId ?? e.unitId ?? e.id); // DB의 1..18
        const m = mapLinearId(linearId, 6);
        return { ...e, floor: m.floor, unitIndex: m.unitIndex, roomLabel: m.roomLabel };
      }),
    [sortedEvents]
  );

  const hasEvents = !loading && sortedEvents.length > 0;

  const formatDateRange = (startDate, endDate) => {
    if (startDate && endDate) return startDate === endDate ? startDate : `${startDate} ~ ${endDate}`;
    if (startDate || endDate) return startDate || endDate;
    return '날짜 정보 없음';
  };
  const trimTime = t => (t ? t.slice(0, 5) : null);
  const formatTimeRange = (s, e) => {
    const start = trimTime(s), end = trimTime(e);
    if (start && end) return `${start} ~ ${end}`;
    if (start || end) return start || end;
    return '시간 정보 없음';
  };

  return (
    <View style={styles.container}>
      <PageHeader
        title="소음 이벤트 (맵 테스트)"
        subtitle="아파트 격자 맵에서 공지 위치를 확인해요."
        rightSlot={
          <Pressable onPress={() => setViewMode(v => (v === 'list' ? 'map' : 'list'))}>
            <MaterialCommunityIcons
              name={viewMode === 'list' ? 'map-outline' : 'format-list-bulleted'}
              size={22}
              color="#242424"
            />
          </Pressable>
        }
      />

      {loading ? (
        <View style={styles.state}>
          <ActivityIndicator size="large" color="#F77735" />
          <Text style={styles.stateText}>불러오는 중…</Text>
        </View>
      ) : error ? (
        <View style={styles.state}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#BFBFBF" />
          <Text style={styles.stateText}>{error}</Text>
          <Pressable onPress={fetchNotices} style={styles.retryBtn}>
            <Text style={styles.retryTxt}>다시 시도</Text>
          </Pressable>
        </View>
      ) : viewMode === 'map' ? (
        hasEvents ? (
          <BuildingNoticeMap
            floors={3}
            unitsPerFloor={6}
            notices={mappedForMap}
            myLinearId={2}
            onPressNotice={(n) => router.push(`/notice/${n.noticeId ?? n.id}`)}
            onPressUnit={(floor, unitIndex) => {
              // 필요 시 바텀시트/필터링 연결
              console.log('unit tapped:', floor, unitIndex);
            }}
          />
        ) : (
          <View style={styles.state}>
            <MaterialCommunityIcons name="message-text-outline" size={80} color="#BFBFBF" />
            <Text style={styles.stateText}>등록된 소음 이벤트가 없습니다.</Text>
          </View>
        )
      ) : hasEvents ? (
        <FlatList
          data={sortedEvents}
          keyExtractor={(item, idx) => (item.noticeId ?? item.id ?? idx).toString()}
          contentContainerStyle={{ padding: 20, paddingBottom: 80 }}
          renderItem={({ item }) => {
            const levelKey = (item.noiseLevel || '').toUpperCase();
            const levelInfo = levelMap[levelKey] || levelMap.DEFAULT;
            return (
              <ListCard accentColor="#F77735" bgColor="#FFFFFF" borderColor="#BFBFBF" style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: '#F77735', marginRight: 12 }}>
                    {mapLinearId(Number(item.roomId ?? item.id), 6).roomLabel}
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: '#242424', flex: 1 }} numberOfLines={2}>
                    {item.content}
                  </Text>
                </View>
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <MaterialCommunityIcons name="calendar-outline" size={16} color="#6B6B6B" />
                    <Text style={{ fontSize: 14, color: '#242424' }}>
                      {formatDateRange(item.startDate, item.endDate)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <MaterialCommunityIcons name="clock-outline" size={16} color="#6B6B6B" />
                    <Text style={{ fontSize: 14, color: '#242424' }}>
                      {formatTimeRange(item.startTime, item.endTime)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <MaterialCommunityIcons name="volume-high" size={16} color={levelInfo.color} />
                    <Text style={{ fontSize: 14, color: levelInfo.color }}>
                      예상 소음 수준 : {levelInfo.label}
                    </Text>
                  </View>
                </View>
              </ListCard>
            );
          }}
        />
      ) : (
        <View style={styles.state}>
          <MaterialCommunityIcons name="message-text-outline" size={80} color="#BFBFBF" />
          <Text style={styles.stateText}>등록된 소음 이벤트가 없습니다.</Text>
        </View>
      )}

      {/* 등록 FAB (옵션) */}
      {hasEvents && (
        <View style={styles.fabContainer}>
          <Pressable onPress={() => router.push('/register')} style={({ pressed }) => [styles.fab, pressed && { backgroundColor: '#C9652A' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
              <Text style={{ fontSize: 14, color: '#FFFFFF', fontWeight: '600' }}>이벤트 등록하기</Text>
            </View>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 20, paddingBottom: 100 },
  stateText: { fontSize: 16, color: '#6B6B6B', textAlign: 'center' },
  retryBtn: { backgroundColor: '#F77735', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 12 },
  retryTxt: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
  fabContainer: { position: 'absolute', right: 20, bottom: 40 },
  fab: {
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
});
