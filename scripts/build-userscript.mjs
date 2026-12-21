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
const OUTPUT_FILE = path.join(DIST_DIR, 'ytm-immersion-safari.user.js');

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

function buildContentScriptsCode(manifest) {
  const isolatedGroup = manifest.content_scripts.find((cs) => !cs.world);
  if (!isolatedGroup) {
    throw new Error('Could not find isolated content_scripts entry in upstream manifest.json');
  }

  const combined = isolatedGroup.js
    .map((relPath) => {
      let src = fs.readFileSync(path.join(UPSTREAM_DIR, relPath), 'utf8');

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
      }

      return `// --- ${relPath} ---\n${src}`;
    })
    .join('\n\n');

  const wrapped = wrapTrustedHtmlAssignments(combined);
  console.log(`[build] Wrapped ${wrapped.count} TrustedHTML assignments in content scripts`);
  return wrapped.code;
}

async function build() {
  const manifestPath = path.join(UPSTREAM_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Upstream manifest not found at ${manifestPath}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const upstreamVersion = manifest.version;
  const fullVersion = `${upstreamVersion}-safari.1`;

  console.log(`[build] Building YTM-Immersion Safari Userscript (upstream v${upstreamVersion})...`);

  const styleCss = buildStyleCss();
  const inlinedAssets = buildInlinedAssets();
  const [backgroundCode, pageBridgesCode, contentScriptsCode] = await Promise.all([
    bundleBackground(),
    Promise.resolve(buildPageBridgesCode(manifest)),
    Promise.resolve(buildContentScriptsCode(manifest)),
  ]);

  const virtualModule = `
export const META = ${JSON.stringify({ version: fullVersion, upstreamVersion })};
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
      banner: renderUserscriptHeader(upstreamVersion),
      sourcemap: false,
    });

    fs.mkdirSync(DIST_DIR, { recursive: true });
    fs.writeFileSync(OUTPUT_FILE, output[0].code, 'utf8');

    const sizeKB = (Buffer.byteLength(output[0].code, 'utf8') / 1024).toFixed(1);
    console.log(`[build] Done -> ${OUTPUT_FILE} (${sizeKB} KB)`);
  } finally {
    await finalBundle.close();
  }
}

build().catch((err) => {
  console.error('[build] Failed:', err);
  process.exit(1);
});
