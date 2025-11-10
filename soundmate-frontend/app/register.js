// app/(tabs)/register.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import React, { useLayoutEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

// 프로젝트 공용 컴포넌트 (프로젝트 내 경로에 맞춰 사용)
import BaseButton from '../components/BaseButton';
import DateTimePicker from '../components/DateTimePicker';
import NavBar from '../components/NavBar';
import PageHeader from '../components/PageHeader';
import { Text } from '../components/Themed';
import { createNotice } from '../src/api/notice';

// 이벤트 종류/라벨
const EVENT_TYPES = [
  { id: 'repair', label: '내부 수리' },
  { id: 'interior', label: '인테리어' },
  { id: 'moving', label: '이사' },
  { id: 'instrument', label: '악기 연습' },
  { id: 'furniture', label: '가구 이동' },
  { id: 'other', label: '기타' },
];

// 소음 레벨 UI/매핑
const NOISE_LEVELS = [
  { id: 'normal', label: '보통', color: '#43A047' },
  { id: 'high', label: '높음', color: '#FB8C00' },
  { id: 'very_high', label: '매우 높음', color: '#E53935' },
];

// 화면 컴포넌트
export default function RegisterScreen() {
  const navigation = useNavigation();

  // 상태
  const [eventType, setEventType] = useState('repair');
  const [noiseLevel, setNoiseLevel] = useState('normal');
  const [startDate, setStartDate] = useState(null); // Date
  const [endDate, setEndDate] = useState(null); // Date
  const [startTime, setStartTime] = useState(null); // Date
  const [endTime, setEndTime] = useState(null); // Date

  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);

  const [isLoading, setIsLoading] = useState(false);

  // 하단 탭바 숨기기
  useLayoutEffect(() => {
    navigation.setOptions({
      tabBarStyle: { display: 'none', height: 0 },
    });
  }, [navigation]);

  // ---- Formatter/Mapper ----
  const getEventContent = type => {
    const eventTypeMap = {
      repair: '내부 수리',
      interior: '인테리어',
      moving: '이사',
      instrument: '악기 연습',
      furniture: '가구 이동',
      other: '기타',
    };
    return eventTypeMap[type] || '기타';
  };

  // 서버 Enum과 정확히 일치: NORMAL | HIGH | VERYHIGH
  const getNoiseLevelForAPI = level => {
    const map = {
      normal: 'NORMAL',
      high: 'HIGH',
      very_high: 'VERYHIGH',
    };
    return map[level] || 'NORMAL';
  };

  const pad2 = n => String(n).padStart(2, '0');

  // Date → 'YYYY-MM-DD'
  const formatDateForAPI = date => {
    if (!date) return null;
    const y = date.getFullYear();
    const m = pad2(date.getMonth() + 1);
    const d = pad2(date.getDate());
    return `${y}-${m}-${d}`;
  };

  // Date → 'HH:mm'
  const formatTimeForAPI = time => {
    if (!time) return null;
    const hh = pad2(time.getHours());
    const mm = pad2(time.getMinutes());
    return `${hh}:${mm}`;
  };

  // 표시용
  const formatDateDisplay = date => {
    if (!date) return 'YYYY-MM-DD';
    return formatDateForAPI(date);
  };

  const formatTimeDisplay = time => {
    if (!time) return '--:--';
    const hh = pad2(time.getHours());
    const mm = pad2(time.getMinutes());
    return `${hh}:${mm}`;
  };

  // 취소
  const handleCancel = () => {
    router.replace('/notice');
  };

  // 등록
  const handleRegister = async () => {
    // 1) 입력 유효성
    if (!startDate || !endDate) {
      Alert.alert('입력 오류', '시작 날짜와 종료 날짜를 선택해주세요.');
      return;
    }
    if (!startTime || !endTime) {
      Alert.alert('입력 오류', '시작 시간과 종료 시간을 선택해주세요.');
      return;
    }
    if (startDate > endDate) {
      Alert.alert('입력 오류', '시작 날짜는 종료 날짜보다 이전이어야 합니다.');
      return;
    }

    // 2) 변환
    const roomId = 1; // TODO: 실제 방 번호를 상태/스토리지에서 가져오도록 변경
    const formattedStartTime = formatTimeForAPI(startTime);
    const formattedEndTime = formatTimeForAPI(endTime);

    console.log('시간 포맷 확인:', {
      rawStartTime: startTime?.toString(),
      rawEndTime: endTime?.toString(),
      formattedStartTime,
      formattedEndTime,
    });

    const requestData = {
      roomId,
      content: getEventContent(eventType),
      startDate: formatDateForAPI(startDate),
      endDate: formatDateForAPI(endDate),
      startTime: formattedStartTime,
      endTime: formattedEndTime,
      noiseLevel: getNoiseLevelForAPI(noiseLevel),
    };

    const MIN_ALLOWED_TIME = '09:00';
    const MAX_ALLOWED_TIME = '21:00';

    if (
      formattedStartTime &&
      (formattedStartTime < MIN_ALLOWED_TIME || formattedStartTime > MAX_ALLOWED_TIME)
    ) {
      Alert.alert('입력 오류', '이벤트 시작 시간은 09:00~21:00 사이여야 합니다.');
      return;
    }

    if (
      formattedEndTime &&
      (formattedEndTime < MIN_ALLOWED_TIME || formattedEndTime > MAX_ALLOWED_TIME)
    ) {
      Alert.alert('입력 오류', '이벤트 종료 시간은 09:00~21:00 사이여야 합니다.');
      return;
    }

    if (
      requestData.startDate === requestData.endDate &&
      requestData.startTime &&
      requestData.endTime &&
      requestData.startTime >= requestData.endTime
    ) {
      Alert.alert(
        '입력 오류',
        '같은 날짜에서는 시작 시간이 종료 시간보다 빠르거나 같을 수 없습니다.',
      );
      return;
    }

    try {
      setIsLoading(true);
      console.log('등록 요청 데이터:', requestData);
      console.log('payload JSON string:', JSON.stringify(requestData));

      const response = await createNotice(requestData);
      console.log('등록 성공:', response);

      Alert.alert('등록 완료', '이벤트가 성공적으로 등록되었습니다.', [
        { text: '확인', onPress: () => router.replace('/notice') },
      ]);
    } catch (error) {
      console.error('등록 실패:', error);
      const msg = error?.response?.data?.message || error?.message || '이벤트 등록에 실패했습니다.';
      Alert.alert('등록 실패', msg);
    } finally {
      setIsLoading(false);
    }
  };

  // ---- 렌더링 ----
  return (
    <View style={styles.container}>
      {/* 상단 헤더 영역 */}
      <PageHeader
        title="소음 이벤트 등록"
        subtitle="예정된 소음 일정을 공유해 주세요."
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
                <Text style={styles.dateTimeText}>{formatDateDisplay(startDate)}</Text>
              </Pressable>
            </View>
            <View style={styles.dateTimeItem}>
              <Text style={styles.dateTimeLabel}>종료 날짜</Text>
              <Pressable style={styles.dateTimeInput} onPress={() => setShowEndDatePicker(true)}>
                <MaterialCommunityIcons name="calendar-outline" size={20} color="#6B6B6B" />
                <Text style={styles.dateTimeText}>{formatDateDisplay(endDate)}</Text>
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
                <Text style={styles.dateTimeText}>{formatTimeDisplay(startTime)}</Text>
              </Pressable>
            </View>
            <View style={styles.dateTimeItem}>
              <Text style={styles.dateTimeLabel}>종료 시간</Text>
              <Pressable style={styles.dateTimeInput} onPress={() => setShowEndTimePicker(true)}>
                <MaterialCommunityIcons name="clock-outline" size={20} color="#6B6B6B" />
                <Text style={styles.dateTimeText}>{formatTimeDisplay(endTime)}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* DateTimePicker 모달 (UI 숨김) */}
        <View style={styles.dateTimePickerContainer}>
          <DateTimePicker
            hideUI={true}
            startDate={startDate}
            endDate={endDate}
            startTime={startTime}
            endTime={endTime}
            showStartDateModal={showStartDatePicker}
            showEndDateModal={showEndDatePicker}
            showStartTimeModal={showStartTimePicker}
            showEndTimeModal={showEndTimePicker}
            onStartDateModalChange={setShowStartDatePicker}
            onEndDateModalChange={setShowEndDatePicker}
            onStartTimeModalChange={setShowStartTimePicker}
            onEndTimeModalChange={setShowEndTimePicker}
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
          <View className="chipContainer" style={styles.chipContainer}>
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

        {/* 하단 버튼 */}
        <View style={styles.buttonContainer}>
          <BaseButton
            variant="secondary"
            bgTone="warm"
            onPress={handleCancel}
            style={styles.cancelButton}
          >
            취소
          </BaseButton>
          <BaseButton
            variant="primary"
            onPress={handleRegister}
            style={styles.registerButton}
            disabled={isLoading}
          >
            {isLoading ? '등록 중...' : '등록'}
          </BaseButton>
        </View>
      </ScrollView>
    </View>
  );
}

// 스타일
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  content: { flex: 1 },
  contentContainer: {
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 32,
  },
  section: { marginBottom: 32 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#242424',
    marginBottom: 12,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'flex-start',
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
  chipText: { fontSize: 14, fontWeight: '500' },
  chipTextActive: { color: '#FFFFFF' },
  chipTextInactive: { color: '#F77735' },

  dateTimeRow: { flexDirection: 'row', gap: 12 },
  dateTimeItem: { flex: 1 },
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
  dateTimeText: { fontSize: 14, color: '#6B6B6B', flex: 1 },
  dateTimePickerContainer: { marginBottom: 32, height: 0, overflow: 'hidden' },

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
  noiseChipActive: { borderWidth: 1.5 },
  noiseChipInactive: { borderColor: '#BFBFBF' },
  noiseChipText: { fontSize: 14, fontWeight: '500' },

  buttonContainer: { flexDirection: 'row', gap: 12, marginTop: 36, marginBottom: 8 },
  cancelButton: { flex: 1 },
  registerButton: { flex: 1 },
});
