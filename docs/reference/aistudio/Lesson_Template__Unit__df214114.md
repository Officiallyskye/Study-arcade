<%*
// Handed values: the "+ New" button on a subject note sets globalThis.__sjNewLesson, so nothing is asked.
// Run by hand, this still asks, then takes semester / year / folder from the matching subject note.
const H = globalThis.__sjNewLesson;
let courseNumber, unit, subUnit, topic, semester = 1, year = 1, term = "final", anki = "todo", folder = "01 - BS Nursing/Lessons";
if (H) {
  courseNumber = H.course_number; unit = H.unit; subUnit = H.sub_unit; topic = H.topic;
  semester = H.semester; year = H.year; term = H.term; anki = H.anki;
} else {
  courseNumber = await tp.system.prompt("Course number (e.g. PSY 110)?");
  unit = await tp.system.prompt("Unit number (e.g. 1)?");
  subUnit = await tp.system.prompt("Sub-unit number (e.g. 2, for 1.2)?");
  topic = await tp.system.prompt("Lesson topic?");
  const hit = app.vault.getMarkdownFiles().map(f => app.metadataCache.getFileCache(f)?.frontmatter)
    .find(m => m && m.type === "subject" && String(m.course_number) === String(courseNumber));
  if (hit) {
    semester = hit.semester ?? 1; year = hit.year ?? 1;
    if (hit.lesson_folder) folder = String(hit.lesson_folder).replace(/\/$/, "");
    if (hit.anki === false || String(hit.anki).toLowerCase() === "false") anki = "na";
  }
}
const safeTopic = String(topic).replace(/[\\/:*?"<>|]/g, "-");
const topicY = String(topic).replace(/"/g, "'");
-%>
---
type: lesson
cssclasses:
  - lesson-page
course_number: "<% courseNumber %>"
unit: <% unit %>
sub_unit: <% subUnit %>
topic: "<% topicY %>"
date: <% tp.date.now("YYYY-MM-DD") %>
status: not-started
semester: <% semester %>
year: <% year %>
term: <% term %>
quiz: 
quiz_name: 
quiz_score: 
quiz_total: 
confidence: 
anki: <% anki %>
tags:
  - lesson
---

```dataviewjs
const raw = await dv.io.load("Scripts/LessonHeader.md");
const m = raw && raw.replace(/\r\n/g, "\n").match(/`{3}js\n([\s\S]*?)\n`{3}/);
if (!m) dv.paragraph("Cannot read Scripts/LessonHeader.md");
else {
  try { await new (Object.getPrototypeOf(async function () {}).constructor)("dv", m[1])(dv); }
  catch (e) { dv.paragraph("Lesson header failed: " + e.message); console.error(e); }
}
```

<%*
if (!H) await tp.file.move(folder + "/Unit " + unit + "." + subUnit + " - " + safeTopic);
-%>
