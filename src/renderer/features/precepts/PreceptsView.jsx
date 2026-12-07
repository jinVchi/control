// "編輯" switches the list to inputs (saved when an edit is finished), delete buttons and an
// add form. A precept is dragged by its ⠿ grip in both modes, so the inputs' text stays selectable.
import { useEffect, useRef, useState } from 'react';
import { dragHandle, dropTarget, useIsDragging } from '../../shared/sortable';
import { useCommit } from '../../shared/useCommit';
import { usePrecepts } from './preceptsStore';

export function PreceptsView() {
  const { precepts, editing } = usePrecepts();
  const addInput = useRef(null);

  useEffect(() => {
    if (editing) addInput.current?.focus();
  }, [editing]);

  return (
    <div className="card list-card">
      <div className="day-head">
        <h2>戒律</h2>
        <button className={`btn small${editing ? '' : ' ghost'}`} id="precepts-edit-btn" onClick={usePrecepts.getState().toggleEditing}>
          {editing ? '完成' : '編輯'}
        </button>
      </div>
      <ol id="precept-list" className="text-list">
        {precepts.map((p) => (
          <PreceptRow key={p.id} precept={p} editing={editing} />
        ))}
      </ol>
      <p id="precepts-empty" className="muted small" hidden={precepts.length > 0}>
        {editing ? '在下面新增第一條戒律。' : '還沒有戒律，點「編輯」新增。'}
      </p>
      <AddPreceptForm inputRef={addInput} hidden={!editing} />
    </div>
  );
}

function PreceptRow({ precept, editing }) {
  const store = usePrecepts.getState();
  const dragging = useIsDragging('precept', precept.id);
  const sortable = { kind: 'precept', group: 'precepts', id: precept.id };
  return (
    <li
      className={`text-row precept-row${editing ? ' editing' : ''}${dragging ? ' dragging' : ''}`}
      data-id={precept.id}
      data-text={precept.text}
      {...dropTarget({ ...sortable, onMove: store.move })}
    >
      <span className="grip" title="拖動調整順序" {...dragHandle({ ...sortable, onEnd: store.saveOrder })}>
        ⠿
      </span>
      {editing ? <PreceptEditor precept={precept} /> : <span className="row-text precept-text">{precept.text}</span>}
    </li>
  );
}

function PreceptEditor({ precept }) {
  const [text, setText] = useState(precept.text);
  useEffect(() => setText(precept.text), [precept.text]);
  const input = useCommit(async (value) => {
    if (!(await usePrecepts.getState().update(precept.id, value))) setText(precept.text); // put the stored text back
  });
  return (
    <>
      <input ref={input} className="text-input row-edit precept-edit" type="text" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="link-btn danger" data-action="delete" onClick={() => usePrecepts.getState().remove(precept)}>
        刪除
      </button>
    </>
  );
}

function AddPreceptForm({ inputRef, hidden }) {
  const [text, setText] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!(await usePrecepts.getState().add(text))) return;
    setText('');
    inputRef.current?.focus();
  };
  return (
    <form id="precept-add-form" className="inline-form list-add" hidden={hidden} onSubmit={submit}>
      <input
        ref={inputRef}
        id="precept-input"
        className="text-input"
        type="text"
        placeholder="新戒律，例如：十二點前睡覺"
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
