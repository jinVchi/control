// One day's units: a block per category with what was done inside, each with −/+ to fix the
// record. Today and history share it. History adds a form at the top (so adding never needs a
// scroll) to add a unit by hand; today adds hollow squares for units planned but not done yet.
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
          <DayUnits date={day.date} byCategory={day.byCategory} />
        </>
      )}
    </div>
  );
}

// pending (today only): { selectedId, locked, onSelect(planId), onRemove(planId) } for the hollow
// squares, whose plan ids are in each task's `pending` (see today/pendingUnits.js).
export function DayUnits({ date, byCategory, pending }) {
  if (!byCategory.length) return <p className="muted small">這天還沒有單位。</p>;
  return byCategory.map((cat) => <CategoryBlock key={cat.categoryId} date={date} cat={cat} pending={pending} />);
}

function CategoryBlock({ date, cat, pending }) {
  return (
    <div className="cat-block" data-category={cat.name}>
      <div className="cat-row">
        <span className="cat-name">{cat.name}</span>
        <span className="dots">
          {Array.from({ length: cat.units }, (_, i) => (
            <span key={i} className="dot" />
          ))}
        </span>
        <span className="cat-count">{cat.units}</span>
      </div>
      {cat.tasks.map((t) => (
        <TaskRow key={t.taskId ?? `new:${t.name ?? ''}`} date={date} categoryId={cat.categoryId} task={t} pending={pending} />
      ))}
    </div>
  );
}

function TaskRow({ date, categoryId, task, pending }) {
  const { addUnit, removeUnit } = useDays.getState();
  const planned = task.pending ?? [];
  // − takes back a done unit; a row with only planned ones loses its last one that is not being timed.
  const removable = task.units > 0 ? null : planned.findLast((id) => !(pending.locked && id === pending.selectedId));
  const remove = () => (task.units > 0 ? removeUnit({ date, categoryId, taskId: task.taskId }) : pending.onRemove(removable));
  return (
    <div className="task-row" data-task={task.name ?? ''}>
      <span className={task.name ? 'task-name' : 'task-name muted'} title={task.name ?? undefined}>
        {task.name ?? NO_TASK}
      </span>
      <span className="dots">
        {planned.map((id) => (
          <button
            key={id}
            className={`dot hollow${id === pending.selectedId ? ' selected' : ''}`}
            data-plan={id}
            title="待完成，點擊選定"
            aria-label={`待完成：${task.name ?? NO_TASK}`}
            aria-pressed={id === pending.selectedId}
            disabled={pending.locked}
            onClick={() => pending.onSelect(id)}
          />
        ))}
      </span>
      <span className="count">{task.units > 0 ? `×${task.units}` : ''}</span>
      <button
        className="icon-btn"
        title={task.units > 0 ? '刪除一個單位' : '刪除一個待完成單位'}
        data-action="remove"
        disabled={removable === undefined}
        onClick={remove}
      >
        −
      </button>
      <button className="icon-btn" title="添加一個單位" data-action="add" onClick={() => addUnit({ date, categoryId, taskName: task.name ?? '' })}>
        ＋
      </button>
    </div>
  );
}
