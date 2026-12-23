```js
// SubjectNote: shared script for every subject note. Each subject note is only properties + a small stub that loads this file.
// Subject header + Lessons + Projects. Uses the calling note's own properties.
// Optional properties on the subject note: color, term (default "final", or "all"), lesson_folder, lesson_template,
// anki (true/false), show_scores (true/false), term_1 (midterm score), term_2 (final score).
// Projects come from the `projects` property; + adds, Edit > x removes (never deletes the note).
const FOLDER = "01 - BS Nursing";
const STATUSES = ["not-started", "ongoing", "done"]; // tap a lesson's status pill to cycle through these

const A = dv.app;
let _md = null, _t = null; // cached file list + search debounce
const C = dv.current();
const SELF = A.vault.getAbstractFileByPath(C.file.path); // the real file object (needed for writing properties)
const FMS = (SELF && A.metadataCache.getFileCache(SELF)?.frontmatter) || {};
const prop = k => FMS[k] ?? C[k]; // the file's own properties first, so edits show right away
const TERM = String(prop("term") ?? "final"); // "all" shows every term
const sameSem = p => (p.semester == null || C.semester == null || String(p.semester) === String(C.semester)) && (p.year == null || C.year == null || String(p.year) === String(C.year));
const LITE = C.lite === true;
const LESSON_FOLDER = String(prop("lesson_folder") || FOLDER).trim().replace(/^["'\[]+|["'\]]+$/g, "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
const el = (parent, tag, cls, text) => {
  const e = parent.createEl(tag, { cls });
  if (text != null) e.textContent = text;
  return e;
};
const num = v => { const n = parseFloat(v); return isNaN(n) ? 999 : n; };
const norm = v => String(v ?? "").trim().toLowerCase();
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "";
const rel = ms => {
  const m = Math.floor((Date.now() - ms) / 60000);
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
};
// a real Dataview link: icon plugins decorate these like in a normal table
const linkEl = (path, text) => dv.el("span", dv.fileLink(path, false, text));
const openNote = (path, e) => A.workspace.openLinkText(path, C.file.path, e.ctrlKey || e.metaKey);

// ---------- data ----------
const today = dv.date("today");
const todayS = today.toFormat("yyyy-MM-dd");
const flag = (v, d) => v == null || v === "" ? d : !(v === false || ["false", "no", "off"].includes(norm(v)));
const flagStr = v => v === true || norm(v) === "true" ? true : v === false || norm(v) === "false" ? false : null;
const stNorm = v => String(v ?? "").toLowerCase().replace(/[^a-z\s-]/g, "").trim().replace(/\s+/g, "-"); // "🚫 not-started" -> "not-started"
const dstr = v => { if (v == null) return ""; if (v.toFormat) return v.toFormat("yyyy-MM-dd"); const t = String(v).trim().slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : ""; };
const fmtNum = n => String(Math.round(Number(n) * 100) / 100);
const clean = s => String(s ?? "").replace(/\s+/g, " ").trim();
const ankiState = p => { const t = norm(p.anki); return t === "done" ? "done" : ["na", "false", "no", "off"].includes(t) ? "na" : "todo"; };

const IC = {
  card: "<rect x='3' y='6' width='18' height='13' rx='2.5'/><path d='M7 3h10'/>",
  cardf: "<rect x='3' y='6' width='18' height='13' rx='2.5' fill='currentColor'/><path d='M7 3h10'/><path d='m9 12.5 2 2 4-4' stroke='#fff'/>"
};
const ico = (n, sz = 16) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

// lessons are read straight from the subject's own folder (no Dataview index needed, so changes show instantly)
const folderOk = !!A.vault.getAbstractFileByPath(LESSON_FOLDER) || A.vault.getMarkdownFiles().some(f => f.path.toLowerCase().startsWith(LESSON_FOLDER.toLowerCase() + "/"));
const lessons = [];
for (const f of A.vault.getMarkdownFiles()) {
  if (!f.path.toLowerCase().startsWith(LESSON_FOLDER.toLowerCase() + "/")) continue;
  const fm = A.metadataCache.getFileCache(f)?.frontmatter;
  if (!fm || fm.type !== "lesson" || String(fm.course_number ?? "") !== String(C.course_number ?? "")) continue;
  if (!sameSem(fm) || !(norm(TERM) === "all" || norm(fm.term) === norm(TERM))) continue;
  lessons.push({ ...fm, file: { path: f.path, name: f.basename } });
}
lessons.sort((a, b) => num(a.unit) - num(b.unit) || num(a.sub_unit) - num(b.sub_unit));
const stOf = p => stNorm(p.status);
let showScores = flag(prop("show_scores"), true);
let ankiOn = flag(prop("anki"), true);

// change properties on a lesson: the local copy updates at once, the file follows (null removes a property)
async function setProps(p, obj) {
  Object.assign(p, obj);
  Object.keys(obj).forEach(k => { if (obj[k] == null) delete p[k]; });
  const f = A.vault.getAbstractFileByPath(p.file.path);
  if (f) await A.fileManager.processFrontMatter(f, fm => { for (const k in obj) { if (obj[k] == null) delete fm[k]; else fm[k] = obj[k]; } });
}

// quiz info lives on the lesson: quiz (date), quiz_name, quiz_score, quiz_total, quiz_done (optional: empty = done once the date has passed)
function quizOf(p) {
  const date = dstr(p.quiz);
  const raw = p.quiz != null && !date ? String(p.quiz).trim() : ""; // old notes: text such as "Finished"
  const name = String(p.quiz_name ?? "").trim();
  const sc = p.quiz_score != null && p.quiz_score !== "" ? Number(p.quiz_score) : NaN;
  const tot = p.quiz_total != null && p.quiz_total !== "" ? Number(p.quiz_total) : NaN;
  if (!date && !name && isNaN(sc) && (!raw || raw === "-")) return null;
  const diff = date ? Math.round(dv.date(date).startOf("day").diff(today, "days").days) : null;
  const done = flagStr(p.quiz_done) ?? (/finish|done|taken|passed/i.test(raw) || (!!date && date < todayS));
  const graded = !isNaN(sc);
  return { key: [name, date, raw].join("|"), name, date, raw, diff, done, score: graded ? sc : null, total: tot > 0 ? tot : null, pct: graded && tot > 0 ? sc / tot * 100 : null };
}
function quizPill(q) {
  const label = q.name || "Quiz";
  if (q.score != null) return { text: `${label} · ${fmtNum(q.score)}${q.total ? "/" + fmtNum(q.total) : ""}`, tone: "done" };
  if (q.done) return { text: `✓ ${label} done`, tone: "done" };
  if (q.date) return { text: `${label} · ${q.diff === 0 ? "Today" : q.diff === 1 ? "Tomorrow" : dv.date(q.date).toFormat("LLL d")}`, tone: q.diff < 0 ? "past" : q.diff <= 3 ? "soon" : "" };
  return { text: label + (q.raw ? ` · ${cap(q.raw.toLowerCase())}` : ""), tone: "" };
}
// each quiz once, however many lessons share it
function allQuizzes() {
  const m = new Map();
  lessons.forEach(p => { const q = quizOf(p); if (!q) return; const e = m.get(q.key); if (e) e.lessons.push(p); else m.set(q.key, { ...q, lessons: [p] }); });
  return [...m.values()];
}

const root = dv.container.createEl("div", { cls: "sj-root" });
const section = title => {
  const s = el(root, "section", "sj-section");
  const h = el(s, "div", "sj-sec-head");
  el(h, "span", "sj-sec-title", title);
  return { s, meta: el(h, "span", "sj-sec-meta") };
};

// ---------- hero ----------
const hero = el(root, "div", "sj-hero");
const head = el(hero, "div", "sj-head");
const heroIcon = el(head, "div", "sj-hero-icon");
const headText = el(head, "div", "sj-head-text");
el(headText, "div", "sj-kicker", `SUBJECT · ${C.year ? "YEAR " + C.year + " · " : ""}SEMESTER ${C.semester ?? ""}`);
el(headText, "div", "sj-title", C.course_title ?? C.file.name);
const chips = el(hero, "div", "sj-chips");
function paintChips() {
  chips.replaceChildren();
  [C.course_number, C.units ? `${C.units} units` : null, C.room ? `Room ${C.room}` : null, C.instructor ? String(C.instructor) : null]
    .filter(Boolean).forEach(t => el(chips, "span", "", t));
  const qs = allQuizzes();
  const nxt = qs.filter(q => !q.done && q.date && q.diff >= 0).sort((a, b) => a.diff - b.diff)[0];
  if (nxt) el(chips, "span", "is-hl", nxt.diff === 0 ? "Quiz today" : nxt.diff === 1 ? "Quiz tomorrow" : `Quiz in ${nxt.diff} days`);
  if (showScores) {
    const g = qs.filter(q => q.pct != null);
    if (g.length) el(chips, "span", "is-hl", `Avg ${Math.round(g.reduce((t, q) => t + q.pct, 0) / g.length)}%`);
  }
  [["Midterm", prop("term_1")], ["Final", prop("term_2")]].forEach(([l, v]) => { if (v != null && String(v).trim() !== "") el(chips, "span", "is-hl", `${l} ${v}`); });
}
paintChips();
const prog = el(hero, "div", "sj-prog");
prog.innerHTML = `<div class="sj-prog-top"><span class="a"></span><span class="b"></span></div><div class="sj-bar"><div></div></div>`;
// ---------- gear: color presets + switches (palette lives in subject-paper.css as [data-sj="name"]) ----------
const PRESETS = ["orange", "teal", "indigo", "rose", "green", "amber", "violet", "blue"];
let color = PRESETS.includes(norm(prop("color"))) ? norm(prop("color")) : "orange";
root.dataset.sj = color;
const saveProp = (k, v) => SELF ? A.fileManager.processFrontMatter(SELF, fm => { fm[k] = v; }) : null;
const gear = el(hero, "div", "sj-gear");
gear.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>`;
const picker = el(root, "div", "sj-picker");
const prow = label => { const r = el(picker, "div", "sj-prow"); el(r, "span", "sj-picker-l", label); return r; };
const swatches = {};
const swRow = prow("Color");
PRESETS.forEach(k => {
  const sw = el(swRow, "span", k === color ? "sj-sw is-on" : "sj-sw");
  sw.dataset.sj = k;
  sw.title = cap(k);
  swatches[k] = sw;
  sw.onclick = async () => {
    swatches[color].classList.remove("is-on");
    color = k;
    sw.classList.add("is-on");
    root.dataset.sj = k; // instant; the property write makes it stick
    await saveProp("color", k);
  };
});
const toggle = (label, on, fn) => {
  const seg = el(prow(label), "div", "sj-seg");
  [["Off", false], ["On", true]].forEach(([t, v]) => {
    const x = el(seg, "div", v === on ? "is-on" : "", t);
    x.onclick = () => { seg.querySelectorAll("div").forEach(n => n.classList.remove("is-on")); x.classList.add("is-on"); fn(v); };
  });
};
toggle("Scores", showScores, v => { showScores = v; renderScores(); paintChips(); saveProp("show_scores", v); });
toggle("Anki", ankiOn, v => { ankiOn = v; renderLessons(); saveProp("anki", v); });
gear.onclick = () => picker.classList.toggle("is-open");

if (C.image && !LITE) {
  const name = (C.image.path ?? String(C.image)).replace(/^\[\[|\]\]$/g, "").split("|")[0];
  const f = A.metadataCache.getFirstLinkpathDest(name, C.file.path);
  if (f) hero.style.setProperty("--sj-cover", `url("${A.vault.getResourcePath(f)}")`);
}

// the note's own icon (shown at the top-left of the page by your icon plugin) moves into the hero
const setHeroIcon = n => { if (!heroIcon.firstChild) { heroIcon.replaceChildren(n); heroIcon.classList.add("has-icon"); } };
function findTitleIcon() {
  const view = dv.container.closest(".markdown-preview-view, .markdown-source-view");
  if (!view) return false;
  let found = false;
  for (const n of view.querySelectorAll("svg, img, [class*='emoji']")) {
    if (n.closest(".sj-root, .metadata-container, .block-language-dataviewjs, .block-language-tasks, .cm-embed-block")) continue;
    if (!(n.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING)) continue; // must sit above the hero
    // climb to the icon's own wrapper, but stop before any ancestor that also holds the properties or the hero
    let top = n;
    while (top.parentElement && !top.parentElement.querySelector(".metadata-container, .sj-root") && !top.parentElement.contains(hero)
      && !top.parentElement.matches(".markdown-preview-sizer, .cm-sizer, .cm-contentContainer, .cm-content, .markdown-preview-view, .markdown-source-view, .cm-scroller")) top = top.parentElement;
    if (top.contains(hero) || top.querySelector(".metadata-container, .sj-root")) continue;
    setHeroIcon(n.cloneNode(true));
    top.classList.add("sj-icon-src");
    found = true;
  }
  return found;
}
// keep checking for ~10s: icon plugins can redraw the icon after the page loads
let iconTries = 0;
const iconTimer = LITE ? null : setInterval(() => { if (findTitleIcon() || !hero.isConnected || ++iconTries > 50) clearInterval(iconTimer); }, 200);
// fallback: copy the icon from a link to this note (same trick as the lesson cards)
const selfLink = linkEl(C.file.path, C.file.name);
selfLink.style.display = "none";
hero.appendChild(selfLink);

// ---------- lessons ----------
const L = section("Lessons");
const metaTxt = el(L.meta, "span");
const newBtn = el(L.meta, "span", "sj-edit", "+ New");
const tabsEl = el(L.s, "div", "sj-tabs");
const sheetEl = el(L.s, "div", "sj-sheet");
const listEl = el(L.s, "div", "sj-list");
let filter = "all";
let done = 0, ongoing = 0;

function stats() {
  const sts = lessons.map(stOf);
  done = sts.filter(s => s === "done").length;
  ongoing = sts.filter(s => s === "ongoing").length;
  const pct = lessons.length ? Math.round(done / lessons.length * 100) : 0;
  prog.querySelector(".a").textContent = `${done}/${lessons.length} lessons done`;
  prog.querySelector(".b").textContent = `${pct}%`;
  prog.querySelector(".sj-bar div").style.width = `${pct}%`;
  metaTxt.textContent = `${done} of ${lessons.length} done`;
}
function refresh() { stats(); renderLessons(); renderScores(); paintChips(); }

function cycleStatus(p) {
  const i = STATUSES.indexOf(stOf(p));
  setProps(p, { status: i < 0 ? "ongoing" : STATUSES[(i + 1) % STATUSES.length] }).catch(console.error);
  refresh();
}

// copy the icon your icon plugin draws beside a link; the original is hidden so the title stays clean
function mirrorIcon(linkSpan, apply) {
  if (LITE) return;
  let used = false;
  const scan = () => {
    const a = linkSpan.querySelector("a");
    if (!a) return;
    linkSpan.querySelectorAll("svg, img, [class*='icon'], [class*='emoji']").forEach(n => {
      if (n === a || n.contains(a)) return;
      let top = n;
      while (top.parentElement && top.parentElement !== a && top.parentElement !== linkSpan) top = top.parentElement;
      if (top.textContent.trim().length > 4) return; // never hide the title text
      if (!used) { used = true; apply(top.cloneNode(true)); }
      top.classList.add("sj-icon-src");
    });
  };
  scan();
  const mo = new MutationObserver(scan);
  mo.observe(linkSpan, { childList: true, subtree: true });
  setTimeout(() => mo.disconnect(), 5000);
}
mirrorIcon(selfLink, setHeroIcon);

// ---------- one sheet area for "new lesson" and "quiz" forms ----------
const closeSheet = () => { sheetEl.replaceChildren(); sheetEl.classList.remove("is-open"); };
function openSheet(title) {
  sheetEl.replaceChildren();
  sheetEl.classList.add("is-open");
  el(sheetEl, "div", "sj-sheet-t", title);
  sheetEl.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
}
const field = (parent, ph, type = "text") => { const i = el(parent, "input", "sj-input"); i.type = type; i.placeholder = ph; return i; };
const sbtn = (parent, text, cls, fn) => { const b = el(parent, "span", "sj-btn " + cls, text); b.onclick = fn; return b; };

// ---------- new lesson: uses your Templater lesson template, creates the note in this subject's lesson_folder ----------
function newLessonSheet() {
  openSheet("New lesson");
  const last = lessons[lessons.length - 1];
  const lu = last ? parseFloat(last.unit) : NaN, ls = last ? parseFloat(last.sub_unit) : NaN;
  const r1 = el(sheetEl, "div", "sj-frow");
  const inU = field(r1, "Unit"); inU.inputMode = "numeric"; inU.value = isNaN(lu) ? "1" : String(lu);
  const inS = field(r1, "Lesson"); inS.inputMode = "numeric"; inS.value = isNaN(ls) ? "1" : String(ls + 1);
  const inT = field(sheetEl, "Lesson topic");
  const msg = el(sheetEl, "div", "sj-msg");
  const bar = el(sheetEl, "div", "sj-fbar");
  let busy = false;
  sbtn(bar, "Create", "is-main", async () => {
    if (busy) return;
    const unit = inU.value.trim(), sub = inS.value.trim(), topic = clean(inT.value);
    if (!unit || !sub || isNaN(parseFloat(unit)) || isNaN(parseFloat(sub))) { msg.textContent = "Unit and lesson must be numbers."; return; }
    if (!topic) { msg.textContent = "Add a topic."; return; }
    const folder = A.vault.getAbstractFileByPath(LESSON_FOLDER);
    if (!folder) { msg.textContent = `Folder not found: ${LESSON_FOLDER}. Create it, or set lesson_folder in this note's properties.`; return; }
    const templater = A.plugins?.plugins?.["templater-obsidian"]?.templater;
    if (!templater) { msg.textContent = "The Templater plugin is not enabled."; return; }
    const tplPath = String(prop("lesson_template") || "Templates/Lesson Template (Unit).md");
    const tpl = A.vault.getAbstractFileByPath(tplPath.endsWith(".md") ? tplPath : tplPath + ".md")
      || A.vault.getMarkdownFiles().find(f => /lesson template/i.test(f.basename));
    if (!tpl) { msg.textContent = `Lesson template not found (${tplPath}). Set lesson_template in this note's properties.`; return; }
    const name = `Unit ${unit}.${sub} - ${topic.replace(/[\\/:*?"<>|]/g, "-")}`;
    if (A.vault.getAbstractFileByPath(`${LESSON_FOLDER}/${name}.md`)) { msg.textContent = "A note with that name already exists."; return; }
    busy = true;
    msg.textContent = "Creating…";
    // the template skips its own prompts when these values are waiting
    window.__sjNewLesson = {
      course_number: String(C.course_number ?? ""), unit, sub_unit: sub, topic,
      semester: C.semester ?? 1, year: C.year ?? 1, term: norm(TERM) === "all" ? "final" : TERM, anki: ankiOn ? "todo" : "na"
    };
    let file = null;
    try { file = await templater.create_new_note_from_template(tpl, folder, name, false); }
    catch (e) { console.error(e); msg.textContent = "Could not create the note: " + e.message; }
    finally { delete window.__sjNewLesson; busy = false; }
    if (!file) { if (!msg.textContent.startsWith("Could")) msg.textContent = "The template did not create a note."; return; }
    closeSheet();
    await A.workspace.getLeaf(false).openFile(file);
  });
  sbtn(bar, "Cancel", "", closeSheet);
  inT.focus();
}
newBtn.onclick = () => { if (sheetEl.classList.contains("is-open")) closeSheet(); else newLessonSheet(); };

// ---------- quiz sheet: one quiz can cover several lessons; it is written to each of them ----------
const NO_QUIZ = { quiz: null, quiz_name: null, quiz_score: null, quiz_total: null, quiz_done: null };
function quizSheet(p) {
  const q0 = quizOf(p);
  const prev = q0 ? lessons.filter(x => quizOf(x)?.key === q0.key) : [];
  const sel = new Set(q0 ? prev.map(x => x.file.path) : [p.file.path]);
  openSheet(q0 ? "Edit quiz" : "Add quiz");
  const inName = field(sheetEl, "Quiz name (e.g. Quiz 2, Long quiz)"); inName.value = q0?.name ?? "";
  const r1 = el(sheetEl, "div", "sj-frow");
  const inDate = field(r1, "Date", "date"); inDate.value = q0?.date ?? "";
  const r2 = el(sheetEl, "div", "sj-frow");
  const inScore = field(r2, "Score (when released)"); inScore.inputMode = "decimal"; inScore.value = q0?.score != null ? fmtNum(q0.score) : "";
  const inTotal = field(r2, "Out of"); inTotal.inputMode = "decimal"; inTotal.value = q0?.total != null ? fmtNum(q0.total) : "";
  let st = q0 ? flagStr(p.quiz_done) : null;
  el(sheetEl, "div", "sj-sheet-t", "Status");
  const seg = el(sheetEl, "div", "sj-seg");
  [["Auto", null], ["Done", true], ["Pending", false]].forEach(([t, v]) => {
    const x = el(seg, "div", v === st ? "is-on" : "", t);
    x.onclick = () => { seg.querySelectorAll("div").forEach(n => n.classList.remove("is-on")); x.classList.add("is-on"); st = v; };
  });
  el(sheetEl, "div", "sj-hint", "Auto = done once the date has passed.");
  el(sheetEl, "div", "sj-sheet-t", "Covers these lessons");
  const row = el(sheetEl, "div", "sj-chiprow");
  lessons.forEach(x => {
    const c = el(row, "span", sel.has(x.file.path) ? "sj-pick is-on" : "sj-pick", `${x.unit ?? "?"}.${x.sub_unit ?? "?"} ${String(x.topic ?? x.file.name).slice(0, 22)}`);
    c.onclick = () => { if (sel.has(x.file.path)) sel.delete(x.file.path); else sel.add(x.file.path); c.classList.toggle("is-on", sel.has(x.file.path)); };
  });
  const msg = el(sheetEl, "div", "sj-msg");
  const bar = el(sheetEl, "div", "sj-fbar");
  sbtn(bar, "Save", "is-main", () => {
    const name = clean(inName.value), date = inDate.value;
    const sc = parseFloat(inScore.value.replace(/,/g, "")), tot = parseFloat(inTotal.value.replace(/,/g, ""));
    if (!name && !date) { msg.textContent = "Add a name or a date."; return; }
    if (!isNaN(sc) && !(tot > 0)) { msg.textContent = "Add what the quiz was out of."; return; }
    if (!sel.size) { msg.textContent = "Pick at least one lesson."; return; }
    const props = { quiz: date || null, quiz_name: name || null, quiz_score: isNaN(sc) ? null : sc, quiz_total: tot > 0 ? tot : null, quiz_done: st };
    const jobs = [];
    lessons.forEach(x => { if (sel.has(x.file.path)) jobs.push(setProps(x, props)); else if (prev.includes(x)) jobs.push(setProps(x, NO_QUIZ)); });
    Promise.all(jobs).catch(console.error);
    closeSheet();
    refresh();
  });
  if (q0) sbtn(bar, "Remove quiz", "is-warn", () => { Promise.all(prev.map(x => setProps(x, NO_QUIZ))).catch(console.error); closeSheet(); refresh(); });
  sbtn(bar, "Cancel", "", closeSheet);
}

function renderLessons() {
  tabsEl.replaceChildren();
  [["all", "All", lessons.length], ["ongoing", "Ongoing", ongoing], ["done", "Done", done]].forEach(([key, label, n]) => {
    const t = el(tabsEl, "div", key === filter ? "sj-tab is-active" : "sj-tab", label);
    el(t, "small", "", String(n));
    t.onclick = () => { filter = key; renderLessons(); };
  });

  listEl.replaceChildren();
  if (!folderOk) { el(listEl, "div", "sj-empty", `Folder not found: ${LESSON_FOLDER}. Set lesson_folder in this note's properties.`); return; }
  const shown = lessons.filter(p => filter === "all" || stOf(p) === filter);
  if (!shown.length) {
    const inF = A.vault.getMarkdownFiles().filter(f => f.path.toLowerCase().startsWith(LESSON_FOLDER.toLowerCase() + "/"));
    const les = inF.filter(f => A.metadataCache.getFileCache(f)?.frontmatter?.type === "lesson");
    const crs = les.filter(f => String(A.metadataCache.getFileCache(f).frontmatter.course_number ?? "") === String(C.course_number ?? ""));
    el(listEl, "div", "sj-empty", lessons.length ? "Nothing here yet." : `Nothing found in "${LESSON_FOLDER}": ${inF.length} notes there, ${les.length} are type: lesson, ${crs.length} match ${C.course_number}, ${lessons.length} left after semester ${C.semester} / year ${C.year} / term ${TERM}.`);
    return;
  }

  const unitStat = new Map();
  lessons.forEach(p => { const k = p.unit ?? "?"; const u = unitStat.get(k) || { n: 0, d: 0 }; u.n++; if (stOf(p) === "done") u.d++; unitStat.set(k, u); });
  const byUnit = new Map([["", shown]]); // one flat list; lessons are already sorted by unit, then lesson number

  for (const [unit, items] of byUnit) {
    const grid = el(listEl, "div", "sj-grid");
    items.forEach(p => {
      const st = stOf(p);
      const card = el(grid, "div", `sj-card is-${st || "none"}`);
      const badge = el(card, "div", "sj-badge");
      const body = el(card, "div", "sj-body");
      const title = el(body, "div", "sj-card-title");
      const ls = linkEl(p.file.path, String(p.topic ?? p.file.name));
      title.appendChild(ls);
      const sb = String(p.sub_unit ?? "").trim();
      const noSub = sb === "" || sb === "0";
      badge.textContent = noSub ? String(p.unit ?? "·") : sb; // shown only until an icon is found
      mirrorIcon(ls, n => { badge.replaceChildren(n); badge.classList.add("has-icon"); });
	  el(body, "div", "sj-card-meta", noSub ? `Unit ${p.unit ?? "?"}` : `Unit ${p.unit ?? "?"} · Lesson ${sb}`);
      // small tools row: confidence dots (tap: none, 1, 2, 3), Anki icon, "+ Quiz"
      const tools = el(body, "div", "sj-tools");
      const cf = Math.max(0, Math.min(3, Math.round(Number(p.confidence) || 0)));
      const dots = el(tools, "span", `sj-conf c${cf}`);
      dots.title = "Confidence: tap to change";
      for (let i = 1; i <= 3; i++) el(dots, "i", i <= cf ? "on" : "");
      dots.onclick = e => { e.stopPropagation(); setProps(p, { confidence: (cf + 1) % 4 || null }).catch(console.error); renderLessons(); };
      if (ankiOn) {
        const a = ankiState(p);
        const ab = el(tools, "span", `sj-anki is-${a}`);
        ab.innerHTML = ico(a === "done" ? "cardf" : "card");
        ab.title = a === "done" ? "Anki cards made" : a === "na" ? "No Anki needed" : "Anki cards to make";
        ab.onclick = e => { e.stopPropagation(); setProps(p, { anki: { todo: "done", done: "na", na: "todo" }[a] }).catch(console.error); renderLessons(); };
      }
      const q = quizOf(p);
      if (!q) {
        const add = el(tools, "span", "sj-pill is-add", "+ Quiz");
        add.onclick = e => { e.stopPropagation(); quizSheet(p); };
      }

      const side = el(card, "div", "sj-side");
      const pill = el(side, "span", `sj-pill sj-status is-${st || "none"}`, st ? cap(st.replace(/-/g, " ")) : "Set status");
      pill.onclick = e => { e.stopPropagation(); cycleStatus(p); };
      if (q) {
        const qp = quizPill(q);
        const qe = el(side, "span", `sj-pill is-quiz ${qp.tone ? "q-" + qp.tone : ""}`, qp.text);
        qe.onclick = e => { e.stopPropagation(); quizSheet(p); };
      }
      card.onclick = e => { if (!e.target.closest("a")) openNote(p.file.path, e); };
    });
  }
}

// ---------- scores: every graded quiz once, plus the average (switch it off with the gear) ----------
const SC = section("Scores");
const scBody = el(SC.s, "div", "sj-scores");
function renderScores() {
  SC.s.style.display = showScores ? "" : "none";
  scBody.replaceChildren();
  const g = allQuizzes().filter(q => q.pct != null).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  SC.meta.textContent = g.length ? `Avg ${Math.round(g.reduce((t, q) => t + q.pct, 0) / g.length)}% · ${g.length} ${g.length === 1 ? "quiz" : "quizzes"}` : "";
  if (!g.length) { el(scBody, "div", "sj-empty", "No scores yet. Tap a lesson's quiz pill to add one."); return; }
  g.forEach(q => {
    const r = el(scBody, "div", "sj-srow");
    const top = el(r, "div", "sj-srow-top");
    const left = el(top, "div");
    el(left, "b", "", q.name || "Quiz");
    el(left, "small", "", [q.date && dv.date(q.date).toFormat("LLL d"), q.lessons.length > 1 ? `${q.lessons.length} lessons` : null].filter(Boolean).join(" · "));
    el(top, "b", "", `${fmtNum(q.score)}/${fmtNum(q.total)} · ${Math.round(q.pct)}%`);
    el(el(r, "div", "sj-sbar"), "i").style.width = `${Math.max(2, Math.min(100, q.pct))}%`;
    r.onclick = () => quizSheet(q.lessons[0]);
  });
}
stats();
renderLessons();
renderScores();

// ---------- projects: side-scrolling cards, add, remove ----------
const P = section("Projects");
const countEl = el(P.meta, "span");
const editBtn = el(P.meta, "span", "sj-edit", "Edit");
const rail = el(P.s, "div", "sj-rail");
const addBox = el(P.s, "div", "sj-addbox");
const input = el(addBox, "input", "sj-input");
input.type = "text";
input.placeholder = "Search a note, or type a new name…";
const sugg = el(addBox, "div", "sj-sugg");

// accepts "[[Note|Alias]]", "[[Note]]", a plain name, or the nested list YAML makes of unquoted [[...]]
const toItem = l => {
  if (l == null) return null;
  if (Array.isArray(l)) { const inner = String(l.flat(Infinity)[0] ?? ""); if (!inner) return null; l = `[[${inner}]]`; }
  if (l.path) l = `[[${l.path}${l.display ? "|" + l.display : ""}]]`;
  const s = String(l);
  const m = s.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
  const path = (m ? m[1] : s).trim();
  if (!path) return null;
  const f = A.metadataCache.getFirstLinkpathDest(path, C.file.path);
  return { path, display: (m && m[2] ? m[2] : path.split("/").pop().replace(/\.md$/, "")).trim(), key: f ? f.path : path };
};
const fmCache = SELF ? A.metadataCache.getFileCache(SELF)?.frontmatter : null;
const rawProjects = fmCache?.projects ?? C.projects;
const rawList = rawProjects == null ? [] : Array.isArray(rawProjects) ? rawProjects : rawProjects.values ? Array.from(rawProjects.values) : [rawProjects];
let projects = rawList.map(toItem).filter(Boolean);
let editing = false;

const writeProjects = fn => A.fileManager.processFrontMatter(SELF, fm => {
  const cur = Array.isArray(fm.projects) ? fm.projects : fm.projects ? [fm.projects] : [];
  fm.projects = fn(cur);
});

function renderProjects() {
  countEl.textContent = `${projects.length} ${projects.length === 1 ? "note" : "notes"}`;
  editBtn.textContent = editing ? "Done" : "Edit";
  editBtn.style.display = projects.length ? "" : "none";
  rail.classList.toggle("is-editing", editing);
  rail.replaceChildren();
  projects.forEach((it, i) => {
    const f = A.metadataCache.getFirstLinkpathDest(it.path, C.file.path);
    const card = el(rail, "div", `sj-proj ${i % 2 ? "sj-c" : "sj-o"}`);
    el(card, "div", "sj-proj-title").appendChild(linkEl(f ? f.path : it.path, it.display));
    el(card, "div", "sj-proj-meta", f ? `Edited ${rel(f.stat.mtime)} ago` : "Not created yet");
    if (editing) {
      const x = el(card, "div", "sj-x", "✕");
      x.onclick = async e => {
        e.stopPropagation();
        projects = projects.filter(p => p !== it);
        if (!projects.length) editing = false;
        renderProjects();
        await writeProjects(cur => cur.filter(s => { const t = toItem(s); return t && t.key !== it.key; }));
      };
    } else {
      card.onclick = e => { if (!e.target.closest("a")) openNote(it.path, e); };
    }
  });
  const add = el(rail, "div", "sj-add");
  add.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>Add</span>`;
  add.onclick = () => { _md = null; addBox.classList.toggle("is-open"); input.focus(); };
}
editBtn.onclick = () => { editing = !editing; renderProjects(); };

async function addProject(file) {
  if (projects.some(p => p.key === file.path)) return;
  const linkText = A.metadataCache.fileToLinktext(file, C.file.path);
  projects.push({ path: file.path, display: file.basename, key: file.path });
  input.value = "";
  sugg.replaceChildren();
  addBox.classList.remove("is-open");
  renderProjects();
  await writeProjects(cur => [...cur, `[[${linkText}]]`]);
}

input.oninput = () => { clearTimeout(_t); _t = setTimeout(runSearch, 150); };
const runSearch = () => {
  const q = input.value.trim().toLowerCase();
  sugg.replaceChildren();
  if (!q) return;
  (_md || (_md = A.vault.getMarkdownFiles()))
    .filter(f => f.path !== C.file.path && f.basename.toLowerCase().includes(q) && !projects.some(p => p.key === f.path))
    .sort((a, b) => a.basename.length - b.basename.length)
    .slice(0, 6)
    .forEach(f => {
      const r = el(sugg, "div", "sj-sug", f.basename);
      el(r, "small", "", f.parent?.path === "/" ? "" : f.parent?.name ?? "");
      r.onclick = () => addProject(f);
    });
  const name = input.value.replace(/[\\\/:*?"<>|#^\[\]]/g, "").trim();
  if (name) {
    const r = el(sugg, "div", "sj-sug sj-create", `+ Create "${name}"`);
    r.onclick = async () => {
      const path = `${C.file.folder ? C.file.folder + "/" : ""}${name}.md`;
      let f = A.vault.getAbstractFileByPath(path);
      if (!f) f = await A.vault.create(path, `---\ntype: project\ncourse_number: ${C.course_number}\n---\n`);
      await addProject(f);
    };
  }
};
renderProjects();
```
