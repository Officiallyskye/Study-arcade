

```js
// ---------- categories ----------
function renderCats(c) {
  stackEl.replaceChildren();
  catList.replaceChildren();
  catS.meta.textContent = c.cats.length ? `${c.cats.length} ${c.cats.length === 1 ? "category" : "categories"}` : "";
  if (!c.cats.length) { el(catList, "div", "bd-empty", "No spending to break down yet."); return; }
  c.cats.forEach(k => {
    const seg = el(stackEl, "div", selCat && selCat !== k.name ? "bd-seg-s is-dim" : "bd-seg-s");
    seg.style.flex = String(k.total);
    seg.style.background = colorOf(k.name);
    seg.onclick = () => toggleCat(k.name);
  });
  c.cats.forEach(k => {
    const row = el(catList, "div", "bd-cat" + (selCat === k.name ? " is-sel" : "") + (selCat && selCat !== k.name ? " is-dim" : ""));
    const sw = el(row, "span", "bd-sw"); sw.style.background = colorOf(k.name);
    el(row, "span", "bd-cat-n", k.name);
    el(row, "span", "bd-cat-p", `${Math.round(k.total / c.spent * 100)}%`);
    el(row, "b", "bd-cat-a", money(k.total));
    row.onclick = () => toggleCat(k.name);
  });
}

// ---------- ledger ----------
function groupByDay(rows) {
  const m = new Map();
  rows.slice().sort((a, b) => b.day.localeCompare(a.day)).forEach(e => { if (!m.has(e.day)) m.set(e.day, []); m.get(e.day).push(e); });
  return m;
}
const dayName = k => k === todayKey ? "Today" : DT.fromISO(k).toFormat("cccc, MMM d");

function renderLedger(c) {
  filtEl.replaceChildren();
  ledBody.replaceChildren();
  const pill = (text, fn) => {
    const p = el(filtEl, "span", "bd-fpill", text);
    const x = el(p, "i"); x.innerHTML = ico("x", 12);
    p.onclick = fn;
  };
  if (selDay) pill(DT.fromISO(selDay).toFormat("ccc, MMM d"), () => { selDay = null; renderAll(); });
  if (selCat) pill(selCat, () => { selCat = null; renderAll(); });

  const rows = c.spend.filter(e =>
    (!selDay || e.day === selDay) && (!selCat || e.category === selCat) &&
    (!query || `${e.item} ${e.category}`.toLowerCase().includes(query)));
  ledS.meta.textContent = `${rows.length} ${rows.length === 1 ? "entry" : "entries"} · ${money(rows.reduce((t, e) => t + e.amount, 0))}`;
  if (!rows.length) { el(ledBody, "div", "bd-empty", "Nothing matches. Log an entry above or change the filters."); return; }
  for (const [day, items] of groupByDay(rows)) {
    const g = el(ledBody, "div", "bd-day");
    const h = el(g, "div", "bd-day-h");
    el(h, "span", "", dayName(day));
    el(h, "small", "", money(items.reduce((t, e) => t + e.amount, 0)));
    items.forEach(e => {
      const row = el(g, "div", "bd-row");
      const ic = el(row, "div", "bd-rico", (e.category || "?")[0].toUpperCase());
      ic.style.setProperty("--c", colorOf(e.category));
      const mid = el(row, "div", "bd-rmid");
      el(mid, "div", "bd-rname", e.item);
      el(mid, "div", "bd-rsub", e.category);
      el(row, "div", "bd-ramt", money(e.amount));
      row.onclick = ev => openNote(e.path, ev);
    });
  }
}

function renderRecv(c) {
  recBody.replaceChildren();
  const rows = c.recv.filter(e => !selDay || e.day === selDay);
  recS.meta.textContent = rows.length ? money(rows.reduce((t, e) => t + e.amount, 0)) : "";
  if (!rows.length) { el(recBody, "div", "bd-empty", `No income logged in this ${scope}.`); return; }
  for (const [day, items] of groupByDay(rows)) {
    const g = el(recBody, "div", "bd-day");
    const h = el(g, "div", "bd-day-h");
    el(h, "span", "", dayName(day));
    el(h, "small", "", money(items.reduce((t, e) => t + e.amount, 0)));
    items.forEach(e => {
      const row = el(g, "div", "bd-row is-in");
      const ic = el(row, "div", "bd-rico is-in"); ic.innerHTML = ico("down", 16);
      const mid = el(row, "div", "bd-rmid");
      el(mid, "div", "bd-rname", e.item);
      el(mid, "div", "bd-rsub", e.source);
      el(row, "div", "bd-ramt", "+" + money(e.amount));
      row.onclick = ev => openNote(e.path, ev);
    });
  }
}

qIn.oninput = () => { query = qIn.value.trim().toLowerCase(); renderLedger(last); };

function renderAll() {
  last = calc();
  renderHero(last); renderIns(last); renderChart(last); renderCats(last); renderLedger(last); renderRecv(last);
}

// ---------- quick add ----------
const form = { kind: "spend" };
const openBtn = el(addS.meta, "span", "bd-edit", "Open");
const fWrap = el(addS.s, "div", "bd-form");
const kseg = el(fWrap, "div", "bd-seg");
const r1 = el(fWrap, "div", "bd-frow");
const inItem = el(r1, "input", "bd-input"); inItem.type = "text"; inItem.placeholder = "What was it?";
const inAmt = el(r1, "input", "bd-input bd-amt"); inAmt.type = "text"; inAmt.inputMode = "decimal"; inAmt.placeholder = "0.00";
const r2 = el(fWrap, "div", "bd-frow");
const inTag = el(r2, "input", "bd-input"); inTag.type = "text";
const inDay = el(r2, "input", "bd-input bd-date"); inDay.type = "date"; inDay.value = todayKey;
const chipsEl = el(fWrap, "div", "bd-pick");
const msg = el(fWrap, "div", "bd-msg");
const go = el(fWrap, "div", "bd-go", "Add entry");

function renderForm() {
  kseg.replaceChildren();
  [["spend", "Spent"], ["recv", "Received"]].forEach(([k, label]) => {
    const t = el(kseg, "div", k === form.kind ? "is-active" : "", label);
    t.onclick = () => { form.kind = k; inTag.value = ""; renderForm(); };
  });
  inTag.placeholder = form.kind === "spend" ? "Category" : "Source";
  chipsEl.replaceChildren();
  (form.kind === "spend" ? catOrder : srcOrder).slice(0, 12).forEach(name => {
    const ch = el(chipsEl, "span", inTag.value === name ? "is-active" : "", name);
    ch.onclick = () => { inTag.value = name; renderForm(); };
  });
}
openBtn.onclick = () => {
  const open = addS.s.classList.toggle("is-open");
  openBtn.textContent = open ? "Close" : "Open";
  if (open) inItem.focus();
};

// finds the right heading in the daily note and drops the line under it
function insertUnder(txt, head, line) {
  const lines = txt.split("\n");
  const esc = head.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^#{1,6}\\s+.*${esc}`, "i");
  const hi = lines.findIndex(l => re.test(l));
  if (hi < 0) return txt.replace(/\s*$/, "") + `\n\n## ${head}\n${line}\n`;
  let end = lines.length;
  for (let i = hi + 1; i < lines.length; i++) if (/^#{1,6}\s/.test(lines[i])) { end = i; break; }
  let at = hi;
  for (let i = hi + 1; i < end; i++) if (/^\s*[-*]\s/.test(lines[i])) at = i;
  lines.splice(at + 1, 0, line);
  return lines.join("\n");
}

go.onclick = async () => {
  const item = clean(inItem.value);
  const tag = clean(inTag.value);
  const amount = parseFloat(inAmt.value.replace(/,/g, ""));
  const day = inDay.value;
  if (!item) { msg.textContent = "Add a name for the entry."; return; }
  if (!(amount > 0)) { msg.textContent = "Enter an amount above zero."; return; }
  if (!tag) { msg.textContent = form.kind === "spend" ? "Pick or type a category." : "Pick or type a source."; return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) { msg.textContent = "Choose a date."; return; }
  const spend = form.kind === "spend";
  const line = `- [item:: ${item}] [amount:: ${amount}] [${spend ? "category" : "source"}:: ${tag}]`;
  const head = spend ? cfg.spentHead : cfg.recvHead;
  const path = `${cfg.folder}/${day}.md`;
  try {
    const f = A.vault.getAbstractFileByPath(path);
    if (!f) await A.vault.create(path, `## ${head}\n${line}\n`);
    else await A.vault.process(f, txt => insertUnder(txt, head, line));
  } catch (err) { msg.textContent = "Could not write to the daily note. " + err.message; return; }
  extras.push({ day, amount, path, item, kind: form.kind, category: spend ? tag : "", source: spend ? "" : tag });
  inItem.value = ""; inAmt.value = "";
  const inView = day >= rangeOf().sk && day <= rangeOf().ek;
  msg.textContent = `Saved to ${DT.fromISO(day).toFormat("MMM d")}${inView ? "" : " (outside the period you are viewing)"}.`;
  renderAll();
  inItem.focus();
};
inAmt.onkeydown = e => { if (e.key === "Enter") go.onclick(); };

const foot = el(root, "div", "bd-foot");
foot.textContent = all.length
  ? `${all.length} entries read from ${diag.pages - diag.noDay - diag.old} daily notes in ${cfg.folder} (last ${cfg.history} days)`
  : diag.pages === 0
    ? `No notes found in "${cfg.folder}". Check daily_folder in this note's properties.`
    : diag.noDay === diag.pages
      ? `Found ${diag.pages} notes in "${cfg.folder}" but none has a date. Daily notes must be named yyyy-MM-dd.`
      : `Found ${diag.pages - diag.noDay - diag.old} recent daily notes but no money lines. ${diag.withAmount} lines have an amount; ${diag.skipped} of them lack a category or source field.`;
renderForm();
renderAll();
} catch (err) {
  const box = dv.container.createEl("pre");
  box.textContent = "Budget dashboard error: " + err.message + "\n" + (err.stack || "");
}
// END OF BUDGET UI
```