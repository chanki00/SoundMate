// src/store/unitStore.js
import create from 'zustand/traditional';

import { getItem, removeItem, setItem } from '../utils/storage';

const STORAGE_KEY = 'unitInfo';

const useUnitStore = create((set, get) => ({
  unitInfo: null,
  /**
   * 세대 정보를 상태와 스토리지에 저장
   * @param {object|null} info
   * @returns {Promise<void>}
   */
  setUnitInfo: async (info) => {
    set({ unitInfo: info });

    if (info) {
      await setItem(STORAGE_KEY, JSON.stringify(info));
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
      set({ unitInfo: null });
      return null;
    }

    try {
      const parsed = JSON.parse(stored);
      set({ unitInfo: parsed });
      return parsed;
    } catch (error) {
      console.warn('unitInfo 파싱 실패:', error);
      set({ unitInfo: null });
      await removeItem(STORAGE_KEY);
      return null;
    }
  },
  /**
   * 세대 정보 초기화
   * @returns {Promise<void>}
   */
  clearUnitInfo: async () => {
    set({ unitInfo: null });
    await removeItem(STORAGE_KEY);
  },
  /**
   * 현재 세대 정보를 반환 (동기)
   */
  getUnitInfo: () => get().unitInfo,
}));

export default useUnitStore;

