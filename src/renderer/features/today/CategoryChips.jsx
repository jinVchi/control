// One chip per category, then a "＋ 新類" chip that opens a form to create one (and picks it).
import { useRef, useState } from 'react';
import { useCatalog } from '../catalog/catalogStore';

export function CategoryChips({ onSelect }) {
  const { categories, selectedCategoryId } = useCatalog();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const input = useRef(null);

  const close = () => {
    setName('');
    setAdding(false);
  };
  const submit = async (e) => {
    e.preventDefault();
    const created = await useCatalog.getState().addCategory(name);
    if (!created) return;
    close();
    onSelect(created.id);
  };

  return (
    <>
      <div id="category-chips" className="chips">
        {categories.map((c) => (
          <button key={c.id} className={`chip${c.id === selectedCategoryId ? ' active' : ''}`} data-category={c.name} onClick={() => onSelect(c.id)}>
            {c.name}
          </button>
        ))}
        <button
          className="chip add"
          id="add-category-chip"
          onClick={() => {
            setAdding(true);
            setTimeout(() => input.current?.focus()); // once the form is shown
          }}
        >
          ＋ 新類
        </button>
      </div>
      <form id="new-category-form" className="inline-form" hidden={!adding} onSubmit={submit}>
        <input
          ref={input}
          id="new-category-input"
          className="text-input"
          type="text"
          placeholder="新類名稱，例如：英語"
          maxLength={30}
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn small" type="submit">
          加入
        </button>
        <button className="btn small ghost" type="button" id="new-category-cancel" onClick={close}>
          取消
        </button>
      </form>
    </>
  );
}
