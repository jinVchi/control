// 近日 (upcoming): things coming up in the next while, under categories of its own that have
// nothing to do with the categories units are counted under. Not tied to a day: the list stays
// until the user changes it, and checking an item off counts no unit.

function clean(text, what) {
  const value = String(text ?? '').trim();
  if (!value) throw new Error(`${what}不能為空`);
  return value;
}

// CREATE IF NOT EXISTS adds the tables to any existing database.
function migrateUpcoming(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS upcoming_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS upcoming_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES upcoming_categories(id),
      text TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0
    );
  `);
}

function upcomingStore(db) {
  return {
    // A name already in use gives that category back.
    addUpcomingCategory(name) {
      const value = clean(name, '類名');
      const existing = db.prepare('SELECT id, name FROM upcoming_categories WHERE name = ?').get(value);
      if (existing) return { ...existing };
      const { lastInsertRowid } = db
        .prepare('INSERT INTO upcoming_categories (name, position) VALUES (?, (SELECT COALESCE(MAX(position), 0) + 1 FROM upcoming_categories))')
        .run(value);
      return { id: Number(lastInsertRowid), name: value };
    },

    renameUpcomingCategory(id, name) {
      const value = clean(name, '類名');
      if (db.prepare('SELECT 1 FROM upcoming_categories WHERE name = ? AND id != ?').get(value, id)) throw new Error(`「${value}」已存在`);
      db.prepare('UPDATE upcoming_categories SET name = ? WHERE id = ?').run(value, id);
    },

    // Its items go with it.
    deleteUpcomingCategory(id) {
      db.prepare('DELETE FROM upcoming_items WHERE category_id = ?').run(id);
      db.prepare('DELETE FROM upcoming_categories WHERE id = ?').run(id);
    },

    // Every category in order, with its items (possibly none): [{ categoryId, name, items: [{ id, text, done }] }].
    listUpcoming() {
      const groups = db
        .prepare('SELECT id AS categoryId, name FROM upcoming_categories ORDER BY position, id')
        .all()
        .map((c) => ({ categoryId: c.categoryId, name: c.name, items: [] }));
      const byId = new Map(groups.map((g) => [g.categoryId, g]));
      for (const r of db.prepare('SELECT id, category_id AS categoryId, text, done FROM upcoming_items ORDER BY position, id').all()) {
        byId.get(r.categoryId)?.items.push({ id: r.id, text: r.text, done: Boolean(r.done) });
      }
      return groups;
    },

    // The new item goes last in its category.
    addUpcomingItem(categoryId, text) {
      const value = clean(text, '事項');
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO upcoming_items (category_id, text, position)
           VALUES (?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM upcoming_items WHERE category_id = ?))`,
        )
        .run(categoryId, value, categoryId);
      return { id: Number(lastInsertRowid), text: value };
    },

    updateUpcomingItem(id, text) {
      db.prepare('UPDATE upcoming_items SET text = ? WHERE id = ?').run(clean(text, '事項'), id);
    },

    setUpcomingDone(id, done) {
      db.prepare('UPDATE upcoming_items SET done = ? WHERE id = ?').run(done ? 1 : 0, id);
    },

    // ids (one category's items) in the wanted order.
    reorderUpcomingItems(ids) {
      const set = db.prepare('UPDATE upcoming_items SET position = ? WHERE id = ?');
      ids.forEach((id, i) => set.run(i + 1, id));
    },

    deleteUpcomingItem(id) {
      db.prepare('DELETE FROM upcoming_items WHERE id = ?').run(id);
    },
  };
}

module.exports = { migrateUpcoming, upcomingStore };
