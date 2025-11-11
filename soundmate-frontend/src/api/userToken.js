// src/api/userToken.js
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import axiosInstance from './axiosInstance';
import { mapRoomNumberToRoomId } from '../utils/room';
import { syncFcmToken } from './fcmTokens';

/**
 * 등록 코드 발급 API 호출
 * @param {number|string} roomNumber - 호수 (room_number)
 * @returns {Promise<string>} 8자리 등록 코드
 */
export async function issueRegistrationCode(roomNumber) {
  try {
    const normalizedRoomNumber = String(roomNumber ?? '').trim();
    console.log('등록 코드 발급 시작:', { room_number: normalizedRoomNumber });

    if (!normalizedRoomNumber || !/^\d+$/.test(normalizedRoomNumber)) {
      throw new Error('유효하지 않은 호수입니다.');
    }

    // API 호출
    const requestData = { room_number: normalizedRoomNumber };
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
export async function registerDevice(params, legacyOverride) {
  let registrationCode = params;
  let roomNumberHint;
  let deviceTokenOverride = legacyOverride;

  if (typeof params === 'object' && params !== null) {
    registrationCode = params.registrationCode;
    roomNumberHint = params.roomNumber ?? params.room_number ?? params.unit;
    deviceTokenOverride =
      params.deviceTokenOverride !== undefined ? params.deviceTokenOverride : legacyOverride;
  }

  try {
    console.log('디바이스 등록 시작:', { registrationCode });

    // 1. FCM 토큰 가져오기 (override가 없으면 자동 획득)
    let deviceToken = deviceTokenOverride;
    if (deviceToken) {
      console.log('✅ 전달받은 디바이스 토큰 사용:', (deviceToken ?? '').substring(0, 20) + '...');
    } else {
      try {
        deviceToken = await getDeviceToken();
        console.log('✅ 디바이스 토큰 획득 성공:', (deviceToken ?? '').substring(0, 20) + '...');
      } catch (tokenError) {
        console.error('❌ FCM 토큰 가져오기 실패:', tokenError);

        const error = new Error(
          tokenError.details || tokenError.message || 'FCM 토큰을 가져올 수 없습니다.',
        );
        error.code = tokenError.code || 'FCM_TOKEN_ERROR';
        error.original = tokenError;
        throw error;
      }
    }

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
      deviceToken: (deviceToken ?? '').substring(0, 20) + '...',
    });

    const response = await axiosInstance.post('/api/room/user-token/register', requestData);

    console.log('디바이스 등록 성공:', response.data);

    const normalizedRoomInfo = normalizeRegistrationResponse(response?.data, {
      roomNumberHint,
      registrationCode,
    });

    if (normalizedRoomInfo.roomId) {
      try {
        await syncFcmToken(normalizedRoomInfo.roomId, deviceToken);
      } catch (syncError) {
        console.error('FCM 토큰 동기화 실패:', {
          message: syncError.message,
          status: syncError.response?.status,
          data: syncError.response?.data,
        });
        throw syncError;
      }
    } else {
      console.warn('roomId를 확인할 수 없어 FCM 토큰을 동기화하지 못했습니다.');
    }

    return {
      ...response.data,
      roomId: normalizedRoomInfo.roomId ?? response.data?.roomId,
      roomNumber: normalizedRoomInfo.roomNumber ?? response.data?.roomNumber,
      building: normalizedRoomInfo.building ?? response.data?.building,
      deviceToken,
    };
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

function normalizeRegistrationResponse(raw, { roomNumberHint, registrationCode }) {
  if (!raw) {
    return {
      roomId: null,
      roomNumber: roomNumberHint ?? null,
      building: null,
    };
  }

  const roomNumber =
    raw?.roomNumber ??
    raw?.room_number ??
    raw?.room?.number ??
    roomNumberHint ??
    raw?.unit ??
    raw?.room?.name ??
    null;

  const building =
    raw?.building ??
    raw?.buildingName ??
    raw?.room?.building ??
    raw?.room?.buildingName ??
    raw?.room?.dong ??
    raw?.dong ??
    null;

  const roomIdCandidate =
    raw?.roomId ??
    raw?.room_id ??
    raw?.room?.id ??
    raw?.room?.roomId ??
    raw?.data?.roomId ??
    raw?.data?.room_id ??
    null;

  const resolvedRoomId =
    roomIdCandidate ??
    (roomNumber ? mapRoomNumberToRoomId(roomNumber) : null) ??
    (registrationCode ? mapRoomNumberToRoomId(registrationCode) : null);

  return {
    roomId: resolvedRoomId,
    roomNumber,
    building,
  };
}

/**
 * FCM 토큰 가져오기
 * @returns {Promise<string>} 디바이스 토큰
 * @throws {Error} 토큰을 가져올 수 없을 때 에러 발생
 */
async function getDeviceToken() {
  // 웹 환경: Firebase Web SDK 사용
  if (Platform.OS === 'web') {
    try {
      const { getFcmTokenForWeb } = await import('../lib/firebaseWebPush');
      const token = await getFcmTokenForWeb();

      if (token) {
        console.log('✅ 웹 FCM 토큰 획득 성공:', (token ?? '').substring(0, 20) + '...');
        return token;
      }

      const error = new Error('FCM 토큰을 가져올 수 없습니다. 알림 권한을 허용해주세요.');
      error.code = 'FCM_TOKEN_ERROR';
      error.details = '알림 권한이 거부되었거나 브라우저가 FCM을 지원하지 않습니다.';
      throw error;
    } catch (error) {
      console.error('❌ 웹 FCM 토큰 가져오기 실패:', {
        message: error.message,
        code: error.code,
        stack: error.stack,
      });

      if (error.code === 'FCM_TOKEN_ERROR') {
        throw error;
      }

      const newError = new Error('FCM 토큰을 가져오는 중 오류가 발생했습니다.');
      newError.code = 'FCM_TOKEN_ERROR';
      newError.details = error.message;
      newError.original = error;
      throw newError;
    }
  }

  // 네이티브 환경 (Android/iOS)
  if (!Device.isDevice) {
    const error = new Error('실제 디바이스가 아닙니다. 개발 빌드를 생성하여 테스트해주세요.');
    error.code = 'NOT_REAL_DEVICE';
    error.details =
      'Expo Go에서는 실제 FCM 토큰을 받을 수 없습니다. npx expo run:android 또는 npx expo run:ios로 빌드하세요.';
    throw error;
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      const error = new Error('알림 권한이 필요합니다. 설정에서 알림 권한을 허용해주세요.');
      error.code = 'NOTIFICATION_PERMISSION_DENIED';
      error.details = '알림 권한이 거부되었습니다.';
      throw error;
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;

    if (!projectId) {
      const error = new Error('EAS Project ID가 설정되지 않았습니다.');
      error.code = 'MISSING_PROJECT_ID';
      error.details = 'app.json의 extra.eas.projectId를 확인해주세요.';
      throw error;
    }

    console.log('Expo Push Token 요청 중... (projectId:', projectId + ')');
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });

    if (tokenData?.data) {
      console.log(
        '✅ 네이티브 FCM 토큰 획득 성공:',
        (tokenData.data ?? '').substring(0, 20) + '...',
      );
      return tokenData.data;
    }

    const error = new Error('토큰 데이터를 받지 못했습니다.');
    error.code = 'TOKEN_DATA_MISSING';
    error.details = '서버에서 토큰을 반환하지 않았습니다.';
    throw error;
  } catch (error) {
    console.error('❌ 네이티브 FCM 토큰 가져오기 실패:', {
      message: error.message,
      code: error.code,
      details: error.details,
      stack: error.stack,
    });

    if (error.code) {
      throw error;
    }

    if (error.message && error.message.includes('FirebaseApp is not initialized')) {
      const newError = new Error('Firebase가 초기화되지 않았습니다. FCM 자격 증명을 설정해주세요.');
      newError.code = 'FIREBASE_NOT_INITIALIZED';
      newError.details =
        'Android에서 FCM을 사용하려면 Firebase 설정이 필요합니다.\n\n' +
        '해결 방법:\n' +
        '1. https://docs.expo.dev/push-notifications/fcm-credentials/ 가이드를 따라 FCM 자격 증명 설정\n' +
        '2. app.json에 expo-notifications 플러그인 추가 확인\n' +
        '3. npx expo prebuild 후 다시 빌드';
      newError.original = error;
      throw newError;
    }

    const newError = new Error('FCM 토큰을 가져오는 중 오류가 발생했습니다.');
    newError.code = 'FCM_TOKEN_ERROR';
    newError.details = error.message;
    newError.original = error;
    throw newError;
  }
}
