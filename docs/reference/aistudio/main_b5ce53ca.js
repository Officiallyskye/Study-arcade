'use strict';
/*
 * Daily Note UI — v0.4.1 (startup safety; v0.4 mobile hardening: no more vault-wide scans on render, in-place popup updates,
 *                      photo downscaling, Reading-view guard, "Diagnose" command)
 *
 * The daily note holds no code. The plugin attaches its UI to the note (Reading view):
 *   · hero      -> banner above the note (properties + filename date)
 *   · tracker   -> under the "Tracker" heading
 *   · tasks     -> under "Tasks": tasks completed on that day
 *   · new notes -> under "New notes": notes created on that day
 *   · budget    -> under "Budget": wallet summary + add entry
 *   · receipts  -> the Spent / Received lists are drawn as receipt rows
 * A note counts as a daily note when its cssclasses include "daily".
 * Markup keeps the d-* class names (and Dataview's inline-field classes for receipts),
 * so .obsidian/snippets/daily-note.css is unchanged. Dataview is not needed.
 * Options, icons and heading names live in Scripts/DailyConfig.md.
 *
 * Sections: 1 Config · 2 Pure helpers · 3 Plugin · 4 Hero · 5 Tracker · 6 Tasks + New notes
 *           7 Budget · 8 Migration + restore · 9 Settings + log
 */
const obsidian = require('obsidian');
const {
  Plugin, PluginSettingTab, Setting, Notice, Modal, Component, MarkdownRenderChild, MarkdownRenderer,
  MarkdownView, TFile, setIcon, debounce, normalizePath, parseYaml, moment, Platform,
} = obsidian;

/* ───────────── 1. Config ───────────── */

const DEFAULT_CONFIG = {
  daily_folder: '02 - Personal/Daily',
  headings: { tracker: 'Tracker', gratitude: 'Gratitude', tasks: 'Tasks', new_notes: 'New notes', budget: 'Budget', received: 'Received', spent: 'Spent' },
  currency: '₱',
  locale: 'en-PH',
  new_notes_exclude: ['Templates', '02 - Personal/Daily', 'Scripts'],
  fields: [],   // custom check-in fields, see the config note
  day_type: { Class: 'LiSchool', Duty: 'LiStethoscope', Study: 'LiBookOpen', Rest: 'LiBed', Free: 'LiPartyPopper', Holiday: 'LiStar' },
  mood: { Great: 'LiLaugh', Good: 'LiSmile', Okay: 'LiMeh', Rough: 'LiFrown', Bad: 'LiAnnoyed' },
  energy: { High: 'LiBatteryFull', Medium: 'LiBatteryMedium', Low: 'LiBatteryLow' },
  weather: {
    Sunny: 'LiSun', Cloudy: 'LiCloudSun', Rainy: 'LiCloudRain', Stormy: 'LiCloudLightning',
    Cold: 'LiSnowflake', Typhoon: 'LiTornado', Blazing: 'LiThermometerSun', Windy: 'LiWind',
  },
  location: { Home: 'LiHouse', Apartment: 'LiBuilding', School: 'LiGraduationCap', Hospital: 'LiHospital', 'Café': 'LiCoffee', Out: 'LiFootprints' },
  cat: { food: 'LiUtensils', transport: 'LiBus', school: 'LiGraduationCap', load: 'LiSmartphone', wants: 'LiShoppingBag', bills: 'LiReceipt', other: 'LiSparkles' },
  ui: {
    sleep: 'LiMoon', pin: 'LiMapPin', minus: 'LiMinus', plus: 'LiPlus', event: 'LiCalendarHeart', image: 'LiImagePlus',
    spent: 'LiArrowUpRight', received: 'LiArrowDownLeft', check: 'LiCheck',
  },
};
const MERGE_SHALLOW = ['headings', 'ui']; // merged key by key; every other group is replaced whole when you set it

const DEFAULTS = {
  configPath: 'Scripts/DailyConfig.md',
  showHero: true, showTracker: false, showTasks: true, showNewNotes: true, showBudget: true, showReceipts: true,
  booting: false,        // internal: true while a start has not finished; if it is still true next start, come up paused
  paused: false,         // internal: safe mode (set by the crash-loop breaker or the Pause command)
  readingOnOpen: true,   // daily notes open in Reading view (the UI only draws there)
};

// the six wrapper blocks the old template used; gratitude is retired, so its wrapper is removed too
const ALL_MODES = ['hero', 'tracker', 'grat', 'tasks', 'notes', 'money'];

/* ───────────── 2. Pure helpers (unit-tested) ───────────── */

const normHead = (s) => String(s || '').replace(/:[A-Za-z0-9_-]+:/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mk = (parent, tag, cls, text) => parent.createEl(tag, { cls, text });
const LIST = /^\s*-(\s|$)/;

// true if the lines right after a heading still contain an old DailyUI dataviewjs wrapper
function legacyAfter(lines, from, max = 14) {
  for (let i = from; i < lines.length && i < from + max; i++) {
    if (/^#{1,6}\s/.test(lines[i])) return false;
    if (lines[i].includes('DailyUI.md')) return true;
  }
  return false;
}

// remove old wrapper blocks for the given modes; line endings are left as they were
function stripWrappers(text, modes) {
  const lines = text.split('\n');
  const out = [];
  let removed = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^```dataviewjs\s*$/.test(lines[i]) && i + 2 < lines.length && lines[i + 1].includes('DailyUI.md')) {
      const mm = lines[i + 1].match(/"(\w+)"\)\s*;?\s*$/);
      if (mm && modes.includes(mm[1]) && /^```\s*$/.test(lines[i + 2])) {
        removed++;
        i += 2;
        if (out.length && out[out.length - 1].trim() === '' && (lines[i + 1] ?? '').trim() === '') i++; // no double blank line
        continue;
      }
    }
    out.push(lines[i]);
  }
  return { text: out.join('\n'), removed };
}

// removes a heading with this name when nothing sits between it and the next heading (or the end)
function dropEmptyHeading(text, name) {
  const want = normHead(name);
  const lines = text.split('\n');
  const out = [];
  let removed = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].replace(/\r$/, '').match(/^#{1,6}\s+(.*)$/);
    if (m && normHead(m[1]) === want) {
      let j = i + 1;
      while (j < lines.length && /^\s*([-*+]\s*)?$/.test(lines[j].replace(/\r$/, ''))) j++;   // blank lines and empty "- " bullets count as nothing
      if (j >= lines.length || /^#{1,6}\s/.test(lines[j])) { removed++; i = j - 1; continue; }
    }
    out.push(lines[i]);
  }
  if (removed && text.endsWith('\n') && out[out.length - 1] !== '') out.push('');
  return { text: out.join('\n'), removed };
}

// nearest heading above a line, normalised ('' if none)
function headingAbove(lines, from) {
  for (let i = from - 1; i >= 0; i--) {
    const m = lines[i].match(/^#{1,6}\s+(.*)$/);
    if (m) return normHead(m[1]);
  }
  return '';
}

// list lines carrying [key:: value] fields -> objects (only those with a positive amount)
function parseEntries(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!/^\s*[-*+]\s/.test(line)) continue;
    const f = {};
    line.replace(/[\[(]([\w-]+)::\s*([^\])]*?)\s*[\])]/g, (_, k, v) => { f[k.toLowerCase()] = v; return ''; });
    if (f.amount !== undefined && Number(f.amount) > 0) out.push(f);
  }
  return out;
}

// adds a list line under the heading matching headRe (replaces an empty "- " placeholder)
function insertUnder(text, headRe, line, title, hashes = '######') {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const h = lines.findIndex((l) => headRe.test(l));
  if (h < 0) { lines.push('', `${hashes} ${title}`, line); return lines.join(eol); }
  let at = h;
  for (let i = h + 1; i < lines.length && !/^#{1,6}\s/.test(lines[i]); i++) if (LIST.test(lines[i])) at = i;
  if (at > h && /^\s*-\s*$/.test(lines[at])) lines[at] = line;
  else lines.splice(at + 1, 0, line);
  return lines.join(eol);
}

function tidyTask(raw) {
  const tags = (String(raw).match(/(?:^|\s)#[\w/-]+/g) || []).map((s) => s.trim());
  const text = String(raw).replace(/(?:^|\s)#[\w/-]+/g, ' ')
    .replace(/[✅📅🗓⏳🛫➕❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu, ' ')
    .replace(/🔁[^✅📅🗓⏳🛫➕]*/gu, ' ')
    .replace(/[🔺⏫🔼🔽⏬]\uFE0F?/gu, ' ')
    .replace(/\[[^\]]*::[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  return { text: text || String(raw).trim(), tags };
}

const fmtMoney = (n, cur, locale) => (n < 0 ? '-' : '') + cur + Math.abs(n).toLocaleString(locale, { minimumFractionDigits: 2 });

// Phone photos are 4-12 MB. The banner decodes the whole file, so shrink on attach (long edge 1600 px, JPEG).
async function shrinkImage(f, max = 1600, quality = 0.82) {
  const orig = async () => ({ buf: await f.arrayBuffer(), ext: (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg' });
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 400 * 1024 || typeof createImageBitmap === 'undefined') return orig();
  const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', quality));
  if (!blob || blob.size >= f.size) return orig();
  return { buf: await blob.arrayBuffer(), ext: 'jpg' };
}

function toYaml(o, indent = '') {
  let s = '';
  for (const [k, v] of Object.entries(o)) {
    if (Array.isArray(v)) s += `${indent}${k}:\n` + v.map((x) => `${indent}  - ${x}\n`).join('');
    else if (v && typeof v === 'object') s += `${indent}${k}:\n${toYaml(v, indent + '  ')}`;
    else s += `${indent}${k}: ${v}\n`;
  }
  return s;
}

/* ───────────── 3. Plugin ───────────── */

class DailyUI extends Plugin {
  async onload() {
    await this.loadSettings();
    this.errors = [];
    this.bus = new EventTarget();
    this.observers = new Map();     // sizer element -> MutationObserver
    this.legacyHero = new Map();    // path -> { mtime, v }
    this.imageSynced = new Set();
    this.closedSections = new Set();   // sections you folded by tapping their heading
    this.memo = {};
    this.iconCache = new Map();     // icon name -> svg markup, so a redraw never re-resolves icons
    this.perf = [];                 // slow operations, shown by "Diagnose"
    this.leafSeen = new WeakMap();  // leaf -> path already switched to Reading view
    this.dayList = null;            // cached sorted list of dated daily notes
    this.ready = false;             // false during the startup grace period: no heavy work yet
    this.readyQueue = [];
    // crash-loop breaker: if the last start never finished, come up paused so the app can open
    if (this.settings.booting && !this.settings.paused) {
      this.settings.paused = true;
      window.setTimeout(() => new Notice('Daily UI came up paused because the last start did not finish. Run "Daily UI: Resume" to turn it back on, or "Diagnose".', 10000), 3000);
    }
    this.settings.booting = true;
    await this.saveData(this.settings);
    await this.loadConfig();

    this.addSettingTab(new DailySettings(this.app, this));

    this.registerMarkdownPostProcessor((el, ctx) => {
      if (this.settings.paused || this.runaway('section', 300, 2000)) return;
      try { this.timed('section', () => this.decorateSection(el, ctx)); } catch (e) { this.log('post-processor', e); }
    });

    const ensure = debounce(() => this.timed('ensureAll', () => this.ensureAll()), 120, true);
    this.ensureSoon = ensure;
    this.registerEvent(this.app.workspace.on('layout-change', ensure));
    this.registerEvent(this.app.workspace.on('active-leaf-change', ensure));
    this.registerEvent(this.app.workspace.on('file-open', ensure));
    // only the note on screen needs its banner refreshed; a sync pulling in hundreds of other files must not wake us up
    this.registerEvent(this.app.metadataCache.on('changed', (f) => {
      if (f.path === normalizePath(this.settings.configPath)) return;
      if (f.path === this.app.workspace.getActiveFile()?.path) ensure();
    }));
    const reflow = debounce(() => { this.dayList = null; ensure(); }, 400, true);
    for (const ev of ['create', 'delete', 'rename']) {
      this.registerEvent(this.app.vault.on(ev, (f) => { if (f instanceof TFile) reflow(); }));
    }
    this.registerEvent(this.app.workspace.on('file-open', (f) => this.openInReading(f)));
    this.registerEvent(this.app.vault.on('modify', (f) => {
      if (f instanceof TFile && f.path === normalizePath(this.settings.configPath)) this.reloadConfig(true);
    }));

    this.addCommand({ id: 'create-config', name: 'Create config note', callback: () => this.createConfigNote() });
    this.addCommand({ id: 'reload-config', name: 'Reload config', callback: () => this.reloadConfig(true) });
    this.addCommand({ id: 'cleanup-note', name: 'Clean up this note (remove old DailyUI blocks)', callback: () => this.cleanupActive() });
    this.addCommand({ id: 'migrate-notes', name: 'Migrate daily notes (preview first)', callback: () => this.openMigration() });
    this.addCommand({ id: 'restore-migration', name: 'Restore the last migration', callback: () => this.openRestore() });
    this.addCommand({ id: 'show-log', name: 'Show log', callback: () => new LogModal(this.app, this).open() });
    this.addCommand({ id: 'diagnose', name: 'Diagnose this note (why is nothing showing?)', callback: () => new DiagModal(this.app, this).open() });

    this.addCommand({ id: 'resume', name: 'Resume Daily UI (leave safe mode)', callback: async () => { this.settings.paused = false; await this.saveData(this.settings); new Notice('Daily UI resumed'); this.rerenderPreviews(); } });
    this.addCommand({ id: 'pause', name: 'Pause Daily UI (safe mode)', callback: async () => { this.settings.paused = true; await this.saveData(this.settings); new Notice('Daily UI paused'); this.removeAllHeroes(); } });

    // startup grace period: nothing heavy runs until the app has had time to finish indexing and drawing
    this.app.workspace.onLayoutReady(() => window.setTimeout(() => this.markReady(), 2500));
  }

  // loop guard: if something fires far more often than any normal page would, switch the plugin off instead of freezing the app
  runaway(label, limit, ms, soft) {
    const now = Date.now();
    const g = (this.guards = this.guards || {});
    const a = (g[label] = (g[label] || []).filter((t) => now - t < ms));
    a.push(now);
    if (a.length <= limit) return false;
    if (soft) {
      if (!this.softLogged) { this.softLogged = true; this.log('runaway', new Error(`${label} fired ${a.length} times in ${ms} ms; that watcher was stopped`)); }
      return true;
    }
    if (!this.settings.paused) {
      this.settings.paused = true;
      this.saveData(this.settings);
      this.log('runaway', new Error(`${label} fired ${a.length} times in ${ms} ms; Daily UI paused itself`));
      new Notice(`Daily UI paused itself: "${label}" was looping. Open "Diagnose" and copy the report.`, 10000);
      this.removeAllHeroes();
    }
    return true;
  }

  markReady() {
    if (this.ready) return;
    this.ready = true;
    this.settings.booting = false;
    this.saveData(this.settings).catch((e) => this.log('boot flag', e));
    const q = this.readyQueue; this.readyQueue = [];
    for (const fn of q) { try { fn(); } catch (e) { this.log('startup task', e); } }
    this.healDailyOnce();
    this.ensureSoon && this.ensureSoon();
  }
  // run fn now if startup is over, else when it is
  whenReady(fn) { if (this.ready) fn(); else this.readyQueue.push(fn); }

  // on a cold start the first note can render before the index knows it is a daily note: draw it once more, but only if it has no UI yet
  healDailyOnce() {
    if (this.settings.paused) return;
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const v = leaf.view;
      if (!(v instanceof MarkdownView) || !v.file || v.getMode() !== 'preview' || !this.isDaily(v.file)) continue;
      const root = v.previewMode && v.previewMode.containerEl;
      if (root && !root.querySelector('.d-wh, .d-rcpt')) v.previewMode.rerender(true);
    }
  }

  removeAllHeroes() {
    for (const [sizer, mo] of this.observers) {
      mo.disconnect();
      const s = sizer.querySelector(':scope > .d-hero-section');
      if (s) { if (s.__comp) s.__comp.unload(); s.remove(); }
    }
    this.observers.clear();
  }

  onunload() {
    for (const [sizer, mo] of this.observers) {
      mo.disconnect();
      const s = sizer.querySelector(':scope > .d-hero-section');
      if (s) { if (s.__comp) s.__comp.unload(); s.remove(); }
    }
    this.observers.clear();
  }

  async loadSettings() { this.settings = Object.assign({}, DEFAULTS, await this.loadData()); }
  async saveSettings() { await this.saveData(this.settings); this.ensureSoon && this.ensureSoon(); }

  log(where, e) {
    const msg = (e && (e.stack || e.message)) || String(e);
    this.errors.unshift({ time: new Date().toLocaleTimeString(), where, msg });
    this.errors.length = Math.min(this.errors.length, 40);
    console.error(`[Daily UI] ${where}`, e);
  }

  // tiny cache so repeated widgets don't rescan the vault; callers that arrive while a scan is running share it
  memoize(key, ms, fn) {
    const hit = this.memo[key];
    if (hit && Date.now() - hit.t < ms) return hit.p;
    const p = Promise.resolve().then(fn);
    this.memo[key] = { t: Date.now(), p };
    p.catch(() => { if (this.memo[key] && this.memo[key].p === p) delete this.memo[key]; });
    return p;
  }

  timed(label, fn) {
    const t = performance.now();
    try { return fn(); } finally { this.notePerf(label, performance.now() - t); }
  }
  notePerf(label, ms) {
    if (ms < 40) return;
    this.perf.unshift({ label, ms: Math.round(ms), at: new Date().toLocaleTimeString() });
    this.perf.length = Math.min(this.perf.length, 20);
  }

  /* ── config note ── */

  async loadConfig() {
    let user = {};
    const f = this.app.vault.getAbstractFileByPath(normalizePath(this.settings.configPath));
    if (f instanceof TFile) {
      const raw = (await this.app.vault.cachedRead(f)).replace(/\r\n/g, '\n');
      const m = raw.match(/```ya?ml\n([\s\S]*?)\n```/);
      if (m) {
        try { user = parseYaml(m[1]) || {}; } catch (e) {
          this.log('config yaml', e);
          new Notice('DailyConfig has a YAML error, so defaults are in use. See "Daily UI: Show log".');
        }
      }
    }
    const cfg = {};
    for (const k of Object.keys(DEFAULT_CONFIG)) {
      const d = DEFAULT_CONFIG[k];
      const u = user[k];
      if (u == null) cfg[k] = d;
      else if (MERGE_SHALLOW.includes(k)) cfg[k] = Object.assign({}, d, u);
      else cfg[k] = u;
    }
    if (!Array.isArray(cfg.fields)) cfg.fields = [];
    cfg.fields = cfg.fields.filter((f) => f && typeof f === 'object' && f.key);
    this.cfg = cfg;
    this.memo = {};
    this.dayList = null;
    if (this.iconCache) this.iconCache.clear();
  }

  async reloadConfig(notify) {
    await this.loadConfig();
    this.rerenderPreviews();
    if (notify) new Notice('Daily UI config reloaded');
  }

  async createConfigNote() {
    const path = normalizePath(this.settings.configPath);
    if (this.app.vault.getAbstractFileByPath(path)) { new Notice(`${path} already exists`); return; }
    const folder = path.substring(0, path.lastIndexOf('/'));
    if (folder && !this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
    const body = '# Daily config\n\n'
      + 'Options, icons and heading names for the daily note UI. Edit the block below, then run "Daily UI: Reload config" '
      + '(it also reloads when you save this note).\n\n'
      + '- A group such as `mood` is replaced whole when you set it, so list every option you want.\n'
      + '- Icon values are Iconize / Lucide names such as `LiSmile`.\n'
      + '- `headings` is the heading text each widget attaches to; icon shortcodes in the heading are ignored.\n'
      + '- `new_notes_exclude` lists folders that never appear under "New notes".\n\n'
      + '```yaml\n' + toYaml(DEFAULT_CONFIG) + '```\n';
    await this.app.vault.create(path, body);
    new Notice(`Created ${path}`);
  }

  rerenderPreviews() {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const v = leaf.view;
      if (v instanceof MarkdownView && v.getMode() === 'preview') v.previewMode.rerender(true);
    }
    this.ensureSoon && this.ensureSoon();
  }

  /* ── which notes ── */

  isDaily(file) {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (!fm) return false;
    const c = fm.cssclasses ?? fm.cssclass;
    const arr = Array.isArray(c) ? c : String(c || '').split(/[\s,]+/);
    return arr.map(String).includes('daily');
  }

  sectionKey(headingEl) {
    const text = normHead(headingEl.getAttribute('data-heading') ?? headingEl.textContent);
    for (const [key, name] of Object.entries(this.cfg.headings)) if (normHead(name) === text) return key;
    return null;
  }

  /* ── widgets attached to headings + receipt rows (Reading view) ── */

  decorateSection(el, ctx) {
    const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
    if (!(file instanceof TFile) || !this.isDaily(file)) return;
    const s = this.settings;

    const heads = el.querySelectorAll('h1,h2,h3,h4,h5,h6');
    if (heads.length) {
      const info = ctx.getSectionInfo(el);
      for (const h of Array.from(heads)) {
        const key = this.sectionKey(h);
        if (!key) continue;
        if (info && legacyAfter(info.text.split('\n'), info.lineEnd + 1)) continue; // old block still there: leave it be
        const make = {
          tracker: [s.showTracker, TrackerWidget], tasks: [s.showTasks, TasksWidget],
          new_notes: [s.showNewNotes, NewNotesWidget], budget: [s.showBudget, BudgetWidget],
        }[key];
        if (!make || !make[0]) continue;
        const host = el.createDiv({ cls: 'd-wh' });
        const w = new make[1](this, host, file);
        this.wireFold(h, host, w, key, file);
        ctx.addChild(w);
      }
      return;
    }
    if (s.showReceipts) this.decorateReceipts(el, ctx);
  }

  // Tapping a heading folds or unfolds its widget (with a short slide). If Obsidian's own heading fold is
  // available the tap is passed to it, so the lists under the heading fold too; either way the widget follows.
  // The heading also shows a one-line summary, so a folded section still tells you how the day went.
  wireFold(h, host, comp, key, file) {
    const id = `${file.path}#${key}`;
    h.classList.add('d-fold');
    host._closed = this.closedSections.has(id);
    const nativeOn = () => h.classList.contains('is-collapsed') || !!h.querySelector('.is-collapsed');
    const sync = (animate) => this.setOpen(host, h, !(host._closed || nativeOn()), animate);
    sync(false);
    h.addEventListener('click', (e) => {
      if (e.target.closest('a, input, button, .heading-collapse-indicator')) return;
      const ind = h.querySelector('.heading-collapse-indicator');
      if (ind) { ind.click(); return; }
      host._closed = !host._closed;
      if (host._closed) this.closedSections.add(id); else this.closedSections.delete(id);
      sync(true);
    });
    // react only when the heading's own fold state really changed; our own class edits on the heading must not wake us again
    let lastNative = nativeOn();
    const mo = new MutationObserver(() => {
      const now = nativeOn();
      if (now === lastNative) return;
      lastNative = now;
      if (this.runaway('fold', 80, 2000, true)) { mo.disconnect(); return; }
      sync(true);
    });
    mo.observe(h, { attributes: true, attributeFilter: ['class'], subtree: true });
    comp.register(() => mo.disconnect());

    const badge = () => this.summaryFor(key, file).then(([text, tone]) => {
      let b = h.querySelector(':scope > .d-badge');
      if (!text) { if (b) b.remove(); return; }
      if (!b) b = mk(h, 'span', 'd-badge');
      if (b.textContent !== text) b.setText(text);
      const cls = 'd-badge ' + tone;
      if (b.className !== cls) b.className = cls;
    }).catch((e) => this.log('summary', e));
    // the task / new-note summaries scan the vault, so they wait until the page has settled
    const wait = key === 'budget' ? 0 : 600;
    const bt = window.setTimeout(() => this.whenReady(() => { if (h.isConnected) badge(); }), wait);
    comp.register(() => window.clearTimeout(bt));
    if (key === 'budget') comp.registerEvent(this.app.metadataCache.on('changed', (f) => { if (f.path === file.path) badge(); }));
  }

  // opens or closes a widget, sliding when asked to (and when motion is allowed)
  setOpen(host, h, open, animate) {
    if (h.classList.contains('d-closed') === open) h.classList.toggle('d-closed', !open);
    const was = host._open === undefined ? true : host._open;
    host._open = open;
    clearTimeout(host._anim);
    const clear = () => { host.style.height = ''; host.style.opacity = ''; host.style.overflow = ''; host.style.transition = ''; };
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || calm || was === open) { clear(); host.toggleClass('d-hidden', !open); return; }
    host.style.overflow = 'hidden';
    if (open) {
      host.removeClass('d-hidden');
      const to = host.scrollHeight;
      host.style.height = '0px';
      host.style.opacity = '0';
      requestAnimationFrame(() => {
        host.style.transition = 'height .25s ease, opacity .2s ease';
        host.style.height = to + 'px';
        host.style.opacity = '1';
      });
      host._anim = setTimeout(clear, 300);
    } else {
      host.style.height = host.offsetHeight + 'px';
      requestAnimationFrame(() => {
        host.style.transition = 'height .25s ease, opacity .2s ease';
        host.style.height = '0px';
        host.style.opacity = '0';
      });
      host._anim = setTimeout(() => { clear(); host.addClass('d-hidden'); }, 300);
    }
  }

  // the one-line summary shown on a section heading: [text, tone]
  async summaryFor(key, file) {
    const day = moment(file.basename, 'YYYY-MM-DD', true);
    if (key === 'tasks') {
      if (!day.isValid()) return ['', ''];
      const n = (await this.completedOn(day)).length;
      return [n ? `${n} done` : 'none yet', 't'];
    }
    if (key === 'new_notes') {
      if (!day.isValid()) return ['', ''];
      const n = this.newNotesOn(day).length;
      return [n ? `${n} new` : 'none', 't'];
    }
    if (key === 'budget') {
      const spent = parseEntries(await this.app.vault.cachedRead(file)).filter((l) => l.category).reduce((t, l) => t + Number(l.amount), 0);
      return [spent ? `${fmtMoney(spent, this.cfg.currency, this.cfg.locale)} spent` : 'no entries', 'o'];
    }
    return ['', ''];
  }

  // when a note was made: a `created` property if it has one, else the file date.
  // (On phones, sync tools often stamp every file with the sync time, so the file date alone can be wrong.)
  bornAt(f) {
    const c = this.app.metadataCache.getFileCache(f)?.frontmatter?.created;
    if (c) { const m = moment(String(c), moment.ISO_8601, true); if (m.isValid()) return m.valueOf(); }
    return f.stat.ctime;
  }
  newNotesOn(day) {
    const key = day.format('YYYY-MM-DD');
    const hit = this.nn;
    if (hit && hit.key === key && Date.now() - hit.t < 20000) return hit.v;
    const lo = day.clone().startOf('day').valueOf(), hi = day.clone().endOf('day').valueOf();
    const excl = (this.cfg.new_notes_exclude || []).map((d) => String(d).replace(/\/+$/, ''));
    const v = this.app.vault.getMarkdownFiles()
      .filter((f) => f.stat.ctime >= lo - 864e5 && !excl.some((d) => f.path === d + '.md' || f.path.startsWith(d + '/')))
      .map((f) => [f, this.bornAt(f)])
      .filter(([, t]) => t >= lo && t <= hi)
      .sort((a, b) => a[1] - b[1])
      .map(([f]) => f);
    this.nn = { key, t: Date.now(), v };
    return v;
  }

  // Spent / Received lists -> receipt rows, using the same inline-field classes the CSS already targets
  decorateReceipts(el, ctx) {
    const ul = el.matches('ul') ? el : el.querySelector('ul');
    if (!ul) return;
    const info = ctx.getSectionInfo(el);
    if (!info) return;
    const all = info.text.split('\n');
    const head = headingAbove(all, info.lineStart);
    const names = [this.cfg.headings.spent, this.cfg.headings.received].map(normHead);
    if (!head || !names.includes(head)) return;

    const rowNos = [];
    for (let n = info.lineStart; n <= info.lineEnd; n++) if (/^[-*+]\s/.test(all[n])) rowNos.push(n);
    const rows = rowNos.map((n) => all[n]);
    const lis = Array.from(ul.children).filter((c) => c.tagName === 'LI');
    if (!rows.length || rows.length !== lis.length) return;
    rows.forEach((line, i) => {
      const f = {};
      line.replace(/[\[(]([\w-]+)::\s*([^\])]*?)\s*[\])]/g, (_, k, v) => { f[k.toLowerCase()] = v; return ''; });
      if (f.amount === undefined) return;
      const li = lis[i];
      li.empty();
      const field = (key, value) => {
        const s = li.createSpan({ cls: 'dataview inline-field' });
        s.createSpan({ cls: 'dataview inline-field-key', text: key });
        s.createSpan({ cls: 'dataview inline-field-value', text: value });
      };
      field('item', f.item || f.category || f.source || '—');
      field('amount', f.amount);
      field(f.category !== undefined ? 'category' : 'source', f.category ?? f.source ?? '');
      setIcon(li.createSpan({ cls: 'd-edit' }), 'pencil');
      li.classList.add('d-rcpt');
      const kind = head === normHead(this.cfg.headings.received) ? 'Received' : 'Spent';
      li.onclick = () => new EntryModal(this.app, this, ctx.sourcePath, rowNos[i], line, kind).open();   // tap a row to edit or delete it
    });
  }

  /* ── hero banner (Reading view) ── */

  ensureAll() {
    if (this.settings.paused || !this.ready || this.runaway('ensureAll', 40, 3000)) return;
    try {
      for (const [sizer, mo] of this.observers) if (!sizer.isConnected) { mo.disconnect(); this.observers.delete(sizer); }
      for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
        const v = leaf.view;
        if (!(v instanceof MarkdownView) || v.getMode() !== 'preview' || !v.file) continue;
        const sizer = v.previewMode?.containerEl?.querySelector('.markdown-preview-sizer');
        if (!sizer) continue;
        if (!this.observers.has(sizer)) {
          const mo = new MutationObserver(() => this.ensureSoon());
          mo.observe(sizer, { childList: true });
          this.observers.set(sizer, mo);
        }
        this.syncHero(sizer, v.file);
      }
    } catch (e) { this.log('ensureAll', e); }
  }

  hasLegacyHero(file) {
    const c = this.legacyHero.get(file.path);
    if (c && c.mtime === file.stat.mtime) return c.v;
    this.legacyBusy = this.legacyBusy || new Set();
    if (!this.legacyBusy.has(file.path)) {
      this.legacyBusy.add(file.path);
      const mtime = file.stat.mtime;
      this.app.vault.cachedRead(file)
        .then((t) => { this.legacyHero.set(file.path, { mtime, v: /DailyUI\.md[\s\S]{0,400}?"hero"/.test(t) }); })
        .catch((e) => this.log('legacy check', e))
        .finally(() => { this.legacyBusy.delete(file.path); this.ensureSoon(); });
    }
    return c ? c.v : true;   // keep the last answer while re-checking, so the banner never vanishes and returns; first time: assume the old block
  }

  syncHero(sizer, file) {
    const existing = sizer.querySelector(':scope > .d-hero-section');
    const want = this.settings.showHero && this.isDaily(file) && !this.hasLegacyHero(file);
    if (!want) {
      if (existing) { if (existing.__comp) existing.__comp.unload(); existing.remove(); }
      return;
    }
    let sec = existing;
    if (sec && sec.dataset.path !== file.path) { if (sec.__comp) sec.__comp.unload(); sec.remove(); sec = null; }
    if (!sec) {
      const hero = new HeroSection(this, file);
      hero.load();
      sec = hero.el;
      sec.__comp = hero;
    }
    const first = Array.from(sizer.children).find((c) => c !== sec
      && !c.classList.contains('markdown-preview-pusher') && !c.classList.contains('mod-header') && !c.classList.contains('mod-ui'));
    if (sec.parentElement !== sizer || sec.nextElementSibling !== (first || null)) sizer.insertBefore(sec, first || null);
  }

  /* ── shared bits ── */

  firstEmbed(file) {
    for (const e of this.app.metadataCache.getFileCache(file)?.embeds ?? []) {
      const f = this.app.metadataCache.getFirstLinkpathDest(e.link.split('#')[0], file.path);
      if (f && /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(f.path)) return f;
    }
    return null;
  }
  imgOf(file, st) {
    if (st.image) {
      const f = this.app.metadataCache.getFirstLinkpathDest(String(st.image).replace(/^\[\[|\]\]$/g, '').split('|')[0], file.path);
      if (f && /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(f.path)) return f;
    }
    return this.firstEmbed(file);
  }

  // draws an Iconize icon; falls back to Lucide for Li* names, then to the :shortcode: renderer. Resolved icons are cached.
  ic(parent, name, component, sourcePath) {
    const w = mk(parent, 'span', 'd-ico');
    if (!name) return w;
    const hit = this.iconCache.get(name);
    if (hit) { w.innerHTML = hit; return w; }
    try {
      const svg = this.app.plugins?.plugins?.['obsidian-icon-folder']?.api?.getIconByName?.(name)?.svgElement;
      if (typeof svg === 'string' && svg.includes('<svg')) { this.iconCache.set(name, svg); w.innerHTML = svg; return w; }
    } catch (e) { /* fall through */ }
    if (/^Li[A-Z]/.test(name)) {
      setIcon(w, name.slice(2).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase());
      if (w.firstChild) { this.iconCache.set(name, w.innerHTML); return w; }
    }
    const s = w.createSpan();
    MarkdownRenderer.render(this.app, `:${name}:`, s, sourcePath || '', component).catch(() => {});
    setTimeout(() => { if (/^\s*:\w+:\s*$/.test(s.textContent)) s.remove(); }, 2500);
    return w;
  }

  dailyFiles() {
    const base = this.cfg.daily_folder.replace(/\/+$/, '') + '/';
    return this.app.vault.getMarkdownFiles().filter((f) => f.path.startsWith(base));
  }

  pastEvents() {
    const fq = {};
    for (const f of this.dailyFiles()) {
      const e = this.app.metadataCache.getFileCache(f)?.frontmatter?.event;
      if (e) fq[String(e)] = (fq[String(e)] || 0) + 1;
    }
    return Object.keys(fq).sort((a, b) => fq[b] - fq[a]).slice(0, 5);
  }

  // most used "source" values from the last 90 days of daily notes
  pastSources() {
    return this.memoize('sources', 600000, async () => {
      const cutoff = moment().subtract(90, 'days').format('YYYY-MM-DD');
      const fq = {};
      for (const f of this.dailyFiles()) {
        if (f.basename < cutoff) continue;
        for (const e of parseEntries(await this.app.vault.cachedRead(f))) if (e.source) fq[e.source] = (fq[e.source] || 0) + 1;
      }
      return Object.keys(fq).sort((a, b) => fq[b] - fq[a]).slice(0, 5);
    });
  }

  // tasks ticked on a given day (✅ date), from files touched on/after that day.
  // Runs in small slices so a phone never freezes, and past days are remembered for 10 minutes.
  completedOn(day) {
    const key = day.format('YYYY-MM-DD');
    const ttl = key === moment().format('YYYY-MM-DD') ? 30000 : 600000;
    return this.memoize('done-' + key, ttl, async () => {
      const started = performance.now();
      const t0 = day.clone().startOf('day').valueOf();
      const out = [];
      let slice = performance.now();
      for (const f of this.app.vault.getMarkdownFiles()) {
        if (f.stat.mtime < t0) continue;
        const items = (this.app.metadataCache.getFileCache(f)?.listItems || []).filter((li) => li.task === 'x' || li.task === 'X');
        if (!items.length) continue;
        const lines = (await this.app.vault.cachedRead(f)).split('\n');
        for (const li of items) {
          const m = (lines[li.position.start.line] || '').replace(/\r$/, '').match(/\[[xX]\]\s?(.*)$/);
          if (!m) continue;
          const cm = m[1].match(/✅\uFE0F?\s*(\d{4}-\d{2}-\d{2})/u) || m[1].match(/[\[(]completion::\s*(\d{4}-\d{2}-\d{2})/i);
          if (cm && cm[1] === key) out.push({ text: m[1], path: f.path });
        }
        if (performance.now() - slice > 12) { await new Promise((r) => setTimeout(r, 0)); slice = performance.now(); }   // never hold the UI thread for more than ~12 ms
      }
      this.notePerf('tasks scan ' + key, performance.now() - started);
      return out;
    });
  }

  /* ── check-in popup, custom fields, day navigation ── */

  openTracker(file) { new TrackerModal(this.app, this, file).open(); }

  // custom fields as [icon, text] pairs; onlyChips limits it to fields with `chip: true`
  customItems(st, onlyChips) {
    const out = [];
    for (const f of this.cfg.fields) {
      if (onlyChips && !f.chip) continue;
      const v = st[f.key];
      if (v === undefined || v === null || v === '' || v === false) continue;
      if (f.type === 'choice') out.push([(f.options || {})[v] || f.icon, String(v)]);
      else if (f.type === 'number') out.push([f.icon, `${v}${f.unit ? ' ' + f.unit : ''}`]);
      else if (f.type === 'toggle') out.push([f.icon, f.label || f.key]);
      else out.push([f.icon, String(v)]);
    }
    return out;
  }

  // everything filled in on a day, for the summary on the page
  checkinItems(st) {
    const c = this.cfg;
    const out = [];
    if (st.day_type) out.push([c.day_type[st.day_type], st.day_type]);
    if (st.event) out.push([c.ui.event, st.event]);
    for (const k of ['mood', 'energy', 'weather']) if (st[k]) out.push([c[k][st[k]], st[k]]);
    if (st.sleep_hours !== undefined && st.sleep_hours !== null && st.sleep_hours !== '') out.push([c.ui.sleep, `${st.sleep_hours} h`]);
    if (st.location) out.push([c.location[st.location] || c.ui.pin, st.location]);
    return out.concat(this.customItems(st, false));
  }

  dailyList() {
    if (!this.dayList) this.dayList = this.dailyFiles().filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.basename)).sort((a, b) => (a.basename < b.basename ? -1 : 1));
    return this.dayList;
  }
  // the previous / next daily note that exists (skips days you didn't write)
  neighbor(file, dir) {
    const list = this.dailyList();
    return (dir < 0 ? list.filter((f) => f.basename < file.basename).pop() : list.find((f) => f.basename > file.basename)) || null;
  }
  openDay(f) { if (f) return this.app.workspace.getLeaf(false).openFile(f, { state: { mode: 'preview' } }); }
  async goToday() {
    const path = normalizePath(`${this.cfg.daily_folder}/${moment().format('YYYY-MM-DD')}.md`);
    let f = this.app.vault.getAbstractFileByPath(path);
    if (!(f instanceof TFile)) {
      if (!this.app.commands.executeCommandById('daily-notes')) { new Notice('Turn on the core Daily notes plugin to create today\'s note'); return; }
      for (let i = 0; i < 10 && !(f instanceof TFile); i++) {
        await new Promise((r) => setTimeout(r, 300));
        f = this.app.vault.getAbstractFileByPath(path);
      }
    }
    if (f instanceof TFile) await this.openDay(f);
  }

  /* ── mobile helpers ── */

  // the UI only draws in Reading view: open daily notes there (once per note per tab, so switching to Edit sticks)
  openInReading(file) {
    if (!this.ready) { this.whenReady(() => this.openInReading(file)); return; }
    try {
      if (this.settings.paused || !this.settings.readingOnOpen || !(file instanceof TFile) || !this.isDaily(file)) return;
      const leaf = this.app.workspace.getMostRecentLeaf ? this.app.workspace.getMostRecentLeaf() : this.app.workspace.activeLeaf;
      const v = leaf && leaf.view;
      if (!(v instanceof MarkdownView) || !v.file || v.file.path !== file.path) return;
      if (this.leafSeen.get(leaf) === file.path) return;
      this.leafSeen.set(leaf, file.path);
      if (v.getMode() !== 'preview') v.setState({ ...v.getState(), mode: 'preview' }, { history: false }).catch((e) => this.log('open in reading', e));
    } catch (e) { this.log('open in reading', e); }
  }

  // draw daily notes that are on screen again (used once after startup, when the index was not ready yet)
  rerenderDailyPreviews() {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const v = leaf.view;
      if (v instanceof MarkdownView && v.file && v.getMode() === 'preview' && this.isDaily(v.file)) v.previewMode.rerender(true);
    }
    this.ensureSoon && this.ensureSoon();
  }

  // a checklist of everything that has to be true for the UI to show; phones have no developer console
  diagnose() {
    const rows = [];
    const add = (label, ok, detail) => rows.push({ label, ok, detail: String(detail ?? '') });
    const m = this.manifest;
    add('Features on', null, ['showHero','showTracker','showTasks','showNewNotes','showBudget','showReceipts'].map((k) => `${k}: ${this.settings[k]}`).join(' · '));
    add('Safe mode', !this.settings.paused, this.settings.paused ? 'PAUSED. Run "Daily UI: Resume".' : 'Off');
    add('Startup finished', this.ready, this.ready ? 'Yes' : 'Still in the 2.5 s grace period');
    add('Plugin', true, `v${m.version} · ${Platform.isMobile ? 'mobile' : 'desktop'}${Platform.isAndroidApp ? ' (Android)' : Platform.isIosApp ? ' (iOS)' : ''} · Obsidian API ${obsidian.apiVersion}`);
    const file = this.app.workspace.getActiveFile();
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!file) add('Open note', null, 'No note is open. Open a daily note, then run this again.');
    else {
      const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
      const daily = this.isDaily(file);
      add('Counts as a daily note', daily, daily ? file.path : `cssclasses must include "daily" (found: ${JSON.stringify(fm ? (fm.cssclasses ?? fm.cssclass ?? null) : 'no properties read yet')}). On a cold start the index may not be ready: wait a moment and re-render.`);
      const mode = view && view.getMode();
      add('Reading view', mode === 'preview', mode === 'preview' ? 'Yes' : `Mode is "${mode}". The banner, widgets and receipts only draw in Reading view. Add  obsidianUIMode: preview  to the note's properties.`);
      const root = view && view.previewMode && view.previewMode.containerEl;
      add('Banner on the page', !!(root && root.querySelector('.d-hero-section')), root && root.querySelector('.d-hero-section') ? 'Drawn' : 'Not on the page. Check "Header banner" in the plugin settings, and the old-block check below.');
      add('Widgets / receipt rows on screen', null, `${root ? root.querySelectorAll('.d-wh').length : 0} section widgets, ${root ? root.querySelectorAll('.d-rcpt').length : 0} receipt rows (long notes draw lazily: scroll down and re-check)`);
      const leg = this.legacyHero.get(file.path);
      add('Old DailyUI block in this note', leg ? leg.v === false : null, leg ? (leg.v ? 'Found. The plugin steps aside while it exists. Run "Clean up this note".' : 'None') : 'Not checked yet');
    }
    const probe = document.body.createDiv({ cls: 'daily' });
    const orange = getComputedStyle(probe).getPropertyValue('--d-orange').trim();
    probe.remove();
    add('Snippet colours reach popups (--d-orange)', !!orange, orange ? orange : 'Not found. daily-note.css is not enabled on this device, or it defines --d-orange somewhere other than the .daily class. Popups sit outside the note, so they need it on .daily itself.');
    add('Iconize', !!this.app.plugins?.plugins?.['obsidian-icon-folder'], this.app.plugins?.plugins?.['obsidian-icon-folder'] ? 'Loaded' : 'Not loaded: Lucide icons still work, other packs fall back to text.');
    add('Config note', !!this.app.vault.getAbstractFileByPath(normalizePath(this.settings.configPath)), this.settings.configPath);
    add('Vault size', null, `${this.app.vault.getMarkdownFiles().length} notes · ${this.dailyList().length} dated daily notes`);
    add('Slow work (over 40 ms)', this.perf.length === 0 ? true : null, this.perf.length ? this.perf.slice(0, 6).map((p) => `${p.ms} ms  ${p.label}  (${p.at})`).join('\n') : 'None this session');
    add('Errors this session', this.errors.length === 0 ? true : false, this.errors.length ? `${this.errors.length}. Newest: ${this.errors[0].where}: ${String(this.errors[0].msg).split('\n')[0]}` : 'None');
    return rows;
  }

  /* ── cleanup (single note) ── */

  async backupDir(sub) {
    const a = this.app.vault.adapter;
    let dir = `${this.manifest.dir}/backup`;
    if (!(await a.exists(dir))) await a.mkdir(dir);
    if (sub) { dir += `/${sub}`; if (!(await a.exists(dir))) await a.mkdir(dir); }
    return dir;
  }

  async cleanupActive() {
    const file = this.app.workspace.getActiveFile();
    if (!file) { new Notice('Open a daily note first'); return; }
    const original = await this.app.vault.read(file);
    const r = this.migrateText(original);
    const text = r.text;
    if (!r.removed && !r.heads) { new Notice('Nothing to clean up in this note'); return; }
    try {
      const dir = await this.backupDir();
      await this.app.vault.adapter.write(`${dir}/${file.basename}-${moment().format('YYYYMMDD-HHmmss')}.md`, original);
    } catch (e) {
      this.log('backup', e);
      new Notice('Could not write a backup, so nothing was changed. See log.');
      return;
    }
    await this.app.vault.modify(file, text);
    new Notice('Cleaned up this note. A backup is in the plugin\'s backup folder.');
    this.rerenderPreviews();
  }

  /* ── migration of all daily notes ── */

  // old blocks out, plus the Tracker and Gratitude headings when nothing is written under them
  migrateText(text) {
    const a = stripWrappers(text, ALL_MODES);
    const b = dropEmptyHeading(a.text, this.cfg.headings.tracker);
    const c = dropEmptyHeading(b.text, this.cfg.headings.gratitude);
    return { text: c.text, removed: a.removed, heads: b.removed + c.removed };
  }

  async openMigration() {
    const found = [];
    let blocks = 0;
    let heads = 0;
    for (const f of this.dailyFiles()) {
      if (!this.isDaily(f)) continue;
      const r = this.migrateText(await this.app.vault.read(f));
      if (r.removed || r.heads) { found.push({ file: f, removed: r.removed, heads: r.heads }); blocks += r.removed; heads += r.heads; }
    }
    new MigrateModal(this.app, this, found, blocks, heads).open();
  }

  async runMigration(found) {
    const stamp = moment().format('YYYYMMDD-HHmmss');
    const dir = await this.backupDir(`migration-${stamp}`);
    const manifest = [];
    let i = 0;
    for (const { file } of found) {          // every backup is written before any note is touched
      const original = await this.app.vault.read(file);
      const name = `${String(++i).padStart(3, '0')}-${file.basename}.md`;
      await this.app.vault.adapter.write(`${dir}/${name}`, original);
      manifest.push({ path: file.path, backup: name });
    }
    await this.app.vault.adapter.write(`${dir}/manifest.json`, JSON.stringify(manifest, null, 1));
    for (const { file } of found) await this.app.vault.process(file, (t) => this.migrateText(t).text);
    this.rerenderPreviews();
    return found.length;
  }

  async lastMigration() {
    const a = this.app.vault.adapter;
    const base = `${this.manifest.dir}/backup`;
    if (!(await a.exists(base))) return null;
    const { folders } = await a.list(base);
    const dirs = folders.filter((p) => /migration-\d{8}-\d{6}$/.test(p)).sort();
    for (let i = dirs.length - 1; i >= 0; i--) {
      if (await a.exists(`${dirs[i]}/manifest.json`)) return { dir: dirs[i], manifest: JSON.parse(await a.read(`${dirs[i]}/manifest.json`)) };
    }
    return null;
  }

  async openRestore() {
    const last = await this.lastMigration();
    if (!last) { new Notice('No migration backup found'); return; }
    new RestoreModal(this.app, this, last).open();
  }

  async runRestore(last) {
    let n = 0;
    for (const e of last.manifest) {
      const original = await this.app.vault.adapter.read(`${last.dir}/${e.backup}`);
      const f = this.app.vault.getAbstractFileByPath(e.path);
      if (f instanceof TFile) await this.app.vault.modify(f, original); else await this.app.vault.create(e.path, original);
      n++;
    }
    this.rerenderPreviews();
    return n;
  }
}

/* ───────────── 4. Hero ───────────── */

class HeroSection extends Component {
  constructor(plugin, file) {
    super();
    this.p = plugin;
    this.file = file;
    this.el = createDiv({ cls: 'd-hero-section', attr: { 'data-path': file.path } });
  }

  onload() {
    const { app } = this.p;
    this.st = { ...(app.metadataCache.getFileCache(this.file)?.frontmatter ?? {}) };
    this.root = this.el.createDiv({ cls: 'd-hero-root' });
    this.draw();

    const onSet = (e) => {
      if (e.detail.path !== this.file.path) return;
      this.st[e.detail.k] = e.detail.v;
      this.drawSoon();
    };
    this.register(() => cancelAnimationFrame(this._raf));
    this.p.bus.addEventListener('set', onSet);
    this.register(() => this.p.bus.removeEventListener('set', onSet));

    this.registerEvent(app.metadataCache.on('changed', (f) => {
      if (f.path !== this.file.path) return;
      this.st = { ...(app.metadataCache.getFileCache(f)?.frontmatter ?? {}) };
      this.drawSoon();
    }));

    // if the note embeds a photo but has no `image` property, fill it in (once)
    if (!this.st.image && !this.p.imageSynced.has(this.file.path)) {
      const f = this.p.firstEmbed(this.file);
      if (f) {
        this.p.imageSynced.add(this.file.path);
        this.st.image = f.name;
        app.fileManager.processFrontMatter(this.file, (x) => { x.image = f.name; }).catch((e) => this.p.log('image property', e));
        this.draw();
      }
    }

    // the photo lives in the banner, so hide its copy in the note body (reading view only)
    let tries = 0;
    const id = window.setInterval(() => { this.hideSrc(); if (++tries > 20) window.clearInterval(id); }, 300);
    this.registerInterval(id);
    this.hideSrc();
  }

  // a tap in the popup fires several updates at once; draw the banner a single time per frame
  drawSoon() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; if (this.root && this.root.isConnected) this.draw(); });
  }

  hideSrc() {
    const f = this.p.imgOf(this.file, this.st);
    if (!f) return;
    this.el.closest('.markdown-preview-view')?.querySelectorAll('.image-embed').forEach((e) => {
      const l = (e.getAttribute('src') || '').split('|')[0].split('#')[0];
      const t = l && this.p.app.metadataCache.getFirstLinkpathDest(l, this.file.path);
      if (t && t.path === f.path && !e.closest('.d-hero-root')) e.classList.add('d-img-src');
    });
  }

  draw() {
    const { p, st, file } = this;
    const cfg = p.cfg;
    this.root.empty();
    const m = moment(file.basename, 'YYYY-MM-DD', true);
    const day = m.isValid() ? m : null;
    const img = p.imgOf(file, st);
    const hero = mk(this.root, 'div', 'd-hero' + (img ? ' has-img' : ''));
    if (img) hero.style.backgroundImage = `url("${p.app.vault.getResourcePath(img)}")`;
    mk(hero, 'div', 'd-kicker', day ? `Week ${day.isoWeek()}` : 'Daily note');
    mk(hero, 'div', 'd-title', day ? day.format('dddd') : file.basename);
    mk(hero, 'div', 'd-date', day ? day.format('MMMM D, YYYY') : '');
    const chips = mk(hero, 'div', 'd-chips');
    const chip = (name, text) => { const c = mk(chips, 'span', 'd-chip'); p.ic(c, name, this, file.path); mk(c, 'span', '', text); };
    if (st.day_type) chip(cfg.day_type[st.day_type], st.day_type);
    if (st.event) chip(cfg.ui.event, st.event);
    ['mood', 'energy', 'weather'].forEach((k) => { if (st[k]) chip(cfg[k][st[k]], st[k]); });
    if (st.sleep_hours) chip(cfg.ui.sleep, `${st.sleep_hours}h`);
    if (st.location) chip(cfg.location[st.location] || cfg.ui.pin, st.location);
    p.customItems(st, true).forEach(([icon, text]) => chip(icon, text));
    chips.onclick = () => p.openTracker(file);   // tapping the chips opens the check-in popup

    // previous / today / next day
    const nav = mk(hero, 'div', 'd-nav');
    const ci = mk(nav, 'div', 'd-nav-btn d-nav-main' + (p.checkinItems(st).length ? '' : ' todo'));   // dot = not checked in yet
    setIcon(ci, 'sliders-horizontal');
    ci.setAttribute('aria-label', 'Check in');
    ci.onclick = () => p.openTracker(file);
    mk(nav, 'div', 'd-nav-sep');
    const navBtn = (icon, label, target, go) => {
      const b = mk(nav, 'div', 'd-nav-btn' + (target ? '' : ' off'));
      setIcon(b, icon);
      if (label) mk(b, 'span', '', label);
      b.setAttribute('aria-label', label || (icon === 'chevron-left' ? 'Previous day' : 'Next day'));
      if (target) b.onclick = go;
    };
    const prev = p.neighbor(file, -1);
    const next = p.neighbor(file, 1);
    navBtn('chevron-left', '', prev, () => p.openDay(prev));
    if (!day || !day.isSame(moment(), 'day')) navBtn('calendar-check', 'Today', true, () => p.goToday());
    navBtn('chevron-right', '', next, () => p.openDay(next));
  }
}

/* ───────────── 5. Tracker ───────────── */

const TRACKED = ['day_type', 'mood', 'energy', 'weather', 'location', 'sleep_hours', 'event', 'image'];

/* Builds its content only once it is scrolled near the screen (less work on long notes) */
class LazyWidget extends MarkdownRenderChild {
  onload() {
    if (this.p && !this.p.ready) { this.p.whenReady(() => { if (this.containerEl.isConnected) this.onload(); }); return; }
    const el = this.containerEl;
    if (typeof IntersectionObserver === 'undefined') { this.build(); return; }
    el.classList.add('d-lazy');
    el.style.minHeight = '48px';
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      el.classList.remove('d-lazy');
      el.style.minHeight = '';
      this.build();
    }, { rootMargin: '400px 0px' });
    io.observe(el);
    this.register(() => io.disconnect());
  }
  build() {}
}

/* The tracker on the page: today's check-in as chips plus a button that opens the popup */
class TrackerWidget extends LazyWidget {
  constructor(plugin, el, file) { super(el); this.p = plugin; this.file = file; this.lastSet = 0; }

  build() {
    const { p, file } = this;
    this.st = { ...(p.app.metadataCache.getFileCache(file)?.frontmatter ?? {}) };
    this.root = this.containerEl.createDiv({ cls: 'd-tracker-root' });
    this.draw();
    const onSet = (e) => {
      if (e.detail.path !== file.path) return;
      this.st[e.detail.k] = e.detail.v;
      this.lastSet = Date.now();
      this.draw();
    };
    p.bus.addEventListener('set', onSet);
    this.register(() => p.bus.removeEventListener('set', onSet));
    this.registerEvent(p.app.metadataCache.on('changed', (f) => {
      if (f.path !== file.path || Date.now() - this.lastSet < 1500) return;
      this.st = { ...(p.app.metadataCache.getFileCache(f)?.frontmatter ?? {}) };
      this.draw();
    }));
  }

  draw() {
    const { p, file } = this;
    this.root.empty();
    const card = mk(this.root, 'div', 'd-card d-sum');
    const row = mk(card, 'div', 'd-sumrow');
    const items = p.checkinItems(this.st);
    for (const [icon, text] of items) { const c = mk(row, 'div', 'd-opt'); p.ic(c, icon, this, file.path); mk(c, 'span', '', text); }
    if (!items.length) mk(row, 'div', 'd-msg', 'Not checked in yet.');
    mk(card, 'div', 'd-go', items.length ? 'Edit check-in' : 'Check in');
    card.onclick = () => p.openTracker(file);
  }
}

/* The popup: every tap saves straight away, Done just closes it */
class TrackerModal extends Modal {
  constructor(app, plugin, file) { super(app); this.p = plugin; this.file = file; }
  onOpen() {
    this.modalEl.addClass('daily', 'd-modal');   // your daily-note.css applies inside the popup
    const m = moment(this.file.basename, 'YYYY-MM-DD', true);
    this.titleEl.empty();
    mk(this.titleEl, 'div', 'd-kicker', 'Check-in');
    mk(this.titleEl, 'div', 'd-modal-title', m.isValid() ? m.format('dddd, MMMM D') : this.file.basename);
    this.panel = new TrackerPanel(this.p, this.contentEl, this.file);
    this.panel.load();
    const foot = this.contentEl.createDiv({ cls: 'd-modal-foot' });
    mk(foot, 'div', 'd-go', 'Done').onclick = () => this.close();
  }
  onClose() { if (this.panel) this.panel.unload(); this.contentEl.empty(); }
}

class TrackerPanel extends MarkdownRenderChild {
  constructor(plugin, el, file) {
    super(el);
    this.p = plugin;
    this.file = file;
    this.lastSet = 0;
  }

  onload() {
    const { app } = this.p;
    this.st = { ...(app.metadataCache.getFileCache(this.file)?.frontmatter ?? {}) };
    this.pastEv = this.p.pastEvents();
    this.root = this.containerEl.createDiv({ cls: 'd-tracker-root' });
    this.draw();
    // pick up edits made elsewhere (e.g. the Properties panel), unless you're typing here or just tapped
    this.registerEvent(app.metadataCache.on('changed', (f) => {
      if (f.path !== this.file.path || Date.now() - this.lastSet < 1500) return;
      if (this.root.contains(document.activeElement)) return;
      const fm = app.metadataCache.getFileCache(f)?.frontmatter ?? {};
      if ([...TRACKED, ...this.p.cfg.fields.map((x) => x.key)].some((k) => (fm[k] ?? null) !== (this.st[k] ?? null))) { this.st = { ...fm }; this.draw(); }
    }));
  }

  async set(k, v) {
    this.st[k] = v;
    this.lastSet = Date.now();
    if (k === 'image') this.draw(); else this.paint(k);   // only a new photo changes the layout; everything else just flips a class
    this.p.bus.dispatchEvent(new CustomEvent('set', { detail: { path: this.file.path, k, v } }));
    await this.p.app.fileManager.processFrontMatter(this.file, (f) => { f[k] = v; });
  }

  // update what one field shows without tearing the popup down (keeps the keyboard, scroll position and focus)
  paint(k) {
    const v = this.st[k];
    const sel = CSS.escape(k);
    this.root.querySelectorAll(`.d-opt[data-k="${sel}"]`).forEach((b) => {
      if (b.dataset.toggle) {
        b.classList.toggle('on', v === true);
        const s = b.querySelector(':scope > span:last-child');
        if (s) s.textContent = v === true ? 'Yes' : 'No';
      } else if (b.dataset.v !== undefined) b.classList.toggle('on', b.dataset.v === String(v));
    });
    this.root.querySelectorAll(`.d-val[data-k="${sel}"]`).forEach((e) => { if (e._fmt) e.textContent = e._fmt(v); });
    this.root.querySelectorAll(`input[data-k="${sel}"]`).forEach((i) => { if (i !== document.activeElement && i._show) i.value = i._show(v); });
  }

  // save a picked photo into the vault, embed it in the note and write it to `image`
  async attach(f) {
    const { app } = this.p;
    let buf, ext;
    try { ({ buf, ext } = await shrinkImage(f)); } catch (e) {
      this.p.log('shrink image', e);
      buf = await f.arrayBuffer();
      ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    }
    const name = `${this.file.basename}.${ext}`;
    let path;
    try { path = await app.fileManager.getAvailablePathForAttachment(name, this.file.path); } catch (e) {
      const dir = this.file.parent?.path && this.file.parent.path !== '/' ? this.file.parent.path + '/' : '';
      path = app.vault.getAvailablePath(`${dir}${this.file.basename}`, ext);
    }
    const made = await app.vault.createBinary(path, buf);
    await app.vault.process(this.file, (t) => t.replace(/\s*$/, '') + `\n\n![[${made.name}]]\n`);
    await this.set('image', made.name);
  }

  draw() {
    const { p, file } = this;
    const cfg = p.cfg;
    const ic = (parent, name) => p.ic(parent, name, this, file.path);
    const scrollers = [this.containerEl.closest('.modal'), this.containerEl.closest('.modal-content')].filter(Boolean);
    const saved = scrollers.map((s) => s.scrollTop);
    this.root.empty();
    requestAnimationFrame(() => scrollers.forEach((s, i) => { s.scrollTop = saved[i]; }));   // a redraw shouldn't jump the popup back to the top
    const card = mk(this.root, 'div', 'd-card');
    const grid = mk(card, 'div', 'd-grid');
    const row = (label, cls) => { const r = mk(grid, 'div', 'd-row' + (cls ? ' ' + cls : '')); mk(r, 'div', 'd-lbl', label); return mk(r, 'div', 'd-opts'); };
    const tag = (e, k, v) => { e.dataset.k = k; if (v !== undefined) e.dataset.v = String(v); return e; };
    const filled = (x) => x !== null && x !== undefined && x !== '';
    // handlers read this.st when tapped (never a value captured at draw time), because the popup is now updated in place
    const opts = (k, label) => {
      const o = row(label);
      for (const val of Object.keys(cfg[k])) {
        const b = tag(mk(o, 'div', 'd-opt' + (this.st[k] === val ? ' on' : '')), k, val);
        ic(b, cfg[k][val]); mk(b, 'span', '', val);
        b.onclick = () => this.set(k, this.st[k] === val ? null : val);
      }
      return o;
    };
    opts('day_type', 'Day'); opts('mood', 'Mood'); opts('energy', 'Energy'); opts('weather', 'Weather');
    const lo = opts('location', 'Where');
    const inp = tag(lo.createEl('input', { cls: 'd-in d-small', type: 'text', placeholder: 'Other…' }), 'location');
    inp._show = (v) => (v && !(v in cfg.location) ? String(v) : '');
    inp.value = inp._show(this.st.location);
    inp.onchange = () => this.set('location', inp.value.trim() || null);

    const so = row('Sleep');
    const step = (d) => { const cur = this.st.sleep_hours; this.set('sleep_hours', Math.min(14, Math.max(0, Math.round(((filled(cur) ? Number(cur) : 7.5) + d) * 2) / 2))); };
    const minus = mk(so, 'div', 'd-opt d-sq'); ic(minus, cfg.ui.minus); minus.onclick = () => step(-0.5);
    const sv = tag(mk(so, 'div', 'd-val'), 'sleep_hours');
    sv._fmt = (x) => (filled(x) ? `${x} h` : '— h');
    sv.textContent = sv._fmt(this.st.sleep_hours);
    const plus = mk(so, 'div', 'd-opt d-sq'); ic(plus, cfg.ui.plus); plus.onclick = () => step(0.5);

    const eo = row('Event', 'wide');
    const ev = tag(eo.createEl('input', { cls: 'd-in d-event', type: 'text', placeholder: "What's happening today?" }), 'event');
    ev._show = (v) => (v ? String(v) : '');
    ev.value = ev._show(this.st.event);
    ev.onchange = () => this.set('event', ev.value.trim() || null);
    for (const e of this.pastEv) {
      const b = tag(mk(eo, 'div', 'd-opt' + (this.st.event === e ? ' on' : ''), e), 'event', e);
      b.onclick = () => this.set('event', this.st.event === e ? null : e);
    }

    for (const f of cfg.fields) {   // custom fields from the config note
      const k = f.key;
      const label = f.label || k;
      if (f.type === 'choice') {
        const o = row(label);
        for (const val of Object.keys(f.options || {})) {
          const b = tag(mk(o, 'div', 'd-opt' + (this.st[k] === val ? ' on' : '')), k, val);
          ic(b, f.options[val]); mk(b, 'span', '', val);
          b.onclick = () => this.set(k, this.st[k] === val ? null : val);
        }
      } else if (f.type === 'number') {
        const o = row(label);
        const stp = Number(f.step) || 1;
        const lo2 = f.min ?? 0;
        const hi = f.max ?? 999;
        const unit = f.unit ? ' ' + f.unit : '';
        const bump = (d) => { const cur = this.st[k]; this.set(k, Number((Math.min(hi, Math.max(lo2, Math.round(((filled(cur) ? Number(cur) : Number(f.start ?? lo2)) + d) / stp) * stp))).toFixed(4))); };
        const mn = mk(o, 'div', 'd-opt d-sq'); ic(mn, cfg.ui.minus); mn.onclick = () => bump(-stp);
        const nv = tag(mk(o, 'div', 'd-val'), k);
        nv._fmt = (x) => (filled(x) ? `${x}${unit}` : `—${unit}`);
        nv.textContent = nv._fmt(this.st[k]);
        const pl = mk(o, 'div', 'd-opt d-sq'); ic(pl, cfg.ui.plus); pl.onclick = () => bump(stp);
      } else if (f.type === 'toggle') {
        const o = row(label);
        const b = tag(mk(o, 'div', 'd-opt' + (this.st[k] === true ? ' on' : '')), k);
        b.dataset.toggle = '1';
        ic(b, f.icon); mk(b, 'span', '', this.st[k] === true ? 'Yes' : 'No');
        b.onclick = () => this.set(k, this.st[k] !== true);
      } else {
        const o = row(label, 'wide');
        const t = tag(o.createEl('input', { cls: 'd-in d-event', type: 'text', placeholder: f.placeholder || label }), k);
        t._show = (v) => (v ? String(v) : '');
        t.value = t._show(this.st[k]);
        t.onchange = () => this.set(k, t.value.trim() || null);
      }
    }

    const po = row('Photo', 'wide');
    const curImg = p.imgOf(file, this.st);
    if (curImg) mk(po, 'div', 'd-thumb').style.backgroundImage = `url("${p.app.vault.getResourcePath(curImg)}")`;
    const btn = mk(po, 'div', 'd-opt');
    ic(btn, cfg.ui.image); mk(btn, 'span', '', curImg ? 'Replace image' : 'Attach image');
    const pick = po.createEl('input', { cls: 'd-file', type: 'file', attr: { accept: 'image/*' } });
    btn.onclick = () => pick.click();
    pick.onchange = () => { const f = pick.files && pick.files[0]; if (f) this.attach(f).catch((e) => { p.log('attach', e); new Notice('Could not attach the image. See log.'); }); };
  }
}

/* ───────────── 6. Tasks + New notes ───────────── */

class TasksWidget extends LazyWidget {
  constructor(plugin, el, file) { super(el); this.p = plugin; this.file = file; }

  async build() {
    const { p, file } = this;
    const root = this.containerEl.createDiv({ cls: 'd-tasks-root' });
    const card = mk(root, 'div', 'd-card d-tasks');
    const day = moment(file.basename, 'YYYY-MM-DD', true);
    mk(card, 'div', 'd-count', 'Looking…');
    let tasks = [];
    try { if (day.isValid()) tasks = await p.completedOn(day); } catch (e) { p.log('tasks', e); }
    card.empty();
    mk(card, 'div', 'd-count', tasks.length ? `${tasks.length} completed today` : 'Nothing completed yet today.');
    for (const t of tasks) {
      const { text, tags } = tidyTask(t.text);
      const r = mk(card, 'div', 'd-task');
      p.ic(mk(r, 'div', 'd-tick'), p.cfg.ui.check, this, file.path);
      const b = mk(r, 'div', 'd-task-body');
      mk(b, 'div', 'd-task-text', text);
      mk(b, 'div', 'd-task-src', String(t.path).split('/').pop().replace(/\.md$/, ''));
      const tg = mk(r, 'div', 'd-tags');
      tags.slice(0, 2).forEach((g) => mk(tg, 'span', 'd-tag', g));
      r.onclick = (e) => p.app.workspace.openLinkText(t.path, file.path, e.ctrlKey || e.metaKey);
    }
  }
}

class NewNotesWidget extends LazyWidget {
  constructor(plugin, el, file) { super(el); this.p = plugin; this.file = file; }

  build() {
    const { p, file } = this;
    const day = moment(file.basename, 'YYYY-MM-DD', true);
    const notes = day.isValid() ? p.newNotesOn(day) : [];
    const root = this.containerEl.createDiv({ cls: 'd-notes-root' });
    if (!notes.length) { mk(root, 'div', 'd-empty', 'No new notes today.'); return; }
    const rail = mk(root, 'div', 'd-rail');
    notes.forEach((f, i) => {
      const c = mk(rail, 'div', 'd-folder ' + (i % 2 ? 'c' : 'o'));
      mk(c, 'div', 'd-folder-name', f.basename);
      mk(c, 'div', 'd-folder-meta', `Created ${moment(p.bornAt(f)).format('h:mm a')}`);
      c.onclick = (e) => p.app.workspace.openLinkText(f.path, file.path, e.ctrlKey || e.metaKey);
    });
  }
}

/* ───────────── 7. Budget ───────────── */

class BudgetWidget extends LazyWidget {
  constructor(plugin, el, file) { super(el); this.p = plugin; this.file = file; this.kind = 'Spent'; this.cat = 'food'; this.past = []; }

  async build() {
    const { p, file } = this;
    await this.recompute();

    this.root = this.containerEl.createDiv({ cls: 'd-money-root' });
    this.wallet = mk(this.root, 'div', 'd-wallet');
    this.drawWallet();
    this.buildAdd();
    // the 90-day scan for past sources only runs the first time "Add entry" is opened
    this.loadPast = () => {
      if (this.pastLoaded) return;
      this.pastLoaded = true;
      p.pastSources().then((list) => { this.past = list; if (this.kind === 'Received') this.drawOpts(); }).catch((e) => p.log('sources', e));
    };
    this.card.addEventListener('toggle', () => { if (this.card.open) this.loadPast(); });
    // keep the wallet right when an entry is edited, deleted or typed by hand
    this.registerEvent(p.app.metadataCache.on('changed', (f) => { if (f.path === file.path) this.refreshSoon(); }));
  }

  async recompute() {
    const sum = (a) => a.reduce((t, l) => t + Number(l.amount), 0);
    const items = parseEntries(await this.p.app.vault.cachedRead(this.file));
    const spentItems = items.filter((l) => l.category);
    this.spent = sum(spentItems);
    this.got = sum(items.filter((l) => l.source));
    this.byCat = {};
    spentItems.forEach((l) => { const c = String(l.category).toLowerCase(); this.byCat[c] = (this.byCat[c] || 0) + Number(l.amount); });
  }

  refreshSoon() {
    clearTimeout(this.rt);
    this.rt = setTimeout(async () => {
      try { await this.recompute(); this.drawWallet(); } catch (e) { this.p.log('wallet refresh', e); }
    }, 400);
  }

  php(n) { return fmtMoney(n, this.p.cfg.currency, this.p.cfg.locale); }

  drawWallet() {
    const w = this.wallet;
    w.empty();
    const top = mk(w, 'div', 'd-w-top');
    const main = mk(top, 'div', 'd-w-main');
    mk(main, 'div', 'd-lbl', 'Spent today');
    mk(main, 'div', 'd-w-big', this.php(this.spent));
    const side = mk(top, 'div', 'd-w-side');
    const stat = (label, val, cls) => { const s = mk(side, 'div', 'd-w-stat'); mk(s, 'span', '', label); mk(s, 'b', cls, val); };
    stat('Received', this.php(this.got), 'in');
    stat('Net', this.php(this.got - this.spent), 'net');
    const cats = Object.entries(this.byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    if (!cats.length) return;
    const bar = mk(w, 'div', 'd-seg');
    cats.forEach(([, v], i) => {
      const s = mk(bar, 'div', i % 2 ? 'c' : 'o');
      s.style.flexGrow = String(v);
      s.style.opacity = String(Math.max(0.55, 1 - i * 0.1));
    });
    const leg = mk(w, 'div', 'd-legs');
    cats.forEach(([c, v], i) => {
      const g = mk(leg, 'div', 'd-leg');
      mk(g, 'i', i % 2 ? 'c' : 'o');
      mk(g, 'span', '', `${c} ${this.php(v)}`);
    });
  }

  buildAdd() {
    const { p, file } = this;
    const cfg = p.cfg;
    const ic = (parent, name) => p.ic(parent, name, this, file.path);
    const card = mk(this.root, 'details', 'd-add');
    this.card = card;
    const sm = mk(card, 'summary', '');
    ic(sm, cfg.ui.plus); mk(sm, 'span', '', 'Add entry');
    const body = mk(card, 'div', 'd-add-body');
    const tabs = mk(body, 'div', 'd-tabs');
    const tS = mk(tabs, 'div', 'd-tab on'); ic(tS, cfg.ui.spent); mk(tS, 'span', '', 'Spent');
    const tR = mk(tabs, 'div', 'd-tab'); ic(tR, cfg.ui.received); mk(tR, 'span', '', 'Received');
    const pair = mk(body, 'div', 'd-pair');
    const item = pair.createEl('input', { cls: 'd-in', type: 'text', placeholder: 'Item' });
    const amt = pair.createEl('input', { cls: 'd-in d-amt', type: 'text', placeholder: `${cfg.currency} Amount`, attr: { inputmode: 'decimal' } });
    const src = body.createEl('input', { cls: 'd-in', type: 'text', placeholder: 'Source (e.g. Allowance, GCash)' });
    this.opts = mk(body, 'div', 'd-opts scroll');
    const go = mk(body, 'div', 'd-go', 'Add');
    const msg = mk(body, 'div', 'd-msg', '');
    this.src = src;

    this.drawOpts = () => {
      this.opts.empty();
      if (this.kind === 'Spent') {
        for (const c of Object.keys(cfg.cat)) {
          const b = mk(this.opts, 'div', 'd-opt' + (c === this.cat ? ' on' : ''));
          ic(b, cfg.cat[c]); mk(b, 'span', '', c);
          b.onclick = () => { this.cat = c; this.drawOpts(); };
        }
      } else {
        for (const s of this.past) mk(this.opts, 'div', 'd-opt', s).onclick = () => { src.value = s; };
      }
    };
    const setKind = (k) => {
      this.kind = k;
      tS.toggleClass('on', k === 'Spent');
      tR.toggleClass('on', k === 'Received');
      card.toggleClass('recv', k === 'Received');
      src.style.display = k === 'Spent' ? 'none' : '';
      this.drawOpts();
    };
    tS.onclick = () => setKind('Spent');
    tR.onclick = () => setKind('Received');
    setKind('Spent');

    const clean = (s) => s.replace(/[\[\]]/g, '').replace(/::/g, ':').trim();
    const add = async () => {
      const n = parseFloat(amt.value.replace(/[₱,\s]/g, '').replace(cfg.currency, ''));
      if (!(n > 0)) { msg.setText('Enter an amount first'); return; }
      const kind = this.kind;
      const tag = kind === 'Spent' ? `[category:: ${this.cat}]` : `[source:: ${clean(src.value) || 'other'}]`;
      const name = clean(item.value) || (kind === 'Spent' ? this.cat : 'Received');
      const line = `- [item:: ${name}] [amount:: ${n}] ${tag}`;
      const headName = kind === 'Spent' ? cfg.headings.spent : cfg.headings.received;
      const headRe = new RegExp('^#{1,6}\\s.*\\b' + esc(headName) + '\\s*$');
      await p.app.vault.process(file, (t) => insertUnder(t, headRe, line, headName));
      if (kind === 'Spent') { this.spent += n; this.byCat[this.cat] = (this.byCat[this.cat] || 0) + n; } else this.got += n;
      this.drawWallet();
      item.value = ''; amt.value = '';
      msg.setText(`Added: ${name}, ${this.php(n)}`);
      item.focus();
    };
    go.onclick = () => add().catch((e) => { p.log('add entry', e); msg.setText('Could not save. See log.'); });
    [item, amt, src].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); }));
  }
}

/* ───────────── 7b. Edit or delete one budget entry ───────────── */

const FIELD_RE = (key) => new RegExp('([\\[(]' + key + '::\\s*)([^\\])]*?)(\\s*[\\])])', 'i');

// writes new values into a line's [key:: value] fields; the rest of the line is kept as it was
function rewriteEntry(line, vals) {
  let out = line;
  for (const [key, value] of Object.entries(vals)) {
    if (value === undefined) continue;
    if (FIELD_RE(key).test(out)) out = out.replace(FIELD_RE(key), (_, a, __, c) => a + value + c);
    else out = out.replace(/\s*$/, '') + ` [${key}:: ${value}]`;
  }
  return out;
}

// replaces (or, with next = null, removes) one line; finds it by text if the line numbers have moved
function changeLine(text, lineNo, raw, next) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const i = lines[lineNo] === raw ? lineNo : lines.indexOf(raw);
  if (i < 0) return null;
  if (next === null) lines.splice(i, 1); else lines[i] = next;
  return lines.join(eol);
}

class EntryModal extends Modal {
  constructor(app, plugin, path, lineNo, raw, kind) {
    super(app);
    this.p = plugin; this.path = path; this.lineNo = lineNo; this.kind = kind;
    this.raw = String(raw).replace(/\r$/, '');
    this.armed = false;
  }

  onOpen() {
    const { p, kind } = this;
    const cfg = p.cfg;
    const f = {};
    this.raw.replace(/[\[(]([\w-]+)::\s*([^\])]*?)\s*[\])]/g, (_, k, v) => { f[k.toLowerCase()] = v; return ''; });
    this.tagKey = f.category !== undefined ? 'category' : f.source !== undefined ? 'source' : (kind === 'Spent' ? 'category' : 'source');
    this.cat = String(f.category ?? '');

    this.modalEl.addClass('daily', 'd-modal', 'd-entry-modal');
    this.modalEl.toggleClass('recv', kind === 'Received');
    this.titleEl.empty();
    mk(this.titleEl, 'div', 'd-kicker', kind);
    mk(this.titleEl, 'div', 'd-modal-title', 'Edit entry');

    const body = this.contentEl.createDiv({ cls: 'd-entry' });
    mk(body, 'div', 'd-lbl', 'Item');
    this.item = body.createEl('input', { cls: 'd-in', type: 'text' });
    this.item.value = f.item || '';
    mk(body, 'div', 'd-lbl', `Amount (${cfg.currency})`);
    this.amt = body.createEl('input', { cls: 'd-in', type: 'text', attr: { inputmode: 'decimal' } });
    this.amt.value = f.amount || '';

    if (this.tagKey === 'category') {
      mk(body, 'div', 'd-lbl', 'Category');
      const o = mk(body, 'div', 'd-opts');
      const names = Object.keys(cfg.cat);
      if (this.cat && !names.includes(this.cat)) names.push(this.cat);
      const drawCats = () => {
        o.empty();
        for (const c of names) {
          const b = mk(o, 'div', 'd-opt' + (c === this.cat ? ' on' : ''));
          if (cfg.cat[c]) p.ic(b, cfg.cat[c], this, this.path);
          mk(b, 'span', '', c);
          b.onclick = () => { this.cat = c; drawCats(); };
        }
      };
      drawCats();
    } else {
      mk(body, 'div', 'd-lbl', 'Source');
      this.src = body.createEl('input', { cls: 'd-in', type: 'text' });
      this.src.value = f.source || '';
    }
    this.msg = mk(body, 'div', 'd-msg', '');

    const foot = this.contentEl.createDiv({ cls: 'd-modal-foot' });
    this.del = mk(foot, 'div', 'd-del');
    p.ic(this.del, 'LiTrash', this, this.path);
    this.delLbl = mk(this.del, 'span', '', 'Delete');
    this.del.onclick = () => this.onDelete();
    mk(foot, 'div', 'd-go', 'Save').onclick = () => this.save().catch((e) => { p.log('edit entry', e); this.msg.setText('Could not save. See log.'); });
    [this.item, this.amt, this.src].filter(Boolean).forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.save(); }));
  }

  clean(s) { return String(s).replace(/[\[\]]/g, '').replace(/::/g, ':').trim(); }

  async write(next) {
    const file = this.app.vault.getAbstractFileByPath(this.path);
    if (!(file instanceof TFile)) return false;
    let ok = false;
    await this.app.vault.process(file, (t) => {
      const r = changeLine(t, this.lineNo, this.raw, next);
      if (r === null) return t;
      ok = true;
      return r;
    });
    return ok;
  }

  async save() {
    const n = parseFloat(this.amt.value.replace(/[,\s]/g, '').replace(this.p.cfg.currency, ''));
    if (!(n > 0)) { this.msg.setText('Enter an amount first'); return; }
    const tag = this.tagKey === 'category' ? this.cat : this.clean(this.src.value) || 'other';
    const next = rewriteEntry(this.raw, { item: this.clean(this.item.value) || tag, amount: String(n), [this.tagKey]: tag });
    if (await this.write(next)) this.close();
    else this.msg.setText('This line changed in the note. Close and reopen the note, then try again.');
  }

  async onDelete() {
    if (!this.armed) {   // first tap arms it, second tap deletes
      this.armed = true;
      this.del.addClass('armed');
      this.delLbl.setText('Tap again to delete');
      setTimeout(() => { if (this.del.isConnected) { this.armed = false; this.del.removeClass('armed'); this.delLbl.setText('Delete'); } }, 3000);
      return;
    }
    try {
      if (await this.write(null)) { new Notice('Entry deleted'); this.close(); }
      else this.msg.setText('This line changed in the note. Close and reopen the note, then try again.');
    } catch (e) { this.p.log('delete entry', e); this.msg.setText('Could not delete. See log.'); }
  }

  onClose() { this.contentEl.empty(); }
}

/* ───────────── 8. Migration + restore ───────────── */

class MigrateModal extends Modal {
  constructor(app, plugin, found, blocks, heads) { super(app); this.p = plugin; this.found = found; this.blocks = blocks; this.heads = heads || 0; }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: 'Migrate daily notes' });
    if (!this.found.length) {
      contentEl.createEl('p', { text: 'No daily note still has the old DailyUI blocks. Nothing to do.' });
      new Setting(contentEl).addButton((b) => b.setButtonText('Close').onClick(() => this.close()));
      return;
    }
    contentEl.createEl('p', {
      text: `${this.blocks} old block${this.blocks === 1 ? '' : 's'} and ${this.heads} empty Tracker or Gratitude heading${this.heads === 1 ? '' : 's'} in ${this.found.length} note${this.found.length > 1 ? 's' : ''} will be removed. `
        + 'Your check-in data lives in each note\'s properties, so it stays exactly as it is. A Gratitude heading is only removed when nothing is written under it. '
        + 'Every note is backed up first, and "Restore the last migration" puts them all back.',
    });
    const ul = contentEl.createEl('ul');
    this.found.slice(0, 12).forEach((x) => ul.createEl('li', { text: `${x.file.basename}  (${x.removed})` }));
    if (this.found.length > 12) ul.createEl('li', { text: `…and ${this.found.length - 12} more` });
    new Setting(contentEl)
      .addButton((b) => b.setButtonText('Cancel').onClick(() => this.close()))
      .addButton((b) => b.setButtonText(`Migrate ${this.found.length} notes`).setCta().onClick(async () => {
        b.setDisabled(true);
        try {
          const n = await this.p.runMigration(this.found);
          new Notice(`Migrated ${n} notes. Backup saved.`);
        } catch (e) { this.p.log('migration', e); new Notice('Migration stopped. No note was changed unless it was already done. See log.'); }
        this.close();
      }));
  }
  onClose() { this.contentEl.empty(); }
}

class RestoreModal extends Modal {
  constructor(app, plugin, last) { super(app); this.p = plugin; this.last = last; }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: 'Restore the last migration' });
    contentEl.createEl('p', { text: `This puts ${this.last.manifest.length} notes back exactly as they were before the migration (${this.last.dir.split('/').pop()}). Any edits made to them since will be overwritten.` });
    new Setting(contentEl)
      .addButton((b) => b.setButtonText('Cancel').onClick(() => this.close()))
      .addButton((b) => b.setButtonText('Restore').setWarning().onClick(async () => {
        b.setDisabled(true);
        try { new Notice(`Restored ${await this.p.runRestore(this.last)} notes`); } catch (e) { this.p.log('restore', e); new Notice('Restore failed. See log.'); }
        this.close();
      }));
  }
  onClose() { this.contentEl.empty(); }
}

/* ───────────── 9. Settings + log ───────────── */

class DailySettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    containerEl.createEl('p', {
      cls: 'setting-item-description',
      text: 'Options, icons and heading names live in your config note, not here. Run "Daily UI: Create config note" to make one.',
    });
    new Setting(containerEl).setName('Config note').setDesc('Path of the note with the yaml config block.')
      .addText((t) => t.setValue(s.configPath).onChange(async (v) => { s.configPath = v.trim() || DEFAULTS.configPath; await this.plugin.saveSettings(); }))
      .addButton((b) => b.setButtonText('Reload').onClick(() => this.plugin.reloadConfig(true)));
    const toggle = (key, name, desc) => new Setting(containerEl).setName(name).setDesc(desc)
      .addToggle((t) => t.setValue(s[key]).onChange(async (v) => { s[key] = v; await this.plugin.saveSettings(); this.plugin.rerenderPreviews(); }));
    toggle('showHero', 'Header banner', 'The hero at the top of daily notes.');
    toggle('showTracker', 'Tracker card on the page', 'Optional summary card under the Tracker heading. The check-in button in the banner always opens the popup.');
    toggle('showTasks', 'Completed tasks', 'Tasks finished that day, under the Tasks heading.');
    toggle('showNewNotes', 'New notes', 'Notes created that day, under the New notes heading.');
    toggle('showBudget', 'Budget', 'Wallet summary and add entry, under the Budget heading.');
    toggle('showReceipts', 'Receipt rows', 'Draws the Spent and Received lists as receipts.');
    toggle('readingOnOpen', 'Open daily notes in Reading view', 'The banner, widgets and receipts only draw in Reading view. Switching to Edit afterwards sticks until you open the note again.');
  }
}

class DiagModal extends Modal {
  constructor(app, plugin) { super(app); this.p = plugin; }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: 'Daily UI diagnosis' });
    const rows = this.p.diagnose();
    const list = contentEl.createDiv();
    for (const r of rows) {
      const d = list.createDiv({ attr: { style: 'display:flex;gap:10px;padding:7px 0;border-bottom:1px solid var(--background-modifier-border)' } });
      const col = r.ok === false ? 'var(--text-error)' : r.ok === true ? 'var(--text-success)' : 'var(--text-muted)';
      d.createSpan({ text: r.ok === true ? '✓' : r.ok === false ? '✗' : '•', attr: { style: `flex:none;width:16px;font-weight:800;color:${col}` } });
      const t = d.createDiv();
      t.createDiv({ text: r.label, attr: { style: 'font-weight:700' } });
      t.createDiv({ text: r.detail, attr: { style: 'font-size:12px;color:var(--text-muted);white-space:pre-wrap;word-break:break-word' } });
    }
    const report = rows.map((r) => `${r.ok === true ? '[ok]' : r.ok === false ? '[FAIL]' : '[..]'} ${r.label}: ${r.detail}`).join('\n');
    new Setting(contentEl)
      .addButton((b) => b.setButtonText('Copy report').onClick(() => { if (navigator.clipboard) navigator.clipboard.writeText(report).then(() => new Notice('Report copied')); }))
      .addButton((b) => b.setButtonText('Re-render note').setCta().onClick(() => { this.p.rerenderPreviews(); this.close(); }));
  }
  onClose() { this.contentEl.empty(); }
}

class LogModal extends Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: 'Daily UI log' });
    const errs = this.plugin.errors;
    if (!errs.length) { contentEl.createEl('p', { text: 'No errors this session.' }); return; }
    for (const e of errs) {
      contentEl.createEl('div', { text: `${e.time} · ${e.where}`, attr: { style: 'font-weight:700;margin-top:12px' } });
      contentEl.createEl('pre', { text: e.msg, attr: { style: 'max-height:160px;overflow:auto;font-size:11px;white-space:pre-wrap' } });
    }
  }
  onClose() { this.contentEl.empty(); }
}

module.exports = DailyUI;
