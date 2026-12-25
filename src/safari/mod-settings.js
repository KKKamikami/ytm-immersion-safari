import { injectStyle } from './safari-compat.js';

const FPS_STORAGE_KEY = 'ytm_fluid_bg_fps';
const FPS_MIN = 12;
const FPS_DEFAULT_MAX = 60;
const FPS_HARD_MAX = 360;
const STANDARD_REFRESH_RATES = [60, 75, 90, 100, 120, 144, 165, 180, 200, 240, 300, 360];

const LABELS = {
  'zh-TW': {
    fpsTitle: '背景動畫幀率 (FPS)',
    fpsDesc: (cap) => `調整動態流動背景流暢度（已偵測系統上限：${cap} FPS）`,
    fpsMaxTag: '上限',
    tabVisuals: '外觀與背景',
    tabLyrics: '歌詞與同步',
    tabData: '維護與重設',
    secBg: '動態背景與效能',
    modTitle: 'YTM Immersion',
    modBadge: 'MOD',
  },
  zh: {
    fpsTitle: '背景动画帧率 (FPS)',
    fpsDesc: (cap) => `调整动态流动背景流畅度（已检测系统上限：${cap} FPS）`,
    fpsMaxTag: '上限',
    tabVisuals: '外观与背景',
    tabLyrics: '歌词与同步',
    tabData: '维护与重置',
    secBg: '动态背景与性能',
    modTitle: 'YTM Immersion',
    modBadge: 'MOD',
  },
  ja: {
    fpsTitle: '背景アニメーション FPS',
    fpsDesc: (cap) => `動的背景の滑らかさを調整（画面上限：${cap} FPS）`,
    fpsMaxTag: '上限',
    tabVisuals: '外観・背景',
    tabLyrics: '歌詞・同期',
    tabData: '管理・リセット',
    secBg: '背景とパフォーマンス',
    modTitle: 'YTM Immersion',
    modBadge: 'MOD',
  },
  en: {
    fpsTitle: 'Background Animation FPS',
    fpsDesc: (cap) => `Adjust fluid background smoothness (System display cap: ${cap} FPS)`,
    fpsMaxTag: 'Max',
    tabVisuals: 'Appearance',
    tabLyrics: 'Lyrics & Sync',
    tabData: 'Maintenance',
    secBg: 'Background & Performance',
    modTitle: 'YTM Immersion',
    modBadge: 'MOD',
  },
};

const SHARED_FPS_CSS = `
/* === YTM-Immersion Dynamic System-Cap FPS Control === */
.ytmi-fps-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 4px 0 6px;
}

.ytmi-fps-presets .ytm-lang-pill {
  flex: 1 1 0;
  min-width: 64px;
  text-align: center;
  padding: 5px 8px;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
`;

const MOD_REDESIGN_CSS = `
/* === YTM-Immersion Mod Edition — Compact Top-Segmented Glassmorphism Redesign === */
#ytm-settings-panel.ytmi-mod-redesign {
  width: min(640px, 92vw) !important;
  height: min(580px, 86vh) !important;
  flex-direction: column !important;
  border-radius: 24px !important;
  background: rgba(18, 18, 22, 0.96) !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
}

/* Convert sidebar container into a sleek top bar with title + 3-tab segmented control */
#ytm-settings-panel.ytmi-mod-redesign .settings-tabs {
  width: 100% !important;
  flex-direction: column !important;
  background: rgba(255, 255, 255, 0.025) !important;
  border-right: none !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07) !important;
  padding: 18px 22px 14px !important;
  gap: 14px !important;
}

#ytm-settings-panel.ytmi-mod-redesign .settings-tabs-header {
  flex-direction: row !important;
  align-items: center !important;
  justify-content: space-between !important;
  margin-bottom: 0 !important;
  padding-left: 2px !important;
  gap: 10px !important;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
}

#ytm-settings-panel.ytmi-mod-redesign .settings-app-name {
  font-size: 17px !important;
  font-weight: 800 !important;
  letter-spacing: 0.2px !important;
  color: #fff !important;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-badge {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 45, 85, 0.18);
  color: #ff5c7c;
  border: 1px solid rgba(255, 45, 85, 0.35);
}

#ytm-settings-panel.ytmi-mod-redesign .settings-app-caption,
#ytm-settings-panel.ytmi-mod-redesign #settings-search,
#ytm-settings-panel.ytmi-mod-redesign .settings-tabs-footer,
#ytm-settings-panel.ytmi-mod-redesign .settings-panels-header,
#ytm-settings-panel.ytmi-mod-redesign .settings-tab-btn[data-tab="bg"],
#ytm-settings-panel.ytmi-mod-redesign .settings-tab-btn[data-tab="video"],
#ytm-settings-panel.ytmi-mod-redesign .settings-tab-btn[data-tab="sources"],
#ytm-settings-panel.ytmi-mod-redesign .settings-tab-btn[data-tab="translation"],
#ytm-settings-panel.ytmi-mod-redesign .settings-tab-btn[data-tab="integrations"],
#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-hidden {
  display: none !important;
}

/* Top 3-tab glassmorphic segmented pill bar keeping original SVG icons */
#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-tabbar {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  background: rgba(0, 0, 0, 0.32);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 14px;
  padding: 4px;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-tabbar .settings-tab-btn {
  justify-content: center !important;
  padding: 9px 10px !important;
  border-radius: 10px !important;
  gap: 8px !important;
  font-size: 13px !important;
  font-weight: 700 !important;
  color: rgba(255, 255, 255, 0.62) !important;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease !important;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-tabbar .settings-tab-btn:hover {
  background: rgba(255, 255, 255, 0.06) !important;
  color: #fff !important;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-tabbar .settings-tab-btn.active {
  background: var(--acc, #ff2d55) !important;
  color: #fff !important;
  box-shadow: 0 4px 14px rgba(255, 45, 85, 0.34) !important;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-tabbar .settings-tab-btn.active::before {
  display: none !important;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-tabbar .settings-tab-btn svg {
  width: 16px !important;
  height: 16px !important;
}

#ytm-settings-panel.ytmi-mod-redesign .settings-panels {
  flex: 1 !important;
  min-height: 0 !important;
}

#ytm-settings-panel.ytmi-mod-redesign .settings-scroll-area {
  padding: 18px 24px 20px !important;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-section-title {
  margin-top: 18px;
}

#ytm-settings-panel.ytmi-mod-redesign .ytmi-mod-footer {
  padding: 10px 22px 13px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.34);
  letter-spacing: 0.4px;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
`;

export function snapRefreshRate(rawHz) {
  if (!Number.isFinite(rawHz) || rawHz <= 0) return FPS_DEFAULT_MAX;
  const clamped = Math.max(FPS_DEFAULT_MAX, Math.min(FPS_HARD_MAX, rawHz));
  for (const std of STANDARD_REFRESH_RATES) {
    if (Math.abs(clamped - std) / std <= 0.08) {
      return std;
    }
  }
  return Math.round(clamped);
}

export function clampFps(value, fallback = 30, maxFps = FPS_DEFAULT_MAX) {
  const cap = Math.max(FPS_DEFAULT_MAX, Math.min(FPS_HARD_MAX, Math.round(Number(maxFps) || FPS_DEFAULT_MAX)));
  if (value === 'max') return cap;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return Math.min(fallback, cap);
  return Math.max(FPS_MIN, Math.min(cap, n));
}

export function buildFpsPresets(maxFps = FPS_DEFAULT_MAX) {
  const cap = Math.max(FPS_DEFAULT_MAX, Math.min(FPS_HARD_MAX, Math.round(Number(maxFps) || FPS_DEFAULT_MAX)));
  if (cap <= 60) {
    return [12, 24, 30, 60];
  }
  return [12, 30, 60, cap];
}

function measureDisplayRefreshRate(sampleFrames = 22) {
  return new Promise((resolve) => {
    if (typeof globalThis.requestAnimationFrame !== 'function') {
      resolve(FPS_DEFAULT_MAX);
      return;
    }
    const deltas = [];
    let last = 0;
    let count = 0;
    const step = (now) => {
      if (last > 0) {
        const dt = now - last;
        if (dt >= 1.5 && dt <= 50) {
          deltas.push(dt);
        }
      }
      last = now;
      count += 1;
      if (count < sampleFrames) {
        globalThis.requestAnimationFrame(step);
        return;
      }
      if (deltas.length < 4) {
        resolve(FPS_DEFAULT_MAX);
        return;
      }
      deltas.sort((a, b) => a - b);
      const idx = Math.floor(deltas.length * 0.35);
      const refDt = deltas[idx] || deltas[0];
      resolve(snapRefreshRate(1000 / refDt));
    };
    globalThis.requestAnimationFrame(step);
  });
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
  edition = 'author',
  version = '',
  defaultFps = 30,
} = {}) {
  const isModEdition = edition === 'mod';
  injectStyle(
    isModEdition ? `${SHARED_FPS_CSS}\n${MOD_REDESIGN_CSS}` : SHARED_FPS_CSS,
    'ytmi-mod-settings-style',
  );

  let detectedMaxFps = FPS_DEFAULT_MAX;
  let useMaxFps = false;
  let currentFps = clampFps(defaultFps, 30, detectedMaxFps);
  let isApplying = false;
  let lastScreenSig = `${globalThis.screen?.width || 0}x${globalThis.screen?.height || 0}`;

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

  const applyMaxFpsToEngine = (cap) => {
    detectedMaxFps = Math.max(FPS_DEFAULT_MAX, Math.min(FPS_HARD_MAX, Math.round(Number(cap) || FPS_DEFAULT_MAX)));
    try {
      if (globalThis.__ytmiFluidBg && typeof globalThis.__ytmiFluidBg.setMaxFps === 'function') {
        globalThis.__ytmiFluidBg.setMaxFps(detectedMaxFps);
      }
    } catch {}
    if (useMaxFps) {
      currentFps = detectedMaxFps;
    } else if (currentFps > detectedMaxFps) {
      currentFps = detectedMaxFps;
    }
  };

  const applyFpsToEngine = (fpsOrMax) => {
    if (fpsOrMax === 'max' || Number(fpsOrMax) >= detectedMaxFps) {
      useMaxFps = true;
      currentFps = detectedMaxFps;
      try {
        if (globalThis.__ytmiFluidBg && typeof globalThis.__ytmiFluidBg.setFps === 'function') {
          globalThis.__ytmiFluidBg.setFps('max');
        }
      } catch {}
      return;
    }
    useMaxFps = false;
    currentFps = clampFps(fpsOrMax, 30, detectedMaxFps);
    try {
      if (globalThis.__ytmiFluidBg && typeof globalThis.__ytmiFluidBg.setFps === 'function') {
        globalThis.__ytmiFluidBg.setFps(currentFps);
      }
    } catch {}
  };

  const refreshDetectedCap = async () => {
    const cap = await measureDisplayRefreshRate(22);
    applyMaxFpsToEngine(cap);
    applyFpsToEngine(useMaxFps ? 'max' : currentFps);
    const panel = document.getElementById('ytm-settings-panel');
    if (panel) refreshFpsRowUi(panel);
  };

  void (async () => {
    const [savedFps, cap] = await Promise.all([
      storageGet(FPS_STORAGE_KEY),
      measureDisplayRefreshRate(22),
    ]);
    applyMaxFpsToEngine(cap);
    if (savedFps === 'max') {
      applyFpsToEngine('max');
    } else if (savedFps !== undefined && savedFps !== null) {
      applyFpsToEngine(savedFps);
    } else {
      applyFpsToEngine(currentFps);
    }
    const panel = document.getElementById('ytm-settings-panel');
    if (panel) enhancePanel(panel);
  })();

  globalThis.addEventListener?.('resize', () => {
    const sig = `${globalThis.screen?.width || 0}x${globalThis.screen?.height || 0}`;
    if (sig !== lastScreenSig) {
      lastScreenSig = sig;
      void refreshDetectedCap();
    }
  });

  const formatFpsBadge = (fps, isMax, strings) =>
    isMax ? `${fps} FPS · ${strings.fpsMaxTag}` : `${fps} FPS`;

  const syncFpsRowControls = (fpsRow, strings, persist = false) => {
    if (!fpsRow) return;
    const desc = fpsRow.querySelector('#ytmi-fps-desc');
    const badge = fpsRow.querySelector('#ytmi-fps-val');
    const presetsWrap = fpsRow.querySelector('#ytmi-fps-presets');
    const slider = fpsRow.querySelector('#ytmi-fps-slider');

    const effective = useMaxFps ? detectedMaxFps : Math.min(currentFps, detectedMaxFps);
    if (desc) desc.textContent = strings.fpsDesc(detectedMaxFps);
    if (badge) badge.textContent = formatFpsBadge(effective, useMaxFps, strings);
    if (slider) {
      slider.max = String(detectedMaxFps);
      slider.value = String(effective);
      updateSliderFill(slider);
    }

    if (presetsWrap) {
      const presets = buildFpsPresets(detectedMaxFps);
      const existingSig = presetsWrap.dataset.presetsSig || '';
      const nextSig = `${presets.join(',')}|${strings.fpsMaxTag}`;
      if (existingSig !== nextSig) {
        presetsWrap.dataset.presetsSig = nextSig;
        presetsWrap.replaceChildren();
        for (const preset of presets) {
          const isMaxBtn = preset === detectedMaxFps;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ytm-lang-pill';
          btn.dataset.fps = isMaxBtn ? 'max' : String(preset);
          btn.textContent = isMaxBtn ? `${preset} (${strings.fpsMaxTag})` : `${preset} FPS`;
          btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            applyFpsToEngine(isMaxBtn ? 'max' : preset);
            const activeStrings = LABELS[getActiveUiLang(document.getElementById('ytm-settings-panel'))] || LABELS.en;
            syncFpsRowControls(fpsRow, activeStrings, true);
          });
          presetsWrap.appendChild(btn);
        }
      }
      presetsWrap.querySelectorAll('.ytm-lang-pill').forEach((btn) => {
        const active = btn.dataset.fps === 'max'
          ? useMaxFps
          : !useMaxFps && Number(btn.dataset.fps) === effective;
        btn.classList.toggle('active', active);
      });
    }

    if (persist) {
      void storageSet(FPS_STORAGE_KEY, useMaxFps ? 'max' : effective);
    }
  };

  const refreshFpsRowUi = (panel) => {
    const fpsRow = panel?.querySelector('#ytmi-fps-row');
    if (!fpsRow) return;
    const strings = LABELS[getActiveUiLang(panel)] || LABELS.en;
    syncFpsRowControls(fpsRow, strings, false);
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
    desc.id = 'ytmi-fps-desc';
    titleWrap.append(title, desc);

    const badge = document.createElement('span');
    badge.className = 'setting-value-badge';
    badge.id = 'ytmi-fps-val';

    top.append(titleWrap, badge);

    const presetsWrap = document.createElement('div');
    presetsWrap.className = 'ytm-lang-group ytmi-fps-presets';
    presetsWrap.id = 'ytmi-fps-presets';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.id = 'ytmi-fps-slider';
    slider.min = String(FPS_MIN);
    slider.max = String(detectedMaxFps);
    slider.step = '1';

    slider.addEventListener('input', (ev) => {
      ev.stopPropagation();
      const val = Number(slider.value);
      applyFpsToEngine(val >= detectedMaxFps ? 'max' : val);
      const activeStrings = LABELS[getActiveUiLang(document.getElementById('ytm-settings-panel'))] || LABELS.en;
      syncFpsRowControls(row, activeStrings, false);
    });
    slider.addEventListener('change', (ev) => {
      ev.stopPropagation();
      const val = Number(slider.value);
      applyFpsToEngine(val >= detectedMaxFps ? 'max' : val);
      const activeStrings = LABELS[getActiveUiLang(document.getElementById('ytm-settings-panel'))] || LABELS.en;
      syncFpsRowControls(row, activeStrings, true);
    });

    row.append(top, presetsWrap, slider);
    syncFpsRowControls(row, strings, false);
    return row;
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
      syncFpsRowControls(fpsRow, strings, false);
    }
  };

  const hideSettingRow = (panel, inputId) => {
    const el = panel.querySelector(`#${inputId}`);
    const row = el?.closest('.setting-row');
    if (row) row.classList.add('ytmi-mod-hidden');
  };

  const applyModRedesign = (panel, strings) => {
    panel.classList.add('ytmi-mod-redesign');

    // 1. Redesign top header: brand + MOD badge on left, move native close button to right
    const tabsHeader = panel.querySelector('.settings-tabs-header');
    const appName = tabsHeader?.querySelector('.settings-app-name');
    const closeBtn = panel.querySelector('#ytm-settings-close-btn');
    if (tabsHeader && appName && !tabsHeader.querySelector('.ytmi-mod-brand')) {
      const brand = document.createElement('div');
      brand.className = 'ytmi-mod-brand';
      appName.textContent = strings.modTitle;
      const badge = document.createElement('span');
      badge.className = 'ytmi-mod-badge';
      badge.textContent = strings.modBadge;
      brand.append(appName, badge);
      tabsHeader.insertBefore(brand, tabsHeader.firstChild);
    }
    if (tabsHeader && closeBtn && closeBtn.parentNode !== tabsHeader) {
      tabsHeader.appendChild(closeBtn);
    }

    // 2. Group the 3 kept tabs (visuals, lyrics, data) into a top segmented bar
    const tabsContainer = panel.querySelector('.settings-tabs');
    if (tabsContainer && !tabsContainer.querySelector('.ytmi-mod-tabbar')) {
      const tabbar = document.createElement('div');
      tabbar.className = 'ytmi-mod-tabbar';
      const keepOrder = [
        ['visuals', strings.tabVisuals],
        ['lyrics', strings.tabLyrics],
        ['data', strings.tabData],
      ];
      for (const [tabKey, labelText] of keepOrder) {
        const btn = tabsContainer.querySelector(`.settings-tab-btn[data-tab="${tabKey}"]`);
        if (!btn) continue;
        const span = btn.querySelector('span');
        if (span) span.textContent = labelText;
        tabbar.appendChild(btn);
      }
      tabsContainer.appendChild(tabbar);
    }

    // 3. Merge Background + FPS card into Appearance tab (#panel-visuals)
    const visualsPanel = panel.querySelector('#panel-visuals');
    const bgCard = panel.querySelector('#panel-bg .settings-group-card');
    if (visualsPanel && bgCard) {
      let bgTitle = visualsPanel.querySelector('#ytmi-mod-bg-title');
      if (!bgTitle) {
        bgTitle = document.createElement('div');
        bgTitle.id = 'ytmi-mod-bg-title';
        bgTitle.className = 'settings-section-title ytmi-mod-section-title';
        visualsPanel.appendChild(bgTitle);
      }
      bgTitle.textContent = strings.secBg;

      let bgSlot = visualsPanel.querySelector('#ytmi-mod-bg-slot');
      if (!bgSlot) {
        bgSlot = document.createElement('div');
        bgSlot.id = 'ytmi-mod-bg-slot';
        visualsPanel.appendChild(bgSlot);
      }
      if (bgCard.parentNode !== bgSlot) {
        bgSlot.appendChild(bgCard);
      }
    }

    // Keep only essential Appearance controls
    hideSettingRow(panel, 'left-align-toggle');
    hideSettingRow(panel, 'auto-continue-toggle');

    // 4. Streamline Lyrics & Sync tab (#panel-lyrics) + include Movie Mode Lyrics toggle
    const lyricsFirstCard = panel.querySelector('#panel-lyrics .settings-group-card');
    const movieLyricsRow = panel.querySelector('#movie-lyrics-toggle')?.closest('.setting-row');
    if (lyricsFirstCard && movieLyricsRow && movieLyricsRow.parentNode !== lyricsFirstCard) {
      lyricsFirstCard.appendChild(movieLyricsRow);
    }
    hideSettingRow(panel, 'animated-caption-toggle');
    hideSettingRow(panel, 'meaning-always-toggle');

    const lyricsPanel = panel.querySelector('#panel-lyrics');
    if (lyricsPanel) {
      const korCard = lyricsPanel.querySelector('#korean-pronunciation-toggle')?.closest('.settings-group-card');
      if (korCard) {
        korCard.classList.add('ytmi-mod-hidden');
        const prevTitle = korCard.previousElementSibling;
        if (prevTitle?.classList.contains('settings-section-title')) {
          prevTitle.classList.add('ytmi-mod-hidden');
        }
      }
    }

    // 5. Add clean minimal footer showing Mod version (no Discord links, no mode switcher)
    if (!panel.querySelector('#ytmi-mod-footer')) {
      const footer = document.createElement('div');
      footer.id = 'ytmi-mod-footer';
      footer.className = 'ytmi-mod-footer';
      footer.textContent = version ? `YTM Immersion Mod · v${version}` : 'YTM Immersion Mod';
      panel.appendChild(footer);
    }

    // Ensure active tab is one of the 3 kept tabs
    const activeTab = panel.querySelector('.settings-tab-btn.active')?.getAttribute('data-tab');
    if (!activeTab || !['visuals', 'lyrics', 'data'].includes(activeTab)) {
      panel.querySelector('.settings-tab-btn[data-tab="visuals"]')?.click();
    }
  };

  const enhancePanel = (panel) => {
    if (!panel || isApplying) return;
    if (!panel.querySelector('.settings-tabs')) return;
    isApplying = true;
    try {
      const strings = LABELS[getActiveUiLang(panel)] || LABELS.en;
      ensureFpsRow(panel, strings);
      if (isModEdition) {
        applyModRedesign(panel, strings);
      }
    } finally {
      isApplying = false;
    }
  };

  const attachObserver = () => {
    const observePanel = (panel) => {
      if (panel._ytmiModObserved) return;
      panel._ytmiModObserved = true;
      enhancePanel(panel);
      const panelObs = new MutationObserver(() => {
        if (isApplying) return;
        if (panel.querySelector('.settings-tabs') && !panel.querySelector('#ytmi-fps-row')) {
          enhancePanel(panel);
          void refreshDetectedCap();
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
    edition: isModEdition ? 'mod' : 'author',
    getFps: () => (useMaxFps ? detectedMaxFps : Math.min(currentFps, detectedMaxFps)),
    getMaxFps: () => detectedMaxFps,
    isMaxFps: () => useMaxFps,
    setMaxFps: (cap) => {
      applyMaxFpsToEngine(cap);
      const panel = document.getElementById('ytm-settings-panel');
      if (panel) refreshFpsRowUi(panel);
      return detectedMaxFps;
    },
    setFps: (fps) => {
      applyFpsToEngine(fps);
      const panel = document.getElementById('ytm-settings-panel');
      if (panel) refreshFpsRowUi(panel);
      return storageSet(FPS_STORAGE_KEY, useMaxFps ? 'max' : currentFps);
    },
  };
}
