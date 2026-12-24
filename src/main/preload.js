const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('api', {
  listCategories: call('categories:list'),
  addCategory: call('categories:add'),
  renameCategory: call('categories:rename'),
  deleteCategory: call('categories:delete'),
  reorderCategories: call('categories:reorder'), // [id, ...] in the wanted order
  listTasks: call('tasks:list'),
  addTask: call('tasks:add'),
  renameTask: call('tasks:rename'),
  deleteTask: call('tasks:delete'),
  reorderTasks: call('tasks:reorder'), // [id, ...] of one category, in the wanted order
  // choice = { categoryId, taskName? }  (taskName may be new; it is created on the fly)
  //       or { planId }  (a plan still to be done; finishing the unit checks it off)
  startUnit: call('timer:start'),
  cancelUnit: call('timer:cancel'),
  togglePause: call('timer:toggle-pause'), // pause a counting unit or resume a paused one
  timerState: call('timer:state'),
  addUnit: call('units:add'), // { date, categoryId, taskName? }
  deleteUnit: call('units:delete'), // (id); a done plan goes with its unit
  today: call('days:today'),
  listDays: call('days:list'),
  getDay: call('days:get'),
  listRewards: call('rewards:list'),
  addReward: call('rewards:add'), // { name, price }  price = units
  updateReward: call('rewards:update'), // (id, { name, price })
  deleteReward: call('rewards:delete'),
  redeemReward: call('rewards:redeem'), // spends balance; completed units stay in the history
  getBalance: call('rewards:balance'), // { earned, spent, balance }
  listRedemptions: call('redemptions:list'), // newest first
  undoRedemption: call('redemptions:undo'), // gives the units back
  listPrecepts: call('precepts:list'), // [{ id, text }] in the order added
  addPrecept: call('precepts:add'), // (text)
  updatePrecept: call('precepts:update'), // (id, text)
  deletePrecept: call('precepts:delete'),
  reorderPrecepts: call('precepts:reorder'), // [id, ...] in the wanted order
  listPlans: call('plans:list'), // (date?) that day's (default today) [{ categoryId, name, plans: [{ id, text, done }] }]
  addPlan: call('plans:add'), // (categoryId, text) added to today's list of that category
  addPlannedUnit: call('plans:add-unit'), // (categoryId, taskName?) like addPlan, but the task may be left empty
  updatePlan: call('plans:update'), // (id, text)
  setPlanDone: call('plans:done'), // (id, done) checked off or not
  deletePlan: call('plans:delete'),
  reorderPlans: call('plans:reorder'), // [id, ...] of one category's plans today, in the wanted order
  // 近日: its own categories, not tied to a day; checking an item off counts no unit
  listUpcoming: call('upcoming:list'), // [{ categoryId, name, items: [{ id, text, done }] }], every category
  addUpcomingCategory: call('upcoming:add-category'), // (name) → { id, name }; an existing name gives that one
  renameUpcomingCategory: call('upcoming:rename-category'), // (id, name)
  deleteUpcomingCategory: call('upcoming:delete-category'), // its items go with it
  addUpcomingItem: call('upcoming:add'), // (categoryId, text)
  updateUpcomingItem: call('upcoming:update'), // (id, text)
  setUpcomingDone: call('upcoming:done'), // (id, done)
  deleteUpcomingItem: call('upcoming:delete'),
  reorderUpcomingItems: call('upcoming:reorder'), // [id, ...] of one category, in the wanted order
  onTick: (cb) => ipcRenderer.on('timer:tick', (_e, state) => cb(state)),
  onUnitCompleted: (cb) => ipcRenderer.on('unit:completed', (_e, info) => cb(info)),
  onDayChanged: (cb) => ipcRenderer.on('day:changed', (_e, day) => cb(day)),
});
