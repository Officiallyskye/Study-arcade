

```js
const cur = dv.current();
const file = app.vault.getAbstractFileByPath(cur.file.path);
const mk = (p, tag, cls, text) => p.createEl(tag, { cls, text });
const php = n => (n < 0 ? "-" : "") + "₱" + Math.abs(n).toLocaleString("en-PH", { minimumFractionDigits: 2 });
const IMG = /\.(png|jpe?g|gif|webp|avif|bmp)$/i;
const clean = s => s.replace(/[\[\]]/g, "").replace(/::/g, ":").trim();
const LIST = /^\s*-(\s|$)/;

/* Tiny cache shared by every block on the page, so repeated renders don't re-scan the vault */
const memo = (key, ms, fn) => {
  const c = (window.__dailyMemo = window.__dailyMemo || {});
  const hit = c[key];
  if (hit && Date.now() - hit.t < ms) return hit.v;
  const v = fn();
  c[key] = { t: Date.now(), v };
  return v;
};

/* ───────── ICONS (Iconize names) ───────── */
const ICONS = {
  day_type: { Class: "LiSchool", Duty: "LiStethoscope", Study: "LiBookOpen", Rest: "LiBed", Free: "LiPartyPopper", Holiday: "LiStar" },
  mood: { Great: "LiLaugh", Good: "LiSmile", Okay: "LiMeh", Rough: "LiFrown", Bad: "LiAnnoyed" },
  energy: { High: "LiBatteryFull", Medium: "LiBatteryMedium", Low: "LiBatteryLow" },
  weather: { Sunny: "LiSun", Cloudy: "LiCloudSun", Rainy: "LiCloudRain", Stormy: "LiCloudLightning", Cold: "LiSnowflake", Typhoon: "LiTornado", Blazing: "LiThermometerSun", Windy: "LiWind" },
  location: { Home: "LiHouse", Apartment: "LiBuilding", School: "LiGraduationCap", Hospital: "LiHospital", "Café": "LiCoffee", Out: "LiFootprints" },
  cat: { food: "LiUtensils", transport: "LiBus", school: "LiGraduationCap", load: "LiSmartphone", wants: "LiShoppingBag", bills: "LiReceipt", other: "LiSparkles" },
  period: { Morning: "LiSunrise", Afternoon: "LiSun", Night: "LiMoon" },
  ui: { sleep: "LiMoon", pin: "LiMapPin", minus: "LiMinus", plus: "LiPlus", spent: "LiArrowUpRight", received: "LiArrowDownLeft",
        heart: "LiHeart", check: "LiCheck", refresh: "LiRefreshCw", image: "LiImagePlus", event: "LiCalendarHeart" }
};

/* Draws an Iconize icon. Tries Iconize's API first, then its :Shortcode: rendering; shows nothing if neither works. */
function ic(parent, name) {
  const w = mk(parent, "span", "d-ico");
  if (!name) return w;
  try {
    const svg = app.plugins?.plugins?.["obsidian-icon-folder"]?.api?.getIconByName?.(name)?.svgElement;
    if (typeof svg === "string" && svg.includes("<svg")) { w.innerHTML = svg; return w; }
  } catch (e) {}
  const s = dv.el("span", `:${name}:`);
  w.appendChild(s);
  setTimeout(() => { if (/^\s*:\w+:\s*$/.test(s.textContent)) s.remove(); }, 2500);
  return w;
}

/* Adds a list line under the heading that matches headRe (replaces an empty "- " placeholder). */
function insertUnder(text, headRe, line, title, hashes = "######") {
  const lines = text.split("\n");
  const h = lines.findIndex(l => headRe.test(l));
  if (h < 0) { lines.push("", `${hashes} ${title}`, line); return lines.join("\n"); }
  let at = h;
  for (let i = h + 1; i < lines.length && !/^#{1,6}\s/.test(lines[i]); i++) if (LIST.test(lines[i])) at = i;
  if (at > h && /^\s*-\s*$/.test(lines[at])) lines[at] = line;
  else lines.splice(at + 1, 0, line);
  return lines.join("\n");
}

/* The day's image: the `image` property, else the first image embedded in the note */
const firstEmbed = () => {
  for (const e of app.metadataCache.getFileCache(file)?.embeds ?? []) {
    const f = app.metadataCache.getFirstLinkpathDest(e.link.split("#")[0], file.path);
    if (f && IMG.test(f.path)) return f;
  }
  return null;
};
const imgOf = st => {
  if (st.image) {
    const f = app.metadataCache.getFirstLinkpathDest(String(st.image).replace(/^\[\[|\]\]$/g, "").split("|")[0], file.path);
    if (f && IMG.test(f.path)) return f;
  }
  return firstEmbed();
};

/* ───────── HEADER (hero) ───────── */
if (mode === "hero") {
  const st = { ...(app.metadataCache.getFileCache(file)?.frontmatter ?? {}) };
  const root = dv.container.createEl("div", { cls: "d-hero-root" });
  function draw() {
    root.empty();
    const day = cur.file.day;
    const img = imgOf(st);
    const hero = mk(root, "div", "d-hero" + (img ? " has-img" : ""));
    if (img) hero.style.backgroundImage = `url("${app.vault.getResourcePath(img)}")`;
    mk(hero, "div", "d-kicker", day ? `Week ${day.weekNumber}` : "Daily note");
    mk(hero, "div", "d-title", day ? day.toFormat("cccc") : cur.file.name);
    mk(hero, "div", "d-date", day ? day.toFormat("MMMM d, yyyy") : "");
    const chips = mk(hero, "div", "d-chips");
    const chip = (name, text) => { const c = mk(chips, "span", "d-chip"); ic(c, name); mk(c, "span", "", text); };
    if (st.day_type) chip(ICONS.day_type[st.day_type], st.day_type);
    if (st.event) chip(ICONS.ui.event, st.event);
    ["mood", "energy", "weather"].forEach(k => { if (st[k]) chip(ICONS[k][st[k]], st[k]); });
    if (st.sleep_hours) chip(ICONS.ui.sleep, `${st.sleep_hours}h`);
    if (st.location) chip(ICONS.location[st.location] || ICONS.ui.pin, st.location);
  }
  draw();
  // the Tracker section announces changes so the header updates instantly
  const onSet = e => {
    if (!root.isConnected) { window.removeEventListener("daily-set", onSet); return; }
    st[e.detail.k] = e.detail.v; draw();
  };
  window.addEventListener("daily-set", onSet);

  if (!st.image) {
    const f = firstEmbed();
    if (f) {
      st.image = f.name;
      await app.fileManager.processFrontMatter(file, x => { x.image = f.name; });
      draw();
    }
  }
  // the image lives in the header, so hide its copy in the note body (reading view only)
  const hideSrc = () => {
    const f = imgOf(st);
    if (!f) return;
    dv.container.closest(".markdown-preview-view")?.querySelectorAll(".image-embed").forEach(e => {
      const l = (e.getAttribute("src") || "").split("|")[0].split("#")[0];
      const t = l && app.metadataCache.getFirstLinkpathDest(l, file.path);
      if (t && t.path === f.path && !e.closest(".d-hero-root")) e.classList.add("d-img-src");
    });
  };
  let tries = 0;
  const timer = setInterval(() => { hideSrc(); if (++tries > 20) clearInterval(timer); }, 300);
}

/* ───────── TRACKER (check-in) ───────── */
if (mode === "tracker") {
  const VALUES = {
    day_type: ["Class", "Duty", "Study", "Rest", "Free", "Holiday"],
    mood: ["Great", "Good", "Okay", "Rough", "Bad"],
    energy: ["High", "Medium", "Low"],
    weather: ["Sunny", "Cloudy", "Rainy", "Stormy", "Cold", "Typhoon", "Blazing", "Windy"],
    location: ["Home", "Apartment", "School", "Hospital", "Café", "Out"]
  };
  const st = { ...(app.metadataCache.getFileCache(file)?.frontmatter ?? {}) };
  let pastEv = [];
  try {
    pastEv = memo("pastEv", 300000, () => {
      const fq = {};
      dv.pages('"02 - Personal/Daily"').where(p => p.event).event.array().forEach(e => { e = String(e); fq[e] = (fq[e] || 0) + 1; });
      return Object.keys(fq).sort((a, b) => fq[b] - fq[a]).slice(0, 5);
    });
  } catch (e) { pastEv = []; }

  const root = dv.container.createEl("div", { cls: "d-tracker-root" });
  const set = async (k, v) => {
    st[k] = v;
    draw();
    window.dispatchEvent(new CustomEvent("daily-set", { detail: { k, v } }));
    await app.fileManager.processFrontMatter(file, f => { f[k] = v; });
  };
  // save a picked photo into the vault, embed it in the note and write it to `image`
  const attach = async f => {
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const name = `${cur.file.name}.${ext}`;
    let path;
    try { path = await app.fileManager.getAvailablePathForAttachment(name, cur.file.path); }
    catch (e) { path = app.vault.getAvailablePath(`${file.parent?.path && file.parent.path !== "/" ? file.parent.path + "/" : ""}${cur.file.name}`, ext); }
    const made = await app.vault.createBinary(path, await f.arrayBuffer());
    await app.vault.process(file, t => t.replace(/\s*$/, "") + `\n\n![[${made.name}]]\n`);
    await set("image", made.name);
  };

  function draw() {
    root.empty();
    const card = mk(root, "div", "d-card");
    const grid = mk(card, "div", "d-grid");
    const row = (label, cls) => { const r = mk(grid, "div", "d-row" + (cls ? " " + cls : "")); mk(r, "div", "d-lbl", label); return mk(r, "div", "d-opts"); };
    const opts = (k, label) => {
      const o = row(label);
      for (const val of VALUES[k]) {
        const b = mk(o, "div", "d-opt" + (st[k] === val ? " on" : ""));
        ic(b, ICONS[k][val]); mk(b, "span", "", val);
        b.onclick = () => set(k, st[k] === val ? null : val);
      }
      return o;
    };
    opts("day_type", "Day"); opts("mood", "Mood"); opts("energy", "Energy"); opts("weather", "Weather");
    const lo = opts("location", "Where");
    const inp = lo.createEl("input", { cls: "d-in d-small", type: "text", placeholder: "Other…" });
    if (st.location && !VALUES.location.includes(st.location)) inp.value = st.location;
    inp.onchange = () => set("location", inp.value.trim() || null);

    const so = row("Sleep");
    const has = st.sleep_hours !== null && st.sleep_hours !== undefined && st.sleep_hours !== "";
    const step = d => set("sleep_hours", Math.min(14, Math.max(0, Math.round(((has ? Number(st.sleep_hours) : 7.5) + d) * 2) / 2)));
    const minus = mk(so, "div", "d-opt d-sq"); ic(minus, ICONS.ui.minus); minus.onclick = () => step(-0.5);
    mk(so, "div", "d-val", has ? `${st.sleep_hours} h` : "— h");
    const plus = mk(so, "div", "d-opt d-sq"); ic(plus, ICONS.ui.plus); plus.onclick = () => step(0.5);

    const eo = row("Event", "wide");
    const ev = eo.createEl("input", { cls: "d-in d-event", type: "text", placeholder: "What's happening today?" });
    ev.value = st.event ? String(st.event) : "";
    ev.onchange = () => set("event", ev.value.trim() || null);
    for (const e of pastEv) {
      const b = mk(eo, "div", "d-opt" + (st.event === e ? " on" : ""), e);
      b.onclick = () => set("event", st.event === e ? null : e);
    }

    const po = row("Photo", "wide");
    const cur_img = imgOf(st);
    if (cur_img) mk(po, "div", "d-thumb").style.backgroundImage = `url("${app.vault.getResourcePath(cur_img)}")`;
    const btn = mk(po, "div", "d-opt");
    ic(btn, ICONS.ui.image); mk(btn, "span", "", cur_img ? "Replace image" : "Attach image");
    const pick = po.createEl("input", { cls: "d-file", type: "file", attr: { accept: "image/*" } });
    btn.onclick = () => pick.click();
    pick.onchange = () => { const f = pick.files && pick.files[0]; if (f) attach(f); };
  }
  draw();
}

/* ───────── TASKS (completed today) ───────── */
if (mode === "tasks") {
  const day = cur.file.day;
  const same = d => !!(d && day && d.hasSame && d.hasSame(day, "day"));
  let tasks = [];
  // a task completed on that day can only live in a file modified on/after it, so skip every other file before reading its tasks
  try { if (day) { const t0 = day.startOf("day"); tasks = dv.pages().where(p => p.file.mtime >= t0).file.tasks.where(t => t.completed && same(t.completion)).array(); } } catch (e) {}
  const tidy = raw => {
    const tags = (String(raw).match(/(?:^|\s)#[\w\/-]+/g) || []).map(s => s.trim());
    const text = String(raw).replace(/(?:^|\s)#[\w\/-]+/g, " ")
      .replace(/[✅📅🗓⏳🛫➕❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu, " ")
      .replace(/🔁[^✅📅🗓⏳🛫➕]*/gu, " ")
      .replace(/[🔺⏫🔼🔽⏬]\uFE0F?/gu, " ")
      .replace(/\[[^\]]*::[^\]]*\]/g, " ")
      .replace(/\s+/g, " ").trim();
    return { text: text || String(raw).trim(), tags };
  };
  const root = dv.container.createEl("div", { cls: "d-tasks-root" });
  const card = mk(root, "div", "d-card d-tasks");
  mk(card, "div", "d-count", tasks.length ? `${tasks.length} completed today` : "Nothing completed yet today.");
  for (const t of tasks) {
    const { text, tags } = tidy(t.text);
    const r = mk(card, "div", "d-task");
    ic(mk(r, "div", "d-tick"), ICONS.ui.check);
    const b = mk(r, "div", "d-task-body");
    mk(b, "div", "d-task-text", text);
    mk(b, "div", "d-task-src", String(t.path).split("/").pop().replace(/\.md$/, ""));
    const tg = mk(r, "div", "d-tags");
    tags.slice(0, 2).forEach(g => mk(tg, "span", "d-tag", g));
    r.onclick = e => app.workspace.openLinkText(t.path, cur.file.path, e.ctrlKey || e.metaKey);
  }
}

/* ───────── NEW NOTES (created today) ───────── */
if (mode === "notes") {
  const day = cur.file.day;
  const same = d => !!(d && day && d.hasSame && d.hasSame(day, "day"));
  let notes = [];
  try { notes = dv.pages('-"Templates" and -"02 - Personal/Daily" and -"Scripts"').where(p => same(p.file.cday)).sort(p => p.file.ctime, "asc").array(); } catch (e) {}
  const root = dv.container.createEl("div", { cls: "d-notes-root" });
  if (!notes.length) mk(root, "div", "d-empty", "No new notes today.");
  else {
    const rail = mk(root, "div", "d-rail");
    notes.forEach((p, i) => {
      const c = mk(rail, "div", "d-folder " + (i % 2 ? "c" : "o"));
      mk(c, "div", "d-folder-name", p.file.name);
      mk(c, "div", "d-folder-meta", `Created ${p.file.ctime.toFormat("h:mm a")}`);
      c.onclick = e => app.workspace.openLinkText(p.file.path, cur.file.path, e.ctrlKey || e.metaKey);
    });
  }
}

/* ───────── BUDGET: summary + quick add ───────── */
if (mode === "money") {
  const CATS = ["food", "transport", "school", "load", "wants", "bills", "other"];
  const items = cur.file.lists.where(l => l.amount);
  const sum = a => a.reduce((t, l) => t + Number(l.amount), 0);
  const spentItems = items.where(l => l.category).array();
  let spent = sum(spentItems);
  let got = sum(items.where(l => l.source).array());
  const byCat = {};
  spentItems.forEach(l => { const c = String(l.category).toLowerCase(); byCat[c] = (byCat[c] || 0) + Number(l.amount); });

  let past = [];
  try {
    past = memo("pastSources", 600000, () => {
      const freq = {};
      const cutoff = dv.luxon.DateTime.now().minus({ days: 90 }).toISODate(); // daily notes are named YYYY-MM-DD
      dv.pages('"02 - Personal/Daily"').where(p => p.file.name >= cutoff).file.lists.where(l => l.source).source.array()
        .forEach(s => { s = String(s); freq[s] = (freq[s] || 0) + 1; });
      return Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 5);
    });
  } catch (e) { past = []; }

  const root = dv.container.createEl("div", { cls: "d-money-root" });
  const wallet = mk(root, "div", "d-wallet");
  const drawWallet = () => {
    wallet.empty();
    const top = mk(wallet, "div", "d-w-top");
    const main = mk(top, "div", "d-w-main");
    mk(main, "div", "d-lbl", "Spent today");
    mk(main, "div", "d-w-big", php(spent));
    const side = mk(top, "div", "d-w-side");
    const stat = (label, val, cls) => { const s = mk(side, "div", "d-w-stat"); mk(s, "span", "", label); mk(s, "b", cls, val); };
    stat("Received", php(got), "in");
    stat("Net", php(got - spent), "net");
    const cats = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    if (!cats.length) return;
    const bar = mk(wallet, "div", "d-seg");
    cats.forEach(([c, v], i) => {
      const s = mk(bar, "div", i % 2 ? "c" : "o");
      s.style.flexGrow = String(v);
      s.style.opacity = String(Math.max(0.55, 1 - i * 0.1));
    });
    const leg = mk(wallet, "div", "d-legs");
    cats.forEach(([c, v], i) => {
      const g = mk(leg, "div", "d-leg");
      mk(g, "i", i % 2 ? "c" : "o");
      mk(g, "span", "", `${c} ${php(v)}`);
    });
  };
  drawWallet();

  const card = mk(root, "details", "d-add");
  let kind = "Spent", cat = "food";
  const sm = mk(card, "summary", "");
  ic(sm, ICONS.ui.plus); mk(sm, "span", "", "Add entry");
  const body = mk(card, "div", "d-add-body");
  const tabs = mk(body, "div", "d-tabs");
  const tS = mk(tabs, "div", "d-tab on"); ic(tS, ICONS.ui.spent); mk(tS, "span", "", "Spent");
  const tR = mk(tabs, "div", "d-tab"); ic(tR, ICONS.ui.received); mk(tR, "span", "", "Received");
  const pair = mk(body, "div", "d-pair");
  const item = pair.createEl("input", { cls: "d-in", type: "text", placeholder: "Item" });
  const amt = pair.createEl("input", { cls: "d-in d-amt", type: "text", placeholder: "₱ Amount", attr: { inputmode: "decimal" } });
  const src = body.createEl("input", { cls: "d-in", type: "text", placeholder: "Source (e.g. Allowance, GCash)" });
  const opts = mk(body, "div", "d-opts scroll");
  const go = mk(body, "div", "d-go", "Add");
  const msg = mk(body, "div", "d-msg", "");

  const drawOpts = () => {
    opts.empty();
    if (kind === "Spent") {
      for (const c of CATS) {
        const b = mk(opts, "div", "d-opt" + (c === cat ? " on" : ""));
        ic(b, ICONS.cat[c]); mk(b, "span", "", c);
        b.onclick = () => { cat = c; drawOpts(); };
      }
    } else {
      for (const s of past) mk(opts, "div", "d-opt", s).onclick = () => { src.value = s; };
    }
  };
  const setKind = k => {
    kind = k;
    tS.toggleClass("on", k === "Spent");
    tR.toggleClass("on", k === "Received");
    card.toggleClass("recv", k === "Received");
    src.style.display = k === "Spent" ? "none" : "";
    drawOpts();
  };
  tS.onclick = () => setKind("Spent");
  tR.onclick = () => setKind("Received");
  setKind("Spent");

  const add = async () => {
    const n = parseFloat(amt.value.replace(/[₱,\s]/g, ""));
    if (!(n > 0)) { msg.setText("Enter an amount first"); return; }
    const tag = kind === "Spent" ? `[category:: ${cat}]` : `[source:: ${clean(src.value) || "other"}]`;
    const name = clean(item.value) || (kind === "Spent" ? cat : "Received");
    const line = `- [item:: ${name}] [amount:: ${n}] ${tag}`;
    await app.vault.process(file, t => insertUnder(t, new RegExp("^#{1,6}\\s.*\\b" + kind + "\\s*$"), line, kind));
    if (kind === "Spent") { spent += n; byCat[cat] = (byCat[cat] || 0) + n; } else got += n;
    drawWallet();
    item.value = ""; amt.value = "";
    msg.setText(`Added: ${name}, ${php(n)}`);
    item.focus();
  };
  go.onclick = add;
  [item, amt, src].forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") add(); }));
}

/* ───────── GRATITUDE: prompt + one line ───────── */
if (mode === "grat") {
  const PROMPTS = ["A small win today", "Someone who helped me", "Something I'm looking forward to", "A moment that made me smile", "A comfort I had today", null];
  let i = (cur.file.day?.ordinal ?? 0) % PROMPTS.length;   // a different prompt each day; tap to change
  const root = dv.container.createEl("details", { cls: "d-compose" });   // closed by default: reading view stays clean
  const sm = mk(root, "summary", "");
  ic(sm, ICONS.ui.plus); mk(sm, "span", "", "Add gratitude");
  const pr = mk(root, "div", "d-c-prompt");
  ic(pr, ICONS.ui.heart);
  const lab = mk(pr, "span", "");
  ic(mk(pr, "div", "d-c-shuffle"), ICONS.ui.refresh);
  const show = () => lab.setText(PROMPTS[i] ?? "Free write");
  show();
  pr.onclick = () => { i = (i + 1) % PROMPTS.length; show(); };
  const row = mk(root, "div", "d-logrow");
  const inp = row.createEl("input", { cls: "d-in", type: "text", placeholder: "Write it here…" });
  const go = mk(row, "div", "d-go d-sq"); ic(go, ICONS.ui.plus);
  const msg = mk(root, "div", "d-msg", "");
  const add = async () => {
    const text = inp.value.trim();
    if (!text) return;
    const line = `- ${PROMPTS[i] ? `**${PROMPTS[i]}:** ` : ""}${text}`;
    await app.vault.process(file, t => insertUnder(t, /^#{1,6}\s.*\bGratitude\s*$/, line, "Gratitude", "##"));
    inp.value = "";
    msg.setText("Saved");
  };
  go.onclick = add;
  inp.addEventListener("keydown", e => { if (e.key === "Enter") add(); });
}
```