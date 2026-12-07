import { useDays } from './daysStore';
import { DayDetail, DayTotal } from './DayDetail';
import { DayPlans } from '../plans/DayPlans';

export function HistoryView() {
  const { days, historyDate, history, historyPlans } = useDays();
  return (
    <div className="history-grid">
      <div className="card">
        <h2>日期</h2>
        <ul id="day-list" className="day-list">
          {days.map((d) => (
            <li key={d.date} className={d.date === historyDate ? 'active' : ''} onClick={() => useDays.getState().showDay(d.date)}>
              <span>{d.date}</span>
              <span className="count">{d.units}</span>
            </li>
          ))}
        </ul>
        <p id="days-empty" className="muted small" hidden={days.length > 0}>
          還沒有記錄。
        </p>
      </div>
      <div className="card">
        <div className="day-head">
          <h2 id="history-title">{historyDate ?? '選一天'}</h2>
          <DayTotal id="history-total" day={history} />
        </div>
        <DayDetail id="history-detail" day={history} />
        {history && <DayPlans id="history-plans" groups={historyPlans} />}
      </div>
    </div>
  );
}
