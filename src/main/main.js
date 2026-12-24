const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { app, BrowserWindow, ipcMain } = require('electron');
const { createStore } = require('../core/store');
const { createTimer } = require('../core/timer');
const { dayKey } = require('../core/dates');
const { showCompletionPopup } = require('./notify');
const { ensureStartMenuShortcut } = require('./shortcut');
const { createTray } = require('./tray');
const { loadWindowState, trackWindowState } = require('./windowState');
const { HEADLESS } = require('./env');
const clock = require('./clock');

// FOCUS_UNIT_MINUTES lets you shorten a unit for manual testing (e.g. 0.1 = 6 seconds).
const UNIT_MINUTES = Number(process.env.FOCUS_UNIT_MINUTES) || 35;

const ICON_ICO = path.join(__dirname, '..', '..', 'assets', 'icon.ico');
const TRAY_DIR = path.join(__dirname, '..', '..', 'assets', 'tray');

let win;
let store;
let tray;
let quitting = false;
const timer = createTimer({ durationMs: UNIT_MINUTES * 60 * 1000, now: clock.now });
const today = () => dayKey(new Date(clock.now()));
let lastToday = null;

// What is being timed: the category (required) and an optional task, with names for display.
// Also used for units added by hand.
function resolveWork({ categoryId, taskName }) {
  const category = store.listCategories().find((c) => c.id === categoryId);
  if (!category) throw new Error('請先選擇一個類');
  const task = String(taskName ?? '').trim() ? store.addTask(category.id, taskName) : null;
  return { categoryId: category.id, categoryName: category.name, taskId: task?.id ?? null, taskName: task?.name ?? null, planId: null };
}

// The same for a plan (計劃) that is still to be done; finishing the unit checks it off.
function resolvePlan(planId) {
  const plan = store.getPlan(planId);
  if (!plan || plan.done) throw new Error('這個計劃已完成或已刪除');
  const task = plan.text ? store.addTask(plan.categoryId, plan.text) : null;
  return { categoryId: plan.categoryId, categoryName: plan.categoryName, taskId: task?.id ?? null, taskName: task?.name ?? null, planId };
}

const workLabel = (w) => (w.taskName ? `${w.categoryName} · ${w.taskName}` : w.categoryName);

function timerState() {
  const s = timer.state();
  if (!s.running) return { running: false, unitMinutes: UNIT_MINUTES };
  const { categoryName, taskName, planId } = s.work;
  return { running: true, paused: s.paused, label: workLabel(s.work), categoryName, taskName, planId, remainingMs: s.remainingMs, unitMinutes: UNIT_MINUTES };
}

function tick() {
  if (timer.isDue()) {
    const { work, startedAt, endedAt } = timer.finish();
    store.recordUnit({ categoryId: work.categoryId, taskId: work.taskId, planId: work.planId, startedAt, endedAt });
    win?.webContents.send('unit:completed', { label: workLabel(work) });
    showCompletionPopup(workLabel(work), UNIT_MINUTES);
  }
  // Days start at 2 AM; tell the page when one begins so "today" moves on by itself.
  const day = today();
  if (lastToday !== null && day !== lastToday) win?.webContents.send('day:changed', day);
  lastToday = day;
  const state = timerState();
  win?.webContents.send('timer:tick', state);
  tray?.update(state);
}

// Pause a counting unit, or resume a paused one. Pushes the new state out at once.
function togglePause() {
  if (timer.state().paused) timer.resume();
  else timer.pause();
  tick();
  return timerState();
}

function showWindow() {
  if (!win) createWindow();
  if (HEADLESS) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function quit() {
  quitting = true;
  app.quit();
}

function registerIpc() {
  ipcMain.handle('categories:list', () => store.listCategories());
  ipcMain.handle('categories:add', (_e, name) => store.addCategory(name));
  ipcMain.handle('categories:rename', (_e, id, name) => store.renameCategory(id, name));
  ipcMain.handle('categories:delete', (_e, id) => store.deleteCategory(id));
  ipcMain.handle('categories:reorder', (_e, ids) => store.reorderCategories(ids));
  ipcMain.handle('tasks:list', (_e, categoryId) => store.listTasks(categoryId));
  ipcMain.handle('tasks:add', (_e, categoryId, name) => store.addTask(categoryId, name));
  ipcMain.handle('tasks:rename', (_e, id, name) => store.renameTask(id, name));
  ipcMain.handle('tasks:delete', (_e, id) => store.deleteTask(id));
  ipcMain.handle('tasks:reorder', (_e, ids) => store.reorderTasks(ids));
  ipcMain.handle('timer:start', (_e, choice) => {
    if (timer.state().running) throw new Error('已有作業在計時');
    timer.start(choice.planId ? resolvePlan(choice.planId) : resolveWork(choice));
    return timerState();
  });
  ipcMain.handle('timer:cancel', () => {
    timer.cancel();
    return timerState();
  });
  ipcMain.handle('timer:toggle-pause', () => togglePause());
  ipcMain.handle('timer:state', () => timerState());
  ipcMain.handle('units:add', (_e, { date, ...choice }) => {
    const work = resolveWork(choice);
    store.addManualUnit({ date, categoryId: work.categoryId, taskId: work.taskId });
  });
  ipcMain.handle('units:remove', (_e, unit) => store.removeUnit(unit));
  ipcMain.handle('days:today', () => today());
  ipcMain.handle('days:list', () => store.listDays());
  ipcMain.handle('days:get', (_e, date) => store.getDay(date));
  ipcMain.handle('rewards:list', () => store.listRewards());
  ipcMain.handle('rewards:add', (_e, reward) => store.addReward(reward));
  ipcMain.handle('rewards:update', (_e, id, reward) => store.updateReward(id, reward));
  ipcMain.handle('rewards:delete', (_e, id) => store.deleteReward(id));
  ipcMain.handle('rewards:redeem', (_e, id) => store.redeemReward(id, new Date(clock.now())));
  ipcMain.handle('rewards:balance', () => store.getBalance());
  ipcMain.handle('redemptions:list', () => store.listRedemptions());
  ipcMain.handle('redemptions:undo', (_e, id) => store.undoRedemption(id));
  ipcMain.handle('precepts:list', () => store.listPrecepts());
  ipcMain.handle('precepts:add', (_e, text) => store.addPrecept(text));
  ipcMain.handle('precepts:update', (_e, id, text) => store.updatePrecept(id, text));
  ipcMain.handle('precepts:delete', (_e, id) => store.deletePrecept(id));
  ipcMain.handle('precepts:reorder', (_e, ids) => store.reorderPrecepts(ids));
  ipcMain.handle('plans:list', (_e, date) => store.listPlans(date ?? today()));
  ipcMain.handle('plans:add', (_e, categoryId, text) => store.addPlan(today(), categoryId, text));
  ipcMain.handle('plans:add-unit', (_e, categoryId, taskName) => store.addPlan(today(), categoryId, taskName, { taskOptional: true }));
  ipcMain.handle('plans:update', (_e, id, text) => store.updatePlan(id, text));
  ipcMain.handle('plans:done', (_e, id, done) => store.setPlanDone(id, done));
  ipcMain.handle('plans:delete', (_e, id) => store.deletePlan(id));
  ipcMain.handle('plans:reorder', (_e, ids) => store.reorderPlans(ids));
  ipcMain.handle('upcoming:list', () => store.listUpcoming());
  ipcMain.handle('upcoming:add-category', (_e, name) => store.addUpcomingCategory(name));
  ipcMain.handle('upcoming:rename-category', (_e, id, name) => store.renameUpcomingCategory(id, name));
  ipcMain.handle('upcoming:delete-category', (_e, id) => store.deleteUpcomingCategory(id));
  ipcMain.handle('upcoming:add', (_e, categoryId, text) => store.addUpcomingItem(categoryId, text));
  ipcMain.handle('upcoming:update', (_e, id, text) => store.updateUpcomingItem(id, text));
  ipcMain.handle('upcoming:done', (_e, id, done) => store.setUpcomingDone(id, done));
  ipcMain.handle('upcoming:delete', (_e, id) => store.deleteUpcomingItem(id));
  ipcMain.handle('upcoming:reorder', (_e, ids) => store.reorderUpcomingItems(ids));
}

const DEFAULT_SIZE = { width: 960, height: 680 };

function createWindow() {
  // Opens with the size, place and maximized/minimized state it was closed in (not in headless runs).
  const state = HEADLESS ? DEFAULT_SIZE : loadWindowState(DEFAULT_SIZE);
  win = new BrowserWindow({
    show: false,
    ...('x' in state && { x: state.x, y: state.y }), // left out: centred
    width: state.width,
    height: state.height,
    minWidth: 720,
    minHeight: 520,
    title: 'Control',
    icon: ICON_ICO,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      offscreen: HEADLESS, // render without a window on screen
    },
  });
  win.loadFile(path.join(__dirname, '..', '..', 'build', 'renderer', 'index.html')); // built by `npm run build` (Vite)
  if (!HEADLESS) trackWindowState(win, state); // shows it; registered before the close handler below so it saves first
  // Closing the window keeps Control running in the tray (silently) so the timer continues.
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
  });
  win.on('closed', () => {
    win = null;
  });
}

// FOCUS_DATA_DIR keeps test runs away from real data; headless runs always get a throwaway folder.
if (process.env.FOCUS_DATA_DIR) {
  app.setPath('userData', process.env.FOCUS_DATA_DIR);
} else if (HEADLESS) {
  app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'control-headless-')));
}

// Windows only shows toasts for apps with an AppUserModelID (see shortcut.js).
// Dev runs (npm start) use their own ID: dev Electron writes its own iconless
// "Electron.lnk" for its ID, which would otherwise hijack the packaged app's icon.
const APP_ID = app.isPackaged ? 'local.control' : 'local.control.dev';
app.setAppUserModelId(APP_ID);

// One instance per data folder: launching again just brings back the existing window.
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
}
app.on('second-instance', () => showWindow());

app.whenReady().then(() => {
  // Only the packaged Control.exe owns the Start Menu entry; its icon is embedded in the exe.
  if (app.isPackaged && !HEADLESS) ensureStartMenuShortcut(APP_ID, 'Control', process.execPath);
  store = createStore(path.join(app.getPath('userData'), 'focus-units.db'));
  registerIpc();
  createWindow();
  if (!HEADLESS) {
    tray = createTray({
      iconPath: ICON_ICO,
      frameDir: TRAY_DIR,
      onShow: showWindow,
      onTogglePause: togglePause,
      onCancel: () => timer.cancel(),
      onQuit: quit,
    });
  }
  tick();
  setInterval(tick, 1000);
});

// Stay alive in the tray even with no window; showWindow() recreates it.
app.on('window-all-closed', () => {});

app.on('before-quit', () => {
  quitting = true;
});

app.on('will-quit', () => {
  tray?.destroy();
  store?.close();
});
