// Precepts (戒律): a plain list of rules the user writes for themself and opens to reread.

function cleanText(text) {
  const clean = String(text ?? '').trim();
  if (!clean) throw new Error('戒律不能為空');
  return clean;
}

// CREATE IF NOT EXISTS adds the table to any existing database. The first version had no
// position column; it is added there, with creation order as the starting order.
function migratePrecepts(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS precepts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );
  `);
  const columns = db.prepare('PRAGMA table_info(precepts)').all().map((c) => c.name);
  if (!columns.includes('position')) {
    db.exec('ALTER TABLE precepts ADD COLUMN position INTEGER NOT NULL DEFAULT 0; UPDATE precepts SET position = id;');
  }
}

function preceptsStore(db) {
  return {
    addPrecept(text) {
      const clean = cleanText(text);
      const { lastInsertRowid } = db
        .prepare('INSERT INTO precepts (text, position) VALUES (?, (SELECT COALESCE(MAX(position), 0) + 1 FROM precepts))')
        .run(clean);
      return { id: Number(lastInsertRowid), text: clean };
    },

    listPrecepts() {
      return db.prepare('SELECT id, text FROM precepts ORDER BY position, id').all().map((r) => ({ ...r }));
    },

    // ids in the wanted order; each gets its index as position.
    reorderPrecepts(ids) {
      const set = db.prepare('UPDATE precepts SET position = ? WHERE id = ?');
      ids.forEach((id, i) => set.run(i + 1, id));
    },

    updatePrecept(id, text) {
      db.prepare('UPDATE precepts SET text = ? WHERE id = ?').run(cleanText(text), id);
    },

    deletePrecept(id) {
      db.prepare('DELETE FROM precepts WHERE id = ?').run(id);
    },
  };
}

module.exports = { migratePrecepts, preceptsStore };
