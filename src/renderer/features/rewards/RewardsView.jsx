// "編輯" switches the rewards to inputs (saved when a field is finished) and shows the add form.
import { useEffect, useRef, useState } from 'react';
import { fmtWhen } from '../../shared/format';
import { useCommit } from '../../shared/useCommit';
import { useRewards } from './rewardsStore';

export function RewardsView() {
  const { balance, rewards, redemptions, editing } = useRewards();
  const store = useRewards.getState();
  const nameInput = useRef(null);

  useEffect(() => {
    if (editing) nameInput.current?.focus();
  }, [editing]);

  return (
    <div className="rewards-grid">
      <div className="card wide balance-card">
        <div>
          <div className="muted small">可用餘額</div>
          <div className="balance">
            <span id="reward-balance">{balance.balance}</span>
            <span className="balance-unit">個單位</span>
          </div>
        </div>
        <p className="muted small" id="reward-balance-detail">
          累計完成 {balance.earned} 個單位 · 已兌換 {balance.spent} 個單位
        </p>
      </div>

      <div className="card">
        <div className="day-head">
          <h2>獎勵</h2>
          <button className={`btn small${editing ? '' : ' ghost'}`} id="rewards-edit-btn" onClick={store.toggleEditing}>
            {editing ? '完成' : '編輯'}
          </button>
        </div>
        <div id="reward-list">
          {rewards.length ? (
            rewards.map((r) => (editing ? <RewardEditRow key={r.id} reward={r} /> : <RewardRow key={r.id} reward={r} balance={balance.balance} />))
          ) : (
            <p className="muted small">{editing ? '在下面新增第一個獎勵。' : '還沒有獎勵，點「編輯」新增。'}</p>
          )}
        </div>
        <AddRewardForm nameRef={nameInput} hidden={!editing} />
      </div>

      <div className="card">
        <h2>兌換記錄</h2>
        <ul id="redemption-list" className="redemption-list">
          {redemptions.map((r) => (
            <li key={r.id}>
              <span className="reward-name">{r.name}</span>
              <span className="count">−{r.price}</span>
              <span className="muted small">{fmtWhen(r.redeemedAt)}</span>
              <button className="link-btn" data-action="undo" title="兌換錯了？撤銷後單位會退回餘額" onClick={() => store.undo(r)}>
                撤銷
              </button>
            </li>
          ))}
        </ul>
        <p id="redemptions-empty" className="muted small" hidden={redemptions.length > 0}>
          還沒有兌換過。
        </p>
      </div>
    </div>
  );
}

function RewardRow({ reward, balance }) {
  const short = reward.price - balance;
  return (
    <div className="reward-row" data-name={reward.name}>
      <span className="reward-name">{reward.name}</span>
      <span className="reward-price">{reward.price} 單位</span>
      <button
        className="btn small"
        data-action="redeem"
        disabled={short > 0}
        title={short > 0 ? `還差 ${short} 個單位` : undefined}
        onClick={() => useRewards.getState().redeem(reward)}
      >
        兌換
      </button>
    </div>
  );
}

function RewardEditRow({ reward }) {
  const [name, setName] = useState(reward.name);
  const [price, setPrice] = useState(String(reward.price));
  useEffect(() => setName(reward.name), [reward.name]);
  useEffect(() => setPrice(String(reward.price)), [reward.price]);

  const save = async () => {
    const ok = await useRewards.getState().update(reward.id, { name: nameRef.current.value, price: priceRef.current.value });
    if (!ok) {
      setName(reward.name); // put the stored values back
      setPrice(String(reward.price));
    }
  };
  const nameRef = useCommit(save);
  const priceRef = useCommit(save);

  return (
    <div className="reward-row editing" data-name={reward.name}>
      <input ref={nameRef} className="text-input reward-name-edit" type="text" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <input
        ref={priceRef}
        className="text-input price-input reward-price-edit"
        type="number"
        min="1"
        step="1"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />
      <span className="muted small">單位</span>
      <button className="link-btn danger" data-action="delete" onClick={() => useRewards.getState().remove(reward)}>
        刪除
      </button>
    </div>
  );
}

function AddRewardForm({ nameRef, hidden }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!(await useRewards.getState().add({ name, price }))) return;
    setName('');
    setPrice('');
    nameRef.current?.focus();
  };
  return (
    <form id="reward-add-form" className="inline-form reward-add" hidden={hidden} onSubmit={submit}>
      <input
        ref={nameRef}
        id="reward-name-input"
        className="text-input"
        type="text"
        placeholder="獎勵，例如：看一部電影"
        maxLength={40}
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        id="reward-price-input"
        className="text-input price-input"
        type="number"
        min="1"
        step="1"
        placeholder="單位"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />
      <button className="btn small" type="submit">
        新增
      </button>
    </form>
  );
}
