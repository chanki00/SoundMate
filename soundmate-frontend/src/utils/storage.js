// src/utils/storage.js
// AsyncStorage를 안전하게 사용하기 위한 래퍼 함수

let AsyncStorage = null;
let webStorage = null;

// AsyncStorage를 동적으로 로드
try {
  AsyncStorage = require('@react-native-async-storage/async-storage').default;
} catch (error) {
  console.warn('AsyncStorage를 로드할 수 없습니다:', error);
}

// 브라우저 환경에서 localStorage 사용
if (typeof window !== 'undefined') {
  try {
    if (window.localStorage) {
      webStorage = window.localStorage;
    }
  } catch (error) {
    console.warn('localStorage에 접근할 수 없습니다:', error);
  }
}

// 메모리 폴백 저장소 (AsyncStorage가 없을 때 사용)
const memoryStorage = {};

/**
 * 안전하게 AsyncStorage.getItem 실행
 */
export async function getItem(key) {
  try {
    if (AsyncStorage) {
      return await AsyncStorage.getItem(key);
    } else if (webStorage) {
      return webStorage.getItem(key);
    } else {
      // 메모리 저장소에서 가져오기
      return memoryStorage[key] || null;
    }
  } catch (error) {
    console.warn(`Storage getItem 실패 (${key}):`, error);
    // 메모리 저장소에서 가져오기
    return memoryStorage[key] || null;
  }
}

/**
 * 안전하게 AsyncStorage.setItem 실행
 */
export async function setItem(key, value) {
  try {
    if (AsyncStorage) {
      await AsyncStorage.setItem(key, value);
    } else if (webStorage) {
      webStorage.setItem(key, value);
    } else {
      // 메모리 저장소에 저장
      memoryStorage[key] = value;
      console.warn('AsyncStorage를 사용할 수 없어 메모리에 저장합니다:', key);
    }
  } catch (error) {
    console.warn(`Storage setItem 실패 (${key}):`, error);
    // 메모리 저장소에 저장
    memoryStorage[key] = value;
  }
}

/**
 * 안전하게 AsyncStorage.removeItem 실행
 */
export async function removeItem(key) {
  try {
    if (AsyncStorage) {
      await AsyncStorage.removeItem(key);
    } else if (webStorage) {
      webStorage.removeItem(key);
    } else {
      delete memoryStorage[key];
    }
  } catch (error) {
    console.warn(`Storage removeItem 실패 (${key}):`, error);
    delete memoryStorage[key];
  }
}

/**
 * AsyncStorage 사용 가능 여부 확인
 */
export function isAvailable() {
  return AsyncStorage !== null || webStorage !== null;
}

