// src/content.js
const KITAB_ATTR = 'data-kitaab-attached';
const KITAB_BUTTON_CLASS = 'kitaab-fill-btn';

// Check if we're in a valid extension context
const isExtensionAvailable = typeof chrome !== 'undefined' && !!chrome.runtime;

if (!isExtensionAvailable) {
  console.warn('Kitaab: Chrome extension API not available. Content script may not work properly.');
}

// Promisified wrapper for chrome.runtime.sendMessage (handles lastError)
function sendMessage(msg) {
  return new Promise((resolve, reject) => {
    if (!isExtensionAvailable) {
      return reject(new Error('Extension not available'));
    }
    try {
      chrome.runtime.sendMessage(msg, (res) => {
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message));
        }
        resolve(res);
      });
    } catch (err) {
      reject(err);
    }
  });
}

function findUsernameField(form, passwordField) {
  const selectors = [
    'input[type="email"]',
    'input[name*="user" i]',
    'input[name*="email" i]',
    'input[name*="login" i]',
    'input[name*="account" i]',
    'input[type="text"]',
    'input[placeholder*="user" i]',
    'input[placeholder*="email" i]',
    'input[placeholder*="login" i]'
  ];

  for (const selector of selectors) {
    const field = form.querySelector(selector);
    if (field && field !== passwordField && field.offsetParent !== null) {
      return field;
    }
  }

  // Fallback: previous input before password
  const inputs = Array.from(form.querySelectorAll('input'));
  const idx = inputs.indexOf(passwordField);
  if (idx > 0) {
    const prevInput = inputs[idx - 1];
    if (prevInput && prevInput.offsetParent !== null) {
      return prevInput;
    }
  }

  return null;
}

function createKitaabButton() {
  const btn = document.createElement('button');
  btn.textContent = '🔐 Fill from Kitaab';
  btn.type = 'button';
  btn.className = KITAB_BUTTON_CLASS;
  btn.style.cssText = `
    position: absolute;
    z-index: 2147483647;
    padding: 6px 12px;
    font-size: 12px;
    border-radius: 6px;
    border: 1px solid #1976d2;
    background: #1976d2;
    color: white;
    cursor: pointer;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    transition: all 0.2s ease;
    white-space: nowrap;
  `;

  btn.addEventListener('mouseenter', () => {
    btn.style.background = '#125ea2';
    btn.style.transform = 'translateY(-1px)';
    btn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.2)';
  });

  btn.addEventListener('mouseleave', () => {
    btn.style.background = '#1976d2';
    btn.style.transform = 'translateY(0)';
    btn.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
  });

  return btn;
}

function attachButton(pw, form) {
  if (!pw || pw.getAttribute(KITAB_ATTR)) return;

  const btn = createKitaabButton();
  const aborter = new AbortController();
  const { signal } = aborter;

  function place() {
    if (!pw.isConnected) return;
    const rect = pw.getBoundingClientRect();
    const btnWidth = 140;
    const btnHeight = 32;

    // Position button to the right of the password field
    let left = window.scrollX + rect.right - btnWidth - 8;
    let top = window.scrollY + rect.top + (rect.height - btnHeight) / 2;

    // Ensure button stays within viewport
    if (left < 8) left = 8;
    if (top < 8) top = window.scrollY + rect.bottom + 8;

    btn.style.left = `${left}px`;
    btn.style.top = `${top}px`;
  }

  place();
  const onScroll = () => place();
  const onResize = () => place();

  window.addEventListener('scroll', onScroll, { passive: true, signal });
  window.addEventListener('resize', onResize, { signal });

  const ro = new ResizeObserver(() => place());
  try { ro.observe(document.documentElement); } catch {}

  btn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isExtensionAvailable) {
      showNotification('Kitaab extension is not available', 'error');
      return;
    }

    btn.textContent = '⏳ Loading...';
    btn.disabled = true;

    try {
      const lookupRes = await sendMessage({ type: 'LOOKUP_FOR_TAB', url: location.href });

      if (!lookupRes) {
        showNotification('No response from Kitaab extension', 'error');
        return;
      }

      if (!lookupRes.ok) {
        console.error('Kitaab: Error response:', lookupRes.error);
        showNotification(`Kitaab error: ${lookupRes.error}`, 'error');
        return;
      }

      if (!lookupRes.entries || !lookupRes.entries.length) {
        showNotification('No saved credentials for this site', 'info');
        return;
      }

      let selectedEntry;
      if (lookupRes.entries.length === 1) {
        selectedEntry = lookupRes.entries[0];
      } else {
        selectedEntry = await showEntrySelector(lookupRes.entries);
        if (!selectedEntry) return;
      }

      const dec = await sendMessage({ type: 'DECRYPT', entry: selectedEntry });

      if (!dec?.ok) {
        const errorMsg = dec?.error === 'LOCKED'
          ? 'Vault is locked. Please unlock it first.'
          : 'Unable to decrypt entry. Is vault unlocked?';
        showNotification(errorMsg, 'error');
        return;
      }

      const { username, password } = dec.data || {};
      const userField = findUsernameField(form, pw);

      if (userField && username !== undefined) {
        userField.focus();
        userField.value = username;
        userField.dispatchEvent(new Event('input', { bubbles: true }));
        userField.dispatchEvent(new Event('change', { bubbles: true }));
      }

      if (password !== undefined) {
        pw.focus();
        pw.value = password;
        pw.dispatchEvent(new Event('input', { bubbles: true }));
        pw.dispatchEvent(new Event('change', { bubbles: true }));
      }

      showNotification('Credentials filled successfully!', 'success');

    } catch (error) {
      console.error('Kitaab autofill error:', error);
      showNotification('Error filling credentials', 'error');
    } finally {
      btn.textContent = '🔐 Fill from Kitaab';
      btn.disabled = false;
    }
  });

  document.body.appendChild(btn);
  pw.setAttribute(KITAB_ATTR, '1');

  // Cleanup when pw removed from DOM
  const mo = new MutationObserver(() => {
    if (!pw.isConnected) {
      if (btn && btn.parentNode) btn.remove();
      try { aborter.abort(); } catch {}
      try { ro.disconnect(); } catch {}
      mo.disconnect();
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
}

function showEntrySelector(entries) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.5);
      z-index: 2147483648;
      display: flex;
      align-items: center;
      justify-content: center;
    `;

    const dialog = document.createElement('div');
    dialog.style.cssText = `
      background: white;
      border-radius: 8px;
      padding: 20px;
      max-width: 400px;
      width: 90%;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    `;

    dialog.innerHTML = `
      <h3 style="margin: 0 0 16px 0; color: #333;">Select Account</h3>
      <div id="entries-list"></div>
      <button id="cancel-btn" style="
        background: #6c757d;
        color: white;
        border: none;
        padding: 8px 16px;
        border-radius: 4px;
        cursor: pointer;
        margin-top: 16px;
      ">Cancel</button>
    `;

    const entriesList = dialog.querySelector('#entries-list');
    entries.forEach(entry => {
      const item = document.createElement('div');
      item.style.cssText = `
        padding: 12px;
        border: 1px solid #ddd;
        border-radius: 4px;
        margin-bottom: 8px;
        cursor: pointer;
        transition: background 0.2s;
      `;
      item.innerHTML = `
        <div style="font-weight: bold; color: #333;">${entry.origin || entry.url || 'Unknown'}</div>
        <div style="color: #666; font-size: 14px;">${entry.username_hint || 'No username hint'}</div>
      `;

      item.addEventListener('click', () => {
        document.body.removeChild(overlay);
        resolve(entry);
      });

      item.addEventListener('mouseenter', () => {
        item.style.background = '#f8f9fa';
      });

      item.addEventListener('mouseleave', () => {
        item.style.background = 'white';
      });

      entriesList.appendChild(item);
    });

    dialog.querySelector('#cancel-btn').addEventListener('click', () => {
      document.body.removeChild(overlay);
      resolve(null);
    });

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
  });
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
    z-index: 2147483649;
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

// Auto-save functionality (kept simple; per-form scope would be nicer)
let autoSaveTimeout = null;
let lastUsername = '';
let lastPassword = '';
let autoSaveEnabled = true;

// Load auto-save setting safely
if (isExtensionAvailable && chrome.storage && chrome.storage.sync && chrome.storage.sync.get) {
  try {
    chrome.storage.sync.get(['autoSaveEnabled'], (result) => {
      if (result && typeof result.autoSaveEnabled !== 'undefined') {
        autoSaveEnabled = !!result.autoSaveEnabled;
      }
    });
  } catch (err) {
    console.warn('Kitaab: storage access failed', err);
  }
}

function setupAutoSave(form) {
  if (!autoSaveEnabled || !form) return;

  const passwordField = form.querySelector('input[type="password"]');
  const usernameField = findUsernameField(form, passwordField);

  if (!usernameField || !passwordField) return;

  // Track username changes
  const onUserInput = (e) => {
    lastUsername = e.target.value;
    if (lastUsername && lastPassword) {
      scheduleAutoSave(form, usernameField, passwordField);
    }
  };

  // Track password changes
  const onPassInput = (e) => {
    lastPassword = e.target.value;
    if (lastUsername && lastPassword) {
      scheduleAutoSave(form, usernameField, passwordField);
    }
  };

  usernameField.addEventListener('input', onUserInput);
  passwordField.addEventListener('input', onPassInput);

  // Track form submission
  const onSubmit = () => {
    if (lastUsername && lastPassword) {
      showAutoSavePrompt(form, usernameField, passwordField);
    }
  };
  form.addEventListener('submit', onSubmit);

  // Cleanup if form removed
  const mo = new MutationObserver(() => {
    if (!form.isConnected) {
      usernameField.removeEventListener('input', onUserInput);
      passwordField.removeEventListener('input', onPassInput);
      form.removeEventListener('submit', onSubmit);
      mo.disconnect();
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
}

function scheduleAutoSave(form, usernameField, passwordField) {
  if (autoSaveTimeout) clearTimeout(autoSaveTimeout);

  autoSaveTimeout = setTimeout(() => {
    if (lastUsername && lastPassword) {
      showAutoSavePrompt(form, usernameField, passwordField);
    }
  }, 2000);
}

function showAutoSavePrompt(form, usernameField, passwordField) {
  if (form.querySelector('.kitaab-auto-save-prompt')) return;

  const prompt = document.createElement('div');
  prompt.className = 'kitaab-auto-save-prompt';
  prompt.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: white;
    border: 2px solid #1976d2;
    border-radius: 8px;
    padding: 16px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.15);
    z-index: 2147483648;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    max-width: 300px;
    animation: slideIn 0.3s ease-out;
  `;

  if (!document.querySelector('#kitaab-animations')) {
    const style = document.createElement('style');
    style.id = 'kitaab-animations';
    style.textContent = `
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  const domain = window.location.hostname;
  const url = window.location.origin;

  prompt.innerHTML = `
    <div style="display: flex; align-items: center; margin-bottom: 12px;">
      <div style="font-size: 20px; margin-right: 8px;">🔐</div>
      <div>
        <div style="font-weight: 600; color: #333;">Save to Kitaab?</div>
        <div style="font-size: 12px; color: #666;">${domain}</div>
      </div>
    </div>
    <div style="margin-bottom: 12px; font-size: 12px; color: #666;">
      Username: <strong>${escapeHtml(lastUsername)}</strong>
    </div>
    <div style="display: flex; gap: 8px; justify-content: flex-end;">
      <button class="kitaab-save-btn" style="
        background: #1976d2;
        color: white;
        border: none;
        padding: 6px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
      ">Save</button>
      <button class="kitaab-dismiss-btn" style="
        background: #6c757d;
        color: white;
        border: none;
        padding: 6px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
      ">Not now</button>
    </div>
  `;

  document.body.appendChild(prompt);

  prompt.querySelector('.kitaab-save-btn').addEventListener('click', async () => {
    try {
      await saveCredentials(url, lastUsername, lastPassword);
      showNotification('Credentials saved to Kitaab!', 'success');
      prompt.remove();
    } catch (error) {
      console.error('Kitaab: Failed to save credentials:', error);
      showNotification('Failed to save credentials', 'error');
    }
  });

  prompt.querySelector('.kitaab-dismiss-btn').addEventListener('click', () => {
    prompt.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => prompt.remove(), 300);
  });

  setTimeout(() => {
    if (document.body.contains(prompt)) {
      prompt.style.animation = 'slideOut 0.3s ease-out';
      setTimeout(() => { if (document.body.contains(prompt)) prompt.remove(); }, 300);
    }
  }, 10000);
}

async function saveCredentials(url, username, password) {
  if (!isExtensionAvailable) {
    throw new Error('Kitaab extension is not available');
  }
  try {
    const response = await sendMessage({
      type: 'ADD',
      origin: url,
      username: username,
      password: password
    });

    if (!response || !response.ok) {
      throw new Error(response?.error || 'Failed to save credentials');
    }
    return response;
  } catch (error) {
    console.error('Kitaab: Error saving credentials:', error);
    throw error;
  }
}

function findLoginForms() {
  const pwFields = Array.from(document.querySelectorAll('input[type="password"]'));
  pwFields.forEach(pw => {
    const form = pw.closest('form') || document;
    if (pw.getAttribute(KITAB_ATTR)) return;
    attachButton(pw, form);
    setupAutoSave(form);
  });
}

// Escape basic HTML to avoid injection in prompt
function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[m]);
}

// Debounced scan to avoid excessive work on heavy DOM mutations
let pendingScan = false;
let lastScanAt = 0;
const SCAN_DEBOUNCE_MS = 150;

function requestScan() {
  const now = Date.now();
  if (pendingScan) return;
  const delay = Math.max(0, SCAN_DEBOUNCE_MS - (now - lastScanAt));
  pendingScan = true;
  setTimeout(() => {
    lastScanAt = Date.now();
    pendingScan = false;
    try {
      findLoginForms();
    } catch (e) {
      console.warn('Kitaab: debounced scan failed', e);
    }
  }, delay);
}

if (isExtensionAvailable) {
  const obs = new MutationObserver(() => requestScan());
  obs.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('DOMContentLoaded', () => requestScan());
  requestScan();
} else {
  console.warn('Kitaab: Extension APIs not available. Auto-fill and auto-save features disabled.');
}
