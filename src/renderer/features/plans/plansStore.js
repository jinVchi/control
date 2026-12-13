// 今日計劃: what the user means to do today, one list per category (類, the categories units are
// counted under). The main process keeps the lists per day and always answers with today's, so
// they start empty again at 2 AM. A checked-off plan counts as a unit of its category, so checking
// and deleting also reload the day records.
import { api } from '../../shared/api';
import { refreshDays } from '../../shared/refresh';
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
  afterChange: () => refreshDays(), // looked up when called: refresh.js imports this file too
});
