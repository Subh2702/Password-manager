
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
  dlgPassToggle: qs('#dlgPassToggle'),
  dlgPassStrength: qs('#dlgPassStrength'),
  dlgGenerate: qs('#dlgGenerate'),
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

// Password visibility toggle
ui.dlgPassToggle.addEventListener('click', () => {
  const isPassword = ui.dlgPass.type === 'password';
  ui.dlgPass.type = isPassword ? 'text' : 'password';
  ui.dlgPassToggle.textContent = isPassword ? '🙈' : '👁️';
});

// Password strength indicator for dialog
ui.dlgPass.addEventListener('input', () => {
  updateDialogPasswordStrength(ui.dlgPass.value);
});

// Generate password in dialog
ui.dlgGenerate.addEventListener('click', () => {
  const len = Math.max(8, Math.min(64, Number(ui.genLen.value) || 16));
  const options = {
    upper: ui.genUpper.checked,
    lower: ui.genLower.checked,
    digits: ui.genDigits.checked,
    symbols: ui.genSymbols.checked,
    excludeSimilar: document.getElementById('genExcludeSimilar')?.checked || false,
    excludeAmbiguous: document.getElementById('genExcludeAmbiguous')?.checked || false
  };
  
  try {
    const password = generatePassword(len, options);
    ui.dlgPass.value = password;
    updateDialogPasswordStrength(password);
  } catch (e) {
    alert('Select at least one character set');
  }
});

function updateDialogPasswordStrength(password) {
  const strength = calculatePasswordStrength(password);
  ui.dlgPassStrength.textContent = `Strength: ${strength.text}`;
  ui.dlgPassStrength.style.color = strength.color;
}

ui.dlgSave.addEventListener('click', async (e) => {
  e.preventDefault();
  const origin = ui.dlgOrigin.value.trim();
  const username = ui.dlgUser.value.trim();
  const password = ui.dlgPass.value;
  
  if (!origin || !username || !password) {
    alert('Please fill in all fields');
    return;
  }
  
  try {
    new URL(origin);
  } catch {
    alert('Origin must be a valid URL like https://example.com');
    return;
  }
  
  try {
    if (editingId) await call('UPDATE', { id: editingId, origin, username, password });
    else await call('ADD', { origin, username, password });
    ui.dialog.close();
    await refresh();
  } catch (error) {
    alert(`Error saving entry: ${error.message}`);
  }
});

function renderList() {
  const q = ui.searchBox.value.toLowerCase().trim();
  ui.list.innerHTML = '';
  entries
    .filter(e => !q || e.origin.toLowerCase().includes(q) || (e.username_hint||'').toLowerCase().includes(q))
    .sort((a,b) => a.origin.localeCompare(b.origin))
    .forEach(e => {
      const li = el('li', { class: 'entry' });
      const left = el('div', { class: 'entry-info' },
        el('div', { class: 'title' }, e.origin),
        el('div', { class: 'meta' }, e.username_hint || ''),
        el('div', { class: 'password-strength-indicator', id: `strength-${e.id}` })
      );
      const menu = el('menu', {});
      const copyBtn = el('button', { 
        class: 'action-btn copy-btn',
        onclick: async () => {
          try {
            const dec = await call('DECRYPT', { entry: e });
            await navigator.clipboard.writeText(dec.data.password);
            showNotification('Password copied to clipboard!', 'success');
          } catch (error) {
            showNotification('Failed to copy password', 'error');
          }
        }
      }, 'Copy');
      const fillBtn = el('button', { 
        class: 'action-btn fill-btn',
        onclick: async () => {
          try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab?.id) {
              const dec = await call('DECRYPT', { entry: e });
              await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: (creds) => {
                  const dispatch = (el) => {
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                  };
                  const pw = document.querySelector('input[type="password"]');
                  const userSelectors = [
                    'input[type="email"]',
                    'input[name*="user" i]',
                    'input[name*="email" i]',
                    'input[name*="login" i]',
                    'input[type="text"]'
                  ];
                  const user = document.querySelector(userSelectors.join(','));
                  if (user && typeof creds.username === 'string') {
                    user.focus();
                    user.value = creds.username;
                    dispatch(user);
                  }
                  if (pw && typeof creds.password === 'string') {
                    pw.focus();
                    pw.value = creds.password;
                    dispatch(pw);
                  }
                },
                args: [dec.data]
              });
              showNotification('Credentials filled!', 'success');
            }
          } catch (error) {
            showNotification('Failed to fill credentials', 'error');
          }
        }
      }, 'Fill');
      const editBtn = el('button', { 
        class: 'action-btn edit-btn',
        onclick: async () => {
          try {
            const dec = await call('DECRYPT', { entry: e });
            editingId = e.id;
            ui.dlgTitle.textContent = 'Edit Entry';
            ui.dlgOrigin.value = e.origin;
            ui.dlgUser.value = dec.data.username;
            ui.dlgPass.value = dec.data.password;
            updateDialogPasswordStrength(dec.data.password);
            ui.dialog.showModal();
          } catch (error) {
            showNotification('Failed to load entry for editing', 'error');
          }
        }
      }, 'Edit');
      const delBtn = el('button', { 
        class: 'action-btn delete-btn',
        onclick: async () => {
          if (confirm('Delete this entry?')) {
            try {
              await call('DELETE', { id: e.id });
              await refresh();
              showNotification('Entry deleted', 'success');
            } catch (error) {
              showNotification('Failed to delete entry', 'error');
            }
          }
        }
      }, 'Delete');
      menu.append(copyBtn, fillBtn, editBtn, delBtn);
      li.append(left, menu);
      ui.list.append(li);
      
      // Load password strength asynchronously
      loadPasswordStrength(e);
    });
}

async function loadPasswordStrength(entry) {
  try {
    const dec = await call('DECRYPT', { entry });
    const strength = calculatePasswordStrength(dec.data.password);
    const indicator = document.getElementById(`strength-${entry.id}`);
    if (indicator) {
      indicator.textContent = `Strength: ${strength.text}`;
      indicator.style.color = strength.color;
      indicator.style.fontSize = '0.8em';
    }
  } catch (error) {
    console.error('Failed to load password strength:', error);
  }
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  const colors = {
    success: '#28a745',
    error: '#dc3545',
    info: '#17a2b8',
    warning: '#ffc107'
  };
  
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${colors[type] || colors.info};
    color: white;
    padding: 12px 20px;
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    z-index: 10000;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    max-width: 300px;
    word-wrap: break-word;
  `;
  
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    if (document.body.contains(notification)) {
      document.body.removeChild(notification);
    }
  }, 3000);
}

ui.searchBox.addEventListener('input', renderList);

// Enhanced password generator
function generatePassword(length, options) {
  const { upper, lower, digits, symbols, excludeSimilar, excludeAmbiguous } = options;
  let alphabet = '';
  
  if (upper) alphabet += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (lower) alphabet += 'abcdefghijklmnopqrstuvwxyz';
  if (digits) alphabet += '0123456789';
  if (symbols) alphabet += '!@#$%^&*()-_=+[]{};:,.<>/?';
  
  if (excludeSimilar) {
    alphabet = alphabet.replace(/[il1Lo0O]/g, '');
  }
  if (excludeAmbiguous) {
    alphabet = alphabet.replace(/[{}[\]()\/\\~,;.<>]/g, '');
  }
  
  if (!alphabet) throw new Error('No character sets selected');
  
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let password = '';
  for (let i = 0; i < length; i++) {
    password += alphabet[bytes[i] % alphabet.length];
  }
  return password;
}

function calculatePasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length >= 20) score += 1;
  
  const strength = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
  const colors = ['#ff4444', '#ff8800', '#ffbb00', '#88cc00', '#00aa00', '#0066cc'];
  
  return {
    level: Math.min(score, strength.length - 1),
    text: strength[Math.min(score, strength.length - 1)],
    color: colors[Math.min(score, strength.length - 1)]
  };
}

function updatePasswordStrength(password) {
  const strength = calculatePasswordStrength(password);
  const strengthIndicator = document.getElementById('strengthIndicator');
  if (strengthIndicator) {
    strengthIndicator.textContent = strength.text;
    strengthIndicator.style.color = strength.color;
    strengthIndicator.style.fontWeight = 'bold';
  }
}

ui.genBtn.addEventListener('click', () => {
  const len = Math.max(8, Math.min(64, Number(ui.genLen.value) || 16));
  const options = {
    upper: ui.genUpper.checked,
    lower: ui.genLower.checked,
    digits: ui.genDigits.checked,
    symbols: ui.genSymbols.checked,
    excludeSimilar: document.getElementById('genExcludeSimilar')?.checked || false,
    excludeAmbiguous: document.getElementById('genExcludeAmbiguous')?.checked || false
  };
  
  try {
    const password = generatePassword(len, options);
    ui.genOut.value = password;
    updatePasswordStrength(password);
  } catch (e) {
    alert('Select at least one character set');
  }
});

// Add strength indicator to generated password
ui.genOut.addEventListener('input', () => {
  updatePasswordStrength(ui.genOut.value);
});

// Copy to clipboard functionality
document.addEventListener('click', async (e) => {
  if (e.target.id === 'copyGenBtn') {
    try {
      await navigator.clipboard.writeText(ui.genOut.value);
      e.target.textContent = 'Copied!';
      setTimeout(() => e.target.textContent = 'Copy', 2000);
    } catch (err) {
      alert('Failed to copy to clipboard');
    }
  }
});

// init
refresh();
