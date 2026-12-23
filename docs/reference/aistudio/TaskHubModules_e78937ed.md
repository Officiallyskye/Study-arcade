```js
// TaskHubModules: every Task Hub screen as its own block. A failing block shows an error card; the rest still render.
// Delete a block and only that piece disappears (the dock + button, the Focus button, the week view... each is one block).
//
// Module header:   //== name  slot=top|body|foot|dock  needs=other,modules
//   top  = full width, above the cards     body = the cards (always one column in this skin)
//   dock = the page's last child (bottom bar). Blocks that only define behaviour (sheets, focus) also use `dock`.
//
// VIEWS: the bottom bar switches Tasks / Week. A screen belongs to a view through its class:
//   th-v-tasks  only in Tasks      th-v-week  only in Week      th-v-both  always
//
// WHAT TO EDIT:
//   which tasks a section shows ... the `pick` line of that section (buckets come from H.bucket in HubCore):
//     overdue = due date passed, no plan day     slipped = plan day passed, still open    today = planned or due today
//     week = planned in the next 7 days          toplan = deadline but no plan day         later = planned further out
//     backlog = no dates at all
//   the add sheet ................ the `sheets` block        the Focus deck ......... the `focus` block
//   section order ................ the order of the blocks in the body slot
// @build 3
// @contract 1

//== header slot=top
// Hero: greeting, mascot, Focus + gear buttons (other blocks add buttons to `actions`, Focus does), and the three stat tiles (filled by `summary`).
const { el, svg, K, root, setProp, tasks, bucket, visible, on, haptic } = H;
const hero = el(slot, "div", "th-hero th-v-both");
const main = el(hero, "div", "th-hero-main");
const text = el(main, "div", "th-hero-text");
const hr = new Date().getHours();
el(text, "div", "hb-kicker", new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
el(text, "div", "th-greet", hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening");
const mascotEl = el(main, "div", "th-mascot");
const actions = el(hero, "div", "th-actions");
const stats = el(hero, "div", "th-stats");
const gear = el(actions, "div", "th-ico");
gear.innerHTML = svg("sliders");

// settings: every choice applies instantly and is saved to this note's properties
const set = el(slot, "div", "th-settings th-v-both");
const group = (label, items, get, apply) => {
  el(set, "div", "th-set-l", label);
  const row = el(set, "div", label === "Colour" ? "th-swatches" : "th-seg");
  items.forEach(([key, name]) => {
    const b = el(row, "div", key === get() ? "is-on" : "", label === "Colour" ? "" : name);
    if (label === "Colour") { b.dataset.theme = key; b.title = name; }
    b.onclick = () => { haptic(); [...row.children].forEach(c => c.classList.remove("is-on")); b.classList.add("is-on"); apply(key); };
  });
};
group("Colour", [["orange", "Orange"], ["mint", "Mint"], ["lavender", "Lavender"], ["sky", "Sky"], ["rose", "Rose"], ["mono", "Mono"]],
  () => root.dataset.theme, k => { root.dataset.theme = k; setProp("theme", k); });
group("Surface", [["solid", "Solid"], ["glass", "Glass"]],
  () => root.dataset.surface, k => { root.dataset.surface = k; setProp("surface", k); });
group("Speed mode", [["full", "Full"], ["lite", "Lite"], ["auto", "Auto"]],
  () => K.mode, k => { K.mode = k; root.classList.toggle("hb-lite", k === "lite"); setProp("mode", k); });
group("Mascot", [["on", "On"], ["off", "Off"]],
  () => root.classList.contains("hb-nomascot") ? "off" : "on", k => { root.classList.toggle("hb-nomascot", k === "off"); setProp("mascot", k === "on"); });
group("Smart add", [["off", "Off"], ["on", "On"]],
  () => K.smart ? "on" : "off", k => { K.smart = k === "on"; setProp("smart_add", K.smart); });
el(set, "div", "th-set-note", "Smart add reads words typed in the add sheet: #bio270, today, tomorrow, fri, due fri. Lite turns off blur, shadows, tilt, animation and the mascot; Auto picks it by itself when the page builds slowly.");
gear.onclick = () => { haptic(); set.classList.toggle("is-open"); };
return { actions, mascotEl, stats };

//== mascot slot=top needs=header
// A small face that reflects the day. Delete this block and the hero simply has no mascot.
const { tasks, bucket, visible, on, K } = H;
const box = H.m.header.mascotEl;
const FACES = {
  calm:    `<path d="M50 78 Q60 85 70 78" />`,
  happy:   `<path d="M48 75 Q60 92 72 75" />`,
  busy:    `<path d="M52 81 H68" />`,
  worried: `<path d="M50 84 Q60 75 70 84" /><path d="M40 47 L51 51 M80 47 L69 51" />`,
};
const paint = () => {
  const open = tasks.filter(t => !t.done && visible(t));
  const late = open.filter(t => ["overdue", "slipped"].includes(bucket(t))).length;
  const today = open.filter(t => bucket(t) === "today").length;
  const mood = late ? "worried" : !today ? "happy" : today > K.capacity ? "busy" : "calm";
  box.dataset.mood = mood;
  box.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path class="th-blob" d="M60 12c24 0 42 15 46 36 6 9 9 21 5 35-5 19-26 29-51 29S17 101 11 82C7 68 11 56 17 47 21 27 37 12 60 12z"/>
    <ellipse class="th-shine" cx="42" cy="34" rx="16" ry="8" transform="rotate(-24 42 34)"/>
    <ellipse class="th-eye" cx="45" cy="58" rx="4.6" ry="6.4"/><ellipse class="th-eye" cx="75" cy="58" rx="4.6" ry="6.4"/>
    <circle class="th-cheek" cx="33" cy="72" r="7"/><circle class="th-cheek" cx="87" cy="72" r="7"/>
    <g class="th-mouth">${FACES[mood]}</g></svg>`;
};
on("tasks", paint); on("filter", paint); paint();

//== summary slot=top needs=header
// The three hero tiles: Overdue, Today, To plan. Tap one to jump to that section. The Overdue tile turns white when something is overdue.
const { el, svg, on, tasks, bucket, visible, root, setView, haptic } = H;
const wrap = H.m.header.stats;
const defs = [
  ["alert", "overdue", "Overdue", b => b === "overdue" || b === "slipped"],
  ["sun",   "today",   "Today",   b => b === "today"],
  ["inbox", "toplan",  "To plan", b => b === "toplan"],
];
const nums = defs.map(([icon, tone, label]) => {
  const i = el(wrap, "div", "th-sum-i th-s-" + tone);
  el(i, "span", "th-sum-ico").innerHTML = svg(icon);
  const n = el(i, "b", "", "0");
  el(i, "span", "", label);
  i.onclick = () => { haptic(); setView("tasks"); setTimeout(() => root.querySelector(`[data-t="${label}"]`)?.scrollIntoView?.({ behavior: "smooth", block: "start" }), 30); };
  return n;
});
const paint = () => defs.forEach(([, tone, , f], i) => {
  const n = tasks.filter(t => !t.done && visible(t) && f(bucket(t))).length;
  nums[i].textContent = String(n);
  nums[i].parentNode.classList.toggle("is-alert", tone === "overdue" && n > 0);
});
on("tasks", paint); on("filter", paint); paint();

//== subjects slot=top
// Subject slider: swipe sideways, tap a card to filter the whole page by that subject. Each card shows its open-task count.
const { el, ui, on, emit, tasks, subjects, haptic } = H;
const wrap = el(slot, "div", "th-slider th-v-both");
const track = el(wrap, "div", "th-track");
const items = [{ key: "", code: "All", title: "Every subject" }, ...subjects.list.map(s => ({ key: s.tag, code: s.code, title: s.title, color: s.color }))];
const cards = items.map(it => {
  const c = el(track, "div", "th-sub-card");
  if (it.color) c.dataset.sj = it.color;
  const meta = el(c, "div", "th-sub-meta");
  el(meta, "div", "th-sub-code", it.code);
  el(meta, "div", "th-sub-title", it.title);
  const n = el(c, "span", "th-sub-n", "0");
  c.onclick = () => {
    haptic(); ui.subject = it.key; emit("filter");
    track.scrollTo?.({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: "smooth" });
  };
  return { it, c, n };
});
const paint = () => cards.forEach(({ it, c, n }) => {
  c.classList.toggle("is-on", it.key === ui.subject);
  n.textContent = String(tasks.filter(t => !t.done && (!it.key || t.subject?.tag === it.key)).length);
});
on("filter", paint); on("tasks", paint); paint();

//== week slot=body
// Week view: a 14-day-at-a-time strip you can page through, and the tasks of the selected day.
const { el, svg, ui, on, tasks, visible, todayStr, addDays, dv, K, taskRow, haptic } = H;
const card = el(slot, "section", "hb-card th-week th-v-week");
const head = el(card, "div", "hb-head");
const left = el(head, "div", "hb-head-l");
el(left, "span", "hb-sico").innerHTML = svg("calendar");
const range = el(left, "span", "hb-label");
const nav = el(head, "div", "th-nav");
const prev = el(nav, "span", "th-ico"); prev.innerHTML = svg("left");
const next = el(nav, "span", "th-ico"); next.innerHTML = svg("right");
const strip = el(card, "div", "hb-scale th-scale");
const list = el(card, "div", "th-day-list");
const onDay = day => tasks.filter(t => !t.done && visible(t) && (t.scheduled === day || (!t.scheduled && t.due === day)));
const page = n => { haptic(); ui.weekOff += n; paint(); };
prev.onclick = () => page(-1); next.onclick = () => page(1);
function paint() {
  const start = addDays(todayStr, ui.weekOff * 7);
  if (!ui.day) ui.day = todayStr;
  range.textContent = dv.date(start).toFormat("LLL d") + " – " + dv.date(addDays(start, 6)).toFormat("LLL d");
  strip.replaceChildren(); list.replaceChildren();
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i), n = onDay(day).length;
    const b = el(strip, "div", "hb-day" + (day === todayStr ? " is-today" : "") + (day === ui.day ? " is-sel" : "") + (n >= K.capacity ? " is-full" : "") + (day < todayStr ? " is-past" : ""));
    el(b, "small", "", dv.date(day).toFormat("ccc"));
    el(b, "b", "", dv.date(day).toFormat("d"));
    const dots = el(b, "span", "hb-dots");
    for (let j = 0; j < Math.min(n, 3); j++) el(dots, "i");
    b.onclick = () => { haptic(); ui.day = day; paint(); };
  }
  const rows = onDay(ui.day);
  el(list, "div", "th-day-title", dv.date(ui.day).toFormat("cccc, LLL d") + (rows.length ? "" : " · nothing yet"));
  rows.forEach(t => taskRow(list, t, { quiet: true }));
  const a = el(list, "div", "hb-addrow");
  a.innerHTML = svg("plus") + "<span>Add task</span>";
  a.onclick = () => { haptic(); H.openCreate?.({ plan: ui.day }); };
}
on("tasks", paint); on("filter", paint); paint();

//== overdue slot=body
// Everything that should already have happened. "Plan all for" moves the whole list in one tap. Hidden when empty.
H.taskCard(slot, { title: "Overdue", icon: "alert", tone: "alert", quiet: true, hideEmpty: true, cls: "th-v-tasks",
  pick: t => ["overdue", "slipped"].includes(H.bucket(t)),
  add: () => ({ plan: H.todayStr }),
  bulk: [["Today", () => H.todayStr], ["Tomorrow", () => H.addDays(H.todayStr, 1)], ["Next week", () => H.addDays(H.todayStr, 8 - H.today.weekday)]] });

//== today slot=body
H.taskCard(slot, { title: "Today", icon: "sun", quiet: true, cls: "th-v-tasks", empty: "Nothing planned. Enjoy it.",
  pick: t => H.bucket(t) === "today", add: () => ({ plan: H.todayStr }) });

//== upcoming slot=body
H.taskCard(slot, { title: "Upcoming", icon: "calendar", quiet: true, hideEmpty: true, cls: "th-v-tasks",
  pick: t => H.bucket(t) === "week", add: () => ({ plan: H.addDays(H.todayStr, 1) }) });

//== toplan slot=body
// the dilemma section: a deadline but no day you plan to do it. Tap a task and pick a day.
H.taskCard(slot, { title: "To plan", icon: "inbox", quiet: true, hideEmpty: true, cls: "th-v-tasks",
  pick: t => H.bucket(t) === "toplan", add: () => ({}) });

//== later slot=body
H.taskCard(slot, { title: "Later", icon: "clock", quiet: true, hideEmpty: true, collapsed: true, cls: "th-v-tasks",
  pick: t => H.bucket(t) === "later" });

//== backlog slot=body
H.taskCard(slot, { title: "Backlog", icon: "archive", quiet: true, hideEmpty: true, collapsed: true, cls: "th-v-tasks",
  pick: t => H.bucket(t) === "backlog", add: () => ({}) });

//== sheets slot=dock
// The two bottom sheets: the detail sheet (tap a task) and the add sheet (the + button, or "Add task" under a section).
// Both are icon-first. Smart add (property smart_add) also reads words typed in the title.
const { el, svg, ui, K, haptic, subjects, projects, todayStr, addDays, fmtShort, today, weekScale } = H;

// ---------- detail sheet ----------
H.openDetail = t => {
  const { panel, close } = H.overlay("sheet");
  const head = el(panel, "div", "th-s-head");
  el(head, "div", "th-s-title", t.title);
  const x = el(head, "span", "th-ico"); x.innerHTML = svg("x"); x.onclick = close;
  const meta = el(panel, "div", "th-s-meta");
  if (t.subject) { const d = el(meta, "span", "th-s-dot"); d.dataset.sj = t.subject.color; d.title = t.subject.code; }
  if (t.subject) el(meta, "span", "", t.subject.code + " · " + t.subject.title);
  H.planSheet(panel, t, close);                       // week scale, clear, plan day + due date
  const pr = el(panel, "label", "hb-field th-s-proj");
  pr.innerHTML = svg("folder");
  const sel = el(pr, "select", "hb-input");
  el(sel, "option", "", "No project").value = "";
  projects.filter(p => p.status !== "done").forEach(p => { el(sel, "option", "", p.name).value = p.name; });
  sel.value = [...sel.options].some(o => o.value === t.project) ? t.project : "";
  sel.onchange = async () => { await H.setProject(t, sel.value); close(); };
  const foot = el(panel, "div", "th-s-foot");
  const done = el(foot, "div", "th-btn th-btn-main");
  done.innerHTML = svg("check") + "<span>Done</span>";
  done.onclick = async () => { haptic(); if (await H.complete(t)) { H.emit("tasks"); close(); } };
  const open = el(foot, "div", "th-btn");
  open.innerHTML = svg("external") + "<span>Open note</span>";
  open.onclick = e => { close(); H.openTask(t, e); };
};

// ---------- plan sheet: only the day picker (opened by the plan tile on the left of every row) ----------
H.openPlan = t => {
  const { panel, close } = H.overlay("sheet");
  const head = el(panel, "div", "th-s-head");
  el(head, "div", "th-s-title", t.title);
  const x = el(head, "span", "th-ico"); x.innerHTML = svg("x"); x.onclick = close;
  H.planSheet(panel, t, close);
};

// ---------- add sheet ----------
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
function parseDay(w) {
  w = String(w || "").toLowerCase();
  if (w === "today") return todayStr;
  if (w === "tomorrow" || w === "tmrw") return addDays(todayStr, 1);
  const i = DAYS.indexOf(w.slice(0, 3));
  if (i >= 0 && w.length <= 9) return addDays(todayStr, ((i + 1 - today.weekday + 7) % 7) || 7);
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) return w;
  return null;
}
function smart(text, d) {                           // "read ch2 #bio270 tomorrow due fri"
  let s = " " + text + " ";
  const tag = s.match(/\s#([\w-]+)(?=\s)/);
  if (tag && subjects.byTag[tag[1].toLowerCase()]) { if (!d.subject) d.subject = tag[1].toLowerCase(); s = s.replace(tag[0], " "); }
  const due = s.match(/\sdue\s+(\S+)(?=\s)/i);
  if (due && parseDay(due[1])) { if (!d.due) d.due = parseDay(due[1]); s = s.replace(due[0], " "); }
  const day = s.match(/\s(today|tomorrow|tmrw|mon|tue|wed|thu|fri|sat|sun)(?=\s)/i);
  if (day) { if (!d.plan) d.plan = parseDay(day[1]); s = s.replace(day[0], " "); }
  return s.replace(/\s+/g, " ").trim();
}
H.openCreate = (pre = {}) => {
  const d = ui.draft;
  if ("plan" in pre) d.plan = pre.plan || "";
  if ("due" in pre) d.due = pre.due || "";
  const { panel, close } = H.overlay("sheet");
  const head = el(panel, "div", "th-s-head");
  el(head, "div", "th-s-title", "New task");
  const x = el(head, "span", "th-ico"); x.innerHTML = svg("x"); x.onclick = close;
  const input = el(panel, "input", "hb-input th-s-input");
  input.type = "text"; input.value = d.title || "";
  input.placeholder = K.smart ? "What needs doing?  e.g. read ch2 #bio270 tomorrow" : "What needs doing?";
  input.oninput = () => { d.title = input.value; };
  const tools = el(panel, "div", "th-s-tools");
  const TOOLS = [["tag", "subject"], ["calendar", "plan"], ["flag", "due"], ["folder", "project"]];
  let open = "";
  const btn = {}, lab = {};
  TOOLS.forEach(([icon, key]) => {
    const b = el(tools, "div", "th-tool");
    el(b, "span", "th-tool-i").innerHTML = svg(icon);
    lab[key] = el(b, "small");
    b.onclick = () => { haptic(); open = open === key ? "" : key; paint(); };
    btn[key] = b;
  });
  const area = el(panel, "div", "th-s-area");
  const msg = el(panel, "div", "hb-msg");
  const add = el(panel, "div", "th-btn th-btn-main th-s-add");
  add.innerHTML = svg("plus") + "<span>Add task</span>";

  const label = { subject: () => d.subject ? subjects.byTag[d.subject]?.code : "", plan: () => d.plan ? fmtShort(d.plan) : "", due: () => d.due ? fmtShort(d.due) : "", project: () => d.project || "" };
  function paint() {
    TOOLS.forEach(([, key]) => {
      const v = label[key]();
      lab[key].textContent = v;
      btn[key].classList.toggle("is-set", !!v);
      btn[key].classList.toggle("is-on", open === key);
    });
    area.replaceChildren();
    if (open === "subject") {
      const row = el(area, "div", "th-opts");
      subjects.list.forEach(s => {
        const o = el(row, "div", "th-opt" + (d.subject === s.tag ? " is-on" : ""));
        o.dataset.sj = s.color;
        el(o, "span", "th-s-dot");
        el(o, "span", "", s.code);
        o.onclick = () => { d.subject = d.subject === s.tag ? "" : s.tag; open = ""; paint(); };
      });
    } else if (open === "plan") {
      weekScale(area, { selected: d.plan, due: d.due, onPick: day => { d.plan = d.plan === day ? "" : day; open = ""; paint(); } });
      const i = el(area, "input", "hb-input"); i.type = "date"; i.value = d.plan || "";
      i.onchange = () => { d.plan = i.value; open = ""; paint(); };
    } else if (open === "due") {
      const i = el(area, "input", "hb-input"); i.type = "date"; i.value = d.due || "";
      i.onchange = () => { d.due = i.value; open = ""; paint(); };
      if (d.due) el(area, "div", "hb-chip is-warn", "Clear due date").onclick = () => { d.due = ""; open = ""; paint(); };
    } else if (open === "project") {
      const s = el(area, "select", "hb-input");
      el(s, "option", "", "No project").value = "";
      projects.filter(p => p.status !== "done" && (!d.subject || p.subject?.tag === d.subject)).forEach(p => { el(s, "option", "", p.name).value = p.name; });
      s.value = [...s.options].some(o => o.value === d.project) ? d.project : "";
      s.onchange = () => { d.project = s.value; open = ""; paint(); };
    }
  }
  const submit = async () => {
    let text = (input.value || "").trim();
    if (K.smart) text = smart(text, d);
    if (!text) { msg.textContent = "Write the task first."; return; }
    try {
      haptic();
      await H.addTask({ title: text, subject: subjects.byTag[d.subject], project: d.project || "", scheduled: d.plan || null, due: d.due || null });
      d.title = ""; d.plan = ""; d.due = "";       // the subject and project stay, handy when adding several in a row
      input.value = ""; msg.textContent = ""; open = ""; paint();
      add.classList.add("is-ok"); setTimeout(() => add.classList.remove("is-ok"), 700);
      input.focus();
    } catch (e) { msg.textContent = "Could not add: " + e.message; }
  };
  add.onclick = submit;
  input.onkeydown = e => { if (e.key === "Enter") submit(); };
  paint();
  setTimeout(() => input.focus(), 60);
};

//== focus slot=dock needs=header
// The Focus deck, opened from the target button in the top bar. One task at a time, with animation:
// the card slides in, flies away when you finish or skip, and the next one rises from behind.
// Order: planned for today, then overdue, then missed plans, then this week.
const { el, svg, ui, on, emit, tasks, bucket, visible, haptic, complete, planSheet, fmtShort, daysTo, setView, root } = H;
const btn = el(H.m.header.actions, "div", "th-ico");
btn.innerHTML = svg("target"); btn.title = "Focus";
const ORDER = ["today", "overdue", "slipped", "week"];
const LABEL = { today: "Today", overdue: "Overdue", slipped: "Missed plan", week: "This week" };
const lite = () => root.classList.contains("hb-lite");
const wait = ms => new Promise(r => setTimeout(r, lite() ? 0 : ms));

H.openFocus = () => {
  const { panel, close } = H.overlay("center");
  const head = el(panel, "div", "th-s-head");
  const lab = el(head, "div", "th-s-title"); lab.innerHTML = svg("target") + "<span>Do next</span>";
  const counter = el(head, "span", "hb-meta");
  const x = el(head, "span", "th-ico"); x.innerHTML = svg("x"); x.onclick = close;
  const stage = el(panel, "div", "th-stage");
  let planning = false, busy = false;

  function paint(enter) {
    if (!panel.isConnected) return;
    stage.replaceChildren();
    const q = tasks.filter(t => !t.done && visible(t) && ORDER.includes(bucket(t)))
      .sort((a, b) => (ui.skip.includes(a.id) ? 1 : 0) - (ui.skip.includes(b.id) ? 1 : 0)
        || ORDER.indexOf(bucket(a)) - ORDER.indexOf(bucket(b))
        || ((a.scheduled || a.due || "9") < (b.scheduled || b.due || "9") ? -1 : 1));
    counter.textContent = q.length ? `${q.length} left` : "";
    const top = q[0];
    if (!top) {
      const e = el(stage, "div", "th-card th-deck-empty is-in");
      e.innerHTML = `<div class="th-pop">${svg("check")}</div>`;
      el(e, "div", "th-card-title", "All clear");
      el(e, "div", "hb-meta", "Nothing left for today.");
      el(e, "div", "th-btn", "Close").onclick = close;
      return;
    }
    q.slice(1, 3).forEach((t, i) => {                         // the cards waiting behind
      el(stage, "div", "th-peek th-peek-" + (i + 1));
    });
    const card = el(stage, "div", "th-card" + (enter ? " is-in" : ""));
    const pills = el(card, "div", "hb-meta-row");
    if (top.subject) { const sp = el(pills, "span", "hb-pill hb-subj", top.subject.code); sp.dataset.sj = top.subject.color; }
    el(pills, "span", "hb-pill " + (bucket(top) === "today" ? "is-today" : bucket(top) === "week" ? "is-plan" : "is-late"), LABEL[bucket(top)]);
    el(card, "div", "th-card-title", top.title);
    const meta = el(card, "div", "hb-meta-row");
    if (top.scheduled) el(meta, "span", "hb-pill is-plan", "Plan · " + fmtShort(top.scheduled));
    if (top.due) { const n = daysTo(top.due); el(meta, "span", "hb-pill " + (n < 0 ? "is-late" : n <= 3 ? "is-soon" : ""), "Due · " + fmtShort(top.due) + (n > 0 ? ` · ${n}d` : "")); }
    const acts = el(card, "div", "th-acts");
    const done = el(acts, "div", "th-btn th-btn-main");
    done.innerHTML = svg("check") + "<span>Done</span>";
    done.onclick = async () => {
      if (busy) return; busy = true; haptic();
      card.classList.add("is-out-r");                           // flies off to the right
      if (!lite()) { const b = el(card, "div", "th-burst"); for (let i = 0; i < 8; i++) { const s = el(b, "i"); s.style.setProperty("--a", i * 45 + "deg"); } }
      if (!(await complete(top))) { card.classList.remove("is-out-r"); busy = false; return; }
      await wait(420);
      busy = false; planning = false; emit("tasks");           // the listener below draws the next card
    };
    const pl = el(acts, "div", "th-btn"); pl.innerHTML = svg("calendar") + "<span>Plan</span>";
    pl.onclick = () => { haptic(); planning = !planning; paint(false); };
    if (q.length > 1) {
      const sk = el(acts, "div", "th-btn th-btn-ghost", "Skip");
      sk.onclick = async () => {
        if (busy) return; busy = true; haptic();
        card.classList.add("is-out-l");                         // flies off to the left
        await wait(320);
        ui.skip.push(top.id); busy = false; planning = false; paint(true);
      };
    }
    if (planning) planSheet(card, top);
  }
  on("tasks", () => { if (!busy) { planning = false; paint(true); } });
  on("filter", () => paint(true));
  paint(true);
};
btn.onclick = () => { haptic(); H.openFocus(); };

//== dock slot=dock
// Sticky bottom bar: two tabs (Tasks, Week) and the round + button that opens the add sheet.
const { el, ui, svg, on, haptic, setView } = H;
const dock = el(slot, "div", "th-dock");
const pill = el(dock, "div", "th-pill");
const tabs = [["tasks", "list", "Tasks"], ["week", "calendar", "Week"]];
const btns = {};
tabs.forEach(([k, icon, label]) => {
  const b = el(pill, "div", "th-pill-b");
  b.innerHTML = svg(icon);
  b.title = label;
  b.onclick = () => { haptic(); setView(k); };
  btns[k] = b;
});
const paint = () => tabs.forEach(([k]) => btns[k].classList.toggle("is-on", ui.view === k));
on("view", paint); paint();
const fab = el(dock, "div", "th-fab");
fab.innerHTML = svg("plus");
fab.onclick = () => { haptic(); H.openCreate?.({}); };
```
