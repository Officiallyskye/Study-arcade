import {
  App,
  Component,
  MarkdownRenderChild,
  MarkdownRenderer,
  MarkdownView,
  Modal,
  Notice,
  Platform,
  Setting,
  TFile,
  debounce,
  moment as obsidianMoment,
  normalizePath,
  setIcon,
} from 'obsidian';
import { getAppearanceRootClasses } from '@/src/lib/arcade';
import {
  DailyCustomField,
  DailyUiSettings,
  getSliderTone,
  getTimeOfDayBand,
  getTimeOfDayLabel,
  normalizeDailyUiSettings,
} from '@/src/lib/daily-note';
import type { HubPluginSettings } from './types';
import {
  openNoteInVault,
  openOrCreateBudgetNoteInVault,
  openOrCreateHobbyNoteInVault,
  openOrCreateTasksNoteInVault,
} from './vault-actions';

export interface DailyHostPluginLike {
  app: App;
  manifest: { id: string; version: string; dir?: string };
  settings: HubPluginSettings;
  updateSettings: (next: Partial<HubPluginSettings>) => Promise<void>;
  saveRawSettings: () => Promise<void>;
  registerMarkdownPostProcessor: (
    postProcessor: (el: HTMLElement, ctx: import('obsidian').MarkdownPostProcessorContext) => void,
  ) => void;
  registerEvent: (eventRef: import('obsidian').EventRef) => void;
}

interface ParsedEntry {
  [key: string]: string;
}

interface InternalApp {
  plugins?: {
    plugins?: Record<
      string,
      { api?: { getIconByName?: (name: string) => { svgElement?: string } | null } }
    >;
  };
  commands?: {
    executeCommandById?: (id: string) => boolean;
  };
}

type MomentInstance = ReturnType<typeof obsidianMoment.utc>;
type MomentCallable = ((
  inp?: string | number | Date | null,
  format?: string | string[] | typeof obsidianMoment.ISO_8601,
  strict?: boolean,
) => MomentInstance) & {
  ISO_8601: typeof obsidianMoment.ISO_8601;
};
const moment = obsidianMoment as unknown as MomentCallable;

type ObsidianViewWithPreview = Omit<MarkdownView, 'previewMode'> & {
  previewMode: {
    containerEl: HTMLElement;
    rerender: (full?: boolean) => void;
  };
};

interface DiagnosticRow {
  label: string;
  ok: boolean | null;
  detail: string;
}

const ALL_LEGACY_MODES = ['hero', 'tracker', 'grat', 'tasks', 'notes', 'money'];
const TRACKED_KEYS = [
  'day_type',
  'mood',
  'energy',
  'weather',
  'location',
  'sleep_hours',
  'event',
  'image',
];

const UI_ICONS = {
  sleep: 'LiMoon',
  pin: 'LiMapPin',
  minus: 'LiMinus',
  plus: 'LiPlus',
  event: 'LiCalendarHeart',
  image: 'LiImagePlus',
  spent: 'LiArrowUpRight',
  received: 'LiArrowDownLeft',
  check: 'LiCheck',
  trash: 'LiTrash2',
};

const normHead = (s: unknown): string =>
  String(s ?? '')
    .replace(/:[A-Za-z0-9_-]+:/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const escRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const mk = <K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] => parent.createEl(tag, { cls: cls || undefined, text });

const LIST_RE = /^\s*-(\s|$)/;

function legacyAfter(lines: string[], from: number, max = 14): boolean {
  for (let i = from; i < lines.length && i < from + max; i++) {
    if (/^#{1,6}\s/.test(lines[i])) return false;
    if (lines[i].includes('DailyUI.md')) return true;
  }
  return false;
}

function stripLegacyWrappers(text: string, modes: string[]): { text: string; removed: number } {
  const lines = text.split('\n');
  const out: string[] = [];
  let removed = 0;
  for (let i = 0; i < lines.length; i++) {
    if (
      /^```dataviewjs\s*$/.test(lines[i]) &&
      i + 2 < lines.length &&
      lines[i + 1].includes('DailyUI.md')
    ) {
      const mm = lines[i + 1].match(/"(\w+)"\)\s*;?\s*$/);
      if (mm && modes.includes(mm[1]) && /^```\s*$/.test(lines[i + 2])) {
        removed++;
        i += 2;
        if (out.length && out[out.length - 1].trim() === '' && (lines[i + 1] ?? '').trim() === '') {
          i++;
        }
        continue;
      }
    }
    out.push(lines[i]);
  }
  return { text: out.join('\n'), removed };
}

function dropEmptyHeading(text: string, name: string): { text: string; removed: number } {
  const want = normHead(name);
  const lines = text.split('\n');
  const out: string[] = [];
  let removed = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].replace(/\r$/, '').match(/^#{1,6}\s+(.*)$/);
    if (m && normHead(m[1]) === want) {
      let j = i + 1;
      while (j < lines.length && /^\s*([-*+]\s*)?$/.test(lines[j].replace(/\r$/, ''))) j++;
      if (j >= lines.length || /^#{1,6}\s/.test(lines[j])) {
        removed++;
        i = j - 1;
        continue;
      }
    }
    out.push(lines[i]);
  }
  if (removed && text.endsWith('\n') && out[out.length - 1] !== '') out.push('');
  return { text: out.join('\n'), removed };
}

function headingAbove(lines: string[], from: number): string {
  for (let i = from - 1; i >= 0; i--) {
    const m = lines[i].match(/^#{1,6}\s+(.*)$/);
    if (m) return normHead(m[1]);
  }
  return '';
}

function parseEntries(text: string): ParsedEntry[] {
  const out: ParsedEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!/^\s*[-*+]\s/.test(line)) continue;
    const f: ParsedEntry = {};
    line.replace(/[\[(]([\w-]+)::\s*([^\])]*?)\s*[\])]/g, (_, k: string, v: string) => {
      f[k.toLowerCase()] = v;
      return '';
    });
    if (f.amount !== undefined && Number(f.amount) > 0) out.push(f);
  }
  return out;
}

function insertUnder(
  text: string,
  headRe: RegExp,
  line: string,
  title: string,
  hashes = '######',
): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const h = lines.findIndex((l) => headRe.test(l));
  if (h < 0) {
    lines.push('', `${hashes} ${title}`, line);
    return lines.join(eol);
  }
  let at = h;
  for (let i = h + 1; i < lines.length && !/^#{1,6}\s/.test(lines[i]); i++) {
    if (LIST_RE.test(lines[i])) at = i;
  }
  if (at > h && /^\s*-\s*$/.test(lines[at])) lines[at] = line;
  else lines.splice(at + 1, 0, line);
  return lines.join(eol);
}

function tidyTask(raw: string): { text: string; tags: string[] } {
  const tags = (String(raw).match(/(?:^|\s)#[\w/-]+/g) || []).map((s) => s.trim());
  const text = String(raw)
    .replace(/(?:^|\s)#[\w/-]+/g, ' ')
    .replace(/[✅📅🗓⏳🛫➕❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu, ' ')
    .replace(/🔁[^✅📅🗓⏳🛫➕]*/gu, ' ')
    .replace(/[🔺⏫🔼🔽⏬]\uFE0F?/gu, ' ')
    .replace(/\[[^\]]*::[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { text: text || String(raw).trim(), tags };
}

const fmtMoney = (n: number, cur: string, locale: string): string =>
  `${n < 0 ? '-' : ''}${cur}${Math.abs(n).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const FIELD_RE = (key: string) =>
  new RegExp(`([\\[(]${escRe(key)}::\\s*)([^\\])]*?)(\\s*[\\])])`, 'i');

function rewriteEntry(line: string, vals: Record<string, string | undefined>): string {
  let out = line;
  for (const [key, value] of Object.entries(vals)) {
    if (value === undefined) continue;
    if (FIELD_RE(key).test(out)) {
      out = out.replace(FIELD_RE(key), (_, a: string, __: string, c: string) => a + value + c);
    } else {
      out = `${out.replace(/\s*$/, '')} [${key}:: ${value}]`;
    }
  }
  return out;
}

function changeLine(text: string, lineNo: number, raw: string, next: string | null): string | null {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const i = lines[lineNo] === raw ? lineNo : lines.indexOf(raw);
  if (i < 0) return null;
  if (next === null) lines.splice(i, 1);
  else lines[i] = next;
  return lines.join(eol);
}

async function shrinkImage(
  file: File,
  max = 1600,
  quality = 0.82,
): Promise<{ buf: ArrayBuffer; ext: string }> {
  const orig = async () => ({
    buf: await file.arrayBuffer(),
    ext:
      (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg',
  });
  if (
    !/^image\/(jpeg|png|webp)$/.test(file.type) ||
    file.size < 400 * 1024 ||
    typeof createImageBitmap === 'undefined'
  ) {
    return orig();
  }
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) {
    bmp.close?.();
    return orig();
  }
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const blob = await new Promise<Blob | null>((resolve) =>
    cv.toBlob(resolve, 'image/jpeg', quality),
  );
  if (!blob || blob.size >= file.size) return orig();
  return { buf: await blob.arrayBuffer(), ext: 'jpg' };
}

function getPropertyRecord(
  cfg: DailyUiSettings,
  key: 'day_type' | 'mood' | 'energy' | 'weather' | 'location',
): Record<string, string> {
  if (key === 'day_type') return cfg.dayType;
  if (key === 'mood') return cfg.mood;
  if (key === 'energy') return cfg.energy;
  if (key === 'weather') return cfg.weather;
  return cfg.location;
}

export class DailyNoteUiEngine {
  plugin: DailyHostPluginLike;
  app: App;
  errors: Array<{ time: string; where: string; msg: string }> = [];
  perf: Array<{ label: string; ms: number; at: string }> = [];
  bus = new EventTarget();
  observers = new Map<HTMLElement, MutationObserver>();
  legacyHero = new Map<string, { mtime: number; v: boolean }>();
  legacyBusy = new Set<string>();
  imageSynced = new Set<string>();
  foldOverrides = new Map<string, boolean>();
  memo: Record<string, { t: number; p: Promise<unknown> }> = {};
  iconCache = new Map<string, string>();
  leafSeen = new WeakMap<object, string>();
  dayList: TFile[] | null = null;
  nnCache: { key: string; t: number; v: TFile[] } | null = null;
  ready = false;
  readyQueue: Array<() => void> = [];
  guards: Record<string, number[]> = {};
  softLogged = false;
  ensureSoon: (() => void) | null = null;
  private readyTimer: number | null = null;
  private unloaded = false;

  constructor(plugin: DailyHostPluginLike) {
    this.plugin = plugin;
    this.app = plugin.app;
  }

  get cfg(): DailyUiSettings {
    return normalizeDailyUiSettings(this.plugin.settings.dailyUi);
  }

  get dailyFolder(): string {
    return (this.plugin.settings.dailyNotesFolder || '02 - Personal/Daily').replace(/\/+$/, '');
  }

  get isDark(): boolean {
    const t = this.plugin.settings.theme ?? 'auto';
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return document.body.classList.contains('theme-dark');
  }

  get appearanceClasses(): string[] {
    return getAppearanceRootClasses({
      isDark: this.isDark,
      animationMode: this.plugin.settings.animationMode,
      fontMode: this.plugin.settings.fontMode,
      outlineMode: this.plugin.settings.outlineMode,
    })
      .split(/\s+/)
      .filter(Boolean);
  }

  applyAppearanceClasses(el: HTMLElement): void {
    const toRemove = Array.from(el.classList).filter(
      (c) =>
        c === 'dark' ||
        c.startsWith('pa-anim-') ||
        c === 'pa-font-system' ||
        c.startsWith('pa-outline-'),
    );
    if (toRemove.length) el.classList.remove(...toRemove);
    el.classList.add(...this.appearanceClasses);
  }

  refreshThemeClasses(): void {
    document
      .querySelectorAll<HTMLElement>(
        '.pa-daily-hero-sec, .pa-daily-wh, .pa-daily-dock-wrap, .modal.pa-daily-modal, .pa-daily-rcpt',
      )
      .forEach((el) => this.applyAppearanceClasses(el));
  }

  invalidateConfig(): void {
    this.memo = {};
    this.nnCache = null;
    this.dayList = null;
    this.iconCache.clear();
  }

  async onload(): Promise<void> {
    this.unloaded = false;

    // Crash-loop breaker: if the last start never finished, come up paused
    if (this.plugin.settings.dailyBooting && !this.plugin.settings.dailyPaused) {
      this.plugin.settings.dailyPaused = true;
      window.setTimeout(() => {
        new Notice(
          'Daily Notes UI came up paused because the last start did not finish. Run "Daily Notes: Resume UI" or "Diagnose".',
          10000,
        );
      }, 3000);
    }
    this.plugin.settings.dailyBooting = true;
    await this.plugin.saveRawSettings();

    this.plugin.registerMarkdownPostProcessor((el, ctx) => {
      if (this.plugin.settings.dailyPaused || this.runaway('section', 300, 2000)) return;
      try {
        this.timed('section', () => this.decorateSection(el, ctx));
      } catch (e) {
        this.log('post-processor', e);
      }
    });

    const ensure = debounce(() => this.timed('ensureAll', () => this.ensureAll()), 120, true);
    this.ensureSoon = () => ensure();

    this.plugin.registerEvent(this.app.workspace.on('layout-change', ensure));
    this.plugin.registerEvent(this.app.workspace.on('active-leaf-change', ensure));
    this.plugin.registerEvent(this.app.workspace.on('file-open', ensure));
    this.plugin.registerEvent(
      this.app.workspace.on('css-change', () => this.refreshThemeClasses()),
    );

    this.plugin.registerEvent(
      this.app.metadataCache.on('changed', (f) => {
        if (f.path === this.app.workspace.getActiveFile()?.path) ensure();
      }),
    );

    const reflow = debounce(() => {
      this.dayList = null;
      this.nnCache = null;
      ensure();
    }, 400, true);

    const onVaultChange = (f: unknown) => {
      if (f instanceof TFile) reflow();
    };
    this.plugin.registerEvent(this.app.vault.on('create', onVaultChange));
    this.plugin.registerEvent(this.app.vault.on('delete', onVaultChange));
    this.plugin.registerEvent(this.app.vault.on('rename', onVaultChange));

    this.plugin.registerEvent(
      this.app.workspace.on('file-open', (f) => {
        if (f) this.openInReading(f);
      }),
    );

    this.app.workspace.onLayoutReady(() => {
      if (this.unloaded) return;
      this.readyTimer = window.setTimeout(() => this.markReady(), 2500);
    });
  }

  onunload(): void {
    this.unloaded = true;
    if (this.readyTimer !== null) {
      window.clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }
    this.removeAllInjected();
  }

  removeAllInjected(): void {
    for (const [sizer, mo] of this.observers) {
      mo.disconnect();
      const s = sizer.querySelector<HTMLElement & { __comp?: Component }>(
        ':scope > .pa-daily-hero-sec',
      );
      if (s) {
        s.__comp?.unload();
        s.remove();
      }
      const d = sizer.querySelector<HTMLElement>(':scope > .pa-daily-dock-wrap');
      if (d) d.remove();
    }
    this.observers.clear();
  }

  private markReady(): void {
    if (this.ready || this.unloaded) return;
    this.ready = true;
    this.plugin.settings.dailyBooting = false;
    this.plugin.saveRawSettings().catch((e) => this.log('boot flag', e));
    const q = this.readyQueue;
    this.readyQueue = [];
    for (const fn of q) {
      try {
        fn();
      } catch (e) {
        this.log('startup task', e);
      }
    }
    this.healDailyOnce();
    this.ensureSoon?.();
  }

  whenReady(fn: () => void): void {
    if (this.ready) fn();
    else this.readyQueue.push(fn);
  }

  runaway(label: string, limit: number, ms: number, soft = false): boolean {
    const now = Date.now();
    const list = (this.guards[label] = (this.guards[label] || []).filter((t) => now - t < ms));
    list.push(now);
    if (list.length <= limit) return false;
    if (soft) {
      if (!this.softLogged) {
        this.softLogged = true;
        this.log(
          'runaway',
          new Error(`${label} fired ${list.length} times in ${ms} ms; watcher stopped`),
        );
      }
      return true;
    }
    if (!this.plugin.settings.dailyPaused) {
      this.plugin.settings.dailyPaused = true;
      void this.plugin.saveRawSettings();
      this.log(
        'runaway',
        new Error(`${label} fired ${list.length} times in ${ms} ms; Daily Notes UI paused itself`),
      );
      new Notice(
        `Daily Notes UI paused itself: "${label}" was looping. Open "Daily Notes: Diagnose".`,
        10000,
      );
      this.removeAllInjected();
    }
    return true;
  }

  log(where: string, e: unknown): void {
    const err = e as { stack?: string; message?: string } | null;
    const msg = (err && (err.stack || err.message)) || String(e);
    this.errors.unshift({ time: new Date().toLocaleTimeString(), where, msg });
    this.errors.length = Math.min(this.errors.length, 40);
    console.error(`[Pocket Arcade · Daily] ${where}`, e);
  }

  timed<T>(label: string, fn: () => T): T {
    const t = performance.now();
    try {
      return fn();
    } finally {
      this.notePerf(label, performance.now() - t);
    }
  }

  notePerf(label: string, ms: number): void {
    if (ms < 40) return;
    this.perf.unshift({ label, ms: Math.round(ms), at: new Date().toLocaleTimeString() });
    this.perf.length = Math.min(this.perf.length, 20);
  }

  memoize<T>(key: string, ms: number, fn: () => Promise<T>): Promise<T> {
    const hit = this.memo[key];
    if (hit && Date.now() - hit.t < ms) return hit.p as Promise<T>;
    const p = Promise.resolve().then(fn);
    this.memo[key] = { t: Date.now(), p };
    p.catch(() => {
      if (this.memo[key]?.p === p) delete this.memo[key];
    });
    return p;
  }

  healDailyOnce(): void {
    if (this.plugin.settings.dailyPaused) return;
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const v = leaf.view as unknown as ObsidianViewWithPreview;
      if (!(v instanceof MarkdownView) || !v.file || v.getMode() !== 'preview' || !this.isDaily(v.file)) {
        continue;
      }
      const root = v.previewMode?.containerEl;
      if (root && !root.querySelector('.pa-daily-wh, .pa-daily-rcpt')) {
        v.previewMode.rerender(true);
      }
    }
  }

  rerenderPreviews(): void {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const v = leaf.view as unknown as ObsidianViewWithPreview;
      if (v instanceof MarkdownView && v.getMode() === 'preview') {
        v.previewMode.rerender(true);
      }
    }
    this.ensureSoon?.();
  }

  isDaily(file: TFile): boolean {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (!fm) return false;
    const c = fm.cssclasses ?? fm.cssclass;
    const arr = Array.isArray(c) ? c : String(c ?? '').split(/[\s,]+/);
    return arr.map((x) => String(x).trim().toLowerCase()).includes('daily');
  }

  sectionKey(headingEl: Element): string | null {
    const text = normHead(headingEl.getAttribute('data-heading') ?? headingEl.textContent);
    for (const [key, name] of Object.entries(this.cfg.headings)) {
      if (normHead(name) === text) return key;
    }
    return null;
  }

  /* ── Heading widgets + receipt rows ── */

  decorateSection(el: HTMLElement, ctx: import('obsidian').MarkdownPostProcessorContext): void {
    const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
    if (!(file instanceof TFile) || !this.isDaily(file)) return;
    const cfg = this.cfg;

    const heads = el.querySelectorAll('h1,h2,h3,h4,h5,h6');
    if (heads.length) {
      const info = ctx.getSectionInfo(el);
      for (const h of Array.from(heads)) {
        const key = this.sectionKey(h);
        if (!key) continue;
        if (info && legacyAfter(info.text.split('\n'), info.lineEnd + 1)) continue;
        let enabled = false;
        let WidgetClass: (new (p: DailyNoteUiEngine, el: HTMLElement, f: TFile) => MarkdownRenderChild) | null = null;
        if (key === 'tracker') {
          enabled = cfg.showTracker;
          WidgetClass = DailyTrackerWidget;
        } else if (key === 'tasks') {
          enabled = cfg.showTasks;
          WidgetClass = DailyTasksWidget;
        } else if (key === 'new_notes') {
          enabled = cfg.showNewNotes;
          WidgetClass = DailyNewNotesWidget;
        } else if (key === 'budget') {
          enabled = cfg.showBudget;
          WidgetClass = DailyBudgetWidget;
        }
        if (!enabled || !WidgetClass) continue;
        const host = el.createDiv({ cls: 'pa-daily-wh' });
        this.applyAppearanceClasses(host);
        const w = new WidgetClass(this, host, file);
        this.wireFold(h as HTMLElement, host, w, key, file);
        ctx.addChild(w);
      }
      return;
    }

    if (cfg.showReceipts) this.decorateReceipts(el, ctx);
  }

  wireFold(
    h: HTMLElement,
    host: HTMLElement & { _closed?: boolean; _open?: boolean; _anim?: number },
    comp: MarkdownRenderChild,
    key: string,
    file: TFile,
  ): void {
    const id = `${file.path}#${key}`;
    h.classList.add('pa-daily-fold');
    const override = this.foldOverrides.get(id);
    host._closed = override !== undefined ? !override : this.cfg.collapseSecondaryByDefault;
    const nativeOn = () =>
      h.classList.contains('is-collapsed') || Boolean(h.querySelector('.is-collapsed'));
    const sync = (animate: boolean) => this.setOpen(host, h, !(host._closed || nativeOn()), animate);
    sync(false);

    const onHeadingClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, input, button, .heading-collapse-indicator')) return;
      const ind = h.querySelector<HTMLElement>('.heading-collapse-indicator');
      if (ind) {
        ind.click();
        return;
      }
      host._closed = !host._closed;
      this.foldOverrides.set(id, !host._closed);
      sync(true);
    };
    h.addEventListener('click', onHeadingClick);
    comp.register(() => h.removeEventListener('click', onHeadingClick));

    let lastNative = nativeOn();
    const mo = new MutationObserver(() => {
      const now = nativeOn();
      if (now === lastNative) return;
      lastNative = now;
      if (this.runaway('fold', 80, 2000, true)) {
        mo.disconnect();
        return;
      }
      sync(true);
    });
    mo.observe(h, { attributes: true, attributeFilter: ['class'], subtree: true });
    comp.register(() => mo.disconnect());

    const badge = () =>
      this.summaryFor(key, file)
        .then(([text, tone]) => {
          let b = h.querySelector<HTMLElement>(':scope > .pa-daily-badge');
          if (!text) {
            b?.remove();
            return;
          }
          if (!b) b = mk(h, 'span', 'pa-daily-badge');
          if (b.textContent !== text) b.setText(text);
          const cls = `pa-daily-badge ${tone}`;
          if (b.className !== cls) b.className = cls;
        })
        .catch((e) => this.log('summary', e));

    const wait = key === 'budget' ? 0 : 600;
    const bt = window.setTimeout(() => {
      this.whenReady(() => {
        if (h.isConnected) void badge();
      });
    }, wait);
    comp.register(() => window.clearTimeout(bt));

    if (key === 'budget') {
      comp.registerEvent(
        this.app.metadataCache.on('changed', (f) => {
          if (f.path === file.path) void badge();
        }),
      );
    }
  }

  setOpen(
    host: HTMLElement & { _open?: boolean; _anim?: number },
    h: HTMLElement,
    open: boolean,
    animate: boolean,
  ): void {
    if (h.classList.contains('pa-daily-closed') === open) {
      h.classList.toggle('pa-daily-closed', !open);
    }
    const was = host._open === undefined ? true : host._open;
    host._open = open;
    if (host._anim) window.clearTimeout(host._anim);
    const clear = () => {
      host.style.height = '';
      host.style.opacity = '';
      host.style.overflow = '';
      host.style.transition = '';
    };
    const calm =
      this.plugin.settings.animationMode === 'none' ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!animate || calm || was === open) {
      clear();
      host.classList.toggle('pa-daily-hidden', !open);
      return;
    }
    host.style.overflow = 'hidden';
    if (open) {
      host.classList.remove('pa-daily-hidden');
      const to = host.scrollHeight;
      host.style.height = '0px';
      host.style.opacity = '0';
      requestAnimationFrame(() => {
        host.style.transition = 'height .22s ease, opacity .18s ease';
        host.style.height = `${to}px`;
        host.style.opacity = '1';
      });
      host._anim = window.setTimeout(clear, 260);
    } else {
      host.style.height = `${host.offsetHeight}px`;
      requestAnimationFrame(() => {
        host.style.transition = 'height .22s ease, opacity .18s ease';
        host.style.height = '0px';
        host.style.opacity = '0';
      });
      host._anim = window.setTimeout(() => {
        clear();
        host.classList.add('pa-daily-hidden');
      }, 260);
    }
  }

  async summaryFor(key: string, file: TFile): Promise<[string, string]> {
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
      const cfg = this.cfg;
      const spent = parseEntries(await this.app.vault.cachedRead(file))
        .filter((l) => l.category)
        .reduce((t, l) => t + Number(l.amount), 0);
      return [spent ? `${fmtMoney(spent, cfg.currency, cfg.locale)} spent` : 'no entries', 'o'];
    }
    return ['', ''];
  }

  bornAt(f: TFile): number {
    const c = this.app.metadataCache.getFileCache(f)?.frontmatter?.created;
    if (c) {
      const m = moment(String(c), moment.ISO_8601, true);
      if (m.isValid()) return m.valueOf();
    }
    return f.stat.ctime;
  }

  newNotesOn(day: moment.Moment): TFile[] {
    const key = day.format('YYYY-MM-DD');
    if (this.nnCache && this.nnCache.key === key && Date.now() - this.nnCache.t < 20000) {
      return this.nnCache.v;
    }
    const lo = day.clone().startOf('day').valueOf();
    const hi = day.clone().endOf('day').valueOf();
    const excl = this.cfg.newNotesExclude.map((d) => String(d).replace(/\/+$/, ''));
    const v = this.app.vault
      .getMarkdownFiles()
      .filter(
        (f) =>
          f.stat.ctime >= lo - 864e5 &&
          !excl.some((d) => f.path === `${d}.md` || f.path.startsWith(`${d}/`)),
      )
      .map((f) => [f, this.bornAt(f)] as const)
      .filter(([, t]) => t >= lo && t <= hi)
      .sort((a, b) => a[1] - b[1])
      .map(([f]) => f);
    this.nnCache = { key, t: Date.now(), v };
    return v;
  }

  decorateReceipts(el: HTMLElement, ctx: import('obsidian').MarkdownPostProcessorContext): void {
    const ul = el.matches('ul') ? el : el.querySelector('ul');
    if (!ul) return;
    const info = ctx.getSectionInfo(el);
    if (!info) return;
    const all = info.text.split('\n');
    const head = headingAbove(all, info.lineStart);
    const cfg = this.cfg;
    const names = [cfg.headings.spent, cfg.headings.received].map(normHead);
    if (!head || !names.includes(head)) return;

    const rowNos: number[] = [];
    for (let n = info.lineStart; n <= info.lineEnd; n++) {
      if (/^[-*+]\s/.test(all[n] ?? '')) rowNos.push(n);
    }
    const rows = rowNos.map((n) => all[n]);
    const lis = Array.from(ul.children).filter((c): c is HTMLElement => c.tagName === 'LI');
    if (!rows.length || rows.length !== lis.length) return;

    rows.forEach((line, i) => {
      const f: ParsedEntry = {};
      line.replace(/[\[(]([\w-]+)::\s*([^\])]*?)\s*[\])]/g, (_, k: string, v: string) => {
        f[k.toLowerCase()] = v;
        return '';
      });
      if (f.amount === undefined) return;
      const isRecv = head === normHead(cfg.headings.received);
      const li = lis[i];
      li.empty();
      li.classList.add('pa-daily-rcpt', isRecv ? 'is-recv' : 'is-spend');
      this.applyAppearanceClasses(li);

      const iconBox = mk(li, 'span', 'pa-daily-rcpt-ico');
      setIcon(iconBox, isRecv ? 'arrow-down-left' : 'arrow-up-right');

      const body = mk(li, 'div', 'pa-daily-rcpt-body');
      mk(body, 'span', 'pa-daily-rcpt-item', f.item || f.category || f.source || 'Entry');
      mk(body, 'span', 'pa-daily-rcpt-tag', f.category ?? f.source ?? '');

      const amtNum = Number(String(f.amount).replace(/[^0-9.-]/g, ''));
      const amtText = Number.isFinite(amtNum)
        ? `${isRecv ? '+' : '-'}${fmtMoney(amtNum, cfg.currency, cfg.locale)}`
        : f.amount;
      mk(li, 'span', 'pa-daily-rcpt-amt', amtText);

      const editIco = mk(li, 'span', 'pa-daily-rcpt-edit');
      setIcon(editIco, 'pencil');

      const kind = isRecv ? 'Received' : 'Spent';
      li.onclick = () =>
        new DailyEntryModal(this.app, this, ctx.sourcePath, rowNos[i], line, kind).open();
    });
  }

  /* ── Hero Banner + Optional Dock (Reading view) ── */

  ensureAll(): void {
    if (this.plugin.settings.dailyPaused || !this.ready || this.runaway('ensureAll', 40, 3000)) {
      return;
    }
    try {
      for (const [sizer, mo] of this.observers) {
        if (!sizer.isConnected) {
          mo.disconnect();
          this.observers.delete(sizer);
        }
      }
      for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
        const v = leaf.view as unknown as ObsidianViewWithPreview;
        if (!(v instanceof MarkdownView) || v.getMode() !== 'preview' || !v.file) continue;
        const sizer = v.previewMode?.containerEl?.querySelector<HTMLElement>(
          '.markdown-preview-sizer',
        );
        if (!sizer) continue;
        if (!this.observers.has(sizer)) {
          const mo = new MutationObserver(() => this.ensureSoon?.());
          mo.observe(sizer, { childList: true });
          this.observers.set(sizer, mo);
        }
        this.syncHero(sizer, v.file);
        this.syncDock(sizer, v.file);
      }
    } catch (e) {
      this.log('ensureAll', e);
    }
  }

  hasLegacyHero(file: TFile): boolean {
    const c = this.legacyHero.get(file.path);
    if (c && c.mtime === file.stat.mtime) return c.v;
    if (!this.legacyBusy.has(file.path)) {
      this.legacyBusy.add(file.path);
      const mtime = file.stat.mtime;
      this.app.vault
        .cachedRead(file)
        .then((t) => {
          this.legacyHero.set(file.path, {
            mtime,
            v: /DailyUI\.md[\s\S]{0,400}?"hero"/.test(t),
          });
        })
        .catch((e) => this.log('legacy check', e))
        .finally(() => {
          this.legacyBusy.delete(file.path);
          this.ensureSoon?.();
        });
    }
    return c ? c.v : false;
  }

  syncHero(sizer: HTMLElement, file: TFile): void {
    const existing = sizer.querySelector<HTMLElement & { __comp?: HeroSection }>(
      ':scope > .pa-daily-hero-sec',
    );
    const want = this.cfg.showHero && this.isDaily(file) && !this.hasLegacyHero(file);
    if (!want) {
      if (existing) {
        existing.__comp?.unload();
        existing.remove();
      }
      return;
    }
    let sec = existing;
    if (sec && sec.dataset.path !== file.path) {
      sec.__comp?.unload();
      sec.remove();
      sec = null;
    }
    if (!sec) {
      const hero = new HeroSection(this, file);
      hero.load();
      sec = hero.el as HTMLElement & { __comp?: HeroSection };
      sec.__comp = hero;
    }
    this.applyAppearanceClasses(sec);
    const first = Array.from(sizer.children).find(
      (c) =>
        c !== sec &&
        !c.classList.contains('markdown-preview-pusher') &&
        !c.classList.contains('mod-header') &&
        !c.classList.contains('mod-ui'),
    );
    if (sec.parentElement !== sizer || sec.nextElementSibling !== (first || null)) {
      sizer.insertBefore(sec, first || null);
    }
  }

  syncDock(sizer: HTMLElement, file: TFile): void {
    const existing = sizer.querySelector<HTMLElement>(':scope > .pa-daily-dock-wrap');
    const want = this.cfg.showDock && this.isDaily(file);
    if (!want) {
      existing?.remove();
      return;
    }
    let wrap = existing;
    if (!wrap) {
      wrap = sizer.createDiv({ cls: 'pa-daily-dock-wrap' });
      const dock = mk(wrap, 'div', 'pa-daily-dock');
      const items: Array<{
        id: string;
        label: string;
        icon: string;
        onTap: (newLeaf: boolean) => void;
      }> = [
        {
          id: 'nursing',
          label: 'Nursing',
          icon: 'stethoscope',
          onTap: (nl) =>
            void openNoteInVault(
              this.app,
              this.plugin.settings.dockLinks?.nursing || '00 - Hub/Home.md',
              nl,
            ),
        },
        {
          id: 'tasks',
          label: 'Tasks',
          icon: 'check-square',
          onTap: (nl) =>
            void openOrCreateTasksNoteInVault(
              this.app,
              this.plugin.settings.dockLinks?.tasks || '00 - Hub/Tasks.md',
              nl,
            ),
        },
        {
          id: 'hobby',
          label: 'Hobby',
          icon: 'gamepad-2',
          onTap: (nl) =>
            void openOrCreateHobbyNoteInVault(
              this.app,
              this.plugin.settings.dockLinks?.hobby || '00 - Hub/Hobby.md',
              nl,
            ),
        },
        {
          id: 'budget',
          label: 'Budget',
          icon: 'wallet',
          onTap: (nl) =>
            void openOrCreateBudgetNoteInVault(
              this.app,
              this.plugin.settings.dockLinks?.budget || '00 - Hub/Budget.md',
              nl,
            ),
        },
      ];
      for (const item of items) {
        const btn = mk(dock, 'button', 'pa-daily-dock-btn');
        btn.type = 'button';
        btn.setAttribute('aria-label', item.label);
        const ico = mk(btn, 'span', 'pa-daily-dock-ico');
        setIcon(ico, item.icon);
        mk(btn, 'span', 'pa-daily-dock-lbl', item.label);
        btn.onclick = (e) => item.onTap(e.metaKey || e.ctrlKey);
      }
    }
    this.applyAppearanceClasses(wrap);
    if (sizer.lastElementChild !== wrap) sizer.appendChild(wrap);
  }

  /* ── Shared vault utilities ── */

  firstEmbed(file: TFile): TFile | null {
    for (const e of this.app.metadataCache.getFileCache(file)?.embeds ?? []) {
      const f = this.app.metadataCache.getFirstLinkpathDest(e.link.split('#')[0], file.path);
      if (f && /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(f.path)) return f;
    }
    return null;
  }

  imgOf(file: TFile, st: Record<string, unknown>): TFile | null {
    if (st.image) {
      const link = String(st.image)
        .replace(/^\[\[|\]\]$/g, '')
        .split('|')[0];
      const f = this.app.metadataCache.getFirstLinkpathDest(link, file.path);
      if (f && /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(f.path)) return f;
    }
    return this.firstEmbed(file);
  }

  ic(parent: HTMLElement, name: string | undefined, component: Component, sourcePath: string): HTMLElement {
    const w = mk(parent, 'span', 'pa-daily-ico');
    if (!name) return w;
    const hit = this.iconCache.get(name);
    if (hit) {
      w.innerHTML = hit;
      return w;
    }
    try {
      const internal = this.app as unknown as InternalApp;
      const svg = internal.plugins?.plugins?.['obsidian-icon-folder']?.api?.getIconByName?.(name)?.svgElement;
      if (typeof svg === 'string' && svg.includes('<svg')) {
        this.iconCache.set(name, svg);
        w.innerHTML = svg;
        return w;
      }
    } catch {
      // fall through to Lucide
    }
    if (/^Li[A-Z]/.test(name)) {
      const slug = name
        .slice(2)
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .toLowerCase();
      setIcon(w, slug);
      if (w.firstChild) {
        this.iconCache.set(name, w.innerHTML);
        return w;
      }
    }
    const s = w.createSpan();
    MarkdownRenderer.render(this.app, `:${name}:`, s, sourcePath || '', component).catch(() => {});
    window.setTimeout(() => {
      if (/^\s*:\w+:\s*$/.test(s.textContent || '')) s.remove();
    }, 2500);
    return w;
  }

  dailyFiles(): TFile[] {
    const base = `${this.dailyFolder}/`;
    return this.app.vault.getMarkdownFiles().filter((f) => f.path.startsWith(base));
  }

  pastEvents(): string[] {
    const fq: Record<string, number> = {};
    for (const f of this.dailyFiles()) {
      const e = this.app.metadataCache.getFileCache(f)?.frontmatter?.event;
      if (e) {
        const key = String(e).trim();
        if (key) fq[key] = (fq[key] || 0) + 1;
      }
    }
    return Object.keys(fq)
      .sort((a, b) => fq[b] - fq[a])
      .slice(0, 5);
  }

  pastSources(): Promise<string[]> {
    return this.memoize('sources', 600000, async () => {
      const cutoff = moment().subtract(90, 'days').format('YYYY-MM-DD');
      const fq: Record<string, number> = {};
      for (const f of this.dailyFiles()) {
        if (f.basename < cutoff) continue;
        for (const e of parseEntries(await this.app.vault.cachedRead(f))) {
          if (e.source) fq[e.source] = (fq[e.source] || 0) + 1;
        }
      }
      return Object.keys(fq)
        .sort((a, b) => fq[b] - fq[a])
        .slice(0, 5);
    });
  }

  completedOn(day: moment.Moment): Promise<Array<{ text: string; path: string }>> {
    const key = day.format('YYYY-MM-DD');
    const ttl = key === moment().format('YYYY-MM-DD') ? 30000 : 600000;
    return this.memoize(`done-${key}`, ttl, async () => {
      const started = performance.now();
      const t0 = day.clone().startOf('day').valueOf();
      const out: Array<{ text: string; path: string }> = [];
      let slice = performance.now();
      for (const f of this.app.vault.getMarkdownFiles()) {
        if (f.stat.mtime < t0) continue;
        const items = (this.app.metadataCache.getFileCache(f)?.listItems || []).filter(
          (li) => li.task === 'x' || li.task === 'X',
        );
        if (!items.length) continue;
        const lines = (await this.app.vault.cachedRead(f)).split('\n');
        for (const li of items) {
          const m = (lines[li.position.start.line] || '')
            .replace(/\r$/, '')
            .match(/\[[xX]\]\s?(.*)$/);
          if (!m) continue;
          const cm =
            m[1].match(/✅\uFE0F?\s*(\d{4}-\d{2}-\d{2})/u) ||
            m[1].match(/[\[(]completion::\s*(\d{4}-\d{2}-\d{2})/i);
          if (cm && cm[1] === key) out.push({ text: m[1], path: f.path });
        }
        if (performance.now() - slice > 12) {
          await new Promise((r) => window.setTimeout(r, 0));
          slice = performance.now();
        }
      }
      this.notePerf(`tasks scan ${key}`, performance.now() - started);
      return out;
    });
  }

  customItems(st: Record<string, unknown>, onlyChips: boolean): Array<[string | undefined, string]> {
    const out: Array<[string | undefined, string]> = [];
    for (const f of this.cfg.customFields) {
      if (onlyChips && !f.chip) continue;
      const v = st[f.key];
      if (v === undefined || v === null || v === '' || v === false) continue;
      if (f.type === 'choice') {
        out.push([(f.options || {})[String(v)] || f.icon, String(v)]);
      } else if (f.type === 'number') {
        out.push([f.icon, `${v}${f.unit ? ` ${f.unit}` : ''}`]);
      } else if (f.type === 'toggle') {
        out.push([f.icon, f.label || f.key]);
      } else {
        out.push([f.icon, String(v)]);
      }
    }
    return out;
  }

  checkinItems(st: Record<string, unknown>): Array<[string | undefined, string]> {
    const c = this.cfg;
    const out: Array<[string | undefined, string]> = [];
    if (st.day_type) out.push([c.dayType[String(st.day_type)], String(st.day_type)]);
    if (st.event) out.push([UI_ICONS.event, String(st.event)]);
    if (st.mood) out.push([c.mood[String(st.mood)], String(st.mood)]);
    if (st.energy) out.push([c.energy[String(st.energy)], String(st.energy)]);
    if (st.weather) out.push([c.weather[String(st.weather)], String(st.weather)]);
    if (st.sleep_hours !== undefined && st.sleep_hours !== null && st.sleep_hours !== '') {
      out.push([UI_ICONS.sleep, `${st.sleep_hours}h`]);
    }
    if (st.location) {
      out.push([c.location[String(st.location)] || UI_ICONS.pin, String(st.location)]);
    }
    return out.concat(this.customItems(st, false));
  }

  dailyList(): TFile[] {
    if (!this.dayList) {
      this.dayList = this.dailyFiles()
        .filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.basename))
        .sort((a, b) => (a.basename < b.basename ? -1 : 1));
    }
    return this.dayList;
  }

  neighbor(file: TFile, dir: -1 | 1): TFile | null {
    const list = this.dailyList();
    if (dir < 0) return list.filter((f) => f.basename < file.basename).pop() ?? null;
    return list.find((f) => f.basename > file.basename) ?? null;
  }

  async openDay(f: TFile | null): Promise<void> {
    if (f) await this.app.workspace.getLeaf(false).openFile(f, { state: { mode: 'preview' } });
  }

  async goToday(): Promise<void> {
    const path = normalizePath(`${this.dailyFolder}/${moment().format('YYYY-MM-DD')}.md`);
    let f = this.app.vault.getAbstractFileByPath(path);
    if (!(f instanceof TFile)) {
      const internal = this.app as unknown as InternalApp;
      if (!internal.commands?.executeCommandById?.('daily-notes')) {
        new Notice('Turn on the core Daily notes plugin to create today\'s note.');
        return;
      }
      for (let i = 0; i < 10 && !(f instanceof TFile); i++) {
        await new Promise((r) => window.setTimeout(r, 300));
        f = this.app.vault.getAbstractFileByPath(path);
      }
    }
    if (f instanceof TFile) await this.openDay(f);
  }

  openTracker(file: TFile): void {
    new DailyTrackerModal(this.app, this, file).open();
  }

  async insertPrompt(file: TFile, prompt: string): Promise<void> {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) return;
    try {
      const isHighlight = /highlight/i.test(cleanPrompt);
      await this.app.vault.process(file, (content) => {
        if (isHighlight) {
          const calloutMatch = content.match(/^(\s*>\s*\[![^\]]+\][^\n]*\n)(?:\s*>[^\n]*\n?)*/m);
          if (calloutMatch && calloutMatch.index !== undefined) {
            const start = calloutMatch.index;
            const existing = calloutMatch[0];
            if (/what mattered most today\?/i.test(existing)) {
              const headerLine = calloutMatch[1];
              return (
                content.slice(0, start) +
                `${headerLine}> **${cleanPrompt}:** \n` +
                content.slice(start + existing.length)
              );
            }
            const nextText = existing.endsWith('\n')
              ? `${existing}> **${cleanPrompt}:** \n`
              : `${existing}\n> **${cleanPrompt}:** \n`;
            return content.slice(0, start) + nextText + content.slice(start + existing.length);
          }
        }
        const line = `- **${cleanPrompt}** `;
        const logHeading = /^##\s+Log\b.*$/im.exec(content);
        if (logHeading && logHeading.index !== undefined) {
          const afterHead = logHeading.index + logHeading[0].length;
          const rest = content.slice(afterHead);
          const nextHeadingIdx = rest.search(/\n##\s+/);
          const insertPos = nextHeadingIdx === -1 ? content.length : afterHead + nextHeadingIdx;
          const prefix = content.slice(0, insertPos).replace(/\n-\s*$/, '').replace(/\s*$/, '');
          const suffix = content.slice(insertPos);
          return `${prefix}\n${line}\n${suffix.startsWith('\n') ? suffix : `\n${suffix}`}`;
        }
        const firstSectionIdx = content.search(/\n##\s+(Tasks|New notes|Budget)\b/i);
        if (firstSectionIdx !== -1) {
          const before = content.slice(0, firstSectionIdx).replace(/\s*$/, '');
          const after = content.slice(firstSectionIdx);
          return `${before}\n\n## Log\n${line}\n${after}`;
        }
        return `${content.replace(/\s*$/, '')}\n\n## Log\n${line}\n`;
      });
      new Notice(`Added "${cleanPrompt}" to note — switch to Editing to write.`);
    } catch (e) {
      this.log('insert prompt', e);
      new Notice('Could not insert prompt.');
    }
  }

  openInReading(file: TFile): void {
    if (!this.ready) {
      this.whenReady(() => this.openInReading(file));
      return;
    }
    try {
      if (this.plugin.settings.dailyPaused || !this.cfg.readingOnOpen || !this.isDaily(file)) {
        return;
      }
      const leaf = this.app.workspace.getMostRecentLeaf?.();
      if (!leaf) return;
      const v = leaf.view;
      if (!(v instanceof MarkdownView) || !v.file || v.file.path !== file.path) return;
      if (this.leafSeen.get(leaf) === file.path) return;
      this.leafSeen.set(leaf, file.path);
      if (v.getMode() !== 'preview') {
        v.setState({ ...v.getState(), mode: 'preview' }, { history: false }).catch((e) =>
          this.log('open in reading', e),
        );
      }
    } catch (e) {
      this.log('open in reading', e);
    }
  }

  /* ── Diagnostics & Legacy Cleanup ── */

  diagnose(): DiagnosticRow[] {
    const rows: DiagnosticRow[] = [];
    const add = (label: string, ok: boolean | null, detail: string) =>
      rows.push({ label, ok, detail });
    const cfg = this.cfg;
    add(
      'Features on',
      null,
      `hero:${cfg.showHero} · tracker:${cfg.showTracker} · tasks:${cfg.showTasks} · notes:${cfg.showNewNotes} · budget:${cfg.showBudget} · receipts:${cfg.showReceipts} · dock:${cfg.showDock}`,
    );
    add(
      'Safe mode',
      !this.plugin.settings.dailyPaused,
      this.plugin.settings.dailyPaused ? 'PAUSED. Run "Daily Notes: Resume UI".' : 'Off',
    );
    add('Startup finished', this.ready, this.ready ? 'Yes' : 'Still in 2.5s grace period');
    add(
      'Runtime',
      true,
      `v${this.plugin.manifest.version} · ${Platform.isMobile ? 'mobile' : 'desktop'}`,
    );
    const file = this.app.workspace.getActiveFile();
    const view = this.app.workspace.getActiveViewOfType(MarkdownView) as unknown as ObsidianViewWithPreview | null;
    if (!file) {
      add('Open note', null, 'No note is open. Open a daily note, then re-run.');
    } else {
      const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
      const daily = this.isDaily(file);
      add(
        'Counts as a daily note',
        daily,
        daily
          ? file.path
          : `cssclasses must include "daily" (found: ${JSON.stringify(fm ? (fm.cssclasses ?? fm.cssclass ?? null) : null)})`,
      );
      const mode = view?.getMode();
      add(
        'Reading view',
        mode === 'preview',
        mode === 'preview' ? 'Yes' : `Mode is "${mode}". Daily UI renders in Reading view.`,
      );
      const root = view?.previewMode?.containerEl;
      add(
        'Banner on the page',
        Boolean(root?.querySelector('.pa-daily-hero-sec')),
        root?.querySelector('.pa-daily-hero-sec') ? 'Drawn' : 'Not on the page',
      );
      add(
        'Widgets / receipt rows',
        null,
        `${root ? root.querySelectorAll('.pa-daily-wh').length : 0} widgets · ${root ? root.querySelectorAll('.pa-daily-rcpt').length : 0} receipt rows`,
      );
      const leg = this.legacyHero.get(file.path);
      add(
        'Old DailyUI.md block',
        leg ? !leg.v : null,
        leg ? (leg.v ? 'Found — run "Daily Notes: Clean up old DailyUI blocks".' : 'None') : 'Not checked yet',
      );
    }
    add('Vault scripts required', true, 'None — all config lives inside Pocket Arcade · Hub.');
    const oldDailyUiPlugin = (this.app as unknown as InternalApp).plugins?.plugins?.['daily-ui'];
    add(
      'Standalone daily-ui plugin',
      !oldDailyUiPlugin,
      oldDailyUiPlugin
        ? 'Still enabled — disable the old daily-ui plugin to avoid duplicate banners.'
        : 'Disabled / not installed',
    );
    add(
      'Vault size',
      null,
      `${this.app.vault.getMarkdownFiles().length} notes · ${this.dailyList().length} dated daily notes`,
    );
    add(
      'Slow work (>40 ms)',
      this.perf.length === 0 ? true : null,
      this.perf.length
        ? this.perf
            .slice(0, 6)
            .map((p) => `${p.ms} ms ${p.label} (${p.at})`)
            .join('\n')
        : 'None this session',
    );
    add(
      'Errors this session',
      this.errors.length === 0 ? true : false,
      this.errors.length
        ? `${this.errors.length}. Newest: ${this.errors[0].where}: ${this.errors[0].msg.split('\n')[0]}`
        : 'None',
    );
    return rows;
  }

  private async backupDir(): Promise<string> {
    const adapter = this.app.vault.adapter;
    const baseDir = this.plugin.manifest.dir || `.obsidian/plugins/${this.plugin.manifest.id}`;
    const dir = `${baseDir}/backup`;
    if (!(await adapter.exists(dir))) await adapter.mkdir(dir);
    return dir;
  }

  migrateText(text: string): { text: string; removed: number; heads: number } {
    const a = stripLegacyWrappers(text, ALL_LEGACY_MODES);
    const b = dropEmptyHeading(a.text, this.cfg.headings.tracker);
    const c = dropEmptyHeading(b.text, this.cfg.headings.gratitude);
    return { text: c.text, removed: a.removed, heads: b.removed + c.removed };
  }

  async cleanupActiveNote(): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (!file) {
      new Notice('Open a daily note first.');
      return;
    }
    const original = await this.app.vault.read(file);
    const r = this.migrateText(original);
    if (!r.removed && !r.heads) {
      new Notice('No old DailyUI blocks found in this note.');
      return;
    }
    try {
      const dir = await this.backupDir();
      await this.app.vault.adapter.write(
        `${dir}/${file.basename}-${moment().format('YYYYMMDD-HHmmss')}.md`,
        original,
      );
    } catch (e) {
      this.log('backup', e);
      new Notice('Could not write backup, so nothing was changed.');
      return;
    }
    await this.app.vault.modify(file, r.text);
    this.legacyHero.delete(file.path);
    new Notice(`Cleaned ${r.removed} old block(s) and ${r.heads} empty heading(s). Backup saved.`);
    this.rerenderPreviews();
  }

  openDiagModal(): void {
    new DailyDiagModal(this.app, this).open();
  }

  openLogModal(): void {
    new DailyLogModal(this.app, this).open();
  }
}

/* ───────────── Hero Section ───────────── */

class HeroSection extends Component {
  private p: DailyNoteUiEngine;
  private file: TFile;
  private st: Record<string, unknown> = {};
  private root: HTMLElement | null = null;
  private raf = 0;
  el: HTMLElement;

  constructor(plugin: DailyNoteUiEngine, file: TFile) {
    super();
    this.p = plugin;
    this.file = file;
    this.el = createDiv({ cls: 'pa-daily-hero-sec', attr: { 'data-path': file.path } });
    this.p.applyAppearanceClasses(this.el);
  }

  onload(): void {
    const { app } = this.p;
    this.st = { ...(app.metadataCache.getFileCache(this.file)?.frontmatter ?? {}) };
    this.root = this.el.createDiv({ cls: 'pa-daily-hero-root' });
    this.draw();

    const onSet = (e: Event) => {
      const detail = (e as CustomEvent<{ path: string; k: string; v: unknown }>).detail;
      if (detail.path !== this.file.path) return;
      this.st[detail.k] = detail.v;
      this.drawSoon();
    };
    this.p.bus.addEventListener('set', onSet);
    this.register(() => this.p.bus.removeEventListener('set', onSet));
    this.register(() => cancelAnimationFrame(this.raf));

    this.registerEvent(
      app.metadataCache.on('changed', (f) => {
        if (f.path !== this.file.path) return;
        this.st = { ...(app.metadataCache.getFileCache(f)?.frontmatter ?? {}) };
        this.drawSoon();
      }),
    );

    // Sync first inline embed image into `image` frontmatter once
    if (!this.st.image && !this.p.imageSynced.has(this.file.path)) {
      const f = this.p.firstEmbed(this.file);
      if (f) {
        this.p.imageSynced.add(this.file.path);
        this.st.image = f.name;
        app.fileManager
          .processFrontMatter(this.file, (x) => {
            x.image = f.name;
          })
          .catch((e) => this.p.log('image property', e));
        this.draw();
      }
    }

    let tries = 0;
    const id = window.setInterval(() => {
      this.hideSrc();
      if (++tries > 20) window.clearInterval(id);
    }, 300);
    this.registerInterval(id);
    this.hideSrc();
  }

  drawSoon(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      if (this.root?.isConnected) this.draw();
    });
  }

  hideSrc(): void {
    const f = this.p.imgOf(this.file, this.st);
    if (!f) return;
    this.el
      .closest('.markdown-preview-view')
      ?.querySelectorAll('.image-embed')
      .forEach((e) => {
        const l = (e.getAttribute('src') || '').split('|')[0].split('#')[0];
        const t = l ? this.p.app.metadataCache.getFirstLinkpathDest(l, this.file.path) : null;
        if (t && t.path === f.path && !e.closest('.pa-daily-hero-root')) {
          e.classList.add('d-img-src');
        }
      });
  }

  draw(): void {
    if (!this.root) return;
    const { p, st, file } = this;
    const cfg = p.cfg;
    this.root.empty();
    const m = moment(file.basename, 'YYYY-MM-DD', true);
    const day = m.isValid() ? m : null;
    const img = p.imgOf(file, st);

    const isToday = Boolean(day && day.isSame(moment(), 'day'));
    const todBand = cfg.timeOfDayTint ? getTimeOfDayBand() : null;
    const todClass = todBand ? ` is-tod-${todBand}` : '';
    const hero = mk(this.root, 'div', `pa-daily-hero${img ? ' has-img' : ''}${todClass}`);
    if (img) {
      const bg = mk(hero, 'div', 'pa-daily-hero-bg');
      bg.style.backgroundImage = `url("${p.app.vault.getResourcePath(img)}")`;
      mk(hero, 'div', 'pa-daily-hero-scrim');
    } else {
      if (todBand) mk(hero, 'div', 'pa-daily-hero-tod');
      mk(hero, 'div', 'pa-daily-hero-halftone');
    }

    const headRow = mk(hero, 'div', 'pa-daily-hero-top');
    const titleWrap = mk(headRow, 'div', 'pa-daily-hero-titles');
    const kickerParts = day
      ? [`Week ${day.isoWeek()}`, file.basename, ...(isToday && todBand ? [getTimeOfDayLabel(todBand)] : [])]
      : ['Daily note'];
    mk(titleWrap, 'div', 'pa-daily-kicker', kickerParts.join(' · '));
    mk(titleWrap, 'div', 'pa-daily-title', day ? day.format('dddd') : file.basename);
    mk(titleWrap, 'div', 'pa-daily-date', day ? day.format('MMMM D, YYYY') : '');

    // Keycap / frosted nav cluster
    const nav = mk(headRow, 'div', 'pa-daily-nav');
    const isEmpty = p.checkinItems(st).length === 0;
    const ci = mk(nav, 'button', `pa-daily-nav-btn pa-daily-nav-main${isEmpty ? ' todo' : ''}`);
    ci.type = 'button';
    ci.setAttribute('aria-label', 'Check in');
    setIcon(ci, 'sliders-horizontal');
    mk(ci, 'span', 'pa-daily-nav-lbl', 'Check in');
    ci.onclick = () => p.openTracker(file);

    const prev = p.neighbor(file, -1);
    const next = p.neighbor(file, 1);

    const makeNavBtn = (icon: string, label: string, enabled: boolean, go: () => void) => {
      const b = mk(nav, 'button', `pa-daily-nav-btn${enabled ? '' : ' off'}`);
      b.type = 'button';
      b.disabled = !enabled;
      b.setAttribute('aria-label', label);
      setIcon(b, icon);
      if (label === 'Today') mk(b, 'span', 'pa-daily-nav-lbl', label);
      if (enabled) b.onclick = go;
    };

    makeNavBtn('chevron-left', 'Previous day', Boolean(prev), () => void p.openDay(prev));
    if (!isToday) {
      makeNavBtn('calendar-check', 'Today', true, () => void p.goToday());
    }
    makeNavBtn('chevron-right', 'Next day', Boolean(next), () => void p.openDay(next));

    // Clean check-in summary strip (clickable triggers)
    const chips = mk(hero, 'div', 'pa-daily-chips');
    const items = p.checkinItems(st);
    if (items.length) {
      const chip = (icon: string | undefined, text: string) => {
        const c = mk(chips, 'button', 'pa-daily-chip');
        c.type = 'button';
        p.ic(c, icon, this, file.path);
        mk(c, 'span', '', text);
        c.onclick = () => p.openTracker(file);
      };
      if (st.day_type) chip(cfg.dayType[String(st.day_type)], String(st.day_type));
      if (st.event) chip(UI_ICONS.event, String(st.event));
      if (st.mood) chip(cfg.mood[String(st.mood)], String(st.mood));
      if (st.energy) chip(cfg.energy[String(st.energy)], String(st.energy));
      if (st.weather) chip(cfg.weather[String(st.weather)], String(st.weather));
      if (st.sleep_hours !== undefined && st.sleep_hours !== null && st.sleep_hours !== '') {
        chip(UI_ICONS.sleep, `${st.sleep_hours}h`);
      }
      if (st.location) chip(cfg.location[String(st.location)] || UI_ICONS.pin, String(st.location));
      for (const [icon, text] of p.customItems(st, true)) chip(icon, text);
    } else {
      const emptyBtn = mk(chips, 'button', 'pa-daily-chip is-empty');
      emptyBtn.type = 'button';
      setIcon(emptyBtn, 'plus');
      mk(emptyBtn, 'span', '', 'Tap to check in');
      emptyBtn.onclick = () => p.openTracker(file);
    }

    // One-tap Gratitude & Highlight prompt starters (keeps native Markdown front and center)
    if (cfg.quickPrompts && cfg.quickPrompts.length > 0) {
      const promptBar = mk(this.root, 'div', 'pa-daily-prompts');
      mk(promptBar, 'span', 'pa-daily-prompts-lbl', 'Quick write');
      for (const prompt of cfg.quickPrompts) {
        const pb = mk(promptBar, 'button', 'pa-daily-prompt-btn');
        pb.type = 'button';
        setIcon(pb, /grateful/i.test(prompt) ? 'heart' : /highlight/i.test(prompt) ? 'sparkles' : 'pen-line');
        mk(pb, 'span', '', prompt);
        pb.onclick = () => {
          pb.classList.add('is-flash');
          window.setTimeout(() => pb.classList.remove('is-flash'), 450);
          void p.insertPrompt(file, prompt);
        };
      }
    }
  }
}

/* ───────────── Lazy Widget Base ───────────── */

class LazyWidget extends MarkdownRenderChild {
  protected p: DailyNoteUiEngine;
  protected file: TFile;

  constructor(plugin: DailyNoteUiEngine, el: HTMLElement, file: TFile) {
    super(el);
    this.p = plugin;
    this.file = file;
  }

  onload(): void {
    if (!this.p.ready) {
      this.p.whenReady(() => {
        if (this.containerEl.isConnected) this.onload();
      });
      return;
    }
    const el = this.containerEl;
    if (typeof IntersectionObserver === 'undefined') {
      this.build();
      return;
    }
    el.classList.add('pa-daily-lazy');
    el.style.minHeight = '44px';
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        el.classList.remove('pa-daily-lazy');
        el.style.minHeight = '';
        this.build();
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    this.register(() => io.disconnect());
  }

  build(): void {}
}

/* ───────────── Tracker Widget (Optional) ───────────── */

class DailyTrackerWidget extends LazyWidget {
  private st: Record<string, unknown> = {};
  private root: HTMLElement | null = null;
  private lastSet = 0;

  build(): void {
    this.st = { ...(this.p.app.metadataCache.getFileCache(this.file)?.frontmatter ?? {}) };
    this.root = this.containerEl.createDiv({ cls: 'pa-daily-tracker-root' });
    this.draw();

    const onSet = (e: Event) => {
      const detail = (e as CustomEvent<{ path: string; k: string; v: unknown }>).detail;
      if (detail.path !== this.file.path) return;
      this.st[detail.k] = detail.v;
      this.lastSet = Date.now();
      this.draw();
    };
    this.p.bus.addEventListener('set', onSet);
    this.register(() => this.p.bus.removeEventListener('set', onSet));

    this.registerEvent(
      this.p.app.metadataCache.on('changed', (f) => {
        if (f.path !== this.file.path || Date.now() - this.lastSet < 1500) return;
        this.st = { ...(this.p.app.metadataCache.getFileCache(f)?.frontmatter ?? {}) };
        this.draw();
      }),
    );
  }

  draw(): void {
    if (!this.root) return;
    this.root.empty();
    const card = mk(this.root, 'div', 'pa-daily-card pa-daily-sum');
    const row = mk(card, 'div', 'pa-daily-sumrow');
    const items = this.p.checkinItems(this.st);
    for (const [icon, text] of items) {
      const c = mk(row, 'span', 'pa-daily-opt on');
      this.p.ic(c, icon, this, this.file.path);
      mk(c, 'span', '', text);
    }
    if (!items.length) mk(row, 'span', 'pa-daily-muted', 'Not checked in yet.');
    const btn = mk(card, 'button', 'pa-daily-go', items.length ? 'Edit check-in' : 'Check in');
    btn.type = 'button';
    btn.onclick = () => this.p.openTracker(this.file);
  }
}

/* ───────────── Tasks Widget ───────────── */

class DailyTasksWidget extends LazyWidget {
  async build(): Promise<void> {
    const { p, file } = this;
    const root = this.containerEl.createDiv({ cls: 'pa-daily-tasks-root' });
    const card = mk(root, 'div', 'pa-daily-card pa-daily-tasks');
    mk(card, 'div', 'pa-daily-muted', 'Scanning completed tasks…');
    const day = moment(file.basename, 'YYYY-MM-DD', true);
    let tasks: Array<{ text: string; path: string }> = [];
    try {
      if (day.isValid()) tasks = await p.completedOn(day);
    } catch (e) {
      p.log('tasks', e);
    }
    if (!card.isConnected) return;
    card.empty();
    mk(
      card,
      'div',
      'pa-daily-count',
      tasks.length ? `${tasks.length} completed on ${file.basename}` : 'Nothing completed yet today.',
    );
    for (const t of tasks) {
      const { text, tags } = tidyTask(t.text);
      const r = mk(card, 'button', 'pa-daily-task');
      r.type = 'button';
      p.ic(mk(r, 'span', 'pa-daily-tick'), UI_ICONS.check, this, file.path);
      const body = mk(r, 'span', 'pa-daily-task-body');
      mk(body, 'span', 'pa-daily-task-text', text);
      mk(body, 'span', 'pa-daily-task-src', t.path.split('/').pop()?.replace(/\.md$/, '') || '');
      if (tags.length) {
        const tg = mk(r, 'span', 'pa-daily-tags');
        tags.slice(0, 2).forEach((g) => mk(tg, 'span', 'pa-daily-tag', g));
      }
      r.onclick = (e) => void p.app.workspace.openLinkText(t.path, file.path, e.ctrlKey || e.metaKey);
    }
  }
}

/* ───────────── New Notes Widget ───────────── */

class DailyNewNotesWidget extends LazyWidget {
  build(): void {
    const { p, file } = this;
    const day = moment(file.basename, 'YYYY-MM-DD', true);
    const notes = day.isValid() ? p.newNotesOn(day) : [];
    const root = this.containerEl.createDiv({ cls: 'pa-daily-notes-root' });
    if (!notes.length) {
      mk(root, 'div', 'pa-daily-empty', 'No new notes created today.');
      return;
    }
    const rail = mk(root, 'div', 'pa-daily-rail');
    notes.forEach((f, i) => {
      const c = mk(rail, 'button', `pa-daily-folder ${i % 2 ? 'is-teal' : 'is-terra'}`);
      c.type = 'button';
      mk(c, 'span', 'pa-daily-folder-tab', f.parent?.name || 'Vault');
      mk(c, 'span', 'pa-daily-folder-name', f.basename);
      mk(c, 'span', 'pa-daily-folder-meta', moment(p.bornAt(f)).format('h:mm a'));
      c.onclick = (e) => void p.app.workspace.openLinkText(f.path, file.path, e.ctrlKey || e.metaKey);
    });
  }
}

/* ───────────── Budget Widget ───────────── */

class DailyBudgetWidget extends LazyWidget {
  private kind: 'Spent' | 'Received' = 'Spent';
  private cat = 'food';
  private past: string[] = [];
  private pastLoaded = false;
  private spent = 0;
  private got = 0;
  private byCat: Record<string, number> = {};
  private root: HTMLElement | null = null;
  private wallet: HTMLElement | null = null;
  private card: HTMLDetailsElement | null = null;
  private opts: HTMLElement | null = null;
  private src: HTMLInputElement | null = null;
  private rt = 0;

  async build(): Promise<void> {
    const cats = Object.keys(this.p.cfg.categories);
    this.cat = cats[0] || 'food';
    await this.recompute();

    this.root = this.containerEl.createDiv({ cls: 'pa-daily-money-root' });
    this.wallet = mk(this.root, 'div', 'pa-daily-wallet');
    this.drawWallet();
    this.buildAdd();

    this.card?.addEventListener('toggle', () => {
      if (this.card?.open && !this.pastLoaded) {
        this.pastLoaded = true;
        this.p
          .pastSources()
          .then((list) => {
            this.past = list;
            if (this.kind === 'Received') this.drawOpts();
          })
          .catch((e) => this.p.log('sources', e));
      }
    });

    this.registerEvent(
      this.p.app.metadataCache.on('changed', (f) => {
        if (f.path === this.file.path) this.refreshSoon();
      }),
    );
    this.register(() => window.clearTimeout(this.rt));
  }

  private async recompute(): Promise<void> {
    const items = parseEntries(await this.p.app.vault.cachedRead(this.file));
    const spentItems = items.filter((l) => l.category);
    this.spent = spentItems.reduce((t, l) => t + Number(l.amount), 0);
    this.got = items.filter((l) => l.source).reduce((t, l) => t + Number(l.amount), 0);
    this.byCat = {};
    spentItems.forEach((l) => {
      const c = String(l.category).toLowerCase();
      this.byCat[c] = (this.byCat[c] || 0) + Number(l.amount);
    });
  }

  private refreshSoon(): void {
    window.clearTimeout(this.rt);
    this.rt = window.setTimeout(async () => {
      try {
        await this.recompute();
        this.drawWallet();
      } catch (e) {
        this.p.log('wallet refresh', e);
      }
    }, 350);
  }

  private money(n: number): string {
    return fmtMoney(n, this.p.cfg.currency, this.p.cfg.locale);
  }

  private drawWallet(): void {
    if (!this.wallet) return;
    const w = this.wallet;
    w.empty();
    const top = mk(w, 'div', 'pa-daily-w-top');
    const main = mk(top, 'div', 'pa-daily-w-main');
    mk(main, 'div', 'pa-daily-kicker-sm', 'Spent today');
    mk(main, 'div', 'pa-daily-w-big', this.money(this.spent));

    const side = mk(top, 'div', 'pa-daily-w-side');
    const stat = (label: string, val: string, cls: string) => {
      const s = mk(side, 'div', 'pa-daily-w-stat');
      mk(s, 'span', '', label);
      mk(s, 'b', cls, val);
    };
    stat('Received', this.money(this.got), 'is-in');
    stat('Net', this.money(this.got - this.spent), this.got - this.spent >= 0 ? 'is-in' : 'is-out');

    const cats = Object.entries(this.byCat)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    if (!cats.length) return;
    const bar = mk(w, 'div', 'pa-daily-seg');
    cats.forEach(([, v], i) => {
      const s = mk(bar, 'div', i % 2 ? 'is-teal' : 'is-terra');
      s.style.flexGrow = String(v);
      s.style.opacity = String(Math.max(0.55, 1 - i * 0.1));
    });
    const leg = mk(w, 'div', 'pa-daily-legs');
    cats.forEach(([c, v], i) => {
      const g = mk(leg, 'div', 'pa-daily-leg');
      mk(g, 'i', i % 2 ? 'is-teal' : 'is-terra');
      mk(g, 'span', '', `${c} ${this.money(v)}`);
    });
  }

  private drawOpts(): void {
    if (!this.opts) return;
    this.opts.empty();
    const cfg = this.p.cfg;
    if (this.kind === 'Spent') {
      for (const c of Object.keys(cfg.categories)) {
        const b = mk(this.opts, 'button', `pa-daily-opt${c === this.cat ? ' on' : ''}`);
        b.type = 'button';
        this.p.ic(b, cfg.categories[c], this, this.file.path);
        mk(b, 'span', '', c);
        b.onclick = () => {
          this.cat = c;
          this.drawOpts();
        };
      }
    } else {
      for (const s of this.past) {
        const b = mk(this.opts, 'button', 'pa-daily-opt', s);
        b.type = 'button';
        b.onclick = () => {
          if (this.src) this.src.value = s;
        };
      }
    }
  }

  private buildAdd(): void {
    if (!this.root) return;
    const { p, file } = this;
    const cfg = p.cfg;
    const card = mk(this.root, 'details', 'pa-daily-add');
    this.card = card;
    const sm = mk(card, 'summary', 'pa-daily-add-sum');
    setIcon(mk(sm, 'span', 'pa-daily-ico'), 'plus');
    mk(sm, 'span', '', 'Add entry');

    const body = mk(card, 'div', 'pa-daily-add-body');
    const tabs = mk(body, 'div', 'pa-daily-tabs');
    const tS = mk(tabs, 'button', 'pa-daily-tab on');
    tS.type = 'button';
    p.ic(tS, UI_ICONS.spent, this, file.path);
    mk(tS, 'span', '', 'Spent');

    const tR = mk(tabs, 'button', 'pa-daily-tab');
    tR.type = 'button';
    p.ic(tR, UI_ICONS.received, this, file.path);
    mk(tR, 'span', '', 'Received');

    const pair = mk(body, 'div', 'pa-daily-pair');
    const item = pair.createEl('input', {
      cls: 'pa-daily-in',
      type: 'text',
      placeholder: 'Item',
    });
    const amt = pair.createEl('input', {
      cls: 'pa-daily-in pa-daily-amt',
      type: 'text',
      placeholder: `${cfg.currency} Amount`,
      attr: { inputmode: 'decimal' },
    });
    const src = body.createEl('input', {
      cls: 'pa-daily-in',
      type: 'text',
      placeholder: 'Source (e.g. Allowance, GCash)',
    });
    this.src = src;
    this.opts = mk(body, 'div', 'pa-daily-opts scroll');
    const go = mk(body, 'button', 'pa-daily-go', 'Add');
    go.type = 'button';
    const msg = mk(body, 'div', 'pa-daily-msg', '');

    const setKind = (k: 'Spent' | 'Received') => {
      this.kind = k;
      tS.classList.toggle('on', k === 'Spent');
      tR.classList.toggle('on', k === 'Received');
      card.classList.toggle('is-recv', k === 'Received');
      src.style.display = k === 'Spent' ? 'none' : '';
      this.drawOpts();
    };
    tS.onclick = () => setKind('Spent');
    tR.onclick = () => setKind('Received');
    setKind('Spent');

    const clean = (s: string) => s.replace(/[\[\]]/g, '').replace(/::/g, ':').trim();
    const add = async () => {
      const stripped = amt.value.replace(/[,\s]/g, '').replace(cfg.currency, '').replace(/[₱$€£¥]/g, '');
      const n = parseFloat(stripped);
      if (!(n > 0)) {
        msg.setText('Enter an amount first.');
        return;
      }
      const kind = this.kind;
      const tag =
        kind === 'Spent'
          ? `[category:: ${this.cat}]`
          : `[source:: ${clean(src.value) || 'other'}]`;
      const name = clean(item.value) || (kind === 'Spent' ? this.cat : 'Received');
      const line = `- [item:: ${name}] [amount:: ${n}] ${tag}`;
      const headName = kind === 'Spent' ? cfg.headings.spent : cfg.headings.received;
      const headRe = new RegExp(`^#{1,6}\\s.*\\b${escRe(headName)}\\s*$`, 'i');
      await p.app.vault.process(file, (t) => insertUnder(t, headRe, line, headName));
      if (kind === 'Spent') {
        this.spent += n;
        this.byCat[this.cat] = (this.byCat[this.cat] || 0) + n;
      } else {
        this.got += n;
      }
      this.drawWallet();
      item.value = '';
      amt.value = '';
      msg.setText(`Added: ${name}, ${this.money(n)}`);
      item.focus();
    };

    go.onclick = () =>
      void add().catch((e) => {
        p.log('add entry', e);
        msg.setText('Could not save. See Daily Notes log.');
      });
    [item, amt, src].forEach((input) =>
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') go.click();
      }),
    );
  }
}

/* ───────────── Check-In Modal ───────────── */

class DailyTrackerModal extends Modal {
  private p: DailyNoteUiEngine;
  private file: TFile;
  private panel: TrackerPanel | null = null;

  constructor(app: App, plugin: DailyNoteUiEngine, file: TFile) {
    super(app);
    this.p = plugin;
    this.file = file;
  }

  onOpen(): void {
    this.modalEl.addClass('pa-daily-modal');
    this.p.applyAppearanceClasses(this.modalEl);
    const m = moment(this.file.basename, 'YYYY-MM-DD', true);
    this.titleEl.empty();
    mk(this.titleEl, 'div', 'pa-daily-kicker-sm', 'Check-in');
    mk(
      this.titleEl,
      'div',
      'pa-daily-modal-title',
      m.isValid() ? m.format('dddd, MMMM D') : this.file.basename,
    );
    this.panel = new TrackerPanel(this.p, this.contentEl, this.file);
    this.panel.load();
    const foot = this.contentEl.createDiv({ cls: 'pa-daily-modal-foot' });
    const doneBtn = mk(foot, 'button', 'pa-daily-go', 'Done');
    doneBtn.type = 'button';
    doneBtn.onclick = () => this.close();
  }

  onClose(): void {
    this.panel?.unload();
    this.panel = null;
    this.contentEl.empty();
  }
}

interface ValueSpanEl extends HTMLElement {
  _fmt?: (v: unknown) => string;
}

interface BoundInputEl extends HTMLInputElement {
  _show?: (v: unknown) => string;
}

class TrackerPanel extends MarkdownRenderChild {
  private p: DailyNoteUiEngine;
  private file: TFile;
  private st: Record<string, unknown> = {};
  private pastEv: string[] = [];
  private root: HTMLElement | null = null;
  private lastSet = 0;

  constructor(plugin: DailyNoteUiEngine, el: HTMLElement, file: TFile) {
    super(el);
    this.p = plugin;
    this.file = file;
  }

  onload(): void {
    const { app } = this.p;
    this.st = { ...(app.metadataCache.getFileCache(this.file)?.frontmatter ?? {}) };
    this.pastEv = this.p.pastEvents();
    this.root = this.containerEl.createDiv({ cls: 'pa-daily-tracker-root' });
    this.draw();

    this.registerEvent(
      app.metadataCache.on('changed', (f) => {
        if (f.path !== this.file.path || Date.now() - this.lastSet < 1500) return;
        if (this.root?.contains(document.activeElement)) return;
        const fm = app.metadataCache.getFileCache(f)?.frontmatter ?? {};
        const keys = [...TRACKED_KEYS, ...this.p.cfg.customFields.map((x) => x.key)];
        if (keys.some((k) => (fm[k] ?? null) !== (this.st[k] ?? null))) {
          this.st = { ...fm };
          this.draw();
        }
      }),
    );
  }

  private pendingTimers = new Map<string, number>();

  scheduleSet(k: string, v: unknown): void {
    this.st[k] = v;
    this.lastSet = Date.now();
    this.p.bus.dispatchEvent(new CustomEvent('set', { detail: { path: this.file.path, k, v } }));
    const old = this.pendingTimers.get(k);
    if (old) window.clearTimeout(old);
    const id = window.setTimeout(() => {
      this.pendingTimers.delete(k);
      void this.p.app.fileManager.processFrontMatter(this.file, (f) => {
        if (v === null || v === undefined || v === '') delete f[k];
        else f[k] = v;
      });
    }, 180);
    this.pendingTimers.set(k, id);
  }

  async set(k: string, v: unknown): Promise<void> {
    const old = this.pendingTimers.get(k);
    if (old) {
      window.clearTimeout(old);
      this.pendingTimers.delete(k);
    }
    this.st[k] = v;
    this.lastSet = Date.now();
    if (k === 'image') this.draw();
    else this.paint(k);
    this.p.bus.dispatchEvent(new CustomEvent('set', { detail: { path: this.file.path, k, v } }));
    await this.p.app.fileManager.processFrontMatter(this.file, (f) => {
      if (v === null || v === undefined || v === '') delete f[k];
      else f[k] = v;
    });
  }

  onunload(): void {
    for (const id of this.pendingTimers.values()) window.clearTimeout(id);
    this.pendingTimers.clear();
  }

  paint(k: string): void {
    if (!this.root) return;
    const v = this.st[k];
    const sel = CSS.escape(k);
    this.root.querySelectorAll<HTMLElement>(`.pa-daily-opt[data-k="${sel}"]`).forEach((b) => {
      if (b.dataset.toggle) {
        b.classList.toggle('on', v === true);
        const s = b.querySelector(':scope > span:last-child');
        if (s) s.textContent = v === true ? 'Yes' : 'No';
      } else if (b.dataset.v !== undefined) {
        b.classList.toggle('on', b.dataset.v === String(v ?? ''));
      }
    });
    this.root.querySelectorAll<ValueSpanEl>(`.pa-daily-val[data-k="${sel}"]`).forEach((e) => {
      if (e._fmt) e.textContent = e._fmt(v);
    });
    this.root.querySelectorAll<BoundInputEl>(`input[data-k="${sel}"]`).forEach((i) => {
      if (i !== document.activeElement && i._show) i.value = i._show(v);
    });
    const hook = (this as unknown as Record<string, ((val: unknown) => void) | undefined>)[`_sync_${k}`];
    if (hook) hook(v);
  }

  async attach(f: File): Promise<void> {
    const { app } = this.p;
    let buf: ArrayBuffer;
    let ext: string;
    try {
      ({ buf, ext } = await shrinkImage(f));
    } catch (e) {
      this.p.log('shrink image', e);
      buf = await f.arrayBuffer();
      ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    }
    const name = `${this.file.basename}.${ext}`;
    let path: string;
    try {
      path = await app.fileManager.getAvailablePathForAttachment(name, this.file.path);
    } catch {
      const dir =
        this.file.parent?.path && this.file.parent.path !== '/' ? `${this.file.parent.path}/` : '';
      const vaultWithAvail = app.vault as unknown as {
        getAvailablePath?: (base: string, ext: string) => string;
      };
      path =
        vaultWithAvail.getAvailablePath?.(`${dir}${this.file.basename}`, ext) ??
        normalizePath(`${dir}${this.file.basename}-${Date.now()}.${ext}`);
    }
    const made = await app.vault.createBinary(path, buf);
    await app.vault.process(this.file, (t) => `${t.replace(/\s*$/, '')}\n\n![[${made.name}]]\n`);
    await this.set('image', made.name);
  }

  private renderCustomField(
    row: (label: string, cls?: string) => HTMLElement,
    tag: <T extends HTMLElement>(e: T, k: string, v?: string) => T,
    f: DailyCustomField,
    filled: (x: unknown) => boolean,
  ): void {
    const k = f.key;
    const label = f.label || k;
    if (f.type === 'choice') {
      const o = row(label);
      for (const val of Object.keys(f.options || {})) {
        const b = tag(
          mk(o, 'button', `pa-daily-opt${this.st[k] === val ? ' on' : ''}`),
          k,
          val,
        );
        b.type = 'button';
        this.p.ic(b, f.options?.[val], this, this.file.path);
        mk(b, 'span', '', val);
        b.onclick = () => void this.set(k, this.st[k] === val ? null : val);
      }
    } else if (f.type === 'number') {
      const o = row(label);
      const stp = Number(f.step) || 1;
      const lo = f.min ?? 0;
      const hi = f.max ?? 999;
      const unit = f.unit ? ` ${f.unit}` : '';
      const bump = (d: number) => {
        const cur = this.st[k];
        const base = filled(cur) ? Number(cur) : Number(f.start ?? lo);
        const next = Number(
          Math.min(hi, Math.max(lo, Math.round((base + d) / stp) * stp)).toFixed(4),
        );
        void this.set(k, next);
      };
      const mn = mk(o, 'button', 'pa-daily-opt pa-daily-sq');
      mn.type = 'button';
      this.p.ic(mn, UI_ICONS.minus, this, this.file.path);
      mn.onclick = () => bump(-stp);

      const nv = tag(mk(o, 'span', 'pa-daily-val'), k) as ValueSpanEl;
      nv._fmt = (x) => (filled(x) ? `${x}${unit}` : `—${unit}`);
      nv.textContent = nv._fmt(this.st[k]);

      const pl = mk(o, 'button', 'pa-daily-opt pa-daily-sq');
      pl.type = 'button';
      this.p.ic(pl, UI_ICONS.plus, this, this.file.path);
      pl.onclick = () => bump(stp);
    } else if (f.type === 'toggle') {
      const o = row(label);
      const b = tag(
        mk(o, 'button', `pa-daily-opt${this.st[k] === true ? ' on' : ''}`),
        k,
      );
      b.type = 'button';
      b.dataset.toggle = '1';
      this.p.ic(b, f.icon, this, this.file.path);
      mk(b, 'span', '', this.st[k] === true ? 'Yes' : 'No');
      b.onclick = () => void this.set(k, this.st[k] !== true);
    } else {
      const o = row(label, 'wide');
      const t = tag(
        o.createEl('input', {
          cls: 'pa-daily-in pa-daily-event',
          type: 'text',
          placeholder: f.placeholder || label,
        }),
        k,
      ) as BoundInputEl;
      t._show = (v) => (v ? String(v) : '');
      t.value = t._show(this.st[k]);
      t.onchange = () => void this.set(k, t.value.trim() || null);
    }
  }

  private renderScaleSlider(
    grid: HTMLElement,
    k: 'mood' | 'energy',
    label: string,
    optionsMap: Record<string, string>,
    isEnergy = false,
  ): void {
    const keys = Object.keys(optionsMap);
    if (keys.length === 0) return;

    const wrap = mk(grid, 'div', `pa-daily-slider-card pa-daily-slider-${k}`);
    const head = mk(wrap, 'div', 'pa-daily-slider-head');
    mk(head, 'div', 'pa-daily-lbl', label);

    const status = mk(head, 'div', 'pa-daily-slider-status');
    const iconBadge = mk(status, 'span', 'pa-daily-slider-badge');
    const valLbl = mk(status, 'span', 'pa-daily-slider-val', 'Unset');

    const barsWrap = isEnergy ? mk(status, 'span', 'pa-daily-energy-bars') : null;
    const barEls: HTMLElement[] = [];
    if (barsWrap) {
      for (let i = 0; i < keys.length; i++) {
        barEls.push(mk(barsWrap, 'span', 'pa-daily-energy-bar'));
      }
    }

    const clearBtn = mk(status, 'button', 'pa-daily-slider-clear', 'Clear');
    clearBtn.type = 'button';
    clearBtn.onclick = () => void this.set(k, null);

    const trackWrap = mk(wrap, 'div', 'pa-daily-range-wrap');
    const range = trackWrap.createEl('input', {
      cls: 'pa-daily-range',
      type: 'range',
      attr: {
        min: '0',
        max: String(Math.max(0, keys.length - 1)),
        step: '1',
        'aria-label': label,
      },
    });
    range.dataset.k = k;

    const stopsWrap = mk(wrap, 'div', 'pa-daily-stops');
    const stopBtns: HTMLButtonElement[] = [];
    for (let i = 0; i < keys.length; i++) {
      const optKey = keys[i];
      const b = mk(stopsWrap, 'button', 'pa-daily-stop') as HTMLButtonElement;
      b.type = 'button';
      b.dataset.k = k;
      b.dataset.v = optKey;
      this.p.ic(b, optionsMap[optKey], this, this.file.path);
      mk(b, 'span', '', optKey);
      b.onclick = () => {
        const next = this.st[k] === optKey ? null : optKey;
        syncVisual(next, true);
        void this.set(k, next);
      };
      stopBtns.push(b);
    }

    const syncVisual = (rawVal: unknown, pop = false) => {
      const curStr = rawVal ? String(rawVal) : '';
      const idx = keys.indexOf(curStr);
      const hasVal = idx !== -1;
      const activeIdx = hasVal ? idx : Math.floor((keys.length - 1) / 2);
      const tone = hasVal ? getSliderTone(idx, keys.length) : 'neutral';

      wrap.dataset.tone = tone;
      wrap.classList.toggle('is-empty', !hasVal);
      clearBtn.classList.toggle('pa-daily-hidden', !hasVal);
      range.value = String(activeIdx);
      const pct = keys.length > 1 ? (activeIdx / (keys.length - 1)) * 100 : 100;
      range.style.setProperty('--pa-fill', hasVal ? `${pct}%` : '0%');

      valLbl.textContent = hasVal ? curStr : 'Slide or tap';
      iconBadge.empty();
      if (hasVal) {
        this.p.ic(iconBadge, optionsMap[curStr], this, this.file.path);
        if (pop) {
          iconBadge.classList.remove('is-pop');
          void iconBadge.offsetWidth;
          iconBadge.classList.add('is-pop');
        }
      } else {
        setIcon(iconBadge, isEnergy ? 'battery' : 'smile');
      }

      if (barsWrap) {
        // Higher energy is earlier in default list (High, Medium, Low), so invert fill count when High is first
        const isHighFirst = /^(high|full|great|max)/i.test(keys[0] ?? '');
        const filledCount = !hasVal ? 0 : isHighFirst ? keys.length - idx : idx + 1;
        barEls.forEach((bar, bi) => {
          bar.classList.toggle('is-on', bi < filledCount);
        });
      }

      stopBtns.forEach((b, bi) => {
        b.classList.toggle('on', hasVal && bi === idx);
      });
    };

    range.oninput = () => {
      const picked = keys[Number(range.value)] ?? keys[0];
      syncVisual(picked, true);
      this.scheduleSet(k, picked);
    };
    range.onchange = () => {
      const picked = keys[Number(range.value)] ?? keys[0];
      syncVisual(picked, true);
      void this.set(k, picked);
    };

    (this as unknown as Record<string, (v: unknown) => void>)[`_sync_${k}`] = (v) =>
      syncVisual(v, false);
    syncVisual(this.st[k], false);
  }

  private renderSleepGauge(grid: HTMLElement, filled: (x: unknown) => boolean): void {
    const wrap = mk(grid, 'div', 'pa-daily-sleep-card');
    const head = mk(wrap, 'div', 'pa-daily-slider-head');
    mk(head, 'div', 'pa-daily-lbl', 'Sleep');

    const clearBtn = mk(head, 'button', 'pa-daily-slider-clear', 'Clear');
    clearBtn.type = 'button';
    clearBtn.onclick = () => void this.set('sleep_hours', null);

    const body = mk(wrap, 'div', 'pa-daily-sleep-body');
    const gaugeWrap = mk(body, 'div', 'pa-daily-sleep-gauge');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 180 104');
    svg.classList.add('pa-daily-sleep-svg');
    gaugeWrap.appendChild(svg);

    const arcD = 'M 18 90 A 72 72 0 0 1 162 90';
    const totalLen = Math.PI * 72; // ~226.19

    const bgPath = document.createElementNS(ns, 'path');
    bgPath.setAttribute('d', arcD);
    bgPath.classList.add('pa-sleep-track');
    svg.appendChild(bgPath);

    // Restful 7h–9h zone band (out of 14h max = 50%..64.3%)
    const zonePath = document.createElementNS(ns, 'path');
    zonePath.setAttribute('d', arcD);
    zonePath.classList.add('pa-sleep-zone');
    const zStart = 7 / 14;
    const zLen = (9 - 7) / 14;
    zonePath.style.strokeDasharray = `${zLen * totalLen} ${totalLen}`;
    zonePath.style.strokeDashoffset = `${-zStart * totalLen}`;
    svg.appendChild(zonePath);

    const progPath = document.createElementNS(ns, 'path');
    progPath.setAttribute('d', arcD);
    progPath.classList.add('pa-sleep-prog');
    progPath.style.strokeDasharray = `${totalLen} ${totalLen}`;
    svg.appendChild(progPath);

    const center = mk(gaugeWrap, 'div', 'pa-daily-sleep-center');
    const numEl = mk(center, 'div', 'pa-daily-sleep-num', '— h');
    const cueEl = mk(center, 'div', 'pa-daily-sleep-cue', 'Slide to log');

    const ctrl = mk(body, 'div', 'pa-daily-sleep-ctrl');
    const rowTop = mk(ctrl, 'div', 'pa-daily-sleep-btns');
    const step = (d: number) => {
      const cur = this.st.sleep_hours;
      const base = filled(cur) ? Number(cur) : 7.5;
      const next = Math.min(14, Math.max(0, Math.round((base + d) * 2) / 2));
      syncSleep(next);
      void this.set('sleep_hours', next);
    };

    const minus = mk(rowTop, 'button', 'pa-daily-opt pa-daily-sq');
    minus.type = 'button';
    minus.setAttribute('aria-label', 'Decrease sleep hours');
    this.p.ic(minus, UI_ICONS.minus, this, this.file.path);
    minus.onclick = () => step(-0.5);

    const range = ctrl.createEl('input', {
      cls: 'pa-daily-range',
      type: 'range',
      attr: { min: '0', max: '14', step: '0.5', 'aria-label': 'Sleep hours' },
    });
    range.dataset.k = 'sleep_hours';

    const plus = mk(rowTop, 'button', 'pa-daily-opt pa-daily-sq');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'Increase sleep hours');
    this.p.ic(plus, UI_ICONS.plus, this, this.file.path);
    plus.onclick = () => step(0.5);

    // Move slider between - and + buttons cleanly on rowTop
    rowTop.insertBefore(range, plus);

    const ticks = mk(ctrl, 'div', 'pa-daily-sleep-ticks');
    mk(ticks, 'span', '', '0h');
    mk(ticks, 'span', 'is-goal', '7–9h goal');
    mk(ticks, 'span', '', '14h');

    const syncSleep = (raw: unknown) => {
      const has = filled(raw) && Number.isFinite(Number(raw));
      const h = has ? Math.min(14, Math.max(0, Number(raw))) : 0;
      clearBtn.classList.toggle('pa-daily-hidden', !has);
      range.value = String(has ? h : 7.5);
      range.style.setProperty('--pa-fill', has ? `${(h / 14) * 100}%` : '0%');
      progPath.style.strokeDashoffset = `${totalLen * (1 - (has ? h / 14 : 0))}`;
      numEl.textContent = has ? `${h} h` : '— h';

      let tone = 'neutral';
      let cue = 'Slide to log';
      if (has) {
        if (h < 5.5) {
          tone = 'terra';
          cue = 'Short rest';
        } else if (h < 7) {
          tone = 'teal';
          cue = 'Light rest';
        } else if (h <= 9.5) {
          tone = 'green';
          cue = 'Restful';
        } else {
          tone = 'violet';
          cue = 'Extra long';
        }
      }
      wrap.dataset.tone = tone;
      cueEl.textContent = cue;
    };

    range.oninput = () => {
      const v = Number(range.value);
      syncSleep(v);
      this.scheduleSet('sleep_hours', v);
    };
    range.onchange = () => {
      const v = Number(range.value);
      syncSleep(v);
      void this.set('sleep_hours', v);
    };

    (this as unknown as Record<string, (v: unknown) => void>)._sync_sleep_hours = syncSleep;
    syncSleep(this.st.sleep_hours);
  }

  draw(): void {
    if (!this.root) return;
    const { p, file } = this;
    const cfg = p.cfg;
    const ic = (parent: HTMLElement, name: string | undefined) =>
      p.ic(parent, name, this, file.path);
    const scrollers = [
      this.containerEl.closest('.modal'),
      this.containerEl.closest('.modal-content'),
    ].filter((x): x is HTMLElement => Boolean(x));
    const saved = scrollers.map((s) => s.scrollTop);
    this.root.empty();
    requestAnimationFrame(() =>
      scrollers.forEach((s, i) => {
        s.scrollTop = saved[i];
      }),
    );

    const grid = mk(this.root, 'div', 'pa-daily-grid');
    const row = (label: string, cls?: string) => {
      const r = mk(grid, 'div', `pa-daily-row${cls ? ` ${cls}` : ''}`);
      mk(r, 'div', 'pa-daily-lbl', label);
      return mk(r, 'div', 'pa-daily-opts');
    };
    const tag = <T extends HTMLElement>(e: T, k: string, v?: string): T => {
      e.dataset.k = k;
      if (v !== undefined) e.dataset.v = v;
      return e;
    };
    const filled = (x: unknown) => x !== null && x !== undefined && x !== '';

    const opts = (
      k: 'day_type' | 'mood' | 'energy' | 'weather' | 'location',
      label: string,
    ) => {
      const o = row(label);
      const map = getPropertyRecord(cfg, k);
      for (const val of Object.keys(map)) {
        const b = tag(
          mk(o, 'button', `pa-daily-opt${this.st[k] === val ? ' on' : ''}`),
          k,
          val,
        );
        b.type = 'button';
        ic(b, map[val]);
        mk(b, 'span', '', val);
        b.onclick = () => void this.set(k, this.st[k] === val ? null : val);
      }
      return o;
    };

    opts('day_type', 'Day');
    this.renderScaleSlider(grid, 'mood', 'Mood', cfg.mood);
    this.renderScaleSlider(grid, 'energy', 'Energy', cfg.energy, true);
    opts('weather', 'Weather');
    const lo = opts('location', 'Where');
    const locInp = tag(
      lo.createEl('input', {
        cls: 'pa-daily-in pa-daily-small',
        type: 'text',
        placeholder: 'Other…',
      }),
      'location',
    ) as BoundInputEl;
    locInp._show = (v) => (v && !(String(v) in cfg.location) ? String(v) : '');
    locInp.value = locInp._show(this.st.location);
    locInp.onchange = () => void this.set('location', locInp.value.trim() || null);

    this.renderSleepGauge(grid, filled);

    const eo = row('Event', 'wide');
    const ev = tag(
      eo.createEl('input', {
        cls: 'pa-daily-in pa-daily-event',
        type: 'text',
        placeholder: "What's happening today?",
      }),
      'event',
    ) as BoundInputEl;
    ev._show = (v) => (v ? String(v) : '');
    ev.value = ev._show(this.st.event);
    ev.onchange = () => void this.set('event', ev.value.trim() || null);
    for (const e of this.pastEv) {
      const b = tag(
        mk(eo, 'button', `pa-daily-opt${this.st.event === e ? ' on' : ''}`, e),
        'event',
        e,
      );
      b.type = 'button';
      b.onclick = () => void this.set('event', this.st.event === e ? null : e);
    }

    for (const f of cfg.customFields) {
      this.renderCustomField(row, tag, f, filled);
    }

    const po = row('Photo', 'wide');
    const curImg = p.imgOf(file, this.st);
    if (curImg) {
      const th = mk(po, 'div', 'pa-daily-thumb');
      th.style.backgroundImage = `url("${p.app.vault.getResourcePath(curImg)}")`;
    }
    const attachBtn = mk(po, 'button', 'pa-daily-opt');
    attachBtn.type = 'button';
    ic(attachBtn, UI_ICONS.image);
    mk(attachBtn, 'span', '', curImg ? 'Replace image' : 'Attach image');
    const pick = po.createEl('input', {
      cls: 'pa-daily-file',
      type: 'file',
      attr: { accept: 'image/*' },
    });
    attachBtn.onclick = () => pick.click();
    pick.onchange = () => {
      const f = pick.files?.[0];
      if (f) {
        this.attach(f).catch((e) => {
          p.log('attach', e);
          new Notice('Could not attach image. See Daily Notes log.');
        });
      }
    };
  }
}

/* ───────────── Entry Edit / Armed Delete Modal ───────────── */

class DailyEntryModal extends Modal {
  private p: DailyNoteUiEngine;
  private path: string;
  private lineNo: number;
  private raw: string;
  private kind: 'Spent' | 'Received';
  private tagKey: 'category' | 'source' = 'category';
  private cat = '';
  private item: HTMLInputElement | null = null;
  private amt: HTMLInputElement | null = null;
  private src: HTMLInputElement | null = null;
  private msg: HTMLElement | null = null;
  private del: HTMLElement | null = null;
  private delLbl: HTMLElement | null = null;
  private armed = false;
  private child: Component;

  constructor(
    app: App,
    plugin: DailyNoteUiEngine,
    path: string,
    lineNo: number,
    raw: string,
    kind: 'Spent' | 'Received',
  ) {
    super(app);
    this.p = plugin;
    this.path = path;
    this.lineNo = lineNo;
    this.raw = raw.replace(/\r$/, '');
    this.kind = kind;
    this.child = new Component();
  }

  onOpen(): void {
    this.child.load();
    const { p, kind } = this;
    const cfg = p.cfg;
    const f: ParsedEntry = {};
    this.raw.replace(/[\[(]([\w-]+)::\s*([^\])]*?)\s*[\])]/g, (_, k: string, v: string) => {
      f[k.toLowerCase()] = v;
      return '';
    });
    this.tagKey =
      f.category !== undefined
        ? 'category'
        : f.source !== undefined
          ? 'source'
          : kind === 'Spent'
            ? 'category'
            : 'source';
    this.cat = String(f.category ?? '');

    this.modalEl.addClass('pa-daily-modal', 'pa-daily-entry-modal');
    if (kind === 'Received') this.modalEl.addClass('is-recv');
    this.p.applyAppearanceClasses(this.modalEl);

    this.titleEl.empty();
    mk(this.titleEl, 'div', 'pa-daily-kicker-sm', kind);
    mk(this.titleEl, 'div', 'pa-daily-modal-title', 'Edit entry');

    const body = this.contentEl.createDiv({ cls: 'pa-daily-entry' });
    mk(body, 'div', 'pa-daily-lbl', 'Item');
    this.item = body.createEl('input', { cls: 'pa-daily-in', type: 'text' });
    this.item.value = f.item || '';

    mk(body, 'div', 'pa-daily-lbl', `Amount (${cfg.currency})`);
    this.amt = body.createEl('input', {
      cls: 'pa-daily-in',
      type: 'text',
      attr: { inputmode: 'decimal' },
    });
    this.amt.value = f.amount || '';

    if (this.tagKey === 'category') {
      mk(body, 'div', 'pa-daily-lbl', 'Category');
      const o = mk(body, 'div', 'pa-daily-opts');
      const names = Object.keys(cfg.categories);
      if (this.cat && !names.includes(this.cat)) names.push(this.cat);
      const drawCats = () => {
        o.empty();
        for (const c of names) {
          const b = mk(o, 'button', `pa-daily-opt${c === this.cat ? ' on' : ''}`);
          b.type = 'button';
          if (cfg.categories[c]) p.ic(b, cfg.categories[c], this.child, this.path);
          mk(b, 'span', '', c);
          b.onclick = () => {
            this.cat = c;
            drawCats();
          };
        }
      };
      drawCats();
    } else {
      mk(body, 'div', 'pa-daily-lbl', 'Source');
      this.src = body.createEl('input', { cls: 'pa-daily-in', type: 'text' });
      this.src.value = f.source || '';
    }
    this.msg = mk(body, 'div', 'pa-daily-msg', '');

    const foot = this.contentEl.createDiv({ cls: 'pa-daily-modal-foot split' });
    const delBtn = mk(foot, 'button', 'pa-daily-del');
    delBtn.type = 'button';
    p.ic(delBtn, UI_ICONS.trash, this.child, this.path);
    this.delLbl = mk(delBtn, 'span', '', 'Delete');
    this.del = delBtn;
    delBtn.onclick = () => void this.onDelete();

    const saveBtn = mk(foot, 'button', 'pa-daily-go', 'Save');
    saveBtn.type = 'button';
    saveBtn.onclick = () =>
      void this.save().catch((e) => {
        p.log('edit entry', e);
        this.msg?.setText('Could not save. See Daily Notes log.');
      });

    [this.item, this.amt, this.src]
      .filter((x): x is HTMLInputElement => Boolean(x))
      .forEach((input) =>
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') void this.save();
        }),
      );
  }

  private clean(s: string): string {
    return String(s).replace(/[\[\]]/g, '').replace(/::/g, ':').trim();
  }

  private async write(next: string | null): Promise<boolean> {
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

  private async save(): Promise<void> {
    const stripped = (this.amt?.value || '')
      .replace(/[,\s]/g, '')
      .replace(this.p.cfg.currency, '')
      .replace(/[₱$€£¥]/g, '');
    const n = parseFloat(stripped);
    if (!(n > 0)) {
      this.msg?.setText('Enter an amount first.');
      return;
    }
    const tag =
      this.tagKey === 'category' ? this.cat : this.clean(this.src?.value || '') || 'other';
    const next = rewriteEntry(this.raw, {
      item: this.clean(this.item?.value || '') || tag,
      amount: String(n),
      [this.tagKey]: tag,
    });
    if (await this.write(next)) this.close();
    else this.msg?.setText('This line changed in the note. Reopen the note and try again.');
  }

  private async onDelete(): Promise<void> {
    if (!this.armed) {
      this.armed = true;
      this.del?.classList.add('armed');
      this.delLbl?.setText('Tap again to delete');
      window.setTimeout(() => {
        if (this.del?.isConnected) {
          this.armed = false;
          this.del.classList.remove('armed');
          this.delLbl?.setText('Delete');
        }
      }, 3000);
      return;
    }
    try {
      if (await this.write(null)) {
        new Notice('Entry deleted.');
        this.close();
      } else {
        this.msg?.setText('This line changed in the note. Reopen the note and try again.');
      }
    } catch (e) {
      this.p.log('delete entry', e);
      this.msg?.setText('Could not delete. See Daily Notes log.');
    }
  }

  onClose(): void {
    this.child.unload();
    this.contentEl.empty();
  }
}

/* ───────────── Diagnostics & Log Modals ───────────── */

class DailyDiagModal extends Modal {
  private p: DailyNoteUiEngine;

  constructor(app: App, plugin: DailyNoteUiEngine) {
    super(app);
    this.p = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: 'Daily Notes UI · Diagnosis' });
    const rows = this.p.diagnose();
    const list = contentEl.createDiv();
    for (const r of rows) {
      const d = list.createDiv({ cls: 'pa-daily-diag-row' });
      const tone = r.ok === true ? 'ok' : r.ok === false ? 'fail' : 'info';
      d.createSpan({
        cls: `pa-daily-diag-mark is-${tone}`,
        text: r.ok === true ? '✓' : r.ok === false ? '✗' : '•',
      });
      const t = d.createDiv();
      t.createDiv({ cls: 'pa-daily-diag-lbl', text: r.label });
      t.createDiv({ cls: 'pa-daily-diag-det', text: r.detail });
    }
    const report = rows
      .map((r) => `${r.ok === true ? '[ok]' : r.ok === false ? '[FAIL]' : '[..]'} ${r.label}: ${r.detail}`)
      .join('\n');
    new Setting(contentEl)
      .addButton((b) =>
        b.setButtonText('Copy report').onClick(() => {
          navigator.clipboard?.writeText(report).then(() => new Notice('Report copied.'));
        }),
      )
      .addButton((b) =>
        b
          .setButtonText('Re-render note')
          .setCta()
          .onClick(() => {
            this.p.rerenderPreviews();
            this.close();
          }),
      );
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

class DailyLogModal extends Modal {
  private p: DailyNoteUiEngine;

  constructor(app: App, plugin: DailyNoteUiEngine) {
    super(app);
    this.p = plugin;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl('h3', { text: 'Daily Notes UI · Log' });
    if (!this.p.errors.length) {
      contentEl.createEl('p', { text: 'No errors this session.' });
      return;
    }
    for (const e of this.p.errors) {
      contentEl.createEl('div', {
        cls: 'pa-daily-log-head',
        text: `${e.time} · ${e.where}`,
      });
      contentEl.createEl('pre', {
        cls: 'pa-daily-log-msg',
        text: e.msg,
      });
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
