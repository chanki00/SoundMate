// src/store/notificationQueue.js
import { create } from 'zustand/index.js';

const useNotificationQueueStore = create((set, get) => ({
  queue: [],
  enqueue: item =>
    set(state => ({
      queue: [
        ...state.queue,
        {
          ...item,
          id: item?.id ?? `${Date.now()}-${Math.random()}`,
        },
      ],
    })),
  shift: () =>
    set(state => {
      if (state.queue.length <= 1) {
        return { queue: [] };
      }
      const [, ...rest] = state.queue;
      return { queue: rest };
    }),
  clear: () => set({ queue: [] }),
  getCurrent: () => get().queue[0] ?? null,
}));

export default useNotificationQueueStore;


