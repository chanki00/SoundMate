// app/(tabs)/register.js
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import React, { useLayoutEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import BaseButton from '../components/BaseButton';
import DateTimePicker from '../components/DateTimePicker';
import NavBar from '../components/NavBar';
import PageHeader from '../components/PageHeader';
import PopUp from '../components/PopUp';
import { Text } from '../components/Themed';

import { createNotice } from '../src/api/notice';
import useUnitStore from '../src/store/unitStore';
import { getRoomDisplayLabel } from '../src/utils/room';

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

// 유틸
const pad2 = n => String(n).padStart(2, '0');

// UI 표시용
const formatDateLabel = date => {
  if (!date) return 'YYYY-MM-DD';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};
const formatTimeLabel = date => {
  if (!date) return '--:--';
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};

// API 전송용
const formatDateForAPI = date => {
  if (!date) return null;
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};
// Date 또는 'HH:mm'/'HH:mm:ss' → 'HH:mm'
const toHm = val => {
  if (!val) return null;
  if (val instanceof Date) {
    return `${pad2(val.getHours())}:${pad2(val.getMinutes())}`;
  }
  const s = String(val).trim();
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  return m ? `${pad2(m[1])}:${m[2]}` : null;
};

// 매핑
const getEventContent = type => {
  const map = {
    repair: '내부 수리',
    interior: '인테리어',
    moving: '이사',
    instrument: '악기 연습',
    furniture: '가구 이동',
    other: '기타',
  };
  return map[type] || '기타';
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

export default function RegisterScreen() {
  const navigation = useNavigation();
  const unitInfo = useUnitStore(state => state.unitInfo);
  const roomId = unitInfo?.roomId ?? null;
  const navTitle = getRoomDisplayLabel(unitInfo);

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
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupTitle, setPopupTitle] = useState('');
  const [popupMessage, setPopupMessage] = useState('');

  // 하단 탭바 숨김
  useLayoutEffect(() => {
    navigation.setOptions({ tabBarStyle: { display: 'none', height: 0 } });
  }, [navigation]);

  const handleCancel = () => {
    router.replace('/notice');
  };

  const handleRegister = async () => {
    // 1) 입력 유효성
    if (!startDate || !endDate) {
      setPopupTitle('입력 오류');
      setPopupMessage('시작 날짜와 종료 날짜를 선택해주세요.');
      setPopupVisible(true);
      return;
    }
    if (!startTime || !endTime) {
      setPopupTitle('입력 오류');
      setPopupMessage('시작 시간과 종료 시간을 선택해주세요.');
      setPopupVisible(true);
      return;
    }
    if (startDate > endDate) {
      setPopupTitle('입력 오류');
      setPopupMessage('시작 날짜는 종료 날짜보다 이전이어야 합니다.');
      setPopupVisible(true);
      return;
    }

    const startHm = toHm(startTime);
    const endHm = toHm(endTime);
    if (!startHm || !endHm) {
      setPopupTitle('입력 오류');
      setPopupMessage('시간 형식이 올바르지 않습니다. (예: 09:00)');
      setPopupVisible(true);
      return;
    }

    if (!roomId) {
      setPopupTitle('세대 정보 없음');
      setPopupMessage('세대 정보를 먼저 등록해주세요.');
      setPopupVisible(true);
      return;
    }

    // 2) 변환
    const payload = {
      roomId,
      content: getEventContent(eventType),
      startDate: formatDateForAPI(startDate), // 'YYYY-MM-DD'
      endDate: formatDateForAPI(endDate), // 'YYYY-MM-DD'
      startTime: startHm, // 'HH:mm'
      endTime: endHm, // 'HH:mm'
      noiseLevel: getNoiseLevelForAPI(noiseLevel), // 'NORMAL'|'HIGH'|'VERYHIGH'
    };

    // 시간 허용 범위 체크 (09:00 ~ 21:00)
    const MIN_ALLOWED_TIME = '09:00';
    const MAX_ALLOWED_TIME = '21:00';
    if (startHm < MIN_ALLOWED_TIME || startHm > MAX_ALLOWED_TIME) {
      setPopupTitle('입력 오류');
      setPopupMessage('예정된 이벤트는 오전 9시 - 오후 9시 사이만 등록 가능합니다.');
      setPopupVisible(true);
      return;
    }
    if (endHm < MIN_ALLOWED_TIME || endHm > MAX_ALLOWED_TIME) {
      setPopupTitle('입력 오류');
      setPopupMessage('예정된 이벤트는 오전 9시 - 오후 9시 사이만 등록 가능합니다.');
      setPopupVisible(true);
      return;
    }
    if (payload.startDate === payload.endDate && startHm >= endHm) {
      setPopupTitle('입력 오류');
      setPopupMessage('같은 날짜에서는 시작 시간이 종료 시간보다 빠르거나 같을 수 없습니다.');
      setPopupVisible(true);
      return;
    }

    try {
      setIsLoading(true);

      const res = await createNotice(payload);

      // 성공 팝업 표시
      setPopupTitle('등록 완료');
      setPopupMessage('이벤트 등록이 완료되었습니다.');
      setPopupVisible(true);
    } catch (error) {
      const msg = error?.response?.data?.message || error?.message || '이벤트 등록에 실패했습니다.';
      // 실패 팝업 표시
      setPopupTitle('등록 실패');
      setPopupMessage(msg);
      setPopupVisible(true);
    } finally {
      setIsLoading(false);
    }
  };

  const isMobile = Platform.OS === 'ios' || Platform.OS === 'android';

  return (
    <View style={styles.container}>
      <PageHeader
        title="소음 이벤트 등록"
        subtitle="예정된 소음 일정을 공유해 주세요."
        rightSlot={
          !isMobile ? (
            <NavBar
              title={navTitle}
              showBottomBorder={false}
              onPressBell={() => {}}
              onPressReport={() => {}}
              bgColor="transparent"
              myRoomId={roomId ?? undefined}
            />
          ) : null
        }
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator
      >
        <View style={styles.formWrapper}>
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
                <Pressable
                  style={styles.dateTimeInput}
                  onPress={() => setShowStartDatePicker(true)}
                >
                  <MaterialCommunityIcons name="calendar-outline" size={20} color="#6B6B6B" />
                  <Text style={styles.dateTimeText}>{formatDateLabel(startDate)}</Text>
                </Pressable>
              </View>
              <View style={styles.dateTimeItem}>
                <Text style={styles.dateTimeLabel}>종료 날짜</Text>
                <Pressable
                  style={[styles.dateTimeInput, !startDate && styles.dateTimeInputDisabled]}
                  onPress={() => setShowEndDatePicker(true)}
                  disabled={!startDate}
                >
                  <MaterialCommunityIcons
                    name="calendar-outline"
                    size={20}
                    color={!startDate ? '#CCCCCC' : '#6B6B6B'}
                  />
                  <Text style={[styles.dateTimeText, !startDate && styles.dateTimeTextDisabled]}>
                    {formatDateLabel(endDate)}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* 시간 선택 */}
          <View style={styles.section}>
            <View style={styles.dateTimeRow}>
              <View style={styles.dateTimeItem}>
                <Text style={styles.dateTimeLabel}>시작 시간</Text>
                <Pressable
                  style={styles.dateTimeInput}
                  onPress={() => setShowStartTimePicker(true)}
                >
                  <MaterialCommunityIcons name="clock-outline" size={20} color="#6B6B6B" />
                  <Text style={styles.dateTimeText}>{formatTimeLabel(startTime)}</Text>
                </Pressable>
              </View>
              <View style={styles.dateTimeItem}>
                <Text style={styles.dateTimeLabel}>종료 시간</Text>
                <Pressable
                  style={[styles.dateTimeInput, !startTime && styles.dateTimeInputDisabled]}
                  onPress={() => setShowEndTimePicker(true)}
                  disabled={!startTime}
                >
                  <MaterialCommunityIcons
                    name="clock-outline"
                    size={20}
                    color={!startTime ? '#CCCCCC' : '#6B6B6B'}
                  />
                  <Text style={[styles.dateTimeText, !startTime && styles.dateTimeTextDisabled]}>
                    {formatTimeLabel(endTime)}
                  </Text>
                </Pressable>
              </View>
            </View>
            <Text style={styles.timeHelperText}>
              예정된 이벤트는 오전 9시 - 오후 9시 사이만 등록 가능합니다.
            </Text>
          </View>

          {/* DateTimePicker 모달 (UI 숨김) */}
          <View style={styles.dateTimePickerContainer}>
            <DateTimePicker
              hideUI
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
              onStartDateChange={d => {
                setStartDate(d);
                setShowStartDatePicker(false);
              }}
              onEndDateChange={d => {
                setEndDate(d);
                setShowEndDatePicker(false);
              }}
              onStartTimeChange={t => {
                setStartTime(t);
                setShowStartTimePicker(false);
              }}
              onEndTimeChange={t => {
                setEndTime(t);
                setShowEndTimePicker(false);
              }}
              minStartDate={new Date()}
              minEndDate={startDate || new Date()}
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
                  <View style={styles.chipDotWrap}>
                    <View style={[styles.chipDot, { backgroundColor: level.color }]} />
                  </View>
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
        </View>
      </ScrollView>

      {/* PopUp 알림 */}
      <PopUp
        visible={popupVisible}
        onClose={() => {
          setPopupVisible(false);
          // 등록 완료 팝업인 경우 notice 페이지로 이동
          if (popupTitle === '등록 완료') {
            router.replace('/notice');
          }
        }}
        onConfirm={() => {
          setPopupVisible(false);
          // 등록 완료 팝업인 경우 notice 페이지로 이동
          if (popupTitle === '등록 완료') {
            router.replace('/notice');
          }
        }}
        title={popupTitle}
        message={popupMessage}
        confirmText="확인"
        cancelText=""
        timeLabel=""
        disableBackdropClose={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  content: { flex: 1 },
  contentContainer: { paddingTop: 24, paddingBottom: 32 },
  formWrapper: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#242424', marginBottom: 12 },
  chipContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'flex-start' },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1.5 },
  chipActive: { backgroundColor: '#FFFFFF', borderColor: '#F77735' },
  chipInactive: { backgroundColor: '#FFFFFF', borderColor: '#BFBFBF' },
  chipText: { fontSize: 14, fontWeight: '500' },
  chipTextActive: { color: '#F77735' },
  chipTextInactive: { color: '#BFBFBF' },
  dateTimeRow: { flexDirection: 'row', gap: 12 },
  dateTimeItem: { flex: 1 },
  dateTimeLabel: { fontSize: 14, fontWeight: '500', color: '#242424', marginBottom: 8 },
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
  dateTimeTextDisabled: { color: '#CCCCCC' },
  dateTimeInputDisabled: {
    backgroundColor: '#F5F5F5',
    borderColor: '#E0E0E0',
  },
  dateTimePickerContainer: { marginBottom: 32, height: 0, overflow: 'hidden' },
  noiseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
  },
  noiseChipActive: { borderWidth: 1.5 },
  noiseChipInactive: { borderColor: '#BFBFBF' },
  chipDotWrap: { width: 12, height: 12, borderRadius: 6, marginRight: 8, overflow: 'hidden' },
  chipDot: { width: '100%', height: '100%', borderRadius: 6 },
  noiseChipText: { fontSize: 14, fontWeight: '500' },
  buttonContainer: { flexDirection: 'row', gap: 12, marginTop: 36, marginBottom: 8 },
  cancelButton: { flex: 1 },
  registerButton: { flex: 1 },
  timeHelperText: {
    fontSize: 12,
    color: '#6B6B6B',
    marginTop: 8,
    paddingHorizontal: 4,
  },
});
