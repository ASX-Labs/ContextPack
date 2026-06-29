const $ = (s) => document.querySelector(s);

document.addEventListener('DOMContentLoaded', () => {
  loadStore();
  bindEvents();
});

function bindEvents() {
  $('#save-btn').addEventListener('click', createPack);
  $('#btn-export').addEventListener('click', exportPacks);
  $('#btn-import').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', importPacks);
  $('#btn-options').addEventListener('click', () => chrome.runtime.openOptionsPage());

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'STORE_UPDATED') loadStore();
  });
}

async function loadStore() {
  const store = await send({ type: 'GET_STORE' });
  renderActiveSummary(store);
  renderCategories(store);
  renderPacks(store);
}

function renderActiveSummary(store) {
  const el = $('#active-summary');
  const active = store.packs.filter((p) => p.active);
  if (!active.length) {
    el.innerHTML = '<span class="no-active">No context packs active — your prompts go as-is</span>';
  } else {
    el.innerHTML = `<span class="active-count has-active">${active.length} active:</span>` +
      active.map((p) => `<span class="active-tag">${esc(p.name)}</span>`).join('');
  }
}

function renderCategories(store) {
  const select = $('#pack-category');
  select.innerHTML = (store.categories || []).map((c) =>
    `<option value="${esc(c)}">${esc(c)}</option>`
  ).join('');
}

function renderPacks(store) {
  const list = $('#pack-list');
  const packs = store.packs || [];

  if (!packs.length) {
    list.innerHTML = '<div class="empty-state">No packs yet.<br>Create one above to auto-attach context to your prompts.</div>';
    return;
  }

  list.innerHTML = packs.map((p) => `
    <div class="pack-card ${p.active ? 'pack-active' : ''}" data-id="${p.id}">
      <div class="pack-card-header">
        <span class="pack-card-name">${esc(p.name)}</span>
        <label class="pack-toggle">
          <input type="checkbox" ${p.active ? 'checked' : ''} data-toggle="${p.id}">
          <span class="pack-toggle-slider"></span>
        </label>
      </div>
      <div class="pack-card-text">${esc(p.context)}</div>
      <div class="pack-card-meta">
        <span class="pack-category-badge">${esc(p.category)}</span>
        <div class="pack-card-actions">
          <button class="pack-action copy-btn">Copy</button>
          <button class="pack-action delete">Delete</button>
        </div>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('[data-toggle]').forEach((toggle) => {
    toggle.addEventListener('change', async () => {
      await send({ type: 'TOGGLE_PACK', id: parseInt(toggle.dataset.toggle) });
      loadStore();
    });
  });

  list.querySelectorAll('.pack-card').forEach((card) => {
    const id = parseInt(card.dataset.id);
    const pack = packs.find((p) => p.id === id);

    card.querySelector('.copy-btn')?.addEventListener('click', async () => {
      await navigator.clipboard.writeText(pack.context);
      showToast('Context copied');
    });

    card.querySelector('.delete')?.addEventListener('click', async () => {
      await send({ type: 'DELETE_PACK', id });
      loadStore();
      showToast('Pack deleted');
    });
  });
}

async function createPack() {
  const name = $('#pack-name').value.trim();
  const context = $('#pack-context').value.trim();
  if (!name || !context) return;

  await send({
    type: 'SAVE_PACK',
    data: {
      name,
      context,
      category: $('#pack-category').value,
      active: false
    }
  });

  $('#pack-name').value = '';
  $('#pack-context').value = '';
  showToast('Pack created');
  loadStore();
}

async function exportPacks() {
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

function importPacks(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      const res = await send({ type: 'IMPORT_PACKS', data });
      showToast(`Imported ${res.imported} packs`);
      loadStore();
    } catch {
      showToast('Invalid JSON file');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

function send(msg) {
  return new Promise((resolve) => chrome.runtime.sendMessage(msg, resolve));
}

function showToast(text) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2000);
}

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}
