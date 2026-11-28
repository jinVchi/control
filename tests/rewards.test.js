const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/core/store');

const at = (d, h, m = 0) => new Date(2026, 10, d, h, m);
const unitAt = (d, h) => ({ startedAt: at(d, h), endedAt: at(d, h, 30) });

// A store with `n` units already earned, one per hour from 9 AM on 2026-11-20.
function storeWithUnits(n) {
  const store = createStore(':memory:');
  const c = store.addCategory('技術');
  for (let i = 0; i < n; i++) store.recordUnit({ categoryId: c.id, ...unitAt(20, 9 + i) });
  return { store, categoryId: c.id };
}

test('redeeming a reward spends balance but leaves the unit record alone', () => {
  const { store } = storeWithUnits(5);
  const movie = store.addReward({ name: '看電影', price: 3 });

  store.redeemReward(movie.id, at(21, 20));

  assert.deepEqual(store.getBalance(), { earned: 5, spent: 3, balance: 2 });
  assert.equal(store.getDay('2026-11-20').totalUnits, 5);
  assert.deepEqual(store.listDays(), [{ date: '2026-11-20', units: 5 }]);
});

test('a reward costing more than the balance cannot be redeemed', () => {
  const { store } = storeWithUnits(2);
  const trip = store.addReward({ name: '旅行', price: 3 });

  assert.throws(() => store.redeemReward(trip.id, at(21, 20)), /餘額不足/);
  assert.deepEqual(store.getBalance(), { earned: 2, spent: 0, balance: 2 });
});

test('rewards can be listed, edited and deleted without changing what was already spent', () => {
  const { store } = storeWithUnits(10);
  const movie = store.addReward({ name: '看電影', price: 3 });
  const cake = store.addReward({ name: ' 蛋糕 ', price: 2 });
  assert.deepEqual(store.listRewards(), [
    { id: movie.id, name: '看電影', price: 3 },
    { id: cake.id, name: '蛋糕', price: 2 },
  ]);
  store.redeemReward(movie.id, at(21, 20));

  store.updateReward(movie.id, { name: 'IMAX 電影', price: 5 });
  store.deleteReward(cake.id);

  assert.deepEqual(store.listRewards(), [{ id: movie.id, name: 'IMAX 電影', price: 5 }]);
  assert.deepEqual(store.getBalance(), { earned: 10, spent: 3, balance: 7 });
});

test('a reward needs a name and a whole-number price of at least 1', () => {
  const store = createStore(':memory:');
  assert.throws(() => store.addReward({ name: ' ', price: 1 }), /不能為空/);
  for (const price of [0, -2, 1.5, '', 'abc']) assert.throws(() => store.addReward({ name: '蛋糕', price }), /正整數/);
  const cake = store.addReward({ name: '蛋糕', price: '4' });
  assert.throws(() => store.updateReward(cake.id, { name: '蛋糕', price: 0 }), /正整數/);
  assert.deepEqual(store.listRewards(), [{ id: cake.id, name: '蛋糕', price: 4 }]);
});

test('redemptions are listed newest first, and undoing one gives its units back', () => {
  const { store } = storeWithUnits(6);
  const movie = store.addReward({ name: '看電影', price: 3 });
  const cake = store.addReward({ name: '蛋糕', price: 2 });
  store.redeemReward(movie.id, at(21, 20));
  store.redeemReward(cake.id, at(22, 15));
  store.deleteReward(cake.id);

  const [latest, first] = store.listRedemptions();
  assert.deepEqual(
    [latest, first].map(({ name, price, redeemedAt }) => ({ name, price, redeemedAt })),
    [
      { name: '蛋糕', price: 2, redeemedAt: at(22, 15).getTime() },
      { name: '看電影', price: 3, redeemedAt: at(21, 20).getTime() },
    ],
  );

  store.undoRedemption(first.id);

  assert.deepEqual(store.listRedemptions().map((r) => r.name), ['蛋糕']);
  assert.deepEqual(store.getBalance(), { earned: 6, spent: 2, balance: 4 });
});

test('an existing database gets rewards, with every unit it already has counted in the balance', (t) => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-units-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'data.db');

  const before = createStore(file);
  const c = before.addCategory('技術');
  before.addManualUnit({ date: '2026-11-01', categoryId: c.id });
  before.recordUnit({ categoryId: c.id, ...unitAt(20, 9) });
  before.close();

  const after = createStore(file);
  const cake = after.addReward({ name: '蛋糕', price: 1 });
  after.redeemReward(cake.id, at(21, 20));
  after.close();

  const reopened = createStore(file);
  assert.deepEqual(reopened.getBalance(), { earned: 2, spent: 1, balance: 1 });
  assert.deepEqual(reopened.listRewards().map((r) => r.name), ['蛋糕']);
  reopened.close();
});
