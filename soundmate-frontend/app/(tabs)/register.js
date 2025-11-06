// app/(tabs)/register.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import React, { useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import BaseButton from '../../components/BaseButton';
import DateTimePicker from '../../components/DateTimePicker';
import NavBar from '../../components/NavBar';
import { Text } from '../../components/Themed';

const EVENT_TYPES = [
  { id: 'repair', label: '내부 수리' },
  { id: 'interior', label: '인테리어' },
  { id: 'moving', label: '이사' },
  { id: 'instrument', label: '악기 연습' },
  { id: 'furniture', label: '가구 이동' },
  { id: 'other', label: '기타' },
];

const NOISE_LEVELS = [
  { id: 'normal', label: '보통', color: '#43A047' },
  { id: 'high', label: '높음', color: '#FB8C00' },
  { id: 'very_high', label: '매우 높음', color: '#E53935' },
];

export default function RegisterScreen() {
  const navigation = useNavigation();
  const [eventType, setEventType] = useState('repair');
  const [noiseLevel, setNoiseLevel] = useState('normal');
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);

  // 하단 탭바 숨기기
  useLayoutEffect(() => {
    navigation.setOptions({
      tabBarStyle: { display: 'none', height: 0 },
    });
  }, [navigation]);

  const formatDate = date => {
    if (!date) return 'YYYY-MM-DD';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatTime = time => {
    if (!time) return '--:--';
    const hours = String(time.getHours()).padStart(2, '0');
    const minutes = String(time.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  const handleCancel = () => {
    router.back();
  };

  const handleRegister = () => {
    // 등록 로직 구현
    console.log('등록:', {
      eventType,
      noiseLevel,
      startDate,
      endDate,
      startTime,
      endTime,
    });
    // 등록 후 이전 페이지로 이동
    router.back();
  };

  return (
    <View style={styles.container}>
      {/* 상단 헤더 영역 */}
      <View style={styles.headerContainer}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={8}>
            <MaterialCommunityIcons name="chevron-left" size={28} color="#F77735" />
          </Pressable>
          <View style={styles.headerContent}>
            <Text style={styles.title}>소음 이벤트 등록</Text>
            <Text style={styles.subtitle}>예정된 소음 일정을 공유해 주세요.</Text>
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

      {/* 메인 콘텐츠 */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={true}
      >
        {/* 이벤트 종류 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>이벤트 종류</Text>
          <View style={styles.chipContainer}>
            {EVENT_TYPES.map(type => (
              <Pressable
                key={type.id}
                style={[
                  styles.chip,
                  eventType === type.id ? styles.chipActive : styles.chipInactive,
                ]}
                onPress={() => setEventType(type.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    eventType === type.id ? styles.chipTextActive : styles.chipTextInactive,
                  ]}
                >
                  {type.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* 날짜 선택 */}
        <View style={styles.section}>
          <View style={styles.dateTimeRow}>
            <View style={styles.dateTimeItem}>
              <Text style={styles.dateTimeLabel}>시작 날짜</Text>
              <Pressable style={styles.dateTimeInput} onPress={() => setShowStartDatePicker(true)}>
                <MaterialCommunityIcons name="calendar-outline" size={20} color="#6B6B6B" />
                <Text style={styles.dateTimeText}>{formatDate(startDate)}</Text>
              </Pressable>
            </View>
            <View style={styles.dateTimeItem}>
              <Text style={styles.dateTimeLabel}>종료 날짜</Text>
              <Pressable style={styles.dateTimeInput} onPress={() => setShowEndDatePicker(true)}>
                <MaterialCommunityIcons name="calendar-outline" size={20} color="#6B6B6B" />
                <Text style={styles.dateTimeText}>{formatDate(endDate)}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* 시간 선택 */}
        <View style={styles.section}>
          <View style={styles.dateTimeRow}>
            <View style={styles.dateTimeItem}>
              <Text style={styles.dateTimeLabel}>시작 시간</Text>
              <Pressable style={styles.dateTimeInput} onPress={() => setShowStartTimePicker(true)}>
                <MaterialCommunityIcons name="clock-outline" size={20} color="#6B6B6B" />
                <Text style={styles.dateTimeText}>{formatTime(startTime)}</Text>
              </Pressable>
            </View>
            <View style={styles.dateTimeItem}>
              <Text style={styles.dateTimeLabel}>종료 시간</Text>
              <Pressable style={styles.dateTimeInput} onPress={() => setShowEndTimePicker(true)}>
                <MaterialCommunityIcons name="clock-outline" size={20} color="#6B6B6B" />
                <Text style={styles.dateTimeText}>{formatTime(endTime)}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* DateTimePicker 컴포넌트 */}
        <View style={styles.dateTimePickerContainer}>
          <DateTimePicker
            startDate={startDate}
            endDate={endDate}
            startTime={startTime}
            endTime={endTime}
            onStartDateChange={date => {
              setStartDate(date);
              setShowStartDatePicker(false);
            }}
            onEndDateChange={date => {
              setEndDate(date);
              setShowEndDatePicker(false);
            }}
            onStartTimeChange={time => {
              setStartTime(time);
              setShowStartTimePicker(false);
            }}
            onEndTimeChange={time => {
              setEndTime(time);
              setShowEndTimePicker(false);
            }}
          />
        </View>

        {/* 예상 소음 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>예상 소음</Text>
          <View style={styles.chipContainer}>
            {NOISE_LEVELS.map(level => (
              <Pressable
                key={level.id}
                style={[
                  styles.noiseChip,
                  noiseLevel === level.id
                    ? [styles.noiseChipActive, { borderColor: level.color }]
                    : styles.noiseChipInactive,
                ]}
                onPress={() => setNoiseLevel(level.id)}
              >
                <MaterialCommunityIcons
                  name="volume-high"
                  size={18}
                  color={noiseLevel === level.id ? level.color : '#6B6B6B'}
                />
                <Text
                  style={[
                    styles.noiseChipText,
                    noiseLevel === level.id ? { color: level.color } : { color: '#6B6B6B' },
                  ]}
                >
                  {level.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* 하단 버튼 영역 */}
        <View style={styles.buttonContainer}>
          <BaseButton
            variant="secondary"
            bgTone="warm"
            onPress={handleCancel}
            style={styles.cancelButton}
          >
            취소
          </BaseButton>
          <BaseButton variant="primary" onPress={handleRegister} style={styles.registerButton}>
            등록
          </BaseButton>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  headerContainer: {
    paddingHorizontal: 32,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#BFBFBF',
  },
  headerTop: {
    marginTop: 20,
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
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 32, // 하단 여백
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#242424',
    marginBottom: 12,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12, // 버튼 사이 간격 증가 (8 → 12)
    justifyContent: 'flex-start', // 왼쪽 정렬로 변경
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  chipActive: {
    backgroundColor: '#F77735',
    borderColor: '#F77735',
  },
  chipInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#F77735',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipTextInactive: {
    color: '#F77735',
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dateTimeItem: {
    flex: 1,
  },
  dateTimeLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#242424',
    marginBottom: 8,
  },
  dateTimeInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#BFBFBF',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  dateTimeText: {
    fontSize: 14,
    color: '#6B6B6B',
    flex: 1,
  },
  dateTimePickerContainer: {
    marginBottom: 32,
    height: 0,
    overflow: 'hidden',
  },
  noiseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
  },
  noiseChipActive: {
    borderWidth: 1.5,
  },
  noiseChipInactive: {
    borderColor: '#BFBFBF',
  },
  noiseChipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 36,
    marginBottom: 8,
  },
  cancelButton: {
    flex: 1,
  },
  registerButton: {
    flex: 1,
  },
});
