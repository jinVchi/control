// Pick a category (required) and optionally a task, then plan a unit of it or record one as done
// (開始計時, under the clock, times one). Nothing is picked here while a hollow square is (see focusStore).
import { CheckCircleIcon, PlusCircleIcon } from '../../shared/icons';
import { useDays } from '../days/daysStore';
import { TaskOptions } from '../catalog/TaskOptions';
import { usePlans } from '../plans/plansStore';
import { CategoryChips } from './CategoryChips';
import { useFocus, useFocusPick } from './focusStore';

export function StartCard() {
  const focus = useFocus();
  const taskName = useFocusPick((s) => s.taskName);
  const { pickCategory, typeTask } = useFocusPick.getState();
  const categoryId = focus && focus.planId === null ? focus.categoryId : null;

  const addPlan = () => usePlans.getState().addPlannedUnit(categoryId, focus.taskName);
  const addDone = () => useDays.getState().addUnitToday({ categoryId, taskName: focus.taskName });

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
          <PlusCircleIcon />
          添加計劃
        </button>
        <button className="btn" id="add-done-btn" disabled={!categoryId} onClick={addDone}>
          <CheckCircleIcon />
          添加完成
        </button>
      </div>
    </div>
  );
}
