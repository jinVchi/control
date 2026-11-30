// Categories and their tasks, in the user's order, plus which category the start card has picked.
// Deleting only hides one from the pickers; recorded units keep it in the history.
import { create } from 'zustand';
import { api, attempt, succeeded } from '../../shared/api';
import { refreshEverything } from '../../shared/refresh';
import { moveItem } from '../../shared/sortable';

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

// Runs a change, then reloads everything. Returns the change's result (undefined if it failed).
async function change(fn) {
  const result = await attempt(fn);
  await refreshEverything();
  return result;
}

// A refused rename (e.g. the name exists) keeps the input open, so nothing is reloaded. True on success.
async function rename(fn) {
  const ok = await succeeded(fn);
  if (ok) await refreshEverything();
  return ok;
}

export const useCatalog = create((set, get) => ({
  categories: [],
  tasks: {}, // categoryId → tasks
  selectedCategoryId: null,

  async refresh() {
    const categories = await api.listCategories();
    const lists = await Promise.all(categories.map((c) => api.listTasks(c.id)));
    const tasks = Object.fromEntries(categories.map((c, i) => [c.id, lists[i]]));
    const has = (id) => categories.some((c) => c.id === id);
    const { selectedCategoryId } = get();
    set({ categories, tasks, selectedCategoryId: has(selectedCategoryId) ? selectedCategoryId : has(remembered()) ? remembered() : null });
  },

  select(id) {
    remember(id);
    set({ selectedCategoryId: id });
  },

  addCategory: (name) => change(() => api.addCategory(name)),
  renameCategory: (id, name) => rename(() => api.renameCategory(id, name)),
  deleteCategory: (id) => change(() => api.deleteCategory(id)),
  addTask: (categoryId, name) => change(() => api.addTask(categoryId, name)),
  renameTask: (id, name) => rename(() => api.renameTask(id, name)),
  deleteTask: (id) => change(() => api.deleteTask(id)),

  moveCategory(fromId, toId, after) {
    const categories = moveItem(get().categories, fromId, toId, after);
    if (categories !== get().categories) set({ categories });
  },
  saveCategoryOrder: () => change(() => api.reorderCategories(get().categories.map((c) => c.id))),

  moveTask(categoryId, fromId, toId, after) {
    const list = get().tasks[categoryId];
    const moved = moveItem(list, fromId, toId, after);
    if (moved !== list) set({ tasks: { ...get().tasks, [categoryId]: moved } });
  },
  saveTaskOrder: (categoryId) => change(() => api.reorderTasks(get().tasks[categoryId].map((t) => t.id))),
}));
