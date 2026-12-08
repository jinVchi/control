const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/core/store');

const DAY = '2026-12-07';
// A day's plans as [category, [texts]] pairs.
const view = (store, day = DAY) => store.listPlans(day).map((g) => [g.name, g.plans.map((p) => p.text)]);

test("a day's plans are grouped by category, in the categories' order, each in the order added", () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  const en = store.addCategory('英語');
  store.addCategory('運動'); // no plans: not listed
  const a = store.addPlan(DAY, en.id, '背單字');
  const b = store.addPlan(DAY, ja.id, '  五十音 ');
  const c = store.addPlan(DAY, ja.id, '聽力');

  assert.deepEqual(store.listPlans(DAY), [
    { categoryId: ja.id, name: '日語', plans: [{ id: b.id, text: '五十音', done: false }, { id: c.id, text: '聽力', done: false }] },
    { categoryId: en.id, name: '英語', plans: [{ id: a.id, text: '背單字', done: false }] },
  ]);
});

test('each day has its own plans', () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  store.addPlan(DAY, ja.id, '五十音');
  store.addPlan('2026-12-08', ja.id, '聽力');

  assert.deepEqual(view(store), [['日語', ['五十音']]]);
  assert.deepEqual(view(store, '2026-12-08'), [['日語', ['聽力']]]);
  assert.deepEqual(store.listPlans('2026-12-09'), []);
});

test('a plan can be edited and deleted', () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  const a = store.addPlan(DAY, ja.id, '五十音');
  const b = store.addPlan(DAY, ja.id, '聽力');

  store.updatePlan(a.id, '片假名');
  store.deletePlan(b.id);

  assert.deepEqual(view(store), [['日語', ['片假名']]]);
});

test('an empty plan is refused', () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  const a = store.addPlan(DAY, ja.id, '五十音');

  assert.throws(() => store.addPlan(DAY, ja.id, '   '), /不能為空/);
  assert.throws(() => store.updatePlan(a.id, ''), /不能為空/);
  assert.deepEqual(view(store), [['日語', ['五十音']]]);
});

test("a category's plans can be put in a new order, and a new one goes last", () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  const en = store.addCategory('英語');
  const a = store.addPlan(DAY, ja.id, '五十音');
  const b = store.addPlan(DAY, ja.id, '聽力');
  const c = store.addPlan(DAY, ja.id, '單字');
  store.addPlan(DAY, en.id, '背單字');

  store.reorderPlans([c.id, a.id, b.id]);
  store.addPlan(DAY, ja.id, '會話');

  assert.deepEqual(view(store), [
    ['日語', ['單字', '五十音', '聽力', '會話']],
    ['英語', ['背單字']],
  ]);
});

test('plans of a deleted category stay listed under its name', () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  store.addPlan(DAY, ja.id, '五十音');

  store.deleteCategory(ja.id);

  assert.deepEqual(view(store), [['日語', ['五十音']]]);
});

test('a plan can be checked off as done, and unchecked again', () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  const a = store.addPlan(DAY, ja.id, '五十音');
  const b = store.addPlan(DAY, ja.id, '聽力');
  const done = () => store.listPlans(DAY)[0].plans.map((p) => [p.text, p.done]);

  store.setPlanDone(a.id, true);
  assert.deepEqual(done(), [['五十音', true], ['聽力', false]]);

  store.setPlanDone(a.id, false);
  store.setPlanDone(b.id, true);
  assert.deepEqual(done(), [['五十音', false], ['聽力', true]]);
});

test('days with plans are kept in the history like days with units, done or not', () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  store.addManualUnit({ date: '2026-12-05', categoryId: ja.id });
  store.addManualUnit({ date: DAY, categoryId: ja.id });
  const done = store.addPlan(DAY, ja.id, '五十音');
  store.addPlan('2026-12-06', ja.id, '聽力'); // a day with plans but no units
  store.setPlanDone(done.id, true);

  assert.deepEqual(store.listDays(), [
    { date: DAY, units: 2 }, // the done plan counts as a unit
    { date: '2026-12-06', units: 0 },
    { date: '2026-12-05', units: 1 },
  ]);
  assert.deepEqual(store.listPlans('2026-12-06')[0].plans.map((p) => [p.text, p.done]), [['聽力', false]]);
});

// A day's units as [category, task, count] rows.
const units = (store, day = DAY) => store.getDay(day).byCategory.flatMap((c) => c.tasks.map((t) => [c.name, t.name, t.units]));

test("checking a plan off adds a unit to its category on the plan's day; unchecking takes it back", () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  const en = store.addCategory('英語');
  store.addManualUnit({ date: DAY, categoryId: ja.id });
  const a = store.addPlan(DAY, ja.id, '五十音');
  const b = store.addPlan('2026-12-06', en.id, '背單字');

  store.setPlanDone(a.id, true);
  store.setPlanDone(b.id, true);
  assert.deepEqual(units(store), [['日語', null, 2]]);
  assert.deepEqual(units(store, '2026-12-06'), [['英語', null, 1]]);

  store.setPlanDone(a.id, false);
  assert.deepEqual(units(store), [['日語', null, 1]], 'only the unit the plan added is taken back');
  assert.equal(store.getBalance().earned, 2);
});

test('checking a plan that is already checked does not add another unit', () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  const a = store.addPlan(DAY, ja.id, '五十音');

  store.setPlanDone(a.id, true);
  store.setPlanDone(a.id, true);
  assert.deepEqual(units(store), [['日語', null, 1]]);

  store.setPlanDone(a.id, false);
  store.setPlanDone(a.id, false);
  assert.deepEqual(units(store), []);
});

test("deleting a done plan takes its unit back; deleting an open one changes no units", () => {
  const store = createStore(':memory:');
  const ja = store.addCategory('日語');
  store.addManualUnit({ date: DAY, categoryId: ja.id });
  const a = store.addPlan(DAY, ja.id, '五十音');
  const b = store.addPlan(DAY, ja.id, '聽力');
  store.setPlanDone(a.id, true);

  store.deletePlan(b.id);
  assert.deepEqual(units(store), [['日語', null, 2]]);
  store.deletePlan(a.id);
  assert.deepEqual(units(store), [['日語', null, 1]]);
});
