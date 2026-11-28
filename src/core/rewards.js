// Rewards (獎勵) bought with units. Every completed unit adds to the balance; a redemption
// spends from it. Redemptions never touch the units themselves, so history stays intact.

function cleanReward({ name, price }) {
  const clean = String(name ?? '').trim();
  if (!clean) throw new Error('名稱不能為空');
  const units = Number(price);
  if (!Number.isInteger(units) || units < 1) throw new Error('價格必須是正整數');
  return { name: clean, price: units };
}

// Tables are new in this version; CREATE IF NOT EXISTS adds them to any existing database.
function migrateRewards(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price INTEGER NOT NULL
    );
    -- name and price are copied at redemption, so editing or deleting a reward keeps past spending as it was.
    CREATE TABLE IF NOT EXISTS redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      redeemed_at INTEGER NOT NULL
    );
  `);
}

function rewardsStore(db) {
  const getBalance = () => {
    const { earned } = db.prepare('SELECT COUNT(*) AS earned FROM units').get();
    const { spent } = db.prepare('SELECT COALESCE(SUM(price), 0) AS spent FROM redemptions').get();
    return { earned, spent, balance: earned - spent };
  };

  return {
    getBalance,

    addReward(reward) {
      const { name, price } = cleanReward(reward);
      const { lastInsertRowid } = db.prepare('INSERT INTO rewards (name, price) VALUES (?, ?)').run(name, price);
      return { id: Number(lastInsertRowid), name, price };
    },

    listRewards() {
      return db.prepare('SELECT id, name, price FROM rewards ORDER BY id').all().map((r) => ({ ...r }));
    },

    updateReward(id, reward) {
      const { name, price } = cleanReward(reward);
      db.prepare('UPDATE rewards SET name = ?, price = ? WHERE id = ?').run(name, price, id);
    },

    deleteReward(id) {
      db.prepare('DELETE FROM rewards WHERE id = ?').run(id);
    },

    redeemReward(rewardId, at) {
      const reward = db.prepare('SELECT name, price FROM rewards WHERE id = ?').get(rewardId);
      if (!reward) throw new Error('找不到這個獎勵');
      if (getBalance().balance < reward.price) throw new Error('餘額不足');
      db.prepare('INSERT INTO redemptions (name, price, redeemed_at) VALUES (?, ?, ?)').run(reward.name, reward.price, at.getTime());
    },

    listRedemptions() {
      return db
        .prepare('SELECT id, name, price, redeemed_at AS redeemedAt FROM redemptions ORDER BY redeemed_at DESC, id DESC')
        .all()
        .map((r) => ({ ...r }));
    },

    // Takes a redemption back (e.g. a mis-click): its units return to the balance.
    undoRedemption(id) {
      db.prepare('DELETE FROM redemptions WHERE id = ?').run(id);
    },
  };
}

module.exports = { migrateRewards, rewardsStore };
