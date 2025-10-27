import { StyleSheet, ScrollView } from 'react-native';
import { Text, View } from '../../components/Themed';

export default function ReportScreen() {
  const dummy = [
    { date: '10/24 (목)', avg: 52, peak: 74, count: 7 },
    { date: '10/25 (금)', avg: 48, peak: 70, count: 4 },
    { date: '10/26 (토)', avg: 60, peak: 80, count: 9 },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>📅 주간 리포트</Text>
      {dummy.map((d, i) => (
        <View key={i} style={styles.card}>
          <Text style={styles.date}>{d.date}</Text>
          <Text>이벤트 수: {d.count}회</Text>
          <Text>평균 소음: {d.avg} dB</Text>
          <Text>최고 소음: {d.peak} dB</Text>
        </View>
      ))}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 20 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 16 },
  card: {
    backgroundColor: '#f9f9f9',
    width: '88%',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#eee',
  },
  date: { fontWeight: 'bold', marginBottom: 6 },
});
