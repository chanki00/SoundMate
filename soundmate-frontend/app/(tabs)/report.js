// app/(tabs)/report.js
import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text } from '../../components/Themed';
import NavBar from '../../components/NavBar';
import { router } from 'expo-router';

export default function Report() {
  return (
    <View style={styles.screen}>
      {/* 상단 NavBar: 흰 배경 / 검정 글씨 */}
      <NavBar
        title="101호"
        showBottomBorder
        textColor="#242424"
        iconColor="#242424"
        bgColor="#FFFFFF"
        leftLogoSource={require('../../assets/images/logo_graph.png')}
        onPressLeftLogo={() => router.replace('/home')}   // 눌렀을 때 홈으로 가고 싶으면
        leftLogoStyle={{ width: 72, height: 34 }}            // 페이지별 사이즈 조절도 가능
      />

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.title}>이벤트·데시벨 기반 리포트</Text>
        <Text style={styles.desc}>
          최근 7일/30일 이벤트 요약, 최고 dB, 평균 dB, 시간대 분포 등을 여기에 표시합니다.
        </Text>

        {/* 카드 예시 */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>이번 주 요약</Text>
          <Text style={styles.cardText}>이벤트 12건 · 최고 62dB · 야간 3건</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>시간대 분포</Text>
          <Text style={styles.cardText}>22–24시 구간이 상대적으로 높음</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  body: { padding: 16, gap: 12 },
  title: { fontSize: 18, fontWeight: '700', color: '#242424' },
  desc: { fontSize: 13, color: '#555' },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#242424', marginBottom: 6 },
  cardText: { fontSize: 13, color: '#555' },
});
