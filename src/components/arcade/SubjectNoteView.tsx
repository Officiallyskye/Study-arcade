import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  FileText,
  X,
} from 'lucide-react';
import {
  ConfidenceLevel,
  LessonStatus,
  VaultTask,
  formatShortDate,
} from '@/src/lib/arcade';
import {
  PageMarginPreset,
  getPageMarginClass,
  normalizePageMargin,
} from '@/src/lib/hero-modules';
import {
  DedupedQuizRecord,
  NewLessonPayload,
  QuizUpdatePayload,
  SubjectCollectionItemMeta,
  SubjectColorPreset,
  SubjectExamPlans,
  SubjectItemIconId,
  SubjectLessonRecord,
  SubjectNoteMetadata,
  SubjectProjectItem,
  VaultImageCandidate,
  VaultSearchCandidate,
  buildSampleLessonMarkdown,
  buildSubjectTemplateMarkdown,
  collectUniqueQuizzes,
  formatScoreNum,
  getLessonQuiz,
  getSubjectColorPalette,
  normalizeExamPlans,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import {
  CollectionFilter,
  ConsoleExtension,
  ConsoleScreenMode,
  GbaConfigPatch,
  KeypadTargetField,
  LessonFilter,
  QuizDraftState,
  QuizOsView,
  SubjectGbaHeader,
} from './SubjectGbaHeader';
import { SubjectInventoryBinder } from './SubjectInventoryBinder';
import { SubjectCollectionCase } from './SubjectCollectionCase';
import { SubjectQuizKeypad } from './SubjectQuizKeypad';

export interface SubjectNoteViewProps {
  meta: SubjectNoteMetadata;
  lessons: SubjectLessonRecord[];
  projects: SubjectProjectItem[];
  activities?: SubjectProjectItem[];
  today: string;
  folderMissing?: boolean;
  emptyDiagnostic?: string;
  isWebPreview?: boolean;
  webTasks?: VaultTask[];
  refreshTick?: number;
  pageMargin?: PageMarginPreset;
  onChangePageMargin?: (preset: PageMarginPreset) => void;
  onRenderLessonMarkdown?: (
    containerEl: HTMLElement,
    lessonPath: string,
  ) => Promise<{ empty: boolean; cleanup: () => void }>;
  onBackHome?: () => void;
  onToggleTask?: (taskId: string) => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onChangeColor: (color: SubjectColorPreset) => void | Promise<void>;
  onToggleShowScores: (show: boolean) => void | Promise<void>;
  onChangeGbaConfig?: (patch: GbaConfigPatch) => void | Promise<void>;
  onChangeLessonStatus: (
    lessonId: string,
    nextStatus: LessonStatus,
  ) => void | Promise<void>;
  onChangeLessonConfidence: (
    lessonId: string,
    confidence: ConfidenceLevel | undefined,
  ) => void | Promise<void>;
  onChangeLessonIcon?: (
    lessonId: string,
    icon: SubjectItemIconId,
  ) => void | Promise<void>;
  onCreateLesson: (payload: NewLessonPayload) => Promise<string | null>;
  onSaveQuiz: (payload: QuizUpdatePayload) => void | Promise<void>;
  onSearchVaultNotes: (query: string) => VaultSearchCandidate[];
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onResolveAssetUrl?: (raw: string) => string | undefined;
  onAddExistingProject: (candidate: VaultSearchCandidate) => void | Promise<void>;
  onCreateProject: (name: string) => Promise<string | null>;
  onRemoveProject: (projectKey: string) => void | Promise<void>;
  onAddExistingActivity?: (
    candidate: VaultSearchCandidate,
  ) => void | Promise<void>;
  onCreateActivity?: (
    name: string,
    opts?: { asProject?: boolean },
  ) => Promise<string | null>;
  onRemoveActivity?: (activityKey: string) => void | Promise<void>;
  onUpdateItemMeta?: (
    itemPath: string,
    patch: SubjectCollectionItemMeta,
  ) => void | Promise<void>;
  onSaveExamPlan?: (
    plans: SubjectExamPlans,
    termGrades?: { term1?: string; term2?: string },
  ) => void | Promise<void>;
}

const LESSON_FILTER_ORDER: LessonFilter[] = [
  'all',
  'not-started',
  'ongoing',
  'done',
  'shaky',
  'okay',
  'solid',
  'quiz',
];

const PLAN_STEP_ORDER: QuizOsView[] = [
  'plan-name',
  'plan-lessons',
  'plan-date',
  'plan-score',
];

function numericSort(a?: string | number, b?: string | number): number {
  const na = parseFloat(String(a ?? ''));
  const nb = parseFloat(String(b ?? ''));
  const va = Number.isNaN(na) ? 999 : na;
  const vb = Number.isNaN(nb) ? 999 : nb;
  return va - vb;
}

function emptyQuizDraft(): QuizDraftState {
  return {
    editingKey: null,
    prevLessonIds: [],
    selectedIds: [],
    name: '',
    date: '',
    score: '',
    total: '',
    explicitDone: null,
    pointers: '',
    msg: null,
  };
}

interface PreviewWindowNote {
  title: string;
  subtitle: string;
  path: string;
  markdown: string;
}

/** Lightweight, safe Markdown renderer for Web Preview's retro Mac OS quick-preview modal. */
function renderSimpleMarkdown(md: string): React.ReactNode {
  const lines = md.split(/\r?\n/);
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2.5" />;
    if (trimmed.startsWith('### ')) {
      return (
        <h3 key={i} className="mt-3 mb-1 font-display text-sm font-bold text-[#231F1C]">
          {trimmed.slice(4)}
        </h3>
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h2
          key={i}
          className="mt-3.5 mb-1.5 border-b border-[#D8CBB3] pb-0.5 font-display text-base font-bold text-[#231F1C]"
        >
          {trimmed.slice(3)}
        </h2>
      );
    }
    if (trimmed.startsWith('# ')) {
      return (
        <h1 key={i} className="mb-2 font-display text-lg font-bold text-[#231F1C]">
          {trimmed.slice(2)}
        </h1>
      );
    }
    if (trimmed.startsWith('> ')) {
      return (
        <blockquote
          key={i}
          className="my-1.5 rounded-r-lg border-l-[3px] border-[#231F1C] bg-[#F4ECD9] px-3 py-1.5 text-xs italic text-[#4A423B]"
        >
          {trimmed.slice(2)}
        </blockquote>
      );
    }
    if (/^[-*]\s+\[[xX ]\]\s+/.test(trimmed)) {
      const checked = /^[-*]\s+\[[xX]\]/.test(trimmed);
      const text = trimmed.replace(/^[-*]\s+\[[xX ]\]\s+/, '');
      return (
        <div key={i} className="flex items-start gap-2 py-0.5 text-xs text-[#231F1C]">
          <span
            className={`mt-0.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border border-[#231F1C] ${
              checked ? 'bg-[#2FA4A0] text-white' : 'bg-[#FFFCF0]'
            }`}
          >
            {checked && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
          </span>
          <span className={checked ? 'line-through text-[#7B7166]' : ''}>{text}</span>
        </div>
      );
    }
    if (/^[-*]\s+/.test(trimmed)) {
      return (
        <div key={i} className="flex items-start gap-2 py-0.5 text-xs text-[#231F1C]">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#231F1C]" />
          <span>{trimmed.slice(2)}</span>
        </div>
      );
    }
    return (
      <p key={i} className="text-xs leading-relaxed text-[#38312B]">
        {trimmed}
      </p>
    );
  });
}

export const SubjectNoteView: React.FC<SubjectNoteViewProps> = ({
  meta,
  lessons,
  projects,
  activities = [],
  today,
  folderMissing = false,
  emptyDiagnostic,
  isWebPreview = false,
  pageMargin,
  onChangePageMargin,
  onBackHome,
  onOpenNote,
  onChangeColor,
  onToggleShowScores,
  onChangeGbaConfig,
  onChangeLessonStatus,
  onChangeLessonConfidence,
  onChangeLessonIcon,
  onCreateLesson,
  onSaveQuiz,
  onSearchVaultNotes,
  onSearchVaultImages,
  onResolveAssetUrl,
  onAddExistingProject,
  onCreateProject,
  onRemoveProject,
  onAddExistingActivity,
  onCreateActivity,
  onRemoveActivity,
  onUpdateItemMeta,
  onSaveExamPlan,
}) => {
  const palette = getSubjectColorPalette(
    normalizeSubjectColor(meta.gbaShell ?? meta.color, 'orange'),
  );
  const resolvedMargin = pageMargin ? normalizePageMargin(pageMargin) : 'balanced';
  const embeddedMarginClass =
    !isWebPreview && pageMargin ? `mx-auto ${getPageMarginClass(resolvedMargin)}` : '';

  // Unified Console OS & Physical Extension state
  const [screen, setScreen] = useState<ConsoleScreenMode>('home');
  const [extension, setExtension] = useState<ConsoleExtension>('none');

  // Search & filter state (lives inside the console screen, filters inventory below)
  const [searchQuery, setSearchQuery] = useState('');
  const [lessonFilter, setLessonFilter] = useState<LessonFilter>('all');

  // Collection manager state (lives inside console screen; pure physical case slides down)
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>('all');
  const [collectionEditMode, setCollectionEditMode] = useState(false);
  const [collectionAddKind, setCollectionAddKind] = useState<'project' | 'activity' | null>(
    null,
  );
  const [activityCreateAsProject, setActivityCreateAsProject] = useState(false);
  const [collectionQuery, setCollectionQuery] = useState('');
  const [collectionMsg, setCollectionMsg] = useState<string | null>(null);

  // Quiz & Exam OS state (lives inside console screen; physical keypad slides down)
  const [quizView, setQuizView] = useState<QuizOsView>('menu');
  const [quizListFilter, setQuizListFilter] = useState<'all' | 'upcoming' | 'done'>('all');
  const [quizDraft, setQuizDraft] = useState<QuizDraftState>(emptyQuizDraft);
  const [keypadTarget, setKeypadTarget] = useState<KeypadTargetField>('score');
  const [examDraft, setExamDraft] = useState<SubjectExamPlans>(() =>
    normalizeExamPlans(meta.examPlans),
  );
  const [term1Draft, setTerm1Draft] = useState(meta.term1 ?? '');
  const [term2Draft, setTerm2Draft] = useState(meta.term2 ?? '');
  const [examSaved, setExamSaved] = useState(false);

  // Template copy state (used inside console LCD settings screen on web)
  const [copiedTpl, setCopiedTpl] = useState(false);

  // Popup Modals
  const [newLessonModalOpen, setNewLessonModalOpen] = useState(false);
  const [newUnit, setNewUnit] = useState('1');
  const [newSubUnit, setNewSubUnit] = useState('1');
  const [newTopic, setNewTopic] = useState('');
  const [newLessonMsg, setNewLessonMsg] = useState<string | null>(null);
  const [creatingLesson, setCreatingLesson] = useState(false);

  const [previewNote, setPreviewNote] = useState<PreviewWindowNote | null>(null);

  useEffect(() => {
    setExamDraft(normalizeExamPlans(meta.examPlans));
    setTerm1Draft(meta.term1 ?? '');
    setTerm2Draft(meta.term2 ?? '');
  }, [meta.examPlans, meta.term1, meta.term2]);

  // Escape key closes active popup modals
  useEffect(() => {
    if (!previewNote && !newLessonModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewNote(null);
        setNewLessonModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewNote, newLessonModalOpen]);

  const sortedLessons = useMemo(
    () =>
      [...lessons].sort((a, b) => {
        const uDiff = numericSort(a.unit, b.unit);
        if (uDiff !== 0) return uDiff;
        const sDiff = numericSort(a.subUnit, b.subUnit);
        if (sDiff !== 0) return sDiff;
        return a.topic.localeCompare(b.topic);
      }),
    [lessons],
  );

  const counts = useMemo(() => {
    let done = 0;
    let ongoing = 0;
    let notStarted = 0;
    let shaky = 0;
    for (const l of sortedLessons) {
      if (l.status === 'done') done++;
      else if (l.status === 'ongoing') ongoing++;
      else notStarted++;
      if (l.confidence === 'shaky') shaky++;
    }
    return { done, ongoing, notStarted, shaky };
  }, [sortedLessons]);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedLessons.filter((l) => {
      if (lessonFilter === 'not-started' && l.status !== 'not-started') return false;
      if (lessonFilter === 'ongoing' && l.status !== 'ongoing') return false;
      if (lessonFilter === 'done' && l.status !== 'done') return false;
      if (lessonFilter === 'shaky' && l.confidence !== 'shaky') return false;
      if (lessonFilter === 'okay' && l.confidence !== 'okay') return false;
      if (lessonFilter === 'solid' && l.confidence !== 'solid') return false;
      if (lessonFilter === 'quiz' && !getLessonQuiz(l, today)) return false;
      if (q) {
        const hay = `${l.topic} unit ${l.unit} ${l.subUnit ?? ''} ${l.quizName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedLessons, lessonFilter, searchQuery, today]);

  const uniqueQuizzes = useMemo(
    () => collectUniqueQuizzes(sortedLessons, today),
    [sortedLessons, today],
  );

  const nextQuiz = useMemo(
    () =>
      uniqueQuizzes
        .filter((q) => !q.done && q.date && q.diffDays !== null && q.diffDays >= 0)
        .sort((a, b) => (a.diffDays ?? 999) - (b.diffDays ?? 999))[0],
    [uniqueQuizzes],
  );

  const avgQuizPct = useMemo(() => {
    const graded = uniqueQuizzes.filter((q) => q.pct !== null);
    if (graded.length === 0) return null;
    const sum = graded.reduce((acc, q) => acc + (q.pct ?? 0), 0);
    return Math.round(sum / graded.length);
  }, [uniqueQuizzes]);

  const pendingActivities = useMemo(
    () => activities.filter((a) => !a.done).length,
    [activities],
  );

  const collectionSuggestions = useMemo(() => {
    if (!collectionAddKind || !collectionQuery.trim()) return [];
    const existing = new Set(
      (collectionAddKind === 'project' ? projects : activities).map((x) =>
        x.path.toLowerCase(),
      ),
    );
    return onSearchVaultNotes(collectionQuery.trim())
      .filter((c) => c.path !== meta.notePath && !existing.has(c.path.toLowerCase()))
      .slice(0, 6);
  }, [
    collectionAddKind,
    collectionQuery,
    projects,
    activities,
    onSearchVaultNotes,
    meta.notePath,
  ]);

  const applyGbaConfig = (patch: GbaConfigPatch) => {
    if (typeof patch.showScores === 'boolean' && !onChangeGbaConfig) {
      void onToggleShowScores(patch.showScores);
      return;
    }
    void onChangeGbaConfig?.(patch);
  };

  // Hardware button handlers
  const handlePressHome = () => {
    setScreen('home');
    setExtension('none');
    setCollectionAddKind(null);
    setCollectionEditMode(false);
  };

  const handlePressSearch = () => {
    setExtension('none');
    setScreen((prev) => (prev === 'search' ? 'home' : 'search'));
  };

  const handlePressSettings = () => {
    setExtension('none');
    setScreen((prev) => (prev === 'settings' ? 'home' : 'settings'));
  };

  const handleToggleCollectionDrawer = () => {
    if (extension === 'collection') {
      setExtension('none');
      setScreen('home');
      setCollectionAddKind(null);
      setCollectionEditMode(false);
    } else {
      setExtension('collection');
      setScreen('collection');
      setCollectionAddKind(null);
      setCollectionQuery('');
      setCollectionMsg(null);
    }
  };

  const handleToggleQuizKeypad = () => {
    if (extension === 'keypad') {
      setExtension('none');
      setScreen('home');
    } else {
      setExtension('keypad');
      setScreen('quiz');
      setQuizView('menu');
    }
  };

  const handleOpenNewLessonModal = () => {
    const last = sortedLessons[sortedLessons.length - 1];
    const lastUnit = last ? Number(last.unit) || 1 : 1;
    const lastSub = last ? parseFloat(String(last.subUnit ?? '')) : NaN;
    setNewUnit(String(lastUnit));
    setNewSubUnit(Number.isNaN(lastSub) ? '1' : String(Math.floor(lastSub) + 1));
    setNewTopic('');
    setNewLessonMsg(null);
    setNewLessonModalOpen(true);
  };

  const handleSubmitNewLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingLesson) return;
    const parsedUnit = parseFloat(newUnit.trim());
    const cleanSub = newSubUnit.trim();
    const cleanTopic = newTopic.replace(/\s+/g, ' ').trim();
    if (Number.isNaN(parsedUnit) || parsedUnit < 0) {
      setNewLessonMsg('Unit must be a number.');
      return;
    }
    if (!cleanSub || Number.isNaN(parseFloat(cleanSub))) {
      setNewLessonMsg('Lesson number must be numeric.');
      return;
    }
    if (!cleanTopic) {
      setNewLessonMsg('Enter a lesson topic.');
      return;
    }
    setCreatingLesson(true);
    setNewLessonMsg(null);
    const err = await onCreateLesson({
      unit: parsedUnit,
      subUnit: cleanSub,
      topic: cleanTopic,
    });
    setCreatingLesson(false);
    if (err) {
      setNewLessonMsg(err);
      return;
    }
    setNewLessonModalOpen(false);
    setNewTopic('');
  };

  // Collection handlers
  const handlePickCollectionCandidate = (cand: VaultSearchCandidate) => {
    if (collectionAddKind === 'activity') {
      void onAddExistingActivity?.(cand);
    } else {
      void onAddExistingProject(cand);
    }
    setCollectionQuery('');
    setCollectionAddKind(null);
    setCollectionMsg(null);
  };

  const handleCreateCollectionItem = async (name: string) => {
    setCollectionMsg(null);
    const err =
      collectionAddKind === 'activity'
        ? await (onCreateActivity
            ? onCreateActivity(name, { asProject: activityCreateAsProject })
            : Promise.resolve(null))
        : await onCreateProject(name);
    if (err) {
      setCollectionMsg(err);
      return;
    }
    setCollectionQuery('');
    setCollectionAddKind(null);
    setActivityCreateAsProject(false);
  };

  // Quiz OS handlers
  const handleStartNewQuiz = (seedIds: string[] = []) => {
    setExtension('keypad');
    setScreen('quiz');
    setQuizDraft({
      ...emptyQuizDraft(),
      selectedIds: seedIds,
    });
    setQuizView('plan-name');
  };

  const handleLoadQuiz = (q: DedupedQuizRecord, initialView: QuizOsView = 'plan-score') => {
    setExtension('keypad');
    setScreen('quiz');
    setQuizDraft({
      editingKey: q.key,
      prevLessonIds: q.lessonIds,
      selectedIds: q.lessonIds,
      name: q.name,
      date: q.date ?? '',
      score: q.score !== null ? formatScoreNum(q.score) : '',
      total: q.total !== null ? formatScoreNum(q.total) : '',
      explicitDone: q.explicitDone,
      pointers: q.pointers ?? '',
      msg: null,
    });
    setKeypadTarget('score');
    setQuizView(initialView);
  };

  const handleJumpToQuizForLesson = (lesson: SubjectLessonRecord) => {
    const existing = getLessonQuiz(lesson, today);
    if (existing) {
      const match = uniqueQuizzes.find((q) => q.key === existing.key);
      if (match) {
        handleLoadQuiz(match, 'plan-score');
        return;
      }
    }
    handleStartNewQuiz([lesson.id]);
  };

  const handleSaveQuizDraft = () => {
    const cleanName = quizDraft.name.replace(/\s+/g, ' ').trim();
    const cleanDate = quizDraft.date.trim();
    const sc = parseFloat(quizDraft.score.replace(/,/g, ''));
    const tot = parseFloat(quizDraft.total.replace(/,/g, ''));

    if (!cleanName && !cleanDate) {
      setQuizDraft((p) => ({ ...p, msg: 'ADD NAME OR DATE' }));
      setQuizView('plan-name');
      return;
    }
    if (quizDraft.selectedIds.length === 0) {
      setQuizDraft((p) => ({ ...p, msg: 'PICK 1+ LESSON' }));
      setQuizView('plan-lessons');
      return;
    }
    if (!Number.isNaN(sc) && !(tot > 0)) {
      setQuizDraft((p) => ({ ...p, msg: 'ADD TOTAL SCORE' }));
      setKeypadTarget('total');
      return;
    }

    void onSaveQuiz({
      quizDate: cleanDate || null,
      quizName: cleanName || null,
      quizScore: Number.isNaN(sc) ? null : sc,
      quizTotal: tot > 0 ? tot : null,
      quizDone: quizDraft.explicitDone,
      quizPointers: quizDraft.pointers.trim() || null,
      lessonIds: quizDraft.selectedIds,
      previousLessonIds: quizDraft.prevLessonIds,
    });
    setQuizView('log');
  };

  const handleClearQuizDraft = () => {
    if (!quizDraft.editingKey) return;
    void onSaveQuiz({
      quizDate: null,
      quizName: null,
      quizScore: null,
      quizTotal: null,
      quizDone: null,
      quizPointers: null,
      lessonIds: [],
      previousLessonIds: quizDraft.prevLessonIds,
    });
    setQuizView('log');
  };

  const handleSaveExam = () => {
    void onSaveExamPlan?.(examDraft, {
      term1: term1Draft.trim(),
      term2: term2Draft.trim(),
    });
    setExamSaved(true);
    window.setTimeout(() => setExamSaved(false), 1400);
  };

  // Physical Keypad numeric input wiring
  const mutateKeypadValue = (fn: (cur: string) => string) => {
    if (quizView === 'midterm') {
      setTerm1Draft((cur) => fn(cur));
      return;
    }
    if (quizView === 'final') {
      setTerm2Draft((cur) => fn(cur));
      return;
    }
    // Auto-open score step if user starts pressing digits inside quiz mode
    if (quizView !== 'plan-score') {
      setQuizView('plan-score');
    }
    if (keypadTarget === 'total') {
      setQuizDraft((p) => ({ ...p, total: fn(p.total), msg: null }));
    } else {
      setQuizDraft((p) => ({ ...p, score: fn(p.score), msg: null }));
    }
  };

  const handleKeypadDigit = (ch: string) => {
    mutateKeypadValue((cur) => {
      if (ch === '.' && cur.includes('.')) return cur;
      if (cur.length >= 6) return cur;
      return `${cur}${ch}`;
    });
  };

  const handleKeypadBackspace = () => {
    mutateKeypadValue((cur) => cur.slice(0, -1));
  };

  const handleKeypadClear = () => {
    mutateKeypadValue(() => '');
  };

  const handleStepBack = () => {
    if (screen === 'collection') {
      if (collectionAddKind) {
        setCollectionAddKind(null);
      } else {
        handlePressHome();
      }
      return;
    }
    if (screen === 'search' || screen === 'settings') {
      handlePressHome();
      return;
    }
    if (screen === 'quiz') {
      const idx = PLAN_STEP_ORDER.indexOf(quizView);
      if (idx > 0) {
        setQuizView(PLAN_STEP_ORDER[idx - 1]);
      } else if (quizView !== 'menu') {
        setQuizView('menu');
      } else {
        handlePressHome();
      }
    }
  };

  const handleStepNextOrOk = () => {
    if (screen === 'home') {
      handlePressSearch();
      return;
    }
    if (screen === 'quiz') {
      if (quizView === 'menu') {
        handleStartNewQuiz();
        return;
      }
      if (quizView === 'midterm' || quizView === 'final') {
        handleSaveExam();
        return;
      }
      const idx = PLAN_STEP_ORDER.indexOf(quizView);
      if (idx >= 0 && idx < PLAN_STEP_ORDER.length - 1) {
        const next = PLAN_STEP_ORDER[idx + 1];
        if (next === 'plan-score') setKeypadTarget('score');
        setQuizView(next);
        return;
      }
      if (quizView === 'plan-score') {
        handleSaveQuizDraft();
      }
    }
  };

  const handleDpad = (dir: 'up' | 'down' | 'left' | 'right') => {
    if (screen === 'search') {
      const idx = LESSON_FILTER_ORDER.indexOf(lessonFilter);
      const delta = dir === 'left' || dir === 'up' ? -1 : 1;
      const next =
        LESSON_FILTER_ORDER[
          (idx + delta + LESSON_FILTER_ORDER.length) % LESSON_FILTER_ORDER.length
        ];
      setLessonFilter(next);
      return;
    }
    if (screen === 'collection' && !collectionAddKind) {
      const order: CollectionFilter[] = ['all', 'project', 'activity'];
      const idx = order.indexOf(collectionFilter);
      const delta = dir === 'left' || dir === 'up' ? -1 : 1;
      setCollectionFilter(order[(idx + delta + order.length) % order.length]);
      return;
    }
    if (screen === 'quiz') {
      if (dir === 'left') handleStepBack();
      else if (dir === 'right') handleStepNextOrOk();
      else if (quizView === 'plan-score') {
        setKeypadTarget((t) => (t === 'score' ? 'total' : 'score'));
      }
      return;
    }
    // Home screen: D-pad opens extensions or search smoothly
    if (dir === 'left') handleToggleCollectionDrawer();
    else if (dir === 'right') handleToggleQuizKeypad();
    else if (dir === 'down') handlePressSearch();
  };

  // Note open handlers (opens LessonNoteView in web preview or real Obsidian note in vault)
  const handleOpenLessonNote = (lesson: SubjectLessonRecord, newLeaf?: boolean) => {
    if (onOpenNote) {
      onOpenNote(lesson.path, newLeaf);
      return;
    }
    const unitCode = `Unit ${lesson.unit}${lesson.subUnit ? `.${lesson.subUnit}` : ''}`;
    setPreviewNote({
      title: lesson.topic,
      subtitle: `${meta.courseNumber} · ${unitCode}`,
      path: lesson.path,
      markdown: buildSampleLessonMarkdown(meta, lesson),
    });
  };

  const handleOpenCollectionNote = (notePath: string, newLeaf?: boolean) => {
    if (!isWebPreview && onOpenNote) {
      onOpenNote(notePath, newLeaf);
      return;
    }
    const match =
      projects.find((p) => p.path === notePath) ??
      activities.find((a) => a.path === notePath);
    const display =
      match?.display ?? notePath.replace(/^.*\//, '').replace(/\.md$/i, '');
    const kindLabel =
      match?.kind === 'activity' ? 'CARTRIDGE ACTIVITY' : 'SD CARD PROJECT';
    setPreviewNote({
      title: display,
      subtitle: `${meta.courseNumber} · ${kindLabel}`,
      path: notePath,
      markdown: [
        `# ${display}`,
        '',
        `> Linked inside **${meta.courseNumber} — ${meta.courseTitle}** frontmatter. In Obsidian, tapping opens the real Markdown note directly.`,
        '',
        '## Checklist',
        '- [x] Outline requirements and references',
        `- [${match?.done ? 'x' : ' '}] Complete primary draft`,
        '- [ ] Final submission review',
        '',
        match?.due ? `## Due\n- **${formatShortDate(match.due)}**` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    });
  };

  const handleCopyTemplate = async () => {
    const md = buildSubjectTemplateMarkdown(meta.courseNumber, meta.courseTitle);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedTpl(true);
      window.setTimeout(() => setCopiedTpl(false), 1800);
    } catch {
      setCopiedTpl(false);
    }
  };

  return (
    <div
      className={`pa-tray-in w-full min-w-0 space-y-5 transition-[max-width,padding] duration-150 ${embeddedMarginClass}`}
    >
      {/* Minimal Web Preview back link (hidden inside Obsidian subject notes) */}
      {isWebPreview && onBackHome && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-3 py-1 text-xs font-bold text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </button>
          <span className="hidden truncate font-pixel text-[8px] text-muted-foreground sm:inline">
            {meta.notePath}
          </span>
        </div>
      )}

      {/* UNIFIED HANDHELD DEVICE + PHYSICAL SLIDE-DOWN EXTENSION */}
      <div className="w-full min-w-0">
        <SubjectGbaHeader
          meta={meta}
          today={today}
          screen={screen}
          extension={extension}
          doneCount={counts.done}
          totalLessons={sortedLessons.length}
          shakyCount={counts.shaky}
          ongoingCount={counts.ongoing}
          notStartedCount={counts.notStarted}
          projectsCount={projects.length}
          activitiesCount={activities.length}
          pendingActivities={pendingActivities}
          sortedLessons={sortedLessons}
          uniqueQuizzes={uniqueQuizzes}
          nextQuiz={nextQuiz}
          avgQuizPct={avgQuizPct}
          hasActiveExtensionBelow={extension !== 'none'}
          searchQuery={searchQuery}
          lessonFilter={lessonFilter}
          filteredLessonCount={filteredLessons.length}
          onSearchQueryChange={setSearchQuery}
          onLessonFilterChange={setLessonFilter}
          collectionFilter={collectionFilter}
          collectionEditMode={collectionEditMode}
          collectionAddKind={collectionAddKind}
          collectionQuery={collectionQuery}
          collectionMsg={collectionMsg}
          collectionSuggestions={collectionSuggestions}
          onCollectionFilterChange={setCollectionFilter}
          onToggleCollectionEdit={() => setCollectionEditMode((v) => !v)}
          onSetCollectionAddKind={(k) => {
            setCollectionAddKind(k);
            if (k !== 'activity') setActivityCreateAsProject(false);
            setCollectionQuery('');
            setCollectionMsg(null);
          }}
          activityCreateAsProject={activityCreateAsProject}
          onSetActivityCreateAsProject={setActivityCreateAsProject}
          onCollectionQueryChange={setCollectionQuery}
          onPickCollectionCandidate={handlePickCollectionCandidate}
          onCreateCollectionItem={(name) => void handleCreateCollectionItem(name)}
          quizView={quizView}
          quizListFilter={quizListFilter}
          quizDraft={quizDraft}
          keypadTarget={keypadTarget}
          examDraft={examDraft}
          term1Draft={term1Draft}
          term2Draft={term2Draft}
          examSaved={examSaved}
          onSetQuizView={setQuizView}
          onSetQuizListFilter={setQuizListFilter}
          onUpdateQuizDraft={(patch) =>
            setQuizDraft((prev) => ({ ...prev, ...patch }))
          }
          onStartNewQuiz={() => handleStartNewQuiz()}
          onLoadQuiz={(q) => handleLoadQuiz(q)}
          onSaveQuizDraft={handleSaveQuizDraft}
          onClearQuizDraft={handleClearQuizDraft}
          onSetKeypadTarget={setKeypadTarget}
          onUpdateExamDraft={setExamDraft}
          onTerm1Change={setTerm1Draft}
          onTerm2Change={setTerm2Draft}
          onSaveExam={handleSaveExam}
          isWebPreview={isWebPreview}
          pageMargin={resolvedMargin}
          onChangePageMargin={onChangePageMargin}
          copiedTpl={copiedTpl}
          onCopyTemplate={() => void handleCopyTemplate()}
          onChangeGbaConfig={applyGbaConfig}
          onChangeAccentColor={onChangeColor}
          onPressHome={handlePressHome}
          onPressSearch={handlePressSearch}
          onToggleCollectionDrawer={handleToggleCollectionDrawer}
          onToggleQuizKeypad={handleToggleQuizKeypad}
          onPressSettings={handlePressSettings}
          onOpenNewLessonModal={handleOpenNewLessonModal}
          onPressBack={handleStepBack}
          onPressOk={handleStepNextOrOk}
          onDpad={handleDpad}
        />

        {/* PHYSICAL EXTENSION A & B: Smoothly slide out from beneath the fixed shell */}
        <AnimatePresence initial={false} mode="wait">
          {extension === 'collection' && (
            <motion.div
              key="ext-collection"
              initial={{ opacity: 0, y: -18, scaleY: 0.92 }}
              animate={{ opacity: 1, y: 0, scaleY: 1 }}
              exit={{ opacity: 0, y: -14, scaleY: 0.93 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'top center' }}
              className="relative z-0"
            >
              <SubjectCollectionCase
                courseNumber={meta.courseNumber}
                projects={projects}
                activities={activities}
                filter={collectionFilter}
                editMode={collectionEditMode}
                onOpenNote={handleOpenCollectionNote}
                onRemoveProject={onRemoveProject}
                onRemoveActivity={(key) => onRemoveActivity?.(key)}
                onUpdateItemMeta={(itemPath, patch) =>
                  onUpdateItemMeta?.(itemPath, patch)
                }
                onSearchVaultImages={onSearchVaultImages}
                onResolveAssetUrl={onResolveAssetUrl}
              />
            </motion.div>
          )}

          {extension === 'keypad' && (
            <motion.div
              key="ext-keypad"
              initial={{ opacity: 0, y: -18, scaleY: 0.92 }}
              animate={{ opacity: 1, y: 0, scaleY: 1 }}
              exit={{ opacity: 0, y: -14, scaleY: 0.93 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'top center' }}
              className="relative z-0"
            >
              <SubjectQuizKeypad
                quizView={quizView}
                keypadTarget={keypadTarget}
                onDigit={handleKeypadDigit}
                onBackspace={handleKeypadBackspace}
                onClear={handleKeypadClear}
                onToggleScoreTarget={() =>
                  setKeypadTarget((t) => (t === 'score' ? 'total' : 'score'))
                }
                onJumpView={(v) => {
                  if (v === 'midterm') setKeypadTarget('term1');
                  if (v === 'final') setKeypadTarget('term2');
                  setQuizView(v);
                }}
                onStartNewQuiz={() => handleStartNewQuiz()}
                onBack={handleStepBack}
                onNext={handleStepNextOrOk}
                onSave={() => {
                  if (quizView === 'midterm' || quizView === 'final') {
                    handleSaveExam();
                  } else if (quizView.startsWith('plan-')) {
                    handleSaveQuizDraft();
                  } else {
                    handleStepNextOrOk();
                  }
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Reusable hairline + diagonal hatch divider matching Hub & Lesson Notes */}
      <div className="my-4 flex items-center gap-2.5 px-1" aria-hidden="true">
        <span className="pa-diag-stripe h-2 w-5 shrink-0 text-muted-foreground/35" />
        <hr className="pa-divider flex-1" />
        <span className="pa-diag-stripe h-2 w-5 shrink-0 text-muted-foreground/35" />
      </div>

      {/* FRAMELESS LESSON INVENTORY (naturally integrated below the console) */}
      <SubjectInventoryBinder
        meta={meta}
        palette={palette}
        sortedLessons={sortedLessons}
        filteredLessons={filteredLessons}
        today={today}
        searchQuery={searchQuery}
        lessonFilter={lessonFilter}
        folderMissing={folderMissing}
        emptyDiagnostic={emptyDiagnostic}
        onClearFilter={() => {
          setSearchQuery('');
          setLessonFilter('all');
        }}
        onOpenNewLesson={handleOpenNewLessonModal}
        onOpenLessonNote={handleOpenLessonNote}
        onChangeLessonStatus={onChangeLessonStatus}
        onChangeLessonConfidence={onChangeLessonConfidence}
        onChangeLessonIcon={(lessonId, icon) =>
          onChangeLessonIcon?.(lessonId, icon)
        }
        onJumpToCalculatorForLesson={handleJumpToQuizForLesson}
        onSearchVaultImages={onSearchVaultImages}
        onResolveAssetUrl={onResolveAssetUrl}
      />

      {/* MODAL 2: NEW LESSON POPUP */}
      <AnimatePresence>
      {newLessonModalOpen && (
        <motion.div
          key="new-lesson-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setNewLessonModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="New lesson note"
        >
          <motion.form
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={(e) => void handleSubmitNewLesson(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-[22px] border-[3px] border-[#231F1C] bg-[#FFFCF0] text-[#231F1C] shadow-[6px_6px_0_0_#231F1C]"
          >
            <div className="flex items-center justify-between gap-2 border-b-[2.5px] border-[#231F1C] bg-[#F3EAD5] px-4 py-3">
              <span className="font-pixel text-[9px] font-bold">
                + NEW LESSON NOTE
              </span>
              <button
                type="button"
                onClick={() => setNewLessonModalOpen(false)}
                aria-label="Close"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5B5248] hover:bg-[#E7DCC2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="mb-1 block font-pixel text-[7.5px] font-bold text-[#6E645A]">
                    UNIT
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="h-10 w-full rounded-xl border-2 border-[#D4C7B0] bg-white px-3 text-sm font-semibold tabular-nums focus:border-[#231F1C] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-pixel text-[7.5px] font-bold text-[#6E645A]">
                    LESSON #
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={newSubUnit}
                    onChange={(e) => setNewSubUnit(e.target.value)}
                    className="h-10 w-full rounded-xl border-2 border-[#D4C7B0] bg-white px-3 text-sm font-semibold tabular-nums focus:border-[#231F1C] focus:outline-none"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block font-pixel text-[7.5px] font-bold text-[#6E645A]">
                  TOPIC
                </span>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. Gas Exchange & Diffusion"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  className="h-10 w-full rounded-xl border-2 border-[#D4C7B0] bg-white px-3 text-sm font-semibold placeholder:text-[#9A8F82] focus:border-[#231F1C] focus:outline-none"
                />
              </label>
              {newLessonMsg && (
                <p className="text-xs font-semibold text-[#C84B24]">{newLessonMsg}</p>
              )}
              <p className="truncate text-[11px] text-[#6E645A]">
                Folder: <code className="font-mono text-[10px]">{meta.lessonFolder}</code>
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E3D6BE] bg-[#F7F0DE] px-4 py-3">
              <button
                type="button"
                onClick={() => setNewLessonModalOpen(false)}
                className="rounded-xl border border-[#CBBFA8] bg-white px-3 py-1.5 text-xs font-semibold text-[#231F1C] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingLesson}
                className="rounded-xl border-2 border-[#231F1C] px-4 py-1.5 text-xs font-bold shadow-[0_2px_0_0_#231F1C] active:translate-y-0.5 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: palette.accentBg, color: palette.accentText }}
              >
                {creatingLesson ? 'Creating...' : 'Create'}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
      </AnimatePresence>

      {/* MODAL 3: WEB PREVIEW RETRO MAC OS QUICK-PREVIEW */}
      <AnimatePresence>
      {isWebPreview && previewNote && (
        <motion.div
          key="preview-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setPreviewNote(null)}
          role="dialog"
          aria-modal="true"
          aria-label={previewNote.title}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-lg overflow-hidden rounded-[18px] border-[3px] border-[#231F1C] bg-[#FFFCF0] shadow-[6px_6px_0_0_#231F1C]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b-[2.5px] border-[#231F1C] bg-[#F3EAD5] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewNote(null)}
                  aria-label="Close note preview"
                  className="h-3.5 w-3.5 rounded-full border-2 border-[#231F1C] bg-[#F28C6B] cursor-pointer"
                />
                <span className="h-3.5 w-3.5 rounded-full border-2 border-[#231F1C] bg-[#FBC052]" />
              </div>
              <span className="truncate font-display text-xs font-bold text-[#231F1C]">
                {previewNote.title}.md
              </span>
              <button
                type="button"
                onClick={() => setPreviewNote(null)}
                aria-label="Close window"
                className="flex h-6 w-6 items-center justify-center rounded-md text-[#5B5248] hover:bg-[#E7DCC2] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-b border-[#E3D6BE] bg-[#FAF4E4] px-4 py-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 shrink-0 text-[#6E645A]" />
                <span className="truncate font-pixel text-[8px] font-bold text-[#6E645A]">
                  {previewNote.subtitle}
                </span>
              </div>
              <span className="shrink-0 font-pixel text-[7px] text-[#2FA4A0]">
                NOTE PREVIEW
              </span>
            </div>

            <div className="max-h-[58vh] overflow-y-auto px-5 py-4">
              {renderSimpleMarkdown(previewNote.markdown)}
            </div>

            <div className="flex items-center justify-between gap-2 border-t-[2px] border-[#E3D6BE] bg-[#F7F0DE] px-4 py-2.5">
              <span className="truncate font-mono text-[10px] text-[#6E645A]">
                {previewNote.path}
              </span>
              <button
                type="button"
                onClick={() => setPreviewNote(null)}
                className="shrink-0 rounded-lg border-2 border-[#231F1C] bg-[#FFFCF0] px-3 py-1 text-xs font-bold text-[#231F1C] shadow-[0_2px_0_0_#231F1C] active:translate-y-0.5 cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
