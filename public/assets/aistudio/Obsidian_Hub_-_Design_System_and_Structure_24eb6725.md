---
type: reference
tags:
  - reference
  - obsidian-hub
  - design-system
  - structure
status: living-document
version: 3
updated: 2026-12-07
---

# Obsidian Hub: Design System & Structure (living document)

> **Rule:** every hub update ships with this file, updated. It is the single source of truth for the *next* hub. Nothing here is built yet.
> **Companions:** *Previous Design and Implementation* (v2, what exists), *Modernization Proposal* (options and reasoning). Where this file disagrees with the proposal, **this file wins** (see §0.3).
> **Order of work (agreed):** structure and features first, design second. Part B is therefore **provisional** and will be refined after Part A is settled.

**Status tags:** **AGREED** = you decided it. **PROPOSED** = my recommendation, awaiting your OK. **OPEN** = needs your input or a later adjustment.

---

## 0. Decisions, scope, change log

### 0.1 Decision log

| ID | Decision | Status | Source |
|---|---|---|---|
| D1 | Homepage is a command center; first-class content is the **upcoming quiz/activity** and the **subject notes** | AGREED | your answers |
| D2 | Build on a **custom plugin core** ("Hub", working name); you are comfortable with custom plugins | AGREED in principle | your answers |
| D3 | Layout direction: **Bento command center** (references supplied, §B.12) | AGREED | your answers |
| D4 | **No quick capture on the homepage**; it lives in the daily note | AGREED | your answers |
| D5 | Dates: `⏳` = *when I will do it*, `📅` = *when I will pass it*. Both stay | AGREED | your answers |
| D6 | **Confidence** per lesson is optional; no feature may depend on it | AGREED (you will practise it) | your answers |
| D7 | Subject tile shows **next quiz, progress, last lesson**; tapping it **opens the subject note** | AGREED | your answers |
| D8 | **Activities** are wanted but have no feature yet; the data model must let us add them later without rework | AGREED, details OPEN | your answers |
| D9 | Floating bar becomes **navigation only** (jump, open today, shortcuts) | PROPOSED (follows from D4) | me |
| D10 | Focus tasks merge into **Today**; the old Queue becomes a smaller **Study** tile (Review + Recent) | PROPOSED | me |
| D11 | Every update ships this file (design system + structure) | AGREED | your instruction |
| D12 | "Last lesson" = the lesson with the **newest edit time** (resolves O1) | AGREED | your answer |
| D14 | **Pocket Arcade** (user-made, "badge as device") is the visual direction under evaluation; supersedes the generic bento look in B.2-B.5 once reconciled | PROPOSED, pending decisions Q-V1..Q-V6 | your upload |
| D13 | **No emojis** anywhere; icons come from icon sets (Lucide names), not emoji | AGREED | your answer |

### 0.2 Scope of the first release (R1)

In: header, **Coming Up**, **Today**, **Subjects**, navigation dock, Health panel, shared tokens.
Later: week strip, Study tile, money glance, subject page rebuild, Tasks hub, Projects hub.
Out (unchanged): daily note and its plugin, budget dashboard, quick capture.

### 0.3 What this file overrides in the proposal

- Proposal §9 roadmap and F6 (command bar with quick actions), F7 (add lesson on homepage) are replaced by §A.9 and §A.5.
- The proposal's "three direction" choice is settled (Bento).

### 0.4 Update protocol

1. Edit only the affected sections. Update `version` and `updated`.
2. Append to the changelog (§C).
3. Move items between AGREED / PROPOSED / OPEN as you decide.
4. Never silently delete a decision; mark it superseded.

---

# PART A: STRUCTURE

## A.1 Page map

| Page | Role | Priority | State |
|---|---|---|---|
| **Home** | Command center | 1 | to build (R1) |
| **Subject** (per course) | Lessons, projects, tasks for one subject | 2 | exists; rebuild on shared widgets later (R3) |
| Tasks hub | Full task management | later | idea |
| Projects hub | Deadlines vs planned work | later | idea |
| Daily note | Journal, check-in, money entries | n/a | exists (Daily Note UI plugin), untouched |
| Budget dashboard | Money detail | n/a | exists, untouched |

Navigation: Home -> Subject (tile tap) -> Lesson (row tap). Home -> hubs via the dock.

## A.2 Architecture

```
Pages (notes)        Home.md, subject notes: frontmatter + one ```hub block (config only)
Widgets              header · coming-up · today · subjects · week · study · money · health · dock
Services             Index (subjects, lessons, tasks, events) · Actions · Events bus · Settings · Diagnostics
Foundation           tokens + component CSS (plugin styles.css) · icon helper · date helpers · error boundary
```

Rules: widgets **read only from the Index** and **change things only through Actions**; each widget is error-bounded and individually switchable; the plugin's stylesheet loads automatically (no snippet to enable).

### A.2.1 Vault layout (PROPOSED)

```
<vault>/
├─ 00 - Hub/
│  ├─ Home.md                 page note (config + ```hub block)
│  ├─ Hub Settings.md         global defaults (folders, shortcuts, thresholds)
│  └─ Docs/                   this file, schemas
├─ 01 - BS Nursing/  02 - Personal/Daily/  06 - Inbox/TaskForge/   (unchanged)
└─ .obsidian/plugins/hub/     main.js · styles.css · manifest.json   (built by me)
```

Open: `Scripts/` stays until the old homepage is retired (fallback).

## A.3 Data model

### A.3.1 Entities

| Entity | Source | Key fields |
|---|---|---|
| **Subject** | note with `type: subject` | `course_number`, `course_title`, `year`, `semester`, `color`, `image`, `lesson_folder`, `term`, `projects`, **`task_tag`** (new, see A.7) |
| **Lesson** | note with `type: lesson` | `course_number`, `term`, `unit`, `sub_unit`, `topic`, `status` (ongoing/done), `quiz`, optional `confidence`, `reviewed`; derived `lastEdited` (file mtime) |
| **Task** | list items with a checkbox in the task folders | `text`, `due` (📅), `scheduled` (⏳), `created` (➕), `done` (✅), `tags`, `subject` (via `task_tag`), `path`, `line` |
| **Event** | derived (below) | `kind`, `date`, `title`, `subjectId`, `sourceRef`, `state` |
| **Day** | derived | studied?, event counts, task counts |

### A.3.2 Unified Event (the key abstraction)

| `kind` | Derived from | Meaning | Status |
|---|---|---|---|
| `quiz` | lesson `quiz` date (>= today) | exam to pass | AGREED |
| `deadline` | task `📅` | must be done by | AGREED |
| `planned` | task `⏳` | I will work on it that day | AGREED |
| `activity` | **not defined yet** | labs, reports, group work, duty, etc. | OPEN (D8) |

Design guarantee: adding `activity` means adding **one new source adapter** that emits Events. Widgets only consume Events, so no widget changes.

Grouping rule kept from the old hub: several lessons with the same quiz date in the same course collapse to one event ("Unit N quiz" if one unit, else "first topic + N more").

### A.3.3 Derived metrics (definitions)

| Metric | Definition | Status |
|---|---|---|
| Subject progress | lessons `done` / lessons in subject (same term/semester/year rules as today) | AGREED |
| Next quiz (per subject) | earliest quiz event >= today | AGREED |
| Last lesson | the subject's lesson with the newest edit time | AGREED; see O1 |
| Streak | consecutive days with an edited lesson/project note; today doesn't break it until the day ends (current rule kept) | PROPOSED (unchanged) |
| Overdue | open task with `📅` before today | existing |
| **Unplanned deadline** | open task with `📅` within the next *N* days (default 5) and **no `⏳`** | PROPOSED, the main new signal from D5 |
| Review candidate | lesson not edited in *N* days (default 14), weighted up when a quiz is near; `confidence` adds weight only if present | PROPOSED (D6-safe) |

### A.3.4 Today agenda composition and order

1. Overdue tasks (hot).
2. Due today.
3. Planned today (`⏳` today).
4. Quiz today.
5. Unplanned deadlines (shown as a small "plan this" group, collapsed by default).

A task that is both planned and due today appears once.

## A.4 Index and performance rules (non-negotiable)

1. One Index, built after layout-ready from Obsidian's metadata cache, updated incrementally (debounced) on file changes.
2. Task text is read lazily and only from files that contain unchecked tasks inside configured folders; emoji-format parser for `📅 ⏳ ➕ ✅` and tags. Completing a task goes through the Tasks plugin's toggle API (done date and recurrence), with a plain `[x]` fallback.
3. First paint uses skeletons; data fills in chunks; no long synchronous loops.
4. Safe mode setting disables widgets and shows a plain list; Health panel shows timings, index size, errors, notes missing required properties.
5. No full vault scans after startup. No Dataview on the homepage path.

## A.5 Widget catalogue (Home)

| # | Widget | Reads | Shows | Actions | Release |
|---|---|---|---|---|---|
| 1 | **Header** | Index (streak), settings | date, greeting, streak chip, Jump (search), settings | open settings, jump | R1 |
| 2 | **Coming Up** (hero) | Events (quiz, deadline, planned; later activity) | featured next item (banner: title, subject, days left, readiness), then a 14-day timeline of chips | tap opens the quiz lesson / task note | R1 |
| 3 | **Today** | Tasks, Events | agenda in the order of A.3.4, counts, "plan this" group | tick task (optimistic) | R1 |
| 4 | **Subjects** | Subjects, Lessons, Events | one bento tile per subject: name/code, **progress ring + %**, **next quiz** (days), **last lesson** row | tile tap -> subject note; last-lesson row tap -> that lesson (PROPOSED) | R1 |
| 5 | **Dock** | settings `shortcuts` | circle buttons: Nursing, Tasks, Movies, Games, Budget, Projects, Today | navigate | R1 |
| 6 | **Health** | Index, diagnostics | timings, errors, missing properties, unplanned deadlines count | none | R1 (collapsed) |
| 7 | Week strip | Days | 7 days, studied/task/quiz marks | tap day -> that day's agenda; long-press -> daily note | R2 |
| 8 | **Study** | Lessons | tabs: Review (smart), Recent | open note, Surprise me | R2 |
| 9 | Money glance | daily notes | spent today, 7-day bars, top category, hide eye | open budget | R2 (optional) |
| 10 | Weekly review, heat strip, grades | Index | later | | R3+ |

Removed from Home: quick-add (D4), the old Quiz+Continue card (absorbed by Coming Up and Subjects), ambient hero decoration.

## A.6 Interaction model

| Gesture | Result |
|---|---|
| Tap tile | open the owning note (subject, task, lesson) |
| Tap task circle | complete via Tasks API, row collapses, counts update |
| Tap lesson status pill (subject page) | cycle status (kept from old hub) |
| Tap chip in timeline | open source note |
| Long-press day (R2) | open or create the daily note (never future days) |
| Swipe on Study tile (R2) | change tab |
| Ctrl/Cmd-click | new tab |

Every tile has four designed states: **loading** (skeleton), **empty** (friendly line), **error** (card with message, rest of page unaffected), **ready**.

## A.7 Property schema changes

| Note | Property | Status | Purpose |
|---|---|---|---|
| Subject | `task_tag` (e.g. `bio270`) | PROPOSED, needed | Maps tasks to a subject. Today the mapping is hidden in each note's Tasks query (the stub even has a placeholder `#course`) |
| Lesson | `confidence` (shaky/okay/solid) | optional | Extra review weight (D6) |
| Lesson | `reviewed` (date) | optional | Spaced review |
| Project | `start`, `deadline` | later | Gantt-style view; planned vs deadline |
| Any | `icon` (Lucide name) | OPEN (O3) | Deterministic icons without scraping |
| Activity | to be defined | OPEN (D8) | |

Existing properties are untouched; the plugin validates and reports problems in Health.

## A.8 Layout structure (Bento)

Container queries on the page root (as before, so split panes behave).

| Container width | Layout |
|---|---|
| < 700px (phone) | one column, order: Header, Coming Up, Today, Subjects, (Week, Study, Money), Health |
| 700-1000px | two columns |
| >= 1000px | 12-column bento |

12-column tablet/wide wireframe (R1 widgets in **bold**):

```
┌──────────────────────────────────────────────────────────────┐
│ **HEADER**  date · greeting · streak · Jump · settings       │ 12
├───────────────────────────────────────┬──────────────────────┤
│ **COMING UP** (hero, 2 rows)          │ **TODAY** (2 rows)   │
│  banner: next quiz · days · readiness │  overdue / due /     │
│  timeline: next 14 days chips         │  planned · ○ tick    │
│                                       │  "plan this" group   │
├───────────────┬───────────────┬───────┴──────────────────────┤
│ **SUBJECT** A │ **SUBJECT** B │ SUBJECT C … (wrap, 3-4 per row)
│ ring · quiz · │               │                              │
│ last lesson   │               │                              │
├───────────────┴───────┬───────┴─────────────┬────────────────┤
│ week strip (R2)       │ study (R2)          │ money (R2)     │
└───────────────────────┴─────────────────────┴────────────────┘
        **dock** (floating, navigation only)  ·  Health (collapsed)
```

Tile spans (columns x rows): Header 12x1, Coming Up 7x2, Today 5x2, Subject tile 3x1 (wraps), Week 4x1, Study 5x1, Money 3x1. Numbers are PROPOSED and will be tuned during design.

## A.9 Release plan

| Release | Contents | Done when |
|---|---|---|
| **R0** | Token layer, property schemas (A.7), docs in sync, `task_tag` added to subject notes | tokens file and schema note exist; subject notes carry `task_tag` |
| **R1** | Plugin skeleton, Index, Events, Health, **Header, Coming Up, Today, Subjects, Dock**; old homepage kept as fallback | on your tablet: loads in a few hundred ms, no freeze, tasks tick correctly, tiles open the right notes |
| **R2** | Week, Study (smart review), Money, status cycling in Subjects | parity with the old homepage |
| **R3** | Subject page on shared widgets; confidence/review; activities (after you define them) | |
| **R4** | Tasks hub, Projects hub (Gantt-style), weekly review | |

Each release ships with: updated design system + structure file (this one), changelog, and a short test checklist for your device.

## A.10 Risks (specific)

| Risk | Mitigation |
|---|---|
| Freezes on mobile (seen with the daily plugin) | A.4 rules; I unit-test parsing/dates/grouping here; you test on the tablet with the Health panel |
| Tasks not mapping to subjects | `task_tag` property (A.7) + Health lists unmapped tasks |
| "Last lesson" misses reading without editing | O1 |
| Activities defined late | A.3.2 adapter design |

## A.11 Open items

| ID | Question | Notes |
|---|---|---|
| ~~O1~~ | ~~"Last lesson": edited or opened?~~ | **Resolved (D12): edited** |
| O2 | What are "activities", and where will you record them? | Candidates: tasks with `📅`, a property on a note, or a new note type. We revisit after R1 |
| O3 | Where do lesson/subject icons come from today? You use Notebook Navigator's built-in icons and can use Iconize; you are unsure how to read them | **Next step:** tell me where you set a lesson's icon (Notebook Navigator menu or Iconize) and send that plugin's `data.json` (in `.obsidian/plugins/<plugin>/`) so I can see the storage format. Until then the plan is an explicit `icon` property with a Lucide name, which is plugin-independent [CHECK] |
| O4 | Streak: keep the current definition? | |
| O5 | Keep the money glance on Home? | Not discussed yet |
| O6 | Number of active subjects to show on Home (wrap vs scroll rail)? | Affects tile sizing |

---

# PART B: DESIGN SYSTEM (v0.1, provisional)

## B.1 Principles

1. **Simple, functional, pleasing, space-efficient** (your words for the references).
2. **Numbers and objects first:** big figures, rings, covers, icons before prose.
3. **One loud tile per screen**, medium tiles, quiet meta. Hierarchy from size and contrast, not decoration.
4. **Varied tile sizes** that interlock (bento), not a uniform grid.
5. **Two-hue identity** (orange + teal) with neutrals from the theme and **no custom page background**.
6. **Touch first:** whole tile tappable, 44px targets, immediate feedback.
7. **Calm motion:** one entrance, tap feedback, completion collapse, ring fill. Respect reduced-motion and Lite.
8. **Designed states** (loading/empty/error) are part of the system.

## B.2 Colour tokens (PROPOSED; values to be tuned in the design phase)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--hub-accent` | `#E2693B` | same | primary action, urgency, active tab |
| `--hub-accent-ink` | `#C24E22` | `#EE8A5E` | text on accent tint |
| `--hub-accent-2` | `#3DB8B8` | same | done, calm, secondary |
| `--hub-accent-2-ink` | `#1C8686` | `#6FD0D0` | text on teal tint |
| `--hub-tint` | `color-mix(in srgb, var(--c) 16%, transparent)` | same | pills, icon squircles |
| `--hub-surface-1` | `var(--background-secondary)` | same | tiles |
| `--hub-surface-2` | tile gradient: 10% accent over surface-1 | same | tinted tiles |
| `--hub-ink` (new) | warm near-black, e.g. `#23201D` | `color-mix(white 8%, surface-1)` | the **one dark tile** for contrast (reference 2) and circular icon buttons (reference 1) |
| `--hub-on-ink` | `#fff` | `#fff` | text on ink |
| `--hub-line` | `color-mix(#fff 32%, var(--background-modifier-border))` | `... #fff 12% ...` | 1px borders |
| `--hub-overdue` | accent | accent | the only "hot" state |
| `--hub-done` | accent-2 | accent-2 | completed |

**Subject palette:** the existing 8 presets (orange, teal, indigo, rose, green, amber, violet, blue) keep their hex pairs, but are applied through `data-hub-color`, setting `--hub-accent` / `--hub-accent-2` (replacing the old `--orange` / `--cyan` names). A subject's colour must be used **everywhere that subject appears** (tile ring, quiz chip, timeline chip, task tag). Contrast of every pair on tint, light and dark, must pass before release.

**Neutral rule:** neutrals come from theme variables; the only new neutral is `--hub-ink`, derived so it works in both themes. (Needs your OK, D3 reference 2 relies on it.)

## B.3 Typography (theme font only)

| Role | Size / weight | Notes |
|---|---|---|
| Display number | 32-40 / 800, tabular | streak, countdown, percentages |
| Greeting / hero title | 28-32 / 800 | |
| Tile title | 18 / 800 | |
| Body | 15 / 400-600 | |
| Label (all tiles) | 12 / 800, caps, `.1em` | one size everywhere (old hub had 12 and 15) |
| Meta | 12 / 400, muted | |
| Pill | 11 / 700 | |

## B.4 Spacing, shape, elevation

| Token | Value |
|---|---|
| Spacing | 4, 8, 12, 16, 24, 36 (`--hub-space-1..6`) |
| Bento gap | 12px (denser than the old 18px, to use space well) |
| Tile padding | 16px (compact tiles 12px) |
| Radius | 10 (inner chips) / 16 (inner cards) / 24 (tiles) / 99 (pills, circles) |
| Elevation 1 | `0 1px 3px rgba(0,0,0,.05)` |
| Elevation 2 | `0 2px 6px rgba(0,0,0,.05), 0 10px 24px rgba(0,0,0,.06)` |
| Floating (dock) | blur 16px + saturate, border, shadow |

## B.5 Component catalogue

| Component | Spec (v0.1) |
|---|---|
| **Tile** | variants: `light` (surface-1), `tint` (subject/accent gradient), `ink` (dark contrast), `banner` (soft gradient, for the hero) |
| **Stat number** | display number + 12px label; optional unit ("d") |
| **Segmented pill tabs** | track in hover-grey; active pill in `ink` or accent (reference 1: dark active pill) |
| **Circle icon button** | 36px (header) / 50px (dock); `ink` or tinted |
| **Chip / pill** | 11px, tint 16%, ink-colour text; due pill hot when overdue |
| **Progress** | ring (r=18 style, dasharray) for subjects; thin bar for countdown/readiness |
| **Timeline row** | time/date at left, dot on a rail, title + meta, trailing check (reference 2) |
| **Task check** | 22px circle, 44px hit area, collapses on complete |
| **Subject tile** | colour-tinted, name/code, ring + %, "next quiz in N days" chip, last-lesson row; optional peeking lesson icons (reference 1) |
| **Dock** | pill, glass, circle buttons with label; shows only while the page is visible |
| **Skeleton / empty / error** | shared styles; error card never hides other tiles |

## B.6 Iconography

Obsidian's built-in Lucide icons by name via the API (no scraping). Lesson/subject icons: decision pending (O3). Icons inside 28-34px squircles with tint.

## B.7 Motion

Entrance: fade-up on first render only. Feedback: `:active` scale .94-.98. Completion: row collapse (`max-height`, opacity). Ring/progress fill once. No ambient looping animation. Everything off in Lite and under reduced motion.

## B.8 Accessibility and states

Contrast checked per colour pair (light and dark); 44px targets; do not rely on colour alone (overdue gets an icon or label); focus styles for keyboard/PC use; text never truncated without a way to open the full item.

## B.9 Responsive rules

Container-query tiers from A.8; tiles reflow, never shrink below a readable minimum (subject tile min width about 180px, text never under 12px). Dock stays above the mobile nav bar via a CSS variable, as before.

## B.10 Rejected or not wanted

Vertical accent bars before headings; custom page background; handwriting fonts; study-hours tracker; "% of day gone" bar; photo header on the homepage; quick-capture tile on the homepage; looping ambient animation (PROPOSED removal).

## B.11 Migration from old tokens

| Old | New |
|---|---|
| `--hp-orange`, `--orange` | `--hub-accent` |
| `--hp-cyan`, `--cyan` | `--hub-accent-2` |
| `--hp-orange-d`, `--orange-d` / `--hp-cyan-d`, `--cyan-d` | `--hub-accent-ink` / `--hub-accent-2-ink` |
| `--hp-r` (18px) | `--hub-r-md` (16) / `--hub-r-lg` (24) |
| `--hp-line`, `--hp-shadow` | `--hub-line`, `--hub-shadow-2` |
| `.hp-o` / `.hp-c`, `data-sj` | `data-hub-color` |

## B.12 Reference map

| Reference | What we take | What we leave |
|---|---|---|
| **1. Library app** (stacked frosted shelf cards, navy circles, pill tabs, streak chip, "28/247 pages") | Subject tile as a shelf with peeking lessons; dark circular icon buttons; segmented pill tabs; quiet progress caption; generous whitespace | The big blur effect (cost on tablet); the floating "Add Book" action (D4) |
| **2. Green flat bento** (varied tiles, dark vs light, big numbers, timeline, Gantt) | The tile system and size variety; **one dark tile**; number-forward stats; vertical timeline for Today; Gantt for projects later | The green palette; notched tile corners (maybe later); full dark-mode screen |
| **3. Warm illustrated** (cream base, gradient banner, illustrated covers, chevron list rows) | Gradient banner for the featured next exam; "book with ribbon" idea for lesson status; chevron list rows for secondary lists | Illustrations (we have no art source); the red accent |

---

## B.13 Concept mockup v1 (sample data, not your real vault)

Canvas: https://claude.ai/artifact/9jJhcXbAqiJwDownQtWq1B (tablet 12-col artboard + phone artboard). Static concept, no interaction. Sample subjects and tasks are placeholders.

What it demonstrates: Coming Up hero with countdown and 3 event kinds (quiz, deadline, planned); the **one dark tile** (Today) with overdue / due / planned states and the "N deadlines have no planned day" nudge; 4 subject tiles (colour per subject, progress ring, next-quiz chip, last-lesson row); week strip and Study tile as secondary tiles; floating navigation dock with icon circles (no emoji).

Self-critique (not yet addressed):
- "Readiness" on the hero bar is currently lessons-done for that quiz's unit; the real definition is undecided (add to A.3.3).
- Subject colours on the white lesson row are low-contrast tints; needs a contrast pass in both themes.
- Dock overlap with the last tile row on small heights is not verified; needs a real-device check.
- Today uses the same dark tile on phone; confirm a dark tile feels right in Obsidian's dark theme (it would need the `ink` token to invert).
- Not rendered or checked in Obsidian; spacing will be tuned on the tablet.

---

## B.14 Pocket Arcade evaluation (visual direction candidate)

**Inputs reviewed:** `Pocket-Arcade-Design-System.md` (v1.0), `Pocket_Arcade_Design_System_Board` (labelled v0.2; only its first artboards rendered for me), and the `pocket-quest-study-hub` React app + README (the app and README are the newest, "locked" decisions). I rendered the app headless at 390, 820 and 1280 px **without its web fonts** (no network), so typography looked different from your intent.

### B.14.1 The three sources disagree (must be reconciled)

| Topic | Board v0.2 / System md v1.0 | App + README (latest) |
|---|---|---|
| Hero | ID badge with stats tile below | Badge as device: clip tab, hang tag, swipeable 2-page inset, week rail, checker strip |
| Outlines | "No hard black outlines", soft borders | 3px ink outlines on cards, buttons, avatar, hang tag; hard offset shadows |
| Stats tile | 4-cell tile | Removed (sub-line in hero) |
| Subjects | Subject rows with stepped bars | Trading cards ("N left") |
| Label font | Pixelify Sans | Silkscreen at 9-10px |
| Body font | Nunito | Fredoka everywhere |
| Min label size | "never below 10px" | 9px used ("streak", "left") |
| Dark mode | none | leftover default blue tokens, not designed |

**Rule proposed to reconcile outlines:** hard 3px ink line = *physical objects you pick up or press* (cards, keycap buttons, hang tag, avatar); soft 1.5px line = *containers* (tiles, queue, inset).

### B.14.2 Verified contrast (WCAG ratios, computed)

| Pair | Ratio | Verdict |
|---|---|---|
| white on `#C9582E` (hero start, primary buttons) | 4.27 | fails 4.5 for small text; fine for 24px+ |
| white on `#B84A22` | 5.20 | passes |
| white on `#D0603A` (system md hero start) | 3.88 | large text only |
| `#FFE3D6` (hero-light) on `#C9582E` | 3.50 | **fails for the 10px hero labels** |
| `#A63E1A` on `#FBD9C9` (pill) | 4.77 | passes |
| `#17706E` on `#D3EEEC` | 4.81 | passes |
| white on teal `#2A9D9A` | 3.29 | large text only |
| `#C9582E` text on paper `#F4F0E6` | 3.75 | **fails for small label text** (e.g. "Do this now") |
| muted `#6B665F` on paper | 5.00 | passes |

The system md claims `#C9582E` gives about 4.6:1 with white; my computation is 4.27.

### B.14.3 Keep / adjust / question

Keep: badge as the one saturated moment; cream ground + terracotta + teal (matches current identity and Flexoki-light); trading-card subjects with editable icon (Lucide names, solves the icon question as an `icon` property); keycap press and stepped bars; 44px targets and reduced-motion rules.
Adjust: quiz visibility (currently page 2 of a swipe); hero height on tablet; hang tag shows "0d streak" by default; card face metric vs agreed subject data (next quiz, progress, last lesson); outlines rule; label sizes and contrast; dark mode palette; breakpoints must become container queries; fonts need an Obsidian-safe plan.
Question: see Q-V1..Q-V6 in the chat.

### B.14.4 Obsidian feasibility notes (visual only, no implementation yet)

- Web fonts (Fredoka, Silkscreen) are not available offline by default in Obsidian; they would have to be embedded or replaced by theme fonts (earlier rule: default theme fonts). **Needs a decision.**
- `corner-shape: squircle` and scroll-driven animations (`view()` timeline) are very recent Chromium features; support on the tablet's WebView is [CHECK]. Plan a plain `border-radius` / static-tilt fallback.
- `clip-path` + `filter: drop-shadow` + `mask-image` halftone are workable but should be limited per screen (system md already caps halftone at 8 shapes).
- Neutrals: the new system hard-codes ground/paper; the vault rule is theme variables. Proposed mapping: ground = `--background-primary`, paper = `--background-secondary`, ink = `--text-normal`, with terracotta/teal/violet/green fixed and a designed night variant.

---

# C. Changelog

| Version | Date | Change |
|---|---|---|
| 3 | 2026-12-07 | Added D14 and B.14: Pocket Arcade evaluation, source conflicts, computed contrast table, Obsidian feasibility notes |
| 2 | 2026-12-07 | Decisions D12-D13 (last lesson = edited; no emojis); O1 resolved; O3 reframed (icon source); added B.13 concept mockup with self-critique |
| 1 | 2026-12-07 | First combined Design System + Structure file. Decisions D1-D11 logged from your answers; data model with unified Event; widget catalogue and release plan; Bento layout; provisional design tokens and components; references mapped |
