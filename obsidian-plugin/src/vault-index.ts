import { App, TFile } from 'obsidian';
import {
  ArcadeProject,
  ArcadeState,
  DeckHue,
  LessonNote,
  SubjectDeck,
  TaskPriority,
  VaultTask,
  addDaysISO,
  getWeekRail,
  iso,
} from '@/src/lib/arcade';
import { normalizeExamPlans, normalizeLessonStatus, parseDualConfidence } from '@/src/lib/subject-note';
import {
  extractInlineProject,
  normalizeProjectStatus,
  normalizeTaskPriority,
} from '@/src/lib/tasks-hub';
import {
  HOBBY_CATEGORY_MAP,
  HobbyEntry,
  HobbyMovieKind,
  HobbyMusicFormat,
  normalizeHobbyCategory,
  normalizeHobbyRating,
  normalizeHobbyStatus,
} from '@/src/lib/hobby-hub';
import {
  BudgetEntry,
  BudgetHubNoteSettings,
  DEFAULT_BUDGET_HUB_SETTINGS,
  computeWalletBreakdown,
  normalizeBudgetHubSettings,
  parseBudgetLine,
} from '@/src/lib/budget-hub';
import {
  DEFAULT_DAILY_CHECKIN,
  DailyContextData,
  DailyNoteItem,
} from '@/src/lib/daily-note';
import { VaultHealthReport } from '@/src/lib/vault-bridge';
import { loadVaultIconResolver } from './iconize';
import { HubPluginSettings } from './types';

export interface IndexedVaultResult {
  state: ArcadeState;
  health: VaultHealthReport;
  taskLineMap: Map<string, { path: string; line: number }>;
  lessonPathMap: Map<string, string>;
}

const HUE_CYCLE: DeckHue[] = ['teal', 'green', 'terra', 'violet'];

function mapHue(raw: unknown, index: number): DeckHue {
  if (typeof raw === 'string') {
    const c = raw.toLowerCase();
    if (c === 'teal' || c === 'cyan' || c === 'blue') return 'teal';
    if (c === 'green' || c === 'emerald') return 'green';
    if (c === 'terra' || c === 'orange' || c === 'amber' || c === 'rose') return 'terra';
    if (c === 'violet' || c === 'purple' || c === 'indigo') return 'violet';
  }
  return HUE_CYCLE[index % HUE_CYCLE.length];
}

function inFolders(filePath: string, folders: string[]): boolean {
  if (!folders || folders.length === 0) return true;
  return folders.some((folder) => {
    const clean = folder.trim().replace(/^\/+|\/+$/g, '');
    return clean === '' || filePath.startsWith(`${clean}/`) || filePath === clean;
  });
}

function normalizeDate(raw: unknown): string | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'string') {
    const match = raw.match(/\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : undefined;
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return iso(raw);
  }
  if (typeof raw === 'object' && raw !== null && 'toISODate' in raw) {
    const fn = (raw as { toISODate?: () => string }).toISODate;
    if (typeof fn === 'function') return fn() || undefined;
  }
  return undefined;
}

function parseTaskLine(
  rawLine: string,
  filePath: string,
  lineNumber: number,
  decks: SubjectDeck[],
  defaultProject?: { name: string; subjectId?: string },
): { task: VaultTask; mapped: boolean } | null {
  const match = rawLine.match(/^\s*[-*+]\s+\[([ xX\/\-])\]\s+(.+)$/);
  if (!match) return null;

  const marker = match[1].toLowerCase();
  const done = marker === 'x';
  const inProgress = marker === '/';
  let body = match[2];

  const dueMatch = body.match(/📅\s*(\d{4}-\d{2}-\d{2})/);
  const schedMatch = body.match(/[⏳🛫]\s*(\d{4}-\d{2}-\d{2})/);
  const createdMatch = body.match(/➕\s*(\d{4}-\d{2}-\d{2})/);
  const timeMatch = body.match(/⏰\s*([0-9:AaPpMm\-\s]+?)(?=\s+[➕📅⏳🛫✅⏫🔼🔽#[\(]|$)/);
  const doneEmojiMatch = body.match(/✅\s*(\d{4}-\d{2}-\d{2})/);
  const doneInlineMatch = body.match(/\[\s*completion\s*::\s*(\d{4}-\d{2}-\d{2})\s*\]/i);
  const prioInlineMatch = body.match(/\[\s*priority\s*::\s*([^\]]+)\]/i);
  let priority: TaskPriority | undefined = prioInlineMatch
    ? normalizeTaskPriority(prioInlineMatch[1])
    : undefined;
  if (!priority) {
    if (body.includes('⏫')) priority = 'high';
    else if (body.includes('🔼')) priority = 'medium';
    else if (body.includes('🔽')) priority = 'low';
  }

  const tagMatches = body.match(/#[A-Za-z0-9_/-]+/g) ?? [];
  const { project: inlineProject, strippedLine } = extractInlineProject(body);

  body = strippedLine
    .replace(/\[\s*completion\s*::\s*[^\]]+\]/gi, '')
    .replace(/\[\s*priority\s*::\s*[^\]]+\]/gi, '')
    .replace(/⏰\s*[0-9:AaPpMm\-\s]+(?=\s|$)/g, '')
    .replace(/[📅⏳➕✅🛫🔁]\s*\d{4}-\d{2}-\d{2}/g, '')
    .replace(/[⏫🔼🔽]/g, '')
    .replace(/#[A-Za-z0-9_/-]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!body) return null;

  const normalizedTags = tagMatches.map((t) => t.toLowerCase());
  const matchedDeck =
    decks.find((d) => normalizedTags.includes(`#${d.taskTag.toLowerCase()}`)) ??
    (defaultProject?.subjectId ? decks.find((d) => d.id === defaultProject.subjectId) : undefined);

  return {
    task: {
      id: `${filePath}::${lineNumber}`,
      title: body,
      due: dueMatch?.[1],
      scheduled: schedMatch?.[1],
      time: timeMatch?.[1]?.trim() || undefined,
      createdDate: createdMatch?.[1],
      priority,
      done,
      inProgress: inProgress || undefined,
      doneDate: doneEmojiMatch?.[1] ?? doneInlineMatch?.[1],
      subjectId: matchedDeck?.id,
      project: inlineProject ?? defaultProject?.name,
      tags: normalizedTags,
      path: filePath,
      line: lineNumber,
    } as VaultTask & { line: number },
    mapped: Boolean(matchedDeck),
  };
}

function extractProjectOverview(content: string): string | undefined {
  const withoutFm = content.replace(/^---[\s\S]*?---\s*/, '');
  const lines = withoutFm.split(/\r?\n/);
  const picked: string[] = [];
  for (const raw of lines) {
    const t = raw.trim();
    if (!t) {
      if (picked.length > 0) break;
      continue;
    }
    if (
      t.startsWith('#') ||
      t.startsWith('```') ||
      t.startsWith('- [') ||
      t.startsWith('* [') ||
      t.startsWith('---')
    ) {
      if (picked.length > 0) break;
      continue;
    }
    picked.push(t);
    if (picked.join(' ').length >= 160) break;
  }
  const summary = picked.join(' ').trim();
  return summary ? summary.slice(0, 180) : undefined;
}

export async function indexVault(
  app: App,
  settings: HubPluginSettings,
  todayISO: string,
): Promise<IndexedVaultResult> {
  const start = performance.now();
  const errors: string[] = [];
  const missingProperties: string[] = [];
  const taskLineMap = new Map<string, { path: string; line: number }>();
  const lessonPathMap = new Map<string, string>();

  const pluginsRegistry = (app as unknown as {
    plugins?: { plugins?: Record<string, Record<string, unknown>> };
  }).plugins?.plugins;

  const hasTasksPlugin = Boolean(pluginsRegistry?.['obsidian-tasks-plugin']?.apiV1);
  const dataviewPlugin = pluginsRegistry?.['dataview'] as
    | { api?: { pages?: (query?: string) => { values?: unknown[] } } }
    | undefined;

  const iconResolver = await loadVaultIconResolver(app, {
    readIconize: settings.readIconizeIcons,
    readNotebookNavigator: settings.readNotebookNavigatorIcons,
  });

  const files = app.vault.getMarkdownFiles();
  const decks: SubjectDeck[] = [];
  const lessons: LessonNote[] = [];
  const projects: ArcadeProject[] = [];
  const editedDates = new Set<string>();

  for (const file of files) {
    const cache = app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter;
    if (!fm) continue;

    if (fm.type === 'subject' && inFolders(file.path, settings.subjectFolders)) {
      const code = String(fm.course_number ?? file.basename).trim();
      const id = code.toLowerCase().replace(/[^a-z0-9]+/g, '');
      const taskTag = String(fm.task_tag ?? id).replace(/^#/, '').trim();

      if (!fm.task_tag) {
        missingProperties.push(`${file.basename}: missing task_tag`);
      }

      const resolvedIcon = iconResolver.resolveForPath(file.path, {
        frontmatterIcon: fm.icon,
        allowParentFolderFallback: true,
        fallback: 'book-open',
      });

      decks.push({
        id,
        code,
        title: String(fm.course_title ?? file.basename),
        taskTag,
        hue: mapHue(fm.color, decks.length),
        color: fm.color ? String(fm.color).trim() : undefined,
        year: fm.year !== null && fm.year !== undefined && fm.year !== '' ? fm.year : undefined,
        semester:
          fm.semester !== null && fm.semester !== undefined && fm.semester !== ''
            ? fm.semester
            : undefined,
        units: fm.units !== null && fm.units !== undefined && fm.units !== '' ? fm.units : undefined,
        instructor: fm.instructor ? String(fm.instructor).trim() : undefined,
        room: fm.room ? String(fm.room).trim() : undefined,
        term: fm.term ? String(fm.term).trim().toLowerCase() : undefined,
        lessonFolder: fm.lesson_folder ? String(fm.lesson_folder).trim() : undefined,
        showScores: fm.show_scores === false ? false : true,
        anki: fm.anki === false ? false : true,
        term1: fm.term_1 !== null && fm.term_1 !== undefined && fm.term_1 !== '' ? String(fm.term_1) : undefined,
        term2: fm.term_2 !== null && fm.term_2 !== undefined && fm.term_2 !== '' ? String(fm.term_2) : undefined,
        gbaShell: fm.gba_shell ? String(fm.gba_shell).trim() : undefined,
        examPlans: fm.exam_plans ? normalizeExamPlans(fm.exam_plans) : undefined,
        icon: resolvedIcon.value,
        iconColor: resolvedIcon.color,
        notePath: file.path,
      });
    }
  }

  for (const file of files) {
    const cache = app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter;
    if (!fm || fm.type !== 'lesson') continue;
    if (!inFolders(file.path, settings.lessonFolders)) continue;

    const courseNumber = String(fm.course_number ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
    const matchedDeck = decks.find(
      (d) => d.id === courseNumber || file.path.toLowerCase().includes(d.id),
    );
    if (!matchedDeck) {
      missingProperties.push(`${file.basename}: unlinked course_number`);
      continue;
    }

    const mtimeISO = iso(new Date(file.stat.mtime));
    editedDates.add(mtimeISO);

    const status = normalizeLessonStatus(fm.status);
    const { level: confidence, format: confidenceFormat } = parseDualConfidence(fm.confidence);

    const lessonId = file.path;
    lessonPathMap.set(lessonId, file.path);

    const resolvedLessonIcon = iconResolver.resolveForPath(file.path, {
      frontmatterIcon: fm.icon,
      allowParentFolderFallback: false,
      fallback: '',
    });

    lessons.push({
      id: lessonId,
      subjectId: matchedDeck.id,
      unit: Number(fm.unit ?? 1) || 1,
      subUnit: fm.sub_unit != null ? String(fm.sub_unit) : undefined,
      year:
        fm.year !== null && fm.year !== undefined && fm.year !== ''
          ? fm.year
          : matchedDeck.year,
      semester:
        fm.semester !== null && fm.semester !== undefined && fm.semester !== ''
          ? fm.semester
          : matchedDeck.semester,
      term: fm.term ? String(fm.term).trim().toLowerCase() : matchedDeck.term,
      topic: String(fm.topic ?? file.basename),
      status,
      icon: resolvedLessonIcon.source !== 'fallback' ? resolvedLessonIcon.value : undefined,
      iconColor: resolvedLessonIcon.color,
      quizDate: normalizeDate(fm.quiz),
      confidence,
      confidenceFormat,
      createdISO: new Date(file.stat.ctime).toISOString(),
      lastEditedISO: new Date(file.stat.mtime).toISOString(),
      notePath: file.path,
    });
  }

  const projectByPath = new Map<string, ArcadeProject>();
  for (const file of files) {
    const cache = app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter;
    if (!fm || fm.type !== 'project') continue;
    const courseKey = String(fm.course_number ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
    const matchedDeck = decks.find((d) => d.id === courseKey);
    const categoryRaw = fm.category ? String(fm.category).trim() : matchedDeck?.code;
    let overview: string | undefined = fm.overview ? String(fm.overview).trim() : undefined;
    if (!overview) {
      try {
        const rawText = await app.vault.cachedRead(file);
        overview = extractProjectOverview(rawText);
      } catch {
        // Ignore preview read errors
      }
    }
    const proj: ArcadeProject = {
      id: file.path,
      name: String(fm.title ?? file.basename).trim() || file.basename,
      path: file.path,
      subjectId: matchedDeck?.id,
      category: categoryRaw || undefined,
      status: normalizeProjectStatus(fm.status),
      start: normalizeDate(fm.start),
      due: normalizeDate(fm.due),
      priority: normalizeTaskPriority(fm.priority),
      related: normalizeStringList(fm.related),
      overview,
      updatedISO: new Date(file.stat.mtime).toISOString(),
    };
    projects.push(proj);
    projectByPath.set(file.path, proj);
  }

  const tasks: VaultTask[] = [];
  const seenKeys = new Set<string>();
  let unmappedTaskCount = 0;

  for (const file of files) {
    const matchedProj = projectByPath.get(file.path);
    if (!matchedProj && !inFolders(file.path, settings.taskFolders)) continue;
    const cache = app.metadataCache.getFileCache(file);
    const listItems = cache?.listItems;
    if (!listItems || !listItems.some((li) => li.task !== undefined)) continue;

    try {
      const content = await app.vault.cachedRead(file);
      const lines = content.split(/\r?\n/);
      for (const item of listItems) {
        if (item.task === undefined) continue;
        const lineIdx = item.position.start.line;
        const rawLine = lines[lineIdx];
        if (!rawLine) continue;

        const parsed = parseTaskLine(
          rawLine,
          file.path,
          lineIdx,
          decks,
          matchedProj ? { name: matchedProj.name, subjectId: matchedProj.subjectId } : undefined,
        );
        if (!parsed) continue;

        const key = `${file.path}::${lineIdx}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        if (!parsed.mapped) unmappedTaskCount++;
        taskLineMap.set(parsed.task.id, { path: file.path, line: lineIdx });
        tasks.push(parsed.task);
      }
    } catch (err) {
      errors.push(`Task read failed (${file.path}): ${String(err)}`);
    }
  }

  if (settings.useDataviewFallback && dataviewPlugin?.api?.pages) {
    try {
      const dvPages = dataviewPlugin.api.pages();
      const pageList = Array.isArray(dvPages?.values) ? dvPages.values : [];
      for (const p of pageList as Array<{ file?: { path?: string; tasks?: { values?: unknown[] } } }>) {
        const pPath = p.file?.path;
        if (!pPath || !inFolders(pPath, settings.taskFolders)) continue;
        const dvTasks = Array.isArray(p.file?.tasks?.values) ? p.file!.tasks!.values : [];
        for (const t of dvTasks as Array<{ line?: number; text?: string; completed?: boolean }>) {
          if (typeof t.line !== 'number' || typeof t.text !== 'string') continue;
          const key = `${pPath}::${t.line}`;
          if (seenKeys.has(key)) continue;
          const syntheticLine = `- [${t.completed ? 'x' : ' '}] ${t.text}`;
          const parsed = parseTaskLine(syntheticLine, pPath, t.line, decks);
          if (!parsed) continue;
          seenKeys.add(key);
          if (!parsed.mapped) unmappedTaskCount++;
          taskLineMap.set(parsed.task.id, { path: pPath, line: t.line });
          tasks.push(parsed.task);
        }
      }
    } catch (err) {
      errors.push(`Dataview query skipped: ${String(err)}`);
    }
  }

  // Check Daily Notes for the current M-S week rail
  const dailyFolder =
    (settings.dailyNotesFolder || '02 - Personal/Daily').trim().replace(/^\/+|\/+$/g, '') ||
    '02 - Personal/Daily';
  const weekRail = getWeekRail(todayISO);
  const dailyNotesExisting: string[] = [];
  for (const day of weekRail) {
    const dailyPath = `${dailyFolder}/${day.iso}.md`;
    const dailyFile = app.vault.getAbstractFileByPath(dailyPath);
    if (dailyFile instanceof TFile) {
      dailyNotesExisting.push(day.iso);
      editedDates.add(day.iso);
    }
  }

  // Compute streak: consecutive days edited up to today (today doesn't break until day ends)
  let streak = 0;
  let cursor = editedDates.has(todayISO) ? todayISO : addDaysISO(todayISO, -1);
  while (editedDates.has(cursor)) {
    streak++;
    cursor = addDaysISO(cursor, -1);
  }

  const weekSet = new Set(weekRail.map((d) => d.iso));
  const weekDaysActive = Array.from(editedDates).filter((d) => weekSet.has(d));

  // Determine latest created lesson note (fallback to study folders, then vault notes)
  const homeClean = settings.homeNotePath.trim().replace(/^\/+/, '');
  const sortedVaultNotes = [...files]
    .filter((f) => f.path !== homeClean)
    .sort((a, b) => b.stat.ctime - a.stat.ctime);

  const newestLesson = [...lessons].sort((a, b) =>
    (b.createdISO ?? b.lastEditedISO).localeCompare(a.createdISO ?? a.lastEditedISO),
  )[0];

  const newestStudyFile =
    sortedVaultNotes.find((f) => inFolders(f.path, settings.lessonFolders)) ??
    sortedVaultNotes.find((f) => inFolders(f.path, settings.subjectFolders)) ??
    sortedVaultNotes[0];

  let continueLesson: ArcadeState['lesson'];
  if (newestLesson) {
    const matchedDeck = decks.find((d) => d.id === newestLesson.subjectId);
    const deckLessons = lessons.filter((l) => l.subjectId === newestLesson.subjectId);
    const doneLessons = deckLessons.filter((l) => l.status === 'done').length;
    continueLesson = {
      subjectId: newestLesson.subjectId,
      subjectCode: matchedDeck?.code,
      title: newestLesson.topic,
      notePath: newestLesson.notePath,
      createdISO: newestLesson.createdISO ?? newestLesson.lastEditedISO,
      lastEditedISO: newestLesson.lastEditedISO,
      step: deckLessons.length > 0 ? doneLessons : settings.continueStep,
      total: deckLessons.length > 0 ? deckLessons.length : settings.continueTotal,
    };
  } else if (newestStudyFile) {
    const cache = app.metadataCache.getFileCache(newestStudyFile);
    const fm = cache?.frontmatter;
    const matchedLesson = lessons.find((l) => l.notePath === newestStudyFile.path);
    const courseKey = String(fm?.course_number ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '');
    const matchedDeck =
      decks.find((d) => d.id === matchedLesson?.subjectId) ??
      decks.find((d) => d.notePath === newestStudyFile.path) ??
      decks.find((d) => d.id === courseKey || newestStudyFile.path.toLowerCase().includes(d.id));

    const deckLessons = matchedDeck
      ? lessons.filter((l) => l.subjectId === matchedDeck.id)
      : [];
    const doneLessons = deckLessons.filter((l) => l.status === 'done').length;

    continueLesson = {
      subjectId: matchedDeck?.id ?? decks[0]?.id ?? 'hub',
      subjectCode: matchedDeck?.code,
      title: String(fm?.topic ?? fm?.course_title ?? newestStudyFile.basename),
      notePath: newestStudyFile.path,
      createdISO: new Date(newestStudyFile.stat.ctime).toISOString(),
      lastEditedISO: new Date(newestStudyFile.stat.mtime).toISOString(),
      step: deckLessons.length > 0 ? doneLessons : settings.continueStep,
      total: deckLessons.length > 0 ? deckLessons.length : settings.continueTotal,
    };
  } else {
    continueLesson = {
      subjectId: decks[0]?.id ?? 'hub',
      subjectCode: decks[0]?.code,
      title: settings.continueLessonTitle,
      notePath: decks[0]?.notePath,
      step: settings.continueStep,
      total: settings.continueTotal,
    };
  }

  // Resolve Iconize icons for bottom dock navigation targets
  const dockIcons: Record<string, string> = {};
  if (settings.dockLinks) {
    for (const [appId, rawTarget] of Object.entries(settings.dockLinks)) {
      if (!rawTarget || typeof rawTarget !== 'string') continue;
      const cleanTarget = rawTarget.trim().replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
      if (!cleanTarget) continue;
      const dest =
        app.metadataCache.getFirstLinkpathDest(cleanTarget, settings.homeNotePath || '') ??
        app.vault.getAbstractFileByPath(cleanTarget);
      const targetPath = dest?.path ?? cleanTarget;
      const isFolder = dest ? !(dest instanceof TFile) : !targetPath.endsWith('.md');
      const fmIcon =
        dest instanceof TFile ? app.metadataCache.getFileCache(dest)?.frontmatter?.icon : undefined;
      const resolved = iconResolver.resolveForPath(targetPath, {
        frontmatterIcon: fmIcon,
        isFolder,
        allowParentFolderFallback: false,
        fallback: '',
      });
      if (resolved.source !== 'fallback' && resolved.value) {
        dockIcons[appId] = resolved.value;
      }
    }
  }

  const durationMs = Math.max(1, Math.round(performance.now() - start));

  return {
    state: {
      settings: {
        player: settings.player || '01',
        haptics: settings.haptics,
        theme: settings.theme ?? 'auto',
        animationMode: settings.animationMode ?? 'full',
        fontMode: settings.fontMode ?? 'arcade',
        outlineMode: settings.outlineMode ?? 'full',
        subjectPageMargin: settings.subjectPageMargin ?? 'balanced',
        syncDeckColors: settings.syncDeckColors ?? true,
        showDock: settings.showDock ?? true,
        heroConfig: settings.heroConfig,
        hubPeriodFilter: settings.hubPeriodFilter,
      },
      streak,
      weekDaysActive,
      dailyNotesExisting,
      decks,
      lessons,
      tasks,
      projects,
      lesson: continueLesson,
      dockIcons: Object.keys(dockIcons).length > 0 ? dockIcons : undefined,
    },
    health: {
      mode: 'obsidian',
      indexDurationMs: durationMs,
      subjectCount: decks.length,
      lessonCount: lessons.length,
      taskCount: tasks.length,
      unmappedTaskCount,
      missingProperties,
      errors,
      integrations: {
        tasksPlugin: hasTasksPlugin,
        dataviewPlugin: Boolean(dataviewPlugin?.api),
        notebookNavigator: iconResolver.hasNotebookNavigator,
        iconize: iconResolver.hasIconize,
      },
    },
    taskLineMap,
    lessonPathMap,
  };
}

function resolveHobbyCover(app: App, rawCover: unknown, sourcePath: string): {
  cover?: string;
  coverUrl?: string;
} {
  if (typeof rawCover !== 'string' || !rawCover.trim()) return {};
  const trimmed = rawCover.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return { cover: trimmed, coverUrl: trimmed };
  }
  const linkMatch = trimmed.match(/\[\[([^\]|]+)/);
  const linkTarget = (linkMatch ? linkMatch[1] : trimmed).trim();
  const dest = app.metadataCache.getFirstLinkpathDest(linkTarget, sourcePath);
  if (dest instanceof TFile) {
    return { cover: trimmed, coverUrl: app.vault.getResourcePath(dest) };
  }
  return { cover: trimmed };
}

function parseOptionalNum(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function normalizeStringList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export async function indexHobbyEntries(
  app: App,
  settings: HubPluginSettings,
): Promise<HobbyEntry[]> {
  const iconResolver = await loadVaultIconResolver(app, {
    readIconize: settings.readIconizeIcons,
    readNotebookNavigator: settings.readNotebookNavigatorIcons,
  });

  const hobbyFolders =
    Array.isArray(settings.hobbyFolders) && settings.hobbyFolders.length > 0
      ? settings.hobbyFolders
      : ['03 - Hobby'];

  const files = app.vault.getMarkdownFiles();
  const entries: HobbyEntry[] = [];

  for (const file of files) {
    const cache = app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter;
    if (!fm) continue;

    const rawType = String(fm.type ?? '').trim().toLowerCase();
    const inHobbyDir = inFolders(file.path, hobbyFolders);
    if (rawType === 'hobby-hub') continue;

    const isLegacyCategoryType = ['game', 'games', 'movie', 'movies', 'book', 'books', 'manga', 'music'].includes(rawType);
    if (rawType !== 'hobby' && !(inHobbyDir && (isLegacyCategoryType || fm.category !== undefined))) {
      continue;
    }

    const category = normalizeHobbyCategory(fm.category ?? (isLegacyCategoryType ? rawType : 'other'));
    const catMeta = HOBBY_CATEGORY_MAP[category];
    const status = normalizeHobbyStatus(fm.status);
    const rating = normalizeHobbyRating(fm.rating);

    const { cover, coverUrl } = resolveHobbyCover(app, fm.cover ?? fm.image, file.path);
    const resolvedIcon = iconResolver.resolveForPath(file.path, {
      frontmatterIcon: fm.icon,
      allowParentFolderFallback: false,
      fallback: '',
    });

    const mediaKindRaw = String(fm.media_kind ?? fm.mediaKind ?? (fm.season !== undefined || fm.episode !== undefined || fm.total_episodes !== undefined ? 'series' : 'movie')).trim().toLowerCase();
    const mediaKind: HobbyMovieKind = mediaKindRaw === 'series' || mediaKindRaw === 'tv' || mediaKindRaw === 'show' ? 'series' : 'movie';

    const musicFormatRaw = String(fm.music_format ?? fm.format ?? 'album').trim().toLowerCase();
    const musicFormat: HobbyMusicFormat =
      musicFormatRaw === 'track' || musicFormatRaw === 'playlist' ? musicFormatRaw : 'album';

    const progressCurrent =
      category === 'games'
        ? parseOptionalNum(fm.hours_played ?? fm.progress)
        : category === 'movies'
          ? parseOptionalNum(fm.episode ?? fm.progress)
          : category === 'books'
            ? parseOptionalNum(fm.pages_read ?? fm.progress)
            : category === 'manga'
              ? parseOptionalNum(fm.chapter ?? fm.progress)
              : parseOptionalNum(fm.progress);

    const progressTotal =
      category === 'games'
        ? parseOptionalNum(fm.total_hours ?? fm.total)
        : category === 'movies'
          ? parseOptionalNum(fm.total_episodes ?? fm.total)
          : category === 'books'
            ? parseOptionalNum(fm.total_pages ?? fm.total)
            : category === 'manga'
              ? parseOptionalNum(fm.total_chapters ?? fm.total)
              : parseOptionalNum(fm.total);

    const dateAdded =
      normalizeDate(fm.date_added ?? fm.added) ?? iso(new Date(file.stat.ctime));
    const dateStarted = normalizeDate(fm.date_started ?? fm.started);
    const dateFinished = normalizeDate(fm.date_finished ?? fm.finished);

    entries.push({
      id: file.path,
      notePath: file.path,
      title: String(fm.title ?? file.basename).trim() || file.basename,
      category,
      status,
      rating,
      cover,
      coverUrl,
      icon: resolvedIcon.source !== 'fallback' ? resolvedIcon.value : undefined,
      iconColor: resolvedIcon.color,
      genres: normalizeStringList(fm.genres),
      tags: normalizeStringList(fm.tags),
      dateAdded,
      dateStarted,
      dateFinished,
      updatedISO: new Date(file.stat.mtime).toISOString(),
      droppedReason: fm.dropped_reason ? String(fm.dropped_reason).trim() : undefined,
      notes: fm.notes ? String(fm.notes).trim() : undefined,
      pinned: fm.pinned === true,
      progressCurrent,
      progressTotal,
      progressUnit: fm.progress_unit ? String(fm.progress_unit).trim() : catMeta.defaultUnit,
      platform: fm.platform ? String(fm.platform).trim() : undefined,
      mediaKind: category === 'movies' ? mediaKind : undefined,
      season: parseOptionalNum(fm.season),
      runtime: fm.runtime ? String(fm.runtime).trim() : undefined,
      releaseYear: fm.release_year ? String(fm.release_year).trim() : undefined,
      author: fm.author ? String(fm.author).trim() : undefined,
      volume: parseOptionalNum(fm.volume),
      artist: fm.artist ? String(fm.artist).trim() : undefined,
      album: fm.album ? String(fm.album).trim() : undefined,
      musicFormat: category === 'music' ? musicFormat : undefined,
      subCategory: fm.sub_category ? String(fm.sub_category).trim() : undefined,
    });
  }

  return entries;
}

export interface IndexedBudgetResult {
  entries: BudgetEntry[];
  baseBalanceFile: TFile | null;
  baseBalanceFm: Record<string, unknown> | null;
}

export async function indexBudgetVault(
  app: App,
  settings: HubPluginSettings,
  noteSettings: BudgetHubNoteSettings,
  todayISO: string,
): Promise<IndexedBudgetResult> {
  const files = app.vault.getMarkdownFiles();

  // Resolve Base Balance note (explicit path first, then frontmatter starting_balance fallback)
  let baseBalanceFile: TFile | null = null;
  const candidatePaths = [
    noteSettings.baseBalancePath,
    settings.baseBalancePath,
    '02 - Personal/Base Balance.md',
    'Base Balance.md',
  ]
    .map((p) => (p || '').trim().replace(/^\/+/, ''))
    .filter(Boolean);

  for (const cand of candidatePaths) {
    const f =
      app.vault.getAbstractFileByPath(cand) ??
      app.metadataCache.getFirstLinkpathDest(cand.replace(/\.md$/i, ''), '');
    if (f instanceof TFile) {
      baseBalanceFile = f;
      break;
    }
  }

  if (!baseBalanceFile) {
    for (const f of files) {
      const fm = app.metadataCache.getFileCache(f)?.frontmatter;
      if (fm && fm.starting_balance !== undefined) {
        baseBalanceFile = f;
        break;
      }
    }
  }

  const baseBalanceFm = baseBalanceFile
    ? ((app.metadataCache.getFileCache(baseBalanceFile)?.frontmatter as Record<string, unknown>) ??
        null)
    : null;

  const startDateFromBase =
    baseBalanceFm?.starting_date && typeof baseBalanceFm.starting_date === 'string'
      ? baseBalanceFm.starting_date.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null
      : noteSettings.startingDate;

  const dailyFolder = (
    noteSettings.dailyFolder ||
    settings.dailyNotesFolder ||
    '02 - Personal/Daily'
  )
    .trim()
    .replace(/^\/+|\/+$/g, '');

  const historyCutoff = addDaysISO(todayISO, -Math.max(30, noteSettings.historyDays || 120));
  const maxSafetyCutoff = addDaysISO(todayISO, -730);
  const cutoff =
    startDateFromBase && startDateFromBase < historyCutoff
      ? startDateFromBase > maxSafetyCutoff
        ? startDateFromBase
        : maxSafetyCutoff
      : historyCutoff;

  const entries: BudgetEntry[] = [];
  for (const file of files) {
    if (dailyFolder && !file.path.startsWith(`${dailyFolder}/`)) continue;
    const dayMatch = file.basename.match(/^(\d{4}-\d{2}-\d{2})$/);
    if (!dayMatch) continue;
    const dayISO = dayMatch[1];
    if (dayISO < cutoff) continue;

    try {
      const content = await app.vault.cachedRead(file);
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const parsed = parseBudgetLine(lines[i], dayISO, file.path, i);
        if (parsed) {
          entries.push(parsed);
        }
      }
    } catch {
      // Ignore individual note read errors
    }
  }

  return {
    entries,
    baseBalanceFile,
    baseBalanceFm,
  };
}

export async function resolveDockIconsForSettings(
  app: App,
  settings: HubPluginSettings,
): Promise<Record<string, string>> {
  const dockIcons: Record<string, string> = {};
  if (!settings.dockLinks) return dockIcons;

  const iconResolver = await loadVaultIconResolver(app, {
    readIconize: settings.readIconizeIcons,
    readNotebookNavigator: settings.readNotebookNavigatorIcons,
  });

  for (const [appId, rawTarget] of Object.entries(settings.dockLinks)) {
    if (!rawTarget || typeof rawTarget !== 'string') continue;
    const cleanTarget = rawTarget.trim().replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
    if (!cleanTarget) continue;
    const dest =
      app.metadataCache.getFirstLinkpathDest(cleanTarget, settings.homeNotePath || '') ??
      app.vault.getAbstractFileByPath(cleanTarget);
    const targetPath = dest?.path ?? cleanTarget;
    const isFolder = dest ? !(dest instanceof TFile) : !targetPath.endsWith('.md');
    const fmIcon =
      dest instanceof TFile ? app.metadataCache.getFileCache(dest)?.frontmatter?.icon : undefined;
    const resolved = iconResolver.resolveForPath(targetPath, {
      frontmatterIcon: fmIcon,
      isFolder,
      allowParentFolderFallback: false,
      fallback: '',
    });
    if (resolved.source !== 'fallback' && resolved.value) {
      dockIcons[appId] = resolved.value;
    }
  }
  return dockIcons;
}

const DAILY_IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif', 'bmp']);

function resolveVaultBannerUrl(
  app: App,
  rawImage: unknown,
  sourcePath: string,
): string | undefined {
  if (typeof rawImage !== 'string') return undefined;
  const trimmed = rawImage.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const linkMatch = trimmed.match(/\[\[([^\]|#]+)/);
  const target = (linkMatch ? linkMatch[1] : trimmed).trim();
  if (!target) return undefined;
  const dest =
    app.metadataCache.getFirstLinkpathDest(target, sourcePath) ??
    app.vault.getAbstractFileByPath(target);
  return dest instanceof TFile ? app.vault.getResourcePath(dest) : undefined;
}

export interface IndexedDailyResult {
  data: DailyContextData;
  taskLineMap: Map<string, { path: string; line: number }>;
  budgetSettings: BudgetHubNoteSettings;
}

export async function indexDailyNoteContext(
  app: App,
  settings: HubPluginSettings,
  sourcePath: string,
  todayISO: string,
): Promise<IndexedDailyResult> {
  const sourceFile = app.vault.getAbstractFileByPath(sourcePath);
  const sourceFm =
    sourceFile instanceof TFile
      ? (app.metadataCache.getFileCache(sourceFile)?.frontmatter as Record<string, unknown> | undefined)
      : undefined;

  const pathDateMatch = sourcePath.match(/(\d{4}-\d{2}-\d{2})\.md$/);
  const dayISO =
    pathDateMatch?.[1] ?? normalizeDate(sourceFm?.date) ?? todayISO;

  // Resolve Budget Hub settings from configured Budget note so currency/budget/startingBalance align
  const budgetNotePath = settings.dockLinks?.budget || '00 - Hub/Budget.md';
  const budgetFile = app.vault.getAbstractFileByPath(budgetNotePath);
  const budgetFm =
    budgetFile instanceof TFile
      ? (app.metadataCache.getFileCache(budgetFile)?.frontmatter as Record<string, unknown> | undefined)
      : undefined;

  const baseNoteSettings = normalizeBudgetHubSettings({
    daily_folder: settings.dailyNotesFolder,
    base_balance_note: settings.baseBalancePath,
    ...(budgetFm ?? {}),
  });

  const [vaultResult, budgetResult] = await Promise.all([
    indexVault(app, settings, todayISO),
    indexBudgetVault(app, settings, baseNoteSettings, todayISO),
  ]);

  const budgetSettings = normalizeBudgetHubSettings(
    {
      daily_folder: settings.dailyNotesFolder,
      base_balance_note: settings.baseBalancePath,
      ...(budgetFm ?? {}),
    },
    budgetResult.baseBalanceFm,
  );

  // Extract check-in frontmatter fields & fallback inline banner
  let rawImage = sourceFm?.image ? String(sourceFm.image).trim() : '';
  if (!rawImage && sourceFile instanceof TFile) {
    try {
      const content = await app.vault.cachedRead(sourceFile);
      const embedMatch = content.match(/!\[\[([^\]|#]+\.(?:png|jpe?g|webp|gif|svg|avif|bmp))[^\]]*\]\]/i);
      if (embedMatch) {
        rawImage = `[[${embedMatch[1]}]]`;
      }
    } catch {
      // Ignore read error
    }
  }

  const sleepRaw = Number(sourceFm?.sleep_hours);
  const tracker = {
    ...DEFAULT_DAILY_CHECKIN,
    dayType: sourceFm?.day_type ? String(sourceFm.day_type).trim() : '',
    mood: sourceFm?.mood ? String(sourceFm.mood).trim() : '',
    energy: sourceFm?.energy ? String(sourceFm.energy).trim() : '',
    weather: sourceFm?.weather ? String(sourceFm.weather).trim() : '',
    location: sourceFm?.location ? String(sourceFm.location).trim() : '',
    sleepHours: Number.isFinite(sleepRaw) ? sleepRaw : DEFAULT_DAILY_CHECKIN.sleepHours,
    event: sourceFm?.event ? String(sourceFm.event).trim() : '',
    image: rawImage || undefined,
  };

  const bannerUrl = resolveVaultBannerUrl(app, rawImage, sourcePath);

  const dayEntries = budgetResult.entries.filter((e) => e.day === dayISO);
  const dailyBudgetSpent = dayEntries
    .filter((e) => e.kind === 'spend')
    .reduce((sum, e) => sum + e.amount, 0);
  const dailyBudgetReceived = dayEntries
    .filter((e) => e.kind === 'recv')
    .reduce((sum, e) => sum + e.amount, 0);
  const walletBreakdown = computeWalletBreakdown(budgetResult.entries, budgetSettings);

  const allTasks = vaultResult.state.tasks;
  const tasksDueOrScheduledToday = allTasks.filter((t) => {
    if (t.done) return false;
    if (t.due === dayISO || t.scheduled === dayISO) return true;
    if (dayISO === todayISO && t.due && t.due < dayISO) return true;
    return false;
  });
  const tasksCompletedToday = allTasks.filter((t) => t.done && t.doneDate === dayISO);

  // Notes created on dayISO (excluding Daily Notes, Templates, Scripts)
  const dailyFolderClean = (budgetSettings.dailyFolder || settings.dailyNotesFolder || '02 - Personal/Daily')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  const notesCreatedToday: DailyNoteItem[] = [];
  for (const file of app.vault.getMarkdownFiles()) {
    if (file.path === sourcePath) continue;
    if (
      file.path.startsWith('Templates/') ||
      file.path.startsWith('Scripts/') ||
      (dailyFolderClean && file.path.startsWith(`${dailyFolderClean}/`))
    ) {
      continue;
    }
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    const ctimeDate = iso(new Date(file.stat.ctime));
    const fmDate = normalizeDate(fm?.date);
    if (ctimeDate !== dayISO && fmDate !== dayISO) continue;

    const previewImageUrl = resolveVaultBannerUrl(app, fm?.cover ?? fm?.image, file.path);
    const createdDateObj = new Date(file.stat.ctime);
    const timeLabel = createdDateObj.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    notesCreatedToday.push({
      path: file.path,
      name: file.basename,
      folder: file.parent?.path && file.parent.path !== '/' ? file.parent.path : '',
      ctime: file.stat.ctime,
      timeLabel,
      previewImageUrl,
    });
  }
  notesCreatedToday.sort((a, b) => b.ctime - a.ctime);

  const availableBannerPaths = app.vault
    .getFiles()
    .filter((f) => DAILY_IMAGE_EXTS.has(f.extension.toLowerCase()))
    .slice(0, 24)
    .map((f) => f.path);

  return {
    data: {
      dayISO,
      notePath: sourcePath,
      tracker,
      bannerUrl,
      availableBannerPaths,
      budgetEntries: dayEntries,
      walletBalance: walletBreakdown.walletBalance,
      dailyBudgetSpent,
      dailyBudgetReceived,
      tasksCompletedToday,
      tasksDueOrScheduledToday,
      allTasksCount: allTasks.length,
      notesCreatedToday,
      decks: vaultResult.state.decks,
      projects: vaultResult.state.projects,
    },
    taskLineMap: vaultResult.taskLineMap,
    budgetSettings: budgetSettings ?? DEFAULT_BUDGET_HUB_SETTINGS,
  };
}



