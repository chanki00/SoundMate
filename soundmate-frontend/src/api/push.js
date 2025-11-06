// src/api/push.js
import http from '../api/axiosInstance.js';

/**
 * 웹 FCM 토큰을 서버에 등록
 * @param {string} fcmToken
 * 서버 엔드포인트 예시: POST /push/register  body: { fcmToken }
 */
export async function registerWebPushToken(fcmToken) {
  return http.post('/push/register', { fcmToken });
}
