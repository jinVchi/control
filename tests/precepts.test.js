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

test('precepts can be put in a new order, and a new one goes last', () => {
  const store = createStore(':memory:');
  const a = store.addPrecept('不熬夜');
  const b = store.addPrecept('不滑手機');
  const c = store.addPrecept('先做最難的事');

  store.reorderPrecepts([c.id, a.id, b.id]);
  const d = store.addPrecept('每天運動');

  assert.deepEqual(store.listPrecepts().map((p) => p.text), ['先做最難的事', '不熬夜', '不滑手機', '每天運動']);
  assert.equal(store.listPrecepts().at(-1).id, d.id);
});

test('precepts saved before ordering existed keep their order', () => {
  const { DatabaseSync } = require('node:sqlite');
  const path = require('node:path');
  const fs = require('node:fs');
  const os = require('node:os');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'precepts-')), 'old.db');
  const store = createStore(file);
  store.close();
  // Rebuild the table the way the first version made it: no position column.
  const db = new DatabaseSync(file);
  db.exec(`DROP TABLE precepts; CREATE TABLE precepts (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL);
           INSERT INTO precepts (text) VALUES ('不熬夜'), ('不滑手機');`);
  db.close();

  const reopened = createStore(file);
  reopened.addPrecept('每天運動');
  assert.deepEqual(reopened.listPrecepts().map((p) => p.text), ['不熬夜', '不滑手機', '每天運動']);
  reopened.close();
});
