import { NO_TASK } from '../../shared/format';

// A past day's plans on the history tab, read-only: per category, done ones checked and struck through.
export function DayPlans({ groups, id }) {
  return (
    <div id={id} className="day-plans">
      <h3>計劃</h3>
      {groups.length ? (
        groups.map((g) => (
          <section key={g.categoryId} className="plan-group" data-category={g.name}>
            <h4 className="plan-group-name">{g.name}</h4>
            <ol className="text-list">
              {g.plans.map((p) => (
                <li key={p.id} className={`text-row plan-row${p.done ? ' done' : ''}`} data-text={p.text} data-done={p.done ? '1' : '0'}>
                  <div className="plan-line">
                    <span className="plan-check">
                      <span className="row-text plan-text">{p.text || NO_TASK}</span>
                      <input type="checkbox" className="plan-done" checked={p.done} disabled />
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))
      ) : (
        <p className="muted small">這天沒有計劃。</p>
      )}
    </div>
  );
}
