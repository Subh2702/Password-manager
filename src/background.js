
// src/background.js
import { openDB, getMeta, setMeta, listEntries, listByOrigin, putEntry, deleteEntry } from './db.js';
import { deriveKey, genSalt, encryptJSON, decryptJSON } from './crypto.js';

let state = {
  unlocked: false,
  key: null, // CryptoKey
  lastActiveAt: Date.now(),
  idleMs: 5 * 60 * 1000, // default 5 min
};

chrome.runtime.onInstalled.addListener(() => {
  console.log('Kitaab installed.');
});

// Restore state on startup
chrome.runtime.onStartup.addListener(async () => {
  console.log('Kitaab: Extension started, checking session state');
  try {
    const session = await chrome.storage.session.get(['unlocked']);
    if (session.unlocked) {
      console.log('Kitaab: Session indicates vault should be unlocked, but key is not available');
      // Don't restore unlocked state without the key for security
      state.unlocked = false;
      state.key = null;
    }
  } catch (error) {
    console.log('Kitaab: Could not restore session state:', error);
  }
});

// Periodic idle lock
setInterval(async () => {
  if (state.unlocked && Date.now() - state.lastActiveAt > state.idleMs) {
    await lock();
  }
}, 5000);

function touch() {
  state.lastActiveAt = Date.now();
}

async function lock() {
  state.unlocked = false;
  state.key = null;
  await chrome.storage.session.set({ unlocked: false });
}

async function ensureSalt() {
  let salt = await getMeta('kdf_salt');
  if (!salt) {
    salt = genSalt();
    await setMeta('kdf_salt', salt);
  }
  return salt;
}

async function tryUnlock(password) {
  console.log('Kitaab: Attempting to unlock vault');
  const salt = await ensureSalt();
  const key = await deriveKey(password, salt);
  // Verify key using sentinel; create sentinel on first run
  const verified = await verifyOrCreateSentinel(key);
  if (!verified) {
    await lock();
    return { ok: false, error: 'INVALID_PASSWORD' };
  }
  state.key = key;
  state.unlocked = true;
  touch();
  await chrome.storage.session.set({ unlocked: true });
  console.log('Kitaab: Vault unlocked successfully');
  return { ok: true };
}

async function importPasswords(importData, format, key) {
  const imported = [];
  const errors = [];
  
  try {
    let entries = [];
    
    switch (format) {
      case 'bitwarden':
        entries = parseBitwarden(importData);
        break;
      case '1password':
        entries = parse1Password(importData);
        break;
      case 'lastpass':
        entries = parseLastPass(importData);
        break;
      case 'chrome':
        entries = parseChrome(importData);
        break;
      case 'firefox':
        entries = parseFirefox(importData);
        break;
      case 'kitaab':
        entries = parseKitaab(importData);
        break;
      default:
        throw new Error(`Unsupported import format: ${format}`);
    }
    
    for (const entry of entries) {
      try {
        if (!entry.origin || !entry.username || !entry.password) {
          errors.push(`Skipping entry with missing data: ${JSON.stringify(entry)}`);
          continue;
        }
        
        // Check if entry already exists
        const existing = await listByOrigin(entry.origin);
        const duplicate = existing.find(e => e.username_hint === entry.username);
        
        if (duplicate) {
          errors.push(`Entry already exists for ${entry.origin} with username ${entry.username}`);
          continue;
        }
        
        // Encrypt and store
        const payload = await encryptJSON({ username: entry.username, password: entry.password }, key);
        const id = crypto.randomUUID();
        await putEntry({ 
          id, 
          origin: entry.origin, 
          iv: payload.iv, 
          ciphertext: payload.ciphertext, 
          username_hint: entry.username 
        });
        
        imported.push({ origin: entry.origin, username: entry.username });
      } catch (error) {
        errors.push(`Error importing entry for ${entry.origin}: ${error.message}`);
      }
    }
    
  } catch (error) {
    errors.push(`Import failed: ${error.message}`);
  }
  
  return { imported, errors };
}

function parseBitwarden(data) {
  const json = JSON.parse(data);
  if (!json.items) throw new Error('Invalid Bitwarden export format');
  
  return json.items
    .filter(item => item.type === 1 && item.login) // Only login items
    .map(item => ({
      origin: item.login.uris?.[0]?.uri || '',
      username: item.login.username || '',
      password: item.login.password || ''
    }))
    .filter(entry => entry.origin && entry.username && entry.password);
}

function parse1Password(data) {
  const json = JSON.parse(data);
  if (!json.accounts) throw new Error('Invalid 1Password export format');
  
  const entries = [];
  json.accounts.forEach(account => {
    if (account.vaults) {
      account.vaults.forEach(vault => {
        if (vault.items) {
          vault.items.forEach(item => {
            if (item.category === 'LOGIN' && item.details) {
              const fields = item.details.fields || [];
              const usernameField = fields.find(f => f.designation === 'username');
              const passwordField = fields.find(f => f.designation === 'password');
              const urlField = fields.find(f => f.designation === 'URL');
              
              if (usernameField && passwordField) {
                entries.push({
                  origin: urlField?.value || item.overview?.url || '',
                  username: usernameField.value || '',
                  password: passwordField.value || ''
                });
              }
            }
          });
        }
      });
    }
  });
  
  return entries.filter(entry => entry.origin && entry.username && entry.password);
}

function parseLastPass(data) {
  const lines = data.split('\n');
  const entries = [];
  
  for (const line of lines) {
    if (line.trim() && !line.startsWith('#')) {
      const parts = line.split(',');
      if (parts.length >= 3) {
        entries.push({
          origin: parts[0] || '',
          username: parts[1] || '',
          password: parts[2] || ''
        });
      }
    }
  }
  
  return entries.filter(entry => entry.origin && entry.username && entry.password);
}

function parseChrome(data) {
  const json = JSON.parse(data);
  if (!Array.isArray(json)) throw new Error('Invalid Chrome export format');
  
  return json
    .filter(item => item.url && item.username && item.password)
    .map(item => ({
      origin: item.url,
      username: item.username,
      password: item.password
    }));
}

function parseFirefox(data) {
  const json = JSON.parse(data);
  if (!json.logins) throw new Error('Invalid Firefox export format');
  
  return json.logins
    .filter(login => login.hostname && login.username && login.password)
    .map(login => ({
      origin: login.hostname,
      username: login.username,
      password: login.password
    }));
}

function parseKitaab(data) {
  const json = JSON.parse(data);
  if (!json.entries) throw new Error('Invalid Kitaab export format');
  
  return json.entries.map(entry => ({
    origin: entry.origin,
    username: entry.username_hint || '',
    password: 'ENCRYPTED' // Would need decryption with original key
  }));
}

async function requireUnlocked() {
  if (!state.unlocked || !state.key) throw new Error('LOCKED');
}

// Verify that the provided key can decrypt a stored sentinel. If sentinel
// doesn't exist yet (first run), create it with the provided key.
async function verifyOrCreateSentinel(key) {
  try {
    const sentinel = await getMeta('sentinel');
    if (!sentinel) {
      const payload = await encryptJSON({ v: 'kitaab-sentinel-1' }, key);
      await setMeta('sentinel', payload);
      return true;
    }
    try {
      const dec = await decryptJSON(sentinel, key);
      return dec && dec.v === 'kitaab-sentinel-1';
    } catch (e) {
      return false;
    }
  } catch (e) {
    console.warn('Kitaab: Sentinel verification error:', e);
    return false;
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      switch (msg.type) {
        case 'PING':
          touch();
          sendResponse({ ok: true, unlocked: state.unlocked });
          break;
        case 'UNLOCK':
          {
            const { password } = msg;
            const res = await tryUnlock(password);
            sendResponse(res);
          }
          break;
        case 'LOCK':
          await lock();
          sendResponse({ ok: true });
          break;
        case 'SET_IDLE':
          state.idleMs = Math.max(60_000, Number(msg.ms) || state.idleMs);
          touch();
          sendResponse({ ok: true, idleMs: state.idleMs });
          break;
        case 'LIST':
          await requireUnlocked();
          {
            const entries = await listEntries();
            sendResponse({ ok: true, entries });
          }
          break;
        case 'LIST_FOR_ORIGIN':
          await requireUnlocked();
          {
            const entries = await listByOrigin(msg.origin);
            sendResponse({ ok: true, entries });
          }
          break;
        case 'LOOKUP_FOR_TAB':
          console.log('Kitaab: LOOKUP_FOR_TAB request for URL:', msg.url);
          console.log('Kitaab: Current state - unlocked:', state.unlocked, 'hasKey:', !!state.key);
          await requireUnlocked();
          {
            // Harden URL parsing: fall back to sender.tab.url; handle invalid URLs
            let origin = '';
            try {
              const rawUrl = msg.url || (sender && sender.tab && sender.tab.url) || '';
              if (!rawUrl) throw new Error('No URL');
              const url = new URL(rawUrl);
              origin = url.origin;
            } catch (e) {
              console.warn('Kitaab: Invalid URL for LOOKUP_FOR_TAB:', e?.message || e);
              sendResponse({ ok: true, entries: [] });
              break;
            }
            console.log('Kitaab: Looking up entries for origin:', origin);
            const entries = await listByOrigin(origin);
            console.log('Kitaab: Found entries:', entries.length);
            sendResponse({ ok: true, entries });
          }
          break;
        case 'ADD':
          await requireUnlocked();
          {
            const { origin, username, password } = msg;
            const payload = await encryptJSON({ username, password }, state.key);
            const id = crypto.randomUUID();
            await putEntry({ id, origin, iv: payload.iv, ciphertext: payload.ciphertext, username_hint: username });
            touch();
            sendResponse({ ok: true, id });
          }
          break;
        case 'UPDATE':
          await requireUnlocked();
          {
            const { id, origin, username, password } = msg;
            const payload = await encryptJSON({ username, password }, state.key);
            await putEntry({ id, origin, iv: payload.iv, ciphertext: payload.ciphertext, username_hint: username });
            touch();
            sendResponse({ ok: true });
          }
          break;
        case 'DELETE':
          await requireUnlocked();
          await deleteEntry(msg.id);
          touch();
          sendResponse({ ok: true });
          break;
        case 'DECRYPT':
          await requireUnlocked();
          {
            const { entry } = msg;
            const data = await decryptJSON({ iv: entry.iv, ciphertext: entry.ciphertext }, state.key);
            sendResponse({ ok: true, data });
          }
          break;
        case 'EXPORT':
          await requireUnlocked();
          {
            const salt = await getMeta('kdf_salt');
            const entries = await listEntries();
            sendResponse({ ok: true, export: { salt, entries, version: 1 } });
          }
          break;
        case 'IMPORT':
          await requireUnlocked();
          {
            const { importData, format } = msg;
            const result = await importPasswords(importData, format, state.key);
            sendResponse({ ok: true, imported: result.imported, errors: result.errors });
          }
          break;
        default:
          sendResponse({ ok: false, error: 'UNKNOWN_MSG' });
      }
    } catch (e) {
      sendResponse({ ok: false, error: String(e.message || e) });
    }
  })();
  return true; // async
});
