// The store behind one CategorizedList. `calls` talks to the main process:
//   load() → [{ categoryId, name, items: [{ id, text, done }] }]
//   createCategory(name) → { id } (shown as an error and undefined when refused)
//   add(categoryId, text), update(id, text), setDone(id, done), remove(id), reorder(ids)
// noun names an item in the delete question; afterChange runs after checking or deleting (and
// may reload other parts of the page); extra(set, get) adds list-specific actions.
import { create } from 'zustand';
import { attempt, succeeded } from '../../shared/api';
import { NO_TASK } from '../../shared/format';
import { moveItem } from '../../shared/sortable';

export function createCategorizedStore({ calls, noun, afterChange = async () => {}, extra = () => ({}) }) {
  return create((set, get) => ({
    groups: [],
    editing: false,
    pickedCategoryId: null, // the add form's category: an id, 'new' (create one), or null (none yet)

    refresh: async () => set({ groups: await calls.load() }),
    toggleEditing: () => set({ editing: !get().editing }),
    pick: (pickedCategoryId) => set({ pickedCategoryId }),

    createCategory: (name) => calls.createCategory(name),
    async add(categoryId, text) {
      const added = await attempt(() => calls.add(categoryId, text));
      if (added) await get().refresh();
      return Boolean(added);
    },
    // Saved as soon as an edit is finished. False when refused (e.g. empty); the caller puts the old text back.
    async update(id, text) {
      const ok = await succeeded(() => calls.update(id, text));
      await get().refresh();
      return ok;
    },
    async setDone(id, done) {
      await attempt(() => calls.setDone(id, done));
      await Promise.all([get().refresh(), afterChange()]);
    },
    async remove(item) {
      if (!window.confirm(`刪除${noun}「${item.text || NO_TASK}」？`)) return;
      await attempt(() => calls.remove(item.id));
      await Promise.all([get().refresh(), afterChange()]);
    },

    // Items are dragged within their own category.
    move(categoryId, fromId, toId, after) {
      set({ groups: get().groups.map((g) => (g.categoryId === categoryId ? { ...g, items: moveItem(g.items, fromId, toId, after) } : g)) });
    },
    async saveOrder(categoryId) {
      const group = get().groups.find((g) => g.categoryId === categoryId);
      if (group) await attempt(() => calls.reorder(group.items.map((i) => i.id)));
      await get().refresh();
    },

    ...extra(set, get),
  }));
}
