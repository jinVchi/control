// Precepts (戒律): a plain list of rules the user writes for themself and opens to reread.

function cleanText(text) {
  const clean = String(text ?? '').trim();
  if (!clean) throw new Error('戒律不能為空');
  return clean;
}

// New in this version; CREATE IF NOT EXISTS adds it to any existing database.
function migratePrecepts(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS precepts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL
    );
  `);
}

function preceptsStore(db) {
  return {
    addPrecept(text) {
      const clean = cleanText(text);
      const { lastInsertRowid } = db.prepare('INSERT INTO precepts (text) VALUES (?)').run(clean);
      return { id: Number(lastInsertRowid), text: clean };
    },

    listPrecepts() {
      return db.prepare('SELECT id, text FROM precepts ORDER BY id').all().map((r) => ({ ...r }));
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
