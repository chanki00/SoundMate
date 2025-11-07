// app/report2.js
import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../components/Themed';
import PageHeader from '../components/PageHeader';
import NavBar from '../components/NavBar';
import { useLocalSearchParams } from 'expo-router';

const COLORS = {
  text: '#1A1A1A',
  sub: '#6B6B6B',
  border: '#A36A43',
  bg: '#FCF5EF',
  tileBg: '#FCF5EF',
  brand: '#F77735',
  brandSoft: '#FFF3EC',
};

export default function Report2() {
  const { roomId: roomIdParam } = useLocalSearchParams();
  const roomId = useMemo(() => {
    const n = Number(roomIdParam);
    return Number.isFinite(n) && n > 0 ? n : 101;
  }, [roomIdParam]);

  return (
    <View style={styles.screen}>
      <PageHeader
        title="내 소리 주간 리포트"
        subtitle={`${roomId}호에서 일주일 간 어떤 소리가 났는지 확인하세요.`}
        rightSlot={
          <NavBar
            title={`${roomId}호`}
            showBottomBorder={false}
            textColor={COLORS.text}
            iconColor={COLORS.text}
            bgColor="transparent"
          />
        }
      />

      <View style={styles.body}>
        <Text style={styles.testText}>리포트2</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  testText: { fontSize: 28, fontWeight: '700', color: COLORS.brand },
});
