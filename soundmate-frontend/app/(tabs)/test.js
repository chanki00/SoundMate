import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { Text } from 'react-native-paper';
import DateTimePicker from '../../components/DateTimePicker.js';
import ListCard from '../../components/ListCard.js'; // ShellCard → Card로 변경
import ToggleButton from '../../components/ToggleButton.js';

export default function ExampleScreen() {
  const [sort, setSort] = useState('date');
  const [tab, setTab] = useState('all');

  // DateTimePicker 상태
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);

  // 테스트용 소음 일정 데이터
  const noiseData = [
    {
      id: '1',
      unit: '205호',
      title: '인테리어 공사',
      date: '10/22 ~ 11/13',
      time: '09:00 ~ 18:00',
      level: 'very_high',
    },
    {
      id: '2',
      unit: '505호',
      title: '이사',
      date: '10/30',
      time: '10:00 ~ 17:00',
      level: 'high',
    },
    {
      id: '3',
      unit: '403호',
      title: '악기 연습',
      date: '11/01',
      time: '14:00 ~ 16:00',
      level: 'normal',
    },
  ];

  const levelMap = {
    very_high: { label: '매우 높음', color: '#E53935' },
    high: { label: '높음', color: '#FB8C00' },
    normal: { label: '보통', color: '#43A047' },
  };

  return (
    <View style={{ padding: 20 }}>
      {/* DateTimePicker 테스트 */}
      <View style={{ marginTop: 40, marginBottom: 24 }}>
        <Text style={{ fontSize: 18, fontWeight: '700', marginBottom: 16 }}>
          DateTimePicker 테스트
        </Text>
        <DateTimePicker
          startDate={startDate}
          endDate={endDate}
          startTime={startTime}
          endTime={endTime}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onStartTimeChange={setStartTime}
          onEndTimeChange={setEndTime}
        />
      </View>

      {/* 2개짜리 토글 */}
      <ToggleButton
        options={[
          { label: '날짜', value: 'date' },
          { label: '거리', value: 'distance' },
        ]}
        value={sort}
        onValueChange={setSort}
      />

      {/* 4개짜리 토글 */}
      <View style={{ marginTop: 20, marginBottom: 24 }}>
        <ToggleButton
          options={[
            { label: '전체', value: 'all' },
            { label: '찌르기 알림', value: 'alert' },
            { label: '내 찌르기', value: 'myAlert' },
            { label: '내 소리', value: 'mySound' },
          ]}
          value={tab}
          onValueChange={setTab}
        />
      </View>

      {/* 소음 일정 리스트 */}
      <FlatList
        data={noiseData}
        keyExtractor={item => item.id}
        renderItem={({ item }) => {
          const info = levelMap[item.level];
          return (
            <ListCard
              accentColor="#FF6600"
              bgColor="#FFFFFF"
              borderColor="#FFD6C4"
              style={{ marginBottom: 12 }}
            >
              {/* 상단: 호수 + 제목 */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: '#FF6600',
                    marginRight: 12,
                  }}
                >
                  {item.unit}
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>{item.title}</Text>
              </View>

              {/* 하단: 날짜 / 시간 / 예상 소음 수준 */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                <Meta label="날짜" text={item.date} />
                <Meta label="시간" text={item.time} />
                <Meta label="예상 소음 수준" text={info.label} color={info.color} />
              </View>
            </ListCard>
          );
        }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 50 }}
      />
    </View>
  );
}

function Meta({ label, text, color }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: '#555' }}>{label}:</Text>
      <Text style={{ fontSize: 13, color: color || '#555' }}>{text}</Text>
    </View>
  );
}
