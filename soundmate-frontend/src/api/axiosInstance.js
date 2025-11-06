// src/api/axiosInstance.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const instance = axios.create({
  baseURL: 'http://k13b106.p.ssafy.io:8080/api', // 👈 서버 주소
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 요청 인터셉터: 세대 정보 자동 첨부
instance.interceptors.request.use(
  async config => {
    try {
      const unitInfoString = await AsyncStorage.getItem('unitInfo');
      if (unitInfoString) {
        const unitInfo = JSON.parse(unitInfoString);
        // 서버와 협의된 헤더 키 이름으로 전달
        if (unitInfo.building) config.headers['X-Building'] = unitInfo.building;
        if (unitInfo.unit) config.headers['X-Unit'] = unitInfo.unit;
        if (unitInfo.code) config.headers['X-Auth-Code'] = unitInfo.code;
      }
    } catch (err) {
      console.warn('세대 정보 읽기 실패:', err);
    }
    return config;
  },
  error => Promise.reject(error),
);

// 응답 인터셉터 (필요시 추가)
instance.interceptors.response.use(
  response => response,
  error => Promise.reject(error),
);

export default instance;
