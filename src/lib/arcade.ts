import type { HeroConfig } from './hero-modules';

export type DeckHue = 'teal' | 'green' | 'terra' | 'violet';

export type DeckIconName =
  | 'stethoscope'
  | 'flask-conical'
  | 'box'
  | 'brain'
  | 'atom'
  | 'dna'
  | 'calculator'
  | 'heart-pulse'
  | 'microscope'
  | 'book-open';

export type LessonStatus = 'ongoing' | 'done';
export type ConfidenceLevel = 'shaky' | 'okay' | 'solid';

export interface SubjectDeck {
  id: string;
  code: string;
  title: string;
  taskTag: string;
  hue: DeckHue;
  icon: DeckIconName;
  notePath: string;
}

export interface LessonNote {
  id: string;
  subjectId: string;
  unit: number;
  topic: string;
  status: LessonStatus;
  quizDate?: string;
  confidence?: ConfidenceLevel;
  lastEditedISO: string;
  notePath?: string;
}

export interface VaultTask {
  id: string;
  title: string;
  due?: string;
  scheduled?: string;
  done: boolean;
  doneDate?: string;
  subjectId?: string;
  tags: string[];
  path: string;
}

export interface ContinueLesson {
  subjectId: string;
  subjectCode?: string;
  title: string;
  notePath?: string;
  lastEditedISO?: string;
  step: number;
  total: number;
}

export type ArcadeTheme = 'light' | 'dark' | 'auto';

export interface ArcadeSettings {
  player: string;
  haptics: boolean;
  theme?: ArcadeTheme;
  heroConfig?: HeroConfig;
}

export interface ArcadeState {
  settings: ArcadeSettings;
  streak: number;
  weekDaysActive: string[];
  dailyNotesExisting?: string[];
  decks: SubjectDeck[];
  lessons: LessonNote[];
  tasks: VaultTask[];
  lesson: ContinueLesson;
}

export interface QuizEvent {
  id: string;
  subjectId: string;
  subjectCode: string;
  title: string;
  date: string;
  daysLeft: number;
  lessonCount: number;
  doneCount: number;
}

export function iso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseISO: string, delta: number): string {
  const d = new Date(`${baseISO}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return iso(d);
}

export function diffDays(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`);
  const b = new Date(`${toISO}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function formatShortDate(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekdayShort(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00`);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatRelativeEdit(isoDateTime: string, todayISO: string): string {
  const delta = diffDays(isoDateTime.slice(0, 10), todayISO);
  if (delta <= 0) return 'Edited today';
  if (delta === 1) return 'Edited yesterday';
  return `Edited ${delta}d ago`;
}

export function getMondayOfWeek(todayISO: string): string {
  const d = new Date(`${todayISO}T00:00:00`);
  const day = d.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMon);
  return iso(d);
}

export function getWeekRail(todayISO: string): Array<{ iso: string; letter: string; dayNum: string }> {
  const mondayISO = getMondayOfWeek(todayISO);
  const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return letters.map((letter, idx) => {
    const dateISO = addDaysISO(mondayISO, idx);
    return {
      iso: dateISO,
      letter,
      dayNum: String(Number(dateISO.slice(8, 10))),
    };
  });
}

function makeLessonsForDeck(
  subjectId: string,
  total: number,
  left: number,
  quizDate: string | undefined,
  quizTopic: string,
  todayISO: string,
): LessonNote[] {
  const doneCount = Math.max(0, total - left);
  const list: LessonNote[] = [];
  for (let i = 1; i <= total; i++) {
    const isDone = i <= doneCount;
    const isQuizTarget = Boolean(quizDate && i === doneCount + 1);
    const daysAgo = (total - i) % 16;
    const editDate = addDaysISO(todayISO, -daysAgo);
    list.push({
      id: `${subjectId}-l${i}`,
      subjectId,
      unit: Math.ceil(i / 3),
      topic: isQuizTarget
        ? quizTopic
        : i === 1
          ? 'Core Foundations'
          : i === 2
            ? 'Mechanisms & Pathways'
            : `Module ${i} · Clinical Notes`,
      status: isDone ? 'done' : 'ongoing',
      quizDate: isQuizTarget ? quizDate : undefined,
      confidence: isDone ? 'solid' : i % 3 === 0 ? 'shaky' : undefined,
      lastEditedISO: `${editDate}T16:30:00`,
    });
  }
  return list;
}

export function createInitialState(todayISO: string): ArcadeState {
  const quizBio = addDaysISO(todayISO, 4);
  const quizChem = addDaysISO(todayISO, 7);
  const quizPsy = addDaysISO(todayISO, 10);

  const decks: SubjectDeck[] = [
    {
      id: 'bio270',
      code: 'BIO 270',
      title: 'Cell & Molecular Biology',
      taskTag: 'bio270',
      hue: 'teal',
      icon: 'stethoscope',
      notePath: '01 - BS Nursing/BIO 270/BIO 270.md',
    },
    {
      id: 'chem216',
      code: 'CHEM 216',
      title: 'Organic & Biochemistry',
      taskTag: 'chem216',
      hue: 'green',
      icon: 'flask-conical',
      notePath: '01 - BS Nursing/CHEM 216/CHEM 216.md',
    },
    {
      id: 'mth101',
      code: 'MTH 101',
      title: 'Dosage & Biostatistics',
      taskTag: 'mth101',
      hue: 'terra',
      icon: 'box',
      notePath: '01 - BS Nursing/MTH 101/MTH 101.md',
    },
    {
      id: 'psy110',
      code: 'PSY 110',
      title: 'Developmental Psychology',
      taskTag: 'psy110',
      hue: 'violet',
      icon: 'brain',
      notePath: '01 - BS Nursing/PSY 110/PSY 110.md',
    },
  ];

  const lessons: LessonNote[] = [
    ...makeLessonsForDeck('bio270', 14, 9, quizBio, 'Nucleic Acid', todayISO),
    ...makeLessonsForDeck('chem216', 15, 12, quizChem, 'Enzyme Kinetics', todayISO),
    ...makeLessonsForDeck('mth101', 12, 10, undefined, 'Ratio & Proportions', todayISO),
    ...makeLessonsForDeck('psy110', 11, 8, quizPsy, 'Cognitive Stages', todayISO),
  ];

  const tasks: VaultTask[] = [
    {
      id: 't-medical-terms',
      title: 'Medical terms',
      due: addDaysISO(todayISO, -7),
      scheduled: addDaysISO(todayISO, -7),
      done: false,
      subjectId: 'bio270',
      tags: ['#bio270'],
      path: '06 - Inbox/TaskForge/Bio270.md',
    },
    {
      id: 't-bio-worksheet',
      title: 'Finish DNA transcription worksheet',
      due: todayISO,
      scheduled: todayISO,
      done: false,
      subjectId: 'bio270',
      tags: ['#bio270'],
      path: '06 - Inbox/TaskForge/Bio270.md',
    },
    {
      id: 't-chem-titration',
      title: 'Log buffer pH titration curves',
      due: addDaysISO(todayISO, 2),
      done: false,
      subjectId: 'chem216',
      tags: ['#chem216'],
      path: '06 - Inbox/TaskForge/Chem216.md',
    },
    {
      id: 't-psy-reading',
      title: 'Summarize Erikson stages note',
      due: addDaysISO(todayISO, 4),
      done: false,
      subjectId: 'psy110',
      tags: ['#psy110'],
      path: '06 - Inbox/TaskForge/Psy110.md',
    },
    {
      id: 't-mth-drill',
      title: 'Practice IV drip rate set (15 problems)',
      due: addDaysISO(todayISO, 6),
      scheduled: addDaysISO(todayISO, 1),
      done: false,
      subjectId: 'mth101',
      tags: ['#mth101'],
      path: '06 - Inbox/TaskForge/Mth101.md',
    },
  ];

  return {
    settings: {
      player: '01',
      haptics: true,
      theme: 'light',
    },
    streak: 0,
    weekDaysActive: [],
    dailyNotesExisting: [],
    decks,
    lessons,
    tasks,
    lesson: {
      subjectId: 'bio270',
      subjectCode: 'BIO 270',
      title: 'Nucleic Acid · Lesson 3',
      notePath: '01 - BS Nursing/BIO 270/Nucleic Acid.md',
      lastEditedISO: `${todayISO}T16:30:00`,
      step: 2,
      total: 5,
    },
  };
}

export function completeTask(state: ArcadeState, taskId: string, todayISO: string): ArcadeState {
  const target = state.tasks.find((t) => t.id === taskId);
  if (!target) return state;

  const nextDone = !target.done;
  const tasks = state.tasks.map((t) =>
    t.id === taskId
      ? {
          ...t,
          done: nextDone,
          doneDate: nextDone ? todayISO : undefined,
        }
      : t,
  );

  let weekDaysActive = state.weekDaysActive;
  let streak = state.streak;

  if (nextDone && !weekDaysActive.includes(todayISO)) {
    weekDaysActive = [...weekDaysActive, todayISO];
    streak = Math.max(1, streak + 1);
  }

  return {
    ...state,
    tasks,
    weekDaysActive,
    streak,
  };
}

export function scheduleTask(state: ArcadeState, taskId: string, dateISO: string): ArcadeState {
  return {
    ...state,
    tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, scheduled: dateISO } : t)),
  };
}

export function toggleLessonStatus(
  state: ArcadeState,
  lessonId: string,
  todayISO: string,
): ArcadeState {
  return {
    ...state,
    lessons: state.lessons.map((l) =>
      l.id === lessonId
        ? {
            ...l,
            status: l.status === 'done' ? 'ongoing' : 'done',
            lastEditedISO: `${todayISO}T20:00:00`,
          }
        : l,
    ),
  };
}

export function setLessonConfidence(
  state: ArcadeState,
  lessonId: string,
  confidence: ConfidenceLevel | undefined,
): ArcadeState {
  return {
    ...state,
    lessons: state.lessons.map((l) =>
      l.id === lessonId
        ? {
            ...l,
            confidence,
          }
        : l,
    ),
  };
}

export function buildQuizEvents(
  decks: SubjectDeck[],
  lessons: LessonNote[],
  todayISO: string,
): QuizEvent[] {
  const grouped = new Map<string, LessonNote[]>();
  for (const l of lessons) {
    if (!l.quizDate) continue;
    if (diffDays(todayISO, l.quizDate) < 0) continue;
    const key = `${l.subjectId}::${l.quizDate}`;
    const bucket = grouped.get(key) ?? [];
    bucket.push(l);
    grouped.set(key, bucket);
  }

  const events: QuizEvent[] = [];
  for (const [key, group] of grouped.entries()) {
    const [subjectId, date] = key.split('::');
    const deck = decks.find((d) => d.id === subjectId);
    const title =
      group.length === 1 ? group[0].topic : `${group[0].topic} + ${group.length - 1} more`;
    events.push({
      id: `quiz-${key}`,
      subjectId,
      subjectCode: deck?.code ?? 'Course',
      title,
      date,
      daysLeft: diffDays(todayISO, date),
      lessonCount: group.length,
      doneCount: group.filter((g) => g.status === 'done').length,
    });
  }

  return events.sort((a, b) => a.date.localeCompare(b.date));
}

export function getUnplannedDeadlines(tasks: VaultTask[], todayISO: string, windowDays = 5): VaultTask[] {
  return tasks.filter((t) => {
    if (t.done || !t.due || t.scheduled) return false;
    const delta = diffDays(todayISO, t.due);
    return delta >= 0 && delta <= windowDays;
  });
}

export function getReviewCandidates(
  lessons: LessonNote[],
  quizzes: QuizEvent[],
  todayISO: string,
): LessonNote[] {
  return [...lessons]
    .map((l) => {
      const daysSince = Math.max(0, diffDays(l.lastEditedISO.slice(0, 10), todayISO));
      const nearQuiz = quizzes.some((q) => q.subjectId === l.subjectId && q.daysLeft <= 10);
      let weight = daysSince + 1;
      if (l.status === 'ongoing') weight += 6;
      if (nearQuiz) weight += 8;
      if (l.confidence === 'shaky') weight += 12;
      else if (l.confidence === 'okay') weight += 4;
      else if (l.confidence === 'solid') weight = Math.max(1, weight - 5);
      return { lesson: l, weight };
    })
    .sort((a, b) => b.weight - a.weight)
    .map((x) => x.lesson);
}

export function pickSurpriseReviewLesson(
  lessons: LessonNote[],
  quizzes: QuizEvent[],
  todayISO: string,
  excludeId?: string,
): LessonNote | undefined {
  const ranked = getReviewCandidates(lessons, quizzes, todayISO);
  if (ranked.length === 0) return undefined;
  const pool =
    excludeId && ranked.length > 1 ? ranked.filter((l) => l.id !== excludeId) : ranked;

  const scored = pool.map((l, idx) => {
    const rankBoost = Math.max(1, pool.length - idx);
    const confBoost = l.confidence === 'shaky' ? 6 : l.confidence === 'okay' ? 2 : 0;
    const statusBoost = l.status === 'ongoing' ? 3 : 0;
    return {
      lesson: l,
      score: rankBoost + confBoost + statusBoost,
    };
  });

  const totalScore = scored.reduce((sum, item) => sum + item.score, 0);
  let r = Math.random() * totalScore;
  for (const item of scored) {
    r -= item.score;
    if (r <= 0) return item.lesson;
  }
  return scored[0]?.lesson;
}
