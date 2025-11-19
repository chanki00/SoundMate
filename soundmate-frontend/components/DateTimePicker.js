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
  // 날짜 제한
  minStartDate,
  minEndDate,
  // 시간 제한 (0-23)
  minTime = 0,
  maxTime = 23,
  // 종료 시간 최소값 (시작 시간 이후)
  minEndTime,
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
  const renderWebInput = (type, label, value, onChange, minDate, minHour, maxHour) => {
    if (Platform.OS !== 'web') return null;

    if (type === 'startDate' || type === 'endDate') {
      const minDateStr = minDate ? formatDate(minDate) : '';
      return React.createElement('input', {
        type: 'date',
        value: value ? formatDate(value) : '',
        min: minDateStr,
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
  const DateWheelPicker = ({ visible, onClose, value, onChange, title, minDate }) => {
    const currentYear = new Date().getFullYear();
    const minYear = minDate ? minDate.getFullYear() : 2025;
    const maxYear = Math.max(currentYear, minYear) + 50;

    const initialYear = value ? Math.max(value.getFullYear(), minYear) : Math.max(currentYear, minYear);

    const [selectedYear, setSelectedYear] = useState(initialYear);
    const [selectedMonth, setSelectedMonth] = useState(
      value ? value.getMonth() + 1 : (minDate ? minDate.getMonth() + 1 : new Date().getMonth() + 1),
    );
    const [selectedDay, setSelectedDay] = useState(
      value ? value.getDate() : (minDate ? minDate.getDate() : new Date().getDate()),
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
      // minDate 체크
      if (minDate) {
        const minDateOnly = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
        const selectedDateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        if (selectedDateOnly < minDateOnly) {
          // 최소 날짜보다 이전이면 최소 날짜로 설정
          onChange(minDate);
          onClose();
          return;
        }
      }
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
                  {years.map((year, index) => {
                    // minDate 체크: 해당 연도가 minDate보다 이전이면 비활성화
                    const isDisabled = minDate && year < minDate.getFullYear();
                    return (
                      <TouchableOpacity
                        key={year}
                        style={[styles.wheelItem, isDisabled && styles.wheelItemDisabled]}
                        onPress={() => !isDisabled && handleYearPress(year, index)}
                        disabled={isDisabled}
                      >
                        <Text
                          style={[
                            styles.wheelItemText,
                            year === selectedYear && styles.wheelItemTextSelected,
                            isDisabled && styles.wheelItemTextDisabled,
                          ]}
                        >
                          {year}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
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
                  {months.map((month, index) => {
                    // minDate 체크: 선택된 연도가 minDate 연도와 같고, 월이 minDate보다 이전이면 비활성화
                    const isDisabled =
                      minDate &&
                      selectedYear === minDate.getFullYear() &&
                      month < minDate.getMonth() + 1;
                    return (
                      <TouchableOpacity
                        key={month}
                        style={[styles.wheelItem, isDisabled && styles.wheelItemDisabled]}
                        onPress={() => !isDisabled && handleMonthPress(month, index)}
                        disabled={isDisabled}
                      >
                        <Text
                          style={[
                            styles.wheelItemText,
                            month === selectedMonth && styles.wheelItemTextSelected,
                            isDisabled && styles.wheelItemTextDisabled,
                          ]}
                        >
                          {String(month).padStart(2, '0')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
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
                  {days.map((day, index) => {
                    // minDate 체크: 선택된 연도/월이 minDate와 같고, 일이 minDate보다 이전이면 비활성화
                    const isDisabled =
                      minDate &&
                      selectedYear === minDate.getFullYear() &&
                      selectedMonth === minDate.getMonth() + 1 &&
                      day < minDate.getDate();
                    return (
                      <TouchableOpacity
                        key={day}
                        style={[styles.wheelItem, isDisabled && styles.wheelItemDisabled]}
                        onPress={() => !isDisabled && handleDayPress(day, index)}
                        disabled={isDisabled}
                      >
                        <Text
                          style={[
                            styles.wheelItemText,
                            day === selectedDay && styles.wheelItemTextSelected,
                            isDisabled && styles.wheelItemTextDisabled,
                          ]}
                        >
                          {String(day).padStart(2, '0')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  /** 시간 휠 */
  const TimeWheelPicker = ({ visible, onClose, value, onChange, title, minHour = 0, maxHour = 23, isEndTime = false, startTimeValue = null }) => {
    const get12HourFormat = (hour24) => {
      if (hour24 === 0) return { hour12: 12, isPM: false };
      if (hour24 < 12) return { hour12: hour24, isPM: false };
      if (hour24 === 12) return { hour12: 12, isPM: true };
      return { hour12: hour24 - 12, isPM: true };
    };

    // 초기값 설정 (제한 없이 자유롭게)
    const getInitialHour = () => {
      if (value) {
        const hour24 = value.getHours();
        return get12HourFormat(hour24);
      }
      // 기본값 12시
      return { hour12: 12, isPM: false };
    };

    const initialTime = getInitialHour();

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

      // 종료 시간인 경우 시작 시간 이후만 선택 가능
      if (isEndTime && startTimeValue) {
        const startHour24 = startTimeValue.getHours();
        if (hour24 < startHour24) {
          hour24 = startHour24;
        }
      }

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
                  {amPmOptions.map((val, index) => {
                    // 종료 시간인 경우 시작 시간에 따라 AM/PM 비활성화
                    let isDisabled = false;
                    if (isEndTime && startTimeValue) {
                      const startHour24 = startTimeValue.getHours();
                      // AM: 0-11시, PM: 12-23시
                      if (val === 'AM' && startHour24 >= 12) {
                        isDisabled = true;
                      } else if (val === 'PM' && startHour24 < 12) {
                        // PM이지만 시작 시간이 12시 이전이면 비활성화하지 않음 (같은 날짜가 아닐 수 있음)
                        // 실제로는 시간 선택에서 처리
                      }
                    }
                    
                    return (
                      <TouchableOpacity
                        key={val}
                        style={[styles.wheelItem, isDisabled && styles.wheelItemDisabled]}
                        onPress={() => !isDisabled && handleAmPmPress(val, index)}
                        disabled={isDisabled}
                      >
                        <Text
                          style={[
                            styles.wheelItemText,
                            val === selectedAmPm && styles.wheelItemTextSelected,
                            isDisabled && styles.wheelItemTextDisabled,
                          ]}
                        >
                          {val}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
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
                  {hours12.map((hour, index) => {
                    // 24시간 형식으로 변환
                    let hour24 = hour;
                    if (selectedAmPm === 'PM' && hour !== 12) hour24 = hour + 12;
                    else if (selectedAmPm === 'AM' && hour === 12) hour24 = 0;
                    
                    // 종료 시간인 경우 시작 시간 이전은 비활성화
                    let isDisabled = false;
                    if (isEndTime && startTimeValue) {
                      const startHour24 = startTimeValue.getHours();
                      isDisabled = hour24 < startHour24;
                    }
                    
                    return (
                      <TouchableOpacity
                        key={hour}
                        style={[styles.wheelItem, isDisabled && styles.wheelItemDisabled]}
                        onPress={() => !isDisabled && handleHourPress(hour, index)}
                        disabled={isDisabled}
                      >
                        <Text
                          style={[
                            styles.wheelItemText,
                            hour === selectedHour12 && styles.wheelItemTextSelected,
                            isDisabled && styles.wheelItemTextDisabled,
                          ]}
                        >
                          {String(hour).padStart(2, '0')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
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
          minDate={minStartDate}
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
          minDate={minEndDate}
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
          minHour={minTime}
          maxHour={maxTime}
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
          minHour={minTime}
          maxHour={maxTime}
          isEndTime={true}
          startTimeValue={startTime}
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
          ? renderWebInput('startDate', '시작 날짜', startDate, onStartDateChange, minStartDate)
          : (
            <>
              {renderDatePickerButton(startDate, () => setShowStartDateModal(true), 'YYYY-MM-DD')}
              <DateWheelPicker
                visible={showStartDateModal}
                onClose={() => setShowStartDateModal(false)}
                value={startDate || new Date()}
                onChange={onStartDateChange}
                title="시작 날짜 선택"
                minDate={minStartDate}
              />
            </>
          )}
      </View>

      {/* 종료 날짜 */}
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>종료 날짜</Text>
        {Platform.OS === 'web'
          ? renderWebInput('endDate', '종료 날짜', endDate, onEndDateChange, minEndDate)
          : (
            <>
              {renderDatePickerButton(endDate, () => setShowEndDateModal(true), 'YYYY-MM-DD')}
              <DateWheelPicker
                visible={showEndDateModal}
                onClose={() => setShowEndDateModal(false)}
                value={endDate || new Date()}
                onChange={onEndDateChange}
                title="종료 날짜 선택"
                minDate={minEndDate}
              />
            </>
          )}
      </View>

      {/* 시작 시간 */}
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>시작 시간</Text>
        {Platform.OS === 'web'
          ? renderWebInput('startTime', '시작 시간', startTime, onStartTimeChange, null, minTime, maxTime)
          : (
            <>
              {renderTimePickerButton(startTime, () => setShowStartTimeModal(true), 'HH:MM')}
              <TimeWheelPicker
                visible={showStartTimeModal}
                onClose={() => setShowStartTimeModal(false)}
                value={startTime || new Date()}
                onChange={onStartTimeChange}
                title="시작 시간 선택"
                minHour={minTime}
                maxHour={maxTime}
              />
            </>
          )}
      </View>

      {/* 종료 시간 */}
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>종료 시간</Text>
        {Platform.OS === 'web'
          ? renderWebInput('endTime', '종료 시간', endTime, onEndTimeChange, null, minTime, maxTime)
          : (
            <>
              {renderTimePickerButton(endTime, () => setShowEndTimeModal(true), 'HH:MM')}
              <TimeWheelPicker
                visible={showEndTimeModal}
                onClose={() => setShowEndTimeModal(false)}
                value={endTime || new Date()}
                onChange={onEndTimeChange}
                title="종료 시간 선택"
                minHour={minTime}
                maxHour={maxTime}
                isEndTime={true}
                startTimeValue={startTime}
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
  wheelItemDisabled: {
    opacity: 0.3,
  },
  wheelItemTextDisabled: {
    color: '#CCC',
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
