import React from 'react';
import { View, Text } from '../../components/Themed';

export default function HomeScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 22 }}>안녕하세요 SoundMate!</Text>
      <Text style={{ fontSize: 18 }}>Welcome to the Noise Analysis App</Text>
    </View>
  );
}
