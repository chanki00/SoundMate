// app/index.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import Home from './(tabs)/home';
import HouseholdRegisterScreen from './household-register';

export default function Index() {
  const [isRegistered, setIsRegistered] = useState(null); // null = 로딩 중
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkRegistrationStatus();
  }, []);

  const checkRegistrationStatus = async () => {
    try {
      const unitInfoString = await AsyncStorage.getItem('unitInfo');
      if (unitInfoString) {
        const unitInfo = JSON.parse(unitInfoString);
        // building, unit, code가 모두 있어야 등록 완료로 간주
        if (unitInfo.building && unitInfo.unit && unitInfo.code) {
          setIsRegistered(true);
        } else {
          setIsRegistered(false);
        }
      } else {
        setIsRegistered(false);
      }
    } catch (error) {
      console.error('등록 상태 확인 실패:', error);
      setIsRegistered(false);
    } finally {
      setIsLoading(false);
    }
  };

  // 로딩 중
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F77735" />
      </View>
    );
  }

  // 등록되지 않았으면 등록 화면, 등록되었으면 홈 화면
  return isRegistered ? <Home /> : <HouseholdRegisterScreen />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
