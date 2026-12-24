// End-to-end: the real app, headless. Run with `npm run e2e`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { launchApp, sleep } = require('./harness');

const UNIT_SECONDS = 3;
const q = JSON.stringify;

// --- page helpers ---
// Types into an input (or picks a select option) like a user: React only notices a value set
// through the element's own setter followed by an `input` event; `change` marks the edit finished.
const fill = (app, selector, value) =>
  app.evaluate(`(() => {
    const i = document.querySelector(${q(selector)});
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), 'value').set.call(i, ${q(value)});
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
const submit = (app, selector) => app.evaluate(`document.querySelector(${q(selector)}).requestSubmit()`);
// The manage list is the last thing redrawn after an edit, so waiting on it means the whole page is up to date.
const manageHas = (app, name) => app.evaluate(`!!document.querySelector(${q(`.manage-block[data-category=${q(name)}]`)})`);
const chipNames = (app) => app.evaluate(`[...document.querySelectorAll('#category-chips .chip:not(.add)')].map((c) => c.textContent)`);
// Day view as plain data: [{ category, count, tasks: [{ name, count }] }]; a task's count is its filled squares.
const dayView = (app, container) =>
  app.evaluate(`[...document.querySelectorAll('${container} .cat-block')].map((b) => ({
    category: b.dataset.category,
    count: Number(b.querySelector('.cat-count').textContent),
    tasks: [...b.querySelectorAll('.task-row')].map((r) => ({ name: r.querySelector('.task-name').textContent, count: r.querySelectorAll('.dot.done').length })),
  }))`);

// Drags one element onto another with the page's own drag-and-drop events, dropping on the
// top ('before') or bottom ('after') edge of the target.
const drag = (app, fromSelector, toSelector, where = 'before') =>
  app.evaluate(`(() => {
    const from = document.querySelector(${q(fromSelector)});
    const to = document.querySelector(${q(toSelector)});
    const r = to.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, dataTransfer: new DataTransfer(), clientY: ${q(where)} === 'before' ? r.top + 1 : r.bottom - 1 };
    from.dispatchEvent(new DragEvent('dragstart', at));
    to.dispatchEvent(new DragEvent('dragover', at));
    to.dispatchEvent(new DragEvent('drop', at));
    from.dispatchEvent(new DragEvent('dragend', at));
  })()`);

async function createCategoryFromChips(app, name) {
  await app.click('#add-category-chip');
  await fill(app, '#new-category-input', name);
  await submit(app, '#new-category-form');
  await app.waitFor(async () => (await chipNames(app)).includes(name), { what: `category ${name}` });
}

async function openTab(app, view) {
  await app.click(`[data-view=${view}]`);
  await app.waitFor(() => app.evaluate(`!document.getElementById('view-${view}').hidden`), { what: `${view} tab` });
}

async function addCategoryInManage(app, name) {
  await openTab(app, 'manage');
  await fill(app, '#manage-category-input', name);
  await submit(app, '#manage-category-form');
  await app.waitFor(() => app.evaluate(`!!document.querySelector('.manage-block[data-category=${q(name)}]')`), { what: `manage ${name}` });
}

test('pick a category, type a new task, run a unit: it is counted under the category and announced', async (t) => {
  const app = await launchApp({ unitMinutes: UNIT_SECONDS / 60 });
  t.after(() => app.close());

  assert.equal(await app.evaluate(`document.getElementById('start-btn').disabled`), true, 'cannot start without a category');

  await createCategoryFromChips(app, '技術');
  assert.equal(await app.evaluate(`document.querySelector('.chip.active')?.textContent`), '技術', 'new category is selected');
  await fill(app, '#task-input', 'AWS學習');
  await app.click('#start-btn');

  await app.waitFor(async () => (await app.text('#running-task')) === '當前選定任務：技術-AWS學習', { what: 'timer running' });
  assert.equal(await app.evaluate(`document.getElementById('start-btn').offsetParent`), null, 'cannot start a second unit');
  t.diagnostic(`screenshot: ${await app.screenshot('running')}`);

  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', {
    timeout: (UNIT_SECONDS + 5) * 1000,
    what: 'unit recorded',
  });
  assert.deepEqual(await dayView(app, '#today-detail'), [{ category: '技術', count: 1, tasks: [{ name: 'AWS學習', count: 1 }] }]);
  assert.equal(app.notifications.length, 1);
  assert.match(app.notifications[0].body, /技術 · AWS學習/);
  assert.deepEqual(
    await app.evaluate(`[...document.querySelectorAll('#task-options option')].map((o) => o.value)`),
    ['AWS學習'],
    'the typed task is now offered for this category',
  );
  t.diagnostic(`screenshot: ${await app.screenshot('today')}`);

  await openTab(app, 'history');
  await app.waitFor(async () => (await app.text('#history-total')) === '1 個單位', { what: 'history detail' });
});

test('a unit lasts 35 minutes', async (t) => {
  const app = await launchApp({ unitMinutes: '' }); // no override
  t.after(() => app.close());
  assert.equal(await app.text('#idle-clock'), '35:00');
});

test('開始計時 is level with the start card\'s buttons, as tall as they are and as wide as the clock', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  const row = (id) => app.evaluate(`(() => { const r = document.getElementById('${id}').getBoundingClientRect(); return [r.top, r.height].map(Math.round); })()`);
  // the left and right edges of an element's text (the clock's own box is wider than its digits)
  const edges = (id, what) => app.evaluate(`(() => {
    const el = document.getElementById('${id}');
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = (${q(what)} === 'text' ? range : el).getBoundingClientRect();
    return [r.left, r.right];
  })()`);
  for (const names of [[], ['日語', '技術', 'Code', '英語', '讀書', '衛生', '辦事', '內省', '運動']]) { // one row of chips, then more
    for (const name of names) await createCategoryFromChips(app, name);
    assert.deepEqual(await row('start-btn'), await row('add-plan-btn'));
    assert.deepEqual(await row('start-btn'), await row('add-done-btn'));
    const [button, clock] = [await edges('start-btn', 'box'), await edges('idle-clock', 'text')];
    assert.ok(button.every((x, i) => Math.abs(x - clock[i]) <= 2), `button ${button} spans the clock ${clock}`);
  }
  t.diagnostic(`screenshot: ${await app.screenshot('start-buttons')}`);
});

test('a unit stopped early is not recorded or announced', async (t) => {
  const app = await launchApp({ unitMinutes: UNIT_SECONDS / 60 });
  t.after(() => app.close());

  await createCategoryFromChips(app, '英語');
  await app.click('#start-btn');
  await app.waitFor(async () => (await app.text('#running-task')) === '當前選定任務：英語', { what: 'timer running (no task)' });

  await app.evaluate(`window.confirm = () => true`);
  await app.click('#cancel-btn');
  await app.waitFor(() => app.evaluate(`document.getElementById('timer-running').hidden`), { what: 'timer stopped' });

  await sleep((UNIT_SECONDS + 1.5) * 1000);
  assert.equal(await app.text('#today-total'), '0 個單位');
  assert.deepEqual(app.notifications, []);
});

// Selects a square and presses one of the actions its row then offers (complete or delete).
const squareIn = (container, task, kind) => `${container} .task-row[data-task=${q(task)}] .dot.${kind}`;
const action = (container, name) => `${container} .square-actions [data-action=${name}]`;
async function selectSquare(app, container, task, kind) {
  await app.click(squareIn(container, task, kind));
  await app.waitFor(() => app.evaluate(`!!document.querySelector(${q(`${container} .square-actions`)})`), { what: 'actions of the selected square' });
}

test('units can be added and removed by hand to fix the day', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await createCategoryFromChips(app, '英語');
  await app.click('#add-done-btn');
  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', { what: '添加完成 records a unit' });
  assert.deepEqual(await dayView(app, '#today-detail'), [{ category: '英語', count: 1, tasks: [{ name: '（未指定任務）', count: 1 }] }]);
  assert.equal(await app.evaluate(`!!document.querySelector('#today-detail .add-unit-form')`), false, 'no separate form on the 今天 page');

  // a day in the history keeps its own form, above the units
  await openTab(app, 'history');
  await app.waitFor(() => app.evaluate(`!!document.querySelector('#history-detail .cat-block')`), { what: 'history day' });
  const englishId = await app.evaluate(`[...document.querySelectorAll('#history-detail .add-category option')].find((o) => o.textContent === '英語').value`);
  await fill(app, '#history-detail .add-category', englishId);
  await submit(app, '#history-detail .add-unit-form');
  await app.waitFor(async () => (await app.text('#history-total')) === '2 個單位', { what: 'unit added in the history' });
  await selectSquare(app, '#history-detail', '', 'done');
  await app.click(action('#history-detail', 'delete'));
  await app.waitFor(async () => (await app.text('#history-total')) === '1 個單位', { what: 'unit deleted in the history' });

  await openTab(app, 'today');
  assert.equal(await app.evaluate(`!!document.querySelector('#today-detail .square-actions')`), false, 'nothing to press until a square is selected');
  await selectSquare(app, '#today-detail', '', 'done');
  assert.equal(await disabled(app, action('#today-detail', 'complete')), true, 'it is done already');
  t.diagnostic(`screenshot: ${await app.screenshot('manual')}`);
  await app.click(action('#today-detail', 'delete'));
  await app.waitFor(async () => (await app.text('#today-total')) === '0 個單位', { what: 'back to zero' });
  assert.deepEqual(await dayView(app, '#today-detail'), []);
});

// The hollow squares (planned units) as [category, task, selected?].
const hollow = (app) =>
  app.evaluate(`[...document.querySelectorAll('#today-detail .dot.hollow')].map((d) => [
    d.closest('.cat-block').dataset.category, d.closest('.task-row').dataset.task, d.classList.contains('selected'),
  ])`);
const hollowSquare = (task) => `#today-detail .task-row[data-task=${q(task)}] .dot.hollow`;
const disabled = (app, selector) => app.evaluate(`document.querySelector(${q(selector)}).disabled`);
const activeChip = (app) => app.evaluate(`document.querySelector('.chip.active')?.textContent ?? null`);

test('planned units are hollow squares; picking one and picking on the start card exclude each other', async (t) => {
  const app = await launchApp({ unitMinutes: UNIT_SECONDS / 60 });
  t.after(() => app.close());

  assert.equal(await disabled(app, '#add-plan-btn'), true, 'nothing to plan without a category');
  await createCategoryFromChips(app, '讀書');
  assert.equal(await app.text('#focus-task'), '當前選定任務：讀書');
  await app.click('#add-plan-btn'); // the task is optional
  await app.waitFor(async () => (await hollow(app)).length === 1, { what: 'planned unit without a task' });
  await fill(app, '#task-input', '三體');
  assert.equal(await app.text('#focus-task'), '當前選定任務：讀書-三體');
  await app.click('#add-plan-btn');
  await app.waitFor(async () => (await hollow(app)).length === 2, { what: 'planned unit with a task' });
  assert.deepEqual(await hollow(app), [['讀書', '三體', false], ['讀書', '', false]]);
  assert.equal(await app.text('#today-total'), '0 個單位', 'planned units do not count yet');

  // a hollow square takes over from the start card
  await app.click(hollowSquare('三體'));
  await app.waitFor(async () => (await hollow(app))[0][2], { what: 'square picked' });
  assert.equal(await activeChip(app), null);
  assert.equal(await app.evaluate(`document.getElementById('task-input').value`), '');
  assert.equal(await app.text('#focus-task'), '當前選定任務：讀書-三體');
  t.diagnostic(`screenshot: ${await app.screenshot('planned-picked')}`);

  // it stays picked through a reload of the page's data
  await addCategoryInManage(app, '運動');
  await openTab(app, 'today');
  assert.equal(await activeChip(app), null);
  assert.deepEqual((await hollow(app))[0], ['讀書', '三體', true]);

  // and a chip takes over from the square
  await app.click('#category-chips .chip[data-category="運動"]');
  await app.waitFor(async () => (await activeChip(app)) === '運動', { what: 'chip picked' });
  assert.deepEqual((await hollow(app)).map((h) => h[2]), [false, false]);
  assert.equal(await app.text('#focus-task'), '當前選定任務：運動');

  // selecting a filled square lets go of the hollow one, and the other way round
  await app.click('#add-done-btn');
  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', { what: '運動 done' });
  await selectSquare(app, '#today-detail', '三體', 'hollow');
  await app.click(squareIn('#today-detail', '', 'done'));
  await app.waitFor(() => app.evaluate(`document.querySelector('#today-detail .dot.done').classList.contains('selected')`), { what: 'filled square selected' });
  assert.deepEqual((await hollow(app)).map((h) => h[2]), [false, false]);
  await app.click(hollowSquare('三體'));
  await app.waitFor(async () => (await hollow(app))[0][2], { what: 'hollow square selected' });
  assert.equal(await app.evaluate(`document.querySelectorAll('#today-detail .dot.selected').length`), 1);
  await app.click(squareIn('#today-detail', '', 'done'));
  await app.waitFor(async () => !(await hollow(app))[0][2], { what: 'filled square selected again' });
  await app.click(action('#today-detail', 'delete'));
  await app.waitFor(async () => (await app.text('#today-total')) === '0 個單位', { what: '運動 deleted' });

  // timing the planned unit fills it in
  await app.click(hollowSquare('三體'));
  await app.waitFor(async () => (await hollow(app))[0][2], { what: 'square picked again' });
  await app.click('#start-btn');
  await app.waitFor(async () => (await app.text('#running-task')) === '當前選定任務：讀書-三體', { what: 'timer running' });
  assert.equal(await disabled(app, `${hollowSquare('三體')}.timing`), true, 'the unit being timed cannot be selected');
  t.diagnostic(`screenshot: ${await app.screenshot('planned-running')}`);
  await app.waitFor(async () => (await hollow(app)).length === 1, { timeout: (UNIT_SECONDS + 5) * 1000, what: 'planned unit done' });
  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', { what: 'unit counted' });
  assert.deepEqual(await dayView(app, '#today-detail'), [
    { category: '讀書', count: 1, tasks: [{ name: '三體', count: 1 }, { name: '（未指定任務）', count: 0 }] },
  ]);
  assert.equal(await app.evaluate(`document.getElementById('focus-task')`), null, 'nothing is picked afterwards');

  await selectSquare(app, '#today-detail', '', 'hollow');
  await app.click(action('#today-detail', 'delete'));
  await app.waitFor(async () => (await hollow(app)).length === 0, { what: 'planned unit removed' });
  assert.equal(await app.text('#today-total'), '1 個單位');
});

test('已完成 on a selected hollow square completes it without timing, also while another unit runs', async (t) => {
  const app = await launchApp({ unitMinutes: 5 });
  t.after(() => app.close());

  await createCategoryFromChips(app, '讀書');
  await fill(app, '#task-input', '三體');
  await app.click('#add-plan-btn');
  await app.waitFor(async () => (await hollow(app)).length === 1, { what: 'planned unit' });
  await app.evaluate(`api.listCategories().then(([c]) => api.startUnit({ categoryId: c.id, taskName: '三體' }))`);
  await app.waitFor(async () => (await app.text('#running-task')) === '當前選定任務：讀書-三體', { what: 'timer running' });
  await selectSquare(app, '#today-detail', '三體', 'hollow');
  assert.equal(await disabled(app, '#add-plan-btn'), true, 'nothing is picked on the start card');
  assert.equal(await disabled(app, '#add-done-btn'), true, 'nothing is picked on the start card');
  await app.click(action('#today-detail', 'complete'));
  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', { what: 'unit counted' });
  assert.deepEqual(await hollow(app), []);
  assert.deepEqual(await dayView(app, '#today-detail'), [{ category: '讀書', count: 1, tasks: [{ name: '三體', count: 1 }] }]);
});

test('renaming and deleting a category updates the pickers but keeps the day record', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await createCategoryFromChips(app, '技術');
  await app.evaluate(`(async () => {
    const [c] = await api.listCategories();
    await api.addUnit({ date: await api.today(), categoryId: c.id, taskName: 'React學習' });
  })()`);
  await addCategoryInManage(app, '日語'); // refreshes everything, including today's units

  // rename 技術 → 編程
  await app.click('.manage-block[data-category="技術"] .manage-row.category [data-action=rename]');
  await fill(app, '.manage-block[data-category="技術"] .rename-input', '編程');
  await app.click('.manage-block[data-category="技術"] [data-action=save]');
  await app.waitFor(() => manageHas(app, '編程'), { what: 'rename redrawn' });
  assert.deepEqual(await chipNames(app), ['編程', '日語']);

  // renaming onto an existing name is refused with a message
  await app.click('.manage-block[data-category="日語"] .manage-row.category [data-action=rename]');
  await fill(app, '.manage-block[data-category="日語"] .rename-input', '編程');
  await app.click('.manage-block[data-category="日語"] [data-action=save]');
  await app.waitFor(async () => /已存在/.test((await app.text('#flash')) ?? ''), { what: 'duplicate-name message' });

  // delete 編程: gone from the chips, still in today's record
  await app.evaluate(`window.confirm = () => true`);
  await app.click('.manage-block[data-category="編程"] .manage-row.category [data-action=delete]');
  await app.waitFor(async () => !(await manageHas(app, '編程')), { what: 'delete redrawn' });
  assert.deepEqual(await chipNames(app), ['日語']);
  assert.deepEqual(await dayView(app, '#today-detail'), [{ category: '編程', count: 1, tasks: [{ name: 'React學習', count: 1 }] }]);
  t.diagnostic(`screenshot: ${await app.screenshot('manage')}`);
});

test('the Today view moves to the new day at 3 AM by itself', async (t) => {
  // App clock starts 3 seconds before 3 AM; the unit added now belongs to the day before.
  const app = await launchApp({ env: { FOCUS_FAKE_NOW: '2026-11-21T02:59:57' } });
  t.after(() => app.close());

  await app.evaluate(`(async () => {
    const c = await api.addCategory('英語');
    await api.addUnit({ date: await api.today(), categoryId: c.id });
  })()`);
  await addCategoryInManage(app, '日語'); // refreshes the Today view
  await openTab(app, 'today');
  assert.equal(await app.text('#today-total'), '1 個單位', 'before 3 AM the unit counts as today');

  await app.waitFor(async () => (await app.text('#today-total')) === '0 個單位', { timeout: 8000, what: 'Today view to roll over' });
  assert.equal(await app.evaluate(`api.today()`), '2026-11-21');
});

test('dragging in Manage reorders categories and tasks, and the Today page follows', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await app.evaluate(`(async () => {
    const tech = await api.addCategory('技術');
    await api.addCategory('英語');
    await api.addCategory('日語');
    const date = await api.today();
    await api.addUnit({ date, categoryId: tech.id, taskName: 'AWS' });
    await api.addUnit({ date, categoryId: tech.id, taskName: 'React' });
  })()`);
  await addCategoryInManage(app, '數學'); // refreshes everything
  assert.deepEqual(await chipNames(app), ['技術', '英語', '日語', '數學']);

  const block = (name) => `.manage-block[data-category=${q(name)}]`;
  await drag(app, `${block('日語')} .manage-row.category`, block('技術'), 'before');
  await app.waitFor(async () => (await chipNames(app)).join() === '日語,技術,英語,數學', { what: 'chips in the new order' });
  await app.waitFor(() => manageHas(app, '日語'), { what: 'manage redrawn' });

  await drag(app, `${block('技術')} .manage-row.task[data-name="AWS"]`, `${block('技術')} .manage-row.task[data-name="React"]`, 'after');
  await app.waitFor(async () => (await dayView(app, '#today-detail'))[0]?.tasks.map((x) => x.name).join() === 'React,AWS', {
    what: "today's tasks in the new order",
  });
  t.diagnostic(`screenshot: ${await app.screenshot('reorder')}`);

  await app.click(`#category-chips .chip[data-category="技術"]`);
  await app.waitFor(
    async () => (await app.evaluate(`[...document.querySelectorAll('#task-options option')].map((o) => o.value).join()`)) === 'React,AWS',
    { what: 'task picker in the new order' },
  );
});

test('pausing stops the countdown; resuming finishes the unit', async (t) => {
  const app = await launchApp({ unitMinutes: UNIT_SECONDS / 60 });
  t.after(() => app.close());

  await createCategoryFromChips(app, '英語');
  await app.click('#start-btn');
  await app.waitFor(async () => (await app.text('#running-task')) === '當前選定任務：英語', { what: 'timer running' });

  await app.click('#pause-btn');
  await app.waitFor(async () => (await app.text('#pause-btn')) === '繼續', { what: 'paused' });
  const frozen = await app.text('#clock');
  t.diagnostic(`screenshot: ${await app.screenshot('paused')}`);

  await sleep((UNIT_SECONDS + 1.5) * 1000);
  assert.equal(await app.text('#clock'), frozen, 'clock does not move while paused');
  assert.equal(await app.text('#today-total'), '0 個單位');
  assert.deepEqual(app.notifications, []);

  await app.click('#pause-btn');
  await app.waitFor(async () => (await app.text('#pause-btn')) === '暫停', { what: 'resumed' });
  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', {
    timeout: (UNIT_SECONDS + 5) * 1000,
    what: 'unit recorded after resuming',
  });
  assert.equal(app.notifications.length, 1);
});

test('rewards: set them up in edit mode, redeem one with the balance, and the unit record stays', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await app.evaluate(`(async () => {
    const c = await api.addCategory('技術');
    const date = await api.today();
    for (let i = 0; i < 5; i++) await api.addUnit({ date, categoryId: c.id });
  })()`);
  await openTab(app, 'rewards');
  await app.waitFor(async () => (await app.text('#reward-balance')) === '5', { what: 'balance of 5' });

  // edit mode: add two rewards
  await app.click('#rewards-edit-btn');
  for (const [name, price] of [['看電影', '3'], ['旅行', '10']]) {
    await fill(app, '#reward-name-input', name);
    await fill(app, '#reward-price-input', price);
    await submit(app, '#reward-add-form');
    await app.waitFor(() => app.evaluate(`!!document.querySelector(${q(`.reward-row[data-name=${q(name)}]`)})`), { what: `reward ${name}` });
  }
  await app.click('#rewards-edit-btn');
  await app.waitFor(() => app.evaluate(`document.getElementById('reward-add-form').hidden`), { what: 'edit mode off' });

  const redeemBtn = (name) => `.reward-row[data-name=${q(name)}] [data-action=redeem]`;
  assert.equal(await app.evaluate(`document.querySelector(${q(redeemBtn('看電影'))}).disabled`), false);
  assert.equal(await app.evaluate(`document.querySelector(${q(redeemBtn('旅行'))}).disabled`), true, 'too expensive');

  await app.evaluate(`window.confirm = () => true`);
  await app.click(redeemBtn('看電影'));
  await app.waitFor(async () => (await app.text('#reward-balance')) === '2', { what: 'balance after redeeming' });
  assert.match(await app.text('#redemption-list'), /看電影/);
  assert.equal(await app.evaluate(`api.today().then(api.getDay).then((d) => d.totalUnits)`), 5, 'completed units are not removed');
  t.diagnostic(`screenshot: ${await app.screenshot('rewards')}`);

  // edit a price in edit mode
  await app.click('#rewards-edit-btn');
  await fill(app, '.reward-row[data-name="看電影"] .reward-price-edit', '2');
  t.diagnostic(`screenshot: ${await app.screenshot('rewards-editing')}`);
  await app.click('#rewards-edit-btn');
  await app.waitFor(async () => /2 單位/.test((await app.text('.reward-row[data-name="看電影"] .reward-price')) ?? ''), { what: 'new price' });

  // undo the redemption: the units come back
  await app.click('#redemption-list [data-action=undo]');
  await app.waitFor(async () => (await app.text('#reward-balance')) === '5', { what: 'balance after undo' });
});

test('precepts: the 戒律 tab sits right of 歷史; add, edit and delete them in edit mode', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  const tabs = await app.evaluate(`[...document.querySelectorAll('.tab')].map((b) => b.textContent)`);
  assert.equal(tabs[tabs.indexOf('歷史') + 1], '戒律');

  await openTab(app, 'precepts');
  const texts = () => app.evaluate(`[...document.querySelectorAll('#precept-list .precept-text')].map((e) => e.textContent)`);
  assert.deepEqual(await texts(), []);

  await app.click('#precepts-edit-btn');
  for (const text of ['不熬夜', '不滑手機']) {
    await fill(app, '#precept-input', text);
    await submit(app, '#precept-add-form');
    await app.waitFor(() => app.evaluate(`!!document.querySelector(${q(`.precept-row[data-text=${q(text)}]`)})`), { what: `precept ${text}` });
  }

  await fill(app, '.precept-row[data-text="不熬夜"] .precept-edit', '十二點前睡覺');
  await app.evaluate(`window.confirm = () => true`);
  await app.click('.precept-row[data-text="不滑手機"] [data-action=delete]');
  await app.waitFor(() => app.evaluate(`!document.querySelector('.precept-row[data-text="不滑手機"]')`), { what: 'deleted precept gone' });

  await app.click('#precepts-edit-btn');
  await app.waitFor(() => app.evaluate(`document.getElementById('precept-add-form').hidden`), { what: 'edit mode off' });
  assert.deepEqual(await texts(), ['十二點前睡覺']);
  t.diagnostic(`screenshot: ${await app.screenshot('precepts')}`);
});

test('precepts: dragging one by its grip reorders the list, in view and edit mode, and the order is saved', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await app.evaluate(`(async () => { for (const p of ['不熬夜', '不滑手機', '先做最難的事']) await api.addPrecept(p); })()`);
  await openTab(app, 'precepts');
  const row = (text) => `.precept-row[data-text=${q(text)}]`;
  await app.waitFor(() => app.evaluate(`!!document.querySelector(${q(row('先做最難的事'))})`), { what: 'precepts listed' });
  const saved = () => app.evaluate(`api.listPrecepts().then((ps) => ps.map((p) => p.text))`);

  await drag(app, `${row('先做最難的事')} .grip`, row('不熬夜'), 'before');
  await app.waitFor(async () => (await saved())[0] === '先做最難的事', { what: 'order saved' });
  assert.deepEqual(await saved(), ['先做最難的事', '不熬夜', '不滑手機']);

  await app.click('#precepts-edit-btn');
  await app.waitFor(() => app.evaluate(`!document.getElementById('precept-add-form').hidden`), { what: 'edit mode on' });
  await drag(app, `${row('不熬夜')} .grip`, row('不滑手機'), 'after');
  await app.waitFor(async () => (await saved())[2] === '不熬夜', { what: 'order saved in edit mode' });
  assert.deepEqual(await saved(), ['先做最難的事', '不滑手機', '不熬夜']);
  t.diagnostic(`screenshot: ${await app.screenshot('precepts-drag')}`);
});

// 計劃 page as plain data: [[category, [text (✓ when done)]]]
const plansView = (app, container = '#view-plans') =>
  app.evaluate(`[...document.querySelectorAll('${container} .plan-group')].map((g) => [
    g.dataset.category,
    [...g.querySelectorAll('.plan-row')].map((r) => r.dataset.text + (r.dataset.done === '1' ? ' ✓' : '')),
  ])`);
async function openTodayPlans(app) {
  await openTab(app, 'plans');
  await app.click('[data-subtab=today]');
  await app.waitFor(() => app.evaluate(`!!document.querySelector('[data-list=plan]')`), { what: '今日 sub-tab' });
}
const planRow = (category, text) => `#view-plans .plan-group[data-category=${q(category)}] .plan-row[data-text=${q(text)}]`;

test('plans: the 計劃 tab sits right of 今天; pick (or create) a category, type the plan, edit and delete', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  const tabs = await app.evaluate(`[...document.querySelectorAll('.tab')].map((b) => b.textContent)`);
  assert.equal(tabs[tabs.indexOf('今天') + 1], '計劃');

  await app.evaluate(`api.addCategory('英語')`);
  await openTodayPlans(app);
  assert.equal(await app.text('#view-plans h2'), '今日計劃');
  assert.deepEqual(await plansView(app), []);

  await app.click('#plan-edit-btn');
  assert.equal(await app.evaluate(`document.getElementById('plan-input').disabled`), true, 'no category picked yet');
  assert.equal(await app.evaluate(`document.querySelectorAll('#view-plans .plan-group').length`), 0, 'empty categories are not listed');

  const addPlan = async (text) => {
    await fill(app, '#plan-input', text);
    await submit(app, '#plan-add-form');
    await app.waitFor(() => app.evaluate(`!!document.querySelector('#view-plans .plan-row[data-text=${q(text)}]')`), { what: `plan ${text}` });
  };
  // a new category from the picker, then two plans under it (the pick is kept)
  await fill(app, '#plan-category', 'new');
  await app.waitFor(() => app.evaluate(`!!document.getElementById('plan-category-name')`), { what: 'new category field' });
  await fill(app, '#plan-category-name', '日語');
  await addPlan('五十音');
  await addPlan('聽力');
  // an existing category
  const en = await app.evaluate(`[...document.querySelectorAll('#plan-category option')].find((o) => o.textContent === '英語').value`);
  await fill(app, '#plan-category', en);
  await addPlan('背單字');
  assert.deepEqual(await plansView(app), [
    ['英語', ['背單字']],
    ['日語', ['五十音', '聽力']],
  ]);
  assert.equal(
    await app.evaluate(`!!(document.getElementById('plan-add-form').compareDocumentPosition(document.getElementById('plan-groups')) & Node.DOCUMENT_POSITION_FOLLOWING)`),
    true,
    'the add form sits above the lists, so adding never needs a scroll to the bottom',
  );
  t.diagnostic(`screenshot: ${await app.screenshot('plans-editing')}`);

  await fill(app, `${planRow('日語', '五十音')} .plan-edit`, '片假名');
  await app.evaluate(`window.confirm = () => true`);
  await app.click(`${planRow('日語', '聽力')} [data-action=delete]`);
  await app.waitFor(() => app.evaluate(`!document.querySelector(${q(planRow('日語', '聽力'))})`), { what: 'deleted plan gone' });

  await app.click('#plan-edit-btn');
  await app.waitFor(() => app.evaluate(`!document.getElementById('plan-add-form')`), { what: 'edit mode off' });
  assert.deepEqual(await plansView(app), [
    ['英語', ['背單字']],
    ['日語', ['片假名']],
  ]);
  t.diagnostic(`screenshot: ${await app.screenshot('plans')}`);
});

test('plans: checking one off strikes it through, and the day\'s plans stay in the history', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await app.evaluate(`(async () => {
    const c = await api.addCategory('日語');
    for (const p of ['五十音', '聽力']) await api.addPlan(c.id, p);
  })()`);
  await openTodayPlans(app);
  await app.waitFor(() => app.evaluate(`!!document.querySelector(${q(planRow('日語', '聽力'))})`), { what: 'plans listed' });

  await app.click(`${planRow('日語', '五十音')} .plan-done`);
  await app.waitFor(async () => (await plansView(app))[0]?.[1][0] === '五十音 ✓', { what: 'plan checked' });
  const line = await app.evaluate(`getComputedStyle(document.querySelector(${q(`${planRow('日語', '五十音')} .plan-text`)})).textDecorationLine`);
  assert.equal(line, 'line-through');
  assert.deepEqual(await plansView(app), [['日語', ['五十音 ✓', '聽力']]]);

  // the done plan counts as a unit of 日語 today, and unchecking takes it back
  await openTab(app, 'today');
  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', { what: 'unit from the done plan' });
  assert.deepEqual(await dayView(app, '#today-detail'), [{ category: '日語', count: 1, tasks: [{ name: '五十音', count: 1 }, { name: '聽力', count: 0 }] }]);
  assert.deepEqual(await hollow(app), [['日語', '聽力', false]], 'the open plan is a hollow square');
  await openTodayPlans(app);
  await app.click(`${planRow('日語', '聽力')} .plan-done`);
  await app.waitFor(async () => (await plansView(app))[0]?.[1][1] === '聽力 ✓', { what: 'second plan checked' });
  await app.waitFor(async () => (await app.text('#today-total')) === '2 個單位', { what: 'its unit' });
  await app.click(`${planRow('日語', '聽力')} .plan-done`);
  await app.waitFor(async () => (await plansView(app))[0]?.[1][1] === '聽力', { what: 'second plan unchecked' });
  await app.waitFor(async () => (await app.text('#today-total')) === '1 個單位', { what: 'unit taken back' });

  await openTab(app, 'history');
  await app.waitFor(async () => (await plansView(app, '#history-plans')).length > 0, { what: 'plans in history' });
  assert.deepEqual(await plansView(app, '#history-plans'), [['日語', ['五十音 ✓', '聽力']]]);
  t.diagnostic(`screenshot: ${await app.screenshot('plans-history')}`);
});

test('plans: dragging one by its grip reorders its category\'s list, and the order is saved', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await app.evaluate(`(async () => {
    const c = await api.addCategory('日語');
    for (const p of ['五十音', '聽力', '單字']) await api.addPlan(c.id, p);
  })()`);
  await openTodayPlans(app);
  await app.waitFor(() => app.evaluate(`!!document.querySelector(${q(planRow('日語', '單字'))})`), { what: 'plans listed' });
  const saved = () => app.evaluate(`api.listPlans().then((gs) => gs[0].plans.map((p) => p.text))`);

  await drag(app, `${planRow('日語', '單字')} .grip`, planRow('日語', '五十音'), 'before');
  await app.waitFor(async () => (await saved())[0] === '單字', { what: 'order saved' });
  assert.deepEqual(await saved(), ['單字', '五十音', '聽力']);
});

test('plans: today\'s lists start empty when a new day begins at 3 AM', async (t) => {
  const app = await launchApp({ env: { FOCUS_FAKE_NOW: '2026-11-21T02:59:57' } });
  t.after(() => app.close());

  await app.evaluate(`api.addCategory('日語').then((c) => api.addPlan(c.id, '熬夜趕工'))`);
  await openTodayPlans(app);
  await app.waitFor(() => app.evaluate(`!!document.querySelector(${q(planRow('日語', '熬夜趕工'))})`), { what: 'plan listed before 3 AM' });

  await app.waitFor(() => app.evaluate(`!document.querySelector('#view-plans .plan-row')`), { timeout: 8000, what: 'plan list to roll over' });
  assert.equal(await app.evaluate(`api.today()`), '2026-11-21');
});

const upcomingView = (app) => plansView(app);
const upcomingRow = (category, text) => `#view-plans .plan-group[data-category=${q(category)}] .plan-row[data-text=${q(text)}]`;

async function openUpcoming(app) {
  await openTab(app, 'plans');
  await app.click('[data-subtab=upcoming]');
  await app.waitFor(() => app.evaluate(`!!document.querySelector('[data-list=upcoming]')`), { what: '近日 sub-tab' });
}

async function addUpcoming(app, { newCategory, category, text }) {
  if (newCategory) {
    await fill(app, '#upcoming-category', 'new');
    await app.waitFor(() => app.evaluate(`!!document.getElementById('upcoming-category-name')`), { what: 'new category field' });
    await fill(app, '#upcoming-category-name', newCategory);
  } else if (category) {
    const id = await app.evaluate(`[...document.querySelectorAll('#upcoming-category option')].find((o) => o.textContent === ${q(category)}).value`);
    await fill(app, '#upcoming-category', id);
  }
  await fill(app, '#upcoming-input', text);
  await submit(app, '#upcoming-add-form');
  await app.waitFor(() => app.evaluate(`!!document.querySelector('#view-plans .plan-row[data-text=${q(text)}]')`), { what: `近日 ${text}` });
}

test('近日: sub-tabs 近日 and 今日; its categories are its own, and items can be checked off without counting units', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await app.evaluate(`api.addCategory('日語')`);
  await openTab(app, 'plans');
  const subtabs = await app.evaluate(`[...document.querySelectorAll('#plans-subtabs .subtab')].map((b) => b.textContent)`);
  assert.deepEqual(subtabs, ['近日', '今日']);
  assert.equal(await app.text('#plans-subtabs .subtab.active'), '近日', '近日 is open first');

  await openUpcoming(app);
  const offered = () => app.evaluate(`[...document.querySelectorAll('#upcoming-category option')].map((o) => o.textContent)`);
  await app.click('#upcoming-edit-btn');
  assert.deepEqual(await offered(), ['選擇類…', '＋ 新類…'], 'the 類 units use are not offered');

  await addUpcoming(app, { newCategory: '旅行', text: '訂機票' });
  await addUpcoming(app, { text: '辦簽證' });
  await addUpcoming(app, { newCategory: '家務', text: '修水龍頭' });
  assert.deepEqual(await offered(), ['選擇類…', '旅行', '家務', '＋ 新類…']);
  assert.deepEqual(await app.evaluate(`api.listCategories().then((cs) => cs.map((c) => c.name))`), ['日語'], '近日 categories stay out of 類');

  await app.click('#upcoming-edit-btn');
  await app.waitFor(() => app.evaluate(`!document.getElementById('upcoming-add-form')`), { what: 'edit mode off' });
  await app.click(`${upcomingRow('旅行', '訂機票')} .plan-done`);
  await app.waitFor(async () => (await upcomingView(app))[0]?.[1][0] === '訂機票 ✓', { what: 'item checked' });
  assert.deepEqual(await upcomingView(app), [
    ['旅行', ['訂機票 ✓', '辦簽證']],
    ['家務', ['修水龍頭']],
  ]);
  assert.equal(await app.evaluate(`api.listDays().then((d) => d.length)`), 0, 'no unit counted');
  assert.equal(await app.evaluate(`getComputedStyle(document.querySelector('[data-list=upcoming] .text-list')).listStyleType`), 'disc', 'dots, not numbers');
  t.diagnostic(`screenshot: ${await app.screenshot('upcoming')}`);

  // the other sub-tab is still today's plans
  await app.click('[data-subtab=today]');
  await app.waitFor(() => app.evaluate(`!!document.querySelector('[data-list=plan]')`), { what: '今日 sub-tab' });
  assert.equal(await app.text('#view-plans h2'), '今日計劃');
});

test('近日: a category can be renamed or deleted (with its items) in edit mode', async (t) => {
  const app = await launchApp();
  t.after(() => app.close());

  await app.evaluate(`(async () => {
    const trip = await api.addUpcomingCategory('旅行');
    await api.addUpcomingItem(trip.id, '訂機票');
    const home = await api.addUpcomingCategory('家務');
    await api.addUpcomingItem(home.id, '修水龍頭');
    await api.addUpcomingCategory('空的');
  })()`);
  await openUpcoming(app);
  await app.waitFor(async () => (await upcomingView(app)).length === 2, { what: '近日 listed' });
  assert.deepEqual((await upcomingView(app)).map(([c]) => c), ['旅行', '家務'], 'an empty category is not shown outside edit mode');

  await app.click('#upcoming-edit-btn');
  await app.waitFor(async () => (await upcomingView(app)).length === 3, { what: 'every category in edit mode' });
  await fill(app, '#view-plans .plan-group[data-category="旅行"] .category-rename', '出國');
  await app.waitFor(async () => (await upcomingView(app))[0]?.[0] === '出國', { what: 'category renamed' });

  await app.evaluate(`window.confirm = () => true`);
  await app.click('#view-plans .plan-group[data-category="家務"] [data-action=delete-category]');
  await app.waitFor(async () => (await upcomingView(app)).length === 2, { what: 'category deleted' });
  assert.deepEqual(await upcomingView(app), [
    ['出國', ['訂機票']],
    ['空的', []],
  ]);
});

test('近日: the list stays when a new day begins at 3 AM', async (t) => {
  const app = await launchApp({ env: { FOCUS_FAKE_NOW: '2026-11-21T02:59:57' } });
  t.after(() => app.close());

  await app.evaluate(`api.addUpcomingCategory('旅行').then((c) => api.addUpcomingItem(c.id, '訂機票'))`);
  await openUpcoming(app);
  await app.waitFor(async () => (await upcomingView(app)).length === 1, { what: '近日 listed' });

  await app.waitFor(async () => (await app.evaluate(`api.today()`)) === '2026-11-21', { timeout: 8000, what: 'the day to change' });
  await openTab(app, 'today');
  await openUpcoming(app); // reopening the tab reloads it
  assert.deepEqual(await upcomingView(app), [['旅行', ['訂機票']]]);
});
