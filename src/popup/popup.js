
import '../db.js';
// popup.js
function qs(sel) { return document.querySelector(sel); }
function el(tag, attrs={}, ...kids) {
  const e = document.createElement(tag);
  Object.entries(attrs).forEach(([k,v]) => {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  });
  kids.forEach(k => e.append(k));
  return e;
}

const views = {
  locked: qs('#lockedView'),
  vault: qs('#vaultView'),
};

const ui = {
  lockBtn: qs('#lockBtn'),
  masterInput: qs('#masterInput'),
  unlockBtn: qs('#unlockBtn'),
  searchBox: qs('#searchBox'),
  addBtn: qs('#addBtn'),
  list: qs('#list'),
  dialog: qs('#entryDialog'),
  dlgTitle: qs('#dlgTitle'),
  dlgOrigin: qs('#dlgOrigin'),
  dlgUser: qs('#dlgUser'),
  dlgPass: qs('#dlgPass'),
  dlgSave: qs('#dlgSave'),

  genLen: qs('#genLen'),
  genUpper: qs('#genUpper'),
  genLower: qs('#genLower'),
  genDigits: qs('#genDigits'),
  genSymbols: qs('#genSymbols'),
  genBtn: qs('#genBtn'),
  genOut: qs('#genOut'),
};

let entries = [];
let editingId = null;

async function call(type, payload={}) {
  const res = await chrome.runtime.sendMessage({ type, ...payload });
  if (!res?.ok) throw new Error(res?.error || 'Unknown error');
  return res;
}

async function refresh() {
  try {
    await call('PING');
    const res = await call('LIST');
    entries = res.entries;
    renderList();
    show('vault');
  } catch {
    show('locked');
  }
}

function show(which) {
  views.locked.classList.toggle('hidden', which !== 'locked');
  views.vault.classList.toggle('hidden', which !== 'vault');
}

ui.unlockBtn.addEventListener('click', async () => {
  const password = ui.masterInput.value;
  if (!password) return;
  await call('UNLOCK', { password });
  ui.masterInput.value = '';
  await refresh();
});

ui.lockBtn.addEventListener('click', async () => {
  await call('LOCK');
  show('locked');
});

ui.addBtn.addEventListener('click', () => {
  editingId = null;
  ui.dlgTitle.textContent = 'Add Entry';
  ui.dlgOrigin.value = '';
  ui.dlgUser.value = '';
  ui.dlgPass.value = '';
  ui.dialog.showModal();
});

ui.dlgSave.addEventListener('click', async (e) => {
  e.preventDefault();
  const origin = ui.dlgOrigin.value.trim();
  const username = ui.dlgUser.value.trim();
  const password = ui.dlgPass.value;
  try {
    new URL(origin);
  } catch {
    alert('Origin must be a valid URL like https://example.com');
    return;
  }
  if (editingId) await call('UPDATE', { id: editingId, origin, username, password });
  else await call('ADD', { origin, username, password });
  ui.dialog.close();
  await refresh();
});

function renderList() {
  const q = ui.searchBox.value.toLowerCase().trim();
  ui.list.innerHTML = '';
  entries
    .filter(e => !q || e.origin.toLowerCase().includes(q) || (e.username_hint||'').toLowerCase().includes(q))
    .sort((a,b) => a.origin.localeCompare(b.origin))
    .forEach(e => {
      const li = el('li', { class: 'entry' });
      const left = el('div', {},
        el('div', { class: 'title' }, e.origin),
        el('div', { class: 'meta' }, e.username_hint || '')
      );
      const menu = el('menu', {});
      const copyBtn = el('button', { onclick: async () => {
        const dec = await call('DECRYPT', { entry: e });
        await navigator.clipboard.writeText(dec.data.password);
      }}, 'Copy');
      const fillBtn = el('button', { onclick: async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
          const dec = await call('DECRYPT', { entry: e });
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: (creds) => {
              const pw = document.querySelector('input[type="password"]');
              let user = document.querySelector('input[type="email"], input[name*=user i], input[name*=email i], input[type="text"]');
              if (pw) pw.value = creds.password;
              if (user) user.value = creds.username;
            },
            args: [dec.data]
          });
        }
      }}, 'Fill Tab');
      const editBtn = el('button', { onclick: async () => {
        const dec = await call('DECRYPT', { entry: e });
        editingId = e.id;
        ui.dlgTitle.textContent = 'Edit Entry';
        ui.dlgOrigin.value = e.origin;
        ui.dlgUser.value = dec.data.username;
        ui.dlgPass.value = dec.data.password;
        ui.dialog.showModal();
      }}, 'Edit');
      const delBtn = el('button', { onclick: async () => {
        if (confirm('Delete this entry?')) {
          await call('DELETE', { id: e.id });
          await refresh();
        }
      }}, 'Delete');
      menu.append(copyBtn, fillBtn, editBtn, delBtn);
      li.append(left, menu);
      ui.list.append(li);
    });
}

ui.searchBox.addEventListener('input', renderList);

// generator
ui.genBtn.addEventListener('click', () => {
  const len = Math.max(8, Math.min(64, Number(ui.genLen.value) || 16));
  let alphabet = '';
  if (ui.genUpper.checked) alphabet += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (ui.genLower.checked) alphabet += 'abcdefghijklmnopqrstuvwxyz';
  if (ui.genDigits.checked) alphabet += '0123456789';
  if (ui.genSymbols.checked) alphabet += '!@#$%^&*()-_=+[]{};:,.<>/?';
  if (!alphabet) { alert('Select at least one character set'); return; }
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  ui.genOut.value = out;
});

// init
refresh();
