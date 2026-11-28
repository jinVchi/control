// 獎勵 page: spend the unit balance on rewards the user sets up. Redeeming only spends
// balance; the completed units stay in the day records. Loaded after app.js and uses
// its helpers ($, el, attempt, pad).

const rewardsState = { editing: false };

const fmtWhen = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function rewardViewRow(reward, balance) {
  const short = reward.price - balance;
  return el(
    'div',
    { class: 'reward-row', 'data-name': reward.name },
    el('span', { class: 'reward-name' }, reward.name),
    el('span', { class: 'reward-price' }, `${reward.price} 單位`),
    el(
      'button',
      {
        class: 'btn small',
        'data-action': 'redeem',
        disabled: short > 0,
        title: short > 0 ? `還差 ${short} 個單位` : undefined,
        onclick: async () => {
          if (!confirm(`用 ${reward.price} 個單位兌換「${reward.name}」？`)) return;
          await attempt(() => api.redeemReward(reward.id));
          await refreshRewards();
        },
      },
      '兌換',
    ),
  );
}

// Edit mode: name and price are inputs, saved as soon as one changes.
function rewardEditRow(reward) {
  const name = el('input', { class: 'text-input reward-name-edit', type: 'text', value: reward.name, maxlength: '40' });
  const price = el('input', { class: 'text-input price-input reward-price-edit', type: 'number', min: '1', step: '1', value: String(reward.price) });
  const save = async () => {
    const ok = await attempt(async () => {
      await api.updateReward(reward.id, { name: name.value, price: price.value });
      return true;
    });
    if (!ok) await refreshRewards(); // put the stored values back
  };
  name.addEventListener('change', save);
  price.addEventListener('change', save);
  return el(
    'div',
    { class: 'reward-row editing', 'data-name': reward.name },
    name,
    price,
    el('span', { class: 'muted small' }, '單位'),
    el(
      'button',
      {
        class: 'link-btn danger',
        'data-action': 'delete',
        onclick: async () => {
          if (!confirm(`刪除獎勵「${reward.name}」？\n已兌換的記錄會保留。`)) return;
          await attempt(() => api.deleteReward(reward.id));
          await refreshRewards();
        },
      },
      '刪除',
    ),
  );
}

function redemptionItem(r) {
  return el(
    'li',
    {},
    el('span', { class: 'reward-name' }, r.name),
    el('span', { class: 'count' }, `−${r.price}`),
    el('span', { class: 'muted small' }, fmtWhen(r.redeemedAt)),
    el(
      'button',
      {
        class: 'link-btn',
        'data-action': 'undo',
        title: '兌換錯了？撤銷後單位會退回餘額',
        onclick: async () => {
          if (!confirm(`撤銷兌換「${r.name}」？\n${r.price} 個單位會退回餘額。`)) return;
          await attempt(() => api.undoRedemption(r.id));
          await refreshRewards();
        },
      },
      '撤銷',
    ),
  );
}

async function refreshRewards() {
  const [balance, rewards, redemptions] = await Promise.all([api.getBalance(), api.listRewards(), api.listRedemptions()]);
  $('reward-balance').textContent = String(balance.balance);
  $('reward-balance-detail').textContent = `累計完成 ${balance.earned} 個單位 · 已兌換 ${balance.spent} 個單位`;

  const { editing } = rewardsState;
  $('rewards-edit-btn').textContent = editing ? '完成' : '編輯';
  $('rewards-edit-btn').classList.toggle('ghost', !editing);
  $('reward-add-form').hidden = !editing;
  const empty = editing ? '在下面新增第一個獎勵。' : '還沒有獎勵，點「編輯」新增。';
  $('reward-list').replaceChildren(
    ...(rewards.length
      ? rewards.map((r) => (editing ? rewardEditRow(r) : rewardViewRow(r, balance.balance)))
      : [el('p', { class: 'muted small' }, empty)]),
  );

  $('redemptions-empty').hidden = redemptions.length > 0;
  $('redemption-list').replaceChildren(...redemptions.map(redemptionItem));
}

$('rewards-edit-btn').addEventListener('click', async () => {
  rewardsState.editing = !rewardsState.editing;
  await refreshRewards();
  if (rewardsState.editing) $('reward-name-input').focus();
});

$('reward-add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const added = await attempt(() => api.addReward({ name: $('reward-name-input').value, price: $('reward-price-input').value }));
  if (!added) return;
  $('reward-name-input').value = '';
  $('reward-price-input').value = '';
  $('reward-name-input').focus();
  await refreshRewards();
});
