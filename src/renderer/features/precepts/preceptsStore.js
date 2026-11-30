// 戒律: a numbered list of rules the user writes for themself, opened to reread.
import { create } from 'zustand';
import { api, attempt, succeeded } from '../../shared/api';
import { moveItem } from '../../shared/sortable';

export const usePrecepts = create((set, get) => ({
  precepts: [], // [{ id, text }] in the user's order
  editing: false,

  refresh: async () => set({ precepts: await api.listPrecepts() }),
  toggleEditing: () => set({ editing: !get().editing }),

  async add(text) {
    const added = await attempt(() => api.addPrecept(text));
    if (added) await get().refresh();
    return Boolean(added);
  },
  // Saved as soon as an edit is finished. False when refused (e.g. empty); the caller puts the old text back.
  async update(id, text) {
    const ok = await succeeded(() => api.updatePrecept(id, text));
    await get().refresh();
    return ok;
  },
  async remove(precept) {
    if (!window.confirm(`刪除戒律「${precept.text}」？`)) return;
    await attempt(() => api.deletePrecept(precept.id));
    await get().refresh();
  },

  move(fromId, toId, after) {
    const precepts = moveItem(get().precepts, fromId, toId, after);
    if (precepts !== get().precepts) set({ precepts });
  },
  async saveOrder() {
    await attempt(() => api.reorderPrecepts(get().precepts.map((p) => p.id)));
    await get().refresh();
  },
}));
