import { StyleSheet, Pressable } from 'react-native';
import { Text, View } from '../components/Themed';
import { useRouter } from 'expo-router';

export default function ModalScreen() {
  const router = useRouter();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>모달 내용</Text>
      <Pressable onPress={() => router.back()} style={styles.btn}>
        <Text style={{ color: '#fff' }}>닫기</Text>
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 16 },
  btn: { backgroundColor: '#5A45FF', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
});
