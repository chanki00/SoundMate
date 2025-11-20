// src/store/notificationRefresh.js
import { create } from 'zustand/index.js';

/**
 * NotificationSheet 새로고침을 위한 전역 트리거 스토어
 * 알림이 추가되거나 변경될 때 이 값을 증가시켜 NotificationSheet가 새로고침되도록 함
 */
const useNotificationRefreshStore = create((set) => ({
  refreshTrigger: 0,
  triggerRefresh: () => set((state) => ({ refreshTrigger: state.refreshTrigger + 1 })),
}));

export default useNotificationRefreshStore;


