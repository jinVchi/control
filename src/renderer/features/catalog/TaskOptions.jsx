// The tasks of one category, offered as suggestions to a task input (<input list={id}>).
import { useCatalog } from './catalogStore';

const none = [];

export function TaskOptions({ id, categoryId }) {
  const tasks = useCatalog((s) => (categoryId ? (s.tasks[categoryId] ?? none) : none));
  return (
    <datalist id={id}>
      {tasks.map((t) => (
        <option key={t.id} value={t.name} />
      ))}
    </datalist>
  );
}
