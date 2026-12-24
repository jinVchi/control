// What the next unit is for, picked on the 今天 page in one of two places that exclude each other:
//   the start card: a category chip (required) and a typed task (optional), or
//   今天的單位: a hollow square, i.e. one of today's plans that is still to be done.
// Picking in one clears the other. useFocus() gives the pick as it stands now.
import { create } from 'zustand';
import { useCatalog } from '../catalog/catalogStore';
import { usePlans } from '../plans/plansStore';

const remembered = () => {
  try {
    return Number(localStorage.getItem('lastCategoryId')) || null;
  } catch {
    return null;
  }
};
const remember = (id) => {
  try {
    localStorage.setItem('lastCategoryId', String(id));
  } catch {}
};

export const useFocusPick = create((set, get) => ({
  categoryId: remembered(),
  taskName: '',
  planId: null,

  // Another category starts with an empty task.
  pickCategory(categoryId) {
    remember(categoryId);
    set({ categoryId, taskName: categoryId === get().categoryId ? get().taskName : '', planId: null });
  },
  typeTask: (taskName) => set({ taskName, planId: null }),
  // null lets go of the picked plan and leaves the start card's pick alone.
  pickPlan: (planId) => set(planId === null ? { planId } : { categoryId: null, taskName: '', planId }),
}));

// { categoryId, categoryName, taskName, planId } or null. A pick that no longer exists (a deleted
// category; a plan that was done, deleted or belongs to yesterday) counts as none.
export function useFocus() {
  const { categoryId, taskName, planId } = useFocusPick();
  const categories = useCatalog((s) => s.categories);
  const groups = usePlans((s) => s.groups);

  if (planId !== null) {
    for (const g of groups) {
      const plan = g.items.find((p) => p.id === planId && !p.done);
      if (plan) return { categoryId: g.categoryId, categoryName: g.name, taskName: plan.text, planId };
    }
    return null;
  }
  const category = categories.find((c) => c.id === categoryId);
  return category ? { categoryId, categoryName: category.name, taskName: taskName.trim(), planId: null } : null;
}
