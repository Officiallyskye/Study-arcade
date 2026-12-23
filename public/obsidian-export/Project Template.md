---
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
const safeTitle = String(title || "Untitled Project").replace(/[\\/:*?"<>|]/g, "-");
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
