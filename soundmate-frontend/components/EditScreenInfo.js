import { StyleSheet, Text, View } from 'react-native';

export default function EditScreenInfo({ path }) {
  return (
    <View>
      <Text style={styles.info}>현재 파일: {path}</Text>
      <Text style={styles.tip}>💡 코드를 저장하면 앱이 자동으로 리로드됩니다.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  info: { fontSize: 14, color: '#666', marginBottom: 4 },
  tip: { color: '#999' },
});
