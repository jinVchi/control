const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../src/core/store');

test('precepts are listed in the order they were added', () => {
  const store = createStore(':memory:');
  const a = store.addPrecept('不熬夜');
  const b = store.addPrecept('  先做最難的事 ');

  assert.deepEqual(store.listPrecepts(), [
    { id: a.id, text: '不熬夜' },
    { id: b.id, text: '先做最難的事' },
  ]);
});

test('a precept can be edited and deleted', () => {
  const store = createStore(':memory:');
  const a = store.addPrecept('不熬夜');
  const b = store.addPrecept('不滑手機');

  store.updatePrecept(a.id, '十二點前睡覺');
  store.deletePrecept(b.id);

  assert.deepEqual(store.listPrecepts(), [{ id: a.id, text: '十二點前睡覺' }]);
});

test('an empty precept is refused', () => {
  const store = createStore(':memory:');
  const a = store.addPrecept('不熬夜');

  assert.throws(() => store.addPrecept('   '), /不能為空/);
  assert.throws(() => store.updatePrecept(a.id, ''), /不能為空/);
  assert.deepEqual(store.listPrecepts(), [{ id: a.id, text: '不熬夜' }]);
});
