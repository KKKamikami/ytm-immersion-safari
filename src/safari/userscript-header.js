export function renderUserscriptHeader(upstreamVersion, edition = 'author') {
  const isMod = edition === 'mod';
  const version = isMod ? `${upstreamVersion}-mod.3` : `${upstreamVersion}-safari.8`;
  const name = isMod
    ? 'YTM-Immersion Mod (Simplified / Safari & Cross-Platform)'
    : 'YTM-Immersion (Author Style / Safari & Cross-Platform)';
  const description = isMod
    ? `Standalone Simplified Mod edition of naikaku1/YTM_Immersion (v${upstreamVersion}) with redesigned 3-tab top-bar settings UI, dynamic system refresh-rate FPS control (12–native Hz), and upgraded dithered fluid background.`
    : `Standalone Author-style edition of naikaku1/YTM_Immersion (v${upstreamVersion}) with full original 8-tab settings UI, dynamic system refresh-rate FPS control (12–native Hz), and upgraded dithered fluid background.`;
  return `// ==UserScript==
// @name         ${name}
// @namespace    https://github.com/naikaku1/YTM_Immersion
// @version      ${version}
// @description  ${description}
// @author       Naikaku (Unofficial Safari & Cross-Platform Port)
// @copyright    2025 Naikaku (MIT License)
// @license      MIT
// @homepageURL  https://github.com/naikaku1/YTM_Immersion
// @match        https://music.youtube.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      lrclib.net
// @connect      lyricsplus-seven.vercel.app
// @connect      lyricsplus.prjktla.workers.dev
// @connect      lyricsplus.prjktla.my.id
// @connect      api-lyrics.simpmusic.org
// @connect      lrchub.coreone.work
// @connect      api-free.deepl.com
// @connect      api.deepl.com
// @connect      music.163.com
// @connect      raw.githubusercontent.com
// @connect      cdn.jsdelivr.net
// @connect      krcs.kugou.com
// @connect      lyrics.kugou.com
// @connect      api.liriqo-alfarrizi.workers.dev
// @connect      buaaa.buachi.work
// ==/UserScript==
/*
 * MIT License — Original work Copyright (c) 2025 Naikaku (https://github.com/naikaku1/YTM_Immersion)
 * Safari Userscript port Copyright (c) 2026 KamiKami
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 * and associated documentation files (the "Software"), to deal in the Software without restriction,
 * subject to the full MIT License terms included in the repository LICENSE file.
 */
`;
}
