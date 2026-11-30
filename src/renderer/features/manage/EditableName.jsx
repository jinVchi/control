// A name with 改名 / 刪除. 改名 swaps in an input (prompt() does not exist in Electron).
// `handle` makes the row the drag handle (left out while renaming so the text can be selected);
// `target` lets other items be dragged over it.
import { useRef, useState } from 'react';

export function EditableName({ name, kind, onRename, onDelete, deleteQuestion, handle, target, dragging }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const input = useRef(null);

  const edit = () => {
    setDraft(name);
    setEditing(true);
    setTimeout(() => input.current?.select()); // once the input is shown
  };
  const save = async () => {
    if (await onRename(draft)) setEditing(false);
  };
  const remove = () => {
    if (window.confirm(deleteQuestion)) onDelete();
  };

  const className = `manage-row ${kind}${dragging ? ' dragging' : ''}`;
  if (editing) {
    return (
      <div className={className} data-name={name} {...target}>
        <input
          ref={input}
          className="text-input rename-input"
          type="text"
          maxLength={60}
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
        <button className="btn small" data-action="save" onClick={save}>
          儲存
        </button>
        <button className="btn small ghost" onClick={() => setEditing(false)}>
          取消
        </button>
      </div>
    );
  }
  return (
    <div className={className} data-name={name} {...target} {...handle}>
      <span className="grip" title="拖動調整順序">
        ⠿
      </span>
      <span className="manage-name">{name}</span>
      <button className="link-btn" data-action="rename" onClick={edit}>
        改名
      </button>
      <button className="link-btn danger" data-action="delete" onClick={remove}>
        刪除
      </button>
    </div>
  );
}
