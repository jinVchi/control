// One day's units: a block per category with what was done inside, each with −/+ to fix the
// record, and a form at the top (so adding never needs a scroll) to add a unit by hand. Today and
// history share it.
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
  if (!day) return <div id={id} />;
  return (
    <div id={id}>
      <AddUnitForm date={day.date} />
      {day.byCategory.length ? (
        day.byCategory.map((cat) => <CategoryBlock key={cat.categoryId} date={day.date} cat={cat} />)
      ) : (
        <p className="muted small">這天還沒有單位。</p>
      )}
    </div>
  );
}

function CategoryBlock({ date, cat }) {
  const { addUnit, removeUnit } = useDays.getState();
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
        <div key={t.taskId ?? 'none'} className="task-row" data-task={t.name ?? ''}>
          <span className={t.name ? 'task-name' : 'task-name muted'}>{t.name ?? '（未指定任務）'}</span>
          <span className="count">×{t.units}</span>
          <button className="icon-btn" title="刪除一個單位" data-action="remove" onClick={() => removeUnit({ date, categoryId: cat.categoryId, taskId: t.taskId })}>
            −
          </button>
          <button className="icon-btn" title="添加一個單位" data-action="add" onClick={() => addUnit({ date, categoryId: cat.categoryId, taskName: t.name ?? '' })}>
            ＋
          </button>
        </div>
      ))}
    </div>
  );
}
