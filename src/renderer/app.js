// `api` is the global exposed by preload.js (contextBridge).
const $ = (id) => document.getElementById(id);

const state = {
  running: false,
  categories: [],
  selectedCategoryId: null,
  today: null,
  historyDay: null,
};

const pad = (n) => String(n).padStart(2, '0');
const fmtClock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'disabled' || k === 'hidden') node[k] = Boolean(v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) if (c !== null && c !== undefined) node.append(c);
  return node;
}

// Short message at the top instead of alert(), which would block.
let flashTimer;
function flash(message) {
  const box = $('flash');
  box.textContent = message;
  box.hidden = false;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (box.hidden = true), 3500);
}
const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
async function attempt(fn) {
  try {
    return await fn();
  } catch (err) {
    flash(errorText(err));
    return undefined;
  }
}

function rememberCategory(id) {
  state.selectedCategoryId = id;
  try {
    localStorage.setItem('lastCategoryId', String(id));
  } catch {}
}
function recallCategory() {
  try {
    return Number(localStorage.getItem('lastCategoryId')) || null;
  } catch {
    return null;
  }
}

async function fillTaskOptions(datalist, categoryId) {
  const tasks = categoryId ? await api.listTasks(categoryId) : [];
  datalist.replaceChildren(...tasks.map((t) => el('option', { value: t.name })));
}

// ---------- Start card ----------
function renderChips() {
  const chips = $('category-chips');
  chips.replaceChildren(
    ...state.categories.map((c) =>
      el(
        'button',
        {
          class: `chip${c.id === state.selectedCategoryId ? ' active' : ''}`,
          'data-category': c.name,
          onclick: () => selectCategory(c.id),
        },
        c.name,
      ),
    ),
    el(
      'button',
      {
        class: 'chip add',
        id: 'add-category-chip',
        onclick: () => {
          $('new-category-form').hidden = false;
          $('new-category-input').focus();
        },
      },
      '＋ 新類',
    ),
  );
  $('start-btn').disabled = state.running || !state.selectedCategoryId;
}

async function selectCategory(id) {
  if (id !== state.selectedCategoryId) $('task-input').value = '';
  rememberCategory(id);
  renderChips();
  await fillTaskOptions($('task-options'), id);
}

$('new-category-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const created = await attempt(() => api.addCategory($('new-category-input').value));
  if (!created) return;
  $('new-category-input').value = '';
  $('new-category-form').hidden = true;
  await refreshEverything(); // the manual-add pickers and the 管理 list show categories too
  await selectCategory(created.id);
});
$('new-category-cancel').addEventListener('click', () => {
  $('new-category-input').value = '';
  $('new-category-form').hidden = true;
});

$('start-btn').addEventListener('click', async () => {
  const started = await attempt(() => api.startUnit({ categoryId: state.selectedCategoryId, taskName: $('task-input').value }));
  if (!started) return;
  applyTimer(started);
  fillTaskOptions($('task-options'), state.selectedCategoryId); // a newly typed task now exists
});

// ---------- Timer ----------
function applyTimer(timer) {
  state.running = timer.running;
  $('timer-idle').hidden = timer.running;
  $('timer-running').hidden = !timer.running;
  $('idle-clock').textContent = fmtClock(timer.unitMinutes * 60 * 1000);
  if (timer.running) {
    const total = timer.unitMinutes * 60 * 1000;
    $('running-task').textContent = timer.label;
    $('clock').textContent = fmtClock(timer.remainingMs);
    $('bar-fill').style.width = `${((total - timer.remainingMs) / total) * 100}%`;
    $('timer-running').classList.toggle('paused', timer.paused);
    $('pause-btn').textContent = timer.paused ? '繼續' : '暫停';
    document.title = `${timer.paused ? '已暫停 ' : ''}${fmtClock(timer.remainingMs)} · ${timer.label}`;
  } else {
    document.title = 'Control';
  }
  $('start-btn').disabled = state.running || !state.selectedCategoryId;
}

$('pause-btn').addEventListener('click', async () => applyTimer(await api.togglePause()));

$('cancel-btn').addEventListener('click', async () => {
  if (confirm('停止後這個單位不會被記錄，確定嗎？')) applyTimer(await api.cancelUnit());
});

// ---------- Day view (today and history share it) ----------
// Shows how many units each category got; inside, what was done, each with −/+ to fix the record.
function renderDay(container, totalEl, day) {
  totalEl.textContent = `${day.totalUnits} 個單位`;
  const rows = day.byCategory.map((cat) =>
    el(
      'div',
      { class: 'cat-block', 'data-category': cat.name },
      el(
        'div',
        { class: 'cat-row' },
        el('span', { class: 'cat-name' }, cat.name),
        el('span', { class: 'dots' }, ...Array.from({ length: cat.units }, () => el('span', { class: 'dot' }))),
        el('span', { class: 'cat-count' }, `${cat.units}`),
      ),
      ...cat.tasks.map((t) =>
        el(
          'div',
          { class: 'task-row', 'data-task': t.name ?? '' },
          el('span', { class: t.name ? 'task-name' : 'task-name muted' }, t.name ?? '（未指定任務）'),
          el('span', { class: 'count' }, `×${t.units}`),
          el('button', {
            class: 'icon-btn',
            title: '刪除一個單位',
            'data-action': 'remove',
            onclick: () => changeUnits(() => api.removeUnit({ date: day.date, categoryId: cat.categoryId, taskId: t.taskId })),
          }, '−'),
          el('button', {
            class: 'icon-btn',
            title: '添加一個單位',
            'data-action': 'add',
            onclick: () => changeUnits(() => api.addUnit({ date: day.date, categoryId: cat.categoryId, taskName: t.name ?? '' })),
          }, '＋'),
        ),
      ),
    ),
  );
  container.replaceChildren(
    ...(rows.length ? rows : [el('p', { class: 'muted small' }, '這天還沒有單位。')]),
    renderAddForm(day.date),
  );
}

function renderAddForm(date) {
  const listId = `add-tasks-${date}`;
  const datalist = el('datalist', { id: listId });
  const select = el(
    'select',
    { class: 'add-category', onchange: () => fillTaskOptions(datalist, Number(select.value)) },
    el('option', { value: '' }, '選擇類…'),
    ...state.categories.map((c) => el('option', { value: String(c.id) }, c.name)),
  );
  const task = el('input', { class: 'text-input add-task', type: 'text', list: listId, placeholder: '任務（可選）', maxlength: '60', autocomplete: 'off' });
  return el(
    'form',
    {
      class: 'add-unit-form',
      onsubmit: async (e) => {
        e.preventDefault();
        if (!select.value) return flash('請先選擇一個類');
        await changeUnits(() => api.addUnit({ date, categoryId: Number(select.value), taskName: task.value }));
      },
    },
    el('span', { class: 'muted small' }, '手動添加一個單位：'),
    select,
    task,
    datalist,
    el('button', { class: 'btn small', type: 'submit' }, '添加'),
  );
}

async function changeUnits(action) {
  await attempt(action);
  await refreshDays();
}

async function refreshToday() {
  state.today = await api.today();
  renderDay($('today-detail'), $('today-total'), await api.getDay(state.today));
}

async function refreshHistory() {
  const days = await api.listDays();
  $('days-empty').hidden = days.length > 0;
  if (!state.historyDay && days.length) state.historyDay = days[0].date;
  $('day-list').replaceChildren(
    ...days.map((d) =>
      el(
        'li',
        {
          class: d.date === state.historyDay ? 'active' : '',
          onclick: () => {
            state.historyDay = d.date;
            refreshHistory();
          },
        },
        el('span', {}, d.date),
        el('span', { class: 'count' }, `${d.units}`),
      ),
    ),
  );
  if (state.historyDay) {
    $('history-title').textContent = state.historyDay;
    renderDay($('history-detail'), $('history-total'), await api.getDay(state.historyDay));
  }
}

async function refreshDays() {
  await refreshToday();
  if (!$('view-history').hidden) await refreshHistory();
  if (!$('view-rewards').hidden) await refreshRewards(); // a finished or hand-added unit changes the balance
}

// ---------- Manage ----------
// Drag to reorder: the dragged item moves live among its siblings; on release the new order is saved.
let dragging = null; // { kind: 'category' | 'task' | 'precept', node, save }
function sortable(node, { handle = node, kind, save }) {
  handle.addEventListener('dragstart', (e) => {
    if (!handle.draggable) return;
    e.stopPropagation(); // a task row sits inside a category block
    dragging = { kind, node, save };
    e.dataTransfer.effectAllowed = 'move';
    node.classList.add('dragging');
  });
  handle.addEventListener('dragend', async (e) => {
    e.stopPropagation();
    node.classList.remove('dragging');
    const done = dragging;
    dragging = null;
    if (done) {
      await attempt(done.save);
      await refreshEverything();
    }
  });
  node.addEventListener('dragover', (e) => {
    if (dragging?.kind !== kind || dragging.node.parentNode !== node.parentNode) return;
    e.preventDefault();
    e.stopPropagation();
    if (dragging.node === node) return;
    const box = node.getBoundingClientRect();
    const after = e.clientY > box.top + box.height / 2;
    node.parentNode.insertBefore(dragging.node, after ? node.nextSibling : node);
  });
  node.addEventListener('drop', (e) => {
    if (dragging?.kind === kind) e.preventDefault();
  });
}

const idsIn = (parent, selector) => [...parent.querySelectorAll(selector)].map((n) => Number(n.dataset.id));

// A name with 改名 / 刪除; 改名 swaps in an input (prompt() does not exist in Electron).
function editableName(name, { onRename, onDelete, deleteQuestion, cls }) {
  const row = el('div', { class: `manage-row ${cls}`, 'data-name': name });
  const view = () => {
    row.draggable = true;
    row.replaceChildren(
      el('span', { class: 'grip', title: '拖動調整順序' }, '⠿'),
      el('span', { class: 'manage-name' }, name),
      el('button', { class: 'link-btn', 'data-action': 'rename', onclick: edit }, '改名'),
      el('button', {
        class: 'link-btn danger',
        'data-action': 'delete',
        onclick: async () => {
          if (confirm(deleteQuestion)) {
            await attempt(onDelete);
            await refreshEverything();
          }
        },
      }, '刪除'),
    );
  };
  const edit = () => {
    row.draggable = false; // so the text in the input can be selected with the mouse
    const input = el('input', { class: 'text-input rename-input', type: 'text', value: name, maxlength: '60' });
    const save = async () => {
      const ok = await attempt(async () => {
        await onRename(input.value);
        return true;
      });
      if (ok) await refreshEverything();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save();
      if (e.key === 'Escape') view();
    });
    row.replaceChildren(
      input,
      el('button', { class: 'btn small', 'data-action': 'save', onclick: save }, '儲存'),
      el('button', { class: 'btn small ghost', onclick: view }, '取消'),
    );
    input.focus();
    input.select();
  };
  view();
  return row;
}

async function refreshManage() {
  const blocks = [];
  for (const c of state.categories) {
    const tasks = await api.listTasks(c.id);
    const taskInput = el('input', { class: 'text-input', type: 'text', placeholder: `在「${c.name}」下新增任務`, maxlength: '60', autocomplete: 'off' });
    const header = editableName(c.name, {
      cls: 'category',
      onRename: (name) => api.renameCategory(c.id, name),
      onDelete: () => api.deleteCategory(c.id),
      deleteQuestion: `刪除類「${c.name}」？\n它會從選單中消失，但已記錄的單位會保留在歷史裡。`,
    });
    const taskRows = tasks.map((t) => {
      const row = editableName(t.name, {
        cls: 'task',
        onRename: (name) => api.renameTask(t.id, name),
        onDelete: () => api.deleteTask(t.id),
        deleteQuestion: `刪除任務「${t.name}」？\n已記錄的單位會保留在歷史裡。`,
      });
      row.dataset.id = t.id;
      return row;
    });
    const block = el(
      'div',
      { class: 'manage-block', 'data-category': c.name, 'data-id': c.id },
      header,
      ...taskRows,
      el(
          'form',
          {
            class: 'inline-form task-add',
            onsubmit: async (e) => {
              e.preventDefault();
              if (await attempt(() => api.addTask(c.id, taskInput.value))) await refreshEverything();
            },
          },
          taskInput,
          el('button', { class: 'btn small', type: 'submit' }, '新增任務'),
        ),
    );
    // The category's header row is the handle; the whole block (with its tasks) moves.
    sortable(block, { handle: header, kind: 'category', save: () => api.reorderCategories(idsIn($('manage-list'), '.manage-block')) });
    for (const row of taskRows) sortable(row, { kind: 'task', save: () => api.reorderTasks(idsIn(block, '.manage-row.task')) });
    blocks.push(block);
  }
  $('manage-list').replaceChildren(...(blocks.length ? blocks : [el('p', { class: 'muted small' }, '還沒有類。')]));
}

$('manage-category-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (await attempt(() => api.addCategory($('manage-category-input').value))) {
    $('manage-category-input').value = '';
    await refreshEverything();
  }
});

// ---------- Refresh ----------
async function refreshCategories() {
  state.categories = await api.listCategories();
  if (!state.categories.some((c) => c.id === state.selectedCategoryId)) {
    const remembered = recallCategory();
    state.selectedCategoryId = state.categories.some((c) => c.id === remembered) ? remembered : null;
  }
  renderChips();
  await fillTaskOptions($('task-options'), state.selectedCategoryId);
}

async function refreshEverything() {
  await refreshCategories();
  await refreshToday();
  if (!$('view-history').hidden) await refreshHistory();
  if (!$('view-rewards').hidden) await refreshRewards();
  if (!$('view-manage').hidden) await refreshManage();
}

// ---------- Tabs ----------
for (const tab of document.querySelectorAll('.tab')) {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    for (const view of ['today', 'history', 'precepts', 'rewards', 'manage']) $(`view-${view}`).hidden = tab.dataset.view !== view;
    if (tab.dataset.view === 'precepts') refreshPrecepts(); // in precepts.js
    if (tab.dataset.view === 'history') refreshHistory();
    if (tab.dataset.view === 'rewards') refreshRewards(); // in rewards.js
    if (tab.dataset.view === 'manage') refreshManage();
  });
}

// ---------- Wiring ----------
api.onTick(applyTimer);
api.onUnitCompleted(() => refreshDays());
api.onDayChanged(() => refreshDays());

(async () => {
  applyTimer(await api.timerState());
  await refreshEverything();
})();
