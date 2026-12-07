// The 計劃 page. For now it holds 今日計劃: today's plans, one numbered list per category (類).
// A plan is checked off with the box in front of it, which strikes it through.
// It works like 戒律: "編輯" switches the lists to inputs (saved when an edit is finished), delete
// buttons and add forms, and a plan is dragged by its ⠿ grip within its category in both modes.
// Outside edit mode only categories with plans today are shown; in edit mode every category is,
// and a new category can be created there.
import { useEffect, useState } from 'react';
import { dragHandle, dropTarget, useIsDragging } from '../../shared/sortable';
import { useCommit } from '../../shared/useCommit';
import { useCatalog } from '../catalog/catalogStore';
import { usePlans } from './plansStore';

export function PlansView() {
  return <TodayPlans />;
}

// In edit mode: every category in the user's order with its plans, then any deleted category that still has plans today.
function useSections(editing) {
  const groups = usePlans((s) => s.groups);
  const categories = useCatalog((s) => s.categories);
  if (!editing) return groups;
  const byId = new Map(groups.map((g) => [g.categoryId, g]));
  const active = categories.map((c) => ({ categoryId: c.id, name: c.name, plans: byId.get(c.id)?.plans ?? [] }));
  const kept = groups.filter((g) => !categories.some((c) => c.id === g.categoryId));
  return [...active, ...kept];
}

function TodayPlans() {
  const editing = usePlans((s) => s.editing);
  const sections = useSections(editing);
  const empty = editing ? '先在下面新增一個類，例如「日語」。' : '今天還沒有計劃，點「編輯」新增。';

  return (
    <div className="card list-card">
      <div className="day-head">
        <h2>今日計劃</h2>
        <button className={`btn small${editing ? '' : ' ghost'}`} id="plans-edit-btn" onClick={usePlans.getState().toggleEditing}>
          {editing ? '完成' : '編輯'}
        </button>
      </div>
      <div id="plan-groups">
        {sections.map((g) => (
          <PlanGroup key={g.categoryId} group={g} editing={editing} />
        ))}
      </div>
      <p id="plans-empty" className="muted small" hidden={sections.length > 0}>
        {empty}
      </p>
      {editing && <NewCategoryForm />}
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
      {editing && <AddPlanForm categoryId={group.categoryId} name={group.name} />}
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
      <span className="grip" title="拖動調整順序" {...dragHandle({ ...sortable, onEnd: () => store.saveOrder(categoryId) })}>
        ⠿
      </span>
      {editing ? (
        <PlanEditor plan={plan} />
      ) : (
        <label className="plan-check">
          <input type="checkbox" className="plan-done" checked={plan.done} onChange={(e) => store.setDone(plan.id, e.target.checked)} />
          <span className="row-text plan-text">{plan.text}</span>
        </label>
      )}
    </li>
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

function AddPlanForm({ categoryId, name }) {
  const [text, setText] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (await usePlans.getState().add(categoryId, text)) setText('');
  };
  return (
    <form className="inline-form list-add plan-add-form" onSubmit={submit}>
      <input
        className="text-input plan-input"
        type="text"
        placeholder={`今天的${name}計劃`}
        maxLength={200}
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button className="btn small" type="submit">
        新增
      </button>
    </form>
  );
}

// Creates a category (the same 類 used on the 今天 page); it shows up above with an empty list.
function NewCategoryForm() {
  const [name, setName] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (await useCatalog.getState().addCategory(name)) setName('');
  };
  return (
    <form id="plan-category-form" className="inline-form list-add" onSubmit={submit}>
      <input
        id="plan-category-input"
        className="text-input"
        type="text"
        placeholder="新類名稱，例如：日語"
        maxLength={30}
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button className="btn small ghost" type="submit">
        ＋ 新類
      </button>
    </form>
  );
}
