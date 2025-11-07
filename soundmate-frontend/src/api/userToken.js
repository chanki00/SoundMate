// src/api/userToken.js
import Constants from 'expo-constants';
import * as Device from 'expo-device';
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

    const response = await axiosInstance.post('/api/room/user-token/issue', requestData);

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

    // 서버 에러인 경우 더 명확한 에러 메시지 제공
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      if (status === 500) {
        const serverError = new Error('서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
        serverError.code = 'SERVER_ERROR';
        serverError.status = 500;
        serverError.details = data?.error || data?.message || 'Internal Server Error';
        throw serverError;
      } else if (status === 400) {
        const badRequestError = new Error(data?.message || '잘못된 요청입니다.');
        badRequestError.code = 'BAD_REQUEST';
        badRequestError.status = 400;
        badRequestError.details = data;
        throw badRequestError;
      } else if (status === 404) {
        const notFoundError = new Error('호수를 찾을 수 없습니다.');
        notFoundError.code = 'NOT_FOUND';
        notFoundError.status = 404;
        throw notFoundError;
      }
    }

    throw error;
  }
}

/**
 * 디바이스 등록 API 호출
 * @param {string} registrationCode - 8자리 등록 코드
 * @returns {Promise} API 응답
 */
export async function registerDevice(registrationCode, deviceTokenOverride = undefined) {
  try {
    console.log('디바이스 등록 시작:', { registrationCode });

    // 디바이스 정보 가져오기
    const deviceInfo = {
      os: Device.osName?.toLowerCase() || Platform.OS.toLowerCase(),
      appVersion: Constants.expoConfig?.version || '1.0.0',
    };
    console.log('디바이스 정보:', deviceInfo);

    // API 호출
    // deviceToken은 선택적이거나 null로 전송 (서버가 필수로 요구할 경우)
    const requestData = {
      registrationCode,
      deviceToken: deviceTokenOverride ?? null, // FCM 토큰은 테스트 시 override 가능
      deviceInfo,
    };
    console.log('API 요청 데이터:', requestData);

    const response = await axiosInstance.post('/api/room/user-token/register', requestData);

    console.log('디바이스 등록 성공:', response.data);
    return response.data;
  } catch (error) {
    console.error('디바이스 등록 실패:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      requestData: error.config?.data,
    });
    throw error;
  }
}
