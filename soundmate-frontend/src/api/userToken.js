// src/api/userToken.js
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import axiosInstance from './axiosInstance';

/**
 * 디바이스 등록 API 호출
 * @param {string} registrationCode - 8자리 등록 코드
 * @returns {Promise} API 응답
 */
export async function registerDevice(registrationCode) {
  try {
    // 1. FCM 토큰 가져오기
    const deviceToken = await getDeviceToken();

    // 2. 디바이스 정보 가져오기
    const deviceInfo = {
      os: Device.osName?.toLowerCase() || Platform.OS.toLowerCase(),
      appVersion: Constants.expoConfig?.version || '1.0.0',
    };

    // 3. API 호출
    const response = await axiosInstance.post('/room/user-token/register', {
      registrationCode,
      deviceToken,
      deviceInfo,
    });

    return response.data;
  } catch (error) {
    console.error('디바이스 등록 실패:', error);
    throw error;
  }
}

/**
 * FCM 토큰 가져오기
 * @returns {Promise<string>} 디바이스 토큰
 */
async function getDeviceToken() {
  try {
    // Expo Go 환경에서는 실제 FCM 토큰을 받을 수 없으므로 임시 토큰 생성
    if (!Device.isDevice) {
      console.warn('실제 디바이스가 아닙니다. 임시 토큰을 사용합니다.');
      return `expo-device-token-${Date.now()}`;
    }

    // 알림 권한 요청
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      throw new Error('알림 권한이 필요합니다.');
    }

    // Expo Push Token 가져오기
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: Constants.expoConfig?.extra?.eas?.projectId,
    });

    return tokenData.data;
  } catch (error) {
    console.error('FCM 토큰 가져오기 실패:', error);
    // 토큰을 가져오지 못해도 임시 토큰 반환
    return `fallback-token-${Date.now()}`;
  }
}

