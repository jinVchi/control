// Pick a category (required) and optionally a task, then plan a unit of it, time one, or record one
// as done. With a hollow square picked instead (see focusStore), 開始計時 and 添加完成 act on that plan.
import { useDays } from '../days/daysStore';
import { TaskOptions } from '../catalog/TaskOptions';
import { usePlans } from '../plans/plansStore';
import { useTimer } from '../timer/timerStore';
import { CategoryChips } from './CategoryChips';
import { useFocusPick } from './focusStore';

export function StartCard({ focus }) {
  const running = useTimer((s) => s.timer.running);
  const taskName = useFocusPick((s) => s.taskName);
  const { pickCategory, typeTask } = useFocusPick.getState();
  const plan = focus?.planId ?? null;
  const categoryId = plan === null ? (focus?.categoryId ?? null) : null;

  const addPlan = () => usePlans.getState().addPlannedUnit(categoryId, focus.taskName);
  const start = () => useTimer.getState().start(plan === null ? { categoryId, taskName: focus.taskName } : { planId: plan });
  const addDone = () =>
    plan === null ? useDays.getState().addUnitToday({ categoryId, taskName: focus.taskName }) : usePlans.getState().setDone(plan, true);

  return (
    <div className="card">
      <h2>開始作業</h2>
      <div className="field-label">
        類 <span className="muted small">（必選）</span>
      </div>
      <CategoryChips selectedId={categoryId} onSelect={pickCategory} />

      <label className="field-label" htmlFor="task-input">
        任務 <span className="muted small">（可選，選擇或輸入新任務）</span>
      </label>
      <input
        id="task-input"
        className="text-input"
        type="text"
        list="task-options"
        placeholder="例如：AWS學習，可留空"
        maxLength={60}
        autoComplete="off"
        value={taskName}
        onChange={(e) => typeTask(e.target.value)}
      />
      <TaskOptions id="task-options" categoryId={categoryId} />

      <div className="start-actions">
        <button className="btn" id="add-plan-btn" disabled={!categoryId} onClick={addPlan}>
          添加計劃
        </button>
        <button className="btn" id="start-btn" disabled={running || !focus} onClick={start}>
          開始計時
        </button>
        <button className="btn" id="add-done-btn" disabled={!focus || (running && plan !== null)} onClick={addDone}>
          添加完成
        </button>
      </div>
    </div>
  );
}
