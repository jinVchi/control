import { useEffect } from 'react';
import logo from '../../assets/icon.svg';
import { Flash } from './shared/Flash';
import { useView, VIEWS } from './shared/viewStore';
import { useCatalog } from './features/catalog/catalogStore';
import { useDays } from './features/days/daysStore';
import { HistoryView } from './features/days/HistoryView';
import { ManageView } from './features/manage/ManageView';
import { usePlans } from './features/plans/plansStore';
import { PlansView } from './features/plans/PlansView';
import { useUpcoming } from './features/plans/upcomingStore';
import { usePrecepts } from './features/precepts/preceptsStore';
import { PreceptsView } from './features/precepts/PreceptsView';
import { useRewards } from './features/rewards/rewardsStore';
import { RewardsView } from './features/rewards/RewardsView';
import { TodayView } from './features/today/TodayView';

const PAGES = { today: TodayView, plans: PlansView, history: HistoryView, precepts: PreceptsView, rewards: RewardsView, manage: ManageView };

// Opening a tab reloads what it shows.
const LOADERS = {
  plans: () => Promise.all([usePlans.getState().refresh(), useUpcoming.getState().refresh()]),
  history: () => useDays.getState().refresh(),
  precepts: () => usePrecepts.getState().refresh(),
  rewards: () => useRewards.getState().refresh(),
  manage: () => useCatalog.getState().refresh(),
};

export function App() {
  const view = useView((s) => s.view);
  useEffect(() => {
    LOADERS[view]?.();
  }, [view]);

  return (
    <>
      <header className="topbar">
        <h1>
          <img className="logo" src={logo} alt="" />
          Control
        </h1>
        <nav className="tabs">
          {VIEWS.map(([key, label]) => (
            <button key={key} className={`tab${key === view ? ' active' : ''}`} data-view={key} onClick={() => useView.getState().open(key)}>
              {label}
            </button>
          ))}
        </nav>
      </header>
      <Flash />
      <main>
        {VIEWS.map(([key]) => {
          const Page = PAGES[key];
          return (
            <section key={key} id={`view-${key}`} className="view" hidden={key !== view}>
              <Page />
            </section>
          );
        })}
      </main>
    </>
  );
}
