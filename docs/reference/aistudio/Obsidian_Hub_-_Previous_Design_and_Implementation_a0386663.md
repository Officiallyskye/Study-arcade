---
type: reference
tags:
  - reference
  - obsidian-hub
---

# Obsidian Hub: Previous Design & Implementation Reference

> **Purpose:** foundation document for the next iteration of the Obsidian Hub. It records what was actually designed and built, so a new AI session can understand the previous system without the development history.
> **Scope:** documentation only. No redesign, no improvement suggestions.

---

## 0. How to read this document (source and confidence)

The previous source files were **not re-supplied** in the session that produced this document. The only full document available was the *Obsidian Design System* file (v1 of the homepage and subject note). Later iterations are known only from recorded decisions and requests. Every statement therefore carries a confidence tag:

| Tag | Meaning |
|---|---|
| **[DS]** | Stated in the Obsidian Design System file. Highest confidence, includes concrete values. |
| **[REC]** | Recorded as a decision or request made in later sessions. The *intent* is known, but exact code, selectors and values are **not** available. |
| **[UNKNOWN]** | Cannot be verified. Requires confirmation or the original files. |

**Not available in this session:** the actual contents of `Homepage.md`, `homepage.css`, `Scripts/*.md`, `Subject Note (BIO 270).md`, `subject-paper.css`, the daily note template, the note-block callout CSS, and any plugin source. Code shown below is limited to patterns explicitly described in **[DS]** and is labelled as illustrative of the documented rule, **not** recovered original code.

**Evolution (chronological order of what is known):**

1. **v1 [DS]:** `Homepage.md` + `homepage.css`, `Subject Note (BIO 270).md` + `subject-paper.css`. Single-script homepage with paper theme.
2. **Homepage redesign round [REC]:** scripts split into `Homepage.md`, `Scripts/HomepageCore.md`, `Scripts/HomepageUI.md` + `homepage.css`. New features: floating dock, collapsing hero, Compact/Wide option, quiz card, money glance.
3. **Modular layout [REC]:** `Homepage.md` (stub + config), `Scripts/HomepageGlue.md`, `Scripts/HomepageModules.md`, `homepage.css`.
4. **Subject colour system, note blocks, Tasks/Projects hub ideas [REC]**
5. **Plugin decision [REC]:** decision to build an Obsidian plugin (homepage first, code-block-driven, homepage remains a note). **Status of that plugin is UNKNOWN.**

Because the later iterations overwrote parts of v1, **the exact current state of the hub is UNKNOWN** and needs confirmation against the real files (see §7).

---

## 1. Context and environment

### 1.1 Device and usage [DS]

- **Primary device:** Honor Pad 10 tablet (also used on phone). Reading view is the primary view.
- Designed for touch: tap targets 24px or larger, whole cards clickable.
- Later also used on a PC [REC] (the plugin build was done from a PC with the aim of mobile use afterwards).

### 1.2 Theme [DS]

- Baseline theme with **Anuppuccin Style Settings**.
- Light mode = Flexoki-light (cream background). Dark mode = `#262624`.
- Metadata style: block. Checkbox radius: 100px. Headings: **Creato Display**.
- Rule: **never set a custom page background**; neutrals always come from theme variables.

### 1.3 Plugins in play [DS]

| Plugin | Role |
|---|---|
| **Dataview** (dataviewjs) | Runs all homepage and subject-note scripts |
| **Tasks** | Task queries (subject note Tasks block, focus list) |
| **TaskForge** | Task storage in `06 - Inbox/TaskForge` |
| **Notebook Navigator** | Supplies file icons that are copied into cards/hero |
| **Templater / core Templates / Periodic Notes** | Daily note creation (code supports all three) |
| **Iconize** [REC] | Heading shortcodes like `:LiWallet:` in the daily note template. Relationship to Notebook Navigator icons is UNKNOWN |

### 1.4 Vault folders [DS]

| Folder | Purpose |
|---|---|
| `01 - BS Nursing` | Subjects and lessons |
| `02 - Personal/Daily` | Daily notes, named `yyyy-MM-dd` |
| `06 - Inbox/TaskForge` | Tasks |
| `Templates` | Excluded from stats and queries |
| `Scripts/` [REC] | Homepage script notes (Core/UI, later Glue/Modules). Exact location in vault is UNKNOWN |

### 1.5 Homepage tiles [DS]

Nursing (`Nursing - Homepage`), Tasks (`06 - Inbox/TaskForge`), Movies (`movies`), Games (`Games.base`), Budget (`Budget Dashboard`), Projects (`project`).

---

## 2. Design language and visual identity

### 2.1 Core principles [DS]

- Soft, rounded, card-based.
- **Varied weights:** one big bold hero, medium cards, quiet footer text. Cohesive but never squeezed or grid-boring.
- Clear separation: generous space between sections, a title and divider line per section, small uppercase labels.
- **Visuals first:** the lesson icon is the star of each lesson card; the note's own icon sits in the hero.
- "Paper" feel in moderation: legal-pad sheets and index cards on the homepage; flat cards (no heavy texture) on subject notes.
- Inspiration: rounded app-style cards, pill tabs, circle action buttons, folder cards, soft pastel tints.

### 2.2 Palette [DS]

**Rule: every accent is orange or teal.** Neutrals always from theme variables.

| Role | Light | Dark |
|---|---|---|
| Orange / terracotta (fills) | `#E2693B` | same |
| Orange text on tints | `#C24E22` | `#EE8A5E` |
| Teal (fills) | `#3DB8B8` | same |
| Teal text on tints | `#1C8686` | `#6FD0D0` |
| Hero gradient | `#F0916A` → `#E2693B` (55%) → `#C9532A` | same |
| Peach paper | `#FADFCF`, rule `#7CCACA`, margin `#D9552A`, text `#4A2A1C` | `#4A3027`, rule `#4F9494`, margin `#C2562D`, text `#F6E3D8` |
| Pale-teal paper | `#D7F0EF`, text `#123F3F` | `#1D4545`, rule `#3F8585`, text `#D6F1F0` |

**Neutral variables:**
- Cards: `var(--background-secondary)`
- Borders: `var(--background-modifier-border)`
- Text: `var(--text-normal)` / `var(--text-muted)`

**Tints:** `color-mix(in srgb, var(--c) 16%, transparent)` for pill and icon backgrounds, with the matching "-d" (dark text) colour for the text.

**Status colours:** done = teal, ongoing = orange, anything else = muted.

**Subject colour presets [REC]:** subject notes gained a `color` property with **8 presets** (orange, teal, indigo, rose, green, amber, violet, blue), applied through a `data-sj` attribute in `subject-paper.css`. The requested intent was to show the same subject colours on the homepage. This is a **deliberate extension beyond the original "orange + teal only" rule**; how the exact hex values were chosen and whether the homepage adopted them is **UNKNOWN**.

### 2.3 Typography [DS]

- **Fonts:** the theme's default (Creato Display for headings). **No handwriting font** (it was tried and removed).
- **Section labels:** 15px, weight 800, uppercase, letter-spacing `.1em`, title on the left and meta on the right, 1px divider below.
- **Sizes:** hero title 30-32px / 800; card titles 15-16px / 700; meta 12px muted; pills 11px / 700.

### 2.4 Shape, spacing, depth [DS]

| Property | Value |
|---|---|
| Radii | hero 24-28px; cards 16-24px; pills 99px; icon squircles 10-16px; folders `0 16px 16px 16px` |
| Spacing | subject note section gap 36px; homepage gap 24px |
| Shadows | very subtle: `0 2px 6px rgba(0,0,0,.06)` |
| Press feedback | `:active` scale .94-.98 |
| Lesson icon box | 56px |

### 2.5 Rejected / not wanted [DS] + [REC]

- Vertical accent bars before headings
- Custom page background colour
- Handwriting fonts
- Study-hours tracker
- Quick-capture tile
- A "% of day gone" bar
- A cut-off background glow on the homepage (cards should be individual, not bound to a border) [REC]
- A photo on the homepage header [REC]
- The solid-orange "mood" quiz card (back to the simpler tinted look) [REC]
- A colourful/distracting header in Anki cards (glass/blur, simple) [REC]

### 2.6 Responsive behaviour [DS]

- One column on phones. Two columns (3fr/2fr) from 680px using a **container query** on `.hp-root`.
- Sections have `order` so the phone order differs from the tablet order.
- Later [REC]: a **3-column layout on wide screens** and a **Compact/Wide layout option** were added. The breakpoints and mechanism for these are **UNKNOWN**.

---

## 3. UI elements: homepage

### 3.1 Hero [DS]

- **Purpose:** greeting, weekly progress and day navigation in one header.
- **Style:** orange gradient (`#F0916A` → `#E2693B` at 55% → `#C9532A`), two decorative circles (one white, one teal), radius 24-28px.
- **Contents:** greeting, 🔥 weekly progress bar (streak + "n/7 studied this week"), and the **week strip** inside it.
- **Later changes [REC]:**
  - Week strip merged back into the hero header (the earlier pill version was preferred).
  - Photo removed from the homepage header.
  - **Hero collapses to a slim bar on scroll** (approved). Mechanism UNKNOWN.
  - A subject cover on the hero was approved for the homepage, but the later request to have *no photo* on the homepage header supersedes it. **Final state requires confirmation.**
  - The Properties button is hidden on the homepage.

### 3.2 Week strip [DS]

- 7 day pills. **Today** = white pill with orange text. **Studied day** = teal underline. **Dots** = tasks due.
- Tapping a day opens that day's daily note, or **creates it from the template** (fallback order: Templater → core Templates → raw copy).
- `week_start: 1` (Monday).
- Later: bigger tap targets approved [REC].

### 3.3 Study streak [DS]

- A day counts if **any note in the nursing folder was edited** that day.
- Today does not break the streak until the day ends.
- A review of the homepage listed "streak inflation" as a bug to fix [REC]. Whether it was fixed is UNKNOWN.

### 3.4 Today cards [DS]

- 2×2 mini cards: due today, overdue, streak, to review. Each has an icon squircle.

### 3.5 Jump-to tiles [DS]

- Two featured tiles (Nursing, Tasks, with counts) plus four circle buttons.
- All are **`onclick` divs, not links** (touch-friendly, whole-card taps).

### 3.6 Focus list [DS]

- Task rows. The circle **completes the task** by changing `[ ]` to `[x]` in the source file.
- Due pill: overdue = orange, today = teal. Tag pill.
- Limit via `focus_limit: 8`.
- Known bug reported in a later review: "wrong task ticked" [REC]. Fix status UNKNOWN.

### 3.7 Review queue and Recently updated [DS]

- **Review queue:** nursing notes untouched for 14+ days, oldest first (`review_days: 14`).
- **Recently updated:** newest notes (`recent_limit: 6`).

### 3.8 Footer [DS]

- One quiet stats line: days active · notes · tags · nursing · daily notes.
- "Days active" counts from the **oldest daily note's filename**, not file creation dates.
- Later: "one stats strip" approved [REC].

### 3.9 Paper theme (legal-pad sheets) [DS]

Applied to **Focus, Review and Recent**.

- 48px title row, 32px ruled rows, a margin line, a torn right edge via `clip-path`.
- Shadow applied with **`filter: drop-shadow` on the wrapper**, because `clip-path` would cut a `box-shadow`.
- Lives in **one block at the bottom of the CSS**, so deleting it reverts to plain cards.
- Colours: peach paper and pale-teal paper (see §2.2).

### 3.10 Added in later iterations [REC]

Details of implementation are **UNKNOWN** for all of these:

| Element | Known intent |
|---|---|
| **Floating shortcut dock** | Must actually float over the page; later requested "slightly bigger and higher" for the tablet. A review noted *hover preview killing the dock* |
| **Quiz card** | Full-width on tablet; "calm vs hot" mood was tried then reverted to a simple tinted look; replaces the prominent "continue lesson" with the *next quiz* |
| **Continue-lesson card** | Made less prominent |
| **Money glance card** | Reads `[amount:: ]` under Spent / Received headings in recent daily notes; currency ₱; opens `Budget Dashboard` |
| **Section labels on each block** | Approved |
| **Varied card weights** | Approved |
| **Compact / Wide layout option** | Requested after trying the redesign |
| **Refresh button** | A review reported it could crash |
| **Auto-Lite lock** | Mentioned in a review as an issue. Meaning of "Lite" mode is **UNKNOWN** |
| **Same-day quiz chips, future daily notes** | Listed as review issues |

---

## 4. UI elements: subject note

Enabled per note with `cssclasses: paper`. Works for any subject: everything is read from the note's own properties. [DS]

### 4.1 Properties panel and title [DS]

- Properties panel made **borderless and transparent** so it blends in.
- The inline title is **hidden** because the hero replaces it.

### 4.2 Hero [DS]

- Orange gradient over the `image` cover property (used as a backdrop).
- A rounded box at the left holds the **note's own icon**, copied from the page's top-left, with the original hidden.
- Then: kicker, title, chips (course number, units, room, instructor), and a lessons-done progress bar.
- A `color` property with 8 presets now recolours it [REC] (see §2.2).

### 4.3 Lessons [DS]

- **Tabs:** pill tabs All / Ongoing / Done with counts, grouped under **Unit** headings.
- **Card layout:** `56px icon box` (the lesson's icon; falls back to the lesson number) | **topic as a link** with "Lesson 1.2" beneath | pills on the right.
- The unit number lives only in the group heading.
- **Status pill:** tap to cycle through `STATUSES = ["ongoing","done"]`. Updates the card, tab counts and hero instantly, and writes `status` to the lesson's frontmatter.
- **Quiz pill:**
  - A date shows as "Quiz · Oct 19" (Today / Tomorrow; orange within 3 days; faded when past).
  - Text containing "Finished" shows "✓ Quiz done" in teal.
  - `-` shows nothing.

### 4.4 Projects rail [DS]

- Side-scrolling rail of **folder cards**: a tab, a paper sheet peeking out, a tinted body alternating orange and teal, the name, and "Edited Nd ago".
- Folder radius `0 16px 16px 16px`.
- A dashed **Add** card opens a search box that finds existing notes or creates a new one.
- **Edit → ✕** removes a card from the `projects` property and **never deletes the note**.
- Stored in frontmatter as quoted wikilinks.

### 4.5 Tasks block [DS]

- A Tasks query inside an index card, with clutter hidden: `hide backlink`, `hide edit button`, `hide created date`, `hide toolbar`.

---

## 5. UI elements: other notes

### 5.1 Daily note template [REC]

Sections: intention callout, Log, Completed Today (Dataview TASK query), Others (Gratitude callout), Received and Spent money logs. Money logs are list items with inline fields (`item`, `amount`, `category` / `source`). Headings use Iconize shortcodes such as `:LiWallet:`. Requested a *light* improvement reusing the paper style. **Template contents are UNKNOWN.**

### 5.2 Lesson hub pages [REC]

For complex lessons (e.g. special senses in A&P), content is split into separate notes under a hub page:
- **Overview:** notebook callout, `==highlights==`
- **Core notes** and **Support notes**: wikilink lists (Glossary, Review and Self-Test, Homeostatic Imbalances)
- A per-note **mastery property** shown on the hub page.

### 5.3 Note-building blocks [REC]

- **Chosen approach:** callout-based blocks, with custom callout types styled by **one CSS snippet**, no per-note `cssclass` needed.
- **Requested blocks:** nicer lists with a `mastered` property, horizontal-scroll fact strips, a multi-card flashcard block, a quiz-me block.
- The alternative considered and not chosen: a dedicated CSS activated by simple keywords, or a template with `cssclasses`.
- **Callout names, CSS and build status are UNKNOWN.**

### 5.4 Anki card CSS [REC]

Type-in-the-answer card CSS styled to match the vault's design language. Constraints: simple (not colourful) header, glass/blur look, better layout, less rounded corners. Final CSS is UNKNOWN.

### 5.5 Tasks hub and Projects hub (planned) [REC]

Requested but **status UNKNOWN (ideas stage)**:
- Tasks hub replacing the current tasks note: tabs (overdue, ongoing, all…), add tasks from the hub.
- Projects hub with a scheduler (to separate the deadline from the day the user plans to work).
- Task format in use:
  `- [ ] Bio Lab Portfolio #bio270 ➕ 2026-10-16 📅 2026-12-01`
  with `⏳` scheduled, `✅` done, optional `⏰` time with `#remind-at-due`. Subject tags: `#bio270`, `#ss110`, `#psy110`, `#mth101`, `#chem216`, `#pathfit1`, `#nur210`.

---

## 6. Code architecture and file organisation

### 6.1 v1 file set [DS]

| File | Purpose |
|---|---|
| `Homepage.md` | Homepage: dataviewjs blocks plus config properties |
| `homepage.css` | Snippet: palette variables, hero, cards, paper theme |
| `Subject Note (BIO 270).md` | Subject template: frontmatter, one dataviewjs block, Tasks query |
| `subject-paper.css` | Snippet for notes with `cssclasses: paper` |

CSS snippets live in `.obsidian/snippets/` and **must be enabled in Settings → Appearance**.

### 6.2 Homepage split, stage 1 [REC]

```
Homepage.md              (entry note)
Scripts/HomepageCore.md  (logic)
Scripts/HomepageUI.md    (rendering)
homepage.css
```
Mechanism by which `Homepage.md` loads the Scripts notes is **UNKNOWN**.

### 6.3 Modular layout, stage 2 [REC] (chosen layout)

```
Homepage.md                 stub + config properties
Scripts/HomepageGlue.md     toolkit + module runner
Scripts/HomepageModules.md  each feature as a labelled block
homepage.css                one file, one section per feature
```

**Stated goals:** each feature keeps working without the others, so a change in one module cannot break the rest. The speed/memory optimisation (tasks off Dataview, narrower rebuild trigger, lazy cards) was planned to come **after** the split; whether it was done is UNKNOWN.

### 6.4 Configuration location [DS]

Config lives **in the note's frontmatter, not in code**:

| Property | Meaning |
|---|---|
| `nursing_folder` | Nursing root |
| `daily_folder` | Daily notes folder |
| `templates_folder` | Excluded from queries |
| `daily_template` | Empty = use plugin settings |
| `review_days` | 14 |
| `focus_limit` | 8 |
| `recent_limit` | 6 |
| `week_start` | 1 = Monday |

### 6.5 Frontmatter schemas [DS]

**Subject note:**

```yaml
type: subject
cssclasses: [paper]
course_number: BIO 270
course_title: Anatomy and Physiology
semester: 1
units: 5
instructor:
room: NAB 203
projects:            # quoted wikilinks, written by the + / ✕ buttons
  - "[[Lab Manual Exercises Checklist|Lab Manual]]"
tags: [subject]
image: bio270cover.png   # used as hero backdrop
```
Plus a `color` property [REC] (8 presets).

**Lesson note:** `type: lesson`, `course_number`, `term: final`, `unit`, `sub_unit` (e.g. 1, 1.2), `topic`, `status` (`ongoing` / `done`), `quiz` (a date, `Finished`, or `-`).

**Mastery property** [REC]: a per-note property for the hub page. Its name and values are UNKNOWN.

### 6.6 Plugin direction [REC]

A decision was made to turn the dataviewjs system into an **Obsidian plugin**: homepage first, code-block-driven, with the homepage staying a note. Whether any plugin code exists, and what the code block syntax is, are **UNKNOWN**.

### 6.7 Working preference [REC]

The user prefers to be told **which module and which CSS part to change** rather than receiving entire new files every time.

---

## 7. Implementation techniques and reusable methods

### 7.1 Documented technical rules [DS]

**Container creation.** Never create grid or flex containers with `dv.el("div","",{cls})`, because it adds an empty first child that takes a grid cell. Use:

```js
dv.container.createEl("div", { cls: "..." });
```
*(Pattern from the documented rule; not recovered original code.)*

**Writing properties.** `dv.current().file` is **not** a TFile. Use:

```js
const file = app.vault.getAbstractFileByPath(path);
await app.fileManager.processFrontMatter(file, fm => { /* edit fm */ });
// read fresh values:
const fm = app.metadataCache.getFileCache(file).frontmatter;
```
*(Illustrative of the documented methods.)*

**Frontmatter wikilinks** must be **quoted**. Unquoted `[[x]]` becomes a nested list. The code tolerates this, but it should not be relied on.

**Style injection persistence.** An injected `<style>` from an old version persists until Obsidian restarts. The homepage removes the old `#hp-styles` element; a full restart clears the rest.

**CSS strategy.** Styles are in CSS snippets. Use theme variables for neutrals so light/dark both work. Use `color-mix()` for tints and `@container` for responsive layout.

**Icons.** The icon plugin decorates real Dataview links (`dv.fileLink` rendered via `dv.el("span", link)`). The system **copies the icon the plugin draws** into the card or hero box and hides the original with a marker class.
- Never hide anything whose text is longer than ~4 characters, or the title disappears.
- If icons don't show, the box falls back to the lesson number.

**Tap handling.** Cards use `onclick` but **ignore clicks that land on an inner `<a>`**. Ctrl/Cmd-click opens in a new tab.

**Self-contained scripts.** Each dataviewjs block is self-contained, with config in frontmatter or at the top of the block. No `localStorage` or form tags in artifacts.

**Syntax check.** Always syntax-check generated JS, e.g. `new Function('return (async()=>{'+code+'})')`.

### 7.2 Layout techniques [DS]

| Effect | Technique |
|---|---|
| Responsive columns | Container query on `.hp-root`; two columns 3fr/2fr from 680px |
| Different order on phone vs tablet | CSS `order` on sections |
| Torn paper edge | `clip-path` on the sheet |
| Shadow on clipped shape | `filter: drop-shadow` on a wrapper (not `box-shadow`) |
| Pastel tints | `color-mix(in srgb, var(--c) 16%, transparent)` |
| Press feedback | `:active` scale .94-.98 |
| Side-scroll rail | Projects folder rail (CSS details UNKNOWN) |
| Removable paper theme | All paper CSS in one trailing block |

### 7.3 Interaction patterns [DS]

| Interaction | Behaviour |
|---|---|
| Complete a task | Circle toggles `[ ]` → `[x]` in the source file |
| Cycle lesson status | Tap the pill; updates UI instantly and writes `status` to frontmatter |
| Open/create daily note | Tap a day pill; Templater → core Templates → raw copy |
| Add/remove project | Add card with search/create; Edit → ✕ edits the `projects` property only |
| Navigate | Whole-card `onclick` tiles and circle buttons |

### 7.4 Techniques in later iterations [REC]

The following were built, but **their implementation is UNKNOWN**: floating dock (float over the page), hero collapse on scroll, Compact/Wide switch, subject colour via `data-sj`, callout-based note blocks styled by a single snippet, money glance parsing `[amount:: ]` from daily notes.

---

## 8. Limitations, decisions and open issues

### 8.1 Confirmed limitations / technical constraints [DS]

- `dv.el("div","",{cls})` injects an empty first child that breaks grid/flex layout.
- `dv.current().file` is not a TFile, so property writes require a vault lookup.
- Unquoted frontmatter wikilinks become nested lists.
- An injected `<style>` persists until Obsidian restarts.
- `clip-path` cuts `box-shadow`, which forces the `drop-shadow` wrapper.
- CSS snippets must be manually enabled.
- Icon copying only works when the icon plugin decorates a real Dataview link, and fails gracefully to the lesson number.

### 8.2 Intentional design decisions [DS] + [REC]

- Orange + teal only for accents (extended later to 8 subject colours [REC]).
- Neutrals from theme variables; no custom page background.
- Default fonts; no handwriting font.
- Cards as `onclick` divs rather than links.
- Config in frontmatter.
- Paper theme isolated for easy removal.
- Homepage excludes study hours, quick capture, and a "% of day" bar.
- Modular scripts so features are independent [REC].
- Callout-based note blocks, no per-note `cssclass` [REC].
- Plugin route chosen, homepage stays a note [REC].

### 8.3 Reported issues needing confirmation [REC]

A review of the homepage listed these; **whether each was fixed is UNKNOWN:**

1. Refresh button crash
2. Wrong task ticked
3. Streak inflation
4. Auto-Lite lock
5. Same-day quiz chips
6. Future daily notes appearing
7. Hover preview killing the dock

### 8.4 Potential weaknesses or areas to revisit (observed from the record only)

- **Performance:** the user asked to reduce memory and heavy Dataview use, shorten scripts, keep all features. Planned measures: tasks off Dataview, narrower rebuild trigger, lazy cards. **Completion UNKNOWN.**
- **Source of truth:** v1 [DS] and the later modular layout [REC] overlap; the current file contents may differ from v1.
- **Palette drift:** "orange + teal only" vs the 8 subject colours.
- **Hero photo:** conflicting records (subject cover on the hero approved; then "no photo on the homepage header").
- **Plugin vs dataviewjs:** unclear which currently runs the hub.

### 8.5 Backlog ideas recorded in the design system [DS] (not built at v1)

1. Add-lesson card (prefilled `type`, `course_number`, `term`, `unit`, `status`)
2. Coming-up strip (quizzes and tasks as countdown chips)
3. Confidence dots per lesson + "Shaky" tab
4. "Needs review" tab (not opened in 14+ days)
5. Continue button and "Surprise me"
6. Unit progress rings with a completion celebration
7. Grades (`score` property, running average ring)
8. Study heat strip (last 14 days)
9. Project types (colour-coded, pinned favourites)

Some of these may have been implemented later (e.g. a next-quiz card). **Status UNKNOWN.**

---

## 9. Items requiring confirmation

| # | Item | What is needed |
|---|---|---|
| 1 | Current `Homepage.md` content | The actual file |
| 2 | `Scripts/` notes (Core/UI or Glue/Modules) and how they are loaded | Files + loading mechanism |
| 3 | Current `homepage.css` and `subject-paper.css` | Files |
| 4 | Dock, hero-collapse and Compact/Wide implementation | CSS/JS sections |
| 5 | Subject `color` preset hex values | `subject-paper.css` |
| 6 | Callout note-block CSS and callout names | Snippet file |
| 7 | Daily note template | Template file |
| 8 | Whether the plugin exists and its state | Plugin folder / `manifest.json` |
| 9 | Fix status of §8.3 issues | Current behaviour |
| 10 | Location of `Scripts/` folder in the vault | Vault structure |
| 11 | Mastery property name and values | Lesson/hub notes |
| 12 | Whether the money glance, quiz card and Tasks/Projects hubs were completed | Files |

---

## 10. Prompt template from the original system [DS]

> Use my Obsidian design system (attached). Orange `#E2693B` + teal `#3DB8B8` only, neutrals from theme variables, no custom page background, default fonts. Soft rounded cards, section headers with a divider, icon-first lesson cards, onclick cards on touch, container-query two columns on my Honor Pad 10. Config goes in frontmatter. Deliver a `.md` plus a CSS snippet, syntax-check the JS, and keep the dataviewjs rules from section 7.

---

## 11. Suggested attachments for the next session

To remove the **UNKNOWN** items above, attach alongside this file: `Homepage.md`, all `Scripts/*.md`, `homepage.css`, `subject-paper.css`, the callout-blocks CSS snippet, the daily note template, and (if it exists) the plugin's `manifest.json`, `main.js` and `styles.css`.
