// A card with numbered lists, one per category; 今日 and 近日 on the 計劃 page both use it.
// An item is checked off with the box at the end of its row, which strikes it through.
// It works like 戒律: "編輯" switches the lists to inputs (saved when an edit is finished) and
// delete buttons, and an item is dragged by its ⠿ grip within its category in both modes. In edit
// mode one form at the top (so adding never needs a scroll) picks a category (or creates one with "＋ 新類…") and adds an item to it.
//
// groups:     [{ categoryId, name, items: [{ id, text, done }] }] to show
// categories: [{ id, name }] the picker offers
// actions:    the list's store: toggleEditing, pick, createCategory(name) → { id } | undefined,
//             add(categoryId, text) → bool, update(id, text) → bool, setDone, remove(item),
//             move(categoryId, fromId, toId, after), saveOrder(categoryId)
// prefix:     makes the DOM ids (`${prefix}-add-form` …) and keeps drags inside this list
// GroupName:  optional component({ group, editing }) for a category's heading
// bullets:    dots in front of the items instead of numbers
import { useEffect, useRef, useState } from 'react';
import { flash } from '../../shared/flashStore';
import { NO_TASK } from '../../shared/format';
import { dragHandle, dropTarget, useIsDragging } from '../../shared/sortable';
import { useCommit } from '../../shared/useCommit';

export function CategorizedList({ prefix, title, groups, categories, editing, picked, actions, emptyText, placeholders, GroupName = PlainName, bullets = false }) {
  const List = bullets ? 'ul' : 'ol';
  return (
    <div className="card list-card" data-list={prefix}>
      <div className="day-head">
        <h2>{title}</h2>
        <button className={`btn small${editing ? '' : ' ghost'}`} id={`${prefix}-edit-btn`} onClick={actions.toggleEditing}>
          {editing ? '完成' : '編輯'}
        </button>
      </div>
      {editing && <AddItemForm prefix={prefix} categories={categories} picked={picked} actions={actions} placeholders={placeholders} />}
      <div id={`${prefix}-groups`}>
        {groups.map((g) => (
          <section key={g.categoryId} className="plan-group" data-category={g.name}>
            <GroupName group={g} editing={editing} />
            <List className={`text-list${bullets ? ' bullets' : ''}`}>
              {g.items.map((item) => (
                <ItemRow key={item.id} prefix={prefix} item={item} categoryId={g.categoryId} editing={editing} actions={actions} />
              ))}
            </List>
          </section>
        ))}
      </div>
      <p id={`${prefix}-empty`} className="muted small" hidden={groups.length > 0}>
        {editing ? emptyText.edit : emptyText.view}
      </p>
    </div>
  );
}

function PlainName({ group }) {
  return <h3 className="plan-group-name">{group.name}</h3>;
}

function ItemRow({ prefix, item, categoryId, editing, actions }) {
  const dragging = useIsDragging(prefix, item.id);
  const sortable = { kind: prefix, group: `${prefix}-${categoryId}`, id: item.id };
  const grip = <Grip sortable={sortable} onEnd={() => actions.saveOrder(categoryId)} />;
  return (
    <li
      className={`text-row plan-row${editing ? ' editing' : ''}${item.done ? ' done' : ''}${dragging ? ' dragging' : ''}`}
      data-id={item.id}
      data-text={item.text}
      data-done={item.done ? '1' : '0'}
      {...dropTarget({ ...sortable, onMove: (from, to, after) => actions.move(categoryId, from, to, after) })}
    >
      {editing ? (
        <>
          {grip}
          <ItemEditor item={item} actions={actions} />
        </>
      ) : (
        <div className="plan-line">
          {grip}
          <label className="plan-check">
            <span className="row-text plan-text">{item.text || NO_TASK}</span>
            <input type="checkbox" className="plan-done" checked={item.done} onChange={(e) => actions.setDone(item.id, e.target.checked)} />
          </label>
        </div>
      )}
    </li>
  );
}

function Grip({ sortable, onEnd }) {
  return (
    <span className="grip" title="拖動調整順序" {...dragHandle({ ...sortable, onEnd })}>
      ⠿
    </span>
  );
}

function ItemEditor({ item, actions }) {
  const [text, setText] = useState(item.text);
  useEffect(() => setText(item.text), [item.text]);
  const input = useCommit(async (value) => {
    if (!(await actions.update(item.id, value))) setText(item.text); // put the stored text back
  });
  return (
    <>
      <input ref={input} className="text-input row-edit plan-edit" type="text" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="link-btn danger" data-action="delete" onClick={() => actions.remove(item)}>
        刪除
      </button>
    </>
  );
}

const NEW = 'new'; // the picker's "＋ 新類…" option

// Pick a category, then type the item. "＋ 新類…" shows a name field instead; the category is
// created when the item is added. The pick is kept for the next item.
function AddItemForm({ prefix, categories, picked, actions, placeholders }) {
  const [newName, setNewName] = useState('');
  const [text, setText] = useState('');
  const textInput = useRef(null);
  const nameInput = useRef(null);
  const choice = picked === NEW || categories.some((c) => c.id === picked) ? picked : '';

  const pick = (value) => {
    const next = value === NEW ? NEW : Number(value) || null;
    actions.pick(next);
    setTimeout(() => (next === NEW ? nameInput : textInput).current?.focus()); // once the field is shown
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!choice) return flash('請先選擇一個類');
    let categoryId = choice;
    if (choice === NEW) {
      const created = await actions.createCategory(newName);
      if (!created) return;
      categoryId = created.id;
      actions.pick(categoryId);
      setNewName('');
    }
    if (await actions.add(categoryId, text)) setText('');
    textInput.current?.focus();
  };

  return (
    <form id={`${prefix}-add-form`} className="inline-form list-add at-top" onSubmit={submit}>
      <select id={`${prefix}-category`} value={choice === '' ? '' : String(choice)} onChange={(e) => pick(e.target.value)}>
        <option value="">選擇類…</option>
        {categories.map((c) => (
          <option key={c.id} value={String(c.id)}>
            {c.name}
          </option>
        ))}
        <option value={NEW}>＋ 新類…</option>
      </select>
      {choice === NEW && (
        <input
          ref={nameInput}
          id={`${prefix}-category-name`}
          className="text-input plan-category-name"
          type="text"
          placeholder={placeholders.category}
          maxLength={30}
          autoComplete="off"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
      )}
      <input
        ref={textInput}
        id={`${prefix}-input`}
        className="text-input"
        type="text"
        placeholder={placeholders.item}
        maxLength={200}
        autoComplete="off"
        disabled={!choice}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button className="btn small" type="submit" disabled={!choice}>
        新增
      </button>
    </form>
  );
}
