// Account access uses HTTP-only website cookies. Passwords are submitted only to the
// configured CBS server and are never saved in extension storage.
const ACCOUNT_URL = `${CBS_SERVER_URL}/api/public/account`;
async function withDeadline(operation, milliseconds, parentSignal) {
  const controller = new AbortController();
  let timer;
  let cancel;
  const stopped = new Promise((_, reject) => {
    cancel = () => { controller.abort(); reject(new DOMException('Request cancelled.', 'AbortError')); };
    if (parentSignal?.aborted) { cancel(); return; }
    parentSignal?.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('The answer service took too long. Please try again.'));
    }, milliseconds);
  });
  try {
    return await Promise.race([stopped, Promise.resolve().then(() => {
      if (controller.signal.aborted) throw new DOMException('Request cancelled.', 'AbortError');
      return operation(controller.signal);
    })]);
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', cancel);
  }
}
// The signed-in member, or null when nobody is signed in on the website.
async function session() {
  const response = await apiFetch(ACCOUNT_URL);
  if (response.status === 401) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success || !result.account?.id) throw new Error(result?.error || 'Your account could not be loaded. Please try again.');
  return { user: { id: result.account.id, email: result.account.email || '' }, usage: result.usage };
}
async function apiFetch(url, options = {}) {
  return withDeadline(signal => fetchForAccount(url, { ...options, signal }), url === ACCOUNT_URL ? 8000 : 32000, options.signal);
}
async function fetchForAccount(url, options) {
  if (chrome.extension?.inIncognitoContext) throw new Error('Quizlith is not available in incognito. Use a normal browser window.');
  const headers = new Headers(options.headers);
  let { browserToken } = await chrome.storage.local.get('browserToken');
  if (!browserToken && url !== ACCOUNT_URL) {
    const registered = await apiFetch(ACCOUNT_URL, { signal: options.signal });
    if (registered.status === 401) return registered;
    if (!registered.ok) throw new Error('Your browser allowance could not be loaded. Please try again.');
    browserToken = (await chrome.storage.local.get('browserToken')).browserToken;
    if (!browserToken) throw new Error('Publish the latest account service and reload the extension.');
  }
  if (browserToken) headers.set('X-CBS-Browser', browserToken);
  const fetched = await fetch(url, { ...options, headers, cache: 'no-store', credentials: 'include' });
  // Read the body within the deadline too: headers alone do not finish a request.
  const response = new Response(await fetched.arrayBuffer(), { status: fetched.status, statusText: fetched.statusText, headers: fetched.headers });
  if (response.ok && url === ACCOUNT_URL && (!options.method || options.method === 'GET')) {
    const data = await response.clone().json().catch(() => ({}));
    if (data.browserToken) await chrome.storage.local.set({ browserToken: data.browserToken });
    if (data.preferences) await chrome.storage.local.set({ humanTyping: data.preferences.human_typing, typingSpeed: data.preferences.typing_speed ?? 1.5, cursorMoving: data.preferences.cursor_moving ?? true, answerBox: data.preferences.answer_box ?? true, errorNotify: data.preferences.error_notify ?? false, selectedTheme: data.preferences.theme, selectedProvider: data.preferences.ai_provider });
  }
  if (response.status === 401) await chrome.storage.local.remove(['lastResult', 'lastError']);
  return response;
}
async function usage() {
  const response = await apiFetch(ACCOUNT_URL);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.error || 'Unable to load remaining answers.');
  return result.usage;
}
async function authenticate(action, credentials = {}) {
  return withDeadline(async signal => {
    const response = await fetch(`${CBS_SERVER_URL}/api/public/member-auth`, {
      method: 'POST', credentials: 'include', cache: 'no-store', signal,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...credentials })
    });
    const result = await response.json().catch(() => null);
    if (!result) throw new Error('The Quizlith website could not be reached. Please try again in a moment.');
    if (!response.ok || !result.success) throw new Error(result.error || 'Unable to sign in. Please try again.');
    await chrome.storage.local.remove(['lastResult', 'lastError']);
    await chrome.storage.local.set({ accountChangedAt: Date.now() });
    return result;
  }, 8000);
}
globalThis.CBSAuth = { session, apiFetch, usage, authenticate };
