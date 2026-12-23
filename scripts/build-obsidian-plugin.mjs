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
/* Placed BEFORE Tailwind utilities so every utility cleanly overrides the base reset,
   while still beating Obsidian's mobile theme button/input defaults. */
body .pa-root.pa-root {
  background-color: transparent;
  color: var(--foreground);
  font-family: var(--font-sans);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  min-height: 100%;
  width: 100%;
  min-width: 0;
}

body .pa-root.pa-root *,
body .pa-root.pa-root *::before,
body .pa-root.pa-root *::after {
  box-sizing: border-box;
  border-style: solid;
  border-width: 0;
  border-color: var(--color-border);
}

body .pa-root.pa-root h1,
body .pa-root.pa-root h2,
body .pa-root.pa-root h3,
body .pa-root.pa-root p {
  margin: 0;
  font-size: inherit;
  font-weight: inherit;
  color: inherit;
}

body .pa-root.pa-root button,
body .pa-root.pa-root input,
body .pa-root.pa-root select,
body .pa-root.pa-root textarea {
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
  margin: 0;
  padding: 0;
  min-width: 0;
  min-height: 0;
  height: auto;
  width: auto;
  max-width: none;
  background: transparent;
  background-color: transparent;
  box-shadow: none;
  border-radius: 0;
  border-width: 0;
  line-height: inherit;
  white-space: normal;
  font-weight: inherit;
  text-align: inherit;
  -webkit-appearance: none;
  appearance: none;
}

body .pa-root.pa-root textarea {
  white-space: pre-wrap;
}

body .pa-root.pa-root img,
body .pa-root.pa-root svg {
  display: block;
  vertical-align: middle;
  flex-shrink: 0;
  max-width: none;
}
`;

let rawCss = fs
  .readFileSync(indexCssPath, 'utf8')
  .replace(
    '@custom-variant dark (&:where(.dark, .dark *));',
    '@custom-variant dark (&:where(.dark, .dark *));',
  )
  .replace(
    '@import "tailwindcss";',
    '@layer theme, base, components, utilities;\n@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);',
  );

// Remove @layer base from inside rawCss; we prepend scopedBaseReset before all utilities below.
rawCss = rawCss.replace(/@layer base\s*\{[\s\S]*?\n\}/, '');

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

// Scope every rule selector under `body .pa-root.pa-root` (higher specificity than Obsidian mobile theme rules)
ast.walkRules((rule) => {
  const parentName =
    rule.parent && rule.parent.type === 'atrule' ? rule.parent.name.toLowerCase() : '';
  if (parentName.endsWith('keyframes') || parentName === 'font-face' || parentName === 'property') {
    return;
  }

  rule.selectors = rule.selectors.map((sel) => {
    const trimmed = sel.trim();
    if (trimmed === ':root' || trimmed === ':host' || trimmed === ':root, :host') {
      return 'body .pa-root.pa-root';
    }
    if (trimmed.includes(':root') || trimmed.includes(':host')) {
      return trimmed.replace(/:root|:host/g, 'body .pa-root.pa-root');
    }
    if (trimmed === '.dark') {
      return 'body .pa-root.pa-root.dark';
    }
    if (trimmed.startsWith('.dark ')) {
      return trimmed.replace(/^\.dark\s+/, 'body .pa-root.pa-root.dark ');
    }
    if (
      /^\.(pa-anim-none|pa-anim-lite|pa-font-system|pa-outline-subtle|pa-outline-none)(?=$|[\s.:#\[>,+~])/.test(
        trimmed,
      )
    ) {
      return `body .pa-root.pa-root${trimmed}`;
    }
    if (trimmed.startsWith('.pa-root')) {
      return `body .pa-root${trimmed}`;
    }
    return `body .pa-root.pa-root ${trimmed}`;
  });
});

const obsidianHostCss = `
@import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Silkscreen:wght@400;700&display=swap');
${scopedBaseReset}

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

/* Wide tablet/desktop layout for Subject Notes, Lesson Notes, Tasks Hub, Hobby Hub, Budget Hub, & Daily Notes */
.markdown-preview-view.pocket-arcade-subject,
.markdown-source-view.pocket-arcade-subject,
.markdown-preview-view.lesson-page,
.markdown-source-view.lesson-page,
.markdown-preview-view.pocket-arcade-tasks,
.markdown-source-view.pocket-arcade-tasks,
.markdown-preview-view.pocket-arcade-hobby,
.markdown-source-view.pocket-arcade-hobby,
.markdown-preview-view.pocket-arcade-budget,
.markdown-source-view.pocket-arcade-budget,
.markdown-preview-view.pocket-arcade-daily,
.markdown-source-view.pocket-arcade-daily {
  --file-line-width: min(1180px, 96%);
}

.markdown-preview-view.pocket-arcade-subject .markdown-preview-sizer,
.markdown-source-view.pocket-arcade-subject.is-readable-line-width .cm-sizer,
.markdown-preview-view.lesson-page .markdown-preview-sizer,
.markdown-source-view.lesson-page.is-readable-line-width .cm-sizer,
.markdown-preview-view.pocket-arcade-tasks .markdown-preview-sizer,
.markdown-source-view.pocket-arcade-tasks.is-readable-line-width .cm-sizer,
.markdown-preview-view.pocket-arcade-hobby .markdown-preview-sizer,
.markdown-source-view.pocket-arcade-hobby.is-readable-line-width .cm-sizer,
.markdown-preview-view.pocket-arcade-budget .markdown-preview-sizer,
.markdown-source-view.pocket-arcade-budget.is-readable-line-width .cm-sizer,
.markdown-preview-view.pocket-arcade-daily .markdown-preview-sizer,
.markdown-source-view.pocket-arcade-daily.is-readable-line-width .cm-sizer,
.markdown-preview-view.daily .markdown-preview-sizer,
.markdown-source-view.daily.is-readable-line-width .cm-sizer {
  max-width: min(860px, 96%);
}

/* ── Soft Pocket Arcade · Zero-Codeblock Daily Notes UI ── */
.markdown-preview-view.daily .d-img-src,
.d-img-src {
  display: none !important;
}

body .pa-root.pa-root.pa-daily-hero-sec,
body .pa-root.pa-root.pa-daily-wh,
body .pa-root.pa-root.pa-daily-rcpt,
body .pa-root.pa-root.pa-daily-dock-wrap,
body .pa-root.pa-root.modal.pa-daily-modal {
  min-height: auto;
}

body .pa-root.pa-root.pa-daily-rcpt {
  width: auto;
}

.pa-daily-hero-sec {
  margin: 0 0 1.25rem;
}

body .pa-root.pa-root .pa-daily-hero,
.pa-daily-hero {
  position: relative;
  overflow: hidden;
  border-radius: 22px;
  border: 2.5px solid var(--outline);
  background: var(--paper);
  box-shadow: 0 4px 0 0 var(--shadow-ink);
  padding: 18px 18px 16px;
}

body .pa-root.pa-root .pa-daily-hero.has-img {
  color: #fffcf0;
  background: #1b1714;
}

.pa-daily-hero-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  pointer-events: none;
}

.pa-daily-hero-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(16, 13, 11, 0.36) 0%, rgba(16, 13, 11, 0.72) 100%);
  pointer-events: none;
}

.pa-daily-hero-halftone {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.42;
  background-image: radial-gradient(circle, var(--halftone-dot) 1.2px, transparent 1.6px);
  background-size: 7px 7px;
  mask-image: linear-gradient(135deg, transparent 10%, black 90%);
}

.pa-daily-hero-top {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.pa-daily-hero-titles {
  min-width: 0;
}

.pa-daily-kicker {
  font-family: var(--font-pixel);
  font-size: 10px;
  line-height: 1.3;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--terra-deep);
  font-variant-numeric: tabular-nums;
}

.pa-daily-hero.has-img .pa-daily-kicker {
  color: rgba(255, 252, 240, 0.88);
}

.pa-daily-kicker-sm {
  font-family: var(--font-pixel);
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

.pa-daily-title {
  margin-top: 3px;
  font-family: var(--font-display);
  font-size: clamp(24px, 4.5vw, 32px);
  font-weight: 700;
  line-height: 1.1;
  color: var(--foreground);
}

.pa-daily-hero.has-img .pa-daily-title {
  color: #fffcf0;
}

.pa-daily-date {
  margin-top: 2px;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 500;
  color: var(--muted-foreground);
}

.pa-daily-hero.has-img .pa-daily-date {
  color: rgba(255, 252, 240, 0.86);
}

body .pa-root.pa-root .pa-daily-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

body .pa-root.pa-root .pa-daily-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 38px;
  min-height: 38px;
  padding: 0 10px;
  border-radius: 12px;
  border: 2px solid var(--outline);
  background: var(--surface-card);
  color: var(--foreground);
  box-shadow: 0 3px 0 0 var(--shadow-ink);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 110ms ease, box-shadow 110ms ease;
}

body .pa-root.pa-root .pa-daily-nav-btn:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: 0 1px 0 0 var(--shadow-ink);
}

body .pa-root.pa-root .pa-daily-nav-btn.pa-daily-nav-main.todo {
  background: var(--terra);
  color: #fffcf0;
}

body .pa-root.pa-root .pa-daily-nav-btn.off,
body .pa-root.pa-root .pa-daily-nav-btn:disabled {
  opacity: 0.4;
  cursor: default;
  box-shadow: none;
}

.pa-daily-nav-lbl {
  white-space: nowrap;
}

.pa-daily-chips {
  position: relative;
  z-index: 2;
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

body .pa-root.pa-root .pa-daily-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 4px 10px;
  border-radius: 10px;
  border: 2px solid var(--line);
  background: var(--surface-card);
  color: var(--foreground);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-hero.has-img .pa-daily-chip {
  border-color: rgba(255, 252, 240, 0.42);
  background: rgba(18, 15, 13, 0.48);
  color: #fffcf0;
  backdrop-filter: blur(8px);
}

body .pa-root.pa-root .pa-daily-chip.is-empty {
  border-style: dashed;
  color: var(--muted-foreground);
}

body .pa-root.pa-root .pa-daily-hero.has-img .pa-daily-chip.is-empty {
  color: rgba(255, 252, 240, 0.9);
}

.pa-daily-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.pa-daily-ico svg {
  width: 14px;
  height: 14px;
}

/* Foldable headings */
.markdown-preview-view.daily .pa-daily-fold {
  cursor: pointer;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.pa-daily-badge {
  margin-left: auto;
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
  color: var(--muted-foreground);
}

.pa-daily-badge.t {
  color: var(--teal-deep, #17706e);
}

.pa-daily-badge.o {
  color: var(--terra-deep, #a63e1a);
}

.theme-dark .pa-daily-badge.t,
body .pa-root.pa-root.dark .pa-daily-badge.t {
  color: #6ed2cf;
}

.theme-dark .pa-daily-badge.o,
body .pa-root.pa-root.dark .pa-daily-badge.o {
  color: #f49b78;
}

.pa-daily-hidden {
  display: none !important;
}

.pa-daily-wh {
  margin: 8px 0 14px;
}

body .pa-root.pa-root .pa-daily-card {
  border-radius: 18px;
  border: 2px solid var(--outline);
  background: var(--paper);
  box-shadow: 0 3px 0 0 var(--shadow-ink);
  padding: 12px 14px;
}

.pa-daily-muted,
.pa-daily-empty,
.pa-daily-count {
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  color: var(--muted-foreground);
}

body .pa-root.pa-root .pa-daily-empty {
  border-radius: 16px;
  border: 2px dashed var(--line);
  padding: 14px;
  text-align: center;
}

/* Tasks widget */
.pa-daily-tasks {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

body .pa-root.pa-root .pa-daily-task {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 12px;
  border: 2px solid var(--line);
  background: var(--surface-card);
  text-align: left;
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-task:hover {
  border-color: var(--outline);
}

body .pa-root.pa-root .pa-daily-tick {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  border: 2px solid var(--outline);
  background: var(--teal);
  color: #fffcf0;
  flex-shrink: 0;
}

.pa-daily-task-body {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.pa-daily-task-text {
  font-size: 13px;
  font-weight: 600;
  color: var(--foreground);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pa-daily-task-src {
  font-size: 11px;
  color: var(--muted-foreground);
}

.pa-daily-tags {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.pa-daily-tag {
  font-size: 10px;
  font-weight: 600;
  color: var(--teal-deep);
}

/* New notes folder rail */
.pa-daily-rail {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 4px 0 6px;
  -webkit-overflow-scrolling: touch;
}

body .pa-root.pa-root .pa-daily-folder {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 184px;
  flex-shrink: 0;
  padding: 10px 12px;
  border-radius: 16px;
  border: 2px solid var(--outline);
  border-top-width: 5px;
  background: var(--paper);
  box-shadow: 0 3px 0 0 var(--shadow-ink);
  text-align: left;
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-folder.is-terra {
  border-top-color: var(--terra);
}

body .pa-root.pa-root .pa-daily-folder.is-teal {
  border-top-color: var(--teal);
}

.pa-daily-folder-tab {
  font-family: var(--font-pixel);
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted-foreground);
}

.pa-daily-folder-name {
  margin-top: 4px;
  width: 100%;
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
  color: var(--foreground);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pa-daily-folder-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--muted-foreground);
  font-variant-numeric: tabular-nums;
}

/* Budget widget */
.pa-daily-money-root {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

body .pa-root.pa-root .pa-daily-wallet {
  border-radius: 18px;
  border: 2px solid var(--outline);
  background: var(--paper);
  box-shadow: 0 3px 0 0 var(--shadow-ink);
  padding: 14px 16px;
}

.pa-daily-w-top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.pa-daily-w-big {
  margin-top: 2px;
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.05;
  color: var(--foreground);
  font-variant-numeric: tabular-nums;
}

.pa-daily-w-side {
  display: flex;
  gap: 16px;
}

.pa-daily-w-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted-foreground);
}

.pa-daily-w-stat b {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.pa-daily-w-stat b.is-in {
  color: var(--teal-deep);
}

.pa-daily-w-stat b.is-out {
  color: var(--terra-deep);
}

body .pa-root.pa-root .pa-daily-seg {
  margin-top: 10px;
  display: flex;
  gap: 3px;
  height: 11px;
  padding: 2px;
  border-radius: 8px;
  border: 1.5px solid var(--line);
  background: var(--surface-card);
}

.pa-daily-seg > div {
  border-radius: 4px;
  height: 100%;
}

.pa-daily-seg > .is-terra,
.pa-daily-leg i.is-terra {
  background: var(--terra);
}

.pa-daily-seg > .is-teal,
.pa-daily-leg i.is-teal {
  background: var(--teal);
}

.pa-daily-legs {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
}

.pa-daily-leg {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted-foreground);
  font-variant-numeric: tabular-nums;
}

.pa-daily-leg i {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
}

/* Add entry drawer */
body .pa-root.pa-root .pa-daily-add {
  border-radius: 16px;
  border: 2px solid var(--line);
  background: var(--paper);
  overflow: hidden;
}

.pa-daily-add-sum {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 8px 14px;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 700;
  color: var(--foreground);
  cursor: pointer;
  list-style: none;
}

.pa-daily-add-sum::-webkit-details-marker {
  display: none;
}

body .pa-root.pa-root .pa-daily-add-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-top: 2px solid var(--line);
  background: var(--surface-card);
  padding: 12px;
}

body .pa-root.pa-root .pa-daily-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  border: 2px solid var(--line);
  background: var(--paper);
}

body .pa-root.pa-root .pa-daily-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  border-radius: 9px;
  border: 2px solid transparent;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted-foreground);
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-tab.on {
  border-color: var(--outline);
  background: var(--terra);
  color: #fffcf0;
  box-shadow: 0 2px 0 0 var(--shadow-ink);
}

body .pa-root.pa-root .pa-daily-add.is-recv .pa-daily-tab.on {
  background: var(--teal);
}

.pa-daily-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

body .pa-root.pa-root .pa-daily-in {
  min-height: 40px;
  width: 100%;
  padding: 6px 11px;
  border-radius: 12px;
  border: 2px solid var(--line);
  background: var(--paper);
  color: var(--foreground);
  font-family: var(--font-sans);
  font-size: 16px;
  font-weight: 500;
}

body .pa-root.pa-root .pa-daily-in:focus {
  outline: none;
  border-color: var(--outline);
}

.pa-daily-amt {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.pa-daily-opts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pa-daily-opts.scroll {
  flex-wrap: nowrap;
  overflow-x: auto;
  padding-bottom: 2px;
}

body .pa-root.pa-root .pa-daily-opt {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 4px 11px;
  border-radius: 11px;
  border: 2px solid var(--line);
  background: var(--paper);
  color: var(--muted-foreground);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-opt.on {
  border-color: var(--outline);
  background: var(--terra);
  color: #fffcf0;
  box-shadow: 0 2px 0 0 var(--shadow-ink);
}

body .pa-root.pa-root .pa-daily-add.is-recv .pa-daily-opt.on,
body .pa-root.pa-root.pa-daily-entry-modal.is-recv .pa-daily-opt.on,
body .pa-root.pa-root .pa-daily-entry-modal.is-recv .pa-daily-opt.on {
  background: var(--teal);
}

body .pa-root.pa-root .pa-daily-opt.pa-daily-sq {
  width: 38px;
  height: 38px;
  padding: 0;
  justify-content: center;
}

body .pa-root.pa-root .pa-daily-go {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 6px 18px;
  border-radius: 12px;
  border: 2px solid var(--outline);
  background: var(--terra);
  color: #fffcf0;
  box-shadow: 0 3px 0 0 var(--shadow-ink);
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-add.is-recv .pa-daily-go,
body .pa-root.pa-root.pa-daily-entry-modal.is-recv .pa-daily-go,
body .pa-root.pa-root .pa-daily-entry-modal.is-recv .pa-daily-go {
  background: var(--teal);
}

body .pa-root.pa-root .pa-daily-del {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 12px;
  border: 2px solid var(--line);
  background: var(--paper);
  color: var(--terra-deep);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-del.armed {
  border-color: var(--outline);
  background: var(--terra);
  color: #fffcf0;
}

.pa-daily-msg {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted-foreground);
  min-height: 16px;
}

/* Receipt rows under Spent / Received */
body .pa-root.pa-root.pa-daily-rcpt {
  list-style: none !important;
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 6px 0 6px -16px;
  padding: 9px 12px;
  border-radius: 14px;
  border: 2px solid var(--line);
  background: var(--paper);
  cursor: pointer;
  transition: border-color 140ms ease, transform 140ms ease;
}

body .pa-root.pa-root.pa-daily-rcpt:hover {
  border-color: var(--outline);
  transform: translateY(-1px);
}

body .pa-root.pa-root.pa-daily-rcpt .list-bullet {
  display: none !important;
}

.pa-daily-rcpt-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  flex-shrink: 0;
}

body .pa-root.pa-root.pa-daily-rcpt.is-spend .pa-daily-rcpt-ico {
  background: var(--terra-soft);
  color: var(--terra-deep);
}

body .pa-root.pa-root.pa-daily-rcpt.is-recv .pa-daily-rcpt-ico {
  background: var(--teal-soft);
  color: var(--teal-deep);
}

.pa-daily-rcpt-body {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.pa-daily-rcpt-item {
  font-size: 14px;
  font-weight: 700;
  color: var(--foreground);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pa-daily-rcpt-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted-foreground);
}

.pa-daily-rcpt-amt {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--foreground);
  flex-shrink: 0;
}

li.pa-daily-rcpt.is-recv .pa-daily-rcpt-amt {
  color: var(--teal-deep);
}

.pa-daily-rcpt-edit {
  display: inline-flex;
  color: var(--muted-foreground);
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

/* Modals (Check-in & Edit Entry) */
body .pa-root.pa-root.modal.pa-daily-modal {
  border-radius: 24px !important;
  border: 3px solid var(--outline) !important;
  background: var(--background) !important;
  color: var(--foreground) !important;
  box-shadow: 0 8px 0 0 var(--shadow-ink) !important;
  padding: 20px !important;
}

.pa-daily-modal-title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 700;
  color: var(--foreground);
  margin-bottom: 12px;
}

.pa-daily-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pa-daily-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pa-daily-lbl {
  font-family: var(--font-pixel);
  font-size: 9px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted-foreground);
}

.pa-daily-val {
  min-width: 52px;
  text-align: center;
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 700;
  color: var(--foreground);
  font-variant-numeric: tabular-nums;
}

.pa-daily-small {
  max-width: 180px;
}

body .pa-root.pa-root .pa-daily-thumb {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  border: 2px solid var(--outline);
  background-size: cover;
  background-position: center;
}

.pa-daily-file {
  display: none !important;
}

.pa-daily-entry {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

body .pa-root.pa-root .pa-daily-modal-foot {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 2px solid var(--line);
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.pa-daily-modal-foot.split {
  justify-content: space-between;
}

.pa-daily-sum {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.pa-daily-sumrow {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* Optional bottom dock inside Daily Notes */
.pa-daily-dock-wrap {
  position: sticky;
  bottom: 12px;
  z-index: 20;
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-bottom: 6px;
  pointer-events: none;
}

body .pa-root.pa-root .pa-daily-dock {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  border-radius: 20px;
  border: 2.5px solid var(--outline);
  background: var(--paper);
  box-shadow: 0 4px 0 0 var(--shadow-ink);
}

body .pa-root.pa-root .pa-daily-dock-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 60px;
  min-height: 46px;
  padding: 4px 10px;
  border-radius: 13px;
  border: 2px solid transparent;
  color: var(--foreground);
  cursor: pointer;
}

body .pa-root.pa-root .pa-daily-dock-btn:hover {
  background: var(--surface-card);
  border-color: var(--line);
}

.pa-daily-dock-ico {
  display: inline-flex;
  width: 18px;
  height: 18px;
}

.pa-daily-dock-lbl {
  font-size: 10px;
  font-weight: 700;
}

/* Diagnostics & Log modals */
body .pa-root.pa-root .pa-daily-diag-row {
  display: flex;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--background-modifier-border);
}

.pa-daily-diag-mark {
  flex: none;
  width: 16px;
  font-weight: 800;
}

.pa-daily-diag-mark.is-ok {
  color: var(--text-success);
}

.pa-daily-diag-mark.is-fail {
  color: var(--text-error);
}

.pa-daily-diag-mark.is-info {
  color: var(--text-muted);
}

.pa-daily-diag-lbl {
  font-weight: 700;
}

.pa-daily-diag-det {
  font-size: 12px;
  color: var(--text-muted);
  white-space: pre-wrap;
  word-break: break-word;
}

.pa-daily-log-head {
  font-weight: 700;
  margin-top: 12px;
}

.pa-daily-log-msg {
  max-height: 160px;
  overflow: auto;
  font-size: 11px;
  white-space: pre-wrap;
}

/* ── Time-of-day atmospheric hero tint ── */
.pa-daily-hero-tod {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}

.pa-daily-hero.is-tod-morning .pa-daily-hero-tod {
  background:
    radial-gradient(ellipse at 85% 10%, rgba(245, 176, 102, 0.36), transparent 58%),
    radial-gradient(ellipse at 10% 90%, rgba(47, 164, 160, 0.16), transparent 60%);
}

.pa-daily-hero.is-tod-afternoon .pa-daily-hero-tod {
  background:
    radial-gradient(ellipse at 85% 10%, rgba(47, 164, 160, 0.28), transparent 60%),
    radial-gradient(ellipse at 15% 95%, rgba(214, 93, 46, 0.14), transparent 60%);
}

.pa-daily-hero.is-tod-evening .pa-daily-hero-tod {
  background:
    radial-gradient(ellipse at 85% 10%, rgba(214, 93, 46, 0.34), transparent 58%),
    radial-gradient(ellipse at 12% 90%, rgba(124, 92, 191, 0.22), transparent 62%);
}

.pa-daily-hero.is-tod-night .pa-daily-hero-tod {
  background:
    radial-gradient(ellipse at 80% 10%, rgba(104, 88, 186, 0.32), transparent 60%),
    radial-gradient(ellipse at 15% 90%, rgba(47, 164, 160, 0.18), transparent 60%);
}

/* ── Quick write Gratitude & Highlight prompts ── */
.pa-daily-prompts {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.pa-daily-prompts-lbl {
  font-family: var(--font-pixel);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted-foreground);
  margin-right: 2px;
}

body .pa-root.pa-root .pa-daily-prompt-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 32px;
  padding: 4px 10px;
  border-radius: 10px;
  border: 1.5px solid var(--line);
  background: var(--paper);
  color: var(--foreground);
  font-family: var(--font-sans);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 110ms ease, border-color 140ms ease, background 140ms ease;
}

body .pa-root.pa-root .pa-daily-prompt-btn svg {
  width: 12px;
  height: 12px;
  color: var(--terra-deep);
}

body .pa-root.pa-root .pa-daily-prompt-btn:hover {
  border-color: var(--outline);
}

body .pa-root.pa-root .pa-daily-prompt-btn:active,
body .pa-root.pa-root .pa-daily-prompt-btn.is-flash {
  transform: scale(0.95);
  border-color: var(--outline);
  background: var(--teal);
  color: #fffcf0;
}

body .pa-root.pa-root .pa-daily-prompt-btn.is-flash svg {
  color: #fffcf0;
}

/* ── Subordinate compact collapsible drawer headings ── */
.markdown-preview-view.daily .pa-daily-fold {
  margin-top: 1.15rem;
  margin-bottom: 0.25rem;
  padding: 8px 12px;
  border-radius: 12px;
  border: 1.5px solid var(--background-modifier-border);
  background: var(--background-secondary);
  font-size: 0.92rem;
  font-weight: 700;
  opacity: 0.92;
  transition: opacity 150ms ease, border-color 150ms ease;
}

.markdown-preview-view.daily .pa-daily-fold:hover {
  opacity: 1;
}

.markdown-preview-view.daily .pa-daily-fold.pa-daily-closed {
  opacity: 0.8;
}

/* ── Dynamic Check-in Sliders & Sleep Arc Gauge ── */
@keyframes pa-icon-pop {
  0% { transform: scale(0.72); opacity: 0.6; }
  65% { transform: scale(1.12); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

body .pa-root.pa-root .pa-daily-slider-card,
body .pa-root.pa-root .pa-daily-sleep-card {
  --pa-accent: var(--foreground);
  --pa-tint: var(--surface-card);
  border-radius: 18px;
  border: 2px solid var(--line);
  background: var(--pa-tint);
  padding: 12px 14px;
  transition: border-color 160ms ease, background 160ms ease;
}

body .pa-root.pa-root .pa-daily-slider-card[data-tone="green"],
body .pa-root.pa-root .pa-daily-sleep-card[data-tone="green"] {
  --pa-accent: var(--green, #2e9e62);
  --pa-tint: rgba(46, 158, 98, 0.12);
  border-color: rgba(46, 158, 98, 0.45);
}

body .pa-root.pa-root .pa-daily-slider-card[data-tone="teal"],
body .pa-root.pa-root .pa-daily-sleep-card[data-tone="teal"] {
  --pa-accent: var(--teal, #2fa4a0);
  --pa-tint: var(--teal-soft);
  border-color: rgba(47, 164, 160, 0.45);
}

body .pa-root.pa-root .pa-daily-slider-card[data-tone="terra"],
body .pa-root.pa-root .pa-daily-sleep-card[data-tone="terra"] {
  --pa-accent: var(--terra, #d65d2e);
  --pa-tint: var(--terra-soft);
  border-color: rgba(214, 93, 46, 0.45);
}

body .pa-root.pa-root .pa-daily-sleep-card[data-tone="violet"] {
  --pa-accent: var(--violet, #7c5cbf);
  --pa-tint: rgba(124, 92, 191, 0.12);
  border-color: rgba(124, 92, 191, 0.45);
}

.pa-daily-slider-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pa-daily-slider-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.pa-daily-slider-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 2px solid var(--outline);
  background: var(--pa-accent);
  color: #fffcf0;
}

.pa-daily-slider-card.is-empty .pa-daily-slider-badge {
  background: var(--paper);
  color: var(--muted-foreground);
}

.pa-daily-slider-badge.is-pop {
  animation: pa-icon-pop 220ms cubic-bezier(0.16, 1, 0.3, 1);
}

.pa-daily-slider-badge svg {
  width: 15px;
  height: 15px;
}

.pa-daily-slider-val {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
  color: var(--foreground);
}

body .pa-root.pa-root .pa-daily-slider-clear {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted-foreground);
  cursor: pointer;
  padding: 2px 4px;
}

body .pa-root.pa-root .pa-daily-slider-clear:hover {
  color: var(--foreground);
}

.pa-daily-energy-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 16px;
}

.pa-daily-energy-bar {
  width: 5px;
  border-radius: 2px;
  background: var(--muted-foreground);
  opacity: 0.28;
  transition: opacity 150ms ease, transform 150ms ease, background 150ms ease;
}

.pa-daily-energy-bar:nth-child(1) { height: 7px; }
.pa-daily-energy-bar:nth-child(2) { height: 11px; }
.pa-daily-energy-bar:nth-child(3) { height: 15px; }
.pa-daily-energy-bar:nth-child(n+4) { height: 16px; }

.pa-daily-energy-bar.is-on {
  opacity: 1;
  background: var(--pa-accent);
}

.pa-daily-range-wrap {
  margin-top: 10px;
}

body .pa-root.pa-root input.pa-daily-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 10px;
  border-radius: 999px;
  border: 1.5px solid var(--outline);
  background: linear-gradient(
    to right,
    var(--pa-accent) 0%,
    var(--pa-accent) var(--pa-fill, 0%),
    var(--paper) var(--pa-fill, 0%),
    var(--paper) 100%
  );
  cursor: pointer;
}

body .pa-root.pa-root input.pa-daily-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: 2.5px solid var(--outline);
  background: var(--pa-accent);
  box-shadow: 0 2px 0 0 var(--shadow-ink);
  cursor: grab;
}

body .pa-root.pa-root input.pa-daily-range::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: 2.5px solid var(--outline);
  background: var(--pa-accent);
  box-shadow: 0 2px 0 0 var(--shadow-ink);
  cursor: grab;
}

.pa-daily-stops {
  margin-top: 10px;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 5px;
}

body .pa-root.pa-root .pa-daily-stop {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 44px;
  padding: 5px 4px;
  border-radius: 11px;
  border: 2px solid transparent;
  background: var(--paper);
  color: var(--muted-foreground);
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 110ms ease, border-color 140ms ease, background 140ms ease;
}

body .pa-root.pa-root .pa-daily-stop.on {
  border-color: var(--outline);
  background: var(--pa-accent);
  color: #fffcf0;
  box-shadow: 0 2px 0 0 var(--shadow-ink);
}

body .pa-root.pa-root .pa-daily-stop:active {
  transform: scale(0.95);
}

.pa-daily-stop span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.pa-daily-sleep-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
}

@media (min-width: 520px) {
  .pa-daily-sleep-body {
    flex-direction: row;
    gap: 16px;
  }
}

.pa-daily-sleep-gauge {
  position: relative;
  width: 170px;
  height: 98px;
  flex-shrink: 0;
}

.pa-daily-sleep-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.pa-sleep-track,
.pa-sleep-zone,
.pa-sleep-prog {
  fill: none;
  stroke-width: 12;
  stroke-linecap: round;
}

.pa-sleep-track {
  stroke: var(--line);
}

.pa-sleep-zone {
  stroke: var(--green, #2e9e62);
  stroke-opacity: 0.28;
  stroke-linecap: butt;
}

.pa-sleep-prog {
  stroke: var(--pa-accent);
  transition: stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1), stroke 180ms ease;
}

.pa-daily-sleep-center {
  position: absolute;
  inset: auto 0 6px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
}

.pa-daily-sleep-num {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 700;
  line-height: 1;
  color: var(--foreground);
  font-variant-numeric: tabular-nums;
}

.pa-daily-sleep-cue {
  margin-top: 3px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pa-accent);
}

.pa-daily-sleep-ctrl {
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pa-daily-sleep-btns {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pa-daily-sleep-ticks {
  display: flex;
  justify-content: space-between;
  padding: 0 46px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--muted-foreground);
  font-variant-numeric: tabular-nums;
}

.pa-daily-sleep-ticks .is-goal {
  color: var(--green, #2e9e62);
}

/* ── Obsidian Community Plugin Settings: Visual Choice Editor & Icon Picker ── */
.pa-set-choice-group {
  margin: 14px 0 18px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--background-modifier-border);
  background: var(--background-secondary);
}

.pa-set-choice-head {
  margin-bottom: 10px;
}

.pa-set-choice-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pa-set-choice-row,
.pa-set-add-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pa-set-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  flex-shrink: 0;
  border-radius: 8px;
  border: 1px solid var(--background-modifier-border);
  background: var(--background-primary);
  color: var(--text-normal);
  cursor: pointer;
}

.pa-set-icon-btn:hover {
  border-color: var(--interactive-accent);
  color: var(--interactive-accent);
}

.pa-set-label-inp {
  flex: 1;
  min-width: 0;
  height: 34px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid var(--background-modifier-border);
  background: var(--background-primary);
  color: var(--text-normal);
}

.pa-set-row-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.pa-set-mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 7px;
  border: 1px solid var(--background-modifier-border);
  background: var(--background-primary);
  color: var(--text-muted);
  cursor: pointer;
}

.pa-set-mini-btn:hover:not(:disabled) {
  color: var(--text-normal);
  border-color: var(--text-muted);
}

.pa-set-mini-btn.is-del:hover:not(:disabled) {
  color: var(--text-error);
  border-color: var(--text-error);
}

.pa-set-mini-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.pa-set-add-row {
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px dashed var(--background-modifier-border);
}

.pa-set-add-btn {
  height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  background: var(--interactive-accent);
  color: var(--text-on-accent);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.pa-icon-picker-modal .pa-ip-search-wrap {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.pa-icon-picker-modal .pa-ip-search {
  flex: 1;
  min-width: 0;
  height: 36px;
}

.pa-icon-picker-modal .pa-ip-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  gap: 6px;
  max-height: 340px;
  overflow-y: auto;
  padding: 2px;
}

.pa-icon-picker-modal .pa-ip-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 10px 4px;
  height: auto;
  border-radius: 10px;
  border: 1px solid var(--background-modifier-border);
  background: var(--background-secondary);
  color: var(--text-normal);
  cursor: pointer;
}

.pa-icon-picker-modal .pa-ip-item.is-active,
.pa-icon-picker-modal .pa-ip-item:hover {
  border-color: var(--interactive-accent);
  color: var(--interactive-accent);
}

.pa-icon-picker-modal .pa-ip-lbl {
  font-size: 9.5px;
  color: var(--text-muted);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pa-icon-picker-modal .pa-ip-empty {
  grid-column: 1 / -1;
  text-align: center;
  padding: 20px;
  color: var(--text-muted);
  font-size: 12px;
}

@media (max-width: 520px) {
  .pa-daily-pair {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pa-daily-nav-btn,
  body .pa-root.pa-root.pa-daily-rcpt,
  .pa-sleep-prog,
  .pa-daily-slider-badge.is-pop,
  body .pa-root.pa-root .pa-daily-prompt-btn,
  body .pa-root.pa-root .pa-daily-stop {
    transition: none !important;
    animation: none !important;
  }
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

// 5. Emit Subject Template (Unit).md using native \`\`\`subject\`\`\` codeblock
const subjectTemplate = `---
type: subject
course_number: 
course_title: 
year: 1
semester: 1
units: 
instructor: 
room: 
color: orange
term: final
anki: true
show_scores: true
term_1: 
term_2: 
lesson_folder: 01 - BS Nursing/Lessons/1/COURSE CODE
projects: []
tags:
  - subject
cssclasses:
  - pocket-arcade-subject
image: 
---

\`\`\`subject
\`\`\`

## Tasks
\`\`\`tasks
not done
tags include #course
sort by due
hide toolbar
hide backlink
hide edit button
hide created date
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Subject Template (Unit).md'), subjectTemplate);

// 6. Emit Lesson Template (Unit).md with YAML Properties strictly at line 1 and Templater hook below
const lessonTemplate = `---
type: lesson
cssclasses:
  - lesson-page
course_number: ""
unit: 1
sub_unit: "1"
topic: ""
date: ""
status: not-started
semester: 1
year: 1
term: final
quiz: 
quiz_name: 
quiz_score: 
quiz_total: 
confidence: 
anki: todo
tags:
  - lesson
---

\`\`\`lesson
\`\`\`

<%*
// Handed values: the "+ New" button on a subject note sets globalThis.__sjNewLesson, so nothing is asked.
// Run by hand, this asks, then takes semester / year / term / folder from the matching subject note.
const H = globalThis.__sjNewLesson;
let courseNumber = "", unit = 1, subUnit = "1", topic = "", semester = 1, year = 1, term = "final", anki = "todo", folder = "01 - BS Nursing/Lessons";
if (H) {
  courseNumber = String(H.course_number ?? "");
  unit = H.unit ?? 1;
  subUnit = String(H.sub_unit ?? "1");
  topic = String(H.topic ?? "");
  semester = H.semester ?? 1;
  year = H.year ?? 1;
  term = H.term || "final";
  anki = H.anki === false || String(H.anki).toLowerCase() === "false" || String(H.anki).toLowerCase() === "na" ? "na" : "todo";
} else {
  courseNumber = await tp.system.prompt("Course number (e.g. PSY 110)?");
  unit = await tp.system.prompt("Unit number (e.g. 1)?");
  subUnit = await tp.system.prompt("Sub-unit number (e.g. 2, for 1.2)?");
  topic = await tp.system.prompt("Lesson topic?");
  const hit = app.vault.getMarkdownFiles().map(f => app.metadataCache.getFileCache(f)?.frontmatter)
    .find(m => m && m.type === "subject" && String(m.course_number) === String(courseNumber));
  if (hit) {
    semester = hit.semester ?? 1;
    year = hit.year ?? 1;
    if (hit.term && String(hit.term).toLowerCase() !== "all") term = String(hit.term);
    if (hit.lesson_folder) folder = String(hit.lesson_folder).replace(/\\/$/, "");
    if (hit.anki === false || String(hit.anki).toLowerCase() === "false") anki = "na";
  }
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTopic = String(topic || "").replace(/[\\\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "lesson";
    fm.cssclasses = ["lesson-page"];
    fm.course_number = String(courseNumber || "");
    fm.unit = Number(unit) || 1;
    fm.sub_unit = /^\\d+$/.test(String(subUnit)) ? Number(subUnit) : String(subUnit || "");
    fm.topic = String(topic || "");
    fm.date = todayStr;
    fm.status = fm.status || "not-started";
    fm.semester = semester;
    fm.year = year;
    fm.term = term;
    fm.anki = anki;
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) fm.tags = ["lesson"];
  });
  if (!H && safeTopic) {
    await tp.file.move(folder + "/Unit " + unit + "." + subUnit + " - " + safeTopic);
  }
});
-%>
`;
fs.writeFileSync(path.join(outDir, 'Lesson Template (Unit).md'), lessonTemplate);

// 7. Emit starter Tasks.md note using native \`\`\`tasks-hub\`\`\` codeblock
const tasksNote = `---
type: tasks-hub
cssclasses:
  - pocket-arcade-tasks
shell: teal
lcd: green
mascot: true
smart_add: true
capacity: 4
scanlines: true
---

\`\`\`tasks-hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Tasks.md'), tasksNote);

// 8. Emit starter Hobby.md note using native \`\`\`hobby-hub\`\`\` codeblock
const hobbyNote = `---
type: hobby-hub
cssclasses:
  - pocket-arcade-hobby
shell: indigo
lcd: glacier
scanlines: true
default_mode: showcase
compact_cards: false
---

\`\`\`hobby-hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Hobby.md'), hobbyNote);

// 8b. Emit starter Budget.md note using native \`\`\`budget-hub\`\`\` codeblock
const budgetNote = `---
type: budget-hub
cssclasses:
  - pocket-arcade-budget
daily_folder: 02 - Personal/Daily
currency: ₱
weekly_budget: 1500
history_days: 120
week_start: 1
spent_heading: Spent
received_heading: Received
base_balance_note: 02 - Personal/Base Balance.md
categories:
  - Food
  - Transport
  - School
  - Bills
  - Shopping
  - Health
  - Other
income_sources:
  - Allowance
  - Salary
  - Gift
  - Other
shell: orange
scanlines: true
---

\`\`\`budget-hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Budget.md'), budgetNote);

// 8c. Emit zero-codeblock Daily Note Template.md (renders automatically via cssclasses: [daily])
const dailyNoteTemplate = `---
date: <% tp.date.now("YYYY-MM-DD", 0, tp.file.title, "YYYY-MM-DD") %>
day_type:
event:
sleep_hours:
mood:
energy:
weather:
location:
image:
cssclasses: [daily]
tags: [daily]
---

> [!tip] Highlight
> What mattered most today?

## Log
- 

## Tasks

## New notes

## Budget

###### Received

###### Spent
`;
fs.writeFileSync(path.join(outDir, 'Daily Note Template.md'), dailyNoteTemplate);

// 9. Emit Hobby Template.md with YAML Properties strictly at line 1 and Templater hook below
const hobbyTemplate = `---
type: hobby
title: ""
category: games
status: planned
rating: 
cover: ""
genres: []
date_added: ""
date_started: ""
date_finished: ""
platform: ""
author: ""
artist: ""
media_kind: movie
progress: 0
total: 
tags:
  - hobby
---

## Notes

<%*
const H = globalThis.__sjNewHobby;
let title = "";
let category = "games";
let status = "planned";
if (H) {
  title = String(H.title ?? "");
  category = String(H.category ?? "games");
  status = String(H.status ?? "planned");
} else {
  title = await tp.system.prompt("Entry title?");
  category = await tp.system.suggester(
    ["Games", "Movies & TV", "Books", "Manga", "Music", "Other"],
    ["games", "movies", "books", "manga", "music", "other"]
  ) || "games";
  status = await tp.system.suggester(
    ["Wishlist / Planned", "Ongoing", "Completed"],
    ["planned", "ongoing", "completed"]
  ) || "planned";
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTitle = String(title || "Untitled Entry").replace(/[\\\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "hobby";
    fm.title = String(title || file.basename);
    fm.category = category;
    fm.status = fm.status || status;
    if (!fm.date_added) fm.date_added = todayStr;
    if ((fm.status === "ongoing" || fm.status === "completed") && !fm.date_started) {
      fm.date_started = todayStr;
    }
    if (fm.status === "completed" && !fm.date_finished) {
      fm.date_finished = todayStr;
    }
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) {
      fm.tags = ["hobby", category];
    }
  });
  if (!H && safeTitle) {
    await tp.file.move("03 - Hobby/" + safeTitle);
  }
});
-%>
`;
fs.writeFileSync(path.join(outDir, 'Hobby Template.md'), hobbyTemplate);

// 10. Emit Project Template.md with YAML Properties strictly at line 1 and Templater hook below
const projectTemplate = `---
type: project
title: ""
course_number: ""
category: ""
status: ongoing
start: ""
due: ""
priority: medium
tags:
  - project
---

## Overview

## Subtasks
- [ ] 

<%*
const H = globalThis.__sjNewProject;
let title = "";
let courseNumber = "";
let category = "";
let status = "ongoing";
let start = "";
let due = "";
let priority = "medium";
if (H) {
  title = String(H.title ?? "");
  courseNumber = String(H.course_number ?? "");
  category = String(H.category ?? "");
  status = String(H.status ?? "ongoing");
  start = String(H.start ?? "");
  due = String(H.due ?? "");
  priority = String(H.priority ?? "medium");
} else {
  title = await tp.system.prompt("Project title?");
  courseNumber = await tp.system.prompt("Course number (optional, e.g. CHEM 216)?", "") || "";
  category = await tp.system.prompt("Category or label (optional)?", courseNumber) || courseNumber;
  status = await tp.system.suggester(
    ["Ongoing", "Not Started", "On Hold", "Completed"],
    ["ongoing", "not-started", "on-hold", "completed"]
  ) || "ongoing";
  due = await tp.system.prompt("Target deadline YYYY-MM-DD (optional)?", "") || "";
  priority = await tp.system.suggester(
    ["High Priority", "Medium Priority", "Low Priority"],
    ["high", "medium", "low"]
  ) || "medium";
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTitle = String(title || "Untitled Project").replace(/[\\\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "project";
    fm.title = String(title || file.basename);
    if (courseNumber) fm.course_number = courseNumber;
    if (category) fm.category = category;
    fm.status = fm.status || status || "ongoing";
    if (!fm.start) fm.start = start || todayStr;
    if (due) fm.due = due;
    if (priority) fm.priority = priority;
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) {
      fm.tags = ["project"];
    }
  });
  if (!H && safeTitle) {
    await tp.file.move("04 - Projects/" + safeTitle);
  }
});
-%>
`;
fs.writeFileSync(path.join(outDir, 'Project Template.md'), projectTemplate);

console.log('Built Obsidian plugin bundle in public/obsidian-export/');
