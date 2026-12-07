import { App, TFile } from 'obsidian';
import {
  ArcadeState,
  ConfidenceLevel,
  DeckHue,
  DeckIconName,
  LessonNote,
  SubjectDeck,
  VaultTask,
  addDaysISO,
  getWeekRail,
  iso,
} from '@/src/lib/arcade';
import { VaultHealthReport } from '@/src/lib/vault-bridge';
import { HubPluginSettings } from './types';

export interface IndexedVaultResult {
  state: ArcadeState;
  health: VaultHealthReport;
  taskLineMap: Map<string, { path: string; line: number }>;
  lessonPathMap: Map<string, string>;
}

const VALID_DECK_ICONS: DeckIconName[] = [
  'stethoscope',
  'flask-conical',
  'box',
  'brain',
  'atom',
  'dna',
  'calculator',
  'heart-pulse',
  'microscope',
  'book-open',
];

const HUE_CYCLE: DeckHue[] = ['teal', 'green', 'terra', 'violet'];

function normalizeIconSlug(raw: unknown): DeckIconName | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let cleaned = raw.trim().toLowerCase();

  // Strip provider prefixes from Notebook Navigator / Iconize (e.g., "LiStethoscope", "ph-brain")
  if (/^[a-z]{2}[A-Z]/.test(raw.trim())) {
    cleaned = raw
      .trim()
      .slice(2)
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .toLowerCase();
  }
  cleaned = cleaned.replace(/^(li|lucide|ph|bi|fas|mi|si|ra)[-_]/, '');

  if (VALID_DECK_ICONS.includes(cleaned as DeckIconName)) {
    return cleaned as DeckIconName;
  }
  if (cleaned.includes('flask') || cleaned.includes('chem')) return 'flask-conical';
  if (cleaned.includes('brain') || cleaned.includes('psy')) return 'brain';
  if (cleaned.includes('dna') || cleaned.includes('gene')) return 'dna';
  if (cleaned.includes('heart') || cleaned.includes('pulse')) return 'heart-pulse';
  if (cleaned.includes('calc') || cleaned.includes('math')) return 'calculator';
  if (cleaned.includes('scope') || cleaned.includes('lab')) return 'microscope';
  if (cleaned.includes('atom') || cleaned.includes('phys')) return 'atom';
  if (cleaned.includes('book') || cleaned.includes('read')) return 'book-open';
  if (cleaned.includes('steth') || cleaned.includes('nurs')) return 'stethoscope';
  if (cleaned.includes('box') || cleaned.includes('cube')) return 'box';
  return null;
}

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
): { task: VaultTask; mapped: boolean } | null {
  const match = rawLine.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/);
  if (!match) return null;

  const done = match[1].toLowerCase() === 'x';
  let body = match[2];

  const dueMatch = body.match(/📅\s*(\d{4}-\d{2}-\d{2})/);
  const schedMatch = body.match(/⏳\s*(\d{4}-\d{2}-\d{2})/);
  const doneMatch = body.match(/✅\s*(\d{4}-\d{2}-\d{2})/);
  const tagMatches = body.match(/#[A-Za-z0-9_/-]+/g) ?? [];

  body = body
    .replace(/[📅⏳➕✅🛫🔁⏫🔼🔽]\s*\d{4}-\d{2}-\d{2}/g, '')
    .replace(/#[A-Za-z0-9_/-]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const normalizedTags = tagMatches.map((t) => t.toLowerCase());
  const matchedDeck = decks.find((d) =>
    normalizedTags.includes(`#${d.taskTag.toLowerCase()}`),
  );

  return {
    task: {
      id: `${filePath}::${lineNumber}`,
      title: body || 'Untitled task',
      due: dueMatch?.[1],
      scheduled: schedMatch?.[1],
      done,
      doneDate: doneMatch?.[1],
      subjectId: matchedDeck?.id,
      tags: normalizedTags,
      path: filePath,
      line: lineNumber,
    } as VaultTask & { line: number },
    mapped: Boolean(matchedDeck),
  };
}

async function readPluginJson(app: App, relPath: string): Promise<Record<string, unknown> | null> {
  try {
    const exists = await app.vault.adapter.exists(relPath);
    if (!exists) return null;
    const raw = await app.vault.adapter.read(relPath);
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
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
  const hasNotebookNavigator = Boolean(pluginsRegistry?.['notebook-navigator']);
  const hasIconize = Boolean(pluginsRegistry?.['obsidian-icon-folder']);

  const nnData = settings.readNotebookNavigatorIcons
    ? await readPluginJson(app, `${app.vault.configDir}/plugins/notebook-navigator/data.json`)
    : null;
  const iconizeData = settings.readIconizeIcons
    ? await readPluginJson(app, `${app.vault.configDir}/plugins/obsidian-icon-folder/data.json`)
    : null;

  const nnFileIcons = (nnData?.fileIcons as Record<string, string> | undefined) ?? {};
  const nnFolderIcons = (nnData?.folderIcons as Record<string, string> | undefined) ?? {};

  const files = app.vault.getMarkdownFiles();
  const decks: SubjectDeck[] = [];
  const lessons: LessonNote[] = [];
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

      const folderPath = file.parent?.path ?? '';
      const rawIcon =
        fm.icon ??
        nnFileIcons[file.path] ??
        nnFolderIcons[folderPath] ??
        iconizeData?.[file.path] ??
        iconizeData?.[folderPath];

      const icon = normalizeIconSlug(rawIcon) ?? 'book-open';

      decks.push({
        id,
        code,
        title: String(fm.course_title ?? file.basename),
        taskTag,
        hue: mapHue(fm.color, decks.length),
        icon,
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

    const statusRaw = String(fm.status ?? 'ongoing').toLowerCase();
    const status = statusRaw === 'done' || statusRaw === 'completed' ? 'done' : 'ongoing';
    const confRaw = String(fm.confidence ?? '').toLowerCase();
    const confidence: ConfidenceLevel | undefined =
      confRaw === 'shaky' || confRaw === 'okay' || confRaw === 'solid'
        ? confRaw
        : undefined;

    const lessonId = file.path;
    lessonPathMap.set(lessonId, file.path);

    lessons.push({
      id: lessonId,
      subjectId: matchedDeck.id,
      unit: Number(fm.unit ?? 1) || 1,
      topic: String(fm.topic ?? file.basename),
      status,
      quizDate: normalizeDate(fm.quiz),
      confidence,
      lastEditedISO: new Date(file.stat.mtime).toISOString(),
      notePath: file.path,
    });
  }

  const tasks: VaultTask[] = [];
  const seenKeys = new Set<string>();
  let unmappedTaskCount = 0;

  for (const file of files) {
    if (!inFolders(file.path, settings.taskFolders)) continue;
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

        const parsed = parseTaskLine(rawLine, file.path, lineIdx, decks);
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

  // Determine newest edited note (D12)
  const homeClean = settings.homeNotePath.trim().replace(/^\/+/, '');
  const sortedVaultNotes = [...files]
    .filter((f) => f.path !== homeClean)
    .sort((a, b) => b.stat.mtime - a.stat.mtime);

  const newestStudyFile =
    sortedVaultNotes.find(
      (f) =>
        inFolders(f.path, settings.lessonFolders) ||
        inFolders(f.path, settings.subjectFolders),
    ) ?? sortedVaultNotes[0];

  const newestLesson = [...lessons].sort((a, b) =>
    b.lastEditedISO.localeCompare(a.lastEditedISO),
  )[0];

  let continueLesson: ArcadeState['lesson'];
  if (newestStudyFile) {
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
      lastEditedISO: new Date(newestStudyFile.stat.mtime).toISOString(),
      step: deckLessons.length > 0 ? doneLessons : settings.continueStep,
      total: deckLessons.length > 0 ? deckLessons.length : settings.continueTotal,
    };
  } else if (newestLesson) {
    const matchedDeck = decks.find((d) => d.id === newestLesson.subjectId);
    const deckLessons = lessons.filter((l) => l.subjectId === newestLesson.subjectId);
    const doneLessons = deckLessons.filter((l) => l.status === 'done').length;
    continueLesson = {
      subjectId: newestLesson.subjectId,
      subjectCode: matchedDeck?.code,
      title: newestLesson.topic,
      notePath: newestLesson.notePath,
      lastEditedISO: newestLesson.lastEditedISO,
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

  const durationMs = Math.max(1, Math.round(performance.now() - start));

  return {
    state: {
      settings: {
        player: settings.player || '01',
        haptics: settings.haptics,
        theme: settings.theme ?? 'auto',
        heroConfig: settings.heroConfig,
      },
      streak,
      weekDaysActive,
      dailyNotesExisting,
      decks,
      lessons,
      tasks,
      lesson: continueLesson,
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
        notebookNavigator: hasNotebookNavigator || Boolean(nnData),
        iconize: hasIconize || Boolean(iconizeData),
      },
    },
    taskLineMap,
    lessonPathMap,
  };
}
