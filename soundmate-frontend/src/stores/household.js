// Zustand 스토어
// src/stores/household.js
import { api } from '@/src/lib/api';
import { jsonAsync } from '@/src/lib/storage';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const initial = {
  hydrated: false, // persist 로드 여부
  registered: false, // 등록 완료 여부 (가드용)
  code: '', // 8자리 입력값
  status: 'idle', // 'idle' | 'loading' | 'success' | 'error' | 'offline-queued'
  error: null, // 에러 메시지
  info: null, // { householdId, building, unit, ... }
  pendingQueue: [], // 오프라인 재시도 큐
};

export const useHouseholdStore = create(
  persist(
    (set, get) => ({
      ...initial,

      // hydration 플래그
      setHydrated: v => set({ hydrated: v }),

      // 입력 코드
      setCode: v => set({ code: (v || '').replace(/\D/g, '').slice(0, 8) }),
      clearCode: () => set({ code: '' }),

      // 내부 상태 헬퍼
      _applySuccess: info => set({ info, registered: true, status: 'success', error: null }),
      _applyError: message => set({ status: 'error', error: message }),

      // 세대 등록
      registerWithCode: async () => {
        const { code } = get();
        if (code.length !== 8) {
          return set({ status: 'error', error: '8자리 코드를 입력하세요.' });
        }
        set({ status: 'loading', error: null });
        try {
          const info = await api.registerByCode(code);
          get()._applySuccess(info);
          get().clearCode();
        } catch (e) {
          const isNetwork = e.message?.includes('Network') || e.status === 0;
          if (isNetwork) {
            const q = get().pendingQueue.slice();
            q.push({ type: 'registerByCode', payload: { code } });
            return set({
              pendingQueue: q,
              status: 'offline-queued',
              error: '오프라인입니다. 연결되면 자동 재시도합니다.',
            });
          }

          if (e.status === 400 || e.status === 404) {
            return set({ status: 'error', error: '코드가 올바르지 않습니다.' });
          }
          if (e.status === 409) {
            return set({ status: 'error', error: '이미 사용된 코드입니다.' });
          }
          if (e.status === 410) {
            return set({ status: 'error', error: '만료된 코드입니다.' });
          }
          set({ status: 'error', error: e.message || '등록 중 오류가 발생했습니다.' });
        }
      },

      // 앱 시작/재연결 시 큐 재시도
      retryPending: async () => {
        const q = get().pendingQueue.slice();
        if (q.length === 0) return;
        for (let i = 0; i < q.length; i++) {
          const job = q[i];
          try {
            if (job.type === 'registerByCode') {
              const info = await api.registerByCode(job.payload.code);
              get()._applySuccess(info);
              set({ pendingQueue: [] });
              get().clearCode();
              break; // 한 번 성공하면 종료
            }
          } catch (e) {
            // 아직 실패 → 큐 유지
          }
        }
      },

      // 로그아웃/계정 전환 등
      resetHousehold: () => set({ ...initial, hydrated: true }),
    }),
    {
      name: 'household-v1',
      storage: jsonAsync(),
      version: 1,
      onRehydrateStorage: () => state => state?.setHydrated(true),
      // 저장할 키만 선별 (런타임 상태는 비저장)
      partialize: s => ({
        hydrated: s.hydrated,
        registered: s.registered,
        info: s.info,
        pendingQueue: s.pendingQueue,
      }),
    },
  ),
);
