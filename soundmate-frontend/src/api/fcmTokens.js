import axiosInstance from './axiosInstance';
import { getItem, removeItem, setItem } from '../utils/storage';

const STORAGE_KEY = 'deviceFcmToken';

export async function getActiveFcmTokens(roomId) {
  if (!roomId && roomId !== 0) {
    throw new Error('roomId가 필요합니다.');
  }

  const response = await axiosInstance.get('/api/fcm/tokens', {
    params: { roomId },
  });

  return Array.isArray(response.data) ? response.data : [];
}

export async function registerFcmToken({ roomId, token }) {
  if (!roomId && roomId !== 0) {
    throw new Error('roomId가 필요합니다.');
  }
  if (!token) {
    throw new Error('token이 필요합니다.');
  }

  const response = await axiosInstance.post('/api/fcm/tokens', {
    roomId: Number(roomId),
    token,
  });

  return response.data;
}

export async function rotateFcmToken({ roomId, oldToken, newToken }) {
  if (!roomId && roomId !== 0) {
    throw new Error('roomId가 필요합니다.');
  }
  if (!oldToken || !newToken) {
    throw new Error('oldToken과 newToken이 필요합니다.');
  }

  const response = await axiosInstance.post('/api/fcm/tokens/rotate', {
    roomId: Number(roomId),
    oldToken,
    newToken,
  });

  return response.data;
}

export async function disableFcmToken(token) {
  if (!token) {
    throw new Error('token이 필요합니다.');
  }

  const response = await axiosInstance.post('/api/fcm/tokens/disable', {
    token,
  });

  return response.data;
}

export async function getStoredFcmToken() {
  return getItem(STORAGE_KEY);
}

export async function syncFcmToken(roomId, token) {
  if (!roomId && roomId !== 0) {
    console.warn('syncFcmToken: roomId가 없어 동기화를 건너뜁니다.');
    return null;
  }
  if (!token) {
    console.warn('syncFcmToken: token이 없어 동기화를 건너뜁니다.');
    return null;
  }

  const existing = await getStoredFcmToken();

  if (existing && existing === token) {
    return token;
  }

  if (existing && existing !== token) {
    await rotateFcmToken({ roomId, oldToken: existing, newToken: token });
  } else {
    await registerFcmToken({ roomId, token });
  }

  await setItem(STORAGE_KEY, token);
  return token;
}

export async function clearStoredFcmToken() {
  await removeItem(STORAGE_KEY);
}

export async function deactivateCurrentFcmToken() {
  const stored = await getStoredFcmToken();
  if (!stored) {
    return null;
  }
  try {
    await disableFcmToken(stored);
  } catch (error) {
    console.warn('FCM 토큰 비활성화 실패 (무시됨):', error?.message || error);
  } finally {
    await clearStoredFcmToken();
  }
  return stored;
}

