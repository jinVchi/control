// 獎勵: every completed unit adds 1 to the balance, which the user spends on rewards they set up.
// Redeeming only spends balance; the completed units stay in the day records.
import { create } from 'zustand';
import { api, attempt, succeeded } from '../../shared/api';

export const useRewards = create((set, get) => ({
  balance: { earned: 0, spent: 0, balance: 0 },
  rewards: [], // [{ id, name, price }]  price = units
  redemptions: [], // newest first
  editing: false,

  async refresh() {
    const [balance, rewards, redemptions] = await Promise.all([api.getBalance(), api.listRewards(), api.listRedemptions()]);
    set({ balance, rewards, redemptions });
  },
  toggleEditing: () => set({ editing: !get().editing }),

  // Runs a change, then reloads. Returns the change's result (undefined if it failed).
  async change(fn) {
    const result = await attempt(fn);
    await get().refresh();
    return result;
  },

  add: (reward) => get().change(() => api.addReward(reward)),
  // Saved as soon as a field is finished. False when refused; the caller puts the old values back.
  async update(id, reward) {
    const ok = await succeeded(() => api.updateReward(id, reward));
    await get().refresh();
    return ok;
  },
  remove(reward) {
    if (window.confirm(`刪除獎勵「${reward.name}」？\n已兌換的記錄會保留。`)) get().change(() => api.deleteReward(reward.id));
  },
  redeem(reward) {
    if (window.confirm(`用 ${reward.price} 個單位兌換「${reward.name}」？`)) get().change(() => api.redeemReward(reward.id));
  },
  undo(redemption) {
    if (window.confirm(`撤銷兌換「${redemption.name}」？\n${redemption.price} 個單位會退回餘額。`)) get().change(() => api.undoRedemption(redemption.id));
  },
}));
