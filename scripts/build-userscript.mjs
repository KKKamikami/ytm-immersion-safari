import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rollup } from 'rollup';
import { parseAst } from 'rollup/parseAst';
import resolve from '@rollup/plugin-node-resolve';
import { renderUserscriptHeader } from '../src/safari/userscript-header.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const UPSTREAM_DIR = path.join(ROOT_DIR, 'upstream');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OUTPUT_FILE_AUTHOR = path.join(DIST_DIR, 'ytm-immersion-safari.user.js');
const OUTPUT_FILE_MOD = path.join(DIST_DIR, 'ytm-immersion-mod.user.js');

const CDN_ASSET_BASE = 'https://cdn.jsdelivr.net/gh/naikaku1/YTM_Immersion@main/';

function buildStyleCss() {
  const rawCss = fs.readFileSync(path.join(UPSTREAM_DIR, 'src/css/style.css'), 'utf8');
  return rawCss.replaceAll(
    'chrome-extension://__MSG_@@extension_id__/',
    CDN_ASSET_BASE,
  );
}

function buildInlinedAssets() {
  const artistChangePng = fs
    .readFileSync(path.join(UPSTREAM_DIR, 'src/assets/icons/ArtistChange.png'))
    .toString('base64');

  return {
    'src/assets/icons/ArtistChange.png': `data:image/png;base64,${artistChangePng}`,
  };
}

async function bundleBackground() {
  const input = path.join(UPSTREAM_DIR, 'src/js/background.js');
  const bundle = await rollup({
    input,
    context: 'globalThis',
    plugins: [resolve()],
    onwarn(warning, warn) {
      if (warning.code === 'CIRCULAR_DEPENDENCY') return;
      warn(warning);
    },
  });

  try {
    const { output } = await bundle.generate({
      format: 'iife',
      sourcemap: false,
    });
    return output[0].code;
  } finally {
    await bundle.close();
  }
}

function buildPageBridgesCode(manifest) {
  const mainWorldGroup = manifest.content_scripts.find((cs) => cs.world === 'MAIN');
  if (!mainWorldGroup) {
    throw new Error('Could not find MAIN world content_scripts entry in upstream manifest.json');
  }
  return mainWorldGroup.js
    .map((relPath) => {
      const src = fs.readFileSync(path.join(UPSTREAM_DIR, relPath), 'utf8');
      return `// --- ${relPath} ---\n(function(){\n${src}\n})();`;
    })
    .join('\n\n');
}

function wrapTrustedHtmlAssignments(code) {
  const ast = parseAst(code);
  const replacements = [];

  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    if (
      node.type === 'AssignmentExpression' &&
      (node.operator === '=' || node.operator === '+=') &&
      node.left?.type === 'MemberExpression' &&
      !node.left.computed &&
      (node.left.property?.name === 'innerHTML' || node.left.property?.name === 'outerHTML')
    ) {
      if (node.operator === '=') {
        replacements.push({
          start: node.right.start,
          end: node.right.end,
          prefix: 'globalThis.__ytmiTrustedHTML(',
          suffix: ')',
        });
      }
    } else if (
      node.type === 'CallExpression' &&
      node.callee?.type === 'MemberExpression' &&
      !node.callee.computed &&
      node.callee.property?.name === 'insertAdjacentHTML' &&
      node.arguments?.length >= 2
    ) {
      const htmlArg = node.arguments[1];
      replacements.push({
        start: htmlArg.start,
        end: htmlArg.end,
        prefix: 'globalThis.__ytmiTrustedHTML(',
        suffix: ')',
      });
    }

    for (const [key, value] of Object.entries(node)) {
      if (key === 'start' || key === 'end' || key === 'type') continue;
      if (value && typeof value === 'object') walk(value);
    }
  };

  walk(ast);

  // Apply replacements from back to front to preserve offsets
  replacements.sort((a, b) => b.start - a.start);
  let out = code;
  for (const r of replacements) {
    out =
      out.slice(0, r.start) +
      r.prefix +
      out.slice(r.start, r.end) +
      r.suffix +
      out.slice(r.end);
  }
  return { code: out, count: replacements.length };
}

function patchFluidBgForSmoothCrossPlatform(src) {
  let out = src;

  const mustReplace = (target, replacement, label) => {
    if (!out.includes(target)) {
      throw new Error(`Failed to patch fluid-bg.js (${label})`);
    }
    out = out.replace(target, replacement);
  };

  // Higher mesh resolution (1/3 instead of 1/6) + dynamic system display refresh-rate FPS cap
  mustReplace('const RES_DIV = 6;', 'const RES_DIV = 3;', 'RES_DIV');
  mustReplace('const FPS = 12;', 'let targetFps = 30;\n  let maxFps = 60;\n  let useMaxFps = false;', 'FPS');

  // Avoid Windows hybrid-GPU/software fallback caused by low-power WebGL hint
  mustReplace(
    "powerPreference: 'low-power'",
    "powerPreference: 'default'",
    'powerPreference',
  );

  // Add screen-space dithering in fragment shader to eliminate 8-bit sRGB color banding on Windows
  mustReplace(
    `  c = mix(vec3(l), c, 1.6);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * uBright, 1.0);`,
    `  c = mix(vec3(l), c, 1.65);
  vec3 outColor = clamp(c, 0.0, 1.0) * uBright;
  float dither = (fract(sin(dot(gl_FragCoord.xy + fract(uTime), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(outColor + dither, 0.0, 1.0), 1.0);`,
    'shader-dithering',
  );

  // Replace Windows 15.6ms-jittery setTimeout pacing with pure rAF frame pacing
  mustReplace(
    `  const draw = (now) => {
    rafId = 0;
    if (!wanted || !gl) return;
    const early = 1000 / FPS - 2 - (now - lastDraw);
    if (early > 0) {
      // まだ早い(タイマーが少し早く来た時)。次のフレームでもう一度見る
      rafId = requestAnimationFrame(draw);
      return;
    }
    lastDraw = now;
    // タブが裏に回っていた等で間が空いても、一度に大きく進めない
    if (lastTick) clock += Math.min(now - lastTick, 200) / 1000;
    lastTick = now;
    drawOnce(now);
    // 次の 1 枚の 1 フレーム前までタイマーで待ってから rAF を頼む
    waitTimer = setTimeout(() => {
      waitTimer = 0;
      if (wanted && !rafId) rafId = requestAnimationFrame(draw);
    }, Math.max(0, 1000 / FPS - 20));
  };`,
    `  const draw = (now) => {
    rafId = 0;
    if (!wanted || !gl) return;
    const effectiveFps = useMaxFps ? maxFps : Math.min(targetFps, maxFps);
    if (!useMaxFps && effectiveFps < maxFps && lastDraw && (now - lastDraw) < (1000 / effectiveFps - 1.5)) {
      rafId = requestAnimationFrame(draw);
      return;
    }
    lastDraw = now;
    if (lastTick) clock += Math.min(now - lastTick, 200) / 1000;
    lastTick = now;
    drawOnce(now);
    if (wanted) rafId = requestAnimationFrame(draw);
  };`,
    'raf-pacing',
  );

  // Expose runtime dynamic FPS & system-cap API on FluidBg and globalThis.__ytmiFluidBg
  mustReplace(
    `    isRunning: () => !!(rafId || waitTimer),
    redraw,
    TEX,
  };
})();`,
    `    isRunning: () => !!(rafId || waitTimer),
    setMaxFps: (cap) => {
      const n = Math.round(Number(cap));
      if (!Number.isFinite(n)) return maxFps;
      maxFps = Math.max(60, Math.min(360, n));
      if (useMaxFps) targetFps = maxFps;
      else if (targetFps > maxFps) targetFps = maxFps;
      return maxFps;
    },
    getMaxFps: () => maxFps,
    isMaxFps: () => useMaxFps,
    setFps: (nextFps) => {
      if (nextFps === 'max') {
        useMaxFps = true;
        targetFps = maxFps;
        lastDraw = 0;
        if (!wanted && shown) redraw();
        return maxFps;
      }
      const n = Math.round(Number(nextFps));
      if (!Number.isFinite(n)) return targetFps;
      if (n >= maxFps) {
        useMaxFps = true;
        targetFps = maxFps;
      } else {
        useMaxFps = false;
        targetFps = Math.max(12, Math.min(maxFps, n));
      }
      lastDraw = 0;
      if (!wanted && shown) redraw();
      return useMaxFps ? maxFps : targetFps;
    },
    getFps: () => (useMaxFps ? maxFps : Math.min(targetFps, maxFps)),
    redraw,
    TEX,
  };
})();
globalThis.__ytmiFluidBg = FluidBg;`,
    'fps-api',
  );

  return out;
}

function buildContentScriptsCode(manifest) {
  const isolatedGroup = manifest.content_scripts.find((cs) => !cs.world);
  if (!isolatedGroup) {
    throw new Error('Could not find isolated content_scripts entry in upstream manifest.json');
  }

  const combined = isolatedGroup.js
    .map((relPath) => {
      let src = fs.readFileSync(path.join(UPSTREAM_DIR, relPath), 'utf8');

      // Upgrade WebGL FluidBg smoothness & eliminate Windows 8-bit banding/timer jitter
      if (relPath === 'src/js/module/fluid-bg.js') {
        src = patchFluidBgForSmoothCrossPlatform(src);
      }

      // Replace options.html iframe embedding with our native Safari inline provider toggles
      if (relPath === 'src/js/module/lyrics-ui.js') {
        const marker = 'function mountExtraProvidersFrame() {';
        const idx = src.indexOf(marker);
        if (idx === -1) {
          throw new Error('Failed to locate mountExtraProvidersFrame in lyrics-ui.js');
        }
        src =
          src.slice(0, idx) +
          `function mountExtraProvidersFrame() {
  if (typeof globalThis.__ytmiMountInlineExtraProviders === 'function') {
    void globalThis.__ytmiMountInlineExtraProviders(config.uiLang || 'en');
    return;
  }
` +
          src.slice(idx + marker.length);

        // Feed crisp unblurred 64x64 artwork to WebGL FluidBg (matching macOS WebKit where
        // CanvasRenderingContext2D.filter is ignored, preventing Chromium/Skia blur(4px) from
        // turning the 64x64 texture into a flat muddy grey soup on Windows)
        const blurTarget = `        ctx.filter = 'blur(4px)';
        ctx.drawImage(img, 0, 0, 64, 64);
        const blurredDataUrl = canvas.toDataURL();
        ui.bg.style.backgroundImage = \`url(\${blurredDataUrl})\`;
        // Apple Music 風の背景(fluid-bg.js)にも同じぼかしたジャケットを渡す
        if (typeof FluidBg !== 'undefined') FluidBg.setArtwork(canvas);`;
        if (!src.includes(blurTarget)) {
          throw new Error('Failed to locate 64x64 artwork blur block in lyrics-ui.js');
        }
        src = src.replace(
          blurTarget,
          `        ctx.filter = 'none';
        ctx.drawImage(img, 0, 0, 64, 64);
        if (typeof FluidBg !== 'undefined') FluidBg.setArtwork(canvas);
        const cssCanvas = document.createElement('canvas');
        cssCanvas.width = 64;
        cssCanvas.height = 64;
        const cssCtx = cssCanvas.getContext('2d');
        if (cssCtx) {
          cssCtx.filter = 'none';
          cssCtx.drawImage(img, 0, 0, 64, 64);
          cssCtx.filter = 'blur(2px)';
          cssCtx.drawImage(img, -4, -4, 72, 72);
        }
        const blurredDataUrl = (cssCtx ? cssCanvas : canvas).toDataURL();
        ui.bg.style.backgroundImage = \`url(\${blurredDataUrl})\`;`,
        );

        // Keep CSS fallback background smooth instead of stepping at 10 FPS (100ms steps)
        const quantTarget = 'const quantizeBackgroundAnimations = () => {';
        if (!src.includes(quantTarget)) {
          throw new Error('Failed to locate quantizeBackgroundAnimations in lyrics-ui.js');
        }
        src = src.replace(
          quantTarget,
          'const quantizeBackgroundAnimations = () => {\n  return; // Smooth compositor animation instead of 10 FPS stepping',
        );
      }

      return `// --- ${relPath} ---\n${src}`;
    })
    .join('\n\n');

  const wrapped = wrapTrustedHtmlAssignments(combined);
  console.log(`[build] Wrapped ${wrapped.count} TrustedHTML assignments in content scripts`);
  return wrapped.code;
}

async function bundleEdition({
  edition,
  outputPath,
  upstreamVersion,
  styleCss,
  inlinedAssets,
  pageBridgesCode,
  backgroundCode,
  contentScriptsCode,
}) {
  const isMod = edition === 'mod';
  const fullVersion = isMod ? `${upstreamVersion}-mod.4` : `${upstreamVersion}-safari.9`;

  const virtualModule = `
export const META = ${JSON.stringify({
    version: fullVersion,
    upstreamVersion,
    edition,
  })};
export const STYLE_CSS = ${JSON.stringify(styleCss)};
export const INLINED_ASSETS = ${JSON.stringify(inlinedAssets)};
export const PAGE_BRIDGES_CODE = ${JSON.stringify(pageBridgesCode)};
export function runPageBridges() {
${pageBridgesCode}
}
export function runBackground(fetch) {
${backgroundCode}
}
export function runContentScripts() {
${contentScriptsCode}
}
`;

  const finalBundle = await rollup({
    input: path.join(ROOT_DIR, 'src/safari/entry.js'),
    context: 'globalThis',
    plugins: [
      {
        name: 'virtual-ytmi-bundles',
        resolveId(id) {
          if (id === 'virtual:ytmi-bundles') return '\0virtual:ytmi-bundles';
          return null;
        },
        load(id) {
          if (id === '\0virtual:ytmi-bundles') return virtualModule;
          return null;
        },
      },
      resolve(),
    ],
    onwarn(warning, warn) {
      if (warning.code === 'CIRCULAR_DEPENDENCY') return;
      warn(warning);
    },
  });

  try {
    const { output } = await finalBundle.generate({
      format: 'iife',
      banner: renderUserscriptHeader(upstreamVersion, edition),
      sourcemap: false,
    });

    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.writeFileSync(outputPath, output[0].code, 'utf8');

    const sizeKB = (Buffer.byteLength(output[0].code, 'utf8') / 1024).toFixed(1);
    console.log(`[build] Done (${edition}) -> ${outputPath} (${sizeKB} KB)`);
  } finally {
    await finalBundle.close();
  }
}

async function build() {
  const manifestPath = path.join(UPSTREAM_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Upstream manifest not found at ${manifestPath}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const upstreamVersion = manifest.version;

  console.log(`[build] Building YTM-Immersion Author + Simplified Mod Userscripts (upstream v${upstreamVersion})...`);

  const styleCss = buildStyleCss();
  const inlinedAssets = buildInlinedAssets();
  const [backgroundCode, pageBridgesCode, contentScriptsCode] = await Promise.all([
    bundleBackground(),
    Promise.resolve(buildPageBridgesCode(manifest)),
    Promise.resolve(buildContentScriptsCode(manifest)),
  ]);

  const shared = {
    upstreamVersion,
    styleCss,
    inlinedAssets,
    pageBridgesCode,
    backgroundCode,
    contentScriptsCode,
  };

  await bundleEdition({
    ...shared,
    edition: 'author',
    outputPath: OUTPUT_FILE_AUTHOR,
  });
  await bundleEdition({
    ...shared,
    edition: 'mod',
    outputPath: OUTPUT_FILE_MOD,
  });
}

build().catch((err) => {
  console.error('[build] Failed:', err);
  process.exit(1);
});
