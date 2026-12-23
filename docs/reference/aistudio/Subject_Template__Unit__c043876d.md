---
type: subject
cssclasses:
  - paper
course_number: 
course_title: 
year: 1
semester: 1
units: 
instructor:
room:
color: orange
anki: true
show_scores: true
term_1: 
term_2: 
lesson_folder: 01 - BS Nursing/Lessons/1/COURSE CODE
projects: []
tags:
  - subject
image:
lite: false
---

```dataviewjs
const raw = await dv.io.load("Scripts/SubjectNote.md");
const m = raw && raw.replace(/\r\n/g, "\n").match(/`{3}js\n([\s\S]*?)\n`{3}/);
if (!m) dv.paragraph("Cannot read Scripts/SubjectNote.md");
else {
  try { await new (Object.getPrototypeOf(async function () {}).constructor)("dv", m[1])(dv); }
  catch (e) { dv.paragraph("Subject note failed: " + e.message); console.error(e); }
}
```

## Tasks
```tasks
not done
tags include #course
sort by due
hide toolbar
hide backlink
hide edit button
hide created date
```
