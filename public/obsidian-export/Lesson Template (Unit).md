---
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

```lesson
```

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
    if (hit.lesson_folder) folder = String(hit.lesson_folder).replace(/\/$/, "");
    if (hit.anki === false || String(hit.anki).toLowerCase() === "false") anki = "na";
  }
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTopic = String(topic || "").replace(/[\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "lesson";
    fm.cssclasses = ["lesson-page"];
    fm.course_number = String(courseNumber || "");
    fm.unit = Number(unit) || 1;
    fm.sub_unit = /^\d+$/.test(String(subUnit)) ? Number(subUnit) : String(subUnit || "");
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
