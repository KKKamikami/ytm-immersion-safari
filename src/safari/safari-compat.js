function getGmAddStyle() {
  try {
    if (typeof GM_addStyle === 'function') return GM_addStyle;
  } catch {}
  try {
    if (typeof globalThis.GM_addStyle === 'function') return globalThis.GM_addStyle;
  } catch {}
  return null;
}

function getGmRegisterMenu() {
  try {
    if (typeof GM_registerMenuCommand === 'function') return GM_registerMenuCommand;
  } catch {}
  try {
    if (typeof globalThis.GM_registerMenuCommand === 'function') {
      return globalThis.GM_registerMenuCommand;
    }
  } catch {}
  return null;
}

function getUnsafeWindow() {
  try {
    if (typeof unsafeWindow !== 'undefined') return unsafeWindow;
  } catch {}
  return globalThis.unsafeWindow;
}

export function injectStyle(cssText, id = 'ytmi-safari-style') {
  if (!cssText) return false;
  try {
    const gmAddStyle = getGmAddStyle();
    if (gmAddStyle) {
      const el = gmAddStyle(cssText);
      if (el && id) {
        try {
          el.id = id;
        } catch {}
      }
      return true;
    }
  } catch {}

  const doc = globalThis.document;
  if (!doc) return false;

  const existing = id ? doc.getElementById(id) : null;
  if (existing) {
    existing.textContent = cssText;
    return true;
  }

  const style = doc.createElement('style');
  if (id) style.id = id;
  style.textContent = cssText;

  const attach = () => {
    const parent = doc.head || doc.documentElement;
    if (parent) {
      parent.appendChild(style);
      return true;
    }
    return false;
  };

  if (!attach()) {
    const obs = new MutationObserver(() => {
      if (attach()) obs.disconnect();
    });
    obs.observe(doc, { childList: true, subtree: true });
  }
  return true;
}

function getTrustedPolicy() {
  try {
    if (globalThis.__ytmiTrustedPolicy) return globalThis.__ytmiTrustedPolicy;
    const pageWin = getUnsafeWindow();
    const tt = pageWin?.trustedTypes || globalThis.trustedTypes;
    if (tt && typeof tt.createPolicy === 'function') {
      globalThis.__ytmiTrustedPolicy = tt.createPolicy('ytm-immersion-safari', {
        createHTML: (input) => input,
        createScript: (input) => input,
      });
      return globalThis.__ytmiTrustedPolicy;
    }
  } catch {
    // Fallback if policy name is disallowed by page CSP
    try {
      const pageWin = getUnsafeWindow();
      const tt = pageWin?.trustedTypes || globalThis.trustedTypes;
      if (tt?.defaultPolicy) return tt.defaultPolicy;
    } catch {}
  }
  return null;
}

export function createTrustedHtml(html) {
  const str = html === undefined || html === null ? '' : html;
  try {
    const pageWin = getUnsafeWindow();
    const tt = pageWin?.trustedTypes || globalThis.trustedTypes;
    if (tt?.isHTML?.(str)) return str;
    const policy = getTrustedPolicy();
    if (policy && typeof policy.createHTML === 'function') {
      return policy.createHTML(String(str));
    }
  } catch {}
  return str;
}

export function createTrustedScriptText(code) {
  try {
    const policy = getTrustedPolicy();
    if (policy && typeof policy.createScript === 'function') {
      return policy.createScript(code);
    }
  } catch {}
  return code;
}

export function injectMainWorldScript(code, fallbackRunner) {
  const doc = globalThis.document;
  const pageWin = getUnsafeWindow();
  const isAlreadyMainWorld =
    typeof pageWin === 'undefined' || pageWin === globalThis.window;

  if (isAlreadyMainWorld && typeof fallbackRunner === 'function') {
    fallbackRunner();
    return 'direct';
  }

  if (!doc) {
    if (typeof fallbackRunner === 'function') fallbackRunner();
    return 'fallback';
  }

  let executed = false;
  const markerEvent = 'ytmi-safari-main-world-ready';
  const onReady = () => {
    executed = true;
  };
  doc.addEventListener(markerEvent, onReady, { once: true });

  const wrappedCode = `(() => {
  try { document.dispatchEvent(new CustomEvent('${markerEvent}')); } catch {}
  ${code}
})();`;

  try {
    const script = doc.createElement('script');
    script.dataset.ytmiMainWorld = '1';
    script.textContent = createTrustedScriptText(wrappedCode);
    const target = doc.head || doc.documentElement;
    if (target) {
      target.appendChild(script);
      script.remove();
    }
  } catch {}

  doc.removeEventListener(markerEvent, onReady);

  if (executed) return 'script-tag';

  if (typeof fallbackRunner === 'function') {
    fallbackRunner();
    return 'fallback';
  }
  return 'failed';
}

export function registerShortcutsAndMenu(chromeShim) {
  // 1. Hotkey Alt+Shift+I (matching manifest.json commands.toggle-immersion)
  try {
    globalThis.document?.addEventListener('keydown', (e) => {
      if (e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyI') {
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
        e.preventDefault();
        chromeShim.__ytmiInternal.toggleImmersion();
      }
    });
  } catch {}

  // 2. Tampermonkey / Userscripts toolbar menu command
  const registerMenu = getGmRegisterMenu();
  if (registerMenu) {
    registerMenu('YTM-Immersion: 開啟 / 關閉沉浸模式 (Alt+Shift+I)', () => {
      chromeShim.__ytmiInternal.toggleImmersion();
    });
  }
}
