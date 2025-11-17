import React, { useEffect, useRef, useState } from 'react';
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

const ITEM_HEIGHT = 50;         // 한 줄 높이
const VISIBLE_ROWS = 5;         // 한 번에 보이는 줄 수
const WHEEL_CONTAINER_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;
const PADDING_VERTICAL = (VISIBLE_ROWS - 1) / 2 * ITEM_HEIGHT; // 위/아래 여백
const LABEL_HEIGHT = 34;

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

  const showStartDateModal =
    externalShowStartDateModal !== undefined ? externalShowStartDateModal : internalShowStartDateModal;
  const showEndDateModal =
    externalShowEndDateModal !== undefined ? externalShowEndDateModal : internalShowEndDateModal;
  const showStartTimeModal =
    externalShowStartTimeModal !== undefined ? externalShowStartTimeModal : internalShowStartTimeModal;
  const showEndTimeModal =
    externalShowEndTimeModal !== undefined ? externalShowEndTimeModal : internalShowEndTimeModal;

  const setShowStartDateModal = (value) => {
    if (onStartDateModalChange) onStartDateModalChange(value);
    else setInternalShowStartDateModal(value);
  };
  const setShowEndDateModal = (value) => {
    if (onEndDateModalChange) onEndDateModalChange(value);
    else setInternalShowEndDateModal(value);
  };
  const setShowStartTimeModal = (value) => {
    if (onStartTimeModalChange) onStartTimeModalChange(value);
    else setInternalShowStartTimeModal(value);
  };
  const setShowEndTimeModal = (value) => {
    if (onEndTimeModalChange) onEndTimeModalChange(value);
    else setInternalShowEndTimeModal(value);
  };

  const formatDate = (date) => {
    if (!date) return '선택 안 함';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatTime = (date) => {
    if (!date) return '선택 안 함';
    const hours = String(date.getHours()).padStart(2, '0');
    return `${hours}:00`;
  };

  // Web용 input
  const renderWebInput = (type, label, value, onChange) => {
    if (Platform.OS !== 'web') return null;

    if (type === 'startDate' || type === 'endDate') {
      return React.createElement('input', {
        type: 'date',
        value: value ? formatDate(value) : '',
        onChange: (e) => {
          if (e.target.value) {
            onChange(new Date(e.target.value));
          }
        },
        style: webInputStyle,
      });
    }

    return React.createElement('input', {
      type: 'time',
      value: value ? formatTime(value) : '',
      onChange: (e) => {
        if (e.target.value) {
          const [hours] = e.target.value.split(':');
          const date = new Date();
          date.setHours(parseInt(hours, 10));
          date.setMinutes(0);
          onChange(date);
        }
      },
      style: webInputStyle,
      step: 3600,
      min: '09:00',
      max: '21:00',
    });
  };

  const renderDatePickerButton = (value, onPress, placeholder) => (
    <TouchableOpacity style={styles.textInput} onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.buttonText, !value && styles.buttonTextPlaceholder]}>
        {value ? formatDate(value) : placeholder || 'YYYY-MM-DD'}
      </Text>
    </TouchableOpacity>
  );

  const renderTimePickerButton = (value, onPress, placeholder) => (
    <TouchableOpacity style={styles.textInput} onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.buttonText, !value && styles.buttonTextPlaceholder]}>
        {value ? formatTime(value) : placeholder || 'HH:00'}
      </Text>
    </TouchableOpacity>
  );

  /** 날짜 휠 */
  const DateWheelPicker = ({ visible, onClose, value, onChange, title }) => {
    const currentYear = new Date().getFullYear();
    const minYear = 2025;
    const maxYear = Math.max(currentYear, minYear) + 50;

    const initialYear = value ? Math.max(value.getFullYear(), minYear) : Math.max(currentYear, minYear);

    const [selectedYear, setSelectedYear] = useState(initialYear);
    const [selectedMonth, setSelectedMonth] = useState(
      value ? value.getMonth() + 1 : new Date().getMonth() + 1,
    );
    const [selectedDay, setSelectedDay] = useState(
      value ? value.getDate() : new Date().getDate(),
    );

    const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i);
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const yearRef = useRef(null);
    const monthRef = useRef(null);
    const dayRef = useRef(null);

    // 연/월이 바뀌면 날짜 최대값 조정
    useEffect(() => {
      if (selectedDay > daysInMonth) setSelectedDay(daysInMonth);
    }, [selectedYear, selectedMonth, daysInMonth, selectedDay]);

    // 모달 열릴 때 현재 선택값 기준으로 스크롤 위치 맞추기
    useEffect(() => {
      if (!visible) return;
      const yearIndex = years.indexOf(selectedYear);
      const monthIndex = months.indexOf(selectedMonth);
      const dayIndex = days.indexOf(selectedDay);

      if (yearRef.current && yearIndex >= 0) {
        yearRef.current.scrollTo({ y: yearIndex * ITEM_HEIGHT, animated: false });
      }
      if (monthRef.current && monthIndex >= 0) {
        monthRef.current.scrollTo({ y: monthIndex * ITEM_HEIGHT, animated: false });
      }
      if (dayRef.current && dayIndex >= 0) {
        dayRef.current.scrollTo({ y: dayIndex * ITEM_HEIGHT, animated: false });
      }
    }, [visible, selectedYear, selectedMonth, selectedDay, years, months, days]);

    const handleConfirm = () => {
      const date = new Date(selectedYear, selectedMonth - 1, selectedDay);
      onChange(date);
      onClose();
    };

    const onYearScrollEnd = (e) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      const index = Math.round(offsetY / ITEM_HEIGHT);
      const year = years[index];
      if (year && year !== selectedYear) setSelectedYear(year);
    };

    const onMonthScrollEnd = (e) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      const index = Math.round(offsetY / ITEM_HEIGHT);
      const month = months[index];
      if (month && month !== selectedMonth) setSelectedMonth(month);
    };

    const onDayScrollEnd = (e) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      const index = Math.round(offsetY / ITEM_HEIGHT);
      const day = days[index];
      if (day && day !== selectedDay) setSelectedDay(day);
    };

    const handleYearPress = (year, index) => {
      setSelectedYear(year);
      if (yearRef.current) {
        yearRef.current.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
      }
    };

    const handleMonthPress = (month, index) => {
      setSelectedMonth(month);
      if (monthRef.current) {
        monthRef.current.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
      }
    };

    const handleDayPress = (day, index) => {
      setSelectedDay(day);
      if (dayRef.current) {
        dayRef.current.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
      }
    };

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
              {/* 가운데 선택 라인 */}
              <View style={styles.wheelIndicator} />

              {/* 년 */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>년</Text>
                <ScrollView
                  ref={yearRef}
                  style={styles.wheelScrollView}
                  contentContainerStyle={[
                    styles.wheelContent,
                    { paddingVertical: PADDING_VERTICAL },
                  ]}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                  onMomentumScrollEnd={onYearScrollEnd}
                >
                  {years.map((year, index) => (
                    <TouchableOpacity
                      key={year}
                      style={styles.wheelItem}
                      onPress={() => handleYearPress(year, index)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          year === selectedYear && styles.wheelItemTextSelected,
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
                  ref={monthRef}
                  style={styles.wheelScrollView}
                  contentContainerStyle={[
                    styles.wheelContent,
                    { paddingVertical: PADDING_VERTICAL },
                  ]}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                  onMomentumScrollEnd={onMonthScrollEnd}
                >
                  {months.map((month, index) => (
                    <TouchableOpacity
                      key={month}
                      style={styles.wheelItem}
                      onPress={() => handleMonthPress(month, index)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          month === selectedMonth && styles.wheelItemTextSelected,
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
                  ref={dayRef}
                  style={styles.wheelScrollView}
                  contentContainerStyle={[
                    styles.wheelContent,
                    { paddingVertical: PADDING_VERTICAL },
                  ]}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                  onMomentumScrollEnd={onDayScrollEnd}
                >
                  {days.map((day, index) => (
                    <TouchableOpacity
                      key={day}
                      style={styles.wheelItem}
                      onPress={() => handleDayPress(day, index)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          day === selectedDay && styles.wheelItemTextSelected,
                        ]}
                      >
                        {String(day).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  /** 시간 휠 */
  const TimeWheelPicker = ({ visible, onClose, value, onChange, title }) => {
    const get12HourFormat = (hour24) => {
      if (hour24 === 0) return { hour12: 12, isPM: false };
      if (hour24 < 12) return { hour12: hour24, isPM: false };
      if (hour24 === 12) return { hour12: 12, isPM: true };
      return { hour12: hour24 - 12, isPM: true };
    };

    const initialTime = value ? get12HourFormat(value.getHours()) : { hour12: 12, isPM: false };

    const [selectedHour12, setSelectedHour12] = useState(initialTime.hour12);
    const [selectedAmPm, setSelectedAmPm] = useState(initialTime.isPM ? 'PM' : 'AM');

    const hours12 = Array.from({ length: 12 }, (_, i) => i + 1);
    const amPmOptions = ['AM', 'PM'];

    const amPmRef = useRef(null);
    const hourRef = useRef(null);

    // 모달 열릴 때 스크롤 위치 맞추기
    useEffect(() => {
      if (!visible) return;
      const amPmIndex = amPmOptions.indexOf(selectedAmPm);
      const hourIndex = hours12.indexOf(selectedHour12);

      if (amPmRef.current && amPmIndex >= 0) {
        amPmRef.current.scrollTo({ y: amPmIndex * ITEM_HEIGHT, animated: false });
      }
      if (hourRef.current && hourIndex >= 0) {
        hourRef.current.scrollTo({ y: hourIndex * ITEM_HEIGHT, animated: false });
      }
    }, [visible, selectedAmPm, selectedHour12]);

    const handleConfirm = () => {
      let hour24 = selectedHour12;
      if (selectedAmPm === 'PM' && selectedHour12 !== 12) hour24 = selectedHour12 + 12;
      else if (selectedAmPm === 'AM' && selectedHour12 === 12) hour24 = 0;

      const date = new Date();
      date.setHours(hour24);
      date.setMinutes(0);
      date.setSeconds(0);
      date.setMilliseconds(0);
      onChange(date);
      onClose();
    };

    const onAmPmScrollEnd = (e) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      const index = Math.round(offsetY / ITEM_HEIGHT);
      const val = amPmOptions[index];
      if (val && val !== selectedAmPm) setSelectedAmPm(val);
    };

    const onHourScrollEnd = (e) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      const index = Math.round(offsetY / ITEM_HEIGHT);
      const val = hours12[index];
      if (val && val !== selectedHour12) setSelectedHour12(val);
    };

    const handleAmPmPress = (val, index) => {
      setSelectedAmPm(val);
      if (amPmRef.current) {
        amPmRef.current.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
      }
    };

    const handleHourPress = (val, index) => {
      setSelectedHour12(val);
      if (hourRef.current) {
        hourRef.current.scrollTo({ y: index * ITEM_HEIGHT, animated: true });
      }
    };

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
              {/* 가운데 선택 라인 */}
              <View style={styles.wheelIndicator} />

              {/* AM / PM */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>오전/오후</Text>
                <ScrollView
                  ref={amPmRef}
                  style={styles.wheelScrollView}
                  contentContainerStyle={[
                    styles.wheelContent,
                    { paddingVertical: PADDING_VERTICAL },
                  ]}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                  onMomentumScrollEnd={onAmPmScrollEnd}
                >
                  {amPmOptions.map((val, index) => (
                    <TouchableOpacity
                      key={val}
                      style={styles.wheelItem}
                      onPress={() => handleAmPmPress(val, index)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          val === selectedAmPm && styles.wheelItemTextSelected,
                        ]}
                      >
                        {val}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* 시간 */}
              <View style={styles.wheelColumn}>
                <Text style={styles.wheelLabel}>시간</Text>
                <ScrollView
                  ref={hourRef}
                  style={styles.wheelScrollView}
                  contentContainerStyle={[
                    styles.wheelContent,
                    { paddingVertical: PADDING_VERTICAL },
                  ]}
                  showsVerticalScrollIndicator={false}
                  snapToInterval={ITEM_HEIGHT}
                  decelerationRate="fast"
                  onMomentumScrollEnd={onHourScrollEnd}
                >
                  {hours12.map((hour, index) => (
                    <TouchableOpacity
                      key={hour}
                      style={styles.wheelItem}
                      onPress={() => handleHourPress(hour, index)}
                    >
                      <Text
                        style={[
                          styles.wheelItemText,
                          hour === selectedHour12 && styles.wheelItemTextSelected,
                        ]}
                      >
                        {String(hour).padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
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
        {Platform.OS === 'web'
          ? renderWebInput('startDate', '시작 날짜', startDate, onStartDateChange)
          : (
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
        {Platform.OS === 'web'
          ? renderWebInput('endDate', '종료 날짜', endDate, onEndDateChange)
          : (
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
        {Platform.OS === 'web'
          ? renderWebInput('startTime', '시작 시간', startTime, onStartTimeChange)
          : (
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
        {Platform.OS === 'web'
          ? renderWebInput('endTime', '종료 시간', endTime, onEndTimeChange)
          : (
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

const webInputStyle = {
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
};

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
    height: LABEL_HEIGHT + WHEEL_CONTAINER_HEIGHT,
    position: 'relative',
    paddingHorizontal: 8,
  },
  wheelColumn: {
    flex: 1,
    alignItems: 'center',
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
    height: WHEEL_CONTAINER_HEIGHT,
  },
  wheelContent: {
    alignItems: 'center',
  },
  wheelItem: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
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
  // 가운데 선택 영역 (고정)
  wheelIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: LABEL_HEIGHT + (WHEEL_CONTAINER_HEIGHT - ITEM_HEIGHT) / 2,
    height: ITEM_HEIGHT,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#FFD6C4',
    backgroundColor: 'rgba(255, 102, 0, 0.04)',
    pointerEvents: 'none',
  },
});
