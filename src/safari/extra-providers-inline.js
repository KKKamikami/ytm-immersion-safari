import { PROVIDER_IDS, PROVIDER_ORIGINS } from '../../upstream/src/js/module/extra-providers.js';
import {
  BUILTIN_SOURCE_IDS,
  loadDisabledSources,
  saveDisabledSources,
} from '../../upstream/src/js/module/lyric-sources.js';

const LABELS = {
  en: {
    builtinGroup: 'Standard sources',
    extraGroup: 'Additional sources (word-sync)',
    providers: {
      ytm: 'YouTube Music',
      lrchub: 'LRC Hub',
      lrclib: 'LrcLib',
      simpmusic: 'SimpMusic',
      lyricsplus: 'LyricsPlus',
      kugou: 'KuGou',
      amll: 'AMLL TTML Database',
      netease: 'NetEase Cloud Music',
      liriqo: 'LiriQo',
      buaaa: 'BuaaaBot',
    },
  },
  'zh-TW': {
    builtinGroup: '標準歌詞來源',
    extraGroup: '額外歌詞來源（逐字同步）',
    providers: {
      ytm: 'YouTube Music',
      lrchub: 'LRC Hub',
      lrclib: 'LrcLib',
      simpmusic: 'SimpMusic',
      lyricsplus: 'LyricsPlus',
      kugou: '酷狗音樂 (KuGou)',
      amll: 'AMLL TTML 資料庫',
      netease: '網易雲音樂 (NetEase)',
      liriqo: 'LiriQo',
      buaaa: 'BuaaaBot',
    },
  },
  ja: {
    builtinGroup: '標準の取得元',
    extraGroup: '追加の取得元（単語同期）',
    providers: {
      ytm: 'YouTube Music',
      lrchub: 'LRC Hub',
      lrclib: 'LrcLib',
      simpmusic: 'SimpMusic',
      lyricsplus: 'LyricsPlus',
      kugou: 'KuGou',
      amll: 'AMLL TTML Database',
      netease: 'NetEase Cloud Music',
      liriqo: 'LiriQo',
      buaaa: 'BuaaaBot',
    },
  },
};

function pickStrings(uiLang) {
  if (uiLang === 'zh-TW') return LABELS['zh-TW'];
  if (uiLang === 'ja') return LABELS.ja;
  return LABELS.en;
}

export async function mountInlineExtraProviders(uiLang = 'en') {
  const host = globalThis.document?.getElementById('extra-providers-embed');
  if (!host) return;

  const fallback = globalThis.document?.getElementById('extra-providers-fallback');
  if (fallback) fallback.hidden = true;

  const strings = pickStrings(uiLang);
  const disabledSet = await loadDisabledSources(globalThis.chrome.storage.local);

  const container = document.createElement('div');
  container.className = 'ytmi-inline-sources';
  container.style.cssText = 'display:flex;flex-direction:column;gap:10px;padding:6px 0;';

  const createRow = (labelText, checked, onChange) => {
    const row = document.createElement('label');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,0.06);cursor:pointer;font-size:13px;color:inherit;';

    const span = document.createElement('span');
    span.textContent = labelText;

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.style.cssText = 'width:16px;height:16px;accent-color:#ff4e45;cursor:pointer;';
    input.addEventListener('change', () => onChange(input.checked));

    row.appendChild(span);
    row.appendChild(input);
    return row;
  };

  const addHeading = (text) => {
    const h = document.createElement('div');
    h.textContent = text;
    h.style.cssText =
      'font-size:12px;font-weight:600;opacity:0.75;margin-top:4px;letter-spacing:0.02em;';
    container.appendChild(h);
  };

  addHeading(strings.builtinGroup);
  for (const id of BUILTIN_SOURCE_IDS) {
    const isEnabled = !disabledSet.has(id);
    container.appendChild(
      createRow(strings.providers[id] || id, isEnabled, async (checked) => {
        if (checked) disabledSet.delete(id);
        else disabledSet.add(id);
        await saveDisabledSources(disabledSet, globalThis.chrome.storage.local);
        globalThis.window?.postMessage({ type: 'ytmi-extra-providers-changed' }, '*');
      }),
    );
  }

  addHeading(strings.extraGroup);
  for (const id of PROVIDER_IDS) {
    const origins = PROVIDER_ORIGINS[id] || [];
    const granted = await globalThis.chrome.permissions.contains({ origins });
    container.appendChild(
      createRow(strings.providers[id] || id, granted, async (checked) => {
        if (checked) {
          await globalThis.chrome.permissions.request({ origins });
        } else {
          await globalThis.chrome.permissions.remove({ origins });
        }
        globalThis.window?.postMessage({ type: 'ytmi-extra-providers-changed' }, '*');
      }),
    );
  }

  host.replaceChildren(container);
}
