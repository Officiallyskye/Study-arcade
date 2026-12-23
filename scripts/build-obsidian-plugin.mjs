import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import postcss from 'postcss';
import { compile } from 'tailwindcss';
import { Scanner } from '@tailwindcss/oxide';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'public', 'obsidian-export');

fs.mkdirSync(outDir, { recursive: true });

// 1. Bundle Obsidian plugin entry into CommonJS main.js
await esbuild.build({
  entryPoints: [path.join(rootDir, 'obsidian-plugin', 'src', 'plugin.ts')],
  bundle: true,
  minify: true,
  format: 'cjs',
  platform: 'browser',
  target: ['es2020'],
  outfile: path.join(outDir, 'main.js'),
  external: [
    'obsidian',
    'electron',
    '@codemirror/autocomplete',
    '@codemirror/collab',
    '@codemirror/commands',
    '@codemirror/language',
    '@codemirror/lint',
    '@codemirror/search',
    '@codemirror/state',
    '@codemirror/view',
    '@lezer/common',
    '@lezer/highlight',
    '@lezer/lr',
  ],
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  alias: {
    '@': rootDir,
  },
  logLevel: 'info',
});

// 2. Compile Tailwind v4 theme + utilities without global preflight,
// unwrap @layer via PostCSS, and scope every selector under .pa-root so
// our utilities beat Obsidian's unlayered app.css without leaking globally.
const indexCssPath = path.join(rootDir, 'src', 'index.css');
const stylesDir = path.join(rootDir, 'obsidian-plugin', 'src', 'styles');
const scopedBaseReset = fs.readFileSync(path.join(stylesDir, 'scoped-base-reset.css'), 'utf8');

let rawCss = fs
  .readFileSync(indexCssPath, 'utf8')
  .replace(
    '@custom-variant dark (&:where(.dark, .dark *));',
    '@custom-variant dark (&:where(.dark, .dark *));',
  )
  .replace(
    '@import "tailwindcss";',
    '@layer theme, base, components, utilities;\n@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities);',
  );

// Remove @layer base from inside rawCss; we prepend scopedBaseReset before all utilities below.
rawCss = rawCss.replace(/@layer base\s*\{[\s\S]*?\n\}/, '');

const twDir = path.join(rootDir, 'node_modules', 'tailwindcss');

const compiled = await compile(rawCss, {
  base: path.dirname(indexCssPath),
  loadStylesheet: async (id, base) => {
    if (id === 'tailwindcss/theme.css') {
      const p = path.join(twDir, 'theme.css');
      return { path: p, base: twDir, content: fs.readFileSync(p, 'utf8') };
    }
    if (id === 'tailwindcss/utilities.css') {
      const p = path.join(twDir, 'utilities.css');
      return { path: p, base: twDir, content: fs.readFileSync(p, 'utf8') };
    }
    const resolved = path.resolve(base, id);
    return {
      path: resolved,
      base: path.dirname(resolved),
      content: fs.readFileSync(resolved, 'utf8'),
    };
  },
});

const scanner = new Scanner({
  sources: [
    { base: path.join(rootDir, 'src'), pattern: '**/*.{ts,tsx}', negated: false },
    { base: path.join(rootDir, 'obsidian-plugin'), pattern: '**/*.{ts,tsx}', negated: false },
  ],
});
const candidates = scanner.scan();
const cssOutput = compiled.build(candidates);

const ast = postcss.parse(cssOutput);

// Unwrap all @layer blocks in-place so Obsidian's unlayered app.css cannot override our utilities
ast.walkAtRules('layer', (atRule) => {
  if (atRule.nodes && atRule.nodes.length > 0) {
    atRule.replaceWith(atRule.nodes);
  } else {
    atRule.remove();
  }
});

// Scope every rule selector under `body .pa-root.pa-root` (higher specificity than Obsidian mobile theme rules)
ast.walkRules((rule) => {
  const parentName =
    rule.parent && rule.parent.type === 'atrule' ? rule.parent.name.toLowerCase() : '';
  if (parentName.endsWith('keyframes') || parentName === 'font-face' || parentName === 'property') {
    return;
  }

  rule.selectors = rule.selectors.map((sel) => {
    const trimmed = sel.trim();
    if (trimmed === ':root' || trimmed === ':host' || trimmed === ':root, :host') {
      return 'body .pa-root.pa-root';
    }
    if (trimmed.includes(':root') || trimmed.includes(':host')) {
      return trimmed.replace(/:root|:host/g, 'body .pa-root.pa-root');
    }
    if (trimmed === '.dark') {
      return 'body .pa-root.pa-root.dark';
    }
    if (trimmed.startsWith('.dark ')) {
      return trimmed.replace(/^\.dark\s+/, 'body .pa-root.pa-root.dark ');
    }
    if (
      /^\.(pa-anim-none|pa-anim-lite|pa-font-system|pa-outline-subtle|pa-outline-none)(?=$|[\s.:#\[>,+~])/.test(
        trimmed,
      )
    ) {
      return `body .pa-root.pa-root${trimmed}`;
    }
    if (trimmed.startsWith('.pa-root')) {
      return `body .pa-root${trimmed}`;
    }
    return `body .pa-root.pa-root ${trimmed}`;
  });
});

const rawObsidianHostCss = fs.readFileSync(path.join(stylesDir, 'obsidian-host.css'), 'utf8');
const [hostFontImport, ...hostCssRest] = rawObsidianHostCss.split('\n');
const obsidianHostCss = `\n${hostFontImport}\n\n${scopedBaseReset}\n${hostCssRest.join('\n')}`;

fs.writeFileSync(path.join(outDir, 'styles.css'), `${obsidianHostCss}\n${ast.toString()}`);

// 3. Emit manifest.json
const manifest = {
  id: 'hub',
  name: 'Pocket Arcade · Hub',
  version: '1.0.0',
  minAppVersion: '1.5.0',
  description:
    'Pocket Arcade home dashboard for Obsidian: player ID badge, swipeable upcoming quiz inset, trading-card subject decks, and Tasks emoji queue.',
  author: 'Pocket Arcade',
  isDesktopOnly: false,
};
fs.writeFileSync(
  path.join(outDir, 'manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

// 4. Emit starter Home.md note
const homeNote = `---
type: hub-home
cssclasses:
  - pocket-arcade-home
---

\`\`\`hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Home.md'), homeNote);

// 5. Emit Subject Template (Unit).md using native \`\`\`subject\`\`\` codeblock
const subjectTemplate = `---
type: subject
course_number: 
course_title: 
year: 1
semester: 1
units: 
instructor: 
room: 
color: orange
term: final
anki: true
show_scores: true
term_1: 
term_2: 
lesson_folder: 01 - BS Nursing/Lessons/1/COURSE CODE
projects: []
tags:
  - subject
cssclasses:
  - pocket-arcade-subject
image: 
---

\`\`\`subject
\`\`\`

## Tasks
\`\`\`tasks
not done
tags include #course
sort by due
hide toolbar
hide backlink
hide edit button
hide created date
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Subject Template (Unit).md'), subjectTemplate);

// 6. Emit Lesson Template (Unit).md with YAML Properties strictly at line 1 and Templater hook below
const lessonTemplate = `---
type: lesson
cssclasses:
  - lesson-page
course_number: ""
unit: 1
sub_unit: "1"
topic: ""
date: ""
status: not-started
semester: 1
year: 1
term: final
quiz: 
quiz_name: 
quiz_score: 
quiz_total: 
confidence: 
anki: todo
tags:
  - lesson
---

\`\`\`lesson
\`\`\`

<%*
// Handed values: the "+ New" button on a subject note sets globalThis.__sjNewLesson, so nothing is asked.
// Run by hand, this asks, then takes semester / year / term / folder from the matching subject note.
const H = globalThis.__sjNewLesson;
let courseNumber = "", unit = 1, subUnit = "1", topic = "", semester = 1, year = 1, term = "final", anki = "todo", folder = "01 - BS Nursing/Lessons";
if (H) {
  courseNumber = String(H.course_number ?? "");
  unit = H.unit ?? 1;
  subUnit = String(H.sub_unit ?? "1");
  topic = String(H.topic ?? "");
  semester = H.semester ?? 1;
  year = H.year ?? 1;
  term = H.term || "final";
  anki = H.anki === false || String(H.anki).toLowerCase() === "false" || String(H.anki).toLowerCase() === "na" ? "na" : "todo";
} else {
  courseNumber = await tp.system.prompt("Course number (e.g. PSY 110)?");
  unit = await tp.system.prompt("Unit number (e.g. 1)?");
  subUnit = await tp.system.prompt("Sub-unit number (e.g. 2, for 1.2)?");
  topic = await tp.system.prompt("Lesson topic?");
  const hit = app.vault.getMarkdownFiles().map(f => app.metadataCache.getFileCache(f)?.frontmatter)
    .find(m => m && m.type === "subject" && String(m.course_number) === String(courseNumber));
  if (hit) {
    semester = hit.semester ?? 1;
    year = hit.year ?? 1;
    if (hit.term && String(hit.term).toLowerCase() !== "all") term = String(hit.term);
    if (hit.lesson_folder) folder = String(hit.lesson_folder).replace(/\\/$/, "");
    if (hit.anki === false || String(hit.anki).toLowerCase() === "false") anki = "na";
  }
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTopic = String(topic || "").replace(/[\\\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "lesson";
    fm.cssclasses = ["lesson-page"];
    fm.course_number = String(courseNumber || "");
    fm.unit = Number(unit) || 1;
    fm.sub_unit = /^\\d+$/.test(String(subUnit)) ? Number(subUnit) : String(subUnit || "");
    fm.topic = String(topic || "");
    fm.date = todayStr;
    fm.status = fm.status || "not-started";
    fm.semester = semester;
    fm.year = year;
    fm.term = term;
    fm.anki = anki;
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) fm.tags = ["lesson"];
  });
  if (!H && safeTopic) {
    await tp.file.move(folder + "/Unit " + unit + "." + subUnit + " - " + safeTopic);
  }
});
-%>
`;
fs.writeFileSync(path.join(outDir, 'Lesson Template (Unit).md'), lessonTemplate);

// 7. Emit starter Tasks.md note using native \`\`\`tasks-hub\`\`\` codeblock
const tasksNote = `---
type: tasks-hub
cssclasses:
  - pocket-arcade-tasks
shell: teal
lcd: green
mascot: true
smart_add: true
capacity: 4
scanlines: true
---

\`\`\`tasks-hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Tasks.md'), tasksNote);

// 8. Emit starter Hobby.md note using native \`\`\`hobby-hub\`\`\` codeblock
const hobbyNote = `---
type: hobby-hub
cssclasses:
  - pocket-arcade-hobby
shell: indigo
lcd: glacier
scanlines: true
default_mode: showcase
compact_cards: false
---

\`\`\`hobby-hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Hobby.md'), hobbyNote);

// 8b. Emit starter Budget.md note using native \`\`\`budget-hub\`\`\` codeblock
const budgetNote = `---
type: budget-hub
cssclasses:
  - pocket-arcade-budget
daily_folder: 02 - Personal/Daily
currency: ₱
weekly_budget: 1500
history_days: 120
week_start: 1
spent_heading: Spent
received_heading: Received
base_balance_note: 02 - Personal/Base Balance.md
categories:
  - Food
  - Transport
  - School
  - Bills
  - Shopping
  - Health
  - Other
income_sources:
  - Allowance
  - Salary
  - Gift
  - Other
shell: orange
scanlines: true
---

\`\`\`budget-hub
\`\`\`
`;
fs.writeFileSync(path.join(outDir, 'Budget.md'), budgetNote);

// 8c. Emit zero-codeblock Daily Note Template.md (renders automatically via cssclasses: [daily])
const dailyNoteTemplate = `---
date: <% tp.date.now("YYYY-MM-DD", 0, tp.file.title, "YYYY-MM-DD") %>
day_type:
event:
sleep_hours:
mood:
energy:
weather:
location:
image:
cssclasses: [daily]
tags: [daily]
---

> [!tip] Highlight
> What mattered most today?

## Log
- 

## Tasks

## New notes

## Budget

###### Received

###### Spent
`;
fs.writeFileSync(path.join(outDir, 'Daily Note Template.md'), dailyNoteTemplate);

// 9. Emit Hobby Template.md with YAML Properties strictly at line 1 and Templater hook below
const hobbyTemplate = `---
type: hobby
title: ""
category: games
status: planned
rating: 
cover: ""
genres: []
date_added: ""
date_started: ""
date_finished: ""
platform: ""
author: ""
artist: ""
media_kind: movie
progress: 0
total: 
tags:
  - hobby
---

## Notes

<%*
const H = globalThis.__sjNewHobby;
let title = "";
let category = "games";
let status = "planned";
if (H) {
  title = String(H.title ?? "");
  category = String(H.category ?? "games");
  status = String(H.status ?? "planned");
} else {
  title = await tp.system.prompt("Entry title?");
  category = await tp.system.suggester(
    ["Games", "Movies & TV", "Books", "Manga", "Music", "Other"],
    ["games", "movies", "books", "manga", "music", "other"]
  ) || "games";
  status = await tp.system.suggester(
    ["Wishlist / Planned", "Ongoing", "Completed"],
    ["planned", "ongoing", "completed"]
  ) || "planned";
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTitle = String(title || "Untitled Entry").replace(/[\\\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "hobby";
    fm.title = String(title || file.basename);
    fm.category = category;
    fm.status = fm.status || status;
    if (!fm.date_added) fm.date_added = todayStr;
    if ((fm.status === "ongoing" || fm.status === "completed") && !fm.date_started) {
      fm.date_started = todayStr;
    }
    if (fm.status === "completed" && !fm.date_finished) {
      fm.date_finished = todayStr;
    }
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) {
      fm.tags = ["hobby", category];
    }
  });
  if (!H && safeTitle) {
    await tp.file.move("03 - Hobby/" + safeTitle);
  }
});
-%>
`;
fs.writeFileSync(path.join(outDir, 'Hobby Template.md'), hobbyTemplate);

// 10. Emit Project Template.md with YAML Properties strictly at line 1 and Templater hook below
const projectTemplate = `---
type: project
title: ""
course_number: ""
category: ""
status: ongoing
start: ""
due: ""
priority: medium
tags:
  - project
---

## Overview

## Subtasks
- [ ] 

<%*
const H = globalThis.__sjNewProject;
let title = "";
let courseNumber = "";
let category = "";
let status = "ongoing";
let start = "";
let due = "";
let priority = "medium";
if (H) {
  title = String(H.title ?? "");
  courseNumber = String(H.course_number ?? "");
  category = String(H.category ?? "");
  status = String(H.status ?? "ongoing");
  start = String(H.start ?? "");
  due = String(H.due ?? "");
  priority = String(H.priority ?? "medium");
} else {
  title = await tp.system.prompt("Project title?");
  courseNumber = await tp.system.prompt("Course number (optional, e.g. CHEM 216)?", "") || "";
  category = await tp.system.prompt("Category or label (optional)?", courseNumber) || courseNumber;
  status = await tp.system.suggester(
    ["Ongoing", "Not Started", "On Hold", "Completed"],
    ["ongoing", "not-started", "on-hold", "completed"]
  ) || "ongoing";
  due = await tp.system.prompt("Target deadline YYYY-MM-DD (optional)?", "") || "";
  priority = await tp.system.suggester(
    ["High Priority", "Medium Priority", "Low Priority"],
    ["high", "medium", "low"]
  ) || "medium";
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTitle = String(title || "Untitled Project").replace(/[\\\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "project";
    fm.title = String(title || file.basename);
    if (courseNumber) fm.course_number = courseNumber;
    if (category) fm.category = category;
    fm.status = fm.status || status || "ongoing";
    if (!fm.start) fm.start = start || todayStr;
    if (due) fm.due = due;
    if (priority) fm.priority = priority;
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) {
      fm.tags = ["project"];
    }
  });
  if (!H && safeTitle) {
    await tp.file.move("04 - Projects/" + safeTitle);
  }
});
-%>
`;
fs.writeFileSync(path.join(outDir, 'Project Template.md'), projectTemplate);

console.log('Built Obsidian plugin bundle in public/obsidian-export/');
