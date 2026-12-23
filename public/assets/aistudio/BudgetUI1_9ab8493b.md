

```js
// Budget Dashboard. Everything is configured by this note's properties (see top of file).
// Reads list items with inline fields from your daily notes:
//   spent:    - [item:: Coffee] [amount:: 120] [category:: Food]
//   received: - [item:: Allowance] [amount:: 2000] [source:: Mom]
// Entries logged from the form below are written in exactly this format.

try {
const A = dv.app;
const C = dv.current();
const SELF = A.vault.getAbstractFileByPath(C.file.path);
const fm = (SELF && A.metadataCache.getFileCache(SELF)?.frontmatter) || {};
const asList = (v, d) => Array.isArray(v) && v.length ? v.map(String) : d;
const cfg = {
  folder: String(fm.daily_folder ?? "02 - Personal/Daily").replace(/\/$/, ""),
  cur: String(fm.currency ?? "₱"),
  budget: Number(fm.weekly_budget) || 0,
  history: Number(fm.history_days) || 120, // only this many past days are read, which keeps it fast
  weekStart: Number(fm.week_start) || 1,
  spentHead: String(fm.spent_heading ?? "Spent"),
  recvHead: String(fm.received_heading ?? "Received"),
  cats: asList(fm.categories, ["Food", "Transport", "School", "Bills", "Shopping", "Health", "Other"]),
  srcs: asList(fm.income_sources, ["Allowance", "Salary", "Gift", "Other"])
};

const DT = dv.luxon.DateTime;
const today = dv.date("today");
const key = d => d.toFormat("yyyy-MM-dd");
const todayKey = key(today);
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "";
const money = n => cfg.cur + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money0 = n => cfg.cur + Math.round(Number(n)).toLocaleString("en-PH");
const el = (parent, tag, cls, text) => {
  const e = parent.createEl(tag, { cls });
  if (text != null) e.textContent = text;
  return e;
};
const I = {
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  up: '<path d="M7 17 17 7M7 7h10v10"/>',
  down: '<path d="M17 7 7 17M17 17H7V7"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  trend: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  cal: '<path d="M8 2v4M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>'
};
const ico = (n, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const openNote = (path, e) => A.workspace.openLinkText(path, C.file.path, e.ctrlKey || e.metaKey);
const clean = s => String(s).replace(/[\[\]()]|::/g, "").replace(/\s+/g, " ").trim();

// ---------- data ----------
const all = [];
const diag = { pages: 0, noDay: 0, old: 0, withAmount: 0, skipped: 0 };
const cutoff = key(today.minus({ days: cfg.history }));
for (const p of dv.pages(`"${cfg.folder}"`)) {
  diag.pages++;
  if (!p.file.day) { diag.noDay++; continue; }
  const day = key(p.file.day);
  if (day < cutoff) { diag.old++; continue; } // older notes are never opened
  for (const it of p.file.lists) {
    if (it.amount == null) continue;
    const amount = Number(it.amount);
    if (isNaN(amount)) continue;
    diag.withAmount++;
    const hasCat = it.category != null && String(it.category).trim() !== "";
    const hasSrc = it.source != null && String(it.source).trim() !== "";
    if (!hasCat && !hasSrc) { diag.skipped++; continue; }
    all.push({
      day, amount, path: p.file.path,
      item: String(it.item ?? it.text ?? "Entry"),
      kind: hasCat ? "spend" : "recv",
      category: hasCat ? String(it.category) : "",
      source: hasSrc ? String(it.source) : ""
    });
  }
}
const extras = []; // entries logged here, shown instantly until Dataview re-indexes

// category colours: orange and teal shades only
const PAL = [
  "var(--orange)", "var(--cyan)", "var(--orange-d)", "var(--cyan-d)",
  "color-mix(in srgb, var(--orange) 55%, var(--background-secondary))",
  "color-mix(in srgb, var(--cyan) 55%, var(--background-secondary))"
];
const freq = (rows, f) => {
  const m = new Map();
  rows.forEach(e => { const k = f(e); if (k) m.set(k, (m.get(k) || 0) + 1); });
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
};
const catOrder = [...new Set([...cfg.cats, ...freq(all.filter(e => e.kind === "spend"), e => e.category)])];
const srcOrder = [...new Set([...cfg.srcs, ...freq(all.filter(e => e.kind === "recv"), e => e.source)])];
const colorOf = c => PAL[Math.max(0, catOrder.indexOf(c)) % PAL.length];

// ---------- state ----------
let scope = "week", offset = 0, selDay = null, selCat = null, query = "", last = null;

function rangeOf() {
  let s, e;
  if (scope === "week") {
    const base = today.minus({ days: (today.weekday - cfg.weekStart + 7) % 7 });
    s = base.plus({ weeks: offset });
    e = s.plus({ days: 6 });
  } else {
    s = today.startOf("month").plus({ months: offset });
    e = s.endOf("month").startOf("day");
  }
  const days = Math.round(e.diff(s, "days").days) + 1;
  return { s, e, days, sk: key(s), ek: key(e) };
}

function calc() {
  const r = rangeOf();
  const rows = all.concat(extras);
  const within = (e, a, b) => e.day >= a && e.day <= b;
  const cur = rows.filter(e => within(e, r.sk, r.ek));
  const spend = cur.filter(e => e.kind === "spend");
  const recv = cur.filter(e => e.kind === "recv");
  const sum = a => a.reduce((t, e) => t + e.amount, 0);
  const spent = sum(spend), received = sum(recv);

  const pe = r.s.minus({ days: 1 });
  const ps = scope === "week" ? r.s.minus({ weeks: 1 }) : r.s.minus({ months: 1 });
  const prevSpent = sum(rows.filter(e => e.kind === "spend" && within(e, key(ps), key(pe))));

  const elapsed = today < r.s ? 0 : today > r.e ? r.days : Math.round(today.diff(r.s, "days").days) + 1;
  const isCurrent = elapsed > 0 && elapsed <= r.days && todayKey >= r.sk && todayKey <= r.ek;
  const perDay = [];
  for (let i = 0; i < r.days; i++) {
    const d = r.s.plus({ days: i }), k = key(d);
    perDay.push({ d, k, spent: sum(spend.filter(e => e.day === k)), future: k > todayKey });
  }
  const byCat = new Map();
  spend.forEach(e => byCat.set(e.category, (byCat.get(e.category) || 0) + e.amount));
  const cats = [...byCat.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
  const budget = cfg.budget ? cfg.budget * r.days / 7 : 0;
  const biggest = spend.slice().sort((a, b) => b.amount - a.amount)[0] || null;
  const noSpend = perDay.filter(d => !d.future && d.spent === 0).length;
  const left = budget - spent;
  const remainingDays = isCurrent ? Math.max(r.days - elapsed + 1, 1) : 0;
  return { r, spend, recv, spent, received, prevSpent, elapsed, isCurrent, perDay, cats, budget, biggest, noSpend, left, remainingDays };
}

// ---------- layout ----------
const root = dv.container.createEl("div", { cls: "bd-root" });
const section = (parent, title) => {
  const s = el(parent, "section", "bd-section");
  const h = el(s, "div", "bd-sec-head");
  el(h, "span", "bd-sec-title", title);
  return { s, meta: el(h, "span", "bd-sec-meta") };
};
const hero = el(root, "div", "bd-hero");
const addS = section(root, "Log an entry");
const insEl = el(root, "div", "bd-ins");
const g1 = el(root, "div", "bd-grid");
const chartS = section(g1, "Spending by day");
const catS = section(g1, "Where it went");
const g2 = el(root, "div", "bd-grid");
const ledS = section(g2, "Spent");
const recS = section(g2, "Received");

const chartEl = el(chartS.s, "div", "bd-chart");
const stackEl = el(catS.s, "div", "bd-stack");
const catList = el(catS.s, "div", "bd-cats");
const filtEl = el(ledS.s, "div", "bd-filt");
const searchWrap = el(ledS.s, "div", "bd-search");
searchWrap.innerHTML = ico("search", 16);
const qIn = el(searchWrap, "input", "bd-input");
qIn.type = "text";
qIn.placeholder = "Search items or categories";
const ledBody = el(ledS.s, "div", "bd-ledger");
const recBody = el(recS.s, "div", "bd-ledger");

const clearSel = () => { selDay = null; selCat = null; };
const toggleDay = k => { selDay = selDay === k ? null : k; renderAll(); };
const toggleCat = c => { selCat = selCat === c ? null : c; renderAll(); };

// ---------- hero ----------
function renderHero(c) {
  hero.replaceChildren();
  const { r } = c;
  const top = el(hero, "div", "bd-top");
  const nav = el(top, "div", "bd-nav");
  const prev = el(nav, "div", "bd-circ");
  prev.innerHTML = ico("left");
  prev.onclick = () => { offset--; clearSel(); renderAll(); };
  const lab = el(nav, "div", "bd-period");
  const rel = offset === 0 ? `This ${scope}` : offset === -1 ? `Last ${scope}` : offset === 1 ? `Next ${scope}` : cap(scope);
  el(lab, "small", "", rel);
  el(lab, "span", "", scope === "week"
    ? `${r.s.toFormat("MMM d")} – ${r.e.toFormat(r.s.month === r.e.month ? "d, yyyy" : "MMM d, yyyy")}`
    : r.s.toFormat("LLLL yyyy"));
  const next = el(nav, "div", "bd-circ");
  next.innerHTML = ico("right");
  next.onclick = () => { offset++; clearSel(); renderAll(); };
  const side = el(top, "div", "bd-topside");
  if (typeof mode === "object" && mode && mode.off) {
    const pw = el(side, "div", "bd-circ");
    pw.title = "Turn dashboard off";
    pw.innerHTML = ico("power", 16);
    pw.onclick = () => mode.off();
  }
  if (offset !== 0) {
    const now = el(side, "div", "bd-now", "Today");
    now.onclick = () => { offset = 0; clearSel(); renderAll(); };
  }
  const seg = el(side, "div", "bd-seg bd-seg-hero");
  ["week", "month"].forEach(k => {
    const t = el(seg, "div", k === scope ? "is-active" : "", cap(k));
    t.onclick = () => { scope = k; offset = 0; clearSel(); renderAll(); };
  });

  el(hero, "div", "bd-label", "Spent");
  const big = el(hero, "div", "bd-big");
  const [w, d] = c.spent.toFixed(2).split(".");
  el(big, "span", "bd-cur", cfg.cur);
  el(big, "span", "bd-int", Number(w).toLocaleString("en-PH"));
  el(big, "span", "bd-dec", "." + d);

  if (c.budget) {
    const pct = c.spent / c.budget * 100;
    const over = c.spent > c.budget;
    el(hero, "div", "bd-sub", `of ${money0(c.budget)} budget`);
    const bar = el(hero, "div", over ? "bd-bar is-over" : "bd-bar");
    const fill = el(bar, "div", "bd-fill");
    fill.style.width = `${Math.min(100, pct)}%`;
    if (c.isCurrent && c.elapsed < r.days) {
      const tick = el(bar, "div", "bd-tick");
      tick.style.left = `${c.elapsed / r.days * 100}%`;
    }
    const bl = el(hero, "div", "bd-barlabel");
    el(bl, "span", "", `${Math.round(pct)}% used`);
    el(bl, "span", "", over ? `Over by ${money0(c.spent - c.budget)}` : `${money0(c.left)} left`);
  } else {
    el(hero, "div", "bd-sub", "Set weekly_budget in this note's properties to see your pace");
  }

  const chips = el(hero, "div", "bd-chips");
  const chip = (icon, label, val) => {
    const x = el(chips, "div", "bd-chip");
    const i = el(x, "span", "bd-chip-i"); i.innerHTML = ico(icon, 14);
    el(x, "span", "bd-chip-l", label);
    el(x, "b", "", val);
  };
  chip("down", "Received", money0(c.received));
  chip("wallet", "Net", (c.received - c.spent < 0 ? "-" : "") + money0(Math.abs(c.received - c.spent)));
  if (c.budget && c.isCurrent && c.left > 0) chip("gauge", "Per day left", money0(c.left / c.remainingDays));
}

// ---------- insight cards + one-line read ----------
function renderIns(c) {
  insEl.replaceChildren();
  const cards = [];
  const days = Math.max(c.elapsed, 1);
  cards.push({ icon: "gauge", label: "Daily average", val: money0(c.spent / days), sub: c.budget ? `${money0(c.budget / c.r.days)} allowed` : `over ${c.elapsed || 0} days` });
  if (c.isCurrent && c.elapsed < c.r.days && c.elapsed > 0) {
    const proj = c.spent / c.elapsed * c.r.days;
    cards.push({ icon: "trend", label: "On pace for", val: money0(proj), sub: c.budget ? (proj > c.budget ? "over budget" : "within budget") : `by end of ${scope}`, tone: c.budget && proj > c.budget ? "warn" : "" });
  }
  cards.push({ icon: "up", label: "Biggest expense", val: c.biggest ? money0(c.biggest.amount) : "None", sub: c.biggest ? c.biggest.item : "nothing logged" });
  cards.push({ icon: "leaf", label: "No-spend days", val: String(c.noSpend), sub: `of ${c.elapsed} so far` });
  if (c.prevSpent > 0 || c.spent > 0) {
    const diff = c.prevSpent ? Math.round((c.spent - c.prevSpent) / c.prevSpent * 100) : null;
    cards.push({ icon: "cal", label: `vs last ${scope}`, val: diff == null ? "New" : `${diff > 0 ? "+" : ""}${diff}%`, sub: `${money0(c.prevSpent)} before`, tone: diff != null && diff > 0 ? "warn" : "good" });
  }
  cards.forEach(k => {
    const card = el(insEl, "div", `bd-card ${k.tone ? "is-" + k.tone : ""}`);
    const i = el(card, "div", "bd-card-i"); i.innerHTML = ico(k.icon, 18);
    const t = el(card, "div", "bd-card-t");
    el(t, "small", "", k.label);
    el(t, "b", "", k.val);
    el(t, "span", "", k.sub);
  });

  const read = [];
  if (!c.spend.length) read.push(`Nothing spent in this ${scope} yet.`);
  else {
    if (c.budget && c.isCurrent) {
      const gap = c.spent - c.budget * c.elapsed / c.r.days;
      read.push(gap > 0 ? `You are ${money0(gap)} ahead of an even pace.` : `You are ${money0(-gap)} under an even pace.`);
    }
    if (c.cats[0]) read.push(`${c.cats[0].name} leads at ${Math.round(c.cats[0].total / c.spent * 100)}% of spending.`);
    const heavy = c.perDay.slice().sort((a, b) => b.spent - a.spent)[0];
    if (heavy && heavy.spent > 0) read.push(`${heavy.d.toFormat("cccc")} was the heaviest day at ${money0(heavy.spent)}.`);
  }
  el(insEl, "div", "bd-read", read.join(" "));
}

// ---------- chart ----------
function renderChart(c) {
  chartEl.replaceChildren();
  const n = c.perDay.length;
  const daily = c.budget ? c.budget / c.r.days : 0;
  const max = Math.max(...c.perDay.map(d => d.spent), daily, 1) * 1.12;
  chartS.meta.textContent = selDay ? "Tap again to clear" : "Tap a day to filter";
  const cols = el(chartEl, "div", "bd-cols");
  cols.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  if (n > 10) cols.classList.add("is-dense");
  c.perDay.forEach(d => {
    const col = el(cols, "div", "bd-col");
    if (d.k === todayKey) col.classList.add("is-today");
    if (d.k === selDay) col.classList.add("is-sel");
    if (d.future) col.classList.add("is-future");
    if (daily && d.spent > daily) col.classList.add("is-over");
    const track = el(col, "div", "bd-track");
    const bar = el(track, "div", "bd-barv");
    if (n <= 10 && d.spent) el(bar, "span", "bd-val", money0(d.spent));
    bar.style.height = `${d.spent ? Math.max(4, d.spent / max * 100) : 0}%`;
    col.onclick = () => toggleDay(d.k);
  });
  if (daily) {
    const line = el(cols, "div", "bd-dline");
    line.style.bottom = `${daily / max * 100}%`;
    el(line, "span", "", "daily budget");
  }
  const labs = el(chartEl, "div", "bd-labels");
  labs.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  c.perDay.forEach((d, i) => {
    const show = n <= 10 || i % 5 === 0 || d.k === todayKey;
    el(labs, "span", d.k === todayKey ? "is-today" : "", show ? (n <= 10 ? d.d.toFormat("ccc") : d.d.toFormat("d")) : "");
  });
}

```