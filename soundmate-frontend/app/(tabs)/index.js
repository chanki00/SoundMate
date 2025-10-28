import { StyleSheet } from 'react-native';
import EditScreenInfo from '../../components/EditScreenInfo';
import { Text, View } from '../../components/Themed';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>👋 SoundMate 홈</Text>
      <Text style={styles.subtitle}>층간소음 기록·분석을 시작해보세요.</Text>
      <View style={styles.separator} />
      <EditScreenInfo path="app/(tabs)/index.js" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: 'bold', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#666' },
  separator: { marginVertical: 24, height: 1, width: '80%', backgroundColor: '#eee' },
});
