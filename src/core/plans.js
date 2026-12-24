// Plans (計劃): things the user means to do on a given day, each under one category (類, the same
// categories units are counted under). Each day has its own lists. Checking a plan off counts
// as one unit of its category on its day (units.plan_id points back to the plan), under the task
// its text names; unchecking or deleting it takes that unit back. A plan can also be done by timing
// a unit for it. A plan with an empty text is a planned unit of the category without a task.

function cleanText(text) {
  const clean = String(text ?? '').trim();
  if (!clean) throw new Error('計劃不能為空');
  return clean;
}

// CREATE IF NOT EXISTS adds the table to any existing database. Runs after the units table exists.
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
  const columns = db.prepare('PRAGMA table_info(units)').all().map((c) => c.name);
  if (!columns.includes('plan_id')) db.exec('ALTER TABLE units ADD COLUMN plan_id INTEGER REFERENCES plans(id)');
}

// Runs fn inside one transaction.
function inTransaction(db, fn) {
  db.exec('BEGIN');
  try {
    fn();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// taskIdFor(categoryId, name) → the id of that category's task, created if it is new.
function plansStore(db, { taskIdFor }) {
  return {
    // day: a day key such as 2026-12-07 (see dates.js). The new plan goes last in its category's list for that day.
    // An empty text is refused unless taskOptional.
    addPlan(day, categoryId, text, { taskOptional = false } = {}) {
      const clean = taskOptional ? String(text ?? '').trim() : cleanText(text);
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO plans (day, category_id, text, position)
           VALUES (?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM plans WHERE day = ? AND category_id = ?))`,
        )
        .run(day, categoryId, clean, day, categoryId);
      return { id: Number(lastInsertRowid), text: clean };
    },

    // { id, categoryId, categoryName, text, done }, or null when there is no such plan (any more).
    getPlan(id) {
      const row = db
        .prepare(
          `SELECT p.id, p.category_id AS categoryId, c.name AS categoryName, p.text, p.done
           FROM plans p JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
        )
        .get(id);
      return row ? { ...row, done: Boolean(row.done) } : null;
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

    // Checked off (done) or not; a done plan stays in its day's list. Checking adds the plan's
    // unit and unchecking removes it; setting the state it already has changes nothing.
    setPlanDone(id, done) {
      const plan = db.prepare('SELECT day, category_id AS categoryId, text, done FROM plans WHERE id = ?').get(id);
      if (!plan || Boolean(plan.done) === Boolean(done)) return;
      inTransaction(db, () => {
        db.prepare('UPDATE plans SET done = ? WHERE id = ?').run(done ? 1 : 0, id);
        if (done) {
          const taskId = plan.text ? taskIdFor(plan.categoryId, plan.text) : null;
          db.prepare('INSERT INTO units (category_id, task_id, day, plan_id) VALUES (?, ?, ?, ?)').run(plan.categoryId, taskId, plan.day, id);
        } else {
          db.prepare('DELETE FROM units WHERE plan_id = ?').run(id);
        }
      });
    },

    // A done plan's unit goes with it.
    deletePlan(id) {
      inTransaction(db, () => {
        db.prepare('DELETE FROM units WHERE plan_id = ?').run(id);
        db.prepare('DELETE FROM plans WHERE id = ?').run(id);
      });
    },
  };
}

module.exports = { inTransaction, migratePlans, plansStore };
