
// src/content.js
const KITAB_ATTR = 'data-kitaab-attached';

function findLoginForms() {
  const pwFields = Array.from(document.querySelectorAll('input[type="password"]'));
  pwFields.forEach(pw => {
    const form = pw.closest('form') || document;
    if (pw.getAttribute(KITAB_ATTR)) return;
    attachButton(pw, form);
  });
}

function attachButton(pw, form) {
  const btn = document.createElement('button');
  btn.textContent = 'Fill from Kitaab';
  btn.type = 'button';
  btn.style.position = 'absolute';
  btn.style.zIndex = 2147483647;
  btn.style.padding = '4px 8px';
  btn.style.fontSize = '12px';
  btn.style.borderRadius = '8px';
  btn.style.border = '1px solid #ccc';
  btn.style.background = 'white';
  btn.style.cursor = 'pointer';

  function place() {
    const rect = pw.getBoundingClientRect();
    btn.style.left = `${window.scrollX + rect.right - 120}px`;
    btn.style.top = `${window.scrollY + rect.top - 32}px`;
  }
  place();
  window.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);

  btn.addEventListener('click', async () => {
    const res = await chrome.runtime.sendMessage({ type: 'LOOKUP_FOR_TAB', url: location.href });
    if (!res?.ok) {
      alert('Kitaab locked or unavailable.');
      return;
    }
    if (!res.entries.length) {
      alert('No saved credentials for this site.');
      return;
    }
    // For now pick first; could add a selector UI
    const entry = res.entries[0];
    const dec = await chrome.runtime.sendMessage({ type: 'DECRYPT', entry });
    if (!dec?.ok) {
      alert('Unable to decrypt entry. Is vault unlocked?');
      return;
    }
    const { username, password } = dec.data;
    // Try to find username field near password
    let userField = form.querySelector('input[type="email"], input[name*=user i], input[name*=email i], input[type="text"]');
    if (!userField) {
      // Fallback: the previous input before password
      const inputs = Array.from(form.querySelectorAll('input'));
      const idx = inputs.indexOf(pw);
      if (idx > 0) userField = inputs[idx-1];
    }
    if (userField) userField.value = username;
    pw.value = password;
  });

  document.body.appendChild(btn);
  pw.setAttribute(KITAB_ATTR, '1');
}

const obs = new MutationObserver(() => findLoginForms());
obs.observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener('DOMContentLoaded', findLoginForms);
findLoginForms();
