// One day's units: a block per category, a row per task, a square per unit. Clicking a square
// selects it and shows what can be done with it. Today and history share it. History adds a form at
// the top (so adding never needs a scroll) to add a unit by hand; today adds hollow squares for
// units planned but not done yet.
import { useState } from 'react';
import { NO_TASK } from '../../shared/format';
import { useDays } from './daysStore';
import { AddUnitForm } from './AddUnitForm';

export function DayTotal({ day, id }) {
  return (
    <span className="total" id={id}>
      {day ? `${day.totalUnits} 個單位` : ''}
    </span>
  );
}

export function DayDetail({ day, id }) {
  return (
    <div id={id}>
      {day && (
        <>
          <AddUnitForm date={day.date} />
          <DayUnits byCategory={day.byCategory} />
        </>
      )}
    </div>
  );
}

// planned (today only) runs the hollow squares, whose plan ids are in each task's `pending` (see
// today/pendingUnits.js): { selectedId, timingId, select(planId | null), complete(planId), remove(planId) }.
// At most one square is selected, hollow or filled.
export function DayUnits({ byCategory, planned }) {
  const [unitId, setUnitId] = useState(null); // the selected filled square
  if (!byCategory.length) return <p className="muted small">這天還沒有單位。</p>;

  const selection = {
    unitId,
    planId: planned?.selectedId ?? null,
    toggleUnit(id) {
      planned?.select(null);
      setUnitId(id === unitId ? null : id);
    },
    togglePlan(id) {
      setUnitId(null);
      planned.select(id === planned.selectedId ? null : id);
    },
  };
  return byCategory.map((cat) => (
    <div key={cat.categoryId} className="cat-block" data-category={cat.name}>
      <div className="cat-row">
        <span className="cat-name">{cat.name}</span>
        <span className="cat-count">{cat.units}</span>
      </div>
      {cat.tasks.map((t) => (
        <TaskRow key={t.taskId ?? `new:${t.name ?? ''}`} task={t} selection={selection} planned={planned} />
      ))}
    </div>
  ));
}

function TaskRow({ task, selection, planned }) {
  const label = task.name ?? NO_TASK;
  const pending = task.pending ?? [];
  const unitId = task.unitIds.find((id) => id === selection.unitId);
  const planId = pending.find((id) => id === selection.planId);
  return (
    <div className="task-row" data-task={task.name ?? ''}>
      <span className={task.name ? 'task-name' : 'task-name muted'} title={task.name ?? undefined}>
        {label}
      </span>
      <span className="dots">
        {task.unitIds.map((id) => (
          <Square key={`unit-${id}`} kind="done" label={`已完成：${label}`} selected={id === unitId} onClick={() => selection.toggleUnit(id)} />
        ))}
        {pending.map((id) =>
          id === planned.timingId ? (
            <Square key={`plan-${id}`} kind="hollow timing" label={`計時中：${label}`} disabled />
          ) : (
            <Square key={`plan-${id}`} kind="hollow" label={`待完成：${label}`} selected={id === planId} onClick={() => selection.togglePlan(id)} />
          ),
        )}
      </span>
      {planId !== undefined && <SquareActions onComplete={() => planned.complete(planId)} onDelete={() => planned.remove(planId)} />}
      {unitId !== undefined && <SquareActions onDelete={() => useDays.getState().deleteUnit(unitId)} />}
    </div>
  );
}

function Square({ kind, label, selected = false, ...button }) {
  return <button className={`dot ${kind}${selected ? ' selected' : ''}`} title={label} aria-label={label} aria-pressed={selected} {...button} />;
}

// What can be done with the selected square; 已完成 only works on one that is not done yet.
function SquareActions({ onComplete, onDelete }) {
  return (
    <span className="square-actions">
      <button className="btn small" data-action="complete" disabled={!onComplete} onClick={onComplete}>
        已完成
      </button>
      <button className="btn small danger" data-action="delete" onClick={onDelete}>
        刪除
      </button>
    </span>
  );
}
