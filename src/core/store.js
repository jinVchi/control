const { DatabaseSync } = require('node:sqlite');
const { dayKey } = require('./dates');
const { migrateRewards, rewardsStore } = require('./rewards');
const { migratePrecepts, preceptsStore } = require('./precepts');
const { inTransaction, migratePlans, plansStore } = require('./plans');
const { migrateUpcoming, upcomingStore } = require('./upcoming');

// node:sqlite returns null-prototype rows; callers get plain objects.
const plain = (rows) => rows.map((r) => ({ ...r }));

const SCHEMA_VERSION = 3;

function cleanName(name) {
  const trimmed = String(name ?? '').trim();
  if (!trimmed) throw new Error('名稱不能為空');
  return trimmed;
}

// Version 2 introduced categories (類) above tasks. Data from the one-level
// version is dropped rather than converted (decided with the user).
// Version 3 added a user-chosen order (position) to categories and tasks.
function migrate(db) {
  const { user_version: version } = db.prepare('PRAGMA user_version').get();
  if (version < 2) db.exec('DROP TABLE IF EXISTS units; DROP TABLE IF EXISTS tasks; DROP TABLE IF EXISTS categories;');
  db.exec(`
    -- Deleted categories/tasks are only hidden (deleted = 1) so past days keep their names.
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      name TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0
    );
    -- started_at/ended_at are NULL for units added by hand.
    CREATE TABLE IF NOT EXISTS units (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      task_id INTEGER REFERENCES tasks(id),
      day TEXT NOT NULL,
      started_at INTEGER,
      ended_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS units_day ON units(day);
  `);
  if (version === 2) {
    // Keep everything; the existing creation order becomes the starting order.
    db.exec(`
      ALTER TABLE categories ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE tasks ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
      UPDATE categories SET position = id;
      UPDATE tasks SET position = id;
    `);
  }
  migrateRewards(db);
  migratePrecepts(db);
  migratePlans(db);
  migrateUpcoming(db);
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

function createStore(dbPath) {
  const db = new DatabaseSync(dbPath);
  migrate(db);

  // Get-or-create within a scope: an active row with the name wins; otherwise a
  // deleted one is brought back; otherwise a new row is inserted.
  function getOrCreate(table, scopeSql, scopeArgs, name, insert) {
    const clean = cleanName(name);
    const match = db
      .prepare(`SELECT id, name, deleted FROM ${table} WHERE ${scopeSql} AND name = ? ORDER BY deleted, id DESC LIMIT 1`)
      .get(...scopeArgs, clean);
    if (match) {
      if (match.deleted) db.prepare(`UPDATE ${table} SET deleted = 0 WHERE id = ?`).run(match.id);
      return { id: match.id, name: match.name };
    }
    return { id: Number(insert(clean).lastInsertRowid), name: clean };
  }

  function rename(table, scopeColumn, id, name) {
    const clean = cleanName(name);
    const clash = db
      .prepare(
        `SELECT 1 FROM ${table} WHERE deleted = 0 AND id != ? AND name = ?
           AND ${scopeColumn} IS (SELECT ${scopeColumn} FROM ${table} WHERE id = ?)`,
      )
      .get(id, clean, id);
    if (clash) throw new Error(`「${clean}」已存在`);
    db.prepare(`UPDATE ${table} SET name = ? WHERE id = ?`).run(clean, id);
  }

  function addTask(categoryId, name) {
    return getOrCreate('tasks', 'category_id = ?', [categoryId], name, (clean) =>
      db
        .prepare(
          `INSERT INTO tasks (category_id, name, position)
           VALUES (?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM tasks WHERE category_id = ?))`,
        )
        .run(categoryId, clean, categoryId),
    );
  }

  return {
    ...rewardsStore(db),
    ...preceptsStore(db),
    ...plansStore(db, { taskIdFor: (categoryId, name) => addTask(categoryId, name).id }),
    ...upcomingStore(db),

    addCategory(name) {
      return getOrCreate('categories', '1 = 1', [], name, (clean) =>
        db.prepare('INSERT INTO categories (name, position) VALUES (?, (SELECT COALESCE(MAX(position), 0) + 1 FROM categories))').run(clean),
      );
    },

    listCategories() {
      return plain(db.prepare('SELECT id, name FROM categories WHERE deleted = 0 ORDER BY position, id').all());
    },

    // ids in the wanted order; each gets its index as position.
    reorderCategories(ids) {
      const set = db.prepare('UPDATE categories SET position = ? WHERE id = ?');
      ids.forEach((id, i) => set.run(i + 1, id));
    },

    renameCategory(id, name) {
      // Categories have no parent; NULL IS NULL matches every category.
      rename('categories', 'NULL', id, name);
    },

    deleteCategory(id) {
      db.prepare('UPDATE categories SET deleted = 1 WHERE id = ?').run(id);
    },

    addTask,

    listTasks(categoryId) {
      return plain(db.prepare('SELECT id, name FROM tasks WHERE category_id = ? AND deleted = 0 ORDER BY position, id').all(categoryId));
    },

    // ids (all from one category) in the wanted order.
    reorderTasks(ids) {
      const set = db.prepare('UPDATE tasks SET position = ? WHERE id = ?');
      ids.forEach((id, i) => set.run(i + 1, id));
    },

    renameTask(id, name) {
      rename('tasks', 'category_id', id, name);
    },

    deleteTask(id) {
      db.prepare('UPDATE tasks SET deleted = 1 WHERE id = ?').run(id);
    },

    // planId: the plan (計劃) this unit was timed for; it is checked off. If it was checked off by
    // hand meanwhile, this unit replaces the one that added; if it was deleted, the unit stands alone.
    recordUnit({ categoryId, taskId = null, planId = null, startedAt, endedAt }) {
      inTransaction(db, () => {
        const plan = planId === null ? undefined : db.prepare('SELECT id FROM plans WHERE id = ?').get(planId);
        if (plan) {
          db.prepare('DELETE FROM units WHERE plan_id = ?').run(plan.id);
          db.prepare('UPDATE plans SET done = 1 WHERE id = ?').run(plan.id);
        }
        db.prepare('INSERT INTO units (category_id, task_id, day, started_at, ended_at, plan_id) VALUES (?, ?, ?, ?, ?, ?)').run(
          categoryId,
          taskId,
          dayKey(startedAt),
          startedAt.getTime(),
          endedAt.getTime(),
          plan?.id ?? null,
        );
      });
    },

    addManualUnit({ date, categoryId, taskId = null }) {
      db.prepare('INSERT INTO units (category_id, task_id, day) VALUES (?, ?, ?)').run(categoryId, taskId, date);
    },

    // A done plan (計劃) and its unit are the same thing to the user, so the plan goes with it.
    deleteUnit(id) {
      const unit = db.prepare('SELECT plan_id AS planId FROM units WHERE id = ?').get(id);
      if (!unit) return;
      inTransaction(db, () => {
        db.prepare('DELETE FROM units WHERE id = ?').run(id);
        if (unit.planId !== null) db.prepare('DELETE FROM plans WHERE id = ?').run(unit.planId);
      });
    },

    // Per category in the user's order, with each task's units (ids, oldest first); units without a task come last.
    getDay(date) {
      const rows = db
        .prepare(
          `SELECT c.id AS categoryId, c.name AS categoryName, t.id AS taskId, t.name AS taskName, u.id AS unitId
           FROM units u
           JOIN categories c ON c.id = u.category_id
           LEFT JOIN tasks t ON t.id = u.task_id
           WHERE u.day = ?
           ORDER BY c.position, c.id, (t.id IS NULL), t.position, t.id, u.id`,
        )
        .all(date);
      const byId = new Map();
      for (const r of rows) {
        if (!byId.has(r.categoryId)) byId.set(r.categoryId, { categoryId: r.categoryId, name: r.categoryName, units: 0, tasks: [] });
        const cat = byId.get(r.categoryId);
        cat.units += 1;
        if (cat.tasks.at(-1)?.taskId !== r.taskId) cat.tasks.push({ taskId: r.taskId, name: r.taskName, unitIds: [] });
        cat.tasks.at(-1).unitIds.push(r.unitId);
      }
      const byCategory = [...byId.values()];
      return { date, totalUnits: byCategory.reduce((n, c) => n + c.units, 0), byCategory };
    },

    // Days with units or plans (計劃), newest first.
    listDays() {
      return plain(
        db
          .prepare(
            `SELECT day AS date, SUM(counted) AS units FROM (
               SELECT day, 1 AS counted FROM units
               UNION ALL SELECT DISTINCT day, 0 FROM plans
             ) GROUP BY day ORDER BY day DESC`,
          )
          .all(),
      );
    },

    close() {
      db.close();
    },
  };
}

module.exports = { createStore };
