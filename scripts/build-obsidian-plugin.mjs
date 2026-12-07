import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import postcss from 'postcss';
import { compile } from 'tailwindcss';
import { Scanner } from '@tailwindcss/oxide';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'obsidian-export');

fs.mkdirSync(outDir, { recursive: true });

// 1. Bundle Obsidian plugin entry into CommonJS main.js
await esbuild.build({
  entryPoints: [path.join(rootDir, 'obsidian-plugin', 'src', 'plugin.ts')],
  bundle: true,
  minify: true,
  format: 'cjs',
  platform: 'browser',
  target: ['es2020'],
  outfile: path.join(outDir, 'main.js'),
  external: [
    'obsidian',
    'electron',
    '@codemirror/autocomplete',
    '@codemirror/collab',
    '@codemirror/commands',
    '@codemirror/language',
    '@codemirror/lint',
    '@codemirror/search',
    '@codemirror/state',
    '@codemirror/view',
    '@lezer/common',
    '@lezer/highlight',
    '@lezer/lr',
  ],
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  alias: {
    '@': rootDir,
  },
  logLevel: 'info',
});

// 2. Compile Tailwind v4 theme + utilities without global preflight,
// unwrap @layer via PostCSS, and scope every selector under .pa-root so
// our utilities beat Obsidian's unlayered app.css without leaking globally.
const indexCssPath = path.join(rootDir, 'src', 'index.css');
const scopedBaseReset = `
@layer base {
  .pa-root {
    background-color: transparent;
    color: var(--foreground);
    font-family: var(--font-sans);
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    min-height: 100%;
    width: 100%;
    min-width: 0;
  }

  .pa-root *,
  .pa-root *::before,
  .pa-root *::after {
    box-sizing: border-box;
    border-style: solid;
    border-width: 0;
    border-color: var(--color-border);
  }

  .pa-root h1,
  .pa-root h2,
  .pa-root h3,
  .pa-root p {
    margin: 0;
    font-size: inherit;
    font-weight: inherit;
  }

  .pa-root button,
  .pa-root input {
    font: inherit;
    color: inherit;
    letter-spacing: inherit;
    margin: 0;
    padding: 0;
  }

  .pa-root button {
    background-color: transparent;
    box-shadow: none;
    height: auto;
    min-height: 0;
    line-height: inherit;
    white-space: normal;
    border-radius: 0;
    font-weight: inherit;
  }

  .pa-root img,
  .pa-root svg {
    display: block;
    vertical-align: middle;
  }
}
`;

let rawCss = fs
  .readFileSync(indexCssPath, 'utf8')
  .replace('@custom-variant dark (&:where(.dark, .dark *));', '')
  .replace(
    '@import "tailwindcss";',
    '@layer theme, base, components, utilities;\n@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);',
  );

rawCss = rawCss.replace(/@layer base\s*\{[\s\S]*?\n\}/, scopedBaseReset);

const twDir = path.join(rootDir, 'node_modules', 'tailwindcss');

const compiled = await compile(rawCss, {
  base: path.dirname(indexCssPath),
  loadStylesheet: async (id, base) => {
    if (id === 'tailwindcss/theme.css') {
      const p = path.join(twDir, 'theme.css');
      return { path: p, base: twDir, content: fs.readFileSync(p, 'utf8') };
    }
    if (id === 'tailwindcss/utilities.css') {
      const p = path.join(twDir, 'utilities.css');
      return { path: p, base: twDir, content: fs.readFileSync(p, 'utf8') };
    }
    const resolved = path.resolve(base, id);
    return {
      path: resolved,
      base: path.dirname(resolved),
      content: fs.readFileSync(resolved, 'utf8'),
    };
  },
});

const scanner = new Scanner({
  sources: [
    { base: path.join(rootDir, 'src'), pattern: '**/*.{ts,tsx}', negated: false },
    { base: path.join(rootDir, 'obsidian-plugin'), pattern: '**/*.{ts,tsx}', negated: false },
  ],
});
const candidates = scanner.scan();
const cssOutput = compiled.build(candidates);

const ast = postcss.parse(cssOutput);

// Unwrap all @layer blocks in-place so Obsidian's unlayered app.css cannot override our utilities
ast.walkAtRules('layer', (atRule) => {
  if (atRule.nodes && atRule.nodes.length > 0) {
    atRule.replaceWith(atRule.nodes);
  } else {
    atRule.remove();
  }
});

// Scope every rule selector under .pa-root (except inside @keyframes / @font-face / @property)
ast.walkRules((rule) => {
  const parentName =
    rule.parent && rule.parent.type === 'atrule' ? rule.parent.name.toLowerCase() : '';
  if (parentName.endsWith('keyframes') || parentName === 'font-face' || parentName === 'property') {
    return;
  }

  rule.selectors = rule.selectors.map((sel) => {
    const trimmed = sel.trim();
    if (trimmed === ':root' || trimmed === ':host' || trimmed === ':root, :host') {
      return '.pa-root';
    }
    if (trimmed.includes(':root') || trimmed.includes(':host')) {
      return trimmed.replace(/:root|:host/g, '.pa-root');
    }
    if (trimmed === '.dark') {
      return '.pa-root.dark';
    }
    if (trimmed.startsWith('.dark ')) {
      return trimmed.replace(/^\.dark\s+/, '.pa-root.dark ');
    }
    if (trimmed.startsWith('.pa-root')) {
      return trimmed;
    }
    return `.pa-root ${trimmed}`;
  });
});

const obsidianHostCss = `
@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Silkscreen:wght@400;700&display=swap');

.pa-view-content {
  padding: 0 !important;
  overflow-y: auto;
  overflow-x: clip;
}

.pa-embed-host,
.pa-view-host {
  width: 100%;
  min-width: 0;
  min-height: 100%;
}

.pa-embed-host .pa-root {
  border-radius: 18px;
}
`;

fs.writeFileSync(path.join(outDir, 'styles.css'), `${obsidianHostCss}\n${ast.toString()}`);

// 3. Emit manifest.json
const manifest = {
  id: 'hub',
  name: 'Pocket Arcade · Hub',
  version: '1.0.0',
  minAppVersion: '1.5.0',
  description:
    'Pocket Arcade home dashboard for Obsidian: player ID badge, swipeable upcoming quiz inset, trading-card subject decks, and Tasks emoji queue.',
  author: 'Pocket Arcade',
  isDesktopOnly: false,
};
fs.writeFileSync(
  path.join(outDir, 'manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

// 4. Emit starter Home.md note
const homeNote = `---
type: hub-home
cssclasses:
  - pocket-arcade-home
---

\`\`\`hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Home.md'), homeNote);

console.log('Built Obsidian plugin bundle in public/obsidian-export/');
