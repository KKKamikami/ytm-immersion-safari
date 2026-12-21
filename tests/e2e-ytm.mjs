import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_FILE = path.join(ROOT_DIR, 'dist/ytm-immersion-safari.user.js');
const SCREENSHOT_DIR =
  process.env.E2E_SCREENSHOT_DIR || path.join(ROOT_DIR, 'tmp-e2e');

const TEST_URL =
  process.env.E2E_YTM_URL || 'https://music.youtube.com/watch?v=dQw4w9WgXcQ';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
const userscriptSource = fs.readFileSync(DIST_FILE, 'utf8');

const wrappedInitPath = path.join(os.tmpdir(), 'ytmi-safari-e2e-init.js');
const wrappedInitCode = `
(() => {
  if (!/^https:\\/\\/music\\.youtube\\.com\\//.test(location.href)) return;

  const CACHE_KEY = '__ytmi_e2e_gm_cache__';
  const loadCache = () => {
    try { return new Map(JSON.parse(sessionStorage.getItem(CACHE_KEY) || '[]')); }
    catch { return new Map(); }
  };
  const saveCache = (map) => {
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(Array.from(map.entries()))); }
    catch {}
  };
  const cache = loadCache();

  const GM_getValue = (key, def) => (cache.has(key) ? cache.get(key) : def);
  const GM_setValue = (key, val) => {
    cache.set(key, val);
    saveCache(cache);
  };
  const GM_deleteValue = (key) => {
    cache.delete(key);
    saveCache(cache);
  };
  const GM_listValues = () => Array.from(cache.keys());
  const GM_addStyle = (css) => {
    const style = document.createElement('style');
    style.textContent = css;
    const attach = () => {
      const parent = document.head || document.documentElement;
      if (parent) { parent.appendChild(style); return true; }
      return false;
    };
    if (!attach()) {
      const obs = new MutationObserver(() => { if (attach()) obs.disconnect(); });
      obs.observe(document, { childList: true, subtree: true });
    }
    return style;
  };
  const GM_registerMenuCommand = (title, fn) => {
    window.__e2eMenus = window.__e2eMenus || [];
    window.__e2eMenus.push({ title, fn });
  };
  const GM_xmlhttpRequest = (opts) => {
    const ctrl = new AbortController();
    fetch(opts.url, {
      method: opts.method || 'GET',
      headers: opts.headers || {},
      body: opts.data,
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const buf = await res.arrayBuffer();
        let rawHeaders = '';
        res.headers.forEach((v, k) => { rawHeaders += k + ': ' + v + '\\r\\n'; });
        opts.onload?.({
          status: res.status,
          statusText: res.statusText,
          responseHeaders: rawHeaders,
          response: buf,
          finalUrl: res.url,
        });
      })
      .catch((err) => opts.onerror?.({ error: String(err) }));
    return { abort: () => ctrl.abort() };
  };
  const unsafeWindow = window;

  const boot = () => {
    try {
      ${userscriptSource}
    } catch (err) {
      console.error('[e2e] YTM-Immersion bootstrap error:', err);
      window.__e2eBootstrapError = String(err?.stack || err);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
`;
fs.writeFileSync(wrappedInitPath, wrappedInitCode, 'utf8');

async function run() {
  console.log('[e2e] Launching local Chrome with Safari UA + Tampermonkey sandbox simulation...');
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required'],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'dark',
    locale: 'zh-TW',
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.3 Safari/605.1.15',
  });

  await context.addInitScript({ path: wrappedInitPath });
  const page = await context.newPage();

  const pageErrors = [];
  const ytmiErrors = [];

  page.on('pageerror', (err) => {
    pageErrors.push(String(err?.stack || err));
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (text.includes('[YTM') || text.includes('YTMI') || text.includes('[e2e]')) {
        ytmiErrors.push(text);
      }
    }
  });

  try {
    console.log(`[e2e] Navigating to ${TEST_URL}...`);
    await page.goto(TEST_URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('ytmusic-app', { timeout: 30000 });
    await page.waitForTimeout(5000);

    // Ensure playback is started if paused, then toggle immersion mode if not already open
    const beforeState = await page.evaluate(async () => {
      const v = document.querySelector('video');
      if (v) {
        v.muted = true;
        try { await v.play(); } catch {}
      }
      return {
        alreadyCustomLayout: document.body.classList.contains('ytm-custom-layout'),
        hasPlayerBar: Boolean(document.querySelector('ytmusic-player-bar')),
        hasPlayerPage: Boolean(document.querySelector('ytmusic-player-page')),
        immersionBtn: Boolean(document.querySelector('#ytm-immersion-btn, .ytm-immersion-toggle, [id*="immersion"]')),
      };
    });
    console.log('[e2e] Before toggle:', beforeState);

    if (!beforeState.alreadyCustomLayout) {
      await page.evaluate(() => {
        const menu = (window.__e2eMenus || []).find((m) => m.title.includes('沉浸'));
        if (menu) menu.fn();
      });
      await page.waitForTimeout(3000);
    }

    const diagnostics = await page.evaluate(() => {
      const styleEl = document.getElementById('ytmi-safari-style');
      const hasCustomLayout = document.body.classList.contains('ytm-custom-layout');
      const hasLyricsOverlay = Boolean(
        document.querySelector('#ytm-immersion-container, .ytm-lyrics-container, #ytm-custom-lyrics-bg, #ytm-fluid-bg, #custom-lyrics-panel'),
      );
      const lyricsCount = document.querySelectorAll('.lyric-line').length;
      const settingsBtn = document.querySelector('#ytm-settings-btn, .ytm-settings-btn');
      const menus = (window.__e2eMenus || []).map((m) => m.title);
      return {
        bootstrapError: window.__e2eBootstrapError || null,
        bootstrapped: Boolean(window.__YTMI_SAFARI_BOOTSTRAPPED__),
        styleInjected: Boolean(styleEl && styleEl.textContent.length > 5000),
        chromeBackend: window.chrome?.storage?.local?._backendType || null,
        hasCustomLayout,
        hasLyricsOverlay,
        lyricsCount,
        hasSettingsBtn: Boolean(settingsBtn),
        bodyClasses: Array.from(document.body.classList),
        menus,
      };
    });

    console.log('[e2e] Diagnostics:', JSON.stringify(diagnostics, null, 2));
    console.log('[e2e] YTM-Immersion console errors:', ytmiErrors);
    console.log('[e2e] Page errors:', pageErrors);

    const shot = path.join(SCREENSHOT_DIR, 'ytm-immersion-live.png');
    await page.screenshot({ path: shot, fullPage: false });
    console.log(`[e2e] Saved screenshot -> ${shot}`);

    assert.equal(diagnostics.bootstrapError, null, `Bootstrap failed: ${diagnostics.bootstrapError}`);
    assert.equal(diagnostics.bootstrapped, true, 'Userscript did not bootstrap');
    assert.equal(diagnostics.styleInjected, true, 'Upstream CSS was not injected');
    assert.equal(diagnostics.chromeBackend, 'gm', 'Expected GM_* storage backend');
    assert.equal(diagnostics.hasCustomLayout, true, 'Immersion mode (ytm-custom-layout) did not activate');
    assert.equal(ytmiErrors.length, 0, `Found YTM-Immersion errors: ${ytmiErrors.join('; ')}`);

    console.log('[e2e] ✅ YTM-Immersion live E2E verification PASSED!');
  } finally {
    await browser.close();
    try {
      fs.unlinkSync(wrappedInitPath);
    } catch {}
  }
}

run().catch((err) => {
  console.error('[e2e] ❌ Verification FAILED:', err);
  process.exit(1);
});
