// Day records: today (days start at 2 AM, so the main process says which day it is) and the
// day picked on the history tab.
import { create } from 'zustand';
import { api, attempt } from '../../shared/api';
import { refreshDays } from '../../shared/refresh';

export const useDays = create((set, get) => ({
  today: null, // { date, totalUnits, byCategory }
  days: [], // [{ date, units }] newest first
  historyDate: null,
  history: null,

  async refresh() {
    const date = await api.today();
    const [today, days] = await Promise.all([api.getDay(date), api.listDays()]);
    const historyDate = get().historyDate ?? days[0]?.date ?? null;
    const history = historyDate ? await api.getDay(historyDate) : null;
    set({ today, days, historyDate, history });
  },

  async showDay(date) {
    set({ historyDate: date });
    const history = await api.getDay(date);
    if (get().historyDate === date) set({ history });
  },

  // unit = { date, categoryId, taskName? } to add; { date, categoryId, taskId } to remove.
  addUnit: (unit) => attempt(() => api.addUnit(unit)).then(refreshDays),
  removeUnit: (unit) => attempt(() => api.removeUnit(unit)).then(refreshDays),
}));
