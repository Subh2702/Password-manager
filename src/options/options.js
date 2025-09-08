
// src/options/options.js
async function call(type, payload={}) {
  const res = await chrome.runtime.sendMessage({ type, ...payload });
  if (!res?.ok) throw new Error(res?.error || 'Unknown');
  return res;
}

const idleMin = document.querySelector('#idleMin');
const saveBtn = document.querySelector('#saveBtn');
const lockBtn = document.querySelector('#lockBtn');
const exportBtn = document.querySelector('#exportBtn');
const download = document.querySelector('#download');

saveBtn.addEventListener('click', async () => {
  const ms = Math.max(1, Number(idleMin.value)) * 60 * 1000;
  await call('SET_IDLE', { ms });
  alert('Saved.');
});

lockBtn.addEventListener('click', async () => {
  await call('LOCK');
  alert('Vault locked.');
});

exportBtn.addEventListener('click', async () => {
  try {
    const exp = await call('EXPORT');
    const blob = new Blob([JSON.stringify(exp.export, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    download.href = url;
    download.classList.remove('hidden');
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) {
    alert('Unlock the vault to export.');
  }
});
