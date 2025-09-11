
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
const importFormat = document.querySelector('#importFormat');
const importFile = document.querySelector('#importFile');
const importBtn = document.querySelector('#importBtn');
const importResults = document.querySelector('#importResults');
const importedCount = document.querySelector('#importedCount');
const importErrors = document.querySelector('#importErrors');
const autoSaveEnabled = document.querySelector('#autoSaveEnabled');
const saveAutoSaveBtn = document.querySelector('#saveAutoSaveBtn');

saveBtn.addEventListener('click', async () => {
  const ms = Math.max(1, Number(idleMin.value)) * 60 * 1000;
  await call('SET_IDLE', { ms });
  alert('Saved.');
});

lockBtn.addEventListener('click', async () => {
  await call('LOCK');
  alert('Vault locked.');
});

importBtn.addEventListener('click', async () => {
  const file = importFile.files[0];
  if (!file) {
    alert('Please select a file to import.');
    return;
  }
  
  try {
    const text = await file.text();
    const format = importFormat.value;
    
    importBtn.disabled = true;
    importBtn.textContent = 'Importing...';
    
    const result = await call('IMPORT', { importData: text, format });
    
    // Show results
    importedCount.textContent = `Successfully imported: ${result.imported.length} entries`;
    importedCount.style.color = '#28a745';
    
    if (result.errors.length > 0) {
      importErrors.innerHTML = '<h5>Errors:</h5><ul>' + 
        result.errors.map(error => `<li>${error}</li>`).join('') + 
        '</ul>';
      importErrors.style.color = '#dc3545';
    } else {
      importErrors.innerHTML = '';
    }
    
    importResults.classList.remove('hidden');
    
  } catch (e) {
    alert(`Import failed: ${e.message}`);
  } finally {
    importBtn.disabled = false;
    importBtn.textContent = 'Import';
  }
});

saveAutoSaveBtn.addEventListener('click', async () => {
  try {
    await chrome.storage.sync.set({ autoSaveEnabled: autoSaveEnabled.checked });
    alert('Auto-save settings saved.');
  } catch (e) {
    alert('Failed to save auto-save settings.');
  }
});

// Load auto-save settings on page load
chrome.storage.sync.get(['autoSaveEnabled'], (result) => {
  if (result.autoSaveEnabled !== undefined) {
    autoSaveEnabled.checked = result.autoSaveEnabled;
  }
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
