import { App, Notice, TFile, TFolder } from 'obsidian';
import { ConfidenceLevel, DeckIconName, LessonStatus, SubjectDeck } from '@/src/lib/arcade';
import {
  ConfidenceFormat,
  NewLessonPayload,
  SubjectCollectionItemMeta,
  SubjectNoteMetadata,
  nextLessonStatus,
  normalizeLessonStatus,
  parseDualConfidence,
  parseProjectLink,
  serializeDualConfidence,
} from '@/src/lib/subject-note';
import {
  NewProjectPayload,
  NewTaskPayload,
  PRIORITY_META,
  ProjectPatch,
  TaskMetaPatch,
  TasksHubNoteSettings,
  buildStandaloneProjectStubMarkdown,
  buildTasksNoteTemplateMarkdown,
  formatObsidianTaskLine,
} from '@/src/lib/tasks-hub';
import {
  HobbyCategory,
  HobbyEntry,
  HobbyEntryPatch,
  HobbyHubNoteSettings,
  NewHobbyEntryPayload,
  buildHobbyEntryStubMarkdown,
  buildHobbyHubNoteTemplateMarkdown,
} from '@/src/lib/hobby-hub';
import {
  BudgetEntry,
  BudgetEntryPatch,
  BudgetHubNoteSettings,
  NewBudgetEntryPayload,
  buildBudgetHubNoteTemplateMarkdown,
  formatBudgetDailyLine,
  insertBudgetLineUnderHeading,
  parseBudgetLine,
} from '@/src/lib/budget-hub';

declare global {
  interface Window {
    __sjNewLesson?: {
      course_number: string;
      unit: number;
      sub_unit: string;
      topic: string;
      semester?: number | string;
      year?: number | string;
      term: string;
      anki: string;
    };
    __sjNewHobby?: {
      title: string;
      category: string;
      status: string;
    };
    __sjNewProject?: {
      title: string;
      course_number?: string;
      category?: string;
      status: string;
      start?: string;
      due?: string;
      priority?: string;
    };
  }
}

export async function toggleTaskInVault(
  app: App,
  path: string,
  lineIndex: number,
  todayISO: string,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) {
    new Notice(`Pocket Arcade: Note not found (${path})`);
    return;
  }

  const tasksApi = (
    app as unknown as {
      plugins?: {
        plugins?: Record<
          string,
          { apiV1?: { executeToggleTaskDoneCommand?: (line: string, path: string) => string } }
        >;
      };
    }
  ).plugins?.plugins?.['obsidian-tasks-plugin']?.apiV1;

  await app.vault.process(abstract, (content) => {
    const useCRLF = content.includes('\r\n');
    const lines = content.split(/\r?\n/);
    const current = lines[lineIndex];
    if (current === undefined) return content;

    let replacement: string;
    if (tasksApi?.executeToggleTaskDoneCommand) {
      replacement = tasksApi.executeToggleTaskDoneCommand(current, path);
    } else {
      const isDone = /^\s*[-*+]\s+\[[xX]\]/.test(current);
      if (isDone) {
        replacement = current
          .replace(/^(\s*[-*+]\s+)\[[xX]\]/, '$1[ ]')
          .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, '')
          .replace(/\s*\[\s*completion\s*::\s*\d{4}-\d{2}-\d{2}\s*\]/gi, '');
      } else {
        replacement = current
          .replace(/^(\s*[-*+]\s+)\[[ \/]\]/, '$1[x]')
          .replace(/\s*$/, ` ✅ ${todayISO}`);
      }
    }

    const updatedLines = replacement.split(/\r?\n/);
    lines.splice(lineIndex, 1, ...updatedLines);
    return lines.join(useCRLF ? '\r\n' : '\n');
  });
}

export async function scheduleTaskInVault(
  app: App,
  path: string,
  lineIndex: number,
  dateISO: string,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) {
    new Notice(`Pocket Arcade: Note not found (${path})`);
    return;
  }

  await app.vault.process(abstract, (content) => {
    const useCRLF = content.includes('\r\n');
    const lines = content.split(/\r?\n/);
    const current = lines[lineIndex];
    if (current === undefined) return content;

    let nextLine: string;
    if (/⏳\s*\d{4}-\d{2}-\d{2}/.test(current)) {
      nextLine = current.replace(/⏳\s*\d{4}-\d{2}-\d{2}/, `⏳ ${dateISO}`);
    } else {
      nextLine = `${current.trimEnd()} ⏳ ${dateISO}`;
    }

    lines[lineIndex] = nextLine;
    return lines.join(useCRLF ? '\r\n' : '\n');
  });
}

function applyTaskLinePatch(current: string, patch: TaskMetaPatch, todayISO?: string): string {
  let line = current.trimEnd();

  if (patch.done !== undefined || patch.inProgress !== undefined) {
    const cbMatch = line.match(/^(\s*[-*+]\s+\[)([ xX\/\-])(\]\s+.*)$/);
    if (cbMatch) {
      const curChar = cbMatch[2].toLowerCase();
      const targetDone = patch.done !== undefined ? patch.done : curChar === 'x';
      const targetProg =
        !targetDone && patch.inProgress !== undefined
          ? Boolean(patch.inProgress)
          : !targetDone && curChar === '/';
      const nextChar = targetDone ? 'x' : targetProg ? '/' : ' ';
      line = `${cbMatch[1]}${nextChar}${cbMatch[3]}`;

      if (targetDone) {
        if (!/✅\s*\d{4}-\d{2}-\d{2}/.test(line) && !/\[\s*completion\s*::\s*\d{4}-\d{2}-\d{2}\s*\]/i.test(line)) {
          const stamp = todayISO || new Date().toISOString().slice(0, 10);
          line = `${line.trimEnd()} ✅ ${stamp}`;
        }
      } else {
        line = line
          .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, '')
          .replace(/\s*\[\s*completion\s*::\s*\d{4}-\d{2}-\d{2}\s*\]/gi, '');
      }
    }
  }

  if (patch.title !== undefined && patch.title.trim()) {
    const prefixMatch = line.match(/^(\s*[-*+]\s+\[[ xX\/\-]\]\s+)(.+)$/);
    if (prefixMatch) {
      const prefix = prefixMatch[1];
      const rest = prefixMatch[2];
      const metaTokens =
        rest.match(
          /(\[\s*(?:project|completion|priority)\s*::\s*[^\]]+\]|\(\s*project\s*::\s*[^)]+\)|#[A-Za-z0-9_/-]+|⏰\s*[0-9:AaPpMm\-]+|[📅⏳➕✅🛫🔁]\s*\d{4}-\d{2}-\d{2}|[⏫🔼🔽])/gi,
        ) ?? [];
      line = [prefix + patch.title.trim(), ...metaTokens].join(' ');
    }
  }

  if (patch.priority !== undefined) {
    line = line
      .replace(/\s*\[\s*priority\s*::\s*[^\]]+\]/gi, '')
      .replace(/\s*[⏫🔼🔽]/g, '');
    if (patch.priority) {
      line = `${line.trimEnd()} ${PRIORITY_META[patch.priority].emoji}`;
    }
  }

  if (patch.scheduled !== undefined) {
    if (patch.scheduled) {
      if (/[⏳🛫]\s*\d{4}-\d{2}-\d{2}/.test(line)) {
        line = line.replace(/[⏳🛫]\s*\d{4}-\d{2}-\d{2}/, `⏳ ${patch.scheduled}`);
      } else {
        line = `${line} ⏳ ${patch.scheduled}`;
      }
    } else {
      line = line.replace(/\s*[⏳🛫]\s*\d{4}-\d{2}-\d{2}/g, '');
    }
  }

  if (patch.due !== undefined) {
    if (patch.due) {
      if (/📅\s*\d{4}-\d{2}-\d{2}/.test(line)) {
        line = line.replace(/📅\s*\d{4}-\d{2}-\d{2}/, `📅 ${patch.due}`);
      } else {
        line = `${line} 📅 ${patch.due}`;
      }
    } else {
      line = line.replace(/\s*📅\s*\d{4}-\d{2}-\d{2}/g, '');
    }
  }

  if (patch.project !== undefined) {
    line = line
      .replace(/\s*\[\s*project\s*::\s*[^\]]+\]/gi, '')
      .replace(/\s*\(\s*project\s*::\s*[^)]+\)/gi, '');
    if (patch.project && patch.project.trim()) {
      line = `${line.trimEnd()} [project:: ${patch.project.trim()}]`;
    }
  }

  return line.replace(/\s{2,}/g, ' ').trimEnd();
}

export async function updateTaskInVault(
  app: App,
  path: string,
  lineIndex: number,
  patch: TaskMetaPatch,
  todayISO?: string,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) {
    new Notice(`Pocket Arcade: Note not found (${path})`);
    return;
  }

  await app.vault.process(abstract, (content) => {
    const useCRLF = content.includes('\r\n');
    const lines = content.split(/\r?\n/);
    const current = lines[lineIndex];
    if (current === undefined) return content;

    lines[lineIndex] = applyTaskLinePatch(current, patch, todayISO);
    return lines.join(useCRLF ? '\r\n' : '\n');
  });
}

export async function bulkScheduleTasksInVault(
  app: App,
  targets: Array<{ path: string; line: number }>,
  dateISO: string,
): Promise<void> {
  const byFile = new Map<string, number[]>();
  for (const t of targets) {
    const arr = byFile.get(t.path) ?? [];
    arr.push(t.line);
    byFile.set(t.path, arr);
  }

  for (const [path, lineIndexes] of byFile.entries()) {
    const abstract = app.vault.getAbstractFileByPath(path);
    if (!(abstract instanceof TFile)) continue;
    await app.vault.process(abstract, (content) => {
      const useCRLF = content.includes('\r\n');
      const lines = content.split(/\r?\n/);
      for (const idx of lineIndexes) {
        const cur = lines[idx];
        if (cur !== undefined) {
          lines[idx] = applyTaskLinePatch(cur, { scheduled: dateISO || null });
        }
      }
      return lines.join(useCRLF ? '\r\n' : '\n');
    });
  }
}

export async function createTaskInVault(
  app: App,
  targetPath: string,
  payload: NewTaskPayload,
  decks: SubjectDeck[],
): Promise<void> {
  const line = formatObsidianTaskLine(payload, decks);
  const cleanPath = targetPath.trim().replace(/^\/+/, '') || '06 - Inbox/TaskForge/Tasks Inbox.md';
  const existing = app.vault.getAbstractFileByPath(cleanPath);

  if (existing instanceof TFile) {
    await app.vault.process(existing, (content) => {
      const trimmed = content.replace(/\s+$/, '');
      return trimmed ? `${trimmed}\n${line}\n` : `${line}\n`;
    });
    return;
  }

  const slashIdx = cleanPath.lastIndexOf('/');
  if (slashIdx > 0) {
    await ensureFolderExists(app, cleanPath.slice(0, slashIdx));
  }
  await app.vault.create(cleanPath, `# Tasks Inbox\n\n${line}\n`);
}

export async function createStandaloneProjectNoteInVault(
  app: App,
  baseFolder: string,
  templatePath: string,
  payload: NewProjectPayload,
  decks: SubjectDeck[],
  todayISO: string,
): Promise<TFile> {
  const safeName = sanitizeFileSegment(payload.name) || 'Untitled Project';
  const deck = payload.subjectId ? decks.find((d) => d.id === payload.subjectId) : undefined;
  let folderPath = baseFolder.trim().replace(/^\/+|\/+$/g, '') || '04 - Projects';
  if (deck?.notePath) {
    const slash = deck.notePath.lastIndexOf('/');
    if (slash > 0) folderPath = deck.notePath.slice(0, slash);
  }
  const targetPath = `${folderPath}/${safeName}.md`;
  const existing = app.vault.getAbstractFileByPath(targetPath);
  if (existing instanceof TFile) {
    return existing;
  }

  await ensureFolderExists(app, folderPath);
  const folderObj = app.vault.getAbstractFileByPath(folderPath);
  const templaterApi = (
    app as unknown as {
      plugins?: {
        plugins?: Record<
          string,
          {
            templater?: {
              create_new_note_from_template?: (
                template: TFile,
                folder: TFolder,
                filename: string,
                openNewNote?: boolean,
              ) => Promise<TFile | undefined>;
            };
          }
        >;
      };
    }
  ).plugins?.plugins?.['templater-obsidian']?.templater;

  let templateFile: TFile | null = null;
  if (templaterApi?.create_new_note_from_template) {
    const cleanTpl = templatePath.trim().replace(/^\/+/, '');
    if (cleanTpl) {
      const cand = app.vault.getAbstractFileByPath(cleanTpl);
      if (cand instanceof TFile) templateFile = cand;
    }
    if (!templateFile) {
      templateFile =
        app.vault.getMarkdownFiles().find((f) => /project template/i.test(f.basename)) ?? null;
    }
  }

  let created: TFile | null = null;
  if (templaterApi?.create_new_note_from_template && templateFile && folderObj instanceof TFolder) {
    window.__sjNewProject = {
      title: payload.name.trim(),
      course_number: deck?.code,
      category: payload.category?.trim() || deck?.code,
      status: payload.status,
      start: payload.start || todayISO,
      due: payload.due,
      priority: payload.priority,
    };
    try {
      const res = await templaterApi.create_new_note_from_template(
        templateFile,
        folderObj,
        safeName,
        false,
      );
      if (res instanceof TFile) created = res;
      else {
        const lookup = app.vault.getAbstractFileByPath(targetPath);
        if (lookup instanceof TFile) created = lookup;
      }
    } catch {
      created = null;
    } finally {
      delete window.__sjNewProject;
    }
  }

  const stub = buildStandaloneProjectStubMarkdown(payload, decks, todayISO);
  if (!created) {
    created = await app.vault.create(targetPath, stub);
  } else {
    const content = await app.vault.read(created);
    if (/^\s*<%/.test(content) || !content.startsWith('---')) {
      await app.vault.modify(created, stub);
    } else {
      await updateProjectNoteInVault(
        app,
        created.path,
        {
          name: payload.name.trim(),
          subjectId: deck?.id ?? null,
          category: payload.category?.trim() || deck?.code || null,
          status: payload.status,
          start: payload.start || todayISO,
          due: payload.due || null,
          priority: payload.priority ?? null,
          overview: payload.overview?.trim() || null,
        },
        decks,
      );
      if (payload.initialSubtask?.trim()) {
        await addSubtaskToProjectInVault(app, created.path, payload.initialSubtask.trim());
      }
    }
  }

  return created;
}

export async function updateProjectNoteInVault(
  app: App,
  projectPath: string,
  patch: ProjectPatch,
  decks: SubjectDeck[],
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(projectPath);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    fm.type = 'project';
    if (patch.name !== undefined && patch.name.trim()) fm.title = patch.name.trim();
    if (patch.subjectId !== undefined) {
      const deck = patch.subjectId ? decks.find((d) => d.id === patch.subjectId) : undefined;
      if (deck) fm.course_number = deck.code;
      else delete fm.course_number;
    }
    if (patch.category !== undefined) {
      if (patch.category && patch.category.trim()) fm.category = patch.category.trim();
      else delete fm.category;
    }
    if (patch.status !== undefined) fm.status = patch.status;
    if (patch.start !== undefined) {
      if (patch.start) fm.start = patch.start;
      else delete fm.start;
    }
    if (patch.due !== undefined) {
      if (patch.due) fm.due = patch.due;
      else delete fm.due;
    }
    if (patch.priority !== undefined) {
      if (patch.priority) fm.priority = patch.priority;
      else delete fm.priority;
    }
    if (patch.overview !== undefined) {
      if (patch.overview && patch.overview.trim()) fm.overview = patch.overview.trim();
      else delete fm.overview;
    }
  });
}

export async function addSubtaskToProjectInVault(
  app: App,
  projectPath: string,
  title: string,
): Promise<void> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return;
  const abstract = app.vault.getAbstractFileByPath(projectPath);
  if (!(abstract instanceof TFile)) return;

  const taskLine = `- [ ] ${cleanTitle}`;
  await app.vault.process(abstract, (content) => {
    const useCRLF = content.includes('\r\n');
    const lines = content.split(/\r?\n/);
    const subIdx = lines.findIndex((l) => /^##\s+(Subtasks|Tasks)\s*$/i.test(l.trim()));
    if (subIdx >= 0) {
      let insertAt = subIdx + 1;
      while (insertAt < lines.length && !lines[insertAt].startsWith('## ')) {
        insertAt++;
      }
      while (insertAt > subIdx + 1 && lines[insertAt - 1].trim() === '') {
        insertAt--;
      }
      if (insertAt > subIdx + 1 && /^-\s+\[\s*\]\s*$/.test(lines[insertAt - 1].trim())) {
        lines[insertAt - 1] = taskLine;
      } else {
        lines.splice(insertAt, 0, taskLine);
      }
      return lines.join(useCRLF ? '\r\n' : '\n');
    }
    const trimmed = content.replace(/\s+$/, '');
    return `${trimmed}\n\n## Subtasks\n${taskLine}\n`;
  });
}

export async function updateTasksNotePropsInVault(
  app: App,
  notePath: string,
  patch: Partial<TasksHubNoteSettings>,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(notePath);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (patch.shell !== undefined) fm.shell = patch.shell;
    if (patch.lcd !== undefined) fm.lcd = patch.lcd;
    if (patch.showMascot !== undefined) fm.mascot = patch.showMascot;
    if (patch.smartAdd !== undefined) fm.smart_add = patch.smartAdd;
    if (patch.dailyCapacity !== undefined) fm.capacity = patch.dailyCapacity;
    if (patch.scanlines !== undefined) fm.scanlines = patch.scanlines;
  });
}

export async function openOrCreateTasksNoteInVault(
  app: App,
  notePath: string,
  newLeaf = false,
): Promise<void> {
  const clean = notePath.trim().replace(/^\/+/, '') || '00 - Hub/Tasks.md';
  const existing = app.vault.getAbstractFileByPath(clean);
  if (existing instanceof TFile) {
    await app.workspace.openLinkText(clean, '', newLeaf);
    return;
  }

  const slashIdx = clean.lastIndexOf('/');
  if (slashIdx > 0) {
    await ensureFolderExists(app, clean.slice(0, slashIdx));
  }
  const created = await app.vault.create(clean, buildTasksNoteTemplateMarkdown());
  await app.workspace.getLeaf(newLeaf).openFile(created);
}

export async function openOrCreateHobbyNoteInVault(
  app: App,
  notePath: string,
  newLeaf = false,
): Promise<void> {
  const clean = notePath.trim().replace(/^\/+/, '') || '00 - Hub/Hobby.md';
  const existing = app.vault.getAbstractFileByPath(clean);
  if (existing instanceof TFile) {
    await app.workspace.openLinkText(clean, '', newLeaf);
    return;
  }

  const slashIdx = clean.lastIndexOf('/');
  if (slashIdx > 0) {
    await ensureFolderExists(app, clean.slice(0, slashIdx));
  }
  const created = await app.vault.create(clean, buildHobbyHubNoteTemplateMarkdown());
  await app.workspace.getLeaf(newLeaf).openFile(created);
}

export async function updateHobbyHubNotePropsInVault(
  app: App,
  notePath: string,
  patch: Partial<HobbyHubNoteSettings>,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(notePath);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (patch.shell !== undefined) fm.shell = patch.shell;
    if (patch.lcd !== undefined) fm.lcd = patch.lcd;
    if (patch.scanlines !== undefined) fm.scanlines = patch.scanlines;
    if (patch.defaultMode !== undefined) fm.default_mode = patch.defaultMode;
    if (patch.compactCards !== undefined) fm.compact_cards = patch.compactCards;
  });
}

function setProgressFrontmatterField(
  fm: Record<string, unknown>,
  category: HobbyCategory,
  current?: number | null,
  total?: number | null,
): void {
  const curKey =
    category === 'games'
      ? 'hours_played'
      : category === 'movies'
        ? 'episode'
        : category === 'books'
          ? 'pages_read'
          : category === 'manga'
            ? 'chapter'
            : 'progress';
  const totKey =
    category === 'games'
      ? 'total_hours'
      : category === 'movies'
        ? 'total_episodes'
        : category === 'books'
          ? 'total_pages'
          : category === 'manga'
            ? 'total_chapters'
            : 'total';

  if (current !== undefined) {
    if (current === null) delete fm[curKey];
    else fm[curKey] = current;
  }
  if (total !== undefined) {
    if (total === null) delete fm[totKey];
    else fm[totKey] = total;
  }
}

export async function patchHobbyEntryInVault(
  app: App,
  entry: HobbyEntry,
  patch: HobbyEntryPatch,
  todayISO: string,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(entry.notePath);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    const fmRec = fm as Record<string, unknown>;
    if (patch.title !== undefined) fm.title = patch.title;
    if (patch.category !== undefined) fm.category = patch.category;
    if (patch.status !== undefined) {
      fm.status = patch.status;
      if (patch.status === 'ongoing' && !fm.date_started && !patch.dateStarted) {
        fm.date_started = todayISO;
      }
      if (patch.status === 'completed') {
        if (!fm.date_started && !patch.dateStarted) fm.date_started = todayISO;
        if (!fm.date_finished && !patch.dateFinished) fm.date_finished = todayISO;
      }
    }
    if (patch.rating !== undefined) {
      if (patch.rating > 0) fm.rating = patch.rating;
      else delete fm.rating;
    }
    if (patch.cover !== undefined) {
      if (patch.cover.trim()) fm.cover = patch.cover.trim();
      else delete fm.cover;
    }
    if (patch.genres !== undefined) fm.genres = patch.genres;
    if (patch.dateStarted !== undefined) {
      if (patch.dateStarted) fm.date_started = patch.dateStarted;
      else delete fm.date_started;
    }
    if (patch.dateFinished !== undefined) {
      if (patch.dateFinished) fm.date_finished = patch.dateFinished;
      else delete fm.date_finished;
    }
    if (patch.droppedReason !== undefined) {
      if (patch.droppedReason.trim()) fm.dropped_reason = patch.droppedReason.trim();
      else delete fm.dropped_reason;
    }
    if (patch.notes !== undefined) {
      if (patch.notes.trim()) fm.notes = patch.notes.trim();
      else delete fm.notes;
    }
    if (patch.pinned !== undefined) fm.pinned = patch.pinned;
    if (patch.progressUnit !== undefined) {
      if (patch.progressUnit.trim()) fm.progress_unit = patch.progressUnit.trim();
      else delete fm.progress_unit;
    }
    if (patch.progressCurrent !== undefined || patch.progressTotal !== undefined) {
      setProgressFrontmatterField(
        fmRec,
        patch.category ?? entry.category,
        patch.progressCurrent,
        patch.progressTotal,
      );
    }
    if (patch.platform !== undefined) {
      if (patch.platform.trim()) fm.platform = patch.platform.trim();
      else delete fm.platform;
    }
    if (patch.mediaKind !== undefined) fm.media_kind = patch.mediaKind;
    if (patch.season !== undefined) {
      if (patch.season === null) delete fm.season;
      else fm.season = patch.season;
    }
    if (patch.runtime !== undefined) {
      if (patch.runtime.trim()) fm.runtime = patch.runtime.trim();
      else delete fm.runtime;
    }
    if (patch.releaseYear !== undefined) {
      if (patch.releaseYear.trim()) fm.release_year = patch.releaseYear.trim();
      else delete fm.release_year;
    }
    if (patch.author !== undefined) {
      if (patch.author.trim()) fm.author = patch.author.trim();
      else delete fm.author;
    }
    if (patch.volume !== undefined) {
      if (patch.volume === null) delete fm.volume;
      else fm.volume = patch.volume;
    }
    if (patch.artist !== undefined) {
      if (patch.artist.trim()) fm.artist = patch.artist.trim();
      else delete fm.artist;
    }
    if (patch.album !== undefined) {
      if (patch.album.trim()) fm.album = patch.album.trim();
      else delete fm.album;
    }
    if (patch.musicFormat !== undefined) fm.music_format = patch.musicFormat;
    if (patch.subCategory !== undefined) {
      if (patch.subCategory.trim()) fm.sub_category = patch.subCategory.trim();
      else delete fm.sub_category;
    }
  });
}

export async function createHobbyEntryInVault(
  app: App,
  folderPath: string,
  templatePath: string,
  payload: NewHobbyEntryPayload,
  todayISO: string,
): Promise<TFile> {
  const cleanFolder = folderPath.trim().replace(/^\/+|\/+$/g, '') || '03 - Hobby';
  const safeName = sanitizeFileSegment(payload.title) || 'Untitled Entry';
  const targetPath = `${cleanFolder}/${safeName}.md`;

  const existing = app.vault.getAbstractFileByPath(targetPath);
  if (existing instanceof TFile) {
    return existing;
  }

  await ensureFolderExists(app, cleanFolder);
  const folderObj = app.vault.getAbstractFileByPath(cleanFolder);
  const templaterApi = (
    app as unknown as {
      plugins?: {
        plugins?: Record<
          string,
          {
            templater?: {
              create_new_note_from_template?: (
                template: TFile,
                folder: TFolder,
                filename: string,
                openNewNote?: boolean,
              ) => Promise<TFile | undefined>;
            };
          }
        >;
      };
    }
  ).plugins?.plugins?.['templater-obsidian']?.templater;

  let templateFile: TFile | null = null;
  if (templaterApi?.create_new_note_from_template) {
    const cleanTpl = templatePath.trim().replace(/^\/+/, '');
    if (cleanTpl) {
      const candidate = app.vault.getAbstractFileByPath(cleanTpl);
      if (candidate instanceof TFile) templateFile = candidate;
    }
    if (!templateFile) {
      templateFile =
        app.vault.getMarkdownFiles().find((f) => /hobby template/i.test(f.basename)) ?? null;
    }
  }

  let created: TFile | null = null;
  if (templaterApi?.create_new_note_from_template && templateFile && folderObj instanceof TFolder) {
    window.__sjNewHobby = {
      title: payload.title.trim(),
      category: payload.category,
      status: payload.status,
    };
    try {
      const res = await templaterApi.create_new_note_from_template(
        templateFile,
        folderObj,
        safeName,
        false,
      );
      if (res instanceof TFile) created = res;
      else {
        const lookup = app.vault.getAbstractFileByPath(targetPath);
        if (lookup instanceof TFile) created = lookup;
      }
    } catch {
      created = null;
    } finally {
      delete window.__sjNewHobby;
    }
  }

  const stub = buildHobbyEntryStubMarkdown(payload, todayISO);
  if (!created) {
    created = await app.vault.create(targetPath, stub);
  } else {
    const content = await app.vault.read(created);
    if (/^\s*<%/.test(content) || !content.startsWith('---')) {
      await app.vault.modify(created, stub);
    } else {
      await app.fileManager.processFrontMatter(created, (fm) => {
        const usesCategoryProgress =
          payload.category === 'games' ||
          payload.category === 'movies' ||
          payload.category === 'books' ||
          payload.category === 'manga';
        if (usesCategoryProgress) {
          delete fm.progress;
          delete fm.total;
        }
      });
      await patchHobbyEntryInVault(
        app,
        {
          id: created.path,
          notePath: created.path,
          title: payload.title.trim(),
          category: payload.category,
          status: payload.status,
          rating: payload.rating ?? 0,
          genres: payload.genres ?? [],
          tags: ['hobby', payload.category],
          dateAdded: todayISO,
          updatedISO: `${todayISO}T12:00:00`,
        },
        {
          title: payload.title.trim(),
          category: payload.category,
          status: payload.status,
          rating: payload.rating,
          cover: payload.cover,
          genres: payload.genres,
          notes: payload.notes,
          progressCurrent: payload.progressCurrent,
          progressTotal: payload.progressTotal,
          progressUnit: payload.progressUnit,
          platform: payload.platform,
          mediaKind: payload.mediaKind,
          season: payload.season,
          runtime: payload.runtime,
          releaseYear: payload.releaseYear,
          author: payload.author,
          volume: payload.volume,
          artist: payload.artist,
          album: payload.album,
          musicFormat: payload.musicFormat,
          subCategory: payload.subCategory,
        },
        todayISO,
      );
    }
  }

  return created;
}

export async function setLessonStatusInVault(
  app: App,
  path: string,
  status: LessonStatus,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    fm.status = status;
  });
}

export async function toggleLessonStatusInVault(
  app: App,
  path: string,
  explicitNext?: LessonStatus,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (explicitNext) {
      fm.status = explicitNext;
    } else {
      const cur = normalizeLessonStatus(fm.status);
      fm.status = nextLessonStatus(cur);
    }
  });
}

export async function setLessonConfidenceInVault(
  app: App,
  path: string,
  confidence: ConfidenceLevel | undefined,
  preferredFormat?: ConfidenceFormat,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (!confidence) {
      delete fm.confidence;
      return;
    }
    const format =
      preferredFormat ??
      (fm.confidence !== undefined && fm.confidence !== null && fm.confidence !== ''
        ? parseDualConfidence(fm.confidence).format
        : 'number');
    const serialized = serializeDualConfidence(confidence, format);
    if (serialized !== undefined) {
      fm.confidence = serialized;
    } else {
      delete fm.confidence;
    }
  });
}

export async function setLessonIconInVault(
  app: App,
  path: string,
  icon: string,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (icon.trim()) {
      fm.icon = icon.trim();
    } else {
      delete fm.icon;
    }
  });
}

export interface LessonQuizFrontmatterPatch {
  quizDate: string | null;
  quizName: string | null;
  quizScore: number | null;
  quizTotal: number | null;
  quizDone: boolean | null;
  quizPointers?: string | null;
}

export async function setLessonQuizPropsInVault(
  app: App,
  path: string,
  patch: LessonQuizFrontmatterPatch,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (patch.quizDate) fm.quiz = patch.quizDate;
    else delete fm.quiz;

    if (patch.quizName) fm.quiz_name = patch.quizName;
    else delete fm.quiz_name;

    if (patch.quizScore !== null && !Number.isNaN(patch.quizScore)) {
      fm.quiz_score = patch.quizScore;
    } else {
      delete fm.quiz_score;
    }

    if (patch.quizTotal !== null && patch.quizTotal > 0 && !Number.isNaN(patch.quizTotal)) {
      fm.quiz_total = patch.quizTotal;
    } else {
      delete fm.quiz_total;
    }

    if (patch.quizDone === true || patch.quizDone === false) {
      fm.quiz_done = patch.quizDone;
    } else {
      delete fm.quiz_done;
    }

    if (patch.quizPointers !== undefined) {
      const cleanPointers = patch.quizPointers?.trim();
      if (cleanPointers) fm.quiz_pointers = cleanPointers;
      else delete fm.quiz_pointers;
    }
  });
}

export async function setSubjectFrontmatterProp(
  app: App,
  path: string,
  key: string,
  value: unknown,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (value === undefined) {
      delete fm[key];
    } else {
      fm[key] = value;
    }
  });
}

export async function updateSubjectLinkListInVault(
  app: App,
  path: string,
  key: 'projects' | 'activities',
  updater: (currentLinks: string[]) => string[],
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    const rawVal = fm[key];
    const rawList = Array.isArray(rawVal)
      ? rawVal
      : rawVal
        ? [rawVal]
        : [];
    const normalized = (rawList as unknown[])
      .map((item: unknown) => parseProjectLink(item)?.rawLink)
      .filter((s: string | undefined): s is string => Boolean(s));
    fm[key] = updater(normalized);
  });
}

export async function updateSubjectProjectsInVault(
  app: App,
  path: string,
  updater: (currentLinks: string[]) => string[],
): Promise<void> {
  return updateSubjectLinkListInVault(app, path, 'projects', updater);
}

export async function updateSubjectActivitiesInVault(
  app: App,
  path: string,
  updater: (currentLinks: string[]) => string[],
): Promise<void> {
  return updateSubjectLinkListInVault(app, path, 'activities', updater);
}

export async function updateLessonRelatedInVault(
  app: App,
  lessonPath: string,
  updater: (currentLinks: string[]) => string[],
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(lessonPath);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    const rawVal = fm.related;
    const rawList = Array.isArray(rawVal)
      ? rawVal
      : rawVal
        ? [rawVal]
        : [];
    const normalized = (rawList as unknown[])
      .map((item: unknown) => parseProjectLink(item)?.rawLink)
      .filter((s: string | undefined): s is string => Boolean(s));
    const next = updater(normalized);
    if (next.length === 0) {
      delete fm.related;
    } else {
      fm.related = next;
    }
  });
}

export async function updateSubjectItemMetaInVault(
  app: App,
  path: string,
  itemKey: string,
  patch: SubjectCollectionItemMeta,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  const cleanKey = itemKey.trim();
  if (!cleanKey) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    const current =
      fm.item_meta && typeof fm.item_meta === 'object' && !Array.isArray(fm.item_meta)
        ? { ...(fm.item_meta as Record<string, SubjectCollectionItemMeta>) }
        : {};
    const prev = current[cleanKey] ?? {};
    const merged: SubjectCollectionItemMeta = { ...prev, ...patch };
    if (!merged.due) delete merged.due;
    if (!merged.icon) delete merged.icon;
    if (!merged.color) delete merged.color;
    current[cleanKey] = merged;
    fm.item_meta = current;
  });
}

function sanitizeFileSegment(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function createLessonNoteInVault(
  app: App,
  meta: SubjectNoteMetadata,
  payload: NewLessonPayload,
  todayISO: string,
): Promise<string | null> {
  const cleanFolder = meta.lessonFolder.trim().replace(/^\/+|\/+$/g, '');
  if (!cleanFolder) {
    return 'No lesson_folder configured in frontmatter.';
  }

  const safeTopic = sanitizeFileSegment(payload.topic);
  if (!safeTopic) {
    return 'Please enter a lesson topic.';
  }

  const unitNum = Math.max(1, Math.round(Number(payload.unit) || 1));
  const subUnitStr = String(payload.subUnit ?? '1').trim() || '1';
  const baseName = `Unit ${unitNum}.${subUnitStr} - ${safeTopic}`;
  const fullPath = `${cleanFolder}/${baseName}.md`;

  if (app.vault.getAbstractFileByPath(fullPath)) {
    return `A note named "${baseName}" already exists in this folder.`;
  }

  await ensureFolderExists(app, cleanFolder);
  const folderObj = app.vault.getAbstractFileByPath(cleanFolder);
  if (!(folderObj instanceof TFolder)) {
    return `Could not resolve folder "${cleanFolder}".`;
  }

  const templaterApi = (
    app as unknown as {
      plugins?: {
        plugins?: Record<
          string,
          {
            templater?: {
              create_new_note_from_template?: (
                template: TFile,
                folder: TFolder,
                filename: string,
                openNewNote?: boolean,
              ) => Promise<TFile | undefined>;
            };
          }
        >;
      };
    }
  ).plugins?.plugins?.['templater-obsidian']?.templater;

  let templateFile: TFile | null = null;
  if (templaterApi?.create_new_note_from_template) {
    const preferred = meta.lessonTemplate?.trim();
    if (preferred) {
      const candidate = app.vault.getAbstractFileByPath(preferred);
      if (candidate instanceof TFile) templateFile = candidate;
    }
    if (!templateFile) {
      const mdFiles = app.vault.getMarkdownFiles();
      templateFile =
        mdFiles.find((f) => /lesson template/i.test(f.basename)) ?? null;
    }
  }

  let created: TFile | null = null;

  const termVal = meta.term === 'all' ? 'final' : meta.term || 'final';
  const ankiVal = meta.ankiDefault ? 'todo' : 'na';
  const subUnitVal: string | number = /^\d+$/.test(subUnitStr) ? Number(subUnitStr) : subUnitStr;

  if (templaterApi?.create_new_note_from_template && templateFile) {
    window.__sjNewLesson = {
      course_number: meta.courseNumber,
      unit: unitNum,
      sub_unit: subUnitStr,
      topic: payload.topic.trim(),
      semester: meta.semester,
      year: meta.year,
      term: termVal,
      anki: ankiVal,
    };
    try {
      const res = await templaterApi.create_new_note_from_template(
        templateFile,
        folderObj,
        baseName,
        false,
      );
      if (res instanceof TFile) {
        created = res;
      } else {
        const lookup = app.vault.getAbstractFileByPath(fullPath);
        if (lookup instanceof TFile) created = lookup;
      }
    } catch {
      created = null;
    } finally {
      delete window.__sjNewLesson;
    }
  }

  const subUnitYaml = /^\d+$/.test(subUnitStr) ? subUnitStr : `"${subUnitStr.replace(/"/g, '\\"')}"`;
  const escapedTopic = payload.topic.trim().replace(/"/g, '\\"');
  const cleanStub = `---
type: lesson
cssclasses:
  - lesson-page
course_number: "${meta.courseNumber}"
unit: ${unitNum}
sub_unit: ${subUnitYaml}
topic: "${escapedTopic}"
date: ${todayISO}
status: not-started
semester: ${meta.semester ?? 1}
year: ${meta.year ?? 1}
term: ${termVal}
quiz: 
quiz_name: 
quiz_score: 
quiz_total: 
confidence: 
anki: ${ankiVal}
tags:
  - lesson
---

\`\`\`lesson
\`\`\`

`;

  if (!created) {
    created = await app.vault.create(fullPath, cleanStub);
  } else {
    const existingContent = await app.vault.read(created);
    if (/^\s*<%/.test(existingContent) || !existingContent.startsWith('---')) {
      // Repair files created from older templates that had Templater tags above frontmatter
      await app.vault.modify(created, cleanStub);
    } else {
      await app.fileManager.processFrontMatter(created, (fm) => {
        fm.type = 'lesson';
        fm.cssclasses = ['lesson-page'];
        fm.course_number = meta.courseNumber;
        fm.unit = unitNum;
        fm.sub_unit = subUnitVal;
        fm.topic = payload.topic.trim();
        if (!fm.date) fm.date = todayISO;
        if (!fm.status) fm.status = 'not-started';
        if (meta.semester !== undefined) fm.semester = meta.semester;
        if (meta.year !== undefined) fm.year = meta.year;
        fm.term = termVal;
        if (!fm.anki) fm.anki = ankiVal;
        if (!Array.isArray(fm.tags) || fm.tags.length === 0) fm.tags = ['lesson'];
      });
    }
  }

  await app.workspace.getLeaf(false).openFile(created);
  return null;
}

export async function createProjectNoteInVault(
  app: App,
  subjectNotePath: string,
  courseNumber: string,
  name: string,
): Promise<TFile> {
  const safeName = sanitizeFileSegment(name);
  if (!safeName) {
    throw new Error('Please enter a project name.');
  }
  const subjectFile = app.vault.getAbstractFileByPath(subjectNotePath);
  const parentPath = subjectFile instanceof TFile ? subjectFile.parent?.path ?? '' : '';
  const targetPath = parentPath ? `${parentPath}/${safeName}.md` : `${safeName}.md`;

  const existing = app.vault.getAbstractFileByPath(targetPath);
  if (existing instanceof TFile) {
    return existing;
  }

  if (parentPath) {
    await ensureFolderExists(app, parentPath);
  }

  const stub = `---
type: project
course_number: ${courseNumber}
category: ${courseNumber}
status: not-started
tags:
  - project
---

# ${name.trim()}

`;
  return app.vault.create(targetPath, stub);
}

export async function createActivityNoteInVault(
  app: App,
  subjectNotePath: string,
  courseNumber: string,
  name: string,
): Promise<TFile> {
  const safeName = sanitizeFileSegment(name);
  if (!safeName) {
    throw new Error('Please enter an activity name.');
  }
  const subjectFile = app.vault.getAbstractFileByPath(subjectNotePath);
  const parentPath = subjectFile instanceof TFile ? subjectFile.parent?.path ?? '' : '';
  const targetPath = parentPath ? `${parentPath}/${safeName}.md` : `${safeName}.md`;

  const existing = app.vault.getAbstractFileByPath(targetPath);
  if (existing instanceof TFile) {
    return existing;
  }

  if (parentPath) {
    await ensureFolderExists(app, parentPath);
  }

  const stub = `---
type: activity
course_number: ${courseNumber}
tags:
  - activity
---

# ${name.trim()}

`;
  return app.vault.create(targetPath, stub);
}

export async function updateDeckIconInVault(
  app: App,
  path: string,
  icon: DeckIconName,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    fm.icon = icon;
  });
}

export async function openNoteInVault(
  app: App,
  notePath: string,
  newLeaf = false,
): Promise<void> {
  const clean = notePath.trim();
  if (!clean) return;
  await app.workspace.openLinkText(clean, '', newLeaf);
}

async function ensureFolderExists(app: App, folderPath: string): Promise<void> {
  const parts = folderPath.split('/').filter(Boolean);
  let acc = '';
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part;
    const existing = app.vault.getAbstractFileByPath(acc);
    if (!existing) {
      await app.vault.createFolder(acc);
    } else if (!(existing instanceof TFolder)) {
      throw new Error(`${acc} exists and is not a folder`);
    }
  }
}

function resolveDailyTemplateFile(app: App, explicitTemplate?: string): TFile | null {
  const internalApp = app as unknown as {
    plugins?: {
      plugins?: Record<
        string,
        {
          settings?: { daily?: { template?: string } };
        }
      >;
    };
    internalPlugins?: {
      plugins?: Record<
        string,
        {
          instance?: { options?: { template?: string } };
        }
      >;
    };
  };

  const candidates = [
    explicitTemplate,
    internalApp.plugins?.plugins?.['periodic-notes']?.settings?.daily?.template,
    internalApp.internalPlugins?.plugins?.['daily-notes']?.instance?.options?.template,
  ];

  for (const raw of candidates) {
    const clean = typeof raw === 'string' ? raw.trim().replace(/^\/+/, '') : '';
    if (!clean) continue;
    const withExt = clean.toLowerCase().endsWith('.md') ? clean : `${clean}.md`;
    const direct = app.vault.getAbstractFileByPath(withExt);
    if (direct instanceof TFile) return direct;
    const linked = app.metadataCache.getFirstLinkpathDest(clean.replace(/\.md$/i, ''), '');
    if (linked instanceof TFile) return linked;
  }

  return null;
}

export async function openDailyNoteInVault(
  app: App,
  dailyNotesFolder: string,
  dateISO: string,
  todayISO: string,
  newLeaf = false,
  dailyNoteTemplate?: string,
): Promise<boolean> {
  const cleanFolder =
    dailyNotesFolder.trim().replace(/^\/+|\/+$/g, '') || '02 - Personal/Daily';
  const notePath = `${cleanFolder}/${dateISO}.md`;
  const existing = app.vault.getAbstractFileByPath(notePath);
  if (existing instanceof TFile) {
    await app.workspace.openLinkText(notePath, '', newLeaf);
    return false;
  }

  if (dateISO > todayISO) {
    new Notice(`Pocket Arcade: Future daily note (${dateISO}) cannot be auto-created.`);
    return false;
  }

  await ensureFolderExists(app, cleanFolder);
  const tpl = resolveDailyTemplateFile(app, dailyNoteTemplate);

  const internalApp = app as unknown as {
    plugins?: {
      plugins?: Record<
        string,
        {
          templater?: {
            create_new_note_from_template?: (
              template: TFile,
              folder: TFolder | string,
              filename: string,
              openNewNote: boolean,
            ) => Promise<TFile | undefined>;
          };
        }
      >;
    };
    internalPlugins?: {
      plugins?: Record<
        string,
        {
          instance?: {
            insertTemplate?: (template: TFile) => Promise<void>;
          };
        }
      >;
    };
  };

  const templater = internalApp.plugins?.plugins?.['templater-obsidian']?.templater;
  if (tpl && templater?.create_new_note_from_template) {
    try {
      const folderObj = app.vault.getAbstractFileByPath(cleanFolder);
      const created = await templater.create_new_note_from_template(
        tpl,
        folderObj instanceof TFolder ? folderObj : cleanFolder,
        dateISO,
        false,
      );
      if (created instanceof TFile) {
        await app.workspace.getLeaf(newLeaf).openFile(created);
        return true;
      }
      const fallbackExisting = app.vault.getAbstractFileByPath(notePath);
      if (fallbackExisting instanceof TFile) {
        await app.workspace.getLeaf(newLeaf).openFile(fallbackExisting);
        return true;
      }
    } catch {
      // Fall through to standard creation + template fallback
    }
  }

  if (tpl) {
    const coreTemplates = internalApp.internalPlugins?.plugins?.['templates']?.instance;
    if (coreTemplates?.insertTemplate) {
      const created = await app.vault.create(notePath, '');
      await app.workspace.getLeaf(newLeaf).openFile(created);
      try {
        await coreTemplates.insertTemplate(tpl);
      } catch {
        const rawTpl = await app.vault.read(tpl);
        await app.vault.modify(created, rawTpl);
      }
      return true;
    }
    const rawTpl = await app.vault.read(tpl);
    const created = await app.vault.create(notePath, rawTpl);
    await app.workspace.getLeaf(newLeaf).openFile(created);
    return true;
  }

  const stub = `---\ntype: daily\ndate: ${dateISO}\n---\n\n# ${dateISO}\n\n`;
  const created = await app.vault.create(notePath, stub);
  await app.workspace.getLeaf(newLeaf).openFile(created);
  return true;
}

export async function openOrCreateBudgetNoteInVault(
  app: App,
  notePath: string,
  newLeaf = false,
): Promise<void> {
  const clean = notePath.trim().replace(/^\/+/, '') || '00 - Hub/Budget.md';
  const existing = app.vault.getAbstractFileByPath(clean);
  if (existing instanceof TFile) {
    await app.workspace.openLinkText(clean, '', newLeaf);
    return;
  }

  const slashIdx = clean.lastIndexOf('/');
  if (slashIdx > 0) {
    await ensureFolderExists(app, clean.slice(0, slashIdx));
  }
  const created = await app.vault.create(clean, buildBudgetHubNoteTemplateMarkdown());
  await app.workspace.getLeaf(newLeaf).openFile(created);
}

export async function updateBudgetHubNotePropsInVault(
  app: App,
  notePath: string,
  patch: Partial<BudgetHubNoteSettings>,
  baseBalanceFile?: TFile | null,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(notePath);
  if (abstract instanceof TFile) {
    await app.fileManager.processFrontMatter(abstract, (fm) => {
      if (patch.dailyFolder !== undefined) fm.daily_folder = patch.dailyFolder;
      if (patch.currency !== undefined) fm.currency = patch.currency;
      if (patch.locale !== undefined) fm.locale = patch.locale;
      if (patch.weeklyBudget !== undefined) fm.weekly_budget = patch.weeklyBudget;
      if (patch.historyDays !== undefined) fm.history_days = patch.historyDays;
      if (patch.weekStart !== undefined) fm.week_start = patch.weekStart;
      if (patch.spentHeading !== undefined) fm.spent_heading = patch.spentHeading;
      if (patch.receivedHeading !== undefined) fm.received_heading = patch.receivedHeading;
      if (patch.categories !== undefined) fm.categories = patch.categories;
      if (patch.incomeSources !== undefined) fm.income_sources = patch.incomeSources;
      if (patch.baseBalancePath !== undefined) fm.base_balance_note = patch.baseBalancePath;
      if (patch.shell !== undefined) fm.shell = patch.shell;
      if (patch.scanlines !== undefined) fm.scanlines = patch.scanlines;
    });
  }

  if (patch.startingBalance !== undefined || patch.startingDate !== undefined) {
    let targetFile: TFile | null = baseBalanceFile ?? null;
    const cleanBasePath = (patch.baseBalancePath || '02 - Personal/Base Balance.md')
      .trim()
      .replace(/^\/+/, '');
    if (!targetFile && cleanBasePath) {
      const candidate = app.vault.getAbstractFileByPath(cleanBasePath);
      if (candidate instanceof TFile) targetFile = candidate;
    }

    if (targetFile) {
      await app.fileManager.processFrontMatter(targetFile, (fm) => {
        if (patch.startingBalance !== undefined) {
          if (patch.startingBalance === null) delete fm.starting_balance;
          else fm.starting_balance = patch.startingBalance;
        }
        if (patch.startingDate !== undefined) {
          if (!patch.startingDate) delete fm.starting_date;
          else fm.starting_date = patch.startingDate;
        }
      });
    } else if (cleanBasePath) {
      const slashIdx = cleanBasePath.lastIndexOf('/');
      if (slashIdx > 0) {
        await ensureFolderExists(app, cleanBasePath.slice(0, slashIdx));
      }
      const lines = ['---'];
      if (patch.startingBalance !== undefined && patch.startingBalance !== null) {
        lines.push(`starting_balance: ${patch.startingBalance}`);
      }
      if (patch.startingDate) {
        lines.push(`starting_date: ${patch.startingDate}`);
      }
      lines.push('---', '', '# Base Balance', '');
      await app.vault.create(cleanBasePath, lines.join('\n'));
    }
  }
}

async function ensureOrCreateDailyNoteSilently(
  app: App,
  dailyNotesFolder: string,
  dateISO: string,
  dailyNoteTemplate?: string,
  spentHeading = 'Spent',
  receivedHeading = 'Received',
): Promise<TFile> {
  const cleanFolder =
    dailyNotesFolder.trim().replace(/^\/+|\/+$/g, '') || '02 - Personal/Daily';
  const notePath = `${cleanFolder}/${dateISO}.md`;
  const existing = app.vault.getAbstractFileByPath(notePath);
  if (existing instanceof TFile) {
    return existing;
  }

  await ensureFolderExists(app, cleanFolder);
  const tpl = resolveDailyTemplateFile(app, dailyNoteTemplate);

  const internalApp = app as unknown as {
    plugins?: {
      plugins?: Record<
        string,
        {
          templater?: {
            create_new_note_from_template?: (
              template: TFile,
              folder: TFolder | string,
              filename: string,
              openNewNote: boolean,
            ) => Promise<TFile | undefined>;
          };
        }
      >;
    };
  };

  const templater = internalApp.plugins?.plugins?.['templater-obsidian']?.templater;
  if (tpl && templater?.create_new_note_from_template) {
    try {
      const folderObj = app.vault.getAbstractFileByPath(cleanFolder);
      const created = await templater.create_new_note_from_template(
        tpl,
        folderObj instanceof TFolder ? folderObj : cleanFolder,
        dateISO,
        false,
      );
      if (created instanceof TFile) return created;
      const fallback = app.vault.getAbstractFileByPath(notePath);
      if (fallback instanceof TFile) return fallback;
    } catch {
      // Fall through to stub creation
    }
  }

  if (tpl) {
    try {
      const rawTpl = await app.vault.read(tpl);
      if (!rawTpl.includes('<%')) {
        return await app.vault.create(notePath, rawTpl);
      }
    } catch {
      // Fall through to clean stub
    }
  }

  const stub = `---
type: daily
date: ${dateISO}
---

# ${dateISO}

## ${spentHeading}

## ${receivedHeading}
`;
  return app.vault.create(notePath, stub);
}

export async function logBudgetEntryToDailyNoteInVault(
  app: App,
  dailyNotesFolder: string,
  dailyNoteTemplate: string | undefined,
  noteSettings: BudgetHubNoteSettings,
  payload: NewBudgetEntryPayload,
): Promise<TFile | null> {
  const folder = noteSettings.dailyFolder || dailyNotesFolder || '02 - Personal/Daily';
  const file = await ensureOrCreateDailyNoteSilently(
    app,
    folder,
    payload.day,
    dailyNoteTemplate,
    noteSettings.spentHeading,
    noteSettings.receivedHeading,
  );
  const line = formatBudgetDailyLine(payload);
  const heading =
    payload.kind === 'spend' ? noteSettings.spentHeading : noteSettings.receivedHeading;

  await app.vault.process(file, (content) =>
    insertBudgetLineUnderHeading(content, heading, line, '##'),
  );
  return file;
}

function findMatchingBudgetLineIndex(lines: string[], entry: BudgetEntry): number {
  if (entry.line !== undefined && entry.line >= 0 && entry.line < lines.length) {
    const parsed = parseBudgetLine(lines[entry.line], entry.day, entry.path, entry.line);
    if (
      parsed &&
      parsed.kind === entry.kind &&
      Math.abs(parsed.amount - entry.amount) < 0.001
    ) {
      return entry.line;
    }
  }
  return lines.findIndex((raw, idx) => {
    const parsed = parseBudgetLine(raw, entry.day, entry.path, idx);
    return (
      parsed !== null &&
      parsed.kind === entry.kind &&
      Math.abs(parsed.amount - entry.amount) < 0.001 &&
      parsed.item.toLowerCase() === entry.item.toLowerCase()
    );
  });
}

export async function deleteBudgetEntryInVault(
  app: App,
  entry: BudgetEntry,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(entry.path);
  if (!(abstract instanceof TFile)) {
    new Notice(`Pocket Arcade: Daily note not found (${entry.path})`);
    return;
  }

  await app.vault.process(abstract, (content) => {
    const useCRLF = content.includes('\r\n');
    const lines = content.split(/\r?\n/);
    const idx = findMatchingBudgetLineIndex(lines, entry);
    if (idx < 0) return content;
    lines.splice(idx, 1);
    return lines.join(useCRLF ? '\r\n' : '\n');
  });
}

export async function updateBudgetEntryInVault(
  app: App,
  entry: BudgetEntry,
  patch: BudgetEntryPatch,
  noteSettings: BudgetHubNoteSettings,
  dailyNoteTemplate?: string,
): Promise<void> {
  const nextKind = patch.kind ?? entry.kind;
  const nextDay = patch.day ?? entry.day;
  const nextItem = patch.item !== undefined ? patch.item : entry.item;
  const nextAmount = patch.amount !== undefined ? patch.amount : entry.amount;
  const nextTag =
    patch.tag !== undefined
      ? patch.tag
      : nextKind === 'spend'
        ? entry.category || entry.source || 'Other'
        : entry.source || entry.category || 'Other';

  const nextLine = formatBudgetDailyLine({
    kind: nextKind,
    item: nextItem,
    amount: nextAmount,
    tag: nextTag,
  });

  if (nextDay === entry.day && nextKind === entry.kind) {
    const abstract = app.vault.getAbstractFileByPath(entry.path);
    if (abstract instanceof TFile) {
      let replaced = false;
      await app.vault.process(abstract, (content) => {
        const useCRLF = content.includes('\r\n');
        const lines = content.split(/\r?\n/);
        const idx = findMatchingBudgetLineIndex(lines, entry);
        if (idx < 0) return content;
        lines[idx] = nextLine;
        replaced = true;
        return lines.join(useCRLF ? '\r\n' : '\n');
      });
      if (replaced) return;
    }
  }

  await deleteBudgetEntryInVault(app, entry);
  await logBudgetEntryToDailyNoteInVault(
    app,
    noteSettings.dailyFolder,
    dailyNoteTemplate,
    noteSettings,
    {
      kind: nextKind,
      item: nextItem,
      amount: nextAmount,
      tag: nextTag,
      day: nextDay,
    },
  );
}

export async function updateDailyNotePropertyInVault(
  app: App,
  filePath: string,
  key:
    | 'day_type'
    | 'mood'
    | 'energy'
    | 'weather'
    | 'location'
    | 'sleep_hours'
    | 'event'
    | 'image',
  value: string | number | null,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(filePath);
  if (!(abstract instanceof TFile)) {
    new Notice(`Pocket Arcade: Daily note not found (${filePath})`);
    return;
  }

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (value === null || (typeof value === 'string' && value.trim() === '')) {
      delete fm[key];
      return;
    }
    if (key === 'sleep_hours') {
      const n = Number(value);
      if (Number.isFinite(n)) {
        fm.sleep_hours = Math.max(0, Math.min(24, Math.round(n * 10) / 10));
      }
      return;
    }
    fm[key] = typeof value === 'string' ? value.trim() : value;
  });
}

