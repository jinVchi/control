import { DayDetail, DayTotal } from '../days/DayDetail';
import { useDays } from '../days/daysStore';
import { TimerCard } from '../timer/TimerCard';
import { StartCard } from './StartCard';

const empty = { totalUnits: 0 };

export function TodayView() {
  const today = useDays((s) => s.today);
  return (
    <div className="today-grid">
      <TimerCard />
      <StartCard />
      <div className="card wide">
        <div className="day-head">
          <h2>今天的單位</h2>
          <DayTotal id="today-total" day={today ?? empty} />
        </div>
        <DayDetail id="today-detail" day={today} />
      </div>
    </div>
  );
}
