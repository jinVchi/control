import { useState } from 'react';
import { flash } from '../../shared/flashStore';
import { useCatalog } from '../catalog/catalogStore';
import { TaskOptions } from '../catalog/TaskOptions';
import { useDays } from './daysStore';

export function AddUnitForm({ date }) {
  const categories = useCatalog((s) => s.categories);
  const [categoryId, setCategoryId] = useState('');
  const [taskName, setTaskName] = useState('');
  const listId = `add-tasks-${date}`;

  const submit = (e) => {
    e.preventDefault();
    if (!categoryId) return flash('請先選擇一個類');
    useDays.getState().addUnit({ date, categoryId: Number(categoryId), taskName });
  };

  return (
    <form className="add-unit-form" onSubmit={submit}>
      <span className="muted small">手動添加一個單位：</span>
      <select className="add-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        <option value="">選擇類…</option>
        {categories.map((c) => (
          <option key={c.id} value={String(c.id)}>
            {c.name}
          </option>
        ))}
      </select>
      <input
        className="text-input add-task"
        type="text"
        list={listId}
        placeholder="任務（可選）"
        maxLength={60}
        autoComplete="off"
        value={taskName}
        onChange={(e) => setTaskName(e.target.value)}
      />
      <TaskOptions id={listId} categoryId={Number(categoryId) || null} />
      <button className="btn small" type="submit">
        添加
      </button>
    </form>
  );
}
