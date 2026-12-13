// 近日: things coming up, under categories of its own (not the 類 units are counted under). The
// list is not tied to a day, so it stays as it is until the user changes it.
import { api, attempt, succeeded } from '../../shared/api';
import { createCategorizedStore } from './categorizedStore';

export const useUpcoming = createCategorizedStore({
  noun: '事項',
  calls: {
    load: api.listUpcoming,
    createCategory: async (name) => {
      const created = await attempt(() => api.addUpcomingCategory(name));
      if (created) await useUpcoming.getState().refresh();
      return created;
    },
    add: api.addUpcomingItem,
    update: api.updateUpcomingItem,
    setDone: api.setUpcomingDone,
    remove: api.deleteUpcomingItem,
    reorder: api.reorderUpcomingItems,
  },
  extra: (set, get) => ({
    // False when refused (e.g. the name is taken); the caller puts the old name back.
    async renameCategory(id, name) {
      const ok = await succeeded(() => api.renameUpcomingCategory(id, name));
      await get().refresh();
      return ok;
    },
    async deleteCategory(group) {
      const question = group.items.length ? `刪除類「${group.name}」和它的 ${group.items.length} 個事項？` : `刪除類「${group.name}」？`;
      if (!window.confirm(question)) return;
      await attempt(() => api.deleteUpcomingCategory(group.categoryId));
      await get().refresh();
    },
  }),
});
