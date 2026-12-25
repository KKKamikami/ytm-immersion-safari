import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createYtmChromeShim } from '../src/safari/chrome-shim.js';
import { createGmFetch } from '../src/safari/gm-fetch.js';
import { clampFps, snapRefreshRate, buildFpsPresets } from '../src/safari/mod-settings.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_FILE = path.join(ROOT_DIR, 'dist/ytm-immersion-safari.user.js');
const DIST_MOD_FILE = path.join(ROOT_DIR, 'dist/ytm-immersion-mod.user.js');

function createMemBackend() {
  const store = new Map();
  return {
    type: 'test-memory',
    async getAll() {
      return Object.fromEntries(store.entries());
    },
    async get(key) {
      return store.has(key) ? store.get(key) : undefined;
    },
    async set(key, value) {
      store.set(key, value);
    },
    async remove(key) {
      store.delete(key);
    },
  };
}

test('chrome-shim separates background and content message channels with trusted sender', async () => {
  const shim = createYtmChromeShim({
    version: '3.0.7-safari.1',
    inlinedAssets: {
      'src/assets/icons/ArtistChange.png': 'data:image/png;base64,AAAA',
    },
    localBackend: createMemBackend(),
    sessionBackend: createMemBackend(),
  });

  // Register background listener
  shim.__ytmiInternal.setMessageTarget('background');
  shim.runtime.onMessage.addListener((req, sender, sendResponse) => {
    if (req.type === 'PING_BG') {
      setTimeout(() => {
        sendResponse({ ok: true, senderId: sender.id, frameId: sender.frameId });
      }, 5);
      return true;
    }
  });

  // Register content listener
  shim.__ytmiInternal.setMessageTarget('content');
  const receivedInContent = [];
  shim.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    receivedInContent.push(msg);
    sendResponse({ ok: true });
  });

  // Content -> Background
  const bgRes = await new Promise((resolve) => {
    shim.runtime.sendMessage({ type: 'PING_BG' }, resolve);
  });
  assert.deepEqual(bgRes, {
    ok: true,
    senderId: shim.runtime.id,
    frameId: 0,
  });

  // Background -> Content via chrome.tabs.sendMessage
  const tabRes = await new Promise((resolve) => {
    shim.tabs.sendMessage(1, { type: 'YTMI_IMMERSION', action: 'toggle' }, resolve);
  });
  assert.deepEqual(tabRes, { ok: true });
  assert.equal(receivedInContent.length, 1);
  assert.equal(receivedInContent[0].type, 'YTMI_IMMERSION');

  // Asset URL mapping
  assert.equal(
    shim.runtime.getURL('src/assets/icons/ArtistChange.png'),
    'data:image/png;base64,AAAA',
  );
  assert.ok(
    shim.runtime
      .getURL('src/assets/pronunciation/en.json.gz')
      .startsWith('https://cdn.jsdelivr.net/gh/naikaku1/YTM_Immersion@main/'),
  );
});

test('chrome.permissions persists granted origins and fires added/removed events', async () => {
  const shim = createYtmChromeShim({
    localBackend: createMemBackend(),
    sessionBackend: createMemBackend(),
  });

  const events = [];
  shim.permissions.onAdded.addListener((e) => events.push(['added', e.origins]));
  shim.permissions.onRemoved.addListener((e) => events.push(['removed', e.origins]));

  const origins = ['https://music.163.com/*'];
  assert.equal(await shim.permissions.contains({ origins }), false);
  assert.equal(await shim.permissions.request({ origins }), true);
  assert.equal(await shim.permissions.contains({ origins }), true);
  assert.equal(await shim.permissions.remove({ origins }), true);
  assert.equal(await shim.permissions.contains({ origins }), false);
  assert.deepEqual(events, [
    ['added', origins],
    ['removed', origins],
  ]);
});

test('gmFetch routes cross-origin calls via GM_xmlhttpRequest and returns standard Response', async () => {
  const prevXhr = globalThis.GM_xmlhttpRequest;
  const captured = [];

  globalThis.GM_xmlhttpRequest = (opts) => {
    captured.push(opts);
    setTimeout(() => {
      const buf = new TextEncoder().encode(JSON.stringify({ syncedLyrics: '[00:01.00]Hello' })).buffer;
      opts.onload({
        status: 200,
        statusText: 'OK',
        responseHeaders: 'content-type: application/json\r\n',
        response: buf,
        finalUrl: opts.url,
      });
    }, 5);
    return { abort() {} };
  };

  try {
    const gmFetch = createGmFetch();
    const res = await gmFetch('https://lrclib.net/api/get?track_name=Test');
    assert.equal(res.ok, true);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/json');
    assert.deepEqual(await res.json(), { syncedLyrics: '[00:01.00]Hello' });
    assert.equal(captured.length, 1);
    assert.equal(captured[0].responseType, 'arraybuffer');
  } finally {
    globalThis.GM_xmlhttpRequest = prevXhr;
  }
});

test('built YTM-Immersion Safari userscript bundle is complete and MIT compliant', () => {
  assert.ok(fs.existsSync(DIST_FILE), `Expected built userscript at ${DIST_FILE}`);
  const content = fs.readFileSync(DIST_FILE, 'utf8');
  assert.ok(content.length > 200_000, 'Built userscript appears unexpectedly small');

  assert.ok(content.startsWith('// ==UserScript==\n'), 'Missing ==UserScript== header');
  assert.ok(content.includes('// ==/UserScript=='), 'Missing ==/UserScript== footer');
  assert.ok(content.includes('@match        https://music.youtube.com/*'));
  assert.ok(content.includes('@license      MIT'));
  assert.ok(content.includes('Copyright (c) 2025 Naikaku'));
  assert.ok(content.includes('@grant        GM_xmlhttpRequest'));
  assert.ok(content.includes('@connect      lrclib.net'));
  assert.ok(
    !content.includes('chrome-extension://__MSG_@@extension_id__/'),
    'Unreplaced chrome-extension font URL found in CSS',
  );
  assert.ok(
    content.includes('data:image/png;base64,'),
    'Missing inlined ArtistChange.png data URI',
  );
  assert.ok(content.includes('const RES_DIV = 3;'), 'Expected upgraded FluidBg RES_DIV = 3');
  assert.ok(content.includes('let targetFps = 30;'), 'Expected adjustable FluidBg targetFps');
  assert.ok(content.includes('globalThis.__ytmiFluidBg = FluidBg;'), 'Expected global FluidBg hook');
  assert.ok(content.includes('float dither ='), 'Expected GLSL dithering in FluidBg shader');
  assert.ok(content.includes('cssCtx.drawImage(img, -4, -4, 72, 72);'), 'Expected macOS-matched crisp FluidBg artwork fix');
  assert.ok(content.includes('"edition":"author"'), 'Author build should be standalone author edition');
  assert.ok(!content.includes('ytm_settings_ui_mode'), 'Editions should be cleanly separated without internal switcher');
});

test('built YTM-Immersion Simplified Mod bundle and dynamic system FPS cap are valid', () => {
  assert.equal(clampFps(5, 30, 60), 12);
  assert.equal(clampFps(30, 30, 60), 30);
  assert.equal(clampFps(120, 30, 60), 60);
  assert.equal(clampFps(144, 30, 144), 144);
  assert.equal(clampFps('max', 30, 240), 240);
  assert.equal(clampFps('invalid', 30, 120), 30);

  assert.equal(snapRefreshRate(59.94), 60);
  assert.equal(snapRefreshRate(119.8), 120);
  assert.equal(snapRefreshRate(143.9), 144);
  assert.equal(snapRefreshRate(239.5), 240);

  assert.deepEqual(buildFpsPresets(60), [12, 24, 30, 60]);
  assert.deepEqual(buildFpsPresets(120), [12, 30, 60, 120]);
  assert.deepEqual(buildFpsPresets(144), [12, 30, 60, 144]);
  assert.deepEqual(buildFpsPresets(240), [12, 30, 60, 240]);

  assert.ok(fs.existsSync(DIST_MOD_FILE), `Expected built mod userscript at ${DIST_MOD_FILE}`);
  const modContent = fs.readFileSync(DIST_MOD_FILE, 'utf8');
  assert.ok(modContent.length > 200_000, 'Built mod userscript appears unexpectedly small');
  assert.ok(modContent.includes('YTM-Immersion Mod'), 'Missing Mod @name header');
  assert.ok(modContent.includes('"edition":"mod"'), 'Mod build should be standalone mod edition');
  assert.ok(modContent.includes('ytm_fluid_bg_fps'), 'Missing FPS storage persistence key');
  assert.ok(modContent.includes('ytmi-mod-redesign'), 'Missing redesigned 3-tab Mod UI');
  assert.ok(!modContent.includes('ytm_settings_ui_mode'), 'Mod edition should not include internal mode switcher');
  assert.ok(modContent.includes('setMaxFps'), 'Missing dynamic setMaxFps engine hook');
  assert.ok(modContent.includes('@license      MIT'));
  assert.ok(modContent.includes('Copyright (c) 2025 Naikaku'));
});
