import {
  ArcadeProject,
  ProjectStatus,
  SubjectDeck,
  TaskPriority,
  VaultTask,
  addDaysISO,
  diffDays,
} from './arcade';
import {
  GbaLcdTintId,
  GbaShellId,
  normalizeGbaLcd,
  normalizeGbaShell,
} from './subject-note';

export type TaskBucket =
  | 'overdue'
  | 'slipped'
  | 'today'
  | 'week'
  | 'toplan'
  | 'later'
  | 'backlog';

export type TasksHubViewMode = 'tasks' | 'week';
export type TasksMascotMood = 'happy' | 'calm' | 'busy' | 'worried';

export interface TasksHubNoteSettings {
  shell: GbaShellId;
  lcd: GbaLcdTintId;
  showMascot: boolean;
  smartAdd: boolean;
  dailyCapacity: number;
  scanlines: boolean;
}

export const DEFAULT_TASKS_HUB_SETTINGS: TasksHubNoteSettings = {
  shell: 'teal',
  lcd: 'green',
  showMascot: true,
  smartAdd: true,
  dailyCapacity: 4,
  scanlines: true,
};

export interface NewTaskPayload {
  title: string;
  subjectId?: string;
  project?: string;
  scheduled?: string;
  due?: string;
  priority?: TaskPriority;
  inProgress?: boolean;
}

export type TaskBoardStatus = 'todo' | 'in-progress' | 'completed';

export interface TaskMetaPatch {
  title?: string;
  scheduled?: string | null;
  due?: string | null;
  project?: string | null;
  priority?: TaskPriority | null;
  inProgress?: boolean | null;
  done?: boolean;
}

export function getTaskBoardStatus(task: VaultTask): TaskBoardStatus {
  if (task.done) return 'completed';
  if (task.inProgress) return 'in-progress';
  return 'todo';
}

export interface NewProjectPayload {
  name: string;
  subjectId?: string;
  category?: string;
  status: ProjectStatus;
  start?: string;
  due?: string;
  priority?: TaskPriority;
  overview?: string;
  initialSubtask?: string;
}

export interface ProjectPatch {
  name?: string;
  subjectId?: string | null;
  category?: string | null;
  status?: ProjectStatus;
  start?: string | null;
  due?: string | null;
  priority?: TaskPriority | null;
  overview?: string | null;
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; shortLabel: string; order: number }
> = {
  ongoing: { label: 'Ongoing', shortLabel: 'Ongoing', order: 0 },
  'not-started': { label: 'Not Started', shortLabel: 'Queued', order: 1 },
  'on-hold': { label: 'On Hold', shortLabel: 'On Hold', order: 2 },
  completed: { label: 'Completed', shortLabel: 'Done', order: 3 },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; shortLabel: string; rank: number; emoji: string }
> = {
  high: { label: 'High Priority', shortLabel: 'High', rank: 0, emoji: '⏫' },
  medium: { label: 'Medium Priority', shortLabel: 'Med', rank: 1, emoji: '🔼' },
  low: { label: 'Low Priority', shortLabel: 'Low', rank: 2, emoji: '🔽' },
};

export function normalizeProjectStatus(raw: unknown): ProjectStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'done' || s === 'completed' || s === 'complete' || s === 'finished') {
    return 'completed';
  }
  if (s === 'on-hold' || s === 'on hold' || s === 'hold' || s === 'paused') {
    return 'on-hold';
  }
  if (s === 'not-started' || s === 'not started' || s === 'planned' || s === 'todo' || s === 'queued') {
    return 'not-started';
  }
  return 'ongoing';
}

export function normalizeTaskPriority(raw: unknown): TaskPriority | undefined {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'high' || s === 'urgent' || s === 'p1' || s === '1' || s === '⏫') return 'high';
  if (s === 'medium' || s === 'med' || s === 'normal' || s === 'p2' || s === '2' || s === '🔼') {
    return 'medium';
  }
  if (s === 'low' || s === 'p3' || s === '3' || s === '🔽') return 'low';
  return undefined;
}

export function priorityRank(p?: TaskPriority): number {
  if (!p) return 3;
  return PRIORITY_META[p].rank;
}

export function normalizeProjectRefKey(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/^\[\[|\]\]$/g, '')
    .split('|')[0]
    .split('/')
    .pop()!
    .replace(/\.md$/i, '')
    .trim()
    .toLowerCase();
}

export function getProjectTasks(project: ArcadeProject, allTasks: VaultTask[]): VaultTask[] {
  const projectNameKey = normalizeProjectRefKey(project.name);
  const projectFileKey = normalizeProjectRefKey(project.path);
  const seen = new Set<string>();
  const matched: VaultTask[] = [];

  for (const t of allTasks) {
    const taskProjKey = normalizeProjectRefKey(t.project);
    const sameFile = Boolean(project.path && t.path === project.path);
    const matchesRef =
      Boolean(taskProjKey) &&
      (taskProjKey === projectNameKey || taskProjKey === projectFileKey);
    if (!sameFile && !matchesRef) continue;
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    matched.push(t);
  }
  return matched;
}

export function getProjectProgress(
  project: ArcadeProject,
  allTasks: VaultTask[],
): { total: number; done: number; open: number; percent: number } {
  const list = getProjectTasks(project, allTasks);
  const total = list.length;
  const done = list.filter((t) => t.done).length;
  const open = total - done;
  const percent = total > 0 ? Math.round((done / total) * 100) : project.status === 'completed' ? 100 : 0;
  return { total, done, open, percent };
}

export function normalizeTasksHubSettings(
  raw?: Partial<TasksHubNoteSettings> | Partial<Record<string, unknown>> | null,
): TasksHubNoteSettings {
  const r = (raw ?? {}) as Record<string, unknown>;
  const capRaw = Number(r.capacity ?? r.dailyCapacity ?? DEFAULT_TASKS_HUB_SETTINGS.dailyCapacity);
  const dailyCapacity =
    Number.isFinite(capRaw) && capRaw >= 1 ? Math.min(12, Math.max(1, Math.round(capRaw))) : 4;

  const boolFrom = (val: unknown, fallback: boolean): boolean => {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const clean = val.trim().toLowerCase();
      if (clean === 'false' || clean === 'off' || clean === 'no') return false;
      if (clean === 'true' || clean === 'on' || clean === 'yes') return true;
    }
    return fallback;
  };

  return {
    shell: normalizeGbaShell(r.shell, DEFAULT_TASKS_HUB_SETTINGS.shell),
    lcd: normalizeGbaLcd(r.lcd ?? DEFAULT_TASKS_HUB_SETTINGS.lcd),
    showMascot: boolFrom(r.mascot ?? r.showMascot, DEFAULT_TASKS_HUB_SETTINGS.showMascot),
    smartAdd: boolFrom(r.smart_add ?? r.smartAdd, DEFAULT_TASKS_HUB_SETTINGS.smartAdd),
    dailyCapacity,
    scanlines: boolFrom(r.scanlines, DEFAULT_TASKS_HUB_SETTINGS.scanlines),
  };
}

export function classifyTaskBucket(task: VaultTask, todayISO: string): TaskBucket {
  if (task.scheduled) {
    if (task.scheduled < todayISO) return 'slipped';
    if (task.scheduled === todayISO) return 'today';
    const delta = diffDays(todayISO, task.scheduled);
    return delta <= 7 ? 'week' : 'later';
  }
  if (task.due) {
    if (task.due < todayISO) return 'overdue';
    if (task.due === todayISO) return 'today';
    return 'toplan';
  }
  return 'backlog';
}

export function getTasksMascotMood(
  tasks: VaultTask[],
  todayISO: string,
  capacity: number,
): TasksMascotMood {
  const open = tasks.filter((t) => !t.done);
  const late = open.filter((t) => {
    const b = classifyTaskBucket(t, todayISO);
    return b === 'overdue' || b === 'slipped';
  }).length;
  if (late > 0) return 'worried';

  const todayCount = open.filter((t) => classifyTaskBucket(t, todayISO) === 'today').length;
  if (todayCount === 0) return 'happy';
  if (todayCount > Math.max(1, capacity)) return 'busy';
  return 'calm';
}

export function getGreetingForHour(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function getNextMondayISO(todayISO: string): string {
  const d = new Date(`${todayISO}T00:00:00`);
  const day = d.getDay();
  const delta = day === 0 ? 1 : 8 - day;
  return addDaysISO(todayISO, delta);
}

const WEEKDAY_ABBR = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

function parseSmartDayToken(word: string, todayISO: string): string | null {
  const w = word.trim().toLowerCase();
  if (!w) return null;
  if (w === 'today') return todayISO;
  if (w === 'tomorrow' || w === 'tmrw') return addDaysISO(todayISO, 1);
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) return w;

  const abbr = w.slice(0, 3) as (typeof WEEKDAY_ABBR)[number];
  const targetIdx = WEEKDAY_ABBR.indexOf(abbr);
  if (targetIdx >= 0 && w.length <= 9) {
    const d = new Date(`${todayISO}T00:00:00`);
    const curDay = d.getDay();
    const curMonIdx = curDay === 0 ? 6 : curDay - 1;
    const diff = ((targetIdx - curMonIdx + 7) % 7) || 7;
    return addDaysISO(todayISO, diff);
  }
  return null;
}

export function parseSmartTaskInput(
  rawText: string,
  decks: SubjectDeck[],
  todayISO: string,
): {
  title: string;
  subjectId?: string;
  scheduled?: string;
  due?: string;
  priority?: TaskPriority;
} {
  let text = ` ${rawText} `;
  let subjectId: string | undefined;
  let scheduled: string | undefined;
  let due: string | undefined;
  let priority: TaskPriority | undefined;

  const prioMatch = text.match(/\s!(high|med|medium|low|p1|p2|p3)(?=\s)/i);
  if (prioMatch) {
    priority = normalizeTaskPriority(prioMatch[1]);
    text = text.replace(prioMatch[0], ' ');
  }

  const tagMatch = text.match(/\s#([A-Za-z0-9_-]+)(?=\s)/);
  if (tagMatch) {
    const token = tagMatch[1].toLowerCase();
    const matched = decks.find(
      (d) =>
        d.taskTag.toLowerCase() === token ||
        d.id.toLowerCase() === token ||
        d.code.toLowerCase().replace(/[^a-z0-9]+/g, '') === token,
    );
    if (matched) {
      subjectId = matched.id;
      text = text.replace(tagMatch[0], ' ');
    }
  }

  const dueMatch = text.match(/\sdue\s+(\S+)(?=\s)/i);
  if (dueMatch) {
    const parsedDue = parseSmartDayToken(dueMatch[1], todayISO);
    if (parsedDue) {
      due = parsedDue;
      text = text.replace(dueMatch[0], ' ');
    }
  }

  const dayMatch = text.match(/\s(today|tomorrow|tmrw|mon|tue|wed|thu|fri|sat|sun)(?=\s)/i);
  if (dayMatch) {
    const parsedSched = parseSmartDayToken(dayMatch[1], todayISO);
    if (parsedSched) {
      scheduled = parsedSched;
      text = text.replace(dayMatch[0], ' ');
    }
  }

  return {
    title: text.replace(/\s+/g, ' ').trim(),
    subjectId,
    scheduled,
    due,
    priority,
  };
}

export function formatObsidianTaskLine(
  payload: NewTaskPayload,
  decks: SubjectDeck[],
): string {
  const parts: string[] = [payload.inProgress ? '- [/]' : '- [ ]', payload.title.trim()];
  if (payload.subjectId) {
    const deck = decks.find((d) => d.id === payload.subjectId);
    const tag = deck?.taskTag?.replace(/^#/, '').trim() || payload.subjectId;
    if (tag) parts.push(`#${tag}`);
  }
  if (payload.project?.trim()) {
    parts.push(`[project:: ${payload.project.trim()}]`);
  }
  if (payload.priority) {
    parts.push(PRIORITY_META[payload.priority].emoji);
  }
  if (payload.scheduled) {
    parts.push(`⏳ ${payload.scheduled}`);
  }
  if (payload.due) {
    parts.push(`📅 ${payload.due}`);
  }
  return parts.join(' ').replace(/\s{2,}/g, ' ').trim();
}

export function extractInlineProject(rawLine: string): {
  project?: string;
  strippedLine: string;
} {
  const bracketMatch = rawLine.match(/\[\s*project\s*::\s*([^\]]+)\]/i);
  if (bracketMatch) {
    const project = bracketMatch[1].trim();
    const strippedLine = rawLine.replace(bracketMatch[0], ' ').replace(/\s{2,}/g, ' ').trim();
    return { project: project || undefined, strippedLine };
  }
  const parenMatch = rawLine.match(/\(\s*project\s*::\s*([^)]+)\)/i);
  if (parenMatch) {
    const project = parenMatch[1].trim();
    const strippedLine = rawLine.replace(parenMatch[0], ' ').replace(/\s{2,}/g, ' ').trim();
    return { project: project || undefined, strippedLine };
  }
  return { strippedLine: rawLine };
}

export function buildStandaloneProjectStubMarkdown(
  payload: NewProjectPayload,
  decks: SubjectDeck[],
  todayISO: string,
): string {
  const deck = payload.subjectId ? decks.find((d) => d.id === payload.subjectId) : undefined;
  const escapedName = payload.name.trim().replace(/"/g, '\\"');
  const category = payload.category?.trim() || deck?.code || '';
  const start = payload.start || todayISO;
  const lines = [
    '---',
    'type: project',
    `title: "${escapedName}"`,
    ...(deck ? [`course_number: "${deck.code}"`] : []),
    ...(category ? [`category: "${category.replace(/"/g, '\\"')}"`] : []),
    `status: ${payload.status}`,
    `start: ${start}`,
    ...(payload.due ? [`due: ${payload.due}`] : ['due: ']),
    ...(payload.priority ? [`priority: ${payload.priority}`] : ['priority: medium']),
    'tags:',
    '  - project',
    '---',
    '',
    `# ${payload.name.trim()}`,
    '',
    '## Overview',
    payload.overview?.trim() || '',
    '',
    '## Subtasks',
    ...(payload.initialSubtask?.trim() ? [`- [ ] ${payload.initialSubtask.trim()}`] : ['- [ ] ']),
    '',
  ];
  return lines.join('\n');
}

export function buildTasksNoteTemplateMarkdown(): string {
  return `---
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
}
