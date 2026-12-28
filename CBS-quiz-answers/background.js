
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
async function showError(tabId, message) {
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
    await showError(tabId, 'Quizlith is not available in incognito. Use a normal browser window.');
    return;
  }

  const requestId = ++requestCount;
  const isStale = () => requestId !== requestCount;

  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;

  const session = await CBSAuth.session();
  if (isStale()) return;
  if (!session) {
    await showSignInRequired(tabId);
    return;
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

  try {
    response = await CBSAuth.apiFetch(CBS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        question: detected.question,
        options: detected.options || [],
        type: detected.type || "unknown",
        brief: true // The panel shows the answer only, so skip the explanation.
      }),
      signal: controller.signal
    });

    result = await response.json();
  } catch (error) {
    // A newer request replaced this one: drop it quietly.
    if (isStale() || error.name === "AbortError") return;

    throw new Error(error.message || (response
      ? "Invalid response from AI backend."
      : "Could not reach the answer service. Check your internet connection."));
  }

  if (isStale()) return;

  if (response.status === 401) {
    await showSignInRequired(tabId);
    return;
  }

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "AI could not generate an answer."
    );
  }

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
      await showError(tab.id, error.message);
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
    await showError(tabId, error.message);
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
      activeController?.abort();
      void (async () => {
        await chrome.storage.local.remove(['lastResult', 'lastError']);
        await chrome.storage.local.set({ accountChangedAt: Date.now() });
        sendResponse({ success: true });
      })().catch(() => sendResponse({ success: false }));
      return true;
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
