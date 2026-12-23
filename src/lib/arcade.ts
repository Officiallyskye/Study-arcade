import type { HeroConfig } from './hero-modules';
import { createInitialHobbyEntries } from './hobby-hub';
import { createInitialBudgetEntries } from './budget-hub';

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

export type LessonStatus = 'not-started' | 'ongoing' | 'done';
export type ConfidenceLevel = 'shaky' | 'okay' | 'solid';

export interface SubjectDeck {
  id: string;
  code: string;
  title: string;
  taskTag: string;
  hue: DeckHue;
  icon: DeckIconName | (string & {});
  iconColor?: string;
  notePath: string;
  color?: string;
  year?: number | string;
  semester?: number | string;
  units?: number | string;
  instructor?: string;
  room?: string;
  term?: string;
  lessonFolder?: string;
  lessonTemplate?: string;
  showScores?: boolean;
  anki?: boolean;
  term1?: string;
  term2?: string;
  projects?: string[];
  activities?: string[];
  itemMeta?: Record<string, { icon?: string; color?: string; due?: string; done?: boolean }>;
  gbaShell?: string;
  gbaLcd?: string;
  gbaModel?: string;
  gbaSticker?: string;
  gbaDetailed?: boolean;
  gbaScanlines?: boolean;
  examPlans?: {
    midterm: { date?: string; target?: string; coverage: string[]; notes?: string };
    final: { date?: string; target?: string; coverage: string[]; notes?: string };
  };
}

export interface LessonNote {
  id: string;
  subjectId: string;
  unit: number;
  subUnit?: string;
  topic: string;
  status: LessonStatus;
  year?: number | string;
  semester?: number | string;
  term?: string;
  icon?: string;
  iconColor?: string;
  quizDate?: string;
  quizRaw?: string;
  quizName?: string;
  quizScore?: number;
  quizTotal?: number;
  quizDone?: boolean | null;
  quizPointers?: string;
  confidence?: ConfidenceLevel;
  confidenceFormat?: 'number' | 'text';
  createdISO?: string;
  lastEditedISO: string;
  notePath?: string;
}

export type TaskPriority = 'high' | 'medium' | 'low';
export type ProjectStatus = 'not-started' | 'ongoing' | 'on-hold' | 'completed';

export interface VaultTask {
  id: string;
  title: string;
  due?: string;
  scheduled?: string;
  time?: string;
  createdDate?: string;
  priority?: TaskPriority;
  done: boolean;
  inProgress?: boolean;
  doneDate?: string;
  subjectId?: string;
  project?: string;
  tags: string[];
  path: string;
  line?: number;
}

export interface ArcadeProject {
  id: string;
  name: string;
  path: string;
  subjectId?: string;
  category?: string;
  status: ProjectStatus;
  start?: string;
  due?: string;
  priority?: TaskPriority;
  related?: string[];
  overview?: string;
  updatedISO?: string;
}

export interface ContinueLesson {
  subjectId: string;
  subjectCode?: string;
  title: string;
  notePath?: string;
  createdISO?: string;
  lastEditedISO?: string;
  step: number;
  total: number;
}

export type ArcadeTheme = 'light' | 'dark' | 'auto';
export type ArcadeAnimationMode = 'none' | 'lite' | 'full';
export type ArcadeFontMode = 'arcade' | 'system';
export type ArcadeOutlineMode = 'full' | 'subtle' | 'none';
export type HubTermFilter = 'midterm' | 'final' | 'both';

export interface HubPeriodFilter {
  year: string;
  semester: string;
  term: HubTermFilter;
}

export const DEFAULT_HUB_PERIOD_FILTER: HubPeriodFilter = {
  year: '1',
  semester: '1',
  term: 'midterm',
};

export interface ArcadeSettings {
  player: string;
  haptics: boolean;
  theme?: ArcadeTheme;
  animationMode?: ArcadeAnimationMode;
  fontMode?: ArcadeFontMode;
  outlineMode?: ArcadeOutlineMode;
  subjectPageMargin?: import('./hero-modules').PageMarginPreset;
  syncDeckColors?: boolean;
  showDock?: boolean;
  heroConfig?: HeroConfig;
  hubPeriodFilter?: HubPeriodFilter;
  tasksHub?: import('./tasks-hub').TasksHubNoteSettings;
  hobbyHub?: import('./hobby-hub').HobbyHubNoteSettings;
  budgetHub?: import('./budget-hub').BudgetHubNoteSettings;
  dailyUi?: Partial<import('./daily-note').DailyUiSettings>;
}

export function getAppearanceRootClasses(opts: {
  isDark?: boolean;
  animationMode?: ArcadeAnimationMode;
  fontMode?: ArcadeFontMode;
  outlineMode?: ArcadeOutlineMode;
}): string {
  const anim = opts.animationMode ?? 'full';
  const font = opts.fontMode ?? 'arcade';
  const outline = opts.outlineMode ?? 'full';
  return [
    'pa-root',
    opts.isDark ? 'dark' : '',
    `pa-anim-${anim}`,
    font === 'system' ? 'pa-font-system' : '',
    outline !== 'full' ? `pa-outline-${outline}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export interface ArcadeState {
  settings: ArcadeSettings;
  streak: number;
  weekDaysActive: string[];
  dailyNotesExisting?: string[];
  decks: SubjectDeck[];
  lessons: LessonNote[];
  tasks: VaultTask[];
  projects?: ArcadeProject[];
  lesson: ContinueLesson;
  hobbyEntries?: import('./hobby-hub').HobbyEntry[];
  budgetEntries?: import('./budget-hub').BudgetEntry[];
  dailyCheckIns?: Record<string, import('./daily-note').DailyCheckIn>;
  dockIcons?: Record<string, string>;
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
  period?: { year?: number; semester?: number; splitTerms?: boolean; fixedTerm?: 'midterm' | 'final' },
): LessonNote[] {
  const doneCount = Math.max(0, total - left);
  const list: LessonNote[] = [];
  const halfPoint = Math.ceil(total / 2);
  for (let i = 1; i <= total; i++) {
    const isDone = i <= doneCount;
    const isNotStarted = i > total - 2 && !isDone;
    const isQuizTarget = Boolean(quizDate && (i === doneCount + 1 || i === doneCount + 2));
    const isGradedQuiz1 = i === 1 || i === 2;
    const isGradedQuiz2 = doneCount >= 4 && (i === 3 || i === 4);
    const daysAgo = (total - i) % 16;
    const editDate = addDaysISO(todayISO, -daysAgo);
    const unitNum = Math.ceil(i / 3);
    const subUnitNum = ((i - 1) % 3) + 1;
    const lessonTerm = period?.fixedTerm
      ? period.fixedTerm
      : period?.splitTerms === false
        ? 'final'
        : i <= halfPoint
          ? 'midterm'
          : 'final';
    list.push({
      id: `${subjectId}-l${i}`,
      subjectId,
      unit: unitNum,
      subUnit: String(subUnitNum),
      year: period?.year ?? 1,
      semester: period?.semester ?? 1,
      term: lessonTerm,
      topic:
        i === doneCount + 1 && quizDate
          ? quizTopic
          : i === 1
            ? 'Core Foundations'
            : i === 2
              ? 'Mechanisms & Pathways'
              : `Module ${i} · Clinical Notes`,
      status: isDone ? 'done' : isNotStarted ? 'not-started' : 'ongoing',
      quizDate: isQuizTarget
        ? quizDate
        : isGradedQuiz1
          ? addDaysISO(todayISO, -12)
          : isGradedQuiz2
            ? addDaysISO(todayISO, -5)
            : undefined,
      quizName: isQuizTarget
        ? 'Quiz 3'
        : isGradedQuiz1
          ? 'Quiz 1'
          : isGradedQuiz2
            ? 'Long Quiz'
            : undefined,
      quizScore: isGradedQuiz1 ? 18 : isGradedQuiz2 ? 27 : undefined,
      quizTotal: isGradedQuiz1 ? 20 : isGradedQuiz2 ? 30 : undefined,
      quizDone: isGradedQuiz1 || isGradedQuiz2 ? true : null,
      quizPointers: isQuizTarget
        ? 'Focus on high-yield diagrams, definitions, and comparison tables.'
        : isGradedQuiz1
          ? 'Reviewed organelle structures and active vs passive transport.'
          : undefined,
      icon: (
        ['book-open', 'microscope', 'dna', 'flask-conical', 'heart-pulse', 'brain', 'zap', 'pill'] as const
      )[i % 8],
      confidence: isDone ? 'solid' : i % 3 === 0 ? 'shaky' : i % 2 === 0 ? 'okay' : undefined,
      confidenceFormat: 'number',
      createdISO: `${editDate}T14:00:00`,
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
      color: 'teal',
      icon: 'stethoscope',
      notePath: '01 - BS Nursing/BIO 270/BIO 270.md',
      year: 1,
      semester: 1,
      units: 5,
      room: 'NAB 203',
      instructor: 'Dr. M. Santos',
      term: 'final',
      lessonFolder: '01 - BS Nursing/Lessons/1/BIO 270',
      showScores: true,
      anki: true,
      term1: '1.50',
      gbaShell: 'atomic-purple',
      gbaLcd: 'green',
      gbaModel: 'TP-01',
      gbaSticker: 'yield',
      projects: ['[[Lab Manual Exercises Checklist|Lab Manual]]', '[[Bio Lab Portfolio]]'],
      activities: ['[[Microscopy Worksheet 04|Microscopy WS 4]]', '[[Mitosis Slide Sketch]]'],
      itemMeta: {
        'Lab Manual Exercises Checklist': { icon: 'clipboard-list', color: 'blue', done: false },
        'Bio Lab Portfolio': { icon: 'microscope', color: 'teal', done: true },
        'Microscopy Worksheet 04': {
          icon: 'dna',
          color: 'orange',
          due: addDaysISO(todayISO, 2),
          done: false,
        },
        'Mitosis Slide Sketch': {
          icon: 'layers',
          color: 'green',
          due: addDaysISO(todayISO, -1),
          done: true,
        },
      },
      examPlans: {
        midterm: {
          date: addDaysISO(todayISO, -24),
          target: '1.50',
          coverage: ['Unit 1', 'Unit 2'],
          notes: 'Completed — strong on membrane transport, review enzyme kinetics.',
        },
        final: {
          date: addDaysISO(todayISO, 18),
          target: '1.25',
          coverage: ['Unit 3', 'Unit 4'],
          notes: 'Focus on DNA replication enzymes, transcription, and signal cascades.',
        },
      },
    },
    {
      id: 'chem216',
      code: 'CHEM 216',
      title: 'Organic & Biochemistry',
      taskTag: 'chem216',
      hue: 'green',
      color: 'green',
      icon: 'flask-conical',
      notePath: '01 - BS Nursing/CHEM 216/CHEM 216.md',
      year: 1,
      semester: 1,
      units: 4,
      room: 'SCI 104',
      instructor: 'Prof. R. Cruz',
      term: 'final',
      lessonFolder: '01 - BS Nursing/Lessons/1/CHEM 216',
      showScores: true,
      anki: true,
      term1: '1.75',
      gbaShell: 'green',
      gbaLcd: 'green',
      gbaModel: 'CHM-216',
      gbaSticker: 'study',
      projects: ['[[Titration Lab Report]]'],
      activities: ['[[Functional Groups Drill]]'],
    },
    {
      id: 'mth101',
      code: 'MTH 101',
      title: 'Dosage & Biostatistics',
      taskTag: 'mth101',
      hue: 'terra',
      color: 'orange',
      icon: 'box',
      notePath: '01 - BS Nursing/MTH 101/MTH 101.md',
      year: 1,
      semester: 1,
      units: 3,
      room: 'RM 308',
      term: 'final',
      lessonFolder: '01 - BS Nursing/Lessons/1/MTH 101',
      showScores: true,
      gbaShell: 'orange',
      gbaLcd: 'cream',
      gbaModel: 'MTH-101',
      gbaSticker: 'clinical',
      projects: ['[[IV Drip Drill Sheet]]'],
      activities: ['[[Pediatric Dose Practice Set]]'],
    },
    {
      id: 'psy110',
      code: 'PSY 110',
      title: 'Developmental Psychology',
      taskTag: 'psy110',
      hue: 'violet',
      color: 'violet',
      icon: 'brain',
      notePath: '01 - BS Nursing/PSY 110/PSY 110.md',
      year: 1,
      semester: 1,
      units: 3,
      room: 'HUM 211',
      gbaShell: 'indigo',
      gbaLcd: 'amber',
      gbaModel: 'PSY-110',
      gbaSticker: 'cozy',
      term: 'final',
      lessonFolder: '01 - BS Nursing/Lessons/1/PSY 110',
      showScores: true,
      projects: ['[[Erikson Case Study]]', '[[Observation Reflection]]'],
    },
    {
      id: 'ncm103',
      code: 'NCM 103',
      title: 'Fundamentals of Nursing',
      taskTag: 'ncm103',
      hue: 'teal',
      color: 'cyan',
      icon: 'heart-pulse',
      notePath: '01 - BS Nursing/NCM 103/NCM 103.md',
      year: 1,
      semester: 2,
      units: 5,
      room: 'SKL 101',
      instructor: 'Prof. L. Reyes',
      term: 'midterm',
      lessonFolder: '01 - BS Nursing/Lessons/1/NCM 103',
      showScores: true,
      anki: true,
      term1: '1.25',
      gbaShell: 'glacier',
      gbaLcd: 'cyan',
      gbaModel: 'NCM-103',
      gbaSticker: 'clinical',
      projects: ['[[Vital Signs Return Demo]]'],
    },
    {
      id: 'anp201',
      code: 'ANP 201',
      title: 'Pathophysiology & Care',
      taskTag: 'anp201',
      hue: 'terra',
      color: 'rose',
      icon: 'dna',
      notePath: '01 - BS Nursing/ANP 201/ANP 201.md',
      year: 2,
      semester: 1,
      units: 4,
      room: 'MED 202',
      instructor: 'Dr. A. Lim',
      term: 'final',
      lessonFolder: '01 - BS Nursing/Lessons/2/ANP 201',
      showScores: true,
      anki: true,
      term1: '1.50',
      gbaShell: 'sakura',
      gbaLcd: 'rose',
      gbaModel: 'ANP-201',
      gbaSticker: 'yield',
      projects: ['[[Inflammation Case Map]]'],
    },
  ];

  const lessons: LessonNote[] = [
    ...makeLessonsForDeck('bio270', 12, 7, quizBio, 'Nucleic Acid', todayISO, { year: 1, semester: 1, splitTerms: true }),
    ...makeLessonsForDeck('chem216', 12, 8, quizChem, 'Enzyme Kinetics', todayISO, { year: 1, semester: 1, splitTerms: true }),
    ...makeLessonsForDeck('mth101', 9, 6, undefined, 'Ratio & Proportions', todayISO, { year: 1, semester: 1, splitTerms: true }),
    ...makeLessonsForDeck('psy110', 9, 5, quizPsy, 'Cognitive Stages', todayISO, { year: 1, semester: 1, splitTerms: true }),
    ...makeLessonsForDeck('ncm103', 8, 4, addDaysISO(todayISO, 6), 'Asepsis & Infection Control', todayISO, { year: 1, semester: 2, fixedTerm: 'midterm' }),
    ...makeLessonsForDeck('anp201', 10, 6, addDaysISO(todayISO, 9), 'Renal Fluid Balance', todayISO, { year: 2, semester: 1, fixedTerm: 'final' }),
  ];

  const projects: ArcadeProject[] = [
    {
      id: 'proj-lab-manual',
      name: 'Lab Manual Exercises Checklist',
      path: '01 - BS Nursing/BIO 270/Lab Manual Exercises Checklist.md',
      subjectId: 'bio270',
      category: 'BIO 270',
      status: 'ongoing',
      start: addDaysISO(todayISO, -6),
      due: addDaysISO(todayISO, 9),
      priority: 'high',
      related: ['[[BIO 270]]', '[[Microscopy Worksheet 04]]'],
      overview: 'Complete bench plates 1–6, microscope calibration logs, and pre-lab sketches before practical validation.',
      updatedISO: `${todayISO}T14:00:00`,
    },
    {
      id: 'proj-bio-portfolio',
      name: 'Bio Lab Portfolio',
      path: '01 - BS Nursing/BIO 270/Bio Lab Portfolio.md',
      subjectId: 'bio270',
      category: 'BIO 270',
      status: 'completed',
      start: addDaysISO(todayISO, -20),
      due: addDaysISO(todayISO, -2),
      priority: 'medium',
      overview: 'Compiled stained cell micrographs and rubric reflection sheets.',
      updatedISO: `${addDaysISO(todayISO, -2)}T17:15:00`,
    },
    {
      id: 'proj-titration',
      name: 'Titration Lab Report',
      path: '01 - BS Nursing/CHEM 216/Titration Lab Report.md',
      subjectId: 'chem216',
      category: 'CHEM 216',
      status: 'ongoing',
      start: addDaysISO(todayISO, -2),
      due: addDaysISO(todayISO, 5),
      priority: 'high',
      related: ['[[CHEM 216]]', '[[Functional Groups Drill]]'],
      overview: 'Analyze weak acid titration curve inflection points and Henderson-Hasselbalch calculations.',
      updatedISO: `${todayISO}T11:30:00`,
    },
    {
      id: 'proj-iv-drip',
      name: 'IV Drip Drill Sheet',
      path: '01 - BS Nursing/MTH 101/IV Drip Drill Sheet.md',
      subjectId: 'mth101',
      category: 'MTH 101',
      status: 'not-started',
      start: addDaysISO(todayISO, 1),
      due: addDaysISO(todayISO, 7),
      priority: 'medium',
      overview: '15 clinical drip rate and pediatric weight-based dosage practice problems.',
      updatedISO: `${addDaysISO(todayISO, -1)}T09:00:00`,
    },
    {
      id: 'proj-erikson',
      name: 'Erikson Case Study',
      path: '01 - BS Nursing/PSY 110/Erikson Case Study.md',
      subjectId: 'psy110',
      category: 'PSY 110',
      status: 'on-hold',
      start: addDaysISO(todayISO, -4),
      due: addDaysISO(todayISO, 11),
      priority: 'low',
      overview: 'Stage mapping interview notes waiting on clinical preceptor feedback.',
      updatedISO: `${addDaysISO(todayISO, -3)}T16:10:00`,
    },
    {
      id: 'proj-vital-signs',
      name: 'Vital Signs Return Demo',
      path: '01 - BS Nursing/NCM 103/Vital Signs Return Demo.md',
      subjectId: 'ncm103',
      category: 'NCM 103',
      status: 'ongoing',
      start: todayISO,
      due: addDaysISO(todayISO, 6),
      priority: 'high',
      overview: 'Check-off sequence for BP auscultation, radial/apical pulse, respiration, and documentation.',
      updatedISO: `${todayISO}T08:45:00`,
    },
  ];

  const tasks: VaultTask[] = [
    {
      id: 't-medical-terms',
      title: 'Medical terms glossary flashcards',
      due: addDaysISO(todayISO, -3),
      priority: 'high',
      done: false,
      subjectId: 'bio270',
      project: 'Lab Manual Exercises Checklist',
      tags: ['#bio270'],
      path: '06 - Inbox/TaskForge/Bio270.md',
    },
    {
      id: 't-bio-worksheet',
      title: 'Finish DNA transcription worksheet',
      due: todayISO,
      scheduled: todayISO,
      priority: 'high',
      done: false,
      subjectId: 'bio270',
      project: 'Lab Manual Exercises Checklist',
      tags: ['#bio270'],
      path: '06 - Inbox/TaskForge/Bio270.md',
    },
    {
      id: 't-bio-inproject-1',
      title: 'Verify oil immersion lens cleaning checklist',
      priority: 'low',
      done: true,
      doneDate: addDaysISO(todayISO, -1),
      subjectId: 'bio270',
      project: 'Lab Manual Exercises Checklist',
      tags: ['#bio270'],
      path: '01 - BS Nursing/BIO 270/Lab Manual Exercises Checklist.md',
      line: 14,
    },
    {
      id: 't-ncm-vitals',
      title: 'Pack BP cuff & stethoscope for return demo',
      scheduled: todayISO,
      due: addDaysISO(todayISO, 2),
      priority: 'medium',
      done: false,
      subjectId: 'ncm103',
      project: 'Vital Signs Return Demo',
      tags: ['#ncm103'],
      path: '06 - Inbox/TaskForge/Ncm103.md',
    },
    {
      id: 't-ncm-inproject-1',
      title: 'Time 60-second apical pulse count on partner',
      scheduled: addDaysISO(todayISO, 1),
      priority: 'medium',
      done: false,
      subjectId: 'ncm103',
      project: 'Vital Signs Return Demo',
      tags: ['#ncm103'],
      path: '01 - BS Nursing/NCM 103/Vital Signs Return Demo.md',
      line: 12,
    },
    {
      id: 't-chem-titration',
      title: 'Log buffer pH titration curves',
      due: addDaysISO(todayISO, 2),
      priority: 'high',
      done: false,
      subjectId: 'chem216',
      project: 'Titration Lab Report',
      tags: ['#chem216'],
      path: '06 - Inbox/TaskForge/Chem216.md',
    },
    {
      id: 't-chem-inproject-done',
      title: 'Standardize NaOH burette molarity table',
      done: true,
      doneDate: addDaysISO(todayISO, -1),
      priority: 'medium',
      subjectId: 'chem216',
      project: 'Titration Lab Report',
      tags: ['#chem216'],
      path: '01 - BS Nursing/CHEM 216/Titration Lab Report.md',
      line: 10,
    },
    {
      id: 't-psy-reading',
      title: 'Summarize Erikson stages note',
      due: addDaysISO(todayISO, 4),
      priority: 'low',
      done: false,
      subjectId: 'psy110',
      project: 'Erikson Case Study',
      tags: ['#psy110'],
      path: '06 - Inbox/TaskForge/Psy110.md',
    },
    {
      id: 't-mth-drill',
      title: 'Practice IV drip rate set (15 problems)',
      due: addDaysISO(todayISO, 6),
      scheduled: addDaysISO(todayISO, 1),
      priority: 'medium',
      done: false,
      subjectId: 'mth101',
      project: 'IV Drip Drill Sheet',
      tags: ['#mth101'],
      path: '06 - Inbox/TaskForge/Mth101.md',
    },
    {
      id: 't-anp-diagram',
      title: 'Annotate nephron filtration flowchart',
      scheduled: addDaysISO(todayISO, 10),
      due: addDaysISO(todayISO, 14),
      priority: 'low',
      done: false,
      subjectId: 'anp201',
      tags: ['#anp201'],
      path: '06 - Inbox/TaskForge/Anp201.md',
    },
    {
      id: 't-backlog-binder',
      title: 'Print laminated clinical normal lab values card',
      priority: 'low',
      done: false,
      subjectId: 'ncm103',
      tags: ['#ncm103'],
      path: '06 - Inbox/TaskForge/General.md',
    },
    {
      id: 't-completed-bio-quiz',
      title: 'Review cell membrane transport flashcards',
      done: true,
      doneDate: todayISO,
      priority: 'medium',
      subjectId: 'bio270',
      project: 'Bio Lab Portfolio',
      tags: ['#bio270'],
      path: '06 - Inbox/TaskForge/Bio270.md',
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
    projects,
    hobbyEntries: createInitialHobbyEntries(todayISO),
    budgetEntries: createInitialBudgetEntries(todayISO),
    lesson: {
      subjectId: 'bio270',
      subjectCode: 'BIO 270',
      title: 'Nucleic Acid · Lesson 3',
      notePath: '01 - BS Nursing/BIO 270/Nucleic Acid.md',
      createdISO: `${todayISO}T14:00:00`,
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
          inProgress: nextDone ? false : false,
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
    tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, scheduled: dateISO || undefined } : t)),
  };
}

export function addTaskItem(
  state: ArcadeState,
  payload: {
    title: string;
    subjectId?: string;
    project?: string;
    scheduled?: string;
    due?: string;
    priority?: TaskPriority;
    inProgress?: boolean;
    path?: string;
  },
): ArcadeState {
  const cleanTitle = payload.title.trim();
  if (!cleanTitle) return state;
  const deck = payload.subjectId
    ? state.decks.find((d) => d.id === payload.subjectId)
    : undefined;
  const nextTask: VaultTask = {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: cleanTitle,
    subjectId: deck?.id ?? payload.subjectId,
    project: payload.project?.trim() || undefined,
    scheduled: payload.scheduled || undefined,
    due: payload.due || undefined,
    priority: payload.priority,
    done: false,
    inProgress: payload.inProgress || undefined,
    tags: deck ? [`#${deck.taskTag}`] : [],
    path: payload.path || '06 - Inbox/TaskForge/Tasks Inbox.md',
  };
  return {
    ...state,
    tasks: [nextTask, ...state.tasks],
  };
}

export function updateTaskItemMeta(
  state: ArcadeState,
  taskId: string,
  patch: {
    title?: string;
    scheduled?: string | null;
    due?: string | null;
    project?: string | null;
    priority?: TaskPriority | null;
    inProgress?: boolean | null;
    done?: boolean;
  },
  todayISO?: string,
): ArcadeState {
  const effectiveToday = todayISO || iso(new Date());
  let toggledDoneOn = false;
  const tasks = state.tasks.map((t) => {
    if (t.id !== taskId) return t;
    const nextDone = patch.done !== undefined ? patch.done : t.done;
    if (nextDone && !t.done) toggledDoneOn = true;
    const nextInProgress =
      nextDone
        ? false
        : patch.inProgress !== undefined
          ? Boolean(patch.inProgress)
          : t.inProgress;
    const nextDoneDate =
      patch.done !== undefined
        ? patch.done
          ? t.doneDate || effectiveToday
          : undefined
        : t.doneDate;
    return {
      ...t,
      title: patch.title !== undefined && patch.title.trim() ? patch.title.trim() : t.title,
      scheduled: patch.scheduled !== undefined ? patch.scheduled || undefined : t.scheduled,
      due: patch.due !== undefined ? patch.due || undefined : t.due,
      project: patch.project !== undefined ? patch.project || undefined : t.project,
      priority: patch.priority !== undefined ? patch.priority || undefined : t.priority,
      done: nextDone,
      inProgress: nextInProgress || undefined,
      doneDate: nextDoneDate,
    };
  });

  let weekDaysActive = state.weekDaysActive;
  let streak = state.streak;
  if (toggledDoneOn && !weekDaysActive.includes(effectiveToday)) {
    weekDaysActive = [...weekDaysActive, effectiveToday];
    streak = Math.max(1, streak + 1);
  }

  return {
    ...state,
    tasks,
    weekDaysActive,
    streak,
  };
}

export function bulkScheduleTasks(
  state: ArcadeState,
  taskIds: string[],
  dateISO: string,
): ArcadeState {
  const idSet = new Set(taskIds);
  return {
    ...state,
    tasks: state.tasks.map((t) =>
      idSet.has(t.id) ? { ...t, scheduled: dateISO || undefined } : t,
    ),
  };
}

export function addProjectItem(
  state: ArcadeState,
  payload: {
    name: string;
    subjectId?: string;
    category?: string;
    status?: ProjectStatus;
    start?: string;
    due?: string;
    priority?: TaskPriority;
    overview?: string;
    initialSubtask?: string;
    path?: string;
  },
  todayISO: string,
): ArcadeState {
  const cleanName = payload.name.trim();
  if (!cleanName) return state;
  const deck = payload.subjectId
    ? state.decks.find((d) => d.id === payload.subjectId)
    : undefined;
  const safeName = cleanName.replace(/[\\/:*?"<>|]/g, '-');
  const notePath =
    payload.path ||
    (deck
      ? `01 - BS Nursing/${deck.code}/${safeName}.md`
      : `04 - Projects/${safeName}.md`);

  const nextProject: ArcadeProject = {
    id: notePath,
    name: cleanName,
    path: notePath,
    subjectId: deck?.id ?? payload.subjectId,
    category: payload.category?.trim() || deck?.code,
    status: payload.status ?? 'ongoing',
    start: payload.start || todayISO,
    due: payload.due || undefined,
    priority: payload.priority,
    overview: payload.overview?.trim() || undefined,
    updatedISO: `${todayISO}T12:00:00`,
  };

  let nextTasks = state.tasks;
  if (payload.initialSubtask?.trim()) {
    const subTask: VaultTask = {
      id: `${notePath}::sub-${Date.now()}`,
      title: payload.initialSubtask.trim(),
      subjectId: nextProject.subjectId,
      project: nextProject.name,
      priority: payload.priority,
      done: false,
      tags: deck ? [`#${deck.taskTag}`] : [],
      path: notePath,
    };
    nextTasks = [subTask, ...state.tasks];
  }

  return {
    ...state,
    projects: [nextProject, ...(state.projects ?? [])],
    tasks: nextTasks,
  };
}

export function updateProjectItem(
  state: ArcadeState,
  projectId: string,
  patch: Partial<Omit<ArcadeProject, 'id' | 'path'>>,
  todayISO: string,
): ArcadeState {
  return {
    ...state,
    projects: (state.projects ?? []).map((p) => {
      if (p.id !== projectId && p.path !== projectId) return p;
      return {
        ...p,
        ...patch,
        updatedISO: `${todayISO}T12:00:00`,
      };
    }),
  };
}

export function toggleLessonStatus(
  state: ArcadeState,
  lessonId: string,
  todayISO: string,
  explicitNext?: LessonStatus,
): ArcadeState {
  return {
    ...state,
    lessons: state.lessons.map((l) => {
      if (l.id !== lessonId) return l;
      const next: LessonStatus =
        explicitNext ??
        (l.status === 'not-started'
          ? 'ongoing'
          : l.status === 'ongoing'
            ? 'done'
            : 'not-started');
      return {
        ...l,
        status: next,
        lastEditedISO: `${todayISO}T20:00:00`,
      };
    }),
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

const VALID_PERIOD_YEARS = new Set(['1', '2', '3', '4']);
const VALID_PERIOD_SEMESTERS = new Set(['1', '2']);

export function normalizeHubPeriodFilter(raw?: Partial<HubPeriodFilter> | null): HubPeriodFilter {
  const rawYear = typeof raw?.year === 'string' ? raw.year.trim() : '';
  const year = VALID_PERIOD_YEARS.has(rawYear) ? rawYear : DEFAULT_HUB_PERIOD_FILTER.year;
  const rawSem = typeof raw?.semester === 'string' ? raw.semester.trim() : '';
  const semester = VALID_PERIOD_SEMESTERS.has(rawSem)
    ? rawSem
    : DEFAULT_HUB_PERIOD_FILTER.semester;
  const term: HubTermFilter =
    raw?.term === 'midterm' || raw?.term === 'final' || raw?.term === 'both'
      ? raw.term
      : 'midterm';
  return { year, semester, term };
}

export function getPeriodOptions(decks: SubjectDeck[]): {
  years: string[];
  semesters: string[];
} {
  void decks;
  return {
    years: ['1', '2', '3', '4'],
    semesters: ['1', '2'],
  };
}

export function filterArcadeStateByPeriod(
  state: ArcadeState,
  rawFilter?: Partial<HubPeriodFilter> | null,
): ArcadeState {
  const filter = normalizeHubPeriodFilter(rawFilter);

  const decks = state.decks.filter((deck) => {
    const dYear = deck.year !== undefined && deck.year !== null ? String(deck.year).trim() : '1';
    const dSem =
      deck.semester !== undefined && deck.semester !== null ? String(deck.semester).trim() : '1';
    if (dYear !== filter.year) return false;
    if (dSem !== filter.semester) return false;
    if (filter.term === 'both') return true;

    const deckTerm = String(deck.term ?? '').trim().toLowerCase();
    const deckLessons = state.lessons.filter((l) => l.subjectId === deck.id);
    const hasMatchingLesson = deckLessons.some(
      (l) => String(l.term ?? '').trim().toLowerCase() === filter.term,
    );
    const hasMidtermPlan = Boolean(deck.examPlans?.midterm?.date || deck.term1);
    const hasFinalPlan = Boolean(deck.examPlans?.final?.date || deck.term2);

    if (deckTerm === 'all' || deckTerm === filter.term || hasMatchingLesson) {
      return true;
    }
    if (filter.term === 'midterm' && hasMidtermPlan) return true;
    if (filter.term === 'final' && (hasFinalPlan || !deckTerm)) return true;
    return false;
  });

  const deckById = new Map(decks.map((d) => [d.id, d]));

  const lessons = state.lessons.filter((lesson) => {
    const deck = deckById.get(lesson.subjectId);
    if (!deck) return false;
    if (filter.term === 'both') return true;
    const lessonTerm = String(lesson.term ?? '').trim().toLowerCase();
    const deckTerm = String(deck.term ?? '').trim().toLowerCase();
    if (lessonTerm) return lessonTerm === filter.term;
    if (deckTerm === 'all') return true;
    if (deckTerm) return deckTerm === filter.term;
    return filter.term === 'final';
  });

  const tasks = state.tasks.filter((task) => {
    if (!task.subjectId) return true;
    return deckById.has(task.subjectId);
  });

  const newestLesson = [...lessons].sort((a, b) =>
    (b.createdISO ?? b.lastEditedISO).localeCompare(a.createdISO ?? a.lastEditedISO),
  )[0];

  let nextContinue = state.lesson;
  if (newestLesson) {
    const matchedDeck = deckById.get(newestLesson.subjectId);
    const deckLessons = lessons.filter((l) => l.subjectId === newestLesson.subjectId);
    nextContinue = {
      subjectId: newestLesson.subjectId,
      subjectCode: matchedDeck?.code,
      title: newestLesson.topic,
      notePath: newestLesson.notePath,
      createdISO: newestLesson.createdISO ?? newestLesson.lastEditedISO,
      lastEditedISO: newestLesson.lastEditedISO,
      step: deckLessons.filter((l) => l.status === 'done').length,
      total: Math.max(1, deckLessons.length),
    };
  } else if (!deckById.has(state.lesson.subjectId) && decks[0]) {
    nextContinue = {
      subjectId: decks[0].id,
      subjectCode: decks[0].code,
      title: decks[0].title,
      notePath: decks[0].notePath,
      step: 0,
      total: 1,
    };
  }

  return {
    ...state,
    decks,
    lessons,
    tasks,
    lesson: nextContinue,
  };
}

