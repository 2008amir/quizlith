
const MENU_ID = "cbs-solve-quiz";
importScripts("config.js", "auth-client.js"); // defines CBS_API_URL

// Create the right-click menu.
chrome.runtime.onInstalled.addListener(details => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Solve with Quizlith",
      contexts: ["page", "selection"]
    });
  });

  if(details.reason === 'install') void chrome.tabs.create({url:`${CBS_SITE_URL}/`});
  void chrome.runtime.setUninstallURL(`${CBS_SITE_URL}/goodbye`);
  console.log("CBS-quiz-answers installed.");
});

chrome.runtime.onStartup?.addListener(() => { void chrome.runtime.setUninstallURL(`${CBS_SITE_URL}/goodbye`); });

// Display an error in the floating panel.
async function showError(tabId, message, alreadyLogged = false) {
  if (!alreadyLogged) void reportError('extension', message, tabId);
  try {
    await chrome.tabs.sendMessage(tabId, {
      action: "SHOW_ANSWER_PANEL",
      result: {
        success: false,
        error: message
      }
    });
  } catch (error) {
    console.error("Could not display error:", error.message);
  }
}

async function showSignInRequired(tabId) {
  await chrome.tabs.sendMessage(tabId, {
    action: "SHOW_ANSWER_PANEL",
    result: {
      success: false,
      signInRequired: true,
      error: "Sign in to continue using",
      solverName: "Quizlith"
    }
  });
}

// Errors the server cannot see (no connection, time-outs, nothing detected) are sent to the
// admin error log. Ones that cannot be sent now wait in storage for the next attempt.
async function reportError(stage, message, tabId, detail = '') {
  try {
    let host = '';
    try { host = new URL((await chrome.tabs.get(tabId)).url || '').host; } catch {}
    const entry = { stage, message: String(message || '').slice(0, 500), detail: String(detail || '').slice(0, 500), host, version: chrome.runtime.getManifest?.().version || '', at: Date.now() };
    const { pendingErrors = [] } = await chrome.storage.local.get('pendingErrors');
    const queue = [...(Array.isArray(pendingErrors) ? pendingErrors : []), entry].slice(-30);
    await chrome.storage.local.set({ pendingErrors: queue });
    await flushErrors();
  } catch {}
}
let flushing = false;
async function flushErrors() {
  if (flushing) return;
  flushing = true;
  try {
    const { pendingErrors = [] } = await chrome.storage.local.get('pendingErrors');
    if (!Array.isArray(pendingErrors) || !pendingErrors.length) return;
    const response = await CBSAuth.apiFetch(`${CBS_SERVER_URL}/api/public/error-report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ errors: pendingErrors }) });
    // Signed out: nobody to attribute them to, so they are dropped rather than kept forever.
    if (response.ok || response.status === 401 || response.status === 400) {
      const now = (await chrome.storage.local.get('pendingErrors')).pendingErrors || [];
      await chrome.storage.local.set({ pendingErrors: now.filter(item => !pendingErrors.some(sent => sent.at === item.at && sent.message === item.message)) });
    }
  } catch {} finally { flushing = false; }
}
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
// A confirmed sign-in is trusted for a few minutes so each answer does not start with an extra check.
let signedInUntil = 0;

// Analyze the question and request an AI answer.

// Only the newest request counts: starting a new one drops the one in progress.
let requestCount = 0;
let activeController = null;

async function solveActiveTab(tabId) {
  if (!tabId) {
    throw new Error("No active browser tab found.");
  }

  const tab = chrome.tabs.get ? await chrome.tabs.get(tabId) : null;
  if (chrome.extension?.inIncognitoContext || tab?.incognito) {
    await showError(tabId, 'Quizlith is not available in incognito. Use a normal browser window.', true);
    return;
  }

  const requestId = ++requestCount;
  const isStale = () => requestId !== requestCount;

  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;

  if (Date.now() > signedInUntil) {
    const session = await CBSAuth.session();
    if (isStale()) return;
    if (!session) {
      await showSignInRequired(tabId);
      return;
    }
    signedInUntil = Date.now() + 5 * 60_000;
  }
  // Detect the question first.
  const detected = await chrome.tabs.sendMessage(tabId, {
    action: "ANALYZE_QUIZ"
  });

  if (!detected || !detected.success) {
    await showError(
      tabId,
      detected?.error || "No question was detected."
    );
    return;
  }

  if (isStale()) return;

  // Show the loading panel immediately after detection.
  await chrome.tabs.sendMessage(tabId, {
    action: "SHOW_ANSWER_PANEL",
    result: {
      success: true,
      loading: true,
      question: detected.question
    }
  });

  // Request the AI answer.
  let response;
  let result;

  const body = JSON.stringify({
    question: detected.question,
    options: detected.options || [],
    type: detected.type || "unknown",
    brief: true // The panel shows the answer only, so skip the explanation.
  });

  // A dropped connection or a gateway hiccup is tried again quietly before it becomes an error.
  for (let tryNumber = 0; ; tryNumber++) {
    response = undefined;
    try {
      response = await CBSAuth.apiFetch(CBS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: controller.signal
      });
      result = await response.json();
      if (response.status >= 502 && response.status <= 504 && tryNumber < 1 && !isStale()) {
        await wait(400);
        continue;
      }
      break;
    } catch (error) {
      // A newer request replaced this one: drop it quietly.
      if (isStale() || error.name === "AbortError") return;
      const timedOut = /took too long/.test(error.message || '');
      if (!timedOut && tryNumber < 2) {
        await wait(400 * (tryNumber + 1));
        if (isStale()) return;
        continue;
      }
      const shown = timedOut ? error.message : response
        ? "The answer service sent an unreadable reply. Please try again."
        : "Could not reach the answer service. Check your internet connection.";
      void reportError('connection', shown, tabId, `${error.name || 'Error'}: ${error.message || ''}${response ? ` (status ${response.status})` : ''} after ${tryNumber + 1} tries`);
      const failure = new Error(shown);
      failure.alreadyLogged = true;
      throw failure;
    }
  }

  if (isStale()) return;

  if (response.status === 401) {
    signedInUntil = 0;
    await showSignInRequired(tabId);
    return;
  }

  if (!response.ok || !result.success) {
    // The server recorded this one itself.
    const failure = new Error(result.error || "AI could not generate an answer.");
    failure.alreadyLogged = true;
    throw failure;
  }
  void flushErrors();

  const completeResult = {
    ...detected,
    ...result,
    success: true,
    question: detected.question,
    options: detected.options || [],
    type: detected.type || "unknown"
  };

  await chrome.storage.local.set({
    lastResult: completeResult,
    lastError: null
  });

  // Replace loading state with the correct option.
  await chrome.tabs.sendMessage(tabId, {
    action: "SHOW_ANSWER_PANEL",
    result: completeResult
  });
}


// Right-click handler.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;

  try {
    await solveActiveTab(tab?.id);
  } catch (error) {
    console.error("Right-click error:", error.message);

    if (tab?.id) {
      await showError(tab.id, error.message, error.alreadyLogged === true);
    }
  }
});

// Keyboard shortcut handler. Chrome's own shortcut and the page's key listener can both
// report the same key press, so a second report for the same tab right after the first is dropped.
let lastShortcut = { tabId: null, at: 0 };
async function solveFromShortcut(tabId) {
  if (!tabId) return;
  const now = Date.now();
  if (lastShortcut.tabId === tabId && now - lastShortcut.at < 800) return;
  lastShortcut = { tabId, at: now };
  try {
    await solveActiveTab(tabId);
  } catch (error) {
    console.error("Keyboard shortcut error:", error.message);
    await showError(tabId, error.message, error.alreadyLogged === true);
  }
}
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "solve-quiz") return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await solveFromShortcut(tab?.id);
  } catch (error) {
    console.error("Keyboard shortcut error:", error.message);
  }
});

// Messages from popup and other extension scripts.
chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {

    // Ctrl+Shift+2 pressed on the page itself (works even when Chrome has not assigned the shortcut).
    if (message.action === 'SOLVE_SHORTCUT') {
      if (sender.tab?.id && sender.frameId === 0) void solveFromShortcut(sender.tab.id);
      sendResponse({ success: true });
      return false;
    }

    if (message.action === 'UPDATE_PREFERENCES' || message.action === 'WEBSITE_SET_PREFERENCES') {
      if (message.action === 'WEBSITE_SET_PREFERENCES') {
        let trusted=false;try{trusted=sender.frameId===0 && new URL(sender.url||'').origin===new URL(CBS_SERVER_URL).origin && !sender.tab?.incognito;}catch{}
        if(!trusted){sendResponse({success:false});return false;}
      } else if(sender.tab) { sendResponse({success:false});return false; }
      void (async()=>{
        const preferences=message.preferences;
        if (message.action === 'UPDATE_PREFERENCES' && preferences?.aiProvider) throw new Error('Choose your AI model on the website.');
        if(!preferences || (preferences.theme && !['light','dark','glass'].includes(preferences.theme)) || (preferences.aiProvider && !['multi','gemini','openai','openrouter','groq'].includes(preferences.aiProvider)) || (preferences.typingSpeed !== undefined && ![1,1.5,2,2.5,3].includes(preferences.typingSpeed)) || (preferences.humanTyping !== undefined && typeof preferences.humanTyping !== 'boolean') || (preferences.cursorMoving !== undefined && typeof preferences.cursorMoving !== 'boolean') || (preferences.answerBox !== undefined && typeof preferences.answerBox !== 'boolean') || (preferences.errorNotify !== undefined && typeof preferences.errorNotify !== 'boolean')) throw new Error('Invalid preferences.');
        const session=await CBSAuth.session();
        const toSave={...preferences.theme?{theme:preferences.theme}:{},...(preferences.humanTyping!==undefined?{humanTyping:preferences.humanTyping}:{}),...(preferences.typingSpeed!==undefined?{typingSpeed:preferences.typingSpeed}:{}),...(preferences.cursorMoving!==undefined?{cursorMoving:preferences.cursorMoving}:{}),...(preferences.answerBox!==undefined?{answerBox:preferences.answerBox}:{}),...(preferences.errorNotify!==undefined?{errorNotify:preferences.errorNotify}:{})};
        if(session && Object.keys(toSave).length){const response=await CBSAuth.apiFetch(`${CBS_SERVER_URL}/api/public/account`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(toSave)});if(!response.ok)throw new Error('Your preferences could not be saved. Please retry.');}
        await chrome.storage.local.set({...preferences.theme?{selectedTheme:preferences.theme}:{},...preferences.aiProvider?{selectedProvider:preferences.aiProvider}:{},...(preferences.typingSpeed !== undefined ? {typingSpeed:preferences.typingSpeed} : {}),...(preferences.humanTyping !== undefined ? {humanTyping:preferences.humanTyping} : {}),...(preferences.cursorMoving !== undefined ? {cursorMoving:preferences.cursorMoving} : {}),...(preferences.answerBox !== undefined ? {answerBox:preferences.answerBox} : {}),...(preferences.errorNotify !== undefined ? {errorNotify:preferences.errorNotify} : {})});
        sendResponse({success:true});
      })().catch(error=>sendResponse({success:false,error:error.message}));
      return true;
    }

    // The member signed in, out or switched account on the website.
    if (message.action === 'WEBSITE_ACCOUNT_CHANGED') {
      let trusted = false;
      try { trusted = sender.frameId === 0 && new URL(sender.url || '').origin === new URL(CBS_SERVER_URL).origin && !sender.tab?.incognito; } catch {}
      if (!trusted) { sendResponse({ success: false }); return false; }
      requestCount++;
      signedInUntil = 0;
      activeController?.abort();
      void (async () => {
        await chrome.storage.local.remove(['lastResult', 'lastError']);
        await chrome.storage.local.set({ accountChangedAt: Date.now() });
        sendResponse({ success: true });
      })().catch(() => sendResponse({ success: false }));
      return true;
    }

    // The answer arrived but the page would not take it.
    if (message.action === 'REPORT_ERROR') {
      if (sender.tab?.id && typeof message.message === 'string') void reportError('page', message.message, sender.tab.id);
      sendResponse({ success: true });
      return false;
    }

    if (message.action === "GET_USAGE") {
      if (sender.tab?.incognito || chrome.extension?.inIncognitoContext) {
        sendResponse({ success: false, error: 'Quizlith is not available in incognito.' });
      } else {
        CBSAuth.usage().then(usage => sendResponse({ success: true, usage }))
          .catch(error => sendResponse({ success: false, error: error.message }));
      }
      return true;
    }

    if (message.action === "GET_LAST_RESULT") {
      chrome.storage.local.get(
        ["lastResult", "lastError"],
        sendResponse
      );

      return true;
    }

    if (message.action === "CLEAR_LAST_RESULT") {
      chrome.storage.local.remove(
        ["lastResult", "lastError"],
        () => sendResponse({ success: true })
      );

      return true;
    }

    return false;
  }
);
