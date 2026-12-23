```js
// HomepageGlue: shared toolkit + module runner. Loads <scripts_folder>/HomepageModules.md and runs every module in its own safe wrapper.
// @build 2
const BUILD = 2, CONTRACT = 1;
const t0 = performance.now();
const A = dv.app, C = dv.current();
const hp = (window.__hp = window.__hp || {});
const TICKS = "`".repeat(3);
const AF = Object.getPrototypeOf(async function () {}).constructor;

// ---------- reuse the last render when nothing changed ----------
const allFiles = A.vault.getMarkdownFiles();
let newest = 0;
for (const f of allFiles) if (f.stat.mtime > newest) newest = f.stat.mtime;
const stamp = new Date();
const key = [C.file.path, allFiles.length, newest, stamp.toDateString(), stamp.getHours()].join("|");
const preview = !!dv.container.closest?.(".hover-popover, .popover"); // hover preview of this note: never touch the real page's state
// ---------- entrance animations: only play when the page hasn't been seen for a while ----------
// note property  intro_minutes: 180  (minutes between intros; 0 = play every time). Renders within 4 s of an intro still count as part of it.
const introRaw = Number(C.intro_minutes ?? 180), introGap = Number.isFinite(introRaw) ? introRaw : 180;
let introSeen = 0;
try { introSeen = Number(A.loadLocalStorage("hp-intro")) || 0; } catch (e) {}
const introAge = Date.now() - introSeen;
const noIntro = preview || !(introGap <= 0 || introAge > introGap * 6e4 || introAge < 4000);
if (!preview && !noIntro && introAge >= 4000) { try { A.saveLocalStorage("hp-intro", String(Date.now())); } catch (e) {} }
if (!preview && hp.key === key && hp.root && !hp.root.isConnected) { hp.root.classList.toggle("hp-nointro", noIntro); dv.container.appendChild(hp.root); return; }

// ---------- config ----------
const SELF = A.vault.getAbstractFileByPath(C.file.path);
const FM = (SELF && A.metadataCache.getFileCache(SELF)?.frontmatter) || {};
const cfg = (k, d) => FM[k] ?? C[k] ?? d;
const list = v => v == null || v === "" ? [] : Array.isArray(v) ? v : v.values ? Array.from(v.values) : [v];
const K = {
  nursing: cfg("nursing_folder", "01 - BS Nursing"), daily: cfg("daily_folder", "02 - Personal/Daily"),
  templates: cfg("templates_folder", ""), scripts: cfg("scripts_folder", "Scripts"),
  taskFolders: list(cfg("task_folders")).map(String), taskDays: cfg("task_daily_days", 14),
  term: String(cfg("lesson_term", "")).toLowerCase(), weekStart: cfg("week_start", 1),
  reviewDays: cfg("review_days", 14), focusLimit: cfg("focus_limit", 8), recentLimit: cfg("recent_limit", 6),
  cacheMin: cfg("cache_minutes", 5), autoMs: cfg("auto_threshold_ms", 800), template: cfg("daily_template", ""),
  shortcuts: list(cfg("shortcuts")).map(String),
  wide: String(cfg("wide", false)).toLowerCase() === "true",
  off: list(cfg("modules_off")).map(x => String(x).trim().toLowerCase()), // modules to switch off, e.g. modules_off: [subjects]
  money: String(cfg("money", true)).toLowerCase() !== "false", moneyDays: cfg("money_days", 7),
  currency: String(cfg("currency", "₱")), budget: cfg("budget_note", "Budget Dashboard"),
};
if (!K.taskFolders.length) K.taskFolders.push("06 - Inbox/TaskForge", K.daily);
if (!K.shortcuts.length) K.shortcuts = ["Nursing | Nursing - Homepage | stethoscope", "Tasks | 06 - Inbox/TaskForge | check", "Movies | movies | film", "Games | Games.base | gamepad", "Budget | Budget Dashboard | cash", "Projects | project | box"];

// ---------- helpers ----------
const ICONS = {
  stethoscope: "<path d='M11 2v2'/><path d='M5 2v2'/><path d='M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1'/><path d='M8 15a6 6 0 0 0 12 0v-3'/><circle cx='20' cy='10' r='2'/>",
  check: "<circle cx='12' cy='12' r='10'/><path d='m9 12 2 2 4-4'/>",
  film: "<rect x='3' y='3' width='18' height='18' rx='2'/><path d='M7 3v18M17 3v18M3 8h4M3 12h18M3 16h4M17 8h4M17 16h4'/>",
  gamepad: "<rect x='2' y='7' width='20' height='11' rx='5'/><path d='M7 10v5M4.5 12.5h5'/><circle cx='15.5' cy='11.5' r='.6'/><circle cx='18' cy='13.5' r='.6'/>",
  cash: "<rect x='2' y='6' width='20' height='12' rx='2'/><circle cx='12' cy='12' r='2'/><path d='M6 12h.01M18 12h.01'/>",
  box: "<path d='M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z'/><path d='m3.3 7 8.7 5 8.7-5M12 22V12'/>",
  calendar: "<rect x='3' y='4' width='18' height='18' rx='2'/><path d='M16 2v4M8 2v4M3 10h18'/><path d='m9 16 2 2 4-4'/>",
  alert: "<path d='m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3'/><path d='M12 9v4M12 17h.01'/>",
  flame: "<path d='M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'/>",
  book: "<path d='M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z'/><path d='M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z'/>",
  play: "<polygon points='7 4 20 12 7 20 7 4'/>",
  sliders: "<path d='M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6'/>",
  left: "<path d='m15 18-6-6 6-6'/>",
  right: "<path d='m9 18 6-6-6-6'/>",
  shuffle: "<path d='M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22'/><path d='m18 2 4 4-4 4'/><path d='M2 6h1.9c1.5 0 2.9.9 3.6 2.2'/><path d='M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8'/><path d='m18 14 4 4-4 4'/>",
  home: "<path d='m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/><path d='M9 22V12h6v10'/>",
  star: "<polygon points='12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2'/>",
  list: "<path d='M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'/>",
  eye: "<path d='M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'/><circle cx='12' cy='12' r='3'/>",
  eyeoff: "<path d='M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.6 3.7M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a10 10 0 0 0 5.4-1.6'/><path d='m2 2 20 20'/><path d='M9.9 9.9a3 3 0 0 0 4.2 4.2'/>",
};
const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ICONS.box}</svg>`;
const el = (p, tag, cls, text) => { const e = p.createEl(tag, { cls }); if (text != null) e.textContent = text; return e; };
const norm = v => String(v ?? "").trim().toLowerCase();
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "";
const ring = len => `<svg viewBox="0 0 44 44"><circle class="t" cx="22" cy="22" r="18"/><circle class="p" cx="22" cy="22" r="18" stroke-dasharray="${len.toFixed(1)} 113.1" transform="rotate(-90 22 22)"/></svg>`;
const tick = () => new Promise(r => setTimeout(r, 0));
const haptic = () => navigator.vibrate?.(10);
const rel = ms => { const m = Math.floor((Date.now() - ms) / 60000); return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`; };
const clean = s => String(s)
  .replace(/\[[A-Za-z_]+::[^\]]*\]/g, "")
  .replace(/[➕📅⏳🛫✅❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/g, "")
  .replace(/[⏫🔼🔽⏬🔁🔺]\uFE0F?/g, "")
  .replace(/⏰\uFE0F?\s*\d{1,2}:\d{2}\s*[AaPp][Mm](\s*-\s*\d{1,2}:\d{2}\s*[AaPp][Mm])?/g, "")
  .replace(/(^|\s)#[\w\/-]+/g, " ")
  .replace(/\s+/g, " ").trim();
const store = {
  get(k) { try { const v = A.loadLocalStorage ? A.loadLocalStorage(k) : window.localStorage.getItem(k); return v ? (typeof v === "string" ? JSON.parse(v) : v) : null; } catch (e) { return null; } },
  set(k, v) { try { const s = v == null ? "" : JSON.stringify(v); if (A.saveLocalStorage) A.saveLocalStorage(k, s); else window.localStorage.setItem(k, s); } catch (e) {} },
};
const rerender = () => { try { const lf = A.workspace.activeLeaf ?? A.workspace.getMostRecentLeaf?.(); lf?.view?.previewMode?.rerender?.(true); } catch (e) {} };

// ---------- mode: full | lite | auto ----------
const MODES = ["full", "lite", "auto"];
let setMode = norm(cfg("mode", "auto"));
if (!MODES.includes(setMode)) setMode = "auto";
const autoInfo = store.get("hp-auto");
const lite = setMode === "lite" || (setMode === "auto" && !!autoInfo && autoInfo.ms > K.autoMs && Date.now() - autoInfo.ts < 72e5);
const modeLabel = setMode === "full" ? "Full" : setMode === "lite" ? "Lite" : lite ? "Auto (now Lite)" : "Auto";
const writeMode = m => SELF ? A.fileManager.processFrontMatter(SELF, fm => { fm.mode = m; }) : null;
const writeMoney = on => SELF ? A.fileManager.processFrontMatter(SELF, fm => { fm.money = on; }) : null;
// layout: Compact / Wide (also toggles the hp-wide cssclass, which widens the page)
const writeWide = on => SELF ? A.fileManager.processFrontMatter(SELF, fm => {
  fm.wide = on;
  const cl = list(fm.cssclasses).map(String).filter(x => x !== "hp-wide");
  if (!cl.includes("hp-page")) cl.push("hp-page");
  if (on) cl.push("hp-wide");
  fm.cssclasses = cl;
}) : null;
const openNote = (path, e) => A.workspace.openLinkText(path, C.file.path, e.ctrlKey || e.metaKey);

// ---------- shared context X (the only thing modules talk through) ----------
const disposers = [];
if (!preview) { hp.dispose?.(); hp.dispose = () => { disposers.splice(0).forEach(f => { try { f(); } catch (e) {} }); }; } // tear down the previous build (observers, floating bar, dock)
const here = C.file.path;
const under = (p, d) => !!d && p.startsWith(d + "/");
const today = dv.date("today"), todayStr = today.toISODate();
const subs = {}, last = {};
const X = {
  dv, A, C, hp, K, preview, here, SELF, lite, noIntro, setMode, modeLabel, MODES, el, svg, ring, cap, clean, rel, norm, tick, haptic, store, rerender, openNote,
  date: s => dv.date(s), today, todayStr, under, daysTo: s => Math.round(dv.date(s).diff(today, "days").days),
  write: { mode: writeMode, wide: writeWide, money: writeMoney },
  S: (hp.ui = hp.ui || { tab: "focus", filter: "all", off: 0 }), // survives re-renders
  T: { loaded: false, open: 0, dueToday: 0, todayCount: 0, overdue: 0, focus: [], soon: [], later: [], focusTotal: 0, counts: {}, byDay: {} }, // task state shared by hero / stats / queue
  m: {}, time: {}, slots: {},
  on(e, f, replay) { (subs[e] = subs[e] || []).push(f); if (replay && last[e] !== undefined) f(last[e]); },
  emit(e, a) { last[e] = a; (subs[e] || []).forEach(f => { try { f(a); } catch (err) { console.error("homepage: listener for", e, err); } }); },
  dispose: f => disposers.push(f),
  slowest: () => Object.entries(X.time).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${Math.round(v)}`).join(" · "),
};
const root = X.root = dv.container.createEl("div", { cls: "hp-root" + (lite ? " hp-lite" : "") + (noIntro ? " hp-nointro" : "") });
const top = el(root, "div", "hp-slot"), body = el(root, "div", "hp-body"), foot = el(root, "div", "hp-slot");
X.slots = { top, body, L: el(body, "div", "hp-col"), R: el(body, "div", "hp-col"), foot };

// "visible" = this page is on screen (connected, shown, in view). Floating pieces follow it.
let inView = typeof IntersectionObserver === "undefined", vis = false;
const check = () => { const v = root.isConnected && inView && root.getClientRects().length > 0; if (v !== vis) { vis = v; X.emit("visible", v); } };
X.emit("visible", false);
if (!preview && typeof IntersectionObserver !== "undefined") { const io = new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; check(); }); io.observe(root); X.dispose(() => io.disconnect()); }
if (!preview && typeof ResizeObserver !== "undefined") { const ro = new ResizeObserver(check); ro.observe(root); X.dispose(() => ro.disconnect()); }

// ---------- load modules (compiled once per file change) ----------
const MP = `${K.scripts}/HomepageModules.md`;
const mf = A.vault.getAbstractFileByPath(MP);
if (!mf) throw new Error("Cannot find " + MP);
if (!hp.mods || hp.mods.mtime !== mf.stat.mtime) {
  const raw = (await A.vault.cachedRead(mf)).replace(/\r\n/g, "\n");
  const mt = raw.match(new RegExp(TICKS + "js\\n([\\s\\S]*?)\\n" + TICKS));
  if (!mt) throw new Error("No js block in " + MP);
  const code = mt[1];
  const info = { mtime: mf.stat.mtime, build: +(code.match(/@build (\d+)/) || [])[1], contract: +(code.match(/@contract (\d+)/) || [])[1], list: [] };
  code.split(/^\/\/== /m).slice(1).forEach(part => {
    const nl = part.indexOf("\n"), [name, ...opts] = part.slice(0, nl).trim().split(/\s+/);
    const o = Object.fromEntries(opts.map(s => s.split("=")));
    const md = { name, slot: o.slot, flag: o.flag, needs: (o.needs || "").split(",").filter(Boolean) };
    try { md.fn = new AF("X", "slot", part.slice(nl + 1)); } catch (e) { md.err = e; }
    info.list.push(md);
  });
  hp.mods = info;
}
const mods = hp.mods;
if (mods.contract !== CONTRACT) throw new Error(`HomepageModules expects glue contract ${mods.contract}, this glue is ${CONTRACT}. Re-copy both files.`);
X.versions = `glue ${BUILD} · modules ${mods.build}`;
const fail = (md, e, why) => { console.error("homepage: module", md.name, e); el(md.slot ? X.slots[md.slot] : X.slots.foot, "section", "hp-card hp-err", `Module “${md.name}” ${why || "failed"}: ${e?.message ?? e}`); };
if (mods.build !== BUILD) el(X.slots.top, "div", "hp-card hp-err", `Scripts out of sync (glue build ${BUILD}, modules build ${mods.build}). Re-copy both files.`);

// ---------- run: build every module, then start them (load data) ----------
const ok = {}, starts = [];
for (const md of mods.list) {
  if ((md.flag && !K[md.flag]) || K.off.includes(md.name)) continue;
  if (md.err) { fail(md, md.err, "has a syntax error"); continue; }
  if (md.needs.some(n => !ok[n])) continue;
  const s = performance.now();
  try {
    const api = await md.fn(X, X.slots[md.slot]);
    X.m[md.name] = api || {};
    ok[md.name] = true;
    if (api?.start) starts.push([md, api.start]);
  } catch (e) { fail(md, e); }
  X.time[md.name] = performance.now() - s;
}
for (const [md, start] of starts) {
  const s = performance.now();
  try { await start(); } catch (e) { fail(md, e, "failed while loading"); }
  X.time[md.name] = (X.time[md.name] || 0) + performance.now() - s;
}
const ms = Math.round(performance.now() - t0);
if (!preview) { // the first build after launching Obsidian is always slow (cold caches): never judge speed from it
  if (!lite && !X.m.tasks?.fresh && hp.warm) store.set("hp-auto", { ms, ts: Date.now() });
  hp.warm = true;
}
X.emit("built", ms);
if (!preview) { hp.root = root; hp.key = key; }
```
