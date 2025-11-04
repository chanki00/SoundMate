// app/(tabs)/sting.js
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../../components/Themed';
import NavBar from '../../components/NavBar';
import { router } from 'expo-router';

export default function StingScreen() {
  return (
    <View style={styles.container}>
      <NavBar title="101 호" showBottomBorder={true} 
        leftLogoSource={require('../../assets/images/logo_graph.png')}
        onPressLeftLogo={() => router.replace('/home')}   // 눌렀을 때 홈으로 가고 싶으면
        leftLogoStyle={{ width: 72, height: 34 }} />
      <View style={styles.body}>
        <Text>내 소리 이벤트 페이지</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  body: { flex: 1, padding: 20, justifyContent: 'center', alignItems: 'center' },
});
