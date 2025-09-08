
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
  const salt = await ensureSalt();
  const key = await deriveKey(password, salt);
  // quick test decrypt? Not possible yet; just mark unlocked.
  state.key = key;
  state.unlocked = true;
  touch();
  await chrome.storage.session.set({ unlocked: true });
  return { ok: true };
}

async function requireUnlocked() {
  if (!state.unlocked || !state.key) throw new Error('LOCKED');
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
        default:
          sendResponse({ ok: false, error: 'UNKNOWN_MSG' });
      }
    } catch (e) {
      sendResponse({ ok: false, error: String(e.message || e) });
    }
  })();
  return true; // async
});

// Autofill helper from content script
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'LOOKUP_FOR_TAB') {
    (async () => {
      try {
        await requireUnlocked();
        const url = new URL(msg.url);
        const origin = url.origin;
        const entries = await listByOrigin(origin);
        sendResponse({ ok: true, entries });
      } catch (e) {
        sendResponse({ ok: false, error: String(e.message || e) });
      }
    })();
    return true;
  }
});
