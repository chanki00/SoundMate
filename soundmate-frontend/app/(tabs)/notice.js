// app/(tabs)/notice.js
import React, { useState } from 'react';
import { View, StyleSheet, Pressable, FlatList } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../../components/Themed';
import NavBar from '../../components/NavBar';
import BaseButton from '../../components/BaseButton';
import ToggleButton from '../../components/ToggleButton';
import ListCard from '../../components/ListCard';
import { router } from 'expo-router';

// 테스트용 이벤트 데이터 (실제로는 API에서 가져올 데이터)
const mockEvents = [
  {
    id: '1',
    unit: '205호',
    title: '인테리어 공사',
    date: '10월 22일 ~ 11월 13일',
    time: '09:00 ~ 18:00',
    level: 'very_high',
  },
  {
    id: '2',
    unit: '505호',
    title: '이사',
    date: '10월 30일',
    time: '10:00 ~ 17:00',
    level: 'high',
  },
  {
    id: '3',
    unit: '403호',
    title: '악기 연습',
    date: '11월 01일',
    time: '14:00 ~ 16:00',
    level: 'normal',
  },
];

const levelMap = {
  very_high: { label: '매우 높음', color: '#E53935' },
  high: { label: '높음', color: '#FB8C00' },
  normal: { label: '보통', color: '#43A047' },
};

export default function NoticeScreen() {
  const [sortOrder, setSortOrder] = useState('latest'); // 'latest' 또는 'distance'
  const [events, setEvents] = useState(mockEvents); // 실제로는 API에서 가져올 데이터

  // 정렬된 이벤트 목록
  const sortedEvents = [...events].sort((a, b) => {
    if (sortOrder === 'latest') {
      // 최신순 정렬 (날짜 기준, 실제로는 timestamp 기준)
      return b.id.localeCompare(a.id);
    } else {
      // 거리순 정렬 (실제로는 거리 계산 필요)
      return a.id.localeCompare(b.id);
    }
  });

  const hasEvents = sortedEvents.length > 0;

  return (
    <View style={styles.container}>
      {/* 상단 헤더 영역 */}
      <View style={styles.headerContainer}>
        <View style={styles.headerTop}>
          <Pressable 
            style={styles.backButton}
            onPress={() => router.back()}
            hitSlop={8}
          >
            <MaterialCommunityIcons name="chevron-left" size={28} color="#F77735" />
          </Pressable>
          <View style={styles.headerContent}>
            <Text style={styles.title}>소음 이벤트</Text>
            <Text style={styles.subtitle}>등록된 주변 세대의 소음 이벤트를 확인해보세요!</Text>
          </View>
          <View style={styles.headerRight}>
            <NavBar 
              title="101 호" 
              showBottomBorder={false}
              onPressBell={() => {}}
              onPressReport={() => {}}
              bgColor="transparent"
            />
          </View>
        </View>
      </View>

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
      {hasEvents ? (
        <FlatList
          data={sortedEvents}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => {
            const levelInfo = levelMap[item.level];
            return (
              <ListCard
                accentColor="#F77735"
                bgColor="#FFFFFF"
                borderColor="#BFBFBF"
                style={styles.eventCard}
              >
                {/* 상단: 호수 + 제목 */}
                <View style={styles.cardHeader}>
                  <Text style={styles.unitText}>{item.unit}</Text>
                  <Text style={styles.titleText}>{item.title}</Text>
                </View>

                {/* 하단: 날짜 / 시간 / 예상 소음 수준 */}
                <View style={styles.cardDetails}>
                  <View style={styles.detailRow}>
                    <MaterialCommunityIcons name="calendar-outline" size={16} color="#6B6B6B" />
                    <Text style={styles.detailText}>{item.date}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <MaterialCommunityIcons name="clock-outline" size={16} color="#6B6B6B" />
                    <Text style={styles.detailText}>{item.time}</Text>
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
            name="message-outline" 
            size={80} 
            color="#BFBFBF" 
            style={styles.emptyIcon}
          />
          <Text style={styles.emptyText}>등록된 소음 이벤트가 없습니다.</Text>
        </View>
      )}

      {/* 플로팅 액션 버튼 */}
      <View style={styles.fabContainer}>
        <BaseButton
          variant="primary"
          onPress={() => router.push('/register')}
          style={styles.fabButton}
          textStyle={styles.fabText}
        >
          + 이벤트 등록하기
        </BaseButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#FFF' 
  },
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
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B6B6B',
  },
  fabContainer: {
    position: 'absolute',
    right: 20,
    bottom: 40,
  },
  fabButton: {
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  fabText: {
    fontSize: 14,
  },
});
