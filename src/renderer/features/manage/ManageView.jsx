// Rename, delete and reorder categories and their tasks. A category's header row is its drag
// handle and the whole block (with its tasks) moves; tasks move within their category.
import { useState } from 'react';
import { dragHandle, dropTarget, useIsDragging } from '../../shared/sortable';
import { useCatalog } from '../catalog/catalogStore';
import { EditableName } from './EditableName';

export function ManageView() {
  const categories = useCatalog((s) => s.categories);
  return (
    <div className="card">
      <h2>類與任務</h2>
      <p className="muted small">刪除只會從選單中隱藏，已記錄的單位仍保留在歷史裡。再建立同名的類或任務會把它找回來。</p>
      <AddForm
        id="manage-category-form"
        inputId="manage-category-input"
        placeholder="新類名稱"
        maxLength={30}
        label="新增類"
        onAdd={(name) => useCatalog.getState().addCategory(name)}
      />
      <div id="manage-list">
        {categories.length ? categories.map((c) => <CategoryBlock key={c.id} category={c} />) : <p className="muted small">還沒有類。</p>}
      </div>
    </div>
  );
}

function CategoryBlock({ category: c }) {
  const tasks = useCatalog((s) => s.tasks[c.id]) ?? [];
  const catalog = useCatalog.getState();
  const dragging = useIsDragging('category', c.id);
  const sortable = { kind: 'category', group: 'categories', id: c.id };

  return (
    <div className={`manage-block${dragging ? ' dragging' : ''}`} data-category={c.name} data-id={c.id} {...dropTarget({ ...sortable, onMove: catalog.moveCategory })}>
      <EditableName
        kind="category"
        name={c.name}
        onRename={(name) => catalog.renameCategory(c.id, name)}
        onDelete={() => catalog.deleteCategory(c.id)}
        deleteQuestion={`刪除類「${c.name}」？\n它會從選單中消失，但已記錄的單位會保留在歷史裡。`}
        handle={dragHandle({ ...sortable, onEnd: catalog.saveCategoryOrder })}
      />
      {tasks.map((t) => (
        <TaskRow key={t.id} categoryId={c.id} task={t} />
      ))}
      <AddForm className="task-add" placeholder={`在「${c.name}」下新增任務`} maxLength={60} label="新增任務" onAdd={(name) => catalog.addTask(c.id, name)} />
    </div>
  );
}

function TaskRow({ categoryId, task: t }) {
  const catalog = useCatalog.getState();
  const dragging = useIsDragging('task', t.id);
  const sortable = { kind: 'task', group: categoryId, id: t.id };
  return (
    <EditableName
      kind="task"
      name={t.name}
      onRename={(name) => catalog.renameTask(t.id, name)}
      onDelete={() => catalog.deleteTask(t.id)}
      deleteQuestion={`刪除任務「${t.name}」？\n已記錄的單位會保留在歷史裡。`}
      dragging={dragging}
      handle={dragHandle({ ...sortable, onEnd: () => catalog.saveTaskOrder(categoryId) })}
      target={dropTarget({ ...sortable, onMove: (from, to, after) => catalog.moveTask(categoryId, from, to, after) })}
    />
  );
}

// A text input with an add button; cleared once the add succeeds.
function AddForm({ id, inputId, className = '', placeholder, maxLength, label, onAdd }) {
  const [name, setName] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (await onAdd(name)) setName('');
  };
  return (
    <form id={id} className={`inline-form ${className}`} onSubmit={submit}>
      <input
        id={inputId}
        className="text-input"
        type="text"
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button className="btn small" type="submit">
        {label}
      </button>
    </form>
  );
}
