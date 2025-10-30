import React, { useState } from 'react';
import { View } from 'react-native';
import ToggleButton from '../../components/ToggleButton.js';

export default function ExampleScreen() {
  const [sort, setSort] = useState('date');
  const [tab, setTab] = useState('all');

  return (
    <View style={{ padding: 20 }}>
      {/* 2개짜리 예시 */}
      <ToggleButton
        options={[
          { label: '날짜', value: 'date' },
          { label: '거리', value: 'distance' },
        ]}
        value={sort}
        onValueChange={setSort}
      />

      {/* 4개짜리 예시 */}
      <View style={{ marginTop: 20 }}>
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
    </View>
  );
}
