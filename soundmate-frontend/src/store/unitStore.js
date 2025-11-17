// src/store/unitStore.js
import { create } from 'zustand/index.js';

import { getItem, removeItem, setItem } from '../utils/storage';
import { deactivateCurrentFcmToken } from '../api/fcmTokens';
import { mapRoomNumberToRoomId } from '../utils/room';

const STORAGE_KEY = 'unitInfo';

function normalizeUnitInfo(raw) {
  if (!raw) return null;

  const unitCandidate = raw.unit ?? raw.roomNumber ?? raw.room_number ?? null;
  const normalizedUnit =
    unitCandidate !== null && unitCandidate !== undefined
      ? String(unitCandidate).trim()
      : null;
  const resolvedRoomId =
    raw.roomId ??
    raw.room_id ??
    (normalizedUnit ? mapRoomNumberToRoomId(normalizedUnit) : null);

  return {
    ...raw,
    unit: normalizedUnit,
    roomId: resolvedRoomId ?? null,
  };
}

const useUnitStore = create((set, get) => ({
  unitInfo: null,
  hydrated: false,
  /**
   * 세대 정보를 상태와 스토리지에 저장
   * @param {object|null} info
   * @returns {Promise<void>}
   */
  setUnitInfo: async (info) => {
    const normalized = normalizeUnitInfo(info);
    set({ unitInfo: normalized, hydrated: true });

    if (normalized) {
      await setItem(STORAGE_KEY, JSON.stringify(normalized));
    } else {
      await removeItem(STORAGE_KEY);
    }
  },
  /**
   * 스토리지에서 세대 정보를 불러와 상태에 반영
   * @returns {Promise<object|null>}
   */
  loadUnitInfo: async () => {
    const stored = await getItem(STORAGE_KEY);

    if (!stored) {
      set({ unitInfo: null, hydrated: true });
      return null;
    }

    try {
      const parsed = JSON.parse(stored);
      const normalized = normalizeUnitInfo(parsed);
      set({ unitInfo: normalized, hydrated: true });
      return normalized;
    } catch (error) {
      console.warn('unitInfo 파싱 실패:', error);
      set({ unitInfo: null, hydrated: true });
      await removeItem(STORAGE_KEY);
      return null;
    }
  },
  /**
   * 세대 정보 초기화
   * @returns {Promise<void>}
   */
  clearUnitInfo: async () => {
    set({ unitInfo: null, hydrated: true });
    await deactivateCurrentFcmToken();
    await removeItem(STORAGE_KEY);
  },
  /**
   * 현재 세대 정보를 반환 (동기)
   */
  getUnitInfo: () => get().unitInfo,
}));

export default useUnitStore;

