// 今日計劃: what the user means to do today, one list per category (類, the categories units are
// counted under). The main process keeps the lists per day and always answers with today's, so
// they start empty again at 2 AM. A checked-off plan counts as a unit of its category and task, so
// checking and deleting also reload the day records and the catalog (the task may be new). The 今天
// page shows the open ones as hollow squares: units still to be done.
import { api, attempt } from '../../shared/api';
import { refreshEverything } from '../../shared/refresh';
import { useCatalog } from '../catalog/catalogStore';
import { createCategorizedStore } from './categorizedStore';

export const usePlans = createCategorizedStore({
  noun: '計劃',
  calls: {
    load: async () => (await api.listPlans()).map((g) => ({ categoryId: g.categoryId, name: g.name, items: g.plans })),
    createCategory: (name) => useCatalog.getState().addCategory(name), // also reloads every tab
    add: api.addPlan,
    update: api.updatePlan,
    setDone: api.setPlanDone,
    remove: api.deletePlan,
    reorder: api.reorderPlans,
  },
  afterChange: () => refreshEverything(), // looked up when called: refresh.js imports this file too
  extra: (set, get) => ({
    // From the 今天 page: the task may be left empty.
    async addPlannedUnit(categoryId, taskName) {
      await attempt(() => api.addPlannedUnit(categoryId, taskName));
      await get().refresh();
    },
    async removePlannedUnit(id) {
      await attempt(() => api.deletePlan(id));
      await get().refresh();
    },
  }),
});
