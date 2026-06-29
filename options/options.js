const $ = (s) => document.querySelector(s);

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  loadAll();
  bindEvents();
});

function initTabs() {
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      item.classList.add('active');
      $(`#tab-${item.dataset.tab}`).classList.add('active');
    });
  });
}

function bindEvents() {
  $('#create-pack-btn').addEventListener('click', createPack);
  $('#save-settings-btn').addEventListener('click', saveSettings);
  $('#add-category-btn').addEventListener('click', addCategory);
  $('#new-category').addEventListener('keydown', (e) => { if (e.key === 'Enter') addCategory(); });
  $('#export-btn').addEventListener('click', exportData);
  $('#import-btn').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', importData);
  $('#clear-btn').addEventListener('click', clearAll);
}

function send(msg) { return new Promise((r) => chrome.runtime.sendMessage(msg, r)); }

async function loadAll() {
  const store = await send({ type: 'GET_STORE' });
  renderPacks(store);
  renderSettings(store);
  renderCategories(store);
  renderPackCategories(store);
}

function renderPackCategories(store) {
  const selects = document.querySelectorAll('#new-pack-category, #pack-category');
  selects.forEach((sel) => {
    sel.innerHTML = (store.categories || []).map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  });
}

function renderPacks(store) {
  const list = $('#packs-list');
  const packs = store.packs || [];
  if (!packs.length) {
    list.innerHTML = '<div style="text-align:center;padding:30px;color:#2a2a2a;font-size:13px;">No packs created yet.</div>';
    return;
  }

  list.innerHTML = packs.map((p) => `
    <div class="opt-pack-card ${p.active ? 'opt-active' : ''}" data-id="${p.id}">
      <div class="opt-pack-header">
        <span class="opt-pack-name">${esc(p.name)}</span>
        <div class="opt-pack-actions">
          <button class="opt-action-btn toggle-btn">${p.active ? 'Disable' : 'Enable'}</button>
          <button class="opt-action-btn copy-btn">Copy</button>
          <button class="opt-action-btn delete">Delete</button>
        </div>
      </div>
      <div class="opt-pack-text">${esc(p.context)}</div>
      <div class="opt-pack-meta">
        <span class="opt-badge opt-badge-category">${esc(p.category)}</span>
        ${p.active ? '<span class="opt-badge opt-badge-active">Active</span>' : ''}
      </div>
    </div>
  `).join('');

  list.querySelectorAll('.opt-pack-card').forEach((card) => {
    const id = parseInt(card.dataset.id);
    const pack = packs.find((p) => p.id === id);

    card.querySelector('.toggle-btn').addEventListener('click', async () => {
      await send({ type: 'TOGGLE_PACK', id });
      loadAll();
    });
    card.querySelector('.copy-btn').addEventListener('click', async () => {
      await navigator.clipboard.writeText(pack.context);
      showToast('Context copied');
    });
    card.querySelector('.delete').addEventListener('click', async () => {
      await send({ type: 'DELETE_PACK', id });
      loadAll();
      showToast('Pack deleted');
    });
  });
}

function renderSettings(store) {
  const s = store.settings;
  document.querySelectorAll('[name="mode"]').forEach((r) => {
    r.checked = r.value === s.mode;
  });
  $('#separator-select').value = s.separator;
  $('#auto-apply-toggle').checked = s.autoApply;
  $('#indicator-toggle').checked = s.showIndicator;
}

async function saveSettings() {
  const mode = document.querySelector('[name="mode"]:checked')?.value || 'prepend';
  const separator = $('#separator-select').value;
  const autoApply = $('#auto-apply-toggle').checked;
  const showIndicator = $('#indicator-toggle').checked;
  await send({ type: 'UPDATE_SETTINGS', data: { mode, separator, autoApply, showIndicator } });
  showToast('Settings saved');
}

function renderCategories(store) {
  const list = $('#categories-list');
  const protected_ = ['Role', 'Style', 'Custom'];
  list.innerHTML = (store.categories || []).map((c) => `
    <div class="category-row">
      <span class="category-name">${esc(c)}</span>
      ${protected_.includes(c) ? '' : `<button class="category-delete" data-name="${esc(c)}">x</button>`}
    </div>
  `).join('');

  list.querySelectorAll('.category-delete').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await send({ type: 'DELETE_CATEGORY', name: btn.dataset.name });
      loadAll();
      showToast('Category deleted');
    });
  });
}

async function createPack() {
  const name = $('#new-pack-name').value.trim();
  const context = $('#new-pack-context').value.trim();
  if (!name || !context) return;
  await send({ type: 'SAVE_PACK', data: { name, context, category: $('#new-pack-category').value } });
  $('#new-pack-name').value = '';
  $('#new-pack-context').value = '';
  loadAll();
  showToast('Pack created');
}

async function addCategory() {
  const name = $('#new-category').value.trim();
  if (!name) return;
  await send({ type: 'ADD_CATEGORY', name });
  $('#new-category').value = '';
  loadAll();
  showToast('Category added');
}

async function exportData() {
  const data = await send({ type: 'EXPORT_PACKS' });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `contextpack_export_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Exported');
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      const res = await send({ type: 'IMPORT_PACKS', data });
      showToast(`Imported ${res.imported} packs`);
      loadAll();
    } catch { showToast('Invalid JSON file'); }
  };
  reader.readAsText(file);
  e.target.value = '';
}

async function clearAll() {
  if (!confirm('Delete all packs and reset to defaults?')) return;
  await send({ type: 'CLEAR_ALL' });
  loadAll();
  showToast('All data cleared');
}

function showToast(text) {
  document.querySelector('.options-toast')?.remove();
  const el = document.createElement('div');
  el.className = 'options-toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
