import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { api } from './shared/api';
import { refreshDays, refreshEverything } from './shared/refresh';
import { useTimer } from './features/timer/timerStore';
import { usePrecepts } from './features/precepts/preceptsStore';
import { usePlans } from './features/plans/plansStore';

// Pushed by the main process: the timer every second, a finished unit, and a new day at 2 AM.
api.onTick((timer) => useTimer.getState().apply(timer));
const refreshToday = () => Promise.all([refreshDays(), usePlans.getState().refresh()]);
api.onUnitCompleted(refreshToday); // the plan it was timed for is now done
api.onDayChanged(refreshToday); // today's plans start empty

createRoot(document.getElementById('root')).render(<App />);

(async () => {
  useTimer.getState().apply(await api.timerState());
  await Promise.all([refreshEverything(), usePrecepts.getState().refresh()]);
  document.documentElement.dataset.ready = '1'; // tests wait for the first load
})();
