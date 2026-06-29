const DEFAULT_PACKS = [
  {
    id: 1,
    name: 'Developer',
    context: 'I am a software developer. I prefer clean, well-structured code with minimal comments. Use modern best practices. When showing code, include the full working example — no placeholders or abbreviated sections.',
    category: 'Role',
    active: false,
    color: '#ffffff'
  },
  {
    id: 2,
    name: 'Writer',
    context: 'I am a professional writer. I value clear, concise prose. Avoid filler words, passive voice, and cliches. Match the tone I specify. When I ask for edits, explain what you changed and why.',
    category: 'Role',
    active: false,
    color: '#ffffff'
  },
  {
    id: 3,
    name: 'Concise Output',
    context: 'Keep responses concise and to the point. Use bullet points for lists. Avoid unnecessary preamble or conclusions. If I need more detail, I will ask.',
    category: 'Style',
    active: false,
    color: '#ffffff'
  },
  {
    id: 4,
    name: 'Step by Step',
    context: 'Break down your response into clear numbered steps. Explain each step briefly. Include expected output or result after each step where applicable.',
    category: 'Style',
    active: false,
    color: '#ffffff'
  }
];

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.sync.get('contextpack', (res) => {
      if (!res.contextpack) {
        chrome.storage.sync.set({
          contextpack: {
            packs: DEFAULT_PACKS,
            categories: ['Role', 'Style', 'Project', 'Custom'],
            nextId: 5,
            settings: {
              mode: 'prepend',
              separator: '\n\n---\n\n',
              showIndicator: true,
              autoApply: true
            }
          }
        });
      }
    });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case 'GET_STORE':
      getStore().then(sendResponse);
      return true;
    case 'SAVE_PACK':
      savePack(msg.data).then(sendResponse);
      return true;
    case 'UPDATE_PACK':
      updatePack(msg.id, msg.data).then(sendResponse);
      return true;
    case 'DELETE_PACK':
      deletePack(msg.id).then(sendResponse);
      return true;
    case 'TOGGLE_PACK':
      togglePack(msg.id).then(sendResponse);
      return true;
    case 'GET_ACTIVE_CONTEXT':
      getActiveContext().then(sendResponse);
      return true;
    case 'UPDATE_SETTINGS':
      updateSettings(msg.data).then(sendResponse);
      return true;
    case 'ADD_CATEGORY':
      addCategory(msg.name).then(sendResponse);
      return true;
    case 'DELETE_CATEGORY':
      deleteCategory(msg.name).then(sendResponse);
      return true;
    case 'IMPORT_PACKS':
      importPacks(msg.data).then(sendResponse);
      return true;
    case 'EXPORT_PACKS':
      exportPacks().then(sendResponse);
      return true;
    case 'CLEAR_ALL':
      clearAll().then(sendResponse);
      return true;
    case 'REORDER_PACKS':
      reorderPacks(msg.ids).then(sendResponse);
      return true;
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-context') {
    chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_CONTEXT_OVERLAY' });
  }
});

function getStore() {
  return new Promise((resolve) => {
    chrome.storage.sync.get('contextpack', (res) => {
      resolve(res.contextpack || {
        packs: DEFAULT_PACKS,
        categories: ['Role', 'Style', 'Project', 'Custom'],
        nextId: 5,
        settings: { mode: 'prepend', separator: '\n\n---\n\n', showIndicator: true, autoApply: true }
      });
    });
  });
}

function setStore(data) {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ contextpack: data }, resolve);
  });
}

async function savePack(data) {
  const store = await getStore();
  const pack = {
    id: store.nextId++,
    name: data.name,
    context: data.context,
    category: data.category || 'Custom',
    active: data.active || false,
    color: data.color || '#ffffff'
  };
  store.packs.push(pack);

  if (getByteSizeEstimate(store) > 100000) {
    store.packs = store.packs.slice(0, 50);
  }

  await setStore(store);
  notifyUpdate();
  return { success: true, pack };
}

async function updatePack(id, data) {
  const store = await getStore();
  const idx = store.packs.findIndex((p) => p.id === id);
  if (idx === -1) return { success: false };
  Object.assign(store.packs[idx], data);
  await setStore(store);
  notifyUpdate();
  return { success: true };
}

async function deletePack(id) {
  const store = await getStore();
  store.packs = store.packs.filter((p) => p.id !== id);
  await setStore(store);
  notifyUpdate();
  return { success: true };
}

async function togglePack(id) {
  const store = await getStore();
  const pack = store.packs.find((p) => p.id === id);
  if (!pack) return { success: false };
  pack.active = !pack.active;
  await setStore(store);
  notifyUpdate();
  return { success: true, active: pack.active };
}

async function getActiveContext() {
  const store = await getStore();
  const activePacks = store.packs.filter((p) => p.active);
  if (!activePacks.length) return { context: '', count: 0, packs: [] };

  const combined = activePacks.map((p) => p.context).join(store.settings.separator);
  return { context: combined, count: activePacks.length, packs: activePacks };
}

async function updateSettings(data) {
  const store = await getStore();
  Object.assign(store.settings, data);
  await setStore(store);
  notifyUpdate();
  return { success: true };
}

async function addCategory(name) {
  const store = await getStore();
  if (!store.categories.includes(name)) {
    store.categories.push(name);
    await setStore(store);
  }
  return { success: true, categories: store.categories };
}

async function deleteCategory(name) {
  if (['Role', 'Style', 'Custom'].includes(name)) return { success: false };
  const store = await getStore();
  store.categories = store.categories.filter((c) => c !== name);
  store.packs.forEach((p) => {
    if (p.category === name) p.category = 'Custom';
  });
  await setStore(store);
  notifyUpdate();
  return { success: true };
}

async function reorderPacks(ids) {
  const store = await getStore();
  const ordered = [];
  for (const id of ids) {
    const pack = store.packs.find((p) => p.id === id);
    if (pack) ordered.push(pack);
  }
  store.packs.forEach((p) => {
    if (!ids.includes(p.id)) ordered.push(p);
  });
  store.packs = ordered;
  await setStore(store);
  return { success: true };
}

async function importPacks(data) {
  const store = await getStore();
  let imported = 0;
  for (const p of data.packs || []) {
    store.packs.push({
      id: store.nextId++,
      name: p.name || 'Imported Pack',
      context: p.context || '',
      category: p.category || 'Custom',
      active: false,
      color: p.color || '#ffffff'
    });
    imported++;
  }
  for (const c of data.categories || []) {
    if (!store.categories.includes(c)) store.categories.push(c);
  }
  await setStore(store);
  notifyUpdate();
  return { success: true, imported };
}

async function exportPacks() {
  const store = await getStore();
  return {
    packs: store.packs,
    categories: store.categories,
    exportedAt: new Date().toISOString()
  };
}

async function clearAll() {
  await setStore({
    packs: [],
    categories: ['Role', 'Style', 'Project', 'Custom'],
    nextId: 1,
    settings: { mode: 'prepend', separator: '\n\n---\n\n', showIndicator: true, autoApply: true }
  });
  notifyUpdate();
  return { success: true };
}

function notifyUpdate() {
  chrome.runtime.sendMessage({ type: 'STORE_UPDATED' }).catch(() => {});
}

function getByteSizeEstimate(obj) {
  return new Blob([JSON.stringify(obj)]).size;
}
