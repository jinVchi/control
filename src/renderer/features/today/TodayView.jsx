import { useCatalog } from '../catalog/catalogStore';
import { DayTotal, DayUnits } from '../days/DayDetail';
import { useDays } from '../days/daysStore';
import { usePlans } from '../plans/plansStore';
import { TimerCard } from '../timer/TimerCard';
import { useTimer } from '../timer/timerStore';
import { useFocus, useFocusPick } from './focusStore';
import { withPending } from './pendingUnits';
import { StartCard } from './StartCard';

const empty = { totalUnits: 0 };

export function TodayView() {
  const today = useDays((s) => s.today);
  const groups = usePlans((s) => s.groups);
  const categories = useCatalog((s) => s.categories);
  const timer = useTimer((s) => s.timer);
  const focus = useFocus();
  // While a unit runs, its own square is the marked one and the pick cannot change.
  const pending = {
    selectedId: (timer.running ? timer.planId : focus?.planId) ?? null,
    locked: timer.running,
    onSelect: useFocusPick.getState().pickPlan,
    onRemove: usePlans.getState().removePlannedUnit,
  };
  return (
    <div className="today-grid">
      <TimerCard focus={focus} />
      <StartCard focus={focus} />
      <div className="card wide">
        <div className="day-head">
          <h2>今天的單位</h2>
          <DayTotal id="today-total" day={today ?? empty} />
        </div>
        <div id="today-detail">{today && <DayUnits date={today.date} byCategory={withPending(today.byCategory, groups, categories)} pending={pending} />}</div>
      </div>
    </div>
  );
}
