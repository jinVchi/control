const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/core/store');

// 近日 as [category, [text (✓ when done)]] pairs.
const view = (store) => store.listUpcoming().map((g) => [g.name, g.items.map((i) => i.text + (i.done ? ' ✓' : ''))]);

test('近日 has its own categories, separate from the categories units are counted under', () => {
  const store = createStore(':memory:');
  store.addCategory('日語');
  const trip = store.addUpcomingCategory('  旅行 ');
  const home = store.addUpcomingCategory('家務');

  assert.deepEqual(store.listUpcoming(), [
    { categoryId: trip.id, name: '旅行', items: [] },
    { categoryId: home.id, name: '家務', items: [] },
  ]);
  assert.deepEqual(store.listCategories().map((c) => c.name), ['日語']);
  assert.equal(store.addUpcomingCategory('旅行').id, trip.id, 'the same name gives the same category');
});

test('近日 items are listed under their category in the order added, and are not tied to a day', () => {
  const store = createStore(':memory:');
  const trip = store.addUpcomingCategory('旅行');
  const home = store.addUpcomingCategory('家務');
  const a = store.addUpcomingItem(home.id, ' 修水龍頭 ');
  const b = store.addUpcomingItem(trip.id, '訂機票');
  store.addUpcomingItem(trip.id, '辦簽證');

  assert.deepEqual(store.listUpcoming()[1], { categoryId: home.id, name: '家務', items: [{ id: a.id, text: '修水龍頭', done: false }] });
  assert.equal(b.text, '訂機票');
  assert.deepEqual(view(store), [
    ['旅行', ['訂機票', '辦簽證']],
    ['家務', ['修水龍頭']],
  ]);
});

test('a 近日 item can be edited, checked off, reordered and deleted, without counting any unit', () => {
  const store = createStore(':memory:');
  const trip = store.addUpcomingCategory('旅行');
  const a = store.addUpcomingItem(trip.id, '訂機票');
  const b = store.addUpcomingItem(trip.id, '辦簽證');
  const c = store.addUpcomingItem(trip.id, '換錢');

  store.updateUpcomingItem(a.id, '訂來回機票');
  store.setUpcomingDone(b.id, true);
  store.reorderUpcomingItems([c.id, b.id, a.id]);
  assert.deepEqual(view(store), [['旅行', ['換錢', '辦簽證 ✓', '訂來回機票']]]);

  store.setUpcomingDone(b.id, false);
  store.deleteUpcomingItem(c.id);
  assert.deepEqual(view(store), [['旅行', ['辦簽證', '訂來回機票']]]);
  assert.deepEqual(store.listDays(), []);
});

test('empty 近日 items and category names are refused', () => {
  const store = createStore(':memory:');
  const trip = store.addUpcomingCategory('旅行');
  const a = store.addUpcomingItem(trip.id, '訂機票');

  assert.throws(() => store.addUpcomingCategory('  '), /不能為空/);
  assert.throws(() => store.addUpcomingItem(trip.id, ''), /不能為空/);
  assert.throws(() => store.updateUpcomingItem(a.id, ' '), /不能為空/);
  assert.deepEqual(view(store), [['旅行', ['訂機票']]]);
});

test('a 近日 category can be renamed, but not to a name another one has', () => {
  const store = createStore(':memory:');
  const trip = store.addUpcomingCategory('旅行');
  store.addUpcomingCategory('家務');

  store.renameUpcomingCategory(trip.id, '出國');
  assert.throws(() => store.renameUpcomingCategory(trip.id, '家務'), /已存在/);
  assert.deepEqual(view(store), [
    ['出國', []],
    ['家務', []],
  ]);
});

test('deleting a 近日 category deletes its items', () => {
  const store = createStore(':memory:');
  const trip = store.addUpcomingCategory('旅行');
  const home = store.addUpcomingCategory('家務');
  store.addUpcomingItem(trip.id, '訂機票');
  store.addUpcomingItem(home.id, '修水龍頭');

  store.deleteUpcomingCategory(trip.id);
  assert.deepEqual(view(store), [['家務', ['修水龍頭']]]);

  const again = store.addUpcomingCategory('旅行');
  assert.deepEqual(store.listUpcoming().find((g) => g.categoryId === again.id).items, [], 'its items do not come back');
});
