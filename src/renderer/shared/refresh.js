// Reloads what other parts of the page show after a change. Stores call these after saving.
import { useCatalog } from '../features/catalog/catalogStore';
import { useDays } from '../features/days/daysStore';
import { usePlans } from '../features/plans/plansStore';
import { useRewards } from '../features/rewards/rewardsStore';

// A recorded, added or removed unit changes the day records and the reward balance.
export const refreshDays = () => Promise.all([useDays.getState().refresh(), useRewards.getState().refresh()]);

// Categories and tasks appear on every tab (plans are listed under categories too), so a change to them reloads everything.
export async function refreshEverything() {
  await useCatalog.getState().refresh();
  await Promise.all([refreshDays(), usePlans.getState().refresh()]);
}
