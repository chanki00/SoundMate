// src/api/userToken.js
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import axiosInstance from './axiosInstance';

/**
 * 등록 코드 발급 API 호출
 * @param {number|string} roomId - 호수 (roomId)
 * @returns {Promise<string>} 8자리 등록 코드
 */
export async function issueRegistrationCode(roomId) {
  try {
    console.log('등록 코드 발급 시작:', { roomId });

    // roomId를 숫자로 변환
    const roomIdNumber = typeof roomId === 'string' ? parseInt(roomId, 10) : roomId;

    if (isNaN(roomIdNumber)) {
      throw new Error('유효하지 않은 호수입니다.');
    }

    // API 호출
    const requestData = { roomId: roomIdNumber };
    console.log('등록 코드 발급 요청 데이터:', requestData);

    const response = await axiosInstance.post('/room/user-token/issue', requestData);

    console.log('등록 코드 발급 응답:', {
      status: response.status,
      data: response.data,
      headers: response.headers,
    });

    // 응답에서 등록 코드 추출
    // 응답 형식이 여러 가지일 수 있으므로 다양한 경우 처리
    let registrationCode = null;

    if (typeof response.data === 'string') {
      // 응답이 문자열인 경우
      registrationCode = response.data;
    } else if (response.data?.registrationCode) {
      // { registrationCode: "..." } 형식
      registrationCode = response.data.registrationCode;
    } else if (response.data?.code) {
      // { code: "..." } 형식
      registrationCode = response.data.code;
    } else if (response.data?.data?.registrationCode) {
      // { data: { registrationCode: "..." } } 형식
      registrationCode = response.data.data.registrationCode;
    } else if (response.data?.data?.code) {
      // { data: { code: "..." } } 형식
      registrationCode = response.data.data.code;
    } else {
      // 응답 전체를 문자열로 변환 시도
      console.warn('예상하지 못한 응답 형식:', response.data);
      registrationCode = String(response.data);
    }

    if (!registrationCode || typeof registrationCode !== 'string') {
      console.error('등록 코드 추출 실패. 응답 데이터:', response.data);
      throw new Error('등록 코드를 받지 못했습니다. 서버 응답을 확인해주세요.');
    }

    // 8자리 숫자인지 확인 (경고만, 계속 진행)
    if (registrationCode.length !== 8 || !/^\d+$/.test(registrationCode)) {
      console.warn('등록 코드 형식이 예상과 다릅니다:', registrationCode);
    }

    console.log('등록 코드 추출 성공:', registrationCode);
    return registrationCode;
  } catch (error) {
    console.error('등록 코드 발급 실패:', {
      message: error.message,
      code: error.code,
      response: error.response?.data,
      status: error.response?.status,
      config: {
        url: error.config?.url,
        method: error.config?.method,
        data: error.config?.data,
      },
    });
    throw error;
  }
}

/**
 * 디바이스 등록 API 호출
 * @param {string} registrationCode - 8자리 등록 코드
 * @returns {Promise} API 응답
 */
export async function registerDevice(registrationCode) {
  try {
    console.log('디바이스 등록 시작:', { registrationCode });

    // 1. FCM 토큰 가져오기
    const deviceToken = await getDeviceToken();
    console.log('디바이스 토큰 획득:', deviceToken?.substring(0, 20) + '...');

    // 2. 디바이스 정보 가져오기
    const deviceInfo = {
      os: Device.osName?.toLowerCase() || Platform.OS.toLowerCase(),
      appVersion: Constants.expoConfig?.version || '1.0.0',
    };
    console.log('디바이스 정보:', deviceInfo);

    // 3. API 호출
    const requestData = {
      registrationCode,
      deviceToken,
      deviceInfo,
    };
    console.log('API 요청 데이터:', {
      ...requestData,
      deviceToken: deviceToken?.substring(0, 20) + '...',
    });

    const response = await axiosInstance.post('/room/user-token/register', requestData);

    console.log('디바이스 등록 성공:', response.data);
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
