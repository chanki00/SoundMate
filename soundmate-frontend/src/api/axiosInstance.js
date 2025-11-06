// src/api/axiosInstance.js
import axios from 'axios';

// 환경변수에서 baseURL 가져오기 (없으면 기본값 사용)
const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://k13b106.p.ssafy.io/api';

console.log('API Base URL:', BASE_URL);

const instance = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 응답 인터셉터: 에러 처리
instance.interceptors.response.use(
  response => response,
  error => {
    // 에러 로깅 (필요시 추가 처리)
    console.error('API Error:', {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      data: error.response?.data,
    });
    return Promise.reject(error);
  },
);

export default instance;
