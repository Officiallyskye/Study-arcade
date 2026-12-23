# Pocket Arcade · Hub — Obsidian Plugin Architecture & Implementation Guide

> **Plugin ID:** `hub` · **Name:** `Pocket Arcade · Hub` · **Min Obsidian Version:** `1.5.0` · **Mobile/Tablet Compatible:** Yes (`isDesktopOnly: false`)  
> **Last Updated:** 2026-12-23

This document records everything implemented so far for **Pocket Arcade · Hub** from the visual design system down to the vault indexer, codeblock processors, frontmatter contracts, and build pipeline. While the repository also includes a standalone React/Vite web preview for rapid testing and ZIP export, **all UI, data models, and write paths are designed around real Obsidian Markdown vaults** (desktop and Android tablets such as Honor Pad 10).

---

## 1. Product Philosophy & Core Architecture

Pocket Arcade · Hub follows a **note-first, dual-runtime** architecture:

- **Your Markdown vault is the single source of truth.** Subjects, lessons, projects, daily notes, and tasks remain ordinary `.md` files with standard YAML frontmatter and emoji Tasks syntax. The plugin never locks your study data inside an opaque database.
- **One shared React UI core, two host adapters:**
  - **Obsidian Runtime (`obsidian-plugin/src/`):** Native Obsidian `Plugin` bundling React 19 UI components into a single CommonJS `main.js` and scoped `styles.css`. Reads via `app.vault` and `app.metadataCache`, writes via `app.fileManager.processFrontMatter` and `app.vault.process`. *(Exception: Daily Notes uses a dedicated imperative DOM engine, `daily-note-ui.ts`, so Obsidian's live Markdown editor stays central.)*
  - **Web Preview Runtime (`src/App.tsx` + `src/lib/use-arcade.ts`):** Interactive sandbox backed by `localStorage` for previewing themes, hero console modules, subject note layouts, and exporting the ready-to-install plugin ZIP.
- **Zero lock-in with your existing ecosystem:** Designed to coexist cleanly with **Tasks**, **Templater**, **Dataview**, **Notebook Navigator**, and **Iconize** — with safe native fallbacks whenever an optional plugin is absent.

---

## 2. Obsidian Plugin Surfaces & Entry Points

Registered in `obsidian-plugin/src/plugin.ts` (`PocketArcadePlugin`):

| Surface | Trigger / Type | React Host / Engine Mounted | Purpose |
| :--- | :--- | :--- | :--- |
| **Dedicated Workspace View** | `ItemView` (`pocket-arcade-home`) via ribbon `gamepad-2` icon or Command Palette (`Open Pocket Arcade · Home`) | `PocketArcadeHost` | Full-tab Pocket Arcade Home dashboard |
| **Home Embed Codeblock** | ```` ```hub ``` ```` inside any Markdown note (e.g. `00 - Hub/Home.md`) | `PocketArcadeHost` via `HubBlockChild` | Embeds the live homepage directly inside a note |
| **Subject Note Codeblock** | ```` ```subject ``` ```` inside a `type: subject` note (supports optional `course: CODE` override line) | `SubjectNoteHost` via `SubjectBlockChild` | Renders the handheld Subject Note console, Game Case, Quiz Keypad, and unit-grouped lesson inventory |
| **Lesson Note Codeblock** | ```` ```lesson ``` ```` inside a lesson note | `LessonNoteHost` via `LessonBlockChild` | Horizontal handheld Lesson header inheriting parent subject palette, prev/next sequence controls, quick quiz editor, and linked cartridge shelf |
| **Tasks Hub Codeblock** | ```` ```tasks-hub ``` ```` inside `Tasks.md` | `TasksHubHost` via `TasksBlockChild` | Task & project workbench (`⏳`/`📅` Tasks syntax, Tasks/Week/Board views, Quick Add, and project cards) |
| **Hobby Hub Codeblock** | ```` ```hobby-hub ``` ```` inside `Hobby.md` | `HobbyHubHost` via `HobbyBlockChild` | Retro archive console and entry tracker for personal hobbies |
| **Budget Hub Codeblock** | ```` ```budget-hub ``` ```` inside `Budget.md` | `BudgetHubHost` via `BudgetBlockChild` | Spending & wallet tracker integrated with daily note lines |
| **Daily Note UI** | Injected automatically on daily notes | `DailyNoteUiEngine` (`daily-note-ui.ts`) | Time-of-day check-in header above the native Markdown editor with collapsible drawers below |
| **Empty New Tab Replacement** | Optional `active-leaf-change` hook (`replaceNewTab` setting) | `PocketArcadeHost` | Automatically swaps newly opened `empty` tabs to Pocket Arcade · Home |
| **Plugin Settings Tab** | `PocketArcadeSettingTab` (`Settings → Pocket Arcade · Hub`) | Native Obsidian `Setting` API | Configures theme, vault folders, plugin integrations, Daily Note check-in editor, and New Tab behavior |

### Vault Reactivity & Debounced Refresh
`PocketArcadePlugin` listens to four Obsidian lifecycle events and funnels them through a single **350 ms debounced** `scheduleRefresh()` broadcaster:
- `metadataCache.on('resolved')`
- `vault.on('modify')`
- `vault.on('create')`
- `vault.on('delete')`

Both `PocketArcadeHost` and `SubjectNoteHost` subscribe via `subscribeRefresh(cb)`. Local user interactions apply **optimistic React state updates immediately**, then persist asynchronously to the vault so taps feel instant on mobile/tablet.

---

## 3. Design System & Visual Language

Pocket Arcade is styled as a **tactile handheld study console** inspired by retro hardware, trading-card cartridges, and crisp printed paper — deliberately **avoiding** generic glassmorphism, neon SaaS gradients, and heavy blur filters.

### 3.1 Color Tokens (`src/index.css`)

| Token | Light Mode | Dark Mode (Obsidian-aware) | Role |
| :--- | :--- | :--- | :--- |
| `--background` | Warm cream (`oklch(0.993 0.014 95)` / `#FFFCF0`) | `var(--background-primary, #1E1E1E)` | Page / canvas surface |
| `--paper` / `--card` | Soft sand (`oklch(0.955 0.015 85)`) | `var(--background-secondary, #262626)` | Recessed secondary trays |
| `--foreground` | Warm ink (`oklch(0.24 0.01 50)`) | `#F3EFE6` | Primary text |
| `--outline` | `#231F1C` | `#4F4A44` | Crisp 2–3 px comic/hardware borders |
| `--shadow-ink` | `#231F1C` | `#090909` | Hard offset drop shadows (zero blur) |
| `--terra` | Terracotta (`oklch(0.6 0.15 40)`) | `#C9582E` | Primary console accent, alerts, keycaps |
| `--teal` | Arcade teal (`oklch(0.63 0.1 192)`) | `#2A9D9A` | Secondary accent, readiness, solid mastery |
| `--violet` | Cartridge violet (`oklch(0.55 0.18 285)`) | `#6B5BD6` | Accent deck / highlight |
| `--green` | Sage green (`oklch(0.62 0.11 148)`) | `#4F9A63` | Completed / positive progress |

#### Theme Resolution & Surface Isolation
- **Auto Theme Tracking:** Both Obsidian hosts attach a `MutationObserver` to `document.body` watching the `theme-dark` class. Combined with `settings.theme` (`auto` | `light` | `dark`), the plugin toggles `.dark` on its root `.pa-root` wrapper.
- **`.surface-white` Lock:** Certain inner cartridge screens intentionally stay warm cream (`#FFFCF0`) with `#231F1C` ink even in Dark Mode so printed-paper contrast and colored badges pop like a backlit screen inside a dark shell.
- **`.badge-ink` Lock:** Keeps outer hardware badge outlines deep ink (`#231F1C`) regardless of theme.

### 3.2 Typography
- **Display & Body (`--font-sans` / `--font-display`):** `Fredoka` (`400–700`) — rounded, friendly, highly legible on tablet screens.
- **Micro Labels & Telemetry (`--font-pixel`):** `Silkscreen` (`400, 700`) via `@utility font-pixel` (`uppercase`, `letter-spacing: 0.12em`) for slot codes, console labels, quiz dates, and counters.
- **Numeric Alignment:** `tabular-nums` applied to counters, percentages, dates, and quiz scores to prevent layout jitter when values update.

### 3.3 Hardware Utilities & Motion Primitives
- `.keycap` — Hard `0 4px 0 0 var(--shadow-ink)` bottom shadow that depresses `3px` on `:active`.
- `.press` — Subtle tactile spring-back (`scale(0.96) translateY(2px)`).
- `.lcd-screen` — Recessed radial-gradient dark phosphor screen with optional scanlines (`.lcd-no-scanlines` disables `::after`).
- `.badge-shell-clip` — Chamfered top-left + stepped bottom-right console housing polygon.
- `.halftone`, `.checker`, `.barcode-strip`, `.cartridge-grip`, `.hw-screw`, `.hw-speaker-dot` — Pure CSS hardware accents (no raster image overhead).
- `.pa-tray-in` — Lightweight `140ms cubic-bezier(0.16, 1, 0.3, 1)` CSS entrance (`opacity` + `translateY(8px)` + `scale(0.985)`).
- **Accessibility:** `@media (prefers-reduced-motion: reduce)` disables animations and collapses transition durations.

### 3.4 Tablet Performance Rules
Because Obsidian on Android tablets (WebView) slows down heavily under GPU blur compositing and full-screen spring modals:
- **Zero `backdrop-blur` across all components** (Dock, module organizer, icon picker, and all modal overlays use solid surfaces or translucent scrims).
- **Respect `.pa-anim-lite` and `prefers-reduced-motion`** for lightweight transitions on mobile/tablet WebViews.
- **Compact floating overlays** rather than full-viewport modal sheets.

---

## 4. Repository & File Structure

```text
├── obsidian-plugin/src/
│   ├── plugin.ts                  # Plugin entry: ItemView, all 6 codeblock processors, DailyNoteUiEngine, settings tab, vault listeners
│   ├── types.ts                   # HubPluginSettings interface & defaults (persisted in data.json)
│   ├── PocketArcadeHost.tsx       # Obsidian wrapper for homepage dashboard + optimistic VaultBridgeActions
│   ├── SubjectNoteHost.tsx        # Obsidian wrapper for ```subject``` codeblock + frontmatter/lesson/project sync
│   ├── LessonNoteHost.tsx         # Obsidian wrapper for ```lesson``` codeblock + sibling sequence & linked cartridges
│   ├── TasksHubHost.tsx           # Obsidian wrapper for ```tasks-hub``` codeblock
│   ├── HobbyHubHost.tsx           # Obsidian wrapper for ```hobby-hub``` codeblock
│   ├── BudgetHubHost.tsx          # Obsidian wrapper for ```budget-hub``` codeblock
│   ├── daily-note-ui.ts           # Imperative DOM check-in header & collapsible drawers for live Daily Notes
│   ├── iconize.ts                 # Iconize & vault icon resolution helpers
│   ├── vault-index.ts             # Full vault indexer: subjects, lessons, tasks, icons, daily notes, streak, health report
│   ├── vault-actions.ts           # Safe non-destructive vault writers (tasks, lesson status/confidence/quiz, Templater, projects)
│   └── styles/
│       ├── scoped-base-reset.css  # Pre-utility reset scoped under body .pa-root.pa-root
│       └── obsidian-host.css      # Obsidian layout, Daily Note UI, and reduced-motion rules
│
├── src/lib/
│   ├── arcade.ts                  # Core types (ArcadeState, SubjectDeck, LessonNote, VaultTask) & appearance helpers
│   ├── hero-modules.ts            # HeroConfig schema, console bays, modules, presets, margin presets
│   ├── subject-note.ts            # Subject schema, shell/LCD palettes, dual confidence codec, quiz dedup, templates
│   ├── lesson-note.ts             # Lesson sequence sorting, badges, and templates
│   ├── tasks-hub.ts               # Tasks emoji syntax, smart input parser, project progress, stub generator
│   ├── daily-note.ts              # Daily Note UI settings schema, time-of-day tones, check-in defaults
│   ├── hobby-hub.ts               # Hobby archive schema, sorting, and helpers
│   ├── budget-hub.ts              # Budget period calculations and daily note entry helpers
│   ├── icon-resolver.ts           # Shared icon resolution utilities
│   ├── vault-bridge.ts            # VaultBridgeActions & VaultHealthReport runtime-agnostic contracts
│   └── use-arcade.ts              # Web preview localStorage hook
│
├── src/components/arcade/
│   ├── PocketArcadeDashboard.tsx  # Main homepage layout shell + Web preview routing
│   ├── badge.tsx                  # Player ID hero console, avatar screen, CRT monitor, dynamic bay rendering
│   ├── AvatarFaceScreen.tsx       # Expressive SVG faces + auto-mood reactivity
│   ├── ModuleInventory.tsx        # Floating cartridge grid + module organizer drawer
│   ├── PeriodFilterBar.tsx        # Compact Year/Semester/Term period selector
│   ├── decks.tsx                  # Trading-card subject decks grid + Icon Picker modal
│   ├── body.tsx                   # Tasks queue, filters, continue card, solid floating Dock
│   ├── SubjectNoteView.tsx        # Shared Subject Note view (+ SubjectGbaHeader, SubjectCollectionCase, SubjectInventoryBinder, SubjectQuizKeypad, SubjectQuizCalculator, SubjectLessonWorkspace)
│   ├── LessonNoteView.tsx         # Shared Lesson Note handheld header (+ LessonCartridgeShelf)
│   ├── TasksNoteView.tsx          # Shared Tasks Hub view (+ TaskWorkbenchConsole, TaskWorkbenchCards, TaskWorkbenchModals, TaskBoardView, TaskPlanningBoard)
│   ├── HobbyNoteView.tsx          # Shared Hobby Hub view (+ HobbyRetroConsole, HobbyCards, HobbyModals)
│   ├── BudgetNoteView.tsx         # Shared Budget Hub view (+ BudgetModals)
│   ├── DailyNoteView.tsx          # Web preview sandbox for Daily Note UI
│   ├── settings.tsx               # In-app settings sheet (theme, vault health diagnostics)
│   ├── ObsidianExportSheet.tsx    # Web-only ZIP packager for installing/updating the plugin
│   └── icons.tsx                  # Lucide deck icon mapper
│
├── tests/
│   ├── lcd-contrast.test.ts       # WCAG AA contrast & normalization checks for all 12 GBA_LCD_PRESETS
│   └── parsers.test.ts            # Unit tests for wikilinks, confidence round-trips, Tasks syntax, lesson sorting, project stubs
│
├── docs/reference/aistudio/       # Archived AI Studio reference screenshots, PDFs, and design drafts (outside public/)
│
├── scripts/
│   └── build-obsidian-plugin.mjs  # esbuild CJS bundler + Tailwind v4 scoped CSS compiler + starter notes generator
│
└── public/obsidian-export/        # Generated distributable artifacts
    ├── manifest.json
    ├── main.js                    # Minified CJS bundle (~1.2 MB)
    ├── styles.css                 # Scoped under body .pa-root.pa-root with unwrapped @layer
    ├── Home.md                    # Starter note with ```hub``` codeblock
    ├── Tasks.md                   # Starter note with ```tasks-hub``` codeblock
    ├── Hobby.md                   # Starter note with ```hobby-hub``` codeblock
    ├── Budget.md                  # Starter note with ```budget-hub``` codeblock
    └── * Template*.md             # Subject, Lesson, Project, Hobby, and Daily Note templates
```

---

## 5. Runtime Bridge Contract (`src/lib/vault-bridge.ts`)

`PocketArcadeDashboard` never imports `obsidian` directly. All side effects pass through `VaultBridgeActions`:

- **Tasks:** `onToggleTask(taskId)`, `onScheduleTask(taskId, dateISO)`
- **Lessons:** `onToggleLesson(lessonId, nextStatus?)`, `onSetLessonConfidence(lessonId, confidence?)`, `onCreateLesson(subjectId, payload)`
- **Quizzes & Decks:** `onSaveQuiz(payload)`, `onUpdateDeckMeta(deckId, patch)`, `onChangeIcon(deckId, icon)`
- **Navigation:** `onStepContinue(newLeaf?)`, `onSelectWeekDay(dateISO, newLeaf?)`, `onOpenNote(notePath, newLeaf?)`, `onDockNavigate(appId, newLeaf?)`
- **Settings & Lifecycle:** `onUpdateSettings(settings)`, `onResetOrReindex()`, `onOpenExport()`

In Obsidian (`PocketArcadeHost`), `onOpenNote` calls `app.workspace.openLinkText(notePath, '', newLeaf)` so `Cmd/Ctrl + click` opens in a new tab/leaf.

---

## 6. Homepage Console & Modular Organizer

### 6.1 Console Bays & Modules (`src/lib/hero-modules.ts`)
The Player ID Hero Console exposes **4 configurable bays** in a 4×4 cartridge grid model:

| Bay ID | Label | Grid Size | Allowed Modules |
| :--- | :--- | :--- | :--- |
| `upperRight` | Upper Right (`Header`) | `2×1` | `crt-telemetry` (Status CRT Monitor), `compact-stats` (Compact Readiness), `continue-chip` (Last Note Launch) |
| `screenPrimary` | Main Screen (`Screen`) | `2×2` | `mission-tabs` (3-Tab Deck), `today-mission` (Today Mission Focus), `quiz-focus`, `daily-brief` |
| `screenCompanion` | Side Bay (`Side`) | `2×2` | `auto-companion`, `focus-queue`, `confidence-radar`, `priority-review` *(auto-hides when Main Screen uses `wide` size)* |
| `lowerRail` | Console Rail (`Rail`) | `4×1` | `week-selector` (M–S daily note level strip), `dock-shortcuts` |

**Built-in Presets:** `default`, `minimal`, `cockpit`, `custom`.

### 6.2 Redesigned Floating Module Organizer (`src/components/arcade/ModuleInventory.tsx`)
Replaced the previous heavy, laggy full-screen modal with a **compact floating console + attached parts warehouse drawer**:
- **Left Panel:** Cream arcade bezel (`#FFFCF0`) housing a **dark recessed 4×4 cartridge grid** mirroring the 4 live console bays. Tap a bay to inspect, resize, swap, or clear its module.
- **Right / Bottom Attached Drawer:** Dark charcoal warehouse panel with **3 tabs**:
  1. **`Parts`** — Browse and slot compatible modules into the selected bay.
  2. **`Style`** — Switch console presets, **console shell accent color** (`terra`, `teal`, `cobalt`, `plum`, `sage`, `charcoal`), inner padding (`compact`, `regular`, `spacious`), **whole-screen side margins**, and hardware screw/scanline toggles.
  3. **`Screen`** — Customize the **avatar face expression**, **avatar screen tint**, **CRT phosphor color**, **custom greeting text**, and **badge sticker stamp**.

### 6.3 Creative Console Customization (`AvatarFaceScreen.tsx` & `badge.tsx`)
- **Avatar Faces (`avatarFace`):** `auto` (reacts to study state/overdue tasks), `happy`, `focused`, `wink`, `starry`, `sleepy`, `cat`, `bot` — plus **interactive tap-to-wink** directly on the avatar screen and subtle idle eye blink (`.pip-eye`).
- **Avatar Screen Tints (`avatarTint`):** `teal`, `mint`, `amber`, `berry`, `violet`, `slate`.
- **CRT Phosphor Colors (`crtColor`):** `green`, `amber`, `cyan`, `rose`.
- **Sticker Stamps (`stickerTag`):** `none`, `study`, `locked`, `exam`, `levelup`, `cozy`.
- **Custom Greeting (`customGreeting`):** Optional override replacing time-of-day greeting.
- **Whole-Screen Side Margins (`pageMargin`):** `wide`, `balanced`, `cozy`, `focused` — constrains the outer `PocketArcadeDashboard` container width so wide tablets/desktops keep comfortable breathing room on both sides.

---

## 7. Note-First Subject Notes (` ```subject ``` ` Codeblock)

### 7.1 Behavior When Tapping a Deck Card
- **In Obsidian:** Tapping a deck card on the homepage opens the **real Markdown Subject Note** directly (`Cmd/Ctrl + click` opens in a new leaf). No intermediate popup modal; removed the legacy 6-lesson preview cap.
- **On Web Preview:** Clicking a deck switches to a full-page interactive `SubjectNoteView` preview with a `← Home` button and `Copy Note Template` action.

### 7.2 Subject Note YAML Frontmatter Schema
Matches your existing Obsidian vault template (`Subject Template (Unit).md`):

```yaml
---
type: subject
course_number: BIO 270
course_title: Anatomy & Physiology
year: 1
semester: 1
units: 3
instructor: Dr. Reyes
room: Room 204
color: orange            # orange | teal | indigo | rose | green | amber | violet | blue
term: final              # midterm | final | all
anki: true               # forwarded to window.__sjNewLesson for Templater compatibility
show_scores: true        # toggles the Scores panel visibility
term_1: 
term_2: 
lesson_folder: 01 - BS Nursing/Lessons/1/BIO 270
lesson_template: Templates/Lesson Template (Unit).md   # optional override
projects: []             # quoted wikilinks: "[[Path/To/Note|Display]]"
tags:
  - subject
image:                   # optional [[local-image.jpg]] or https://... cover banner
---

```subject
```

## Tasks
```tasks
not done
tags include #bio270
sort by due
hide toolbar
hide backlink
hide edit button
hide created date
```
```

Optional embed override: placing `course: BIO 270` inside the ` ```subject ``` ` block lets you embed a subject dashboard inside any other note.

### 7.3 Lesson Discovery, Filtering & Diagnostics (`SubjectNoteHost.tsx`)
Scans `app.vault.getMarkdownFiles()` inside `lesson_folder` for notes matching:
1. `type: lesson`
2. `course_number` matching the subject (case-insensitive, whitespace/punctuation tolerant)
3. `semester` and `year` matching (only when populated on **both** subject and lesson notes)
4. `term` matching (bypassed when subject sets `term: all`)

If `0` lessons match, `SubjectNoteHost` generates an actionable **empty diagnostic message** explaining whether:
- `lesson_folder` does not exist yet (and offers `+ New` to auto-create it),
- lessons exist under a different `term` (suggesting `term: all`), or
- lessons exist in the folder with a mismatched `course_number`.

### 7.4 Lesson Note Features (`SubjectNoteView.tsx` & `src/lib/subject-note.ts`)
- **Collapsible Unit Grouping:** Lessons are grouped by numeric `unit` and sorted by `sub_unit`.
- **Search & Filter Chips:** Live topic search plus filters for `all`, `not-started`, `ongoing`, `done`, `shaky`, `okay`, `solid`, and `quiz`.
- **3-State Lesson Status:** Cycles `not-started` → `ongoing` → `done`. `normalizeLessonStatus()` strips emoji/punctuation prefixes (e.g. `🚫 not-started` → `not-started`) so legacy frontmatter values still work.
- **Dual Confidence Compatibility (Format-Preserving):**
  - Reads **both** numeric (`1 | 2 | 3`) and text (`shaky | okay | solid`, plus aliases `low`/`medium`/`ok`/`high`).
  - Records each note's original format (`confidenceFormat: 'number' | 'text'`).
  - When updating `fm.confidence`, `setLessonConfidenceInVault` writes back in **that note's existing format** (defaulting to `1–3` for previously unset notes).
  - Clearing confidence removes `fm.confidence` cleanly.
- **Multi-Lesson Quiz Editor & Scores Bar:**
  - Supports `quiz` (YYYY-MM-DD or legacy strings like `Finished`), `quiz_name`, `quiz_score`, `quiz_total`, and `quiz_done` (`Auto` / `Done` / `Pending`).
  - `collectUniqueQuizzes()` deduplicates shared quizzes across multiple lessons by `[name, date, raw]`.
  - Editing a quiz updates frontmatter across all selected lessons and clears quiz fields from any lessons deselected from that quiz.
  - Displays a running average `%` and `term_1` / `term_2` badges when `show_scores` is enabled.
- **Templater-Compatible `+ New` Lesson Creation (`createLessonNoteInVault`):**
  - Auto-suggests the next `unit` and `sub_unit`.
  - Formats filename as `Unit X.Y - Sanitized Topic.md` and rejects duplicates.
  - Creates missing folders automatically via `ensureFolderExists()`.
  - If `templater-obsidian` is installed and a template is found (`lesson_template` frontmatter path, or fallback search matching `/lesson template/i`), sets:
    ```ts
    window.__sjNewLesson = {
      course_number, unit, sub_unit, topic,
      semester, year, term, anki
    };
    ```
    and invokes `templater.create_new_note_from_template(tpl, folder, baseName, false)`. Always cleans up `delete window.__sjNewLesson` in a `finally` block.
  - **Automatic Fallback:** If Templater or the template file is unavailable, writes the `.md` file directly via `app.vault.create()` with identical YAML frontmatter, then opens the new note.
- **Linked Projects Rail:**
  - Parses `projects` frontmatter via `parseProjectLink()`, including **nested YAML arrays caused by unquoted `[[wikilinks]]`**.
  - Resolves target files via `metadataCache.getFirstLinkpathDest()` with relative edit timestamps (`Edited Xm/Xh/Xd ago`) or `Missing note` indicators.
  - Includes vault-wide note search (up to 24 matches) to link existing notes.
  - `+ Create` creates a new `type: project` note in the subject note's folder and appends its quoted wikilink (`[[Path|Name]]`).
  - **Non-Destructive Unlink:** `Edit → ✕` removes the wikilink from `fm.projects` only — **never deletes the underlying note**.
- **Per-Note Gear Menu:**
  - Switches among **8 color presets** (`orange`, `teal`, `indigo`, `rose`, `green`, `amber`, `violet`, `blue`) and writes `color` to frontmatter.
  - Toggles `show_scores` (`On`/`Off`) and writes directly to frontmatter.
- **Cover Image Resolution:** Supports both remote `https://` URLs and local vault `[[image]]` wikilinks resolved via `app.vault.getResourcePath()`.

---

## 8. Vault Indexing & Plugin Integrations (`obsidian-plugin/src/vault-index.ts`)

When the homepage loads or refreshes, `indexVault()` runs a full pass and produces `{ state, health, taskLineMap, lessonPathMap }`:

1. **Subjects:** Scans `subjectFolders` for `type: subject`. Maps `course_number` → normalized `id` and `task_tag`.
2. **Icon Resolution Order:**
   1. Note frontmatter `icon`
   2. **Notebook Navigator** (`fileIcons` → `folderIcons` from `.obsidian/plugins/notebook-navigator/data.json`)
   3. **Iconize** (`obsidian-icon-folder/data.json`)
   4. Default `book-open`  
   Provider prefixes (`LiStethoscope`, `ph-brain`, `lucide-*`, etc.) are stripped and mapped to 10 Lucide deck icons.
3. **Lessons:** Scans `lessonFolders` for `type: lesson`, matching to subject decks by `course_number` or folder path. Uses shared `normalizeLessonStatus()` and `parseDualConfidence()` so homepage readiness & confidence counts stay synchronized with Subject Notes.
4. **Tasks:** Scans `taskFolders` for Markdown task lines (`listItems` with `task !== undefined`), parsing **Tasks plugin emoji metadata** (`📅` due, `⏳` scheduled, `✅` done) and matching `#task_tag` to subject decks.
   - **Toggling tasks (`toggleTaskInVault`):** Prefers `obsidian-tasks-plugin` `apiV1.executeToggleTaskDoneCommand()` (preserving recurrence rules) and falls back to safe line-level regex toggling.
   - **Dataview Fallback:** When `useDataviewFallback` is enabled and Dataview is active, queries `dataview.api.pages()` to catch additional task lines without duplicating already-indexed `path::line` keys.
5. **Daily Notes & Streak:** Checks `dailyNotesFolder/YYYY-MM-DD.md` across the current Monday–Sunday week rail. Computes consecutive study streak from lesson `mtime` dates + existing daily notes (today does not break an active streak until the day ends). Tapping a past/today day opens or creates its daily note; future dates are safely blocked from auto-creation.
6. **Continue Banner:** Picks the most recently modified note inside `lessonFolders` or `subjectFolders` (excluding `homeNotePath`) to drive the one-tap Continue shortcut.
7. **Vault Health Report:** Tracks index duration (`ms`), subject/lesson/task counts, unmapped tasks, missing frontmatter warnings, errors, and detected third-party plugins.

---

## 9. Build, CSS Scoping & Export Pipeline (`scripts/build-obsidian-plugin.mjs`)

Running `node scripts/build-obsidian-plugin.mjs` executes five steps into `public/obsidian-export/`:

1. **JavaScript Bundling (`esbuild`):** Bundles `obsidian-plugin/src/plugin.ts` into minified CommonJS `main.js` (`es2020`, `platform: 'browser'`), marking `obsidian`, `electron`, `@codemirror/*`, and `@lezer/*` as externals.
2. **Tailwind v4 Scoped CSS Compilation:**
   - Compiles `src/index.css` **without** Tailwind's global preflight so Obsidian's own workspace UI is untouched.
   - Scans both `src/**/*.{ts,tsx}` and `obsidian-plugin/**/*.{ts,tsx}` via `@tailwindcss/oxide` `Scanner`.
   - **Unwraps all `@layer` rules** via PostCSS so utilities win against Obsidian's unlayered `app.css`.
   - **Prefixes every selector with `.pa-root`** (mapping `:root` → `.pa-root` and `.dark` → `.pa-root.dark`, while leaving `@keyframes`, `@font-face`, and `@property` untouched).
   - Injects a hardened `.pa-root button` reset (`background-color: transparent; box-shadow: none; height: auto; min-height: 0; line-height: inherit; white-space: normal; border-radius: 0; font-weight: inherit;`) to prevent Obsidian mobile's default native button styles from bloating chips and tabs.
   - Prepends Google Fonts (`Fredoka` & `Silkscreen`) and `.pa-view-content` / `.pa-embed-host` layout rules.
3. **`manifest.json`:** Emits Obsidian plugin manifest (`id: "hub"`, `version: "1.0.0"`, `minAppVersion: "1.5.0"`, `isDesktopOnly: false`).
4. **`Home.md`:** Starter homepage note with `cssclasses: [pocket-arcade-home]` and ` ```hub ``` `.
5. **`Subject Template (Unit).md`:** Starter subject note template with full YAML frontmatter, ` ```subject ``` `, and `## Tasks` query block.

### Exporting from the Web Preview (`ObsidianExportSheet.tsx`)
Packages a ready-to-unzip `pocket-arcade-hub-plugin.zip` containing:
- `hub/manifest.json`
- `hub/main.js`
- `hub/styles.css`
- `hub/data.json` (pre-populated with your chosen folder paths, integrations, player ID, theme, and `heroConfig`)
- `00 - Hub/Home.md`
- `Templates/Subject Template (Unit).md`
- `INSTALL.md`

Individual files can also be downloaded directly (fetched with `encodeURIComponent()` to safely handle spaces/parentheses in `Subject Template (Unit).md`).

---

## 10. Plugin Settings Schema (`data.json`)

Defined in `obsidian-plugin/src/types.ts` (`HubPluginSettings`):

```json
{
  "player": "01",
  "haptics": true,
  "theme": "auto",
  "heroConfig": { "...": "HeroConfig (slots, preset, margins, pageMargin, avatar/CRT/shell customization)" },
  "subjectFolders": ["01 - BS Nursing"],
  "lessonFolders": ["01 - BS Nursing"],
  "taskFolders": ["06 - Inbox/TaskForge", "01 - BS Nursing"],
  "dailyNotesFolder": "02 - Personal/Daily",
  "useDataviewFallback": true,
  "readNotebookNavigatorIcons": true,
  "readIconizeIcons": true,
  "replaceNewTab": false,
  "homeNotePath": "00 - Hub/Home.md",
  "dockLinks": {
    "nursing": "00 - Hub/Home.md",
    "tasks": "00 - Hub/Tasks.md",
    "movies": "00 - Hub/Movies.md",
    "games": "00 - Hub/Games.md",
    "budget": "00 - Hub/Budget.md",
    "projects": "00 - Hub/Projects.md"
  },
  "continueLessonTitle": "Nucleic Acid · Lesson 3",
  "continueStep": 2,
  "continueTotal": 5
}
```

---

## 11. Deliberate Architectural Decisions & Exclusions

- **No Anki toggles on lesson cards:** Excluded per design decision to keep lesson cards compact and fast. The `anki` boolean property is still passed through `window.__sjNewLesson` and the direct-create fallback so existing `Lesson Template (Unit).md` files remain 100% compatible.
- **No legacy `subject-paper.css` visual styling:** Adopted the **code & data architecture** from the earlier `SubjectNote.md` system while styling every component in the Pocket Arcade hardware design language.
- **No destructive file deletions:** Removing a project from a Subject Note only unlinks it from `fm.projects`; tasks are toggled in place; confidence edits preserve each note's existing numeric vs. text convention.
- **No external runtime dependencies in Obsidian:** `main.js` is self-contained (React, Lucide icons, and all helpers bundled inside) and works offline once installed (fonts degrade gracefully to system rounded/monospace stacks when offline).
