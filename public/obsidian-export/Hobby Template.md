---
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
const safeTitle = String(title || "Untitled Entry").replace(/[\\/:*?"<>|]/g, "-");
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
