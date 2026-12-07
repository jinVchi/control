// The 計劃 page. For now it holds 今日計劃: today's plans, one numbered list per category (類).
// A plan is checked off with the box at the end of its row, which strikes it through.
// It works like 戒律: "編輯" switches the lists to inputs (saved when an edit is finished) and delete
// buttons, and a plan is dragged by its ⠿ grip within its category in both modes. Only categories
// with plans today are listed; in edit mode one form below picks a category (or creates one) and adds a plan to it.
import { useEffect, useRef, useState } from 'react';
import { flash } from '../../shared/flashStore';
import { dragHandle, dropTarget, useIsDragging } from '../../shared/sortable';
import { useCommit } from '../../shared/useCommit';
import { useCatalog } from '../catalog/catalogStore';
import { usePlans } from './plansStore';

export function PlansView() {
  return <TodayPlans />;
}

function TodayPlans() {
  const { groups, editing } = usePlans();
  const empty = editing ? '在下面選一個類，再輸入今天要做的事。' : '今天還沒有計劃，點「編輯」新增。';

  return (
    <div className="card list-card">
      <div className="day-head">
        <h2>今日計劃</h2>
        <button className={`btn small${editing ? '' : ' ghost'}`} id="plans-edit-btn" onClick={usePlans.getState().toggleEditing}>
          {editing ? '完成' : '編輯'}
        </button>
      </div>
      <div id="plan-groups">
        {groups.map((g) => (
          <PlanGroup key={g.categoryId} group={g} editing={editing} />
        ))}
      </div>
      <p id="plans-empty" className="muted small" hidden={groups.length > 0}>
        {empty}
      </p>
      {editing && <AddPlanForm />}
    </div>
  );
}

function PlanGroup({ group, editing }) {
  return (
    <section className="plan-group" data-category={group.name}>
      <h3 className="plan-group-name">{group.name}</h3>
      <ol className="text-list">
        {group.plans.map((p) => (
          <PlanRow key={p.id} plan={p} categoryId={group.categoryId} editing={editing} />
        ))}
      </ol>
    </section>
  );
}

function PlanRow({ plan, categoryId, editing }) {
  const store = usePlans.getState();
  const dragging = useIsDragging('plan', plan.id);
  const sortable = { kind: 'plan', group: `plans-${categoryId}`, id: plan.id };
  return (
    <li
      className={`text-row plan-row${editing ? ' editing' : ''}${plan.done ? ' done' : ''}${dragging ? ' dragging' : ''}`}
      data-id={plan.id}
      data-text={plan.text}
      data-done={plan.done ? '1' : '0'}
      {...dropTarget({ ...sortable, onMove: (from, to, after) => store.move(categoryId, from, to, after) })}
    >
      {editing ? (
        <>
          <Grip sortable={sortable} onEnd={() => store.saveOrder(categoryId)} />
          <PlanEditor plan={plan} />
        </>
      ) : (
        <div className="plan-line">
          <Grip sortable={sortable} onEnd={() => store.saveOrder(categoryId)} />
          <label className="plan-check">
            <span className="row-text plan-text">{plan.text}</span>
            <input type="checkbox" className="plan-done" checked={plan.done} onChange={(e) => store.setDone(plan.id, e.target.checked)} />
          </label>
        </div>
      )}
    </li>
  );
}

function Grip({ sortable, onEnd }) {
  return (
    <span className="grip" title="拖動調整順序" {...dragHandle({ ...sortable, onEnd })}>
      ⠿
    </span>
  );
}

function PlanEditor({ plan }) {
  const [text, setText] = useState(plan.text);
  useEffect(() => setText(plan.text), [plan.text]);
  const input = useCommit(async (value) => {
    if (!(await usePlans.getState().update(plan.id, value))) setText(plan.text); // put the stored text back
  });
  return (
    <>
      <input ref={input} className="text-input row-edit plan-edit" type="text" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="link-btn danger" data-action="delete" onClick={() => usePlans.getState().remove(plan)}>
        刪除
      </button>
    </>
  );
}

const NEW = 'new'; // the picker's "＋ 新類…" option

// Pick a category, then type the plan. "＋ 新類…" shows a name field instead; the category is
// created (the same 類 used on the 今天 page) when the plan is added. The pick is kept for the next plan.
function AddPlanForm() {
  const categories = useCatalog((s) => s.categories);
  const picked = usePlans((s) => s.pickedCategoryId);
  const [newName, setNewName] = useState('');
  const [text, setText] = useState('');
  const textInput = useRef(null);
  const nameInput = useRef(null);
  const choice = picked === NEW || categories.some((c) => c.id === picked) ? picked : '';

  const pick = (value) => {
    const next = value === NEW ? NEW : Number(value) || null;
    usePlans.getState().pick(next);
    setTimeout(() => (next === NEW ? nameInput : textInput).current?.focus()); // once the field is shown
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!choice) return flash('請先選擇一個類');
    let categoryId = choice;
    if (choice === NEW) {
      const created = await useCatalog.getState().addCategory(newName);
      if (!created) return;
      categoryId = created.id;
      usePlans.getState().pick(categoryId);
      setNewName('');
    }
    if (await usePlans.getState().add(categoryId, text)) setText('');
    textInput.current?.focus();
  };

  return (
    <form id="plan-add-form" className="inline-form list-add" onSubmit={submit}>
      <select id="plan-category" value={choice === '' ? '' : String(choice)} onChange={(e) => pick(e.target.value)}>
        <option value="">選擇類…</option>
        {categories.map((c) => (
          <option key={c.id} value={String(c.id)}>
            {c.name}
          </option>
        ))}
        <option value={NEW}>＋ 新類…</option>
      </select>
      {choice === NEW && (
        <input
          ref={nameInput}
          id="plan-category-name"
          className="text-input plan-category-name"
          type="text"
          placeholder="新類名稱，例如：日語"
          maxLength={30}
          autoComplete="off"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
      )}
      <input
        ref={textInput}
        id="plan-input"
        className="text-input"
        type="text"
        placeholder="今天要做的事"
        maxLength={200}
        autoComplete="off"
        disabled={!choice}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button className="btn small" type="submit" disabled={!choice}>
        新增
      </button>
    </form>
  );
}
