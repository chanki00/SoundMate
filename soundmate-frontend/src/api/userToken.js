// src/api/userToken.js
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { mapRoomNumberToRoomId } from '../utils/room';
import axiosInstance from './axiosInstance';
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

    const requestData = { room_number: normalizedRoomNumber };
    console.log('등록 코드 발급 요청 데이터:', requestData);

    const response = await axiosInstance.post('/api/room/user-token/issue', requestData);

    console.log('등록 코드 발급 응답:', {
      status: response.status,
      data: response.data,
      headers: response.headers,
    });

    let registrationCode = null;

    if (typeof response.data === 'string') {
      registrationCode = response.data;
    } else if (response.data?.registrationCode) {
      registrationCode = response.data.registrationCode;
    } else if (response.data?.code) {
      registrationCode = response.data.code;
    } else if (response.data?.data?.registrationCode) {
      registrationCode = response.data.data.registrationCode;
    } else if (response.data?.data?.code) {
      registrationCode = response.data.data.code;
    } else {
      console.warn('예상하지 못한 응답 형식:', response.data);
      registrationCode = String(response.data);
    }

    if (!registrationCode || typeof registrationCode !== 'string') {
      console.error('등록 코드 추출 실패. 응답 데이터:', response.data);
      throw new Error('등록 코드를 받지 못했습니다. 서버 응답을 확인해주세요.');
    }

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
 * @param {string|{registrationCode:string, roomNumber?:string|number, deviceTokenOverride?:string}} params
 * @param {string} [legacyOverride]
 * @returns {Promise<any>}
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

    // 1) FCM 토큰 확보(override 우선)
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

    // 2) 디바이스 정보
    const deviceInfo = {
      os: Device.osName?.toLowerCase() || Platform.OS.toLowerCase(),
      appVersion: Constants.expoConfig?.version || '1.0.0',
    };
    console.log('디바이스 정보:', deviceInfo);

    // 3) 서버 등록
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

    // 4) 응답 정규화 + 토큰 동기화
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
    return { roomId: null, roomNumber: roomNumberHint ?? null, building: null };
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

  return { roomId: resolvedRoomId, roomNumber, building };
}

/**
 * FCM 토큰 가져오기
 * - 웹: Firebase Web SDK 사용(getFcmTokenForWeb)
 * - 네이티브(Android/iOS): Development/EAS 빌드에서 getDevicePushTokenAsync()
 * @returns {Promise<string>} 디바이스(웹/네이티브) FCM 토큰
 */
async function getDeviceToken() {
  // ── Web (Firebase Web Messaging)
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

      if (error.code === 'FCM_TOKEN_ERROR') throw error;

      const newError = new Error('FCM 토큰을 가져오는 중 오류가 발생했습니다.');
      newError.code = 'FCM_TOKEN_ERROR';
      newError.details = error.message;
      newError.original = error;
      throw newError;
    }
  }

  // ── Native (Android/iOS)
  if (!Device.isDevice) {
    const error = new Error('실제 디바이스가 아닙니다. 개발 빌드를 생성하여 테스트해주세요.');
    error.code = 'NOT_REAL_DEVICE';
    error.details =
      'Expo Go에서는 실제 FCM 토큰을 받을 수 없습니다. Development/EAS 빌드로 실행해주세요.';
    throw error;
  }

  try {
    // 알림 권한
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

    // ✅ FCM 등록 토큰 (Expo Go 불가, Dev/EAS 빌드 필요)
    const { data: nativeToken, type } = await Notifications.getDevicePushTokenAsync();

    // Android 표시 채널 (중요)
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    if (!nativeToken) {
      const error = new Error('FCM 토큰을 받지 못했습니다.');
      error.code = 'TOKEN_DATA_MISSING';
      error.details = 'Firebase/Google Play Services 설정을 확인하세요.';
      throw error;
    }

    console.log('🔑 device push token type:', type); // Android: 'fcm'
    console.log('✅ FCM token:', (nativeToken ?? '').substring(0, 20) + '...');
    return nativeToken;
  } catch (error) {
    console.error('❌ 네이티브 FCM 토큰 가져오기 실패:', {
      message: error.message,
      code: error.code,
      details: error.details,
      stack: error.stack,
    });

    if (error.code) throw error;

    if (error.message && error.message.includes('FirebaseApp is not initialized')) {
      const newError = new Error('Firebase가 초기화되지 않았습니다. FCM 자격 증명을 설정해주세요.');
      newError.code = 'FIREBASE_NOT_INITIALIZED';
      newError.details =
        'Android에서 FCM을 사용하려면 Firebase 설정이 필요합니다.\n\n' +
        '해결 방법:\n' +
        '1) google-services.json을 android/app 경로에 배치하고 app.json의 android.googleServicesFile 설정\n' +
        '2) 패키지명(expo.android.package)과 Firebase Android 앱 패키지명 일치 확인\n' +
        '3) Development/EAS 빌드로 실행 (Expo Go X)';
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
