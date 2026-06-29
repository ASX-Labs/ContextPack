const SITE_SELECTORS = {
  'chat.openai.com':   '#prompt-textarea, div[contenteditable="true"][id="prompt-textarea"]',
  'chatgpt.com':       '#prompt-textarea, div[contenteditable="true"][id="prompt-textarea"]',
  'claude.ai':         'div.ProseMirror[contenteditable="true"]',
  'gemini.google.com': 'div.ql-editor[contenteditable="true"], rich-textarea .ql-editor',
  'perplexity.ai':     'textarea[placeholder], div[contenteditable="true"]',
  'www.perplexity.ai': 'textarea[placeholder], div[contenteditable="true"]',
  'grok.x.com':        'textarea',
  'chat.deepseek.com': 'textarea, div[contenteditable="true"]'
};

const inputSelector = SITE_SELECTORS[location.hostname];
let overlayOpen = false;
let overlayEl = null;
let indicatorEl = null;
let activeCount = 0;

if (inputSelector) {
  initIndicator();
  updateIndicator();
  interceptSubmit();
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'TOGGLE_CONTEXT_OVERLAY') {
    toggleOverlay();
    sendResponse({ success: true });
  }
  if (msg.type === 'STORE_UPDATED') {
    updateIndicator();
  }
});

function findInput() {
  return inputSelector ? document.querySelector(inputSelector) : null;
}

function getInputText(el) {
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return el.value;
  return el.innerText;
}

function setInputText(el, text) {
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
    const setter = Object.getOwnPropertyDescriptor(
      el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      'value'
    ).set;
    setter.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } else {
    el.focus();
    el.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = text;
    el.appendChild(p);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function interceptSubmit() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      const el = findInput();
      if (!el || !el.contains(document.activeElement) && el !== document.activeElement) return;

      chrome.runtime.sendMessage({ type: 'GET_ACTIVE_CONTEXT' }, (res) => {
        if (!res || !res.context) return;

        const current = getInputText(el).trim();
        if (!current) return;
        if (current.includes(res.context)) return;

        chrome.runtime.sendMessage({ type: 'GET_STORE' }, (store) => {
          if (!store || !store.settings.autoApply) return;

          const mode = store.settings.mode;
          let combined;
          if (mode === 'prepend') {
            combined = res.context + store.settings.separator + current;
          } else {
            combined = current + store.settings.separator + res.context;
          }
          setInputText(el, combined);
        });
      });
    }
  }, true);
}

function initIndicator() {
  indicatorEl = document.createElement('div');
  indicatorEl.id = 'contextpack-indicator';
  indicatorEl.innerHTML = `
    <span class="cp-indicator-count">0</span>
    <span class="cp-indicator-label">packs</span>
  `;
  indicatorEl.addEventListener('click', toggleOverlay);
  document.body.appendChild(indicatorEl);
}

function updateIndicator() {
  chrome.runtime.sendMessage({ type: 'GET_ACTIVE_CONTEXT' }, (res) => {
    if (!res) return;
    activeCount = res.count;
    if (indicatorEl) {
      indicatorEl.querySelector('.cp-indicator-count').textContent = res.count;
      indicatorEl.classList.toggle('cp-active', res.count > 0);
    }
  });
}

function toggleOverlay() {
  overlayOpen ? closeOverlay() : openOverlay();
}

function openOverlay() {
  if (overlayEl) overlayEl.remove();

  overlayEl = document.createElement('div');
  overlayEl.id = 'contextpack-overlay';
  overlayEl.innerHTML = `
    <div class="cp-backdrop"></div>
    <div class="cp-panel">
      <div class="cp-header">
        <span class="cp-logo">ContextPack</span>
        <button class="cp-close" id="cp-close">x</button>
      </div>
      <div class="cp-active-bar" id="cp-active-bar"></div>
      <div class="cp-list" id="cp-list"></div>
    </div>
  `;

  document.body.appendChild(overlayEl);
  overlayOpen = true;

  overlayEl.querySelector('.cp-backdrop').addEventListener('click', closeOverlay);
  overlayEl.querySelector('#cp-close').addEventListener('click', closeOverlay);

  loadOverlayPacks();
}

function closeOverlay() {
  if (overlayEl) { overlayEl.remove(); overlayEl = null; }
  overlayOpen = false;
}

function loadOverlayPacks() {
  chrome.runtime.sendMessage({ type: 'GET_STORE' }, (store) => {
    if (!store) return;

    const activeBar = overlayEl?.querySelector('#cp-active-bar');
    const list = overlayEl?.querySelector('#cp-list');
    if (!activeBar || !list) return;

    const activePacks = store.packs.filter((p) => p.active);
    if (activePacks.length) {
      activeBar.innerHTML = `<span class="cp-active-label">${activePacks.length} pack${activePacks.length > 1 ? 's' : ''} active</span>` +
        activePacks.map((p) => `<span class="cp-active-tag">${escHtml(p.name)}</span>`).join('');
      activeBar.style.display = 'flex';
    } else {
      activeBar.innerHTML = '<span class="cp-active-label">No packs active</span>';
      activeBar.style.display = 'flex';
    }

    if (!store.packs.length) {
      list.innerHTML = '<div class="cp-empty">No context packs created yet</div>';
      return;
    }

    list.innerHTML = store.packs.map((p) => `
      <div class="cp-item ${p.active ? 'cp-item-active' : ''}" data-id="${p.id}">
        <div class="cp-item-header">
          <span class="cp-item-name">${escHtml(p.name)}</span>
          <label class="cp-toggle">
            <input type="checkbox" ${p.active ? 'checked' : ''} data-toggle="${p.id}">
            <span class="cp-toggle-slider"></span>
          </label>
        </div>
        <div class="cp-item-text">${escHtml(p.context)}</div>
        <div class="cp-item-meta">
          <span class="cp-item-category">${escHtml(p.category)}</span>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-toggle]').forEach((toggle) => {
      toggle.addEventListener('change', (e) => {
        e.stopPropagation();
        const id = parseInt(toggle.dataset.toggle);
        chrome.runtime.sendMessage({ type: 'TOGGLE_PACK', id }, () => {
          loadOverlayPacks();
          updateIndicator();
        });
      });
    });
  });
}

function escHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}
