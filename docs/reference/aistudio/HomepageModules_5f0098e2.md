```js
// HomepageModules: every homepage feature as its own block. Each block runs in a safe wrapper: if one fails, the rest still render.
// Header format:  //== name  slot=top|L|R|foot  needs=other,modules  flag=<config key that must be on>
// A module gets X (shared context) and `slot` (the element it renders into) and may return an API; `start` runs after everything is built.
// @build 2
// @contract 1

//== data
const { A, K, here, under, today, todayStr, norm, date } = X;
const pad = n => String(n).padStart(2, "0");
const ymd = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const num = v => { const n = parseFloat(v); return isNaN(n) ? 999 : n; };
const files = A.vault.getMarkdownFiles();
const fmOf = f => A.metadataCache.getFileCache(f)?.frontmatter ?? {};
const V = { dailyNames: new Set(), pool: [], nursing: [], study: [], notes: 0, lessons: [], subjects: [], studied: new Map() };
for (const f of files) {
  const p = f.path;
  if (under(p, K.templates)) continue;
  V.notes++;
  if (under(p, K.daily)) { V.dailyNames.add(f.basename); continue; }
  if (p === here || under(p, K.scripts)) continue;
  V.pool.push(f);
  if (!under(p, K.nursing)) continue;
  V.nursing.push(f);
  const fm = fmOf(f), ty = norm(fm.type);
  if (ty === "lesson" || ty === "project") { // only real study notes count toward streak / review (not subject notes, covers, colours...)
    V.study.push(f);
    const d = ymd(f.stat.mtime);
    V.studied.set(d, (V.studied.get(d) || 0) + 1);
  }
  if (fm.type === "lesson" && (!K.term || norm(fm.term) === K.term)) V.lessons.push({ f, fm });
  else if (fm.type === "subject") V.subjects.push({ f, fm });
}
const dates = [...V.dailyNames].filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort();
const daysActive = dates.length ? Math.round(today.diff(date(dates[0]), "days").days) : 0;
let streak = 0, walk = V.studied.has(todayStr) ? today : today.minus({ days: 1 });
while (V.studied.has(walk.toISODate())) { streak++; walk = walk.minus({ days: 1 }); }
const cutoff = Date.now() - K.reviewDays * 864e5;
const stale = V.study.filter(f => f.stat.mtime < cutoff).sort((a, b) => a.stat.mtime - b.stat.mtime);

const rawQ = [];
V.lessons.forEach(({ f, fm }) => {
  const s = String(fm.quiz ?? "").trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) && s >= todayStr) rawQ.push({ date: s, topic: String(fm.topic ?? f.basename), path: f.path, code: String(fm.course_number ?? ""), unit: fm.unit, sub: fm.sub_unit, name: String(fm.quiz_name ?? "").trim() });
});
rawQ.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : num(a.sub) - num(b.sub));
const quizzes = [];
rawQ.forEach(q => { // one quiz per course per day (same quiz_name, or unnamed), even if several lessons carry the same date
  const g = quizzes.find(x => x.date === q.date && x.code === q.code && (!x.name || !q.name || x.name === q.name));
  if (!g) quizzes.push({ ...q, count: 1, topics: [q.topic] });
  else { g.count++; g.topics.push(q.topic); if (!g.name && q.name) g.name = q.name; if (String(g.unit) !== String(q.unit)) g.mixed = true; }
});
// the quiz_name property wins (e.g. "Practical Exam 3"); otherwise fall back to the lesson topic / unit
quizzes.forEach(q => { if (q.name) q.topic = q.name; else if (q.count > 1) q.topic = !q.mixed && q.unit != null ? `Unit ${q.unit} quiz` : `${q.topics[0]} + ${q.count - 1} more`; });
const quizByDay = {};
quizzes.forEach(q => { (quizByDay[q.date] = quizByDay[q.date] || []).push(q.topic); });

// current lesson: most recently touched ongoing one, else the next lesson not done
const ordered = [...V.lessons].sort((a, b) => num(a.fm.unit) - num(b.fm.unit) || num(a.fm.sub_unit) - num(b.fm.sub_unit));
const ongoing = V.lessons.filter(l => norm(l.fm.status) === "ongoing").sort((a, b) => b.f.stat.mtime - a.f.stat.mtime)[0];
const pick = ongoing || ordered.find(l => norm(l.fm.status) !== "done");
const now = pick ? { lesson: pick, resume: !!ongoing } : null;

const coverUrl = (fm, path) => {
  if (!fm.image) return null;
  const name = String(fm.image).replace(/^\[\[|\]\]$/g, "").split("|")[0];
  const f = A.metadataCache.getFirstLinkpathDest(name, path);
  return f ? A.vault.getResourcePath(f) : null;
};

async function openDaily(k, newTab) {
  const path = `${K.daily}/${k}.md`;
  let file = A.vault.getAbstractFileByPath(path);
  if (!file && k > todayStr) return; // never create a daily note for a future day
  let applyCore = null;
  if (!file) {
    let tplPath = K.template
      || A.plugins?.plugins?.["periodic-notes"]?.settings?.daily?.template
      || A.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options?.template;
    if (tplPath && !tplPath.endsWith(".md")) tplPath += ".md";
    const tpl = tplPath ? A.vault.getAbstractFileByPath(tplPath) : null;
    const templater = A.plugins?.plugins?.["templater-obsidian"]?.templater;
    if (tpl && templater) file = await templater.create_new_note_from_template(tpl, A.vault.getAbstractFileByPath(K.daily) ?? K.daily, k, false);
    if (!file) { file = await A.vault.create(path, ""); applyCore = tpl; }
    V.dailyNames.add(k);
  }
  const leaf = A.workspace.getLeaf(newTab ? "tab" : false);
  await leaf.openFile(file);
  if (applyCore) {
    const core = A.internalPlugins?.getPluginById?.("templates")?.instance;
    if (core?.insertTemplate) await core.insertTemplate(applyCore);
    else await A.vault.modify(file, await A.vault.read(applyCore));
  }
}
return { V, stale, streak, daysActive, quizzes, quizByDay, now, coverUrl, openDaily };

//== tasks needs=data
const { A, K, dv, here, lite, todayStr, today, clean, store, haptic, tick, T } = X;
const iso = d => (d && d.toISODate) ? d.toISODate() : null;
// ---------- tasks: the only Dataview use, scoped to task_folders ----------
const isDaily = f => f === K.daily || f.startsWith(K.daily + "/");
function gather() {
  const cutoffName = today.minus({ days: K.taskDays }).toISODate();
  const nonDaily = K.taskFolders.filter(f => !isDaily(f));
  const use = lite && nonDaily.length ? nonDaily : K.taskFolders;
  const open = [];
  for (const f of use) {
    try {
      let src = dv.pages(`"${f}"`);
      if (!src.length && !isDaily(f)) src = dv.pages(`"${f}.md"`); // task_folders entry may be a single note
      let pg = src.where(p => p.file.path !== here);
      if (isDaily(f)) pg = pg.where(p => !/^\d{4}-\d{2}-\d{2}$/.test(p.file.name) || p.file.name >= cutoffName);
      pg.file.tasks.where(t => !t.completed).array().forEach(t => open.push(t));
    } catch (e) { console.warn("homepage: task scan failed for", f, e); }
  }
  // every open task is kept (due, scheduled or undated). kind: over = past due, today = due today, plan = scheduled for today or earlier (due later / no due), later = future, none = no dates
  const wk = today.plus({ days: 7 }).toISODate();
  const items = [], counts = {}, byDay = {};
  const add = (day, kind, text) => { counts[day] = (counts[day] || 0) + 1; const a = (byDay[day] = byDay[day] || []); if (a.length < 5) a.push({ k: kind, t: text }); };
  open.forEach(t => {
    const due = iso(t.due) || "", sch = iso(t.scheduled) || "";
    const when = [due, sch].filter(Boolean).sort()[0] || "";
    const tag = (String(t.text).match(/(?:^|\s)(#(?!remind)[\w\/-]+)/) || [])[1] || "";
    const kind = due && due < todayStr ? "over" : !when ? "none" : when <= todayStr ? (due === todayStr ? "today" : "plan") : "later";
    items.push({ text: t.text, path: t.path, line: t.line, due, sch, when, tag, kind });
    const label = clean(t.text) || t.text;
    if (due) add(due, "Due", label);
    if (sch && sch !== due) add(sch, "Plan", label);
  });
  const key = t => t.when || "9999";
  const byWhen = (a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0;
  const focus = items.filter(t => t.kind === "over" || t.kind === "today" || t.kind === "plan").sort(byWhen);
  const rest = items.filter(t => t.kind === "later" || t.kind === "none").sort(byWhen);
  return {
    open: open.length, counts, byDay,
    dueToday: items.filter(t => t.due === todayStr).length,
    todayCount: focus.filter(t => t.kind !== "over").length,
    overdue: focus.filter(t => t.kind === "over").length,
    focusTotal: focus.length, focus: focus.slice(0, 30),
    soon: rest.filter(t => t.when && t.when <= wk).slice(0, 30),
    later: rest.filter(t => !t.when || t.when > wk).slice(0, 30),
  };
}
const cache = store.get("hp-cache");
const usable = !!cache && cache.v === 2 && K.cacheMin > 0 && cache.day === todayStr && cache.lite === lite;
const tasks = {
  cached: usable ? cache.state : null,
  fresh: usable && Date.now() - cache.ts < K.cacheMin * 6e4,
  compute() {
    const st = gather();
    store.set("hp-cache", { v: 2, ts: Date.now(), day: todayStr, lite, state: st });
    return st;
  },
};

// complete a task through the Tasks plugin (done date + recurrence), falling back to a plain [x]
async function complete(t) {
  const f = A.vault.getAbstractFileByPath(t.path);
  if (!f) return false;
  haptic();
  const api = A.plugins?.plugins?.["obsidian-tasks-plugin"]?.apiV1;
  const snip = String(t.text || "").trim().slice(0, 24);
  const same = l => l != null && /^\s*(?:[-*+]|\d+[.)])\s+\[ \]/.test(l) && (!snip || l.includes(snip));
  let changed = false;
  await A.vault.process(f, data => {
    const lines = data.split("\n");
    let i = t.line;
    if (!same(lines[i])) { // the file changed since the list was cached: find the task by its text, nearest to the old line
      let best = -1;
      if (snip) lines.forEach((l, j) => { if (same(l) && (best < 0 || Math.abs(j - t.line) < Math.abs(best - t.line))) best = j; });
      i = best;
    }
    if (i < 0) return data;
    const src = lines[i];
    let out = null;
    try { out = api?.executeToggleTaskDoneCommand?.(src, t.path); } catch (e) {}
    lines[i] = out ? out : src.replace("[ ]", "[x]");
    changed = true;
    return lines.join("\n");
  });
  store.set("hp-cache", null);
  if (!changed) apply(tasks.compute()); // the lists were out of date: reload them
  return changed;
}
const apply = st => { Object.assign(T, st, { loaded: true }); X.emit("tasks", true); };
tasks.complete = complete;
tasks.start = async () => { if (tasks.cached) apply(tasks.cached); if (!tasks.fresh) { await tick(); apply(tasks.compute()); } };
return tasks;

//== hero slot=top needs=data,tasks
const { K, hp, el, svg, ring, cap, haptic, store, MODES, S, T, date, today, todayStr, write } = X;
const { V, streak, quizByDay, quizzes, openDaily } = X.m.data;
const wkStart = today.minus({ days: (today.weekday - K.weekStart + 7) % 7 });

// ---------- hero: greeting, one summary line, weekly ring, settings gear ----------
const hero = el(slot, "div", "hp-hero");
const hh = el(hero, "div", "hp-hero-main");
const ht = el(hh, "div", "hp-hero-text");
const hr = new Date().getHours();
el(ht, "div", "hp-kicker", new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
el(ht, "div", "hp-greet", hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening");
const sub = el(ht, "div", "hp-sub");
const weekStudied = [...Array(7)].filter((_, i) => V.studied.has(wkStart.plus({ days: i }).toISODate())).length;
const ringEl = el(hh, "div", "hp-ring-lg");
ringEl.title = `${weekStudied} of 7 days studied this week`;
ringEl.innerHTML = `${ring(weekStudied / 7 * 113.1)}<b>${weekStudied}</b><small>of 7</small>`;
const streakChip = el(ht, "div", "hp-chip");
streakChip.innerHTML = `${svg("flame")}<span></span>`;
streakChip.querySelector("span").textContent = streak ? `${streak}-day streak` : "Start a streak";
const gear = el(hero, "div", "hp-gear");
gear.innerHTML = svg("sliders");

// settings sheet (mode, refresh): keeps the hero clean
const set = el(slot, "div", "hp-settings");
el(set, "div", "hp-set-lbl", "Layout");
const segL = el(set, "div", "hp-seg");
[["Compact", false], ["Wide", true]].forEach(([label, on]) => {
  const b = el(segL, "div", on === K.wide ? "is-on" : "", label);
  b.onclick = async () => { haptic(); b.textContent = "…"; await write.wide(on); setTimeout(X.rerender, 700); };
});
el(set, "div", "hp-set-lbl", "Speed mode");
const seg = el(set, "div", "hp-seg");
MODES.forEach(m => {
  const b = el(seg, "div", m === X.setMode ? "is-on" : "", cap(m));
  b.onclick = async () => { haptic(); b.textContent = "…"; await write.mode(m); setTimeout(X.rerender, 700); };
});
el(set, "div", "hp-set-lbl", "Money glance");
const segM = el(set, "div", "hp-seg");
[["Off", false], ["On", true]].forEach(([label, on]) => {
  const b = el(segM, "div", on === K.money ? "is-on" : "", label);
  b.onclick = async () => { haptic(); b.textContent = "…"; await write.money(on); setTimeout(X.rerender, 700); };
});
const info = el(set, "div", "hp-set-info", `Mode: ${X.modeLabel}`);
const rf = el(set, "div", "hp-btn", "Refresh data");
rf.onclick = () => { haptic(); store.set("hp-cache", null); hp.key = null; X.rerender(); };
gear.onclick = () => { haptic(); set.classList.toggle("is-open"); };

// ---------- week strip inside the hero: day pills, task / quiz dots, day sheet, week navigation ----------
const wk = el(hero, "div", "hp-wk");
const wh = el(wk, "div", "hp-wk-head");
const range = el(wh, "span", "hp-wk-range");
const nav = el(wh, "div", "hp-nav");
const prev = el(nav, "span", "hp-navb"); prev.innerHTML = svg("left");
const reset = el(nav, "span", "hp-navb hp-reset", "Today");
const next = el(nav, "span", "hp-navb"); next.innerHTML = svg("right");
const strip = el(wk, "div", "hp-strip");
const sheet = el(wk, "div", "hp-sheet");
let sel = null;
const cols = {};

function renderSheet() {
  sheet.replaceChildren();
  sheet.classList.toggle("is-open", !!sel);
  if (!sel) return;
  el(sheet, "div", "hp-sheet-title", date(sel).toFormat("cccc, LLL d"));
  const items = [...(quizByDay[sel] || []).map(t => ["Quiz", t]), ...(T.byDay[sel] || []).map(x => [x.k, x.t])];
  if (!items.length) el(sheet, "div", "hp-sheet-line", T.loaded ? "Nothing scheduled" : "Loading…");
  items.slice(0, 5).forEach(([kind, t]) => {
    const r = el(sheet, "div", "hp-sheet-line");
    el(r, "em", kind === "Quiz" ? "is-quiz" : "", kind);
    el(r, "span", "", t);
  });
  const key = sel;
  if (key <= todayStr || V.dailyNames.has(key)) {
    const b = el(sheet, "div", "hp-btn", V.dailyNames.has(key) ? "Open daily note" : "Create daily note");
    b.onclick = e => { haptic(); openDaily(key, e.ctrlKey || e.metaKey); };
  }
}
function select(k) {
  if (sel && cols[sel]) cols[sel].classList.remove("is-sel");
  sel = sel === k ? null : k;
  if (sel && cols[sel]) cols[sel].classList.add("is-sel");
  renderSheet();
}
function renderWeek() {
  const start = wkStart.plus({ days: S.off * 7 });
  const days = [...Array(7)].map((_, i) => start.plus({ days: i }));
  range.textContent = `${days[0].toFormat("LLL d")} – ${days[6].toFormat(days[0].month === days[6].month ? "d" : "LLL d")}`;
  reset.style.display = S.off ? "" : "none";
  strip.replaceChildren();
  const wkDays = [];
  days.forEach((d, i) => {
    const k = d.toISODate();
    const n = T.counts[k] || 0, q = (quizByDay[k] || []).length, st = V.studied.get(k) || 0;
    const col = el(strip, "div", ["hp-dcol", k === todayStr && "is-today", k === sel && "is-sel", k < todayStr && "is-past"].filter(Boolean).join(" "));
    cols[k] = col;
    el(col, "small", "", d.toFormat("ccc"));
    const chip = el(col, "b", st ? "is-studied" : "", String(d.day));
    const dots = el(col, "span", "hp-dots");
    for (let j = 0; j < Math.min(n, 3); j++) el(dots, "i", "is-task");
    if (q) el(dots, "i", "is-quiz");
    wkDays.push({ k, day: d.day, n, q, st });
    let timer = null, long = false;
    col.addEventListener("pointerdown", () => { long = false; timer = setTimeout(() => { if (k > todayStr && !V.dailyNames.has(k)) return; long = true; haptic(); openDaily(k, false); }, 550); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(ev => col.addEventListener(ev, () => clearTimeout(timer)));
    col.oncontextmenu = ev => ev.preventDefault();
    col.onclick = () => { if (long) { long = false; return; } haptic(); select(k); };
  });
  X.emit("week", wkDays);
}
const step = n => { haptic(); S.off += n; sel = null; renderWeek(); renderSheet(); };
prev.onclick = () => step(-1);
next.onclick = () => step(1);
reset.onclick = () => { haptic(); S.off = 0; sel = null; renderWeek(); renderSheet(); };

const paintSub = () => {
  const n = T.loaded ? (T.todayCount || 0) + (T.overdue || 0) : 0;
  const taskTxt = n ? `${n} task${n > 1 ? "s" : ""} to do${T.overdue ? ` (${T.overdue} overdue)` : ""}` : "";
  const nq = quizzes[0], qd = nq ? X.daysTo(nq.date) : 99;
  const quizTxt = nq && qd <= 7 ? `${nq.code ? nq.code + " " : ""}quiz ${qd === 0 ? "today" : qd === 1 ? "tomorrow" : `in ${qd} days`}` : "";
  sub.textContent = [taskTxt, quizTxt].filter(Boolean).join(" · ") || "Nothing urgent today";
};
X.on("tasks", full => { paintSub(); renderWeek(); if (full) renderSheet(); });
X.on("pickday", k => { if (sel !== k) select(k); hero.scrollIntoView?.({ behavior: "smooth", block: "start" }); });
X.on("built", ms => { info.textContent = `Mode: ${X.modeLabel} · last build ${ms} ms · ${X.slowest()} · ${X.versions}`; });
renderWeek();
paintSub();
return { el: hero, weekStudied };

//== quiz slot=L needs=data
const { el, svg, haptic, date, daysTo, openNote } = X;
const { quizzes, now } = X.m.data;
// ---------- next quiz (big) + continue lesson (small row) ----------
const qz = quizzes[0];
if (qz || now) {
  const n = qz ? daysTo(qz.date) : 99;
  const c = el(slot, "section", `hp-card hp-quiz hp-s1 ${n <= 3 ? "hp-o" : "hp-c"}`);
  const top = el(c, "div", "hp-quiz-top");
  if (qz) {
    const d = date(qz.date);
    const tile = el(top, "div", "hp-date");
    el(tile, "small", "", d.toFormat("LLL"));
    el(tile, "b", "", d.toFormat("d"));
    const inf = el(top, "div", "hp-quiz-info");
    el(inf, "div", "hp-kicker", "Next quiz");
    el(inf, "div", "hp-quiz-title", qz.topic);
    el(inf, "div", "hp-quiz-meta", [qz.code, !qz.mixed && qz.unit != null && `Unit ${qz.unit}`, qz.count > 1 ? `${qz.count} lessons` : qz.sub != null && `Lesson ${qz.sub}`].filter(Boolean).join(" · ") || d.toFormat("cccc"));
    const cd = el(top, "div", "hp-count" + (n <= 1 ? " is-soon" : ""));
    el(cd, "b", "", n === 0 ? "Today" : String(n));
    if (n > 0) el(cd, "small", "", n === 1 ? "day" : "days");
    const track = el(c, "div", "hp-track");
    el(track, "i").style.setProperty("--w", `${Math.max(8, Math.round((1 - Math.min(n, 14) / 14) * 100))}%`);
    const cap2 = el(c, "div", "hp-qcap");
    el(cap2, "span", "", d.toFormat("cccc, LLL d"));
    el(cap2, "span", "", n === 0 ? "Good luck!" : n <= 3 ? "Getting close" : "");
    const more = quizzes.slice(1, 3);
    if (more.length) {
      const row = el(c, "div", "hp-qrow");
      more.forEach(x => {
        const ch = el(row, "span", "hp-qchip");
        el(ch, "em", "", date(x.date).toFormat("LLL d"));
        el(ch, "span", "", x.topic);
        ch.onclick = e => { e.stopPropagation(); haptic(); openNote(x.path, e); };
      });
    }
    c.onclick = e => { haptic(); openNote(qz.path, e); };
  } else {
    el(top, "span", "hp-ico").innerHTML = svg("calendar");
    const inf = el(top, "div", "hp-quiz-info");
    el(inf, "div", "hp-kicker", "Next quiz");
    el(inf, "div", "hp-quiz-title", "No quiz scheduled");
    el(inf, "div", "hp-quiz-meta", "Add a date to a lesson's quiz property");
  }
  if (now) {
    const { lesson, resume } = now, fm = lesson.fm;
    const row = el(c, "div", "hp-cont");
    el(row, "span", "hp-cont-ico").innerHTML = svg("play");
    const tx = el(row, "div", "hp-cont-text");
    el(tx, "small", "", resume ? "Continue" : "Up next");
    el(tx, "span", "", `${fm.topic ?? lesson.f.basename} · Lesson ${fm.sub_unit ?? "?"}`);
    el(row, "span", "hp-cont-go").innerHTML = svg("right");
    row.onclick = e => { e.stopPropagation(); haptic(); openNote(lesson.f.path, e); };
  }
} else X.slots.body.classList.add("hp-noquiz");

//== stats slot=R needs=data
const { el, svg, haptic, lite, T } = X;
const { streak, stale } = X.m.data;
const setNum = (e, v, suf = "") => { // count-up (skipped in lite mode)
  const to = Number(v), from = e._v || 0;
  e._v = to;
  if (lite || X.noIntro || !isFinite(to) || from === to) { e.textContent = (isFinite(to) ? to : v) + suf; return; }
  const t1 = performance.now();
  const frame = t => { const p = Math.min(1, (t - t1) / 600); e.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))) + suf; if (p < 1) requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
};

// ---------- stats: tap to jump into the queue ----------
const sblock = el(slot, "section", "hp-block hp-s3");
const shd = el(sblock, "div", "hp-sec");
el(shd, "span", "", "Today");
el(shd, "em", "", new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }));
const stats = el(sblock, "div", "hp-stats");
const sv = {};
[["due", "calendar", "To do today", "c", () => X.m.queue?.goQueue("focus", "today")],
 ["over", "alert", "Overdue", "o", () => X.m.queue?.goQueue("focus", "over")],
 ["streak", "flame", "Streak", "o", null],
 ["review", "book", "To review", "c", () => X.m.queue?.goQueue("review")]].forEach(([key, ic, label, tone, fn], i) => {
  const t = el(stats, "div", `hp-stat hp-${tone}`);
  t.style.setProperty("--i", String(i));
  t.innerHTML = `<span class="hp-ico">${svg(ic)}</span><b></b><small>${label}</small>`;
  sv[key] = t.querySelector("b");
  if (fn) t.onclick = () => { haptic(); fn(); };
});
setNum(sv.streak, streak, "d");
setNum(sv.review, stale.length);
const paint = () => {
  if (T.loaded) { setNum(sv.due, T.todayCount || 0); setNum(sv.over, T.overdue || 0); } else { sv.due.textContent = "–"; sv.over.textContent = "–"; }
};
paint();
X.on("tasks", paint);
return { block: sblock };

//== money flag=money needs=data
const { A, K, el, svg, haptic, lite, store, tick, hp, today, openNote } = X;
const { V } = X.m.data;
const fmt = n => K.currency + Math.round(n).toLocaleString("en-US");
const moneyCount = (e, to) => { // count-up for the money amount (skipped in lite mode)
  if (lite || X.noIntro || !(to > 0)) { e.textContent = fmt(to); return; }
  e.textContent = fmt(0);
  const t1 = performance.now();
  const frame = t => { const p = Math.min(1, (t - t1) / 700); e.textContent = fmt(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
};

// ---------- money glance: reads [amount:: ] fields under the "Spent" / "Received" headings of recent daily notes ----------
const host = X.m.stats?.block || X.slots.R;
let mBody = null;
{
  const hidden = store.get("hp-mhide") === true;
  const mc = el(host, "section", `hp-card hp-c hp-money${hidden ? " is-hidden" : ""}`);
  const mh = el(mc, "div", "hp-head");
  el(mh, "span", "hp-label", "Money");
  const eye = el(mh, "span", "hp-eye");
  eye.innerHTML = svg(hidden ? "eyeoff" : "eye");
  eye.onclick = e => { e.stopPropagation(); haptic(); const v = !mc.classList.contains("is-hidden"); mc.classList.toggle("is-hidden", v); eye.innerHTML = svg(v ? "eyeoff" : "eye"); store.set("hp-mhide", v); };
  mBody = el(mc, "div", "hp-m-body");
  for (let i = 0; i < 2; i++) el(mBody, "div", "hp-skel");
  mc.onclick = e => { haptic(); openNote(K.budget, e); };
}
function parseMoney(txt) {
  let sec = "", spent = 0, recv = 0;
  const cats = {};
  for (const line of txt.split("\n")) {
    if (/^#{1,6}\s/.test(line)) { sec = /received/i.test(line) ? "r" : /spent/i.test(line) ? "s" : ""; continue; }
    const m = sec && line.match(/\[amount::\s*([\d,]*\.?\d+)\s*\]/i);
    if (!m) continue;
    const v = parseFloat(m[1].replace(/,/g, ""));
    if (isNaN(v)) continue;
    if (sec === "r") { recv += v; continue; }
    spent += v;
    const c = ((line.match(/\[category::\s*([^\]]+)\]/i) || [])[1] || "other").trim().toLowerCase();
    cats[c] = (cats[c] || 0) + v;
  }
  return { spent, recv, cats };
}
async function loadMoney() {
  const memo = (hp.money = hp.money || {});
  const days = [...Array(K.moneyDays)].map((_, i) => today.minus({ days: K.moneyDays - 1 - i }).toISODate());
  const per = [], cats = {};
  let recvTotal = 0;
  for (const k of days) {
    const f = V.dailyNames.has(k) ? A.vault.getAbstractFileByPath(`${K.daily}/${k}.md`) : null;
    if (!f) { per.push(0); continue; }
    const key = `${f.path}|${f.stat.mtime}`;
    const r = memo[key] || (memo[key] = parseMoney(await A.vault.cachedRead(f)));
    per.push(r.spent);
    recvTotal += r.recv;
    for (const c in r.cats) cats[c] = (cats[c] || 0) + r.cats[c];
  }
  const total = per.reduce((a, b) => a + b, 0);
  mBody.replaceChildren();
  const main = el(mBody, "div", "hp-m-main");
  const left = el(main, "div", "hp-m-left");
  el(left, "small", "", "Spent today");
  moneyCount(el(left, "b", "hp-amt"), per[per.length - 1]);
  const bars = el(main, "div", "hp-mbars");
  const mx = Math.max(...per, 1);
  per.forEach((v, i) => {
    const b = el(bars, "i", i === per.length - 1 ? "is-today" : "");
    b.style.height = `${Math.max(8, Math.round(v / mx * 100))}%`;
    b.title = `${days[i]} ${fmt(v)}`;
  });
  const foot = el(mBody, "div", "hp-m-foot");
  el(foot, "span", "hp-amt", `${K.moneyDays} days ${fmt(total)}`);
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
  if (top && total) el(foot, "span", "hp-tag", `${top[0]} ${Math.round(top[1] / total * 100)}%`);
  if (recvTotal) el(foot, "span", "hp-tag is-recv hp-amt", `+${fmt(recvTotal)} received`);
  if (!total && !recvTotal) el(foot, "span", "", "Nothing logged this week");
}
return { start: async () => {
  await tick();
  try { await loadMoney(); } catch (e) { mBody.replaceChildren(); el(mBody, "div", "hp-empty", "Couldn't read the daily notes."); console.warn("homepage: money", e); }
} };

//== queue slot=L needs=data,tasks
const { el, svg, clean, rel, haptic, S, T, date, todayStr, openNote, K } = X;
const { V, stale } = X.m.data;
// ---------- queue: Focus / Review / Recent in one tabbed card ----------
const q = el(slot, "section", "hp-card hp-queue hp-s4");
const qhd = el(q, "div", "hp-head");
el(qhd, "span", "hp-label", "Queue");
const qMeta = el(qhd, "span", "hp-meta");
const tabs = el(q, "div", "hp-tabs");
const TABS = [["focus", "Focus"], ["review", "Review"], ["recent", "Recent"]];
const tabEls = {}, tabCount = {};
TABS.forEach(([key, label]) => {
  const t = el(tabs, "div", "hp-tab", label);
  tabCount[key] = el(t, "small");
  t.onclick = () => { haptic(); q.classList.add("hp-live"); setTab(key); };
  tabEls[key] = t;
});
const ind = el(tabs, "span", "hp-ind");
const bar = el(q, "div", "hp-filters");
const panel = el(q, "div", "hp-panel");
let items = [], showAll = false, recent = null;

function renderBar() {
  bar.replaceChildren();
  if (S.tab === "focus") {
    [["all", "Now"], ["today", "Today"], ["over", "Overdue"], ["soon", "Soon"], ["later", "Later"]].forEach(([k, l]) => {
      const c = el(bar, "span", k === S.filter ? "hp-fchip is-on" : "hp-fchip", l);
      c.onclick = () => { haptic(); S.filter = k; showAll = false; renderBar(); renderPanel(); };
    });
  } else if (S.tab === "review" && stale.length) {
    const c = el(bar, "span", "hp-fchip is-on");
    c.innerHTML = `${svg("shuffle")}<span>Surprise me</span>`;
    c.onclick = e => { haptic(); openNote(stale[Math.floor(Math.random() * stale.length)].path, e); };
  }
}
function addRow(it, cls) {
  const r = el(panel, "div", `hp-row ${cls || ""}`);
  r.dataset.i = String(items.length);
  r.style.setProperty("--i", String(Math.min(items.length, 8)));
  items.push(it);
  return r;
}
function fileRow(f, tone) {
  const r = addRow({ file: f });
  const b = el(r, "div", "hp-row-body");
  el(b, "div", "hp-row-title", f.basename);
  el(b, "div", "hp-row-sub", f.parent?.name ?? "");
  el(r, "span", `hp-pill hp-${tone}`, rel(f.stat.mtime));
}
function renderPanel() {
  panel.replaceChildren();
  items = [];
  if (S.tab === "focus") {
    if (!T.loaded) { for (let i = 0; i < 3; i++) el(panel, "div", "hp-skel"); return; }
    const pool = S.filter === "soon" ? (T.soon || []) : S.filter === "later" ? (T.later || []) : T.focus;
    const all = pool.filter(t => S.filter === "today" ? t.kind !== "over" : S.filter === "over" ? t.kind === "over" : true);
    const dl = d => d === todayStr ? "today" : date(d).toFormat("LLL d");
    if (!all.length) el(panel, "div", "hp-empty", S.filter === "all" ? "Nothing due. Enjoy the quiet." : S.filter === "soon" ? "Nothing coming up this week." : S.filter === "later" ? "Nothing else on the list." : "Nothing here.");
    (showAll ? all : all.slice(0, K.focusLimit)).forEach(t => {
      const r = addRow({ task: t });
      el(r, "span", "hp-check");
      const b = el(r, "div", "hp-row-body");
      el(b, "div", "hp-row-title", clean(t.text) || t.text);
      const m = el(b, "div", "hp-meta-row");
      if (t.kind === "over") el(m, "span", "hp-due is-over", `Overdue · ${dl(t.due)}`);
      else if (t.kind === "today") el(m, "span", "hp-due", "Due today");
      else if (t.kind === "plan") {
        el(m, "span", "hp-due", t.sch === todayStr ? "Planned today" : `Planned · ${dl(t.sch)}`);
        if (t.due) el(m, "span", "hp-tag", `Due ${dl(t.due)}`);
      } else if (t.when) {
        if (t.sch && (!t.due || t.sch <= t.due)) el(m, "span", "hp-due", `Starts ${dl(t.sch)}`);
        if (t.due) el(m, "span", "hp-tag", `Due ${dl(t.due)}`);
      } else el(m, "span", "hp-tag", "No date");
      if (t.tag) el(m, "span", "hp-tag", t.tag);
    });
    if (!showAll && all.length > K.focusLimit) el(addRow({ more: true }, "hp-more"), "span", "", `+${all.length - K.focusLimit} more`);
  } else if (S.tab === "review") {
    if (!stale.length) el(panel, "div", "hp-empty", "All caught up.");
    (showAll ? stale.slice(0, 40) : stale.slice(0, 6)).forEach(f => fileRow(f, "o"));
    if (!showAll && stale.length > 6) el(addRow({ more: true }, "hp-more"), "span", "", `+${stale.length - 6} more`);
  } else {
    recent = recent || [...V.pool].sort((a, b) => b.stat.mtime - a.stat.mtime).slice(0, K.recentLimit);
    recent.forEach(f => fileRow(f, "c"));
  }
}
function setTab(key) {
  S.tab = key;
  showAll = false;
  TABS.forEach(([k]) => tabEls[k].classList.toggle("is-on", k === key));
  ind.style.transform = `translateX(${TABS.findIndex(t => t[0] === key) * 100}%)`;
  renderBar();
  renderPanel();
}
function goQueue(tab, filter) {
  if (filter) S.filter = filter;
  setTab(tab);
  q.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
}
// one click handler for every row
panel.onclick = async e => {
  const r = e.target.closest(".hp-row");
  const it = r && items[+r.dataset.i];
  if (!it) return;
  if (it.more) { haptic(); showAll = true; renderPanel(); }
  else if (it.file) openNote(it.file.path, e);
  else if (e.target.closest(".hp-check")) {
    if (!(await X.m.tasks.complete(it.task))) return;
    r.classList.add("is-done");
    setTimeout(() => r.classList.add("is-gone"), 650);
    const t = it.task;
    T.focus = T.focus.filter(x => x !== t);
    T.soon = (T.soon || []).filter(x => x !== t);
    T.later = (T.later || []).filter(x => x !== t);
    T.open = Math.max(0, T.open - 1);
    if (t.kind === "over") { T.overdue = Math.max(0, T.overdue - 1); T.focusTotal = Math.max(0, T.focusTotal - 1); }
    else if (t.kind === "today" || t.kind === "plan") { T.todayCount = Math.max(0, (T.todayCount || 0) - 1); T.focusTotal = Math.max(0, T.focusTotal - 1); }
    if (t.due === todayStr) T.dueToday = Math.max(0, T.dueToday - 1);
    [t.due, t.sch !== t.due ? t.sch : ""].filter(Boolean).forEach(d => { T.counts[d] = Math.max(0, (T.counts[d] || 0) - 1); });
    X.emit("tasks", false);
  } else openNote(it.task.path, e);
};
const paintQ = () => {
  tabCount.focus.textContent = T.loaded ? T.focusTotal : "";
  const todo = (T.todayCount || 0) + (T.overdue || 0);
  qMeta.textContent = T.loaded && todo ? `${todo} to do` : "";
  tabCount.review.textContent = stale.length || "";
};
X.on("tasks", full => { paintQ(); if (full && S.tab === "focus") renderPanel(); });
// swipe left / right to change tab
let sx = null, sy = null;
panel.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
panel.addEventListener("touchend", e => {
  if (sx == null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  sx = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > 40) return;
  const i = TABS.findIndex(t => t[0] === S.tab) + (dx < 0 ? 1 : -1);
  if (TABS[i]) { haptic(); setTab(TABS[i][0]); }
}, { passive: true });
setTab(S.tab);
paintQ();
return { goQueue };

//== subjects slot=R needs=data
const { dv, el, svg, ring, haptic, lite, norm, openNote, daysTo } = X;
const { V, coverUrl, quizzes } = X.m.data;
const PRESETS = ["orange", "teal", "indigo", "rose", "green", "amber", "violet", "blue"];
const card = (parent, cls, label) => {
  const c = el(parent, "section", `hp-card ${cls}`);
  if (label) el(el(c, "div", "hp-head"), "span", "hp-label", label);
  return { c };
};
// copy the icon your icon plugin draws beside a link (same trick as the subject note)
function mirrorIcon(linkSpan, apply) {
  let used = false;
  const scan = () => {
    const a = linkSpan.querySelector("a");
    if (!a) return;
    linkSpan.querySelectorAll("svg, img, [class*='icon'], [class*='emoji']").forEach(n => {
      if (n === a || n.contains(a)) return;
      let top = n;
      while (top.parentElement && top.parentElement !== a && top.parentElement !== linkSpan) top = top.parentElement;
      if (top.textContent.trim().length > 4) return; // never grab the title text
      if (!used) { used = true; apply(top.cloneNode(true)); }
    });
  };
  scan();
  const mo = new MutationObserver(scan);
  mo.observe(linkSpan, { childList: true, subtree: true });
  setTimeout(() => mo.disconnect(), 5000);
}
// ---------- subjects shelf: colour + icon come from each subject note's own properties ----------
if (V.subjects.length) {
  const { c } = card(slot, "hp-shelf hp-o hp-s5", "Subjects");
  const rail = el(c, "div", "hp-rail");
  [...V.subjects].sort((a, b) => String(a.fm.course_number ?? "").localeCompare(String(b.fm.course_number ?? ""))).forEach(({ f, fm }) => {
    const code = String(fm.course_number ?? "");
    const ls = V.lessons.filter(l => String(l.fm.course_number ?? "") === code);
    const done = ls.filter(l => norm(l.fm.status) === "done").length;
    const pct = ls.length ? Math.round(done / ls.length * 100) : 0;
    const key = norm(fm.color);
    const s = el(rail, "div", "hp-subj");
    s.dataset.sj = PRESETS.includes(key) ? key : "orange";
    const cover = el(s, "div", "hp-subj-cover");
    const img = lite ? null : coverUrl(fm, f.path);
    if (img) cover.style.setProperty("--hp-cover", `url("${img}")`);
    const icon = el(cover, "div", "hp-subj-icon");
    icon.innerHTML = svg("book"); // fallback until the real icon is found
    if (!lite) {
      const lnk = dv.el("span", dv.fileLink(f.path, false, String(fm.course_title ?? f.basename)));
      lnk.style.display = "none";
      cover.appendChild(lnk);
      mirrorIcon(lnk, n => { icon.replaceChildren(n); icon.classList.add("has-icon"); });
    }
    el(cover, "span", "", code || "Subject");
    const rg = el(cover, "div", "hp-ring");
    rg.innerHTML = `${ring(pct * 1.131)}<span>${pct}</span>`;
    const b = el(s, "div", "hp-subj-body");
    el(b, "b", "", String(fm.course_title ?? f.basename));
    el(b, "small", "", ls.length ? `${done}/${ls.length} lessons done` : "No lessons yet");
    const qz = quizzes.find(q => q.code === code);
    if (qz) { const n = daysTo(qz.date); el(b, "span", "hp-subj-q", `Quiz · ${n === 0 ? "today" : n === 1 ? "tomorrow" : n + "d"}`); }
    s.onclick = e => { haptic(); openNote(f.path, e); };
  });
}

//== float needs=hero
if (X.preview) return {}; // a hover preview never gets a dock or slim bar
const { K, el, svg, haptic, lite, root, openNote } = X;
const hero = X.m.hero.el;
const doc = root.ownerDocument, win = doc.defaultView || window, fl = lite ? " is-lite" : "";


// ---------- floating dock (from the `shortcuts` property: "Label | target | icon"), sticks to the bottom ----------
const links = doc.body.createEl("div", { cls: "hp-links" + fl + (X.noIntro ? " hp-nointro" : "") });
K.shortcuts.forEach((s, i) => {
  const [label, target, icon] = s.split("|").map(x => x.trim());
  const b = el(links, "div", `hp-link ${i % 2 ? "hp-c" : "hp-o"}`);
  b.style.setProperty("--i", String(i));
  b.innerHTML = `<span class="hp-ico">${svg(icon)}</span><small></small>`;
  b.querySelector("small").textContent = label;
  b.onclick = e => { haptic(); openNote(target, e); };
});

// ---------- keep both aligned with the note's pane; show only while the page is on screen ----------
let vis = false;
function place() {
  const r = root.getBoundingClientRect();
  if (!r.width) return;
  links.style.left = r.left + r.width / 2 + "px";
  links.style.maxWidth = r.width + "px";
}
const sync = () => { place(); links.classList.toggle("is-on", vis); };
X.on("visible", v => { vis = v; sync(); }, true);
if (typeof IntersectionObserver !== "undefined") {
  const ioHero = new IntersectionObserver(es => {
    const e = es[es.length - 1];
    root.classList.toggle("hp-still", !e.isIntersecting); // pause the ambient animations while the hero is off screen
    sync();
  });
  ioHero.observe(hero);
  X.dispose(() => ioHero.disconnect());
}
if (typeof ResizeObserver !== "undefined") { const ro = new ResizeObserver(place); ro.observe(root); X.dispose(() => ro.disconnect()); }
win.addEventListener("resize", place);
X.dispose(() => { win.removeEventListener("resize", place); links.remove(); });

//== foot slot=foot needs=data
const { el } = X;
const { V, daysActive } = X.m.data;
const foot = el(slot, "div", "hp-foot");
X.on("built", ms => { foot.textContent = `${daysActive} days · ${V.notes} notes · ${V.nursing.length} nursing · ${V.dailyNames.size} daily notes · built in ${ms} ms`; });
```
