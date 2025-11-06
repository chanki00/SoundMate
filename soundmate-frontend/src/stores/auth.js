// Zustand 스토어 (세대 호수 저장)
import { create } from 'zustand';
import { delSecret, getSecret } from '../utils/secure';
import { delItem, getItem, setItem } from '../utils/storage';

export const useAuth = create(set => ({
  hydrated: false,
  deviceToken: null, // SecureStore에서 읽어 메모리에만 유지
  householdId: null, // 서버가 내려주면 저장(비민감)
  unitLabel: null, // "1001" (호수만)
  hydrate: async () => {
    const [token, unit, hhId] = await Promise.all([
      getSecret('deviceToken'),
      getItem('unitLabel'),
      getItem('householdId'),
    ]);
    set({ deviceToken: token, unitLabel: unit, householdId: hhId, hydrated: true });
  },
  setRegisteredClientSide: async ({ unitLabel, householdId }) => {
    if (unitLabel) await setItem('unitLabel', unitLabel);
    if (householdId) await setItem('householdId', String(householdId));
    set({ unitLabel, householdId: householdId ? String(householdId) : null });
  },
  logout: async () => {
    await delSecret('deviceToken'); // 필요시: 서버 세션과 별개라면 삭제 안 할 수도 있음
    await delItem('unitLabel');
    await delItem('householdId');
    set({ deviceToken: null, unitLabel: null, householdId: null });
  },
}));
