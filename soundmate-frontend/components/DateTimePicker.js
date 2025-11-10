import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Button, Text } from 'react-native-paper';

// Expo Go에서는 네이티브 모듈이 작동하지 않으므로 TextInput 사용
// 개발 빌드나 프로덕션 빌드에서는 네이티브 모듈을 사용할 수 있지만,
// Expo Go 호환성을 위해 TextInput을 기본으로 사용합니다.

/**
 * 시작 날짜 / 종료 날짜, 시작 시간 / 종료 시간을 선택할 수 있는 컴포넌트
 * Web과 Expo Go Android 모두에서 작동
 *
 * @param {Object} props
 * @param {Date} props.startDate - 시작 날짜
 * @param {Date} props.endDate - 종료 날짜
 * @param {Date} props.startTime - 시작 시간
 * @param {Date} props.endTime - 종료 시간
 * @param {Function} props.onStartDateChange - 시작 날짜 변경 핸들러
 * @param {Function} props.onEndDateChange - 종료 날짜 변경 핸들러
 * @param {Function} props.onStartTimeChange - 시작 시간 변경 핸들러
 * @param {Function} props.onEndTimeChange - 종료 시간 변경 핸들러
 */
export default function DateTimePickerComponent({
  startDate,
  endDate,
  startTime,
  endTime,
  onStartDateChange,
  onEndDateChange,
  onStartTimeChange,
  onEndTimeChange,
  // 외부에서 모달 표시 제어 (선택사항)
  showStartDateModal: externalShowStartDateModal,
  showEndDateModal: externalShowEndDateModal,
  showStartTimeModal: externalShowStartTimeModal,
  showEndTimeModal: externalShowEndTimeModal,
  onStartDateModalChange,
  onEndDateModalChange,
  onStartTimeModalChange,
  onEndTimeModalChange,
  // UI를 표시하지 않고 모달만 제공하는 모드
  hideUI = false,
}) {
  const [internalShowStartDateModal, setInternalShowStartDateModal] = useState(false);
  const [internalShowEndDateModal, setInternalShowEndDateModal] = useState(false);
  const [internalShowStartTimeModal, setInternalShowStartTimeModal] = useState(false);
  const [internalShowEndTimeModal, setInternalShowEndTimeModal] = useState(false);

  // 외부 제어가 있으면 외부 상태를 사용, 없으면 내부 상태 사용
  const showStartDateModal = externalShowStartDateModal !== undefined ? externalShowStartDateModal : internalShowStartDateModal;
  const showEndDateModal = externalShowEndDateModal !== undefined ? externalShowEndDateModal : internalShowEndDateModal;
  const showStartTimeModal = externalShowStartTimeModal !== undefined ? externalShowStartTimeModal : internalShowStartTimeModal;
  const showEndTimeModal = externalShowEndTimeModal !== undefined ? externalShowEndTimeModal : internalShowEndTimeModal;

  const setShowStartDateModal = (value) => {
    if (onStartDateModalChange) {
      onStartDateModalChange(value);
    } else {
      setInternalShowStartDateModal(value);
    }
  };
  const setShowEndDateModal = (value) => {
    if (onEndDateModalChange) {
      onEndDateModalChange(value);
    } else {
      setInternalShowEndDateModal(value);
    }
  };
  const setShowStartTimeModal = (value) => {
    if (onStartTimeModalChange) {
      onStartTimeModalChange(value);
    } else {
      setInternalShowStartTimeModal(value);
    }
  };
  const setShowEndTimeModal = (value) => {
    if (onEndTimeModalChange) {
      onEndTimeModalChange(value);
    } else {
      setInternalShowEndTimeModal(value);
    }
  };
  const formatDate = date => {
    if (!date) return '선택 안 함';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatTime = date => {
    if (!date) return '선택 안 함';
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // TextInput에서 날짜 파싱
  const parseDateInput = text => {
    // YYYY-MM-DD 형식
    const dateRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
    const match = text.match(dateRegex);
    if (match) {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      const date = new Date(year, month, day);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }
    return null;
  };

  // TextInput에서 시간 파싱
  const ALLOWED_MINUTES = [0, 10, 20, 30, 40, 50];

  const closestAllowedMinute = minute => {
    const clamped = Math.max(0, Math.min(59, minute));
    return ALLOWED_MINUTES.reduce((prev, curr) =>
      Math.abs(curr - clamped) < Math.abs(prev - clamped) ? curr : prev,
    );
  };

  const parseTimeInput = text => {
    // HH:MM 형식
    const timeRegex = /^(\d{2}):(\d{2})$/;
    const match = text.match(timeRegex);
    if (match) {
      const hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
        const date = new Date();
        date.setHours(hours);
        const alignedMinutes = closestAllowedMinute(minutes);
        date.setMinutes(alignedMinutes);
        date.setSeconds(0);
        date.setMilliseconds(0);
        return date;
      }
    }
    return null;
  };

  // Web용 날짜/시간 입력 필드
  const renderWebInput = (type, label, value, onChange) => {
    if (Platform.OS === 'web') {
      // Web에서만 HTML input 사용
      if (type.includes('Date')) {
        return React.createElement('input', {
          type: 'date',
          value: value ? formatDate(value) : '',
          onChange: e => {
            if (e.target.value) {
              onChange(new Date(e.target.value));
            }
          },
          style: {
            padding: '10px 12px',
            border: '1px solid #FFD6C4',
            borderRadius: '8px',
            fontSize: '14px',
            fontFamily: 'inherit',
            backgroundColor: '#FFFFFF',
            color: '#333',
            cursor: 'pointer',
            width: '100%',
            boxSizing: 'border-box',
          },
        });
      } else {
        return React.createElement('input', {
          type: 'time',
          value: value ? formatTime(value) : '',
          onChange: e => {
            if (e.target.value) {
              const [hours, minutes] = e.target.value.split(':');
              const date = new Date();
              date.setHours(parseInt(hours, 10));
              const alignedMinutes = closestAllowedMinute(parseInt(minutes, 10));
              date.setMinutes(alignedMinutes);
              onChange(date);
            }
          },
          style: {
            padding: '10px 12px',
            border: '1px solid #FFD6C4',
            borderRadius: '8px',
            fontSize: '14px',
            fontFamily: 'inherit',
            backgroundColor: '#FFFFFF',
            color: '#333',
            cursor: 'pointer',
            width: '100%',
            boxSizing: 'border-box',
          },
          step: 600, // 10분 단위
          min: '09:00',
          max: '21:00',
        });
      }
    }
    return null;
  };

  // 휠 피커 버튼 (날짜)
  const renderDatePickerButton = (value, onPress, placeholder) => {
    return (
      <TouchableOpacity style={styles.textInput} onPress={onPress} activeOpacity={0.7}>
        <Text style={[styles.buttonText, !value && styles.buttonTextPlaceholder]}>
          {value ? formatDate(value) : placeholder || 'YYYY-MM-DD'}
        </Text>
      </TouchableOpacity>
    );
  };

  // 휠 피커 버튼 (시간)
  const renderTimePickerButton = (value, onPress, placeholder) => {
    return (
      <TouchableOpacity style={styles.textInput} onPress={onPress} activeOpacity={0.7}>
        <Text style={[styles.buttonText, !value && styles.buttonTextPlaceholder]}>
          {value ? formatTime(value) : placeholder || 'HH:MM'}
        </Text>
      </TouchableOpacity>
    );
  };

  // 날짜 휠 피커 컴포넌트
  const DateWheelPicker = ({ visible, onClose, value, onChange, title }) => {
    const currentYear = new Date().getFullYear();
    const minYear = 2025;
    const maxYear = Math.max(currentYear, minYear) + 50; // 2025년부터 50년 후까지
    
    // 초기값이 2025년 미만이면 2025년으로 설정
    const initialYear = value ? Math.max(value.getFullYear(), minYear) : Math.max(currentYear, minYear);
    
    const [selectedYear, setSelectedYear] = useState(initialYear);
    const [selectedMonth, setSelectedMonth] = useState(
      value ? value.getMonth() + 1 : new Date().getMonth() + 1,
    );
    const [selectedDay, setSelectedDay] = useState(value ? value.getDate() : new Date().getDate());

    const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i);
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    // 월이나 연도가 변경되면 일을 조정
    useEffect(() => {
      if (selectedDay > daysInMonth) {
        setSelectedDay(daysInMonth);
      }
    }, [selectedYear, selectedMonth, daysInMonth, selectedDay]);

    const handleConfirm = () => {
      const date = new Date(selectedYear, selectedMonth - 1, selectedDay);
      onChange(date);
      onClose();
    };

    const ITEM_HEIGHT = 50;
    const scrollViewHeight = ITEM_HEIGHT * 5;

    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{title}</Text>
              <View style={styles.modalButtons}>
                <Button onPress={onClose} textColor="#666">
                  취소
                </Button>
                <Button onPress={handleConfirm} textColor="#FF6600">
                  확인
                </Button>
              </View>
            </View>
            <View style={styles.wheelContainer}>
              {/* 년도 */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>년</Text>
                <ScrollView
                  style={styles.wheelScrollView}
                  contentContainerStyle={styles.wheelContent}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                >
                  {years.map(year => (
                    <TouchableOpacity
                      key={year}
                      style={[styles.wheelItem, selectedYear === year && styles.wheelItemSelected]}
                      onPress={() => setSelectedYear(year)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          selectedYear === year && styles.wheelItemTextSelected,
                        ]}
                      >
                        {year}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* 월 */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>월</Text>
                <ScrollView
                  style={styles.wheelScrollView}
                  contentContainerStyle={styles.wheelContent}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                >
                  {months.map(month => (
                    <TouchableOpacity
                      key={month}
                      style={[
                        styles.wheelItem,
                        selectedMonth === month && styles.wheelItemSelected,
                      ]}
                      onPress={() => setSelectedMonth(month)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          selectedMonth === month && styles.wheelItemTextSelected,
                        ]}
                      >
                        {String(month).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* 일 */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>일</Text>
                <ScrollView
                  style={styles.wheelScrollView}
                  contentContainerStyle={styles.wheelContent}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                >
                  {days.map(day => (
                    <TouchableOpacity
                      key={day}
                      style={[styles.wheelItem, selectedDay === day && styles.wheelItemSelected]}
                      onPress={() => setSelectedDay(day)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          selectedDay === day && styles.wheelItemTextSelected,
                        ]}
                      >
                        {String(day).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
            <View style={styles.wheelIndicator} />
          </View>
        </View>
      </Modal>
    );
  };

  // 시간 휠 피커 컴포넌트
  const TimeWheelPicker = ({ visible, onClose, value, onChange, title }) => {
    // 24시간 형식을 12시간 형식으로 변환
    const get12HourFormat = hour24 => {
      if (hour24 === 0) return { hour12: 12, isPM: false };
      if (hour24 < 12) return { hour12: hour24, isPM: false };
      if (hour24 === 12) return { hour12: 12, isPM: true };
      return { hour12: hour24 - 12, isPM: true };
    };

    const initialTime = value ? get12HourFormat(value.getHours()) : { hour12: 12, isPM: false };

    const [selectedHour12, setSelectedHour12] = useState(initialTime.hour12);
    const getAlignedMinute = initialValue =>
      value ? closestAllowedMinute(value.getMinutes()) : closestAllowedMinute(initialValue);

    const [selectedMinute, setSelectedMinute] = useState(getAlignedMinute(0));
    const [selectedAmPm, setSelectedAmPm] = useState(initialTime.isPM ? 'PM' : 'AM');

    const hours12 = Array.from({ length: 12 }, (_, i) => i + 1);
    const minutes = ALLOWED_MINUTES;
    const amPmOptions = ['AM', 'PM'];

    // value가 변경될 때 초기값 업데이트
    useEffect(() => {
      if (visible && value) {
        const time12 = get12HourFormat(value.getHours());
        setSelectedHour12(time12.hour12);
        setSelectedMinute(closestAllowedMinute(value.getMinutes()));
        setSelectedAmPm(time12.isPM ? 'PM' : 'AM');
      }
    }, [visible, value]);

    const handleConfirm = () => {
      // 12시간 형식을 24시간 형식으로 변환
      let hour24 = selectedHour12;
      if (selectedAmPm === 'PM' && selectedHour12 !== 12) {
        hour24 = selectedHour12 + 12;
      } else if (selectedAmPm === 'AM' && selectedHour12 === 12) {
        hour24 = 0;
      }

      const date = new Date();
      date.setHours(hour24);
      date.setMinutes(selectedMinute);
      date.setSeconds(0);
      date.setMilliseconds(0);
      onChange(date);
      onClose();
    };

    const ITEM_HEIGHT = 50;

    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{title}</Text>
              <View style={styles.modalButtons}>
                <Button onPress={onClose} textColor="#666">
                  취소
                </Button>
                <Button onPress={handleConfirm} textColor="#FF6600">
                  확인
                </Button>
              </View>
            </View>
            <View style={styles.wheelContainer}>
              {/* 시 (1~12) */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>시</Text>
                <ScrollView
                  style={styles.wheelScrollView}
                  contentContainerStyle={styles.wheelContent}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                >
                  {hours12.map(hour => (
                    <TouchableOpacity
                      key={hour}
                      style={[
                        styles.wheelItem,
                        selectedHour12 === hour && styles.wheelItemSelected,
                      ]}
                      onPress={() => setSelectedHour12(hour)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          selectedHour12 === hour && styles.wheelItemTextSelected,
                        ]}
                      >
                        {String(hour).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* 분 */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>분</Text>
                <ScrollView
                  style={styles.wheelScrollView}
                  contentContainerStyle={styles.wheelContent}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                >
                  {minutes.map(minute => (
                    <TouchableOpacity
                      key={minute}
                      style={[
                        styles.wheelItem,
                        selectedMinute === minute && styles.wheelItemSelected,
                      ]}
                      onPress={() => setSelectedMinute(minute)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          selectedMinute === minute && styles.wheelItemTextSelected,
                        ]}
                      >
                        {String(minute).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* 오전/오후 */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>오전/오후</Text>
                <ScrollView
                  style={styles.wheelScrollView}
                  contentContainerStyle={styles.wheelContent}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                >
                  {amPmOptions.map(amPm => (
                    <TouchableOpacity
                      key={amPm}
                      style={[styles.wheelItem, selectedAmPm === amPm && styles.wheelItemSelected]}
                      onPress={() => setSelectedAmPm(amPm)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          selectedAmPm === amPm && styles.wheelItemTextSelected,
                        ]}
                      >
                        {amPm}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
            <View style={styles.wheelIndicator} />
          </View>
        </View>
      </Modal>
    );
  };

  // UI를 숨기고 모달만 제공하는 경우
  if (hideUI) {
    return (
      <>
        <DateWheelPicker
          visible={showStartDateModal}
          onClose={() => setShowStartDateModal(false)}
          value={startDate || new Date()}
          onChange={(date) => {
            onStartDateChange(date);
            setShowStartDateModal(false);
          }}
          title="시작 날짜 선택"
        />
        <DateWheelPicker
          visible={showEndDateModal}
          onClose={() => setShowEndDateModal(false)}
          value={endDate || new Date()}
          onChange={(date) => {
            onEndDateChange(date);
            setShowEndDateModal(false);
          }}
          title="종료 날짜 선택"
        />
        <TimeWheelPicker
          visible={showStartTimeModal}
          onClose={() => setShowStartTimeModal(false)}
          value={startTime || new Date()}
          onChange={(time) => {
            onStartTimeChange(time);
            setShowStartTimeModal(false);
          }}
          title="시작 시간 선택"
        />
        <TimeWheelPicker
          visible={showEndTimeModal}
          onClose={() => setShowEndTimeModal(false)}
          value={endTime || new Date()}
          onChange={(time) => {
            onEndTimeChange(time);
            setShowEndTimeModal(false);
          }}
          title="종료 시간 선택"
        />
      </>
    );
  }

  return (
    <View style={styles.container}>
      {/* 시작 날짜 */}
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>시작 날짜</Text>
        {Platform.OS === 'web' ? (
          renderWebInput('startDate', '시작 날짜', startDate, onStartDateChange)
        ) : (
          <>
            {renderDatePickerButton(startDate, () => setShowStartDateModal(true), 'YYYY-MM-DD')}
            <DateWheelPicker
              visible={showStartDateModal}
              onClose={() => setShowStartDateModal(false)}
              value={startDate || new Date()}
              onChange={onStartDateChange}
              title="시작 날짜 선택"
            />
          </>
        )}
      </View>

      {/* 종료 날짜 */}
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>종료 날짜</Text>
        {Platform.OS === 'web' ? (
          renderWebInput('endDate', '종료 날짜', endDate, onEndDateChange)
        ) : (
          <>
            {renderDatePickerButton(endDate, () => setShowEndDateModal(true), 'YYYY-MM-DD')}
            <DateWheelPicker
              visible={showEndDateModal}
              onClose={() => setShowEndDateModal(false)}
              value={endDate || new Date()}
              onChange={onEndDateChange}
              title="종료 날짜 선택"
            />
          </>
        )}
      </View>

      {/* 시작 시간 */}
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>시작 시간</Text>
        {Platform.OS === 'web' ? (
          renderWebInput('startTime', '시작 시간', startTime, onStartTimeChange)
        ) : (
          <>
            {renderTimePickerButton(startTime, () => setShowStartTimeModal(true), 'HH:MM')}
            <TimeWheelPicker
              visible={showStartTimeModal}
              onClose={() => setShowStartTimeModal(false)}
              value={startTime || new Date()}
              onChange={onStartTimeChange}
              title="시작 시간 선택"
            />
          </>
        )}
      </View>

      {/* 종료 시간 */}
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>종료 시간</Text>
        {Platform.OS === 'web' ? (
          renderWebInput('endTime', '종료 시간', endTime, onEndTimeChange)
        ) : (
          <>
            {renderTimePickerButton(endTime, () => setShowEndTimeModal(true), 'HH:MM')}
            <TimeWheelPicker
              visible={showEndTimeModal}
              onClose={() => setShowEndTimeModal(false)}
              value={endTime || new Date()}
              onChange={onEndTimeChange}
              title="종료 시간 선택"
            />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 16,
  },
  fieldContainer: {
    width: '100%',
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    minHeight: 48,
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14,
    color: '#333',
  },
  buttonTextPlaceholder: {
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
    maxHeight: Dimensions.get('window').height * 0.7,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  wheelContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 20,
    height: 250,
    position: 'relative',
  },
  wheelColumn: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  wheelLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  wheelScrollView: {
    flex: 1,
    width: '100%',
  },
  wheelContent: {
    paddingVertical: 100,
    alignItems: 'center',
  },
  wheelItem: {
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  wheelItemSelected: {
    backgroundColor: '#F5F5F5',
  },
  wheelItemText: {
    fontSize: 18,
    color: '#999',
  },
  wheelItemTextSelected: {
    color: '#FF6600',
    fontWeight: '600',
    fontSize: 20,
  },
  wheelIndicator: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    height: 50,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#FFD6C4',
    backgroundColor: 'rgba(255, 102, 0, 0.05)',
    pointerEvents: 'none',
  },
});
