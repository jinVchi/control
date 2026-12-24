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
  // The plan being timed cannot be selected; the others can, to change them or to be next.
  const timingId = timer.running ? timer.planId : null;
  const pickedId = focus?.planId ?? null;
  const planned = {
    timingId,
    selectedId: pickedId === timingId ? null : pickedId,
    select: useFocusPick.getState().pickPlan,
    complete: (id) => usePlans.getState().setDone(id, true),
    remove: usePlans.getState().removePlannedUnit,
  };
  return (
    <div className="today-grid">
      <TimerCard focus={focus} />
      <StartCard />
      <div className="card wide">
        <div className="day-head">
          <h2>今天的單位</h2>
          <DayTotal id="today-total" day={today ?? empty} />
        </div>
        <div id="today-detail">{today && <DayUnits byCategory={withPending(today.byCategory, groups, categories)} planned={planned} />}</div>
      </div>
    </div>
  );
}
