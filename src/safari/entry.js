import { createYtmChromeShim } from './chrome-shim.js';
import { createGmFetch } from './gm-fetch.js';
import {
  createTrustedHtml,
  injectMainWorldScript,
  injectStyle,
  registerShortcutsAndMenu,
} from './safari-compat.js';
import { mountInlineExtraProviders } from './extra-providers-inline.js';
import { installSettingsEnhancements } from './mod-settings.js';
import {
  META,
  STYLE_CSS,
  INLINED_ASSETS,
  PAGE_BRIDGES_CODE,
  runPageBridges,
  runBackground,
  runContentScripts,
} from 'virtual:ytmi-bundles';

(function bootstrapYtmImmersionSafari() {
  if (globalThis.__YTMI_SAFARI_BOOTSTRAPPED__) return;
  globalThis.__YTMI_SAFARI_BOOTSTRAPPED__ = true;

  // 1. Install chrome.* API shim (storage, runtime messaging, permissions, tabs, alarms, i18n)
  const chromeShim = createYtmChromeShim({
    version: META.version,
    inlinedAssets: INLINED_ASSETS,
  });
  const nativeWebView = globalThis.chrome?.webview;
  if (nativeWebView) {
    chromeShim.webview = nativeWebView;
  }
  globalThis.chrome = chromeShim;
  globalThis.__ytmiMountInlineExtraProviders = mountInlineExtraProviders;
  globalThis.__ytmiTrustedHTML = createTrustedHtml;

  // 2. Inject compiled upstream stylesheet (with CDN font URLs)
  injectStyle(STYLE_CSS, 'ytmi-safari-style');

  // 3. Boot background service worker logic locally with GM_xmlhttpRequest-backed fetch
  const gmFetch = createGmFetch();
  chromeShim.__ytmiInternal.setMessageTarget('background');
  runBackground(gmFetch);
  chromeShim.__ytmiInternal.triggerInstalled();

  // 4. Switch message registration target to content scripts and boot them
  chromeShim.__ytmiInternal.setMessageTarget('content');

  const startPageAndContent = () => {
    injectMainWorldScript(PAGE_BRIDGES_CODE, runPageBridges);
    runContentScripts();
    globalThis.__ytmiSettingsEnhancements = installSettingsEnhancements({
      chromeShim,
      edition: META.edition || 'author',
      version: META.version || '',
      defaultFps: 30,
    });
    registerShortcutsAndMenu(chromeShim);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startPageAndContent, { once: true });
  } else {
    startPageAndContent();
  }
})();
