// One light-first palette for the popup and floating answer panel.
globalThis.CBSTheme = (() => {
  const palettes = {
    light: {
      bg: '#f4f8f7', card: '#ffffff', inset: '#f7faf9', soft: '#e8f2ef',
      text: '#203c3d', muted: '#637b7b', border: '#dce7e4', accent: '#17665f',
      answer: '#edf7f2', answerText: '#18574e', answerBorder: '#c7e4d9',
      error: '#a92d50', errorBg: '#fff1f5', errorBorder: '#f2c4d2',
      success: '#207857', warning: '#8a611e', blur: 'none', scheme: 'light'
    },
    dark: {
      bg: '#132326', card: '#1b3033', inset: '#162a2d', soft: '#244044',
      text: '#eef7f4', muted: '#abc4c2', border: '#355356', accent: '#8bd9c2',
      answer: '#203c35', answerText: '#c2efde', answerBorder: '#457565',
      error: '#ffb3ca', errorBg: '#482437', errorBorder: '#a85573',
      success: '#86d8b6', warning: '#edd19b', blur: 'none', scheme: 'dark'
    },
    glass: {
      bg: 'rgba(242,249,246,.9)', card: 'rgba(255,255,255,.8)',
      inset: 'rgba(255,255,255,.55)', soft: 'rgba(213,236,226,.65)',
      text: '#203c3d', muted: '#526f6b', border: 'rgba(130,179,164,.45)', accent: '#17665f',
      answer: 'rgba(224,244,235,.8)', answerText: '#18574e', answerBorder: 'rgba(122,191,164,.6)',
      error: '#a92d50', errorBg: 'rgba(255,237,244,.8)', errorBorder: '#efb6c9',
      success: '#207857', warning: '#8a611e', blur: 'blur(20px)', scheme: 'light'
    }
  };
  let current = 'light';
  const subscribers = new Set();
  const normalize = value => Object.hasOwn(palettes, value) ? value : 'light';
  function apply(element, value = current) {
    const theme = normalize(value);
    element.dataset.cbsTheme = theme;
    for (const [key, color] of Object.entries(palettes[theme])) element.style.setProperty(`--cbs-${key}`, color);
    element.style.colorScheme = palettes[theme].scheme;
  }
  function update(value) { current = normalize(value); subscribers.forEach(listener => listener(current)); }
  const ready = chrome.storage.local.get('selectedTheme').then(saved => update(saved.selectedTheme));
  chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.selectedTheme) update(changes.selectedTheme.newValue); });
  return {
    apply, ready,
    subscribe(listener) { subscribers.add(listener); listener(current); },
    async set(value) {
      const next=normalize(value);
      if (chrome.runtime?.sendMessage) {
        const result=await chrome.runtime.sendMessage({action:'UPDATE_PREFERENCES',preferences:{theme:next}});
        if(!result?.success) throw new Error(result?.error||'Your appearance could not be saved. Please retry.');
      }
      await chrome.storage.local.set({selectedTheme:next});
      update(next);
    }
  };
})();
