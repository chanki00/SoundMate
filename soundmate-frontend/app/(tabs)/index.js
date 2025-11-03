import React, { useState } from 'react';
import { View, Text } from '../../components/Themed'; // 프로젝트 테마 컴포넌트 유지
import { StyleSheet } from 'react-native';
import BaseButton from '../../components/BaseButton';

export default function HomeScreen() {
  const [disabled, setDisabled] = useState(true);

  return (
    <View style={[styles.container, styles.bg]}>
      <Text style={styles.title}>안녕하세요 SoundMate!</Text>
      <Text style={styles.subtitle}>Welcome to the Noise Analysis App</Text>

      <View style={styles.row}>
        <BaseButton variant="secondary" onPress={() => console.log('선택 취소')} bgTone="warm">
          선택 취소
        </BaseButton>

        <BaseButton
          variant="primary"
          disabled={disabled}
          onPress={() => console.log('찌르기 요청')}
          width={200}
        >
          {disabled ? '찌르기 요청(비활성)' : '찌르기 요청'}
        </BaseButton>
      </View>

      {/* 상태 토글용 */}
      <BaseButton
        variant="secondary"
        onPress={() => setDisabled(v => !v)}
        style={{ marginTop: 16 }}
      >
        {disabled ? 'Primary 활성화로 보기' : 'Primary 비활성로 보기'}
      </BaseButton>
    </View>
  );
}

const styles = StyleSheet.create({
  bg: {
    backgroundColor: '#FCF5EF', // 연한 주황 배경
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  title: { fontSize: 22, marginBottom: 4 },
  subtitle: { fontSize: 16, marginBottom: 18, opacity: 0.85 },
  row: { flexDirection: 'row', gap: 12 },
});
