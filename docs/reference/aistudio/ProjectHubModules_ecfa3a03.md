```js
// ProjectHubModules: every Project Hub screen as its own block. A failing block shows an error card; the rest still render.
//
// Module header:   //== name  slot=top|body|foot  needs=other,modules
// Each block receives H (the toolkit from HubCore) and `slot` (where it draws).
//
// A project is any note with `type: project`. Properties it understands:
//   course_number   which subject it belongs to (gives the card its colour)
//   due             the deadline, as YYYY-MM-DD
//   start           optional, when you want to begin
//   effort          optional, rough number of work sessions (used by the scheduler later)
//   status          active (default) or done
// Its tasks are:  (a) any task tagged  [project:: Note name]  in your task folders, and
//                 (b) any task written inside the project note itself.
//
// TO CHANGE THE CARD LOOK:   edit `projectCard` in the `projects` block, and the .hb-proj-* rules in hub.css.
// TO CHANGE WHICH PROJECTS ARE GROUPED WHERE:   edit the two `group(...)` lines at the bottom of the `projects` block.
// @build 1
// @contract 1

//== header slot=top
const { el, on, projects, tasksOf, subjectFilter, visible } = H;
const hero = el(slot, "div", "hb-hero");
el(hero, "div", "hb-kicker", "Plan the big things");
el(hero, "div", "hb-hero-title", "Project Hub");
const tiles = el(hero, "div", "hb-tiles");
const mk = label => { const t = el(tiles, "div", "hb-tile"); const n = el(t, "b", "", "0"); el(t, "small", "", label); return n; };
const nActive = mk("Active"), nSoon = mk("Due in 14d"), nNoDate = mk("No due date"), nOpen = mk("Open tasks");
const paint = () => {
  const ps = projects.filter(p => p.status !== "done" && (!H.ui.subject || p.subject?.tag === H.ui.subject));
  nActive.textContent = String(ps.length);
  nSoon.textContent = String(ps.filter(p => p.due && H.daysTo(p.due) >= 0 && H.daysTo(p.due) <= 14).length);
  nNoDate.textContent = String(ps.filter(p => !p.due).length);
  nOpen.textContent = String(ps.reduce((n, p) => n + tasksOf(p).filter(t => !t.done).length, 0));
};
on("tasks", paint); on("projects", paint); on("filter", paint); paint();
subjectFilter(slot);

//== add slot=top
// New project: creates a note in project_folder with the properties above filled in.
const { el, ui, subjects, haptic, addProject, chips } = H;
const d = ui.draft;
const c = el(slot, "section", "hb-card hb-add");
const head = el(c, "div", "hb-head");
el(el(head, "div", "hb-head-l"), "span", "hb-label", "New project");
const body = el(c, "div", "hb-body hb-form");
const name = el(body, "input", "hb-input");
name.type = "text"; name.placeholder = "Project name…"; name.value = d.pname || "";
name.oninput = () => { d.pname = name.value; };
chips(body, subjects.list.map(s => ({ key: s.tag, label: s.code, color: s.color })), () => d.psubject || "", k => { d.psubject = k; });
const w = el(body, "label", "hb-field");
el(w, "span", "", "Due");
const due = el(w, "input", "hb-input");
due.type = "date"; due.value = d.pdue || "";
due.onchange = () => { d.pdue = due.value; };
const msg = el(body, "div", "hb-msg");
el(body, "div", "hb-btn", "Create project").onclick = async () => {
  try {
    haptic();
    await addProject({ name: name.value, subject: subjects.byTag[d.psubject], due: due.value || null });
    d.pname = ""; d.pdue = ""; name.value = ""; due.value = ""; msg.textContent = "";
  } catch (e) { msg.textContent = e.message; }
};

//== projects slot=body
const { el, ui, svg, on, projects, tasksOf, visible, todayStr, daysTo, fmtShort, openNote, taskRow, haptic } = H;
const wrap = el(slot, "div", "hb-wide hb-groups");

// ---------- one project card: edit this function to change how a project looks ----------
function projectCard(parent, p) {
  const ts = tasksOf(p);
  const open = ts.filter(t => !t.done);
  const done = ts.length - open.length;
  const pct = ts.length ? Math.round(done / ts.length * 100) : 0;
  const planned = open.filter(t => t.scheduled).length;
  const next = [...open].sort((a, b) => ((a.scheduled || a.due || "9999") < (b.scheduled || b.due || "9999") ? -1 : 1))[0];
  const key = "p:" + p.path;
  const card = el(parent, "section", "hb-card hb-proj-card");
  if (p.subject) card.dataset.sj = p.subject.color;
  const top = el(card, "div", "hb-proj-top");
  el(top, "span", "hb-pill hb-subj", p.subject ? p.subject.code : "No subject");
  if (p.due) { const n = daysTo(p.due); el(top, "span", "hb-pill " + (n < 0 ? "is-late" : n <= 7 ? "is-soon" : ""), n < 0 ? `Overdue · ${fmtShort(p.due)}` : n === 0 ? "Due today" : `Due ${fmtShort(p.due)} · ${n}d`); }
  else el(top, "span", "hb-pill", "No due date");
  el(card, "div", "hb-proj-title", p.name).onclick = e => openNote(p.path, e);
  const bar = el(card, "div", "hb-bar");
  el(bar, "i").style.width = pct + "%";
  el(card, "div", "hb-proj-meta", ts.length ? `${done}/${ts.length} tasks done · ${planned} planned` : "No tasks yet. Tag tasks with [project:: " + p.name + "]");
  if (next) el(card, "div", "hb-proj-next", "Next: " + next.title + (next.scheduled ? " · " + fmtShort(next.scheduled) : next.due ? " · due " + fmtShort(next.due) : ""));
  const tog = el(card, "div", "hb-proj-tog", open.length ? `${open.length} open ` : "Open note ");
  el(tog, "i", "hb-chev").innerHTML = svg("chev");
  const list = el(card, "div", "hb-proj-list");
  const folded = () => !ui.open[key];
  const paintList = () => {
    list.replaceChildren();
    card.classList.toggle("is-folded", folded());
    if (folded()) return;
    if (!open.length) el(list, "div", "hb-empty", "No open tasks.");
    open.sort((a, b) => ((a.scheduled || a.due || "9999") < (b.scheduled || b.due || "9999") ? -1 : 1)).forEach(t => taskRow(list, t, { hideProject: true }));
    el(list, "div", "hb-more", "Open note").onclick = e => openNote(p.path, e);
  };
  tog.onclick = () => { haptic(); ui.open[key] = folded(); paintList(); };
  paintList();
}

// ---------- groups ----------
function group(title, pick, o = {}) {
  const sec = el(wrap, "section", "hb-group");
  const head = el(sec, "div", "hb-head");
  const left = el(head, "div", "hb-head-l");
  el(left, "span", "hb-label", title);
  const count = el(left, "span", "hb-count");
  el(el(head, "span", "hb-meta"), "i", "hb-chev").innerHTML = svg("chev");
  const grid = el(sec, "div", "hb-grid");
  let folded = ui.open["g:" + title] === undefined ? !!o.collapsed : !ui.open["g:" + title];
  head.onclick = () => { folded = !folded; ui.open["g:" + title] = !folded; paint(); };
  const paint = () => {
    const ps = projects.filter(p => visible({ subject: p.subject }) && pick(p))
      .sort((a, b) => (a.due || "9999-99-99") < (b.due || "9999-99-99") ? -1 : 1);
    grid.replaceChildren();
    count.textContent = ps.length ? String(ps.length) : "";
    sec.classList.toggle("is-folded", folded);
    if (folded) return;
    if (!ps.length) { el(grid, "div", "hb-empty", o.empty || "None yet."); return; }
    ps.forEach(p => projectCard(grid, p));
  };
  on("tasks", paint); on("projects", paint); on("filter", paint);
  paint();
}
group("Active", p => p.status !== "done", { empty: "No projects yet. Create one above." });
group("Done", p => p.status === "done", { collapsed: true, empty: "Nothing finished yet." });
```
