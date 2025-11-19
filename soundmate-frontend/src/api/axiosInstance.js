// src/api/axiosInstance.js
import axios from 'axios';

// 환경변수에서 baseURL 가져오기 (없으면 기본값 사용)
// 각 API 경로가 /api/...로 시작하므로 baseURL에는 /api를 포함하지 않음
let BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'https://k13b106.p.ssafy.io';

// baseURL에서 끝의 /api를 제거 (혹시 환경변수에 포함되어 있을 경우 대비)
if (BASE_URL.endsWith('/api')) {
  BASE_URL = BASE_URL.slice(0, -4);
}

const instance = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 요청 인터셉터
instance.interceptors.request.use(
  config => {
    return config;
  },
  error => {
    return Promise.reject(error);
  },
);

// 응답 인터셉터: 에러 처리
instance.interceptors.response.use(
  response => response,
  error => {
    return Promise.reject(error);
  },
);

export default instance;
