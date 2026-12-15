// The 計劃 page: sub-tabs 近日 and 今日, each a CategorizedList. Only the open one is drawn; 近日 opens first.
//   近日: things coming up, under categories of its own; it stays until the user changes it.
//   今日: today's plans under the 類 units are counted under; a new list each day, and a
//         checked-off plan counts as a unit.
import { useEffect, useState } from 'react';
import { useCommit } from '../../shared/useCommit';
import { useCatalog } from '../catalog/catalogStore';
import { CategorizedList } from './CategorizedList';
import { usePlans } from './plansStore';
import { useUpcoming } from './upcomingStore';

const SUBTABS = [
  ['upcoming', '近日'],
  ['today', '今日'],
];

export function PlansView() {
  const [open, setOpen] = useState('upcoming');
  return (
    <div className="plans-page">
      <nav className="subtabs" id="plans-subtabs">
        {SUBTABS.map(([key, label]) => (
          <button key={key} className={`subtab${key === open ? ' active' : ''}`} data-subtab={key} onClick={() => setOpen(key)}>
            {label}
          </button>
        ))}
      </nav>
      {open === 'today' ? <TodayPlans /> : <Upcoming />}
    </div>
  );
}

function TodayPlans() {
  const { groups, editing, pickedCategoryId } = usePlans();
  const categories = useCatalog((s) => s.categories);
  return (
    <CategorizedList
      prefix="plan"
      title="今日計劃"
      groups={groups}
      categories={categories}
      editing={editing}
      picked={pickedCategoryId}
      actions={usePlans.getState()}
      emptyText={{ view: '今天還沒有計劃，點「編輯」新增。', edit: '在上面選一個類，再輸入今天要做的事。' }}
      placeholders={{ item: '今天要做的事', category: '新類名稱，例如：日語' }}
    />
  );
}

// Outside edit mode only categories with items are shown; in edit mode every one is, so an empty
// one can still be renamed or deleted.
function Upcoming() {
  const { groups, editing, pickedCategoryId } = useUpcoming();
  const shown = editing ? groups : groups.filter((g) => g.items.length > 0);
  const categories = groups.map((g) => ({ id: g.categoryId, name: g.name }));
  return (
    <CategorizedList
      prefix="upcoming"
      title="近日安排"
      groups={shown}
      categories={categories}
      editing={editing}
      picked={pickedCategoryId}
      actions={useUpcoming.getState()}
      emptyText={{ view: '近日還沒有安排，點「編輯」新增。', edit: '在上面選一個類（或新建一個），再輸入事項。' }}
      placeholders={{ item: '近日要做的事', category: '新類名稱，例如：旅行' }}
      GroupName={UpcomingGroupName}
      bullets
    />
  );
}

// In edit mode a 近日 category's name is an input (saved when the edit is finished) with 刪除類.
function UpcomingGroupName({ group, editing }) {
  return editing ? <CategoryNameEditor group={group} /> : <h3 className="plan-group-name">{group.name}</h3>;
}

function CategoryNameEditor({ group }) {
  const [name, setName] = useState(group.name);
  useEffect(() => setName(group.name), [group.name]);
  const input = useCommit(async (value) => {
    if (!(await useUpcoming.getState().renameCategory(group.categoryId, value))) setName(group.name); // put the stored name back
  });
  return (
    <div className="plan-group-edit">
      <input ref={input} className="text-input category-rename" type="text" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="link-btn danger" data-action="delete-category" onClick={() => useUpcoming.getState().deleteCategory(group)}>
        刪除類
      </button>
    </div>
  );
}
