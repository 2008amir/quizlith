// Runs only on the configured website, in its top frame. It carries appearance preferences
// and "the account changed" notices. No sign-in credentials pass through it.
(() => {
  if (window.top !== window || window.location.origin !== new URL(CBS_SERVER_URL).origin) return;
  let nonce = null;
  const send = (action, preferences) => {
    if (nonce) window.postMessage({ channel: 'cbs-account-bridge', direction: 'extension', nonce, action, preferences }, window.location.origin);
  };
  const savedPreferences = async () => { const saved = await chrome.storage.local.get(['selectedTheme', 'selectedProvider']); return { theme: saved.selectedTheme || 'light', aiProvider: saved.selectedProvider || 'gemini' }; };
  window.addEventListener('message', async event => {
    if (event.source !== window || event.origin !== window.location.origin || event.data?.channel !== 'cbs-account-bridge' || event.data?.direction !== 'website' || typeof event.data.nonce !== 'string') return;
    const action = event.data.action;
    if (!['HELLO', 'ACCOUNT_CHANGED', 'SET_PREFERENCES'].includes(action)) return;
    nonce = event.data.nonce;
    try {
      if (action === 'HELLO') { send('PREFERENCES', await savedPreferences()); return; }
      const result = await chrome.runtime.sendMessage({ action: `WEBSITE_${action}`, ...(action === 'SET_PREFERENCES' ? { preferences: event.data.preferences } : {}) });
      if (result?.success) send('PREFERENCES', await savedPreferences());
    } catch { /* An extension update can invalidate the old script; reloading restores it. */ }
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.accountChangedAt) send('ACCOUNT_CHANGED');
    if (area === 'local' && (changes.selectedTheme || changes.selectedProvider || changes.accountChangedAt)) void savedPreferences().then(preferences => send('PREFERENCES', preferences));
  });
  window.postMessage({ channel: 'cbs-account-ready' }, window.location.origin);
})();
