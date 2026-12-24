// Day records: today (days start at 2 AM, so the main process says which day it is) and the
// day picked on the history tab, with that day's plans (計劃).
import { create } from 'zustand';
import { api, attempt } from '../../shared/api';
import { refreshDays, refreshEverything } from '../../shared/refresh';

export const useDays = create((set, get) => ({
  today: null, // { date, totalUnits, byCategory }
  days: [], // [{ date, units }] newest first
  historyDate: null,
  history: null,
  historyPlans: [], // [{ categoryId, name, plans: [{ id, text, done }] }]

  async refresh() {
    const date = await api.today();
    const [today, days] = await Promise.all([api.getDay(date), api.listDays()]);
    const historyDate = get().historyDate ?? days[0]?.date ?? null;
    const [history, historyPlans] = historyDate ? await Promise.all([api.getDay(historyDate), api.listPlans(historyDate)]) : [null, []];
    set({ today, days, historyDate, history, historyPlans });
  },

  async showDay(date) {
    set({ historyDate: date });
    const [history, historyPlans] = await Promise.all([api.getDay(date), api.listPlans(date)]);
    if (get().historyDate === date) set({ history, historyPlans });
  },

  // unit = { date, categoryId, taskName? } to add; { date, categoryId, taskId } to remove.
  // A unit done today on the start card's { categoryId, taskName }; a newly typed task then exists.
  addUnitToday: (choice) => attempt(async () => api.addUnit({ date: await api.today(), ...choice })).then(refreshEverything),
  addUnit: (unit) => attempt(() => api.addUnit(unit)).then(refreshDays),
  removeUnit: (unit) => attempt(() => api.removeUnit(unit)).then(refreshDays),
}));
