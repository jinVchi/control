// The running unit, as the main process reports it every second.
import { create } from 'zustand';
import { api, attempt } from '../../shared/api';
import { useCatalog } from '../catalog/catalogStore';

export const useTimer = create((set) => ({
  timer: { running: false, unitMinutes: 35 },
  apply: (timer) => set({ timer }),

  // choice = { categoryId, taskName, planId }; with a planId that plan is timed, otherwise the task; a newly typed task is created by the main process.
  async start(choice) {
    const started = await attempt(() => api.startUnit(choice));
    if (!started) return false;
    set({ timer: started });
    await useCatalog.getState().refresh(); // the typed task now exists
    return true;
  },
  togglePause: async () => set({ timer: await api.togglePause() }),
  async cancel() {
    if (!window.confirm('停止後這個單位不會被記錄，確定嗎？')) return;
    set({ timer: await api.cancelUnit() });
  },
}));
