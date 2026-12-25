import { injectStyle } from './safari-compat.js';

const FPS_STORAGE_KEY = 'ytm_fluid_bg_fps';
const UI_MODE_STORAGE_KEY = 'ytm_settings_ui_mode';
const FPS_MIN = 12;
const FPS_MAX = 60;
const FPS_PRESETS = [12, 24, 30, 60];

const LABELS = {
  'zh-TW': {
    fpsTitle: '背景動畫幀率 (FPS)',
    fpsDesc: '調整動態流動背景流暢度（12 省電 · 30 平衡 · 60 極致絲滑）',
    modeLabel: '設定介面風格',
    modeMod: '魔改精簡',
    modeAuthor: '原作者版',
    tabVisuals: '外觀與背景',
    tabLyrics: '歌詞與效果',
    tabTranslation: '翻譯與來源',
    tabData: '資料管理',
    secBg: '動態背景與效能',
    secSource: '歌詞來源優先權',
    captionMod: '魔改精簡設定',
  },
  zh: {
    fpsTitle: '背景动画帧率 (FPS)',
    fpsDesc: '调整动态流动背景流畅度（12 省电 · 30 平衡 · 60 极致丝滑）',
    modeLabel: '设置界面风格',
    modeMod: '魔改精简',
    modeAuthor: '原作者版',
    tabVisuals: '外观与背景',
    tabLyrics: '歌词与效果',
    tabTranslation: '翻译与来源',
    tabData: '数据管理',
    secBg: '动态背景与性能',
    secSource: '歌词来源优先级',
    captionMod: '魔改精简设置',
  },
  ja: {
    fpsTitle: '背景アニメーション FPS',
    fpsDesc: '動的背景の滑らかさを調整（12 省電力 · 30 標準 · 60 滑らか）',
    modeLabel: '設定 UI スタイル',
    modeMod: '簡易版',
    modeAuthor: 'オリジナル',
    tabVisuals: '外観・背景',
    tabLyrics: '歌詞・効果',
    tabTranslation: '翻訳・取得元',
    tabData: 'データ管理',
    secBg: '背景とパフォーマンス',
    secSource: '歌詞ソース優先度',
    captionMod: '簡易設定モード',
  },
  en: {
    fpsTitle: 'Background Animation FPS',
    fpsDesc: 'Adjust fluid background smoothness (12 eco · 30 balanced · 60 ultra-smooth)',
    modeLabel: 'Settings Style',
    modeMod: 'Mod Lite',
    modeAuthor: 'Original',
    tabVisuals: 'Appearance',
    tabLyrics: 'Lyrics',
    tabTranslation: 'Translate',
    tabData: 'Data',
    secBg: 'Background & Performance',
    secSource: 'Lyrics Source Priority',
    captionMod: 'SIMPLIFIED MOD',
  },
};

const MOD_SETTINGS_CSS = `
/* === YTM-Immersion FPS Control & Simplified Mod UI === */
.ytmi-fps-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 4px 0 6px;
}

.ytmi-fps-presets .ytm-lang-pill {
  flex: 1 1 0;
  min-width: 56px;
  text-align: center;
  padding: 5px 8px;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}

.ytmi-ui-mode-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 2px;
}

.ytmi-ui-mode-label {
  font-size: 10px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.38);
  text-transform: uppercase;
  letter-spacing: 0.9px;
  text-align: center;
}

.ytmi-ui-mode-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 3px;
}

.ytmi-ui-mode-btn {
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.56);
  font-size: 11px;
  font-weight: 700;
  padding: 6px 6px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease;
  white-space: nowrap;
}

.ytmi-ui-mode-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
}

.ytmi-ui-mode-btn.active {
  background: var(--acc, #ff2d55);
  color: #fff;
  box-shadow: 0 2px 8px rgba(255, 45, 85, 0.32);
}

/* Simplified Mod Layout — keeps original glassmorphism, colors & SVG icons */
#ytm-settings-panel.ytmi-mod-ui {
  width: min(760px, 92vw);
  height: min(560px, 86vh);
}

#ytm-settings-panel.ytmi-mod-ui .settings-tabs {
  width: 204px;
  padding: 24px 12px 16px;
}

#ytm-settings-panel.ytmi-mod-ui #settings-search,
#ytm-settings-panel.ytmi-mod-ui .settings-links,
#ytm-settings-panel.ytmi-mod-ui .settings-tab-btn[data-tab="bg"],
#ytm-settings-panel.ytmi-mod-ui .settings-tab-btn[data-tab="video"],
#ytm-settings-panel.ytmi-mod-ui .settings-tab-btn[data-tab="sources"],
#ytm-settings-panel.ytmi-mod-ui .settings-tab-btn[data-tab="integrations"] {
  display: none !important;
}

#ytm-settings-panel.ytmi-mod-ui .ytmi-mod-hidden {
  display: none !important;
}

#ytm-settings-panel.ytmi-mod-ui .ytmi-mod-section-title {
  margin-top: 18px;
}

#ytm-settings-panel:not(.ytmi-mod-ui) .ytmi-mod-only {
  display: none !important;
}

/* Keep Author-mode 8-tab sidebar comfortably fitted with mode switcher & footer */
#ytm-settings-panel:not(.ytmi-mod-ui) .settings-tabs {
  padding: 20px 14px 14px;
  gap: 2px;
}

#ytm-settings-panel:not(.ytmi-mod-ui) .settings-tabs-header {
  margin-bottom: 10px;
}

#ytm-settings-panel:not(.ytmi-mod-ui) .settings-tab-btn {
  padding: 8px 14px;
}

#ytm-settings-panel:not(.ytmi-mod-ui) .settings-tabs-footer {
  padding-top: 10px;
  gap: 6px;
}
`;

export function clampFps(value, fallback = 30) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(FPS_MIN, Math.min(FPS_MAX, n));
}

function resolveLang(uiLangHint) {
  const raw = String(uiLangHint || globalThis.navigator?.language || 'en').toLowerCase();
  if (raw.includes('tw') || raw.includes('hk') || raw.includes('hant')) return 'zh-TW';
  if (raw.startsWith('zh')) return 'zh';
  if (raw.startsWith('ja')) return 'ja';
  return 'en';
}

function getActiveUiLang(panelEl) {
  const activePill = panelEl?.querySelector('#ui-lang-group .ytm-lang-pill.active');
  const pillVal = activePill?.getAttribute('data-value');
  if (pillVal) return resolveLang(pillVal);
  return resolveLang(globalThis.navigator?.language);
}

function updateSliderFill(slider) {
  if (!slider) return;
  const min = parseFloat(slider.min || '0');
  const max = parseFloat(slider.max || '100');
  const val = parseFloat(slider.value || '0');
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  slider.style.setProperty('--fill', `${pct.toFixed(1)}%`);
}

export function installSettingsEnhancements({
  chromeShim,
  defaultUiMode = 'author',
  defaultFps = 30,
} = {}) {
  injectStyle(MOD_SETTINGS_CSS, 'ytmi-mod-settings-style');

  let currentFps = clampFps(defaultFps, 30);
  let currentUiMode = defaultUiMode === 'mod' ? 'mod' : 'author';
  let isApplying = false;

  const storageGet = (key) =>
    new Promise((resolve) => {
      try {
        chromeShim.storage.local.get([key], (res) => resolve(res ? res[key] : undefined));
      } catch {
        resolve(undefined);
      }
    });

  const storageSet = (key, value) =>
    new Promise((resolve) => {
      try {
        chromeShim.storage.local.set({ [key]: value }, () => resolve());
      } catch {
        resolve();
      }
    });

  const applyFpsToEngine = (fps) => {
    currentFps = clampFps(fps, 30);
    try {
      if (globalThis.__ytmiFluidBg && typeof globalThis.__ytmiFluidBg.setFps === 'function') {
        globalThis.__ytmiFluidBg.setFps(currentFps);
      }
    } catch {}
  };

  // Load persisted FPS & UI mode immediately and sync with FluidBg
  void (async () => {
    const [savedFps, savedMode] = await Promise.all([
      storageGet(FPS_STORAGE_KEY),
      storageGet(UI_MODE_STORAGE_KEY),
    ]);
    if (savedFps !== undefined && savedFps !== null) {
      applyFpsToEngine(savedFps);
    } else {
      applyFpsToEngine(currentFps);
    }
    if (savedMode === 'mod' || savedMode === 'author') {
      currentUiMode = savedMode;
    }
    const panel = document.getElementById('ytm-settings-panel');
    if (panel) enhancePanel(panel);
  })();

  // Keep original parents via comment anchors so switching Mod <-> Author is 100% lossless
  const movedNodes = new Map();

  const moveWithAnchor = (node, targetParent, beforeNode = null) => {
    if (!node || !targetParent) return;
    if (!movedNodes.has(node)) {
      const anchor = document.createComment('ytmi-mod-anchor');
      if (node.parentNode) {
        node.parentNode.insertBefore(anchor, node);
        movedNodes.set(node, anchor);
      }
    }
    if (beforeNode && beforeNode.parentNode === targetParent) {
      targetParent.insertBefore(node, beforeNode);
    } else {
      targetParent.appendChild(node);
    }
  };

  const restoreAllMovedNodes = () => {
    for (const [node, anchor] of movedNodes.entries()) {
      if (anchor.parentNode) {
        anchor.parentNode.insertBefore(node, anchor);
        anchor.remove();
      }
    }
    movedNodes.clear();
  };

  const buildFpsRow = (strings) => {
    const row = document.createElement('div');
    row.className = 'setting-row stacked ytmi-fps-row';
    row.id = 'ytmi-fps-row';

    const top = document.createElement('div');
    top.className = 'setting-row-top';

    const titleWrap = document.createElement('span');
    const title = document.createElement('span');
    title.className = 'setting-name';
    title.textContent = strings.fpsTitle;
    const desc = document.createElement('span');
    desc.className = 'setting-desc';
    desc.textContent = strings.fpsDesc;
    titleWrap.append(title, desc);

    const badge = document.createElement('span');
    badge.className = 'setting-value-badge';
    badge.id = 'ytmi-fps-val';
    badge.textContent = `${currentFps} FPS`;

    top.append(titleWrap, badge);

    const presetsWrap = document.createElement('div');
    presetsWrap.className = 'ytm-lang-group ytmi-fps-presets';
    presetsWrap.id = 'ytmi-fps-presets';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.id = 'ytmi-fps-slider';
    slider.min = String(FPS_MIN);
    slider.max = String(FPS_MAX);
    slider.step = '1';
    slider.value = String(currentFps);
    updateSliderFill(slider);

    const syncFpsControls = (val, persist) => {
      const clamped = clampFps(val, 30);
      applyFpsToEngine(clamped);
      badge.textContent = `${clamped} FPS`;
      slider.value = String(clamped);
      updateSliderFill(slider);
      presetsWrap.querySelectorAll('.ytm-lang-pill').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.fps) === clamped);
      });
      if (persist) {
        void storageSet(FPS_STORAGE_KEY, clamped);
      }
    };

    for (const preset of FPS_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ytm-lang-pill' + (preset === currentFps ? ' active' : '');
      btn.dataset.fps = String(preset);
      btn.textContent = `${preset} FPS`;
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        syncFpsControls(preset, true);
      });
      presetsWrap.appendChild(btn);
    }

    slider.addEventListener('input', (ev) => {
      ev.stopPropagation();
      syncFpsControls(slider.value, false);
    });
    slider.addEventListener('change', (ev) => {
      ev.stopPropagation();
      syncFpsControls(slider.value, true);
    });

    row.append(top, presetsWrap, slider);
    return row;
  };

  const ensureModeSwitcher = (panel, strings) => {
    const footer = panel.querySelector('.settings-tabs-footer');
    if (!footer) return;

    let box = footer.querySelector('#ytmi-ui-mode-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'ytmi-ui-mode-box';
      box.className = 'ytmi-ui-mode-box';

      const label = document.createElement('div');
      label.className = 'ytmi-ui-mode-label';
      label.dataset.role = 'mode-label';

      const sw = document.createElement('div');
      sw.className = 'ytmi-ui-mode-switch';

      const btnMod = document.createElement('button');
      btnMod.type = 'button';
      btnMod.className = 'ytmi-ui-mode-btn';
      btnMod.dataset.mode = 'mod';

      const btnAuthor = document.createElement('button');
      btnAuthor.type = 'button';
      btnAuthor.className = 'ytmi-ui-mode-btn';
      btnAuthor.dataset.mode = 'author';

      const onPick = (mode) => {
        if (currentUiMode === mode) return;
        currentUiMode = mode;
        void storageSet(UI_MODE_STORAGE_KEY, mode);
        applyUiModeLayout(panel);
      };

      btnMod.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        onPick('mod');
      });
      btnAuthor.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        onPick('author');
      });

      sw.append(btnMod, btnAuthor);
      box.append(label, sw);
      footer.insertBefore(box, footer.firstChild);
    }

    const labelEl = box.querySelector('[data-role="mode-label"]');
    const btnMod = box.querySelector('[data-mode="mod"]');
    const btnAuthor = box.querySelector('[data-mode="author"]');
    if (labelEl) labelEl.textContent = strings.modeLabel;
    if (btnMod) {
      btnMod.textContent = strings.modeMod;
      btnMod.classList.toggle('active', currentUiMode === 'mod');
    }
    if (btnAuthor) {
      btnAuthor.textContent = strings.modeAuthor;
      btnAuthor.classList.toggle('active', currentUiMode === 'author');
    }
  };

  const ensureFpsRow = (panel, strings) => {
    const bgCard = panel.querySelector('#panel-bg .settings-group-card')
      || panel.querySelector('#ytmi-mod-bg-slot .settings-group-card');
    if (!bgCard) return;

    let fpsRow = panel.querySelector('#ytmi-fps-row');
    if (!fpsRow) {
      fpsRow = buildFpsRow(strings);
      const lowCpuRow = bgCard.querySelector('#low-cpu-toggle')?.closest('.setting-row');
      if (lowCpuRow && lowCpuRow.parentNode === bgCard) {
        bgCard.insertBefore(fpsRow, lowCpuRow);
      } else {
        bgCard.appendChild(fpsRow);
      }
    } else {
      const badge = fpsRow.querySelector('#ytmi-fps-val');
      const slider = fpsRow.querySelector('#ytmi-fps-slider');
      if (badge) badge.textContent = `${currentFps} FPS`;
      if (slider) {
        slider.value = String(currentFps);
        updateSliderFill(slider);
      }
      fpsRow.querySelectorAll('.ytm-lang-pill').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.fps) === currentFps);
      });
    }
  };

  const setRowHiddenInMod = (panel, inputId, hidden) => {
    const el = panel.querySelector(`#${inputId}`);
    const row = el?.closest('.setting-row');
    if (row) row.classList.toggle('ytmi-mod-hidden', hidden);
  };

  const applyUiModeLayout = (panel) => {
    isApplying = true;
    try {
      const lang = getActiveUiLang(panel);
      const strings = LABELS[lang] || LABELS.en;

      // Always restore moved DOM nodes first before re-evaluating target mode
      restoreAllMovedNodes();

      // Clear previous mod-hidden marks
      panel.querySelectorAll('.ytmi-mod-hidden').forEach((el) => el.classList.remove('ytmi-mod-hidden'));

      // Ensure FPS row exists inside #panel-bg first
      ensureFpsRow(panel, strings);

      const isMod = currentUiMode === 'mod';
      panel.classList.toggle('ytmi-mod-ui', isMod);

      // Update caption & sidebar tab labels cleanly while preserving original text for author mode
      const captionEl = panel.querySelector('.settings-app-caption');
      if (captionEl) {
        if (!captionEl.dataset.origText) captionEl.dataset.origText = captionEl.textContent || '';
        captionEl.textContent = isMod ? strings.captionMod : captionEl.dataset.origText;
      }

      const tabLabelMap = {
        visuals: strings.tabVisuals,
        lyrics: strings.tabLyrics,
        translation: strings.tabTranslation,
        data: strings.tabData,
      };
      for (const [tabKey, modText] of Object.entries(tabLabelMap)) {
        const span = panel.querySelector(`.settings-tab-btn[data-tab="${tabKey}"] span`);
        if (!span) continue;
        if (!span.dataset.origText) span.dataset.origText = span.textContent || '';
        span.textContent = isMod ? modText : span.dataset.origText;
      }

      if (isMod) {
        // 1. Merge Background + FPS card into Visuals tab
        const visualsPanel = panel.querySelector('#panel-visuals');
        const bgCard = panel.querySelector('#panel-bg .settings-group-card');
        if (visualsPanel && bgCard) {
          let bgTitle = visualsPanel.querySelector('#ytmi-mod-bg-title');
          if (!bgTitle) {
            bgTitle = document.createElement('div');
            bgTitle.id = 'ytmi-mod-bg-title';
            bgTitle.className = 'settings-section-title ytmi-mod-only ytmi-mod-section-title';
            visualsPanel.appendChild(bgTitle);
          }
          bgTitle.textContent = strings.secBg;

          let bgSlot = visualsPanel.querySelector('#ytmi-mod-bg-slot');
          if (!bgSlot) {
            bgSlot = document.createElement('div');
            bgSlot.id = 'ytmi-mod-bg-slot';
            bgSlot.className = 'ytmi-mod-only';
            visualsPanel.appendChild(bgSlot);
          }
          moveWithAnchor(bgCard, bgSlot);
        }

        // Hide non-essential visuals toggles in Mod mode
        setRowHiddenInMod(panel, 'left-align-toggle', true);
        setRowHiddenInMod(panel, 'auto-continue-toggle', true);

        // 2. Streamline Lyrics tab + bring in Movie Mode Lyrics toggle
        const lyricsFirstCard = panel.querySelector('#panel-lyrics .settings-group-card');
        const movieLyricsRow = panel.querySelector('#movie-lyrics-toggle')?.closest('.setting-row');
        if (lyricsFirstCard && movieLyricsRow) {
          moveWithAnchor(movieLyricsRow, lyricsFirstCard);
        }

        setRowHiddenInMod(panel, 'animated-caption-toggle', true);
        setRowHiddenInMod(panel, 'meaning-always-toggle', true);

        // Hide the experimental Korean reading section (3rd section in #panel-lyrics)
        const lyricsPanel = panel.querySelector('#panel-lyrics');
        if (lyricsPanel) {
          const korToggle = lyricsPanel.querySelector('#korean-pronunciation-toggle');
          const korCard = korToggle?.closest('.settings-group-card');
          if (korCard) {
            korCard.classList.add('ytmi-mod-hidden');
            const prevTitle = korCard.previousElementSibling;
            if (prevTitle?.classList.contains('settings-section-title')) {
              prevTitle.classList.add('ytmi-mod-hidden');
            }
          }
        }

        // 3. Streamline Translation tab + bring in Lyrics Source Priority card
        const transPanel = panel.querySelector('#panel-translation');
        const sourceCard = panel.querySelector('#lyric-source-group')?.closest('.settings-group-card');
        if (transPanel) {
          const advDetails = transPanel.querySelector('#trans-advanced');
          if (advDetails) advDetails.classList.add('ytmi-mod-hidden');

          if (sourceCard) {
            let srcTitle = transPanel.querySelector('#ytmi-mod-source-title');
            if (!srcTitle) {
              srcTitle = document.createElement('div');
              srcTitle.id = 'ytmi-mod-source-title';
              srcTitle.className = 'settings-section-title ytmi-mod-only ytmi-mod-section-title';
              transPanel.appendChild(srcTitle);
            }
            srcTitle.textContent = strings.secSource;

            let srcSlot = transPanel.querySelector('#ytmi-mod-source-slot');
            if (!srcSlot) {
              srcSlot = document.createElement('div');
              srcSlot.id = 'ytmi-mod-source-slot';
              srcSlot.className = 'ytmi-mod-only';
              transPanel.appendChild(srcSlot);
            }
            moveWithAnchor(sourceCard, srcSlot);
          }
        }

        // If user was on a hidden tab (bg/video/sources/integrations), switch smoothly to visuals
        const activeTab = panel.querySelector('.settings-tab-btn.active')?.getAttribute('data-tab');
        if (activeTab && !['visuals', 'lyrics', 'translation', 'data'].includes(activeTab)) {
          panel.querySelector('.settings-tab-btn[data-tab="visuals"]')?.click();
        }
      }

      ensureModeSwitcher(panel, strings);
    } finally {
      isApplying = false;
    }
  };

  const enhancePanel = (panel) => {
    if (!panel || isApplying) return;
    if (!panel.querySelector('.settings-tabs')) return;
    applyUiModeLayout(panel);
  };

  const attachObserver = () => {
    const observePanel = (panel) => {
      if (panel._ytmiModObserved) return;
      panel._ytmiModObserved = true;
      enhancePanel(panel);
      const panelObs = new MutationObserver(() => {
        if (isApplying) return;
        // Re-enhance whenever upstream renderSettings() replaces panel innerHTML
        if (panel.querySelector('.settings-tabs') && !panel.querySelector('#ytmi-fps-row')) {
          movedNodes.clear();
          enhancePanel(panel);
        }
      });
      panelObs.observe(panel, { childList: true });
    };

    const existing = document.getElementById('ytm-settings-panel');
    if (existing) observePanel(existing);

    const bodyObs = new MutationObserver(() => {
      const el = document.getElementById('ytm-settings-panel');
      if (el) observePanel(el);
    });
    if (document.body) {
      bodyObs.observe(document.body, { childList: true });
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        const el = document.getElementById('ytm-settings-panel');
        if (el) observePanel(el);
        if (document.body) bodyObs.observe(document.body, { childList: true });
      });
    }
  };

  attachObserver();

  return {
    getFps: () => currentFps,
    setFps: (fps) => {
      applyFpsToEngine(fps);
      return storageSet(FPS_STORAGE_KEY, currentFps);
    },
    getUiMode: () => currentUiMode,
    setUiMode: (mode) => {
      currentUiMode = mode === 'mod' ? 'mod' : 'author';
      const panel = document.getElementById('ytm-settings-panel');
      if (panel) enhancePanel(panel);
      return storageSet(UI_MODE_STORAGE_KEY, currentUiMode);
    },
  };
}
