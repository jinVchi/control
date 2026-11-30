// 戒律 page: a numbered list of rules the user writes for themself, opened to reread.
// "編輯" switches to inputs (saved on change), delete buttons and an add form.
// Drag a precept by its ⠿ grip to reorder (in both modes).
// Loaded after app.js and uses its helpers ($, el, attempt, sortable, idsIn).

const preceptsState = { editing: false };

function preceptEditRow(precept) {
  const input = el('input', { class: 'text-input precept-edit', type: 'text', value: precept.text, maxlength: '200' });
  input.addEventListener('change', async () => {
    const ok = await attempt(async () => {
      await api.updatePrecept(precept.id, input.value);
      return true;
    });
    if (!ok) await refreshPrecepts(); // put the stored text back
  });
  const remove = el(
    'button',
    {
      class: 'link-btn danger',
      'data-action': 'delete',
      onclick: async () => {
        if (!confirm(`刪除戒律「${precept.text}」？`)) return;
        await attempt(() => api.deletePrecept(precept.id));
        await refreshPrecepts();
      },
    },
    '刪除',
  );
  return sortablePrecept(
    el('li', { class: 'precept-row editing', 'data-id': String(precept.id), 'data-text': precept.text }, grip(), input, remove),
  );
}

const preceptViewRow = (precept) =>
  sortablePrecept(
    el('li', { class: 'precept-row', 'data-id': String(precept.id), 'data-text': precept.text }, grip(), el('span', { class: 'precept-text' }, precept.text)),
  );

// Only the grip starts a drag, so text in the edit inputs stays selectable. Uses sortable/idsIn from app.js.
const grip = () => el('span', { class: 'grip', title: '拖動調整順序', draggable: 'true' }, '⠿');
function sortablePrecept(row) {
  sortable(row, { handle: row.querySelector('.grip'), kind: 'precept', save: () => api.reorderPrecepts(idsIn($('precept-list'), '.precept-row')) });
  return row;
}

async function refreshPrecepts() {
  const precepts = await api.listPrecepts();
  const { editing } = preceptsState;
  $('precepts-edit-btn').textContent = editing ? '完成' : '編輯';
  $('precepts-edit-btn').classList.toggle('ghost', !editing);
  $('precept-add-form').hidden = !editing;
  $('precepts-empty').hidden = precepts.length > 0;
  $('precepts-empty').textContent = editing ? '在下面新增第一條戒律。' : '還沒有戒律，點「編輯」新增。';
  $('precept-list').replaceChildren(...precepts.map(editing ? preceptEditRow : preceptViewRow));
}

$('precepts-edit-btn').addEventListener('click', async () => {
  preceptsState.editing = !preceptsState.editing;
  await refreshPrecepts();
  if (preceptsState.editing) $('precept-input').focus();
});

$('precept-add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const added = await attempt(() => api.addPrecept($('precept-input').value));
  if (!added) return;
  $('precept-input').value = '';
  $('precept-input').focus();
  await refreshPrecepts();
});
