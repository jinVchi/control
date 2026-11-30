// Pick a category (required) and optionally a task, then start a unit.
import { useState } from 'react';
import { useCatalog } from '../catalog/catalogStore';
import { TaskOptions } from '../catalog/TaskOptions';
import { useTimer } from '../timer/timerStore';
import { CategoryChips } from './CategoryChips';

export function StartCard() {
  const selectedCategoryId = useCatalog((s) => s.selectedCategoryId);
  const running = useTimer((s) => s.timer.running);
  const [taskName, setTaskName] = useState('');

  const select = (id) => {
    if (id !== selectedCategoryId) setTaskName('');
    useCatalog.getState().select(id);
  };

  return (
    <div className="card">
      <h2>開始作業</h2>
      <div className="field-label">
        類 <span className="muted small">（必選）</span>
      </div>
      <CategoryChips onSelect={select} />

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
        onChange={(e) => setTaskName(e.target.value)}
      />
      <TaskOptions id="task-options" categoryId={selectedCategoryId} />

      <button
        className="btn wide-btn"
        id="start-btn"
        disabled={running || !selectedCategoryId}
        onClick={() => useTimer.getState().start({ categoryId: selectedCategoryId, taskName })}
      >
        開始
      </button>
    </div>
  );
}
