// Plans (計劃): things the user means to do on a given day, each under one category (類, the same
// categories units are counted under). Each day has its own lists.

function cleanText(text) {
  const clean = String(text ?? '').trim();
  if (!clean) throw new Error('計劃不能為空');
  return clean;
}

// CREATE IF NOT EXISTS adds the table to any existing database.
function migratePlans(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day TEXT NOT NULL,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      text TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS plans_day ON plans(day);
  `);
}

function plansStore(db) {
  return {
    // day: a day key such as 2026-12-07 (see dates.js). The new plan goes last in its category's list for that day.
    addPlan(day, categoryId, text) {
      const clean = cleanText(text);
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO plans (day, category_id, text, position)
           VALUES (?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM plans WHERE day = ? AND category_id = ?))`,
        )
        .run(day, categoryId, clean, day, categoryId);
      return { id: Number(lastInsertRowid), text: clean };
    },

    // The categories that have plans that day, in the user's category order (deleted ones keep
    // their plans and name): [{ categoryId, name, plans: [{ id, text, done }] }].
    listPlans(day) {
      const rows = db
        .prepare(
          `SELECT c.id AS categoryId, c.name, p.id, p.text, p.done
           FROM plans p JOIN categories c ON c.id = p.category_id
           WHERE p.day = ?
           ORDER BY c.position, c.id, p.position, p.id`,
        )
        .all(day);
      const groups = new Map();
      for (const r of rows) {
        if (!groups.has(r.categoryId)) groups.set(r.categoryId, { categoryId: r.categoryId, name: r.name, plans: [] });
        groups.get(r.categoryId).plans.push({ id: r.id, text: r.text, done: Boolean(r.done) });
      }
      return [...groups.values()];
    },

    // ids (one category's plans for one day) in the wanted order; each gets its index as position.
    reorderPlans(ids) {
      const set = db.prepare('UPDATE plans SET position = ? WHERE id = ?');
      ids.forEach((id, i) => set.run(i + 1, id));
    },

    updatePlan(id, text) {
      db.prepare('UPDATE plans SET text = ? WHERE id = ?').run(cleanText(text), id);
    },

    // Checked off (done) or not; a done plan stays in its day's list.
    setPlanDone(id, done) {
      db.prepare('UPDATE plans SET done = ? WHERE id = ?').run(done ? 1 : 0, id);
    },

    deletePlan(id) {
      db.prepare('DELETE FROM plans WHERE id = ?').run(id);
    },
  };
}

module.exports = { migratePlans, plansStore };
