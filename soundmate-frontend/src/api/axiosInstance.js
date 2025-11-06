// src/api/axiosInstance.js
import axios from 'axios';
import { Platform } from 'react-native';
import { getItem } from '../utils/storage';

/**
 * BASE URL 우선순위
 * 1) EXPO_PUBLIC_API_BASE_URL  (환경 변수로 설정된 값)
 * 2) 플랫폼 별 기본값
 *    - web     : http://k13b106.p.ssafy.io:8080/api   (포트 8080 사용)
 *    - native  : http://k13b106.p.ssafy.io:8080/api   (포트 8080 사용)
 *
 * 참고: 서버 주소가 다르면 프로젝트 루트에 .env 파일 생성 후 설정
 * 예: EXPO_PUBLIC_API_BASE_URL=http://k13b106.p.ssafy.io:8080/api
 * 예: EXPO_PUBLIC_API_BASE_URL=https://your-server.com/api
 *
 * .env 파일 생성 후 앱 재시작 필요!
 */
const FALLBACK_WEB = 'http://k13b106.p.ssafy.io:8080/api'; // 포트 8080 사용
const FALLBACK_NATIVE = 'http://k13b106.p.ssafy.io:8080/api'; // 포트 8080 사용

const BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || (Platform.OS === 'web' ? FALLBACK_WEB : FALLBACK_NATIVE);

// BASE_URL 로그 출력 (디버깅용)
console.log('API Base URL:', BASE_URL, '(Platform:', Platform.OS + ')');

const instance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000, // 10초 -> 30초로 증가
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  // 2xx만 성공 처리
  validateStatus: status => status >= 200 && status < 300,
});

// 요청 인터셉터: 세대 정보 자동 첨부
instance.interceptors.request.use(
  async config => {
    try {
      // 디버깅: 요청 상세 로그
      console.log('API 요청 상세:', {
        method: config.method?.toUpperCase(),
        baseURL: config.baseURL,
        url: config.url,
        fullURL: `${config.baseURL}${config.url}`,
        headers: config.headers,
        data: config.data,
        platform: Platform.OS,
      });

      const unitInfoString = await getItem('unitInfo');
      if (unitInfoString) {
        const unitInfo = JSON.parse(unitInfoString);
        // 서버 협의 키 이름에 맞게 전달하세요.
        if (unitInfo.building) config.headers['X-Building'] = String(unitInfo.building);
        if (unitInfo.unit) config.headers['X-Unit'] = String(unitInfo.unit);
        if (unitInfo.code) config.headers['X-Auth-Code'] = String(unitInfo.code);
      }

      // FormData면 Content-Type 자동 처리(경계값 포함) 위해 제거
      if (config.data instanceof FormData) {
        const { ['Content-Type']: _omit, ...rest } = config.headers || {};
        config.headers = rest;
      }
    } catch (err) {
      console.warn('세대 정보 읽기 실패:', err);
    }
    return config;
  },
  error => Promise.reject(error),
);

// 응답 인터셉터: 에러 정규화
instance.interceptors.response.use(
  response => {
    // 성공 응답 로그
    console.log('API 응답 성공:', {
      status: response.status,
      url: response.config?.url,
    });
    return response;
  },
  error => {
    // 디버깅: 에러 상세 로그
    console.error('API 에러:', {
      message: error.message,
      code: error.code,
      url: error.config?.url,
      baseURL: error.config?.baseURL,
      hasResponse: !!error.response,
      responseStatus: error.response?.status,
      responseData: error.response?.data,
    });

    // 네트워크/타임아웃/CORS 에러
    if (!error.response) {
      // CORS 에러 감지
      const isCorsError =
        error.message === 'Network Error' ||
        error.code === 'ERR_NETWORK' ||
        (error.message && error.message.includes('CORS'));

      const errorMessage = isCorsError
        ? 'CORS 에러: 서버에서 CORS 설정이 필요합니다. 서버 관리자에게 문의하거나 네이티브 앱에서 테스트해주세요.'
        : error.message || 'Network Error';

      const normalizedError = {
        code: isCorsError ? 'CORS_ERROR' : 'NETWORK_ERROR',
        message: errorMessage,
        original: error,
        // 원본 error도 함께 전달하여 호환성 유지
        response: null,
      };
      // 원본 axios error의 속성도 유지
      Object.setPrototypeOf(normalizedError, error);
      return Promise.reject(normalizedError);
    }
    // 서버 에러 정규화
    const { status, data, statusText } = error.response;
    const normalizedError = {
      code: status,
      message: data?.message || statusText || 'Request failed',
      data,
      original: error,
      // 원본 error.response도 함께 전달하여 호환성 유지
      response: error.response,
    };
    // 원본 axios error의 속성도 유지
    Object.setPrototypeOf(normalizedError, error);
    return Promise.reject(normalizedError);
  },
);

export default instance;
