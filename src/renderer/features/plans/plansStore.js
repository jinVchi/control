// 今日計劃: what the user means to do today, one list per category (類). The main process keeps
// the lists per day and always answers with today's, so they start empty again at 2 AM.
// A checked-off plan counts as a unit of its category, so checking and deleting also reload the day records.
import { create } from 'zustand';
import { api, attempt, succeeded } from '../../shared/api';
import { refreshDays } from '../../shared/refresh';
import { moveItem } from '../../shared/sortable';

export const usePlans = create((set, get) => ({
  groups: [], // [{ categoryId, name, plans: [{ id, text, done }] }]: the categories with plans today, in the user's order
  editing: false,
  pickedCategoryId: null, // the add form's category: an id, 'new' (create one), or null (none yet)

  refresh: async () => set({ groups: await api.listPlans() }),
  toggleEditing: () => set({ editing: !get().editing }),
  pick: (pickedCategoryId) => set({ pickedCategoryId }),

  async add(categoryId, text) {
    const added = await attempt(() => api.addPlan(categoryId, text));
    if (added) await get().refresh();
    return Boolean(added);
  },
  // Saved as soon as an edit is finished. False when refused (e.g. empty); the caller puts the old text back.
  async update(id, text) {
    const ok = await succeeded(() => api.updatePlan(id, text));
    await get().refresh();
    return ok;
  },
  async setDone(id, done) {
    await attempt(() => api.setPlanDone(id, done));
    await Promise.all([get().refresh(), refreshDays()]);
  },
  async remove(plan) {
    if (!window.confirm(`刪除計劃「${plan.text}」？`)) return;
    await attempt(() => api.deletePlan(plan.id));
    await Promise.all([get().refresh(), refreshDays()]);
  },

  // Plans are dragged within their own category.
  move(categoryId, fromId, toId, after) {
    const groups = get().groups.map((g) => (g.categoryId === categoryId ? { ...g, plans: moveItem(g.plans, fromId, toId, after) } : g));
    set({ groups });
  },
  async saveOrder(categoryId) {
    const group = get().groups.find((g) => g.categoryId === categoryId);
    if (group) await attempt(() => api.reorderPlans(group.plans.map((p) => p.id)));
    await get().refresh();
  },
}));
