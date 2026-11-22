const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/core/store');

const names = (rows) => rows.map((r) => r.name);

test('categories stay available once created; adding an existing name reuses it', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  store.addCategory('英語');

  assert.deepEqual(store.addCategory('技術'), tech);
  assert.deepEqual(names(store.listCategories()), ['技術', '英語']);
});

test('tasks belong to one category', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const english = store.addCategory('英語');
  store.addTask(tech.id, 'AWS學習');
  store.addTask(tech.id, 'React學習');
  store.addTask(english.id, '單字');

  assert.deepEqual(names(store.listTasks(tech.id)), ['AWS學習', 'React學習']);
  assert.deepEqual(names(store.listTasks(english.id)), ['單字']);
  assert.deepEqual(store.addTask(tech.id, 'AWS學習'), store.listTasks(tech.id)[0]);
});

const at = (d, h, m = 0) => new Date(2026, 10, d, h, m);
const unitAt = (d, h, m = 0) => ({ startedAt: at(d, h, m), endedAt: at(d, h, m + 30) });

test('a day counts units per category, with what was done inside each', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const english = store.addCategory('英語');
  const aws = store.addTask(tech.id, 'AWS學習');
  const react = store.addTask(tech.id, 'React學習');
  store.recordUnit({ categoryId: tech.id, taskId: aws.id, ...unitAt(20, 9) });
  store.recordUnit({ categoryId: tech.id, taskId: aws.id, ...unitAt(20, 10) });
  store.recordUnit({ categoryId: tech.id, taskId: react.id, ...unitAt(20, 11) });
  store.recordUnit({ categoryId: tech.id, taskId: null, ...unitAt(20, 12) });
  store.recordUnit({ categoryId: english.id, taskId: null, ...unitAt(20, 13) });
  store.recordUnit({ categoryId: english.id, taskId: null, ...unitAt(21, 9) });

  assert.deepEqual(store.getDay('2026-11-20'), {
    date: '2026-11-20',
    totalUnits: 5,
    byCategory: [
      {
        categoryId: tech.id,
        name: '技術',
        units: 4,
        tasks: [
          { taskId: aws.id, name: 'AWS學習', units: 2 },
          { taskId: react.id, name: 'React學習', units: 1 },
          { taskId: null, name: null, units: 1 },
        ],
      },
      { categoryId: english.id, name: '英語', units: 1, tasks: [{ taskId: null, name: null, units: 1 }] },
    ],
  });
});

test('history lists each day with its unit count, newest first', () => {
  const store = createStore(':memory:');
  const c = store.addCategory('技術');
  store.recordUnit({ categoryId: c.id, ...unitAt(19, 9) });
  store.recordUnit({ categoryId: c.id, ...unitAt(20, 9) });
  store.recordUnit({ categoryId: c.id, ...unitAt(20, 10) });

  assert.deepEqual(store.listDays(), [
    { date: '2026-11-20', units: 2 },
    { date: '2026-11-19', units: 1 },
  ]);
});

test('units started between midnight and 2 AM count toward the previous day', () => {
  const store = createStore(':memory:');
  const c = store.addCategory('技術');
  store.recordUnit({ categoryId: c.id, ...unitAt(21, 0, 0) });
  store.recordUnit({ categoryId: c.id, ...unitAt(21, 1, 59) });
  store.recordUnit({ categoryId: c.id, ...unitAt(21, 2, 0) });

  assert.equal(store.getDay('2026-11-20').totalUnits, 2);
  assert.equal(store.getDay('2026-11-21').totalUnits, 1);
});

test('data survives closing and reopening the database file', (t) => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-units-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'data.db');

  const first = createStore(file);
  const c = first.addCategory('英語');
  first.recordUnit({ categoryId: c.id, ...unitAt(20, 9) });
  first.close();

  const second = createStore(file);
  assert.equal(second.getDay('2026-11-20').totalUnits, 1);
  assert.deepEqual(names(second.listCategories()), ['英語']);
  second.close();
});

test('units can be added by hand to any day and removed one at a time', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const aws = store.addTask(tech.id, 'AWS學習');
  store.addManualUnit({ date: '2026-11-18', categoryId: tech.id, taskId: aws.id });
  store.addManualUnit({ date: '2026-11-18', categoryId: tech.id, taskId: aws.id });
  store.addManualUnit({ date: '2026-11-18', categoryId: tech.id, taskId: null });

  assert.equal(store.removeUnit({ date: '2026-11-18', categoryId: tech.id, taskId: aws.id }), true);

  assert.deepEqual(store.getDay('2026-11-18').byCategory[0].tasks, [
    { taskId: aws.id, name: 'AWS學習', units: 1 },
    { taskId: null, name: null, units: 1 },
  ]);
});

test('removing only touches the matching task, and does nothing when none is left', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const aws = store.addTask(tech.id, 'AWS學習');
  store.recordUnit({ categoryId: tech.id, taskId: aws.id, ...unitAt(20, 9) });

  assert.equal(store.removeUnit({ date: '2026-11-20', categoryId: tech.id, taskId: null }), false);
  assert.equal(store.removeUnit({ date: '2026-11-19', categoryId: tech.id, taskId: aws.id }), false);
  assert.equal(store.getDay('2026-11-20').totalUnits, 1);
});

test('names are trimmed and must not be empty', () => {
  const store = createStore(':memory:');
  assert.equal(store.addCategory('  日語 ').name, '日語');
  assert.throws(() => store.addCategory('   '), /不能為空/);
  assert.throws(() => store.addTask(store.addCategory('技術').id, ''), /不能為空/);
});

test('renaming a category or task shows the new name everywhere, including past days', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const aws = store.addTask(tech.id, 'AWS');
  store.recordUnit({ categoryId: tech.id, taskId: aws.id, ...unitAt(20, 9) });

  store.renameCategory(tech.id, '編程');
  store.renameTask(aws.id, 'AWS學習');

  assert.deepEqual(names(store.listCategories()), ['編程']);
  assert.deepEqual(names(store.listTasks(tech.id)), ['AWS學習']);
  const [cat] = store.getDay('2026-11-20').byCategory;
  assert.equal(cat.name, '編程');
  assert.equal(cat.tasks[0].name, 'AWS學習');
});

test('renaming to a name already in use is refused', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  store.addCategory('英語');
  const aws = store.addTask(tech.id, 'AWS學習');
  store.addTask(tech.id, 'React學習');

  assert.throws(() => store.renameCategory(tech.id, '英語'), /已存在/);
  assert.throws(() => store.renameTask(aws.id, 'React學習'), /已存在/);
});

test('deleting hides a category or task from the pickers but keeps past days intact', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const english = store.addCategory('英語');
  const aws = store.addTask(tech.id, 'AWS學習');
  store.addTask(tech.id, 'React學習');
  store.recordUnit({ categoryId: tech.id, taskId: aws.id, ...unitAt(20, 9) });
  store.recordUnit({ categoryId: english.id, ...unitAt(20, 10) });

  store.deleteTask(aws.id);
  store.deleteCategory(english.id);

  assert.deepEqual(names(store.listCategories()), ['技術']);
  assert.deepEqual(names(store.listTasks(tech.id)), ['React學習']);
  const day = store.getDay('2026-11-20');
  assert.equal(day.totalUnits, 2);
  assert.deepEqual(day.byCategory.map((c) => c.name), ['技術', '英語']);
  assert.equal(day.byCategory[0].tasks[0].name, 'AWS學習');
});

test('creating a deleted name again brings the same category or task back', () => {
  const store = createStore(':memory:');
  const english = store.addCategory('英語');
  const words = store.addTask(english.id, '單字');
  store.deleteTask(words.id);
  store.deleteCategory(english.id);

  assert.deepEqual(store.addCategory('英語'), english);
  assert.deepEqual(store.addTask(english.id, '單字'), words);
  assert.deepEqual(names(store.listCategories()), ['英語']);
  assert.deepEqual(names(store.listTasks(english.id)), ['單字']);
});

test('categories can be put in any order; the pickers and each day follow it, and new ones go last', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const english = store.addCategory('英語');
  const japanese = store.addCategory('日語');
  store.recordUnit({ categoryId: tech.id, ...unitAt(20, 9) });
  store.recordUnit({ categoryId: tech.id, ...unitAt(20, 10) });
  store.recordUnit({ categoryId: japanese.id, ...unitAt(20, 11) });

  store.reorderCategories([japanese.id, english.id, tech.id]);
  store.addCategory('數學');

  assert.deepEqual(names(store.listCategories()), ['日語', '英語', '技術', '數學']);
  assert.deepEqual(store.getDay('2026-11-20').byCategory.map((c) => c.name), ['日語', '技術']);
});

test('tasks can be put in any order within their category; the pickers and each day follow it', () => {
  const store = createStore(':memory:');
  const tech = store.addCategory('技術');
  const aws = store.addTask(tech.id, 'AWS學習');
  const react = store.addTask(tech.id, 'React學習');
  const go = store.addTask(tech.id, 'Go');
  store.recordUnit({ categoryId: tech.id, taskId: aws.id, ...unitAt(20, 9) });
  store.recordUnit({ categoryId: tech.id, taskId: aws.id, ...unitAt(20, 10) });
  store.recordUnit({ categoryId: tech.id, taskId: null, ...unitAt(20, 11) });
  store.recordUnit({ categoryId: tech.id, taskId: react.id, ...unitAt(20, 12) });

  store.reorderTasks([react.id, go.id, aws.id]);
  store.addTask(tech.id, 'Rust');

  assert.deepEqual(names(store.listTasks(tech.id)), ['React學習', 'Go', 'AWS學習', 'Rust']);
  assert.deepEqual(store.getDay('2026-11-20').byCategory[0].tasks.map((t) => t.name), ['React學習', 'AWS學習', null]);
});

test('a database from before ordering keeps all its data, in creation order, and can then be reordered', (t) => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { DatabaseSync } = require('node:sqlite');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-units-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'v2.db');
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER NOT NULL, name TEXT NOT NULL,
                        deleted INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE units (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER NOT NULL, task_id INTEGER,
                        day TEXT NOT NULL, started_at INTEGER, ended_at INTEGER);
    INSERT INTO categories (name) VALUES ('Coding'), ('日語');
    INSERT INTO tasks (category_id, name) VALUES (1, 'Control'), (1, 'AWS');
    INSERT INTO units (category_id, task_id, day) VALUES (1, 1, '2026-11-21'), (2, NULL, '2026-11-21');
    PRAGMA user_version = 2;
  `);
  old.close();

  const store = createStore(file);
  assert.deepEqual(names(store.listCategories()), ['Coding', '日語']);
  assert.deepEqual(names(store.listTasks(1)), ['Control', 'AWS']);
  assert.equal(store.getDay('2026-11-21').totalUnits, 2);

  store.reorderCategories([2, 1]);
  store.addCategory('英語');
  assert.deepEqual(names(store.listCategories()), ['日語', 'Coding', '英語']);
  store.close();
});

test('a database from the old one-level version starts empty', (t) => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { DatabaseSync } = require('node:sqlite');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-units-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'old.db');
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
    CREATE TABLE units (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id INTEGER NOT NULL, day TEXT NOT NULL,
                        started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL);
    INSERT INTO tasks (name) VALUES ('寫報告');
    INSERT INTO units (task_id, day, started_at, ended_at) VALUES (1, '2026-11-20', 0, 0);
    PRAGMA user_version = 1;
  `);
  old.close();

  const store = createStore(file);
  assert.deepEqual(store.listCategories(), []);
  assert.deepEqual(store.listDays(), []);
  const c = store.addCategory('英語');
  store.addTask(c.id, '單字');
  store.recordUnit({ categoryId: c.id, ...unitAt(20, 9) });
  assert.equal(store.getDay('2026-11-20').totalUnits, 1);
  store.close();
});
