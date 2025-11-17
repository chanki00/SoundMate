// src/api/push.js
import { syncFcmToken } from './fcmTokens';

/**
 * @deprecated syncFcmToken(roomId, token)를 직접 사용하세요.
 */
export async function registerWebPushToken(roomId, fcmToken) {
  return syncFcmToken(roomId, fcmToken);
}
