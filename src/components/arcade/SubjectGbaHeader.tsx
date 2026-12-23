import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  CircleDot,
  Clock,
  Copy,
  FolderPlus,
  Gamepad2,
  GraduationCap,
  HardDrive,
  Home,
  ListChecks,
  Monitor,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatShortDate } from '@/src/lib/arcade';
import { PAGE_MARGIN_OPTIONS, PageMarginPreset } from '@/src/lib/hero-modules';
import {
  DedupedQuizRecord,
  GBA_LCD_PRESETS,
  GBA_SHELL_PRESETS,
  GBA_STICKER_PRESETS,
  GbaLcdTintId,
  GbaShellId,
  GbaStickerId,
  SUBJECT_COLOR_PRESETS,
  SubjectColorPreset,
  SubjectExamPlans,
  SubjectLessonRecord,
  SubjectNoteMetadata,
  VaultSearchCandidate,
  formatScoreNum,
  getGbaLcdPalette,
  getGbaShellPalette,
  getGbaStickerPreset,
  normalizeGbaLcd,
  normalizeGbaShell,
  normalizeGbaSticker,
} from '@/src/lib/subject-note';
import { DeckIcon } from './icons';

export type ConsoleScreenMode =
  | 'home'
  | 'search'
  | 'collection'
  | 'quiz'
  | 'settings';
export type ConsoleExtension = 'none' | 'collection' | 'keypad';
export type LessonFilter =
  | 'all'
  | 'not-started'
  | 'ongoing'
  | 'done'
  | 'shaky'
  | 'okay'
  | 'solid'
  | 'quiz';
export type CollectionFilter = 'all' | 'project' | 'activity';
export type QuizOsView =
  | 'menu'
  | 'log'
  | 'plan-name'
  | 'plan-lessons'
  | 'plan-date'
  | 'plan-score'
  | 'midterm'
  | 'final';
export type KeypadTargetField = 'score' | 'total' | 'term1' | 'term2';
type SettingsSubTab = 'shell' | 'screen' | 'tag';

export interface GbaConfigPatch {
  gbaShell?: GbaShellId;
  gbaLcd?: GbaLcdTintId;
  gbaModel?: string;
  gbaSticker?: GbaStickerId;
  gbaDetailed?: boolean;
  gbaScanlines?: boolean;
  showScores?: boolean;
}

export interface QuizDraftState {
  editingKey: string | null;
  prevLessonIds: string[];
  selectedIds: string[];
  name: string;
  date: string;
  score: string;
  total: string;
  explicitDone: boolean | null;
  pointers: string;
  msg: string | null;
}

export interface SubjectConsoleHeaderProps {
  meta: SubjectNoteMetadata;
  today: string;
  isWebPreview?: boolean;
  screen: ConsoleScreenMode;
  extension: ConsoleExtension;
  doneCount: number;
  totalLessons: number;
  shakyCount: number;
  ongoingCount: number;
  notStartedCount: number;
  projectsCount: number;
  activitiesCount: number;
  pendingActivities: number;
  sortedLessons: SubjectLessonRecord[];
  uniqueQuizzes: DedupedQuizRecord[];
  nextQuiz?: DedupedQuizRecord;
  avgQuizPct: number | null;
  hasActiveExtensionBelow: boolean;

  // Search / Filter state (inside console screen)
  searchQuery: string;
  lessonFilter: LessonFilter;
  filteredLessonCount: number;
  onSearchQueryChange: (q: string) => void;
  onLessonFilterChange: (f: LessonFilter) => void;

  // Collection manager state (inside console screen)
  collectionFilter: CollectionFilter;
  collectionEditMode: boolean;
  collectionAddKind: 'project' | 'activity' | null;
  collectionQuery: string;
  collectionMsg: string | null;
  collectionSuggestions: VaultSearchCandidate[];
  onCollectionFilterChange: (f: CollectionFilter) => void;
  onToggleCollectionEdit: () => void;
  onSetCollectionAddKind: (k: 'project' | 'activity' | null) => void;
  activityCreateAsProject: boolean;
  onSetActivityCreateAsProject: (val: boolean) => void;
  onCollectionQueryChange: (q: string) => void;
  onPickCollectionCandidate: (cand: VaultSearchCandidate) => void;
  onCreateCollectionItem: (name: string) => void;

  // Quiz & Exam OS state (inside console screen)
  quizView: QuizOsView;
  quizListFilter: 'all' | 'upcoming' | 'done';
  quizDraft: QuizDraftState;
  keypadTarget: KeypadTargetField;
  examDraft: SubjectExamPlans;
  term1Draft: string;
  term2Draft: string;
  examSaved: boolean;
  onSetQuizView: (v: QuizOsView) => void;
  onSetQuizListFilter: (f: 'all' | 'upcoming' | 'done') => void;
  onUpdateQuizDraft: (patch: Partial<QuizDraftState>) => void;
  onStartNewQuiz: () => void;
  onLoadQuiz: (q: DedupedQuizRecord) => void;
  onSaveQuizDraft: () => void;
  onClearQuizDraft: () => void;
  onSetKeypadTarget: (f: KeypadTargetField) => void;
  onUpdateExamDraft: (next: SubjectExamPlans) => void;
  onTerm1Change: (v: string) => void;
  onTerm2Change: (v: string) => void;
  onSaveExam: () => void;

  // On-screen Settings handlers
  pageMargin?: PageMarginPreset;
  onChangePageMargin?: (preset: PageMarginPreset) => void;
  copiedTpl?: boolean;
  onCopyTemplate?: () => void;
  onChangeGbaConfig: (patch: GbaConfigPatch) => void;
  onChangeAccentColor: (color: SubjectColorPreset) => void;

  // Hardware button actions
  onPressHome: () => void;
  onPressSearch: () => void;
  onToggleCollectionDrawer: () => void;
  onToggleQuizKeypad: () => void;
  onPressSettings: () => void;
  onOpenNewLessonModal: () => void;
  onPressBack: () => void;
  onPressOk: () => void;
  onDpad: (dir: 'up' | 'down' | 'left' | 'right') => void;
}

function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

const PLAN_STEPS: Array<{ view: QuizOsView; num: string; label: string }> = [
  { view: 'plan-name', num: '1', label: 'NAME' },
  { view: 'plan-lessons', num: '2', label: 'UNITS' },
  { view: 'plan-date', num: '3', label: 'DATE' },
  { view: 'plan-score', num: '4', label: 'SCORE' },
];

export const SubjectGbaHeader: React.FC<SubjectConsoleHeaderProps> = ({
  meta,
  today,
  isWebPreview = false,
  screen,
  extension,
  doneCount,
  totalLessons,
  shakyCount,
  ongoingCount,
  notStartedCount,
  projectsCount,
  activitiesCount,
  pendingActivities,
  sortedLessons,
  uniqueQuizzes,
  nextQuiz,
  avgQuizPct,
  hasActiveExtensionBelow,
  searchQuery,
  lessonFilter,
  filteredLessonCount,
  onSearchQueryChange,
  onLessonFilterChange,
  collectionFilter,
  collectionEditMode,
  collectionAddKind,
  collectionQuery,
  collectionMsg,
  collectionSuggestions,
  onCollectionFilterChange,
  onToggleCollectionEdit,
  onSetCollectionAddKind,
  activityCreateAsProject,
  onSetActivityCreateAsProject,
  onCollectionQueryChange,
  onPickCollectionCandidate,
  onCreateCollectionItem,
  quizView,
  quizListFilter,
  quizDraft,
  keypadTarget,
  examDraft,
  term1Draft,
  term2Draft,
  examSaved,
  onSetQuizView,
  onSetQuizListFilter,
  onUpdateQuizDraft,
  onStartNewQuiz,
  onLoadQuiz,
  onSaveQuizDraft,
  onClearQuizDraft,
  onSetKeypadTarget,
  onUpdateExamDraft,
  onTerm1Change,
  onTerm2Change,
  onSaveExam,
  pageMargin = 'balanced',
  onChangePageMargin,
  copiedTpl = false,
  onCopyTemplate,
  onChangeGbaConfig,
  onChangeAccentColor,
  onPressHome,
  onPressSearch,
  onToggleCollectionDrawer,
  onToggleQuizKeypad,
  onPressSettings,
  onOpenNewLessonModal,
  onPressBack,
  onPressOk,
  onDpad,
}) => {
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>('shell');
  const [modelDraft, setModelDraft] = useState(
    meta.gbaModel ?? (meta.courseNumber || 'PA-01'),
  );

  const shellId = normalizeGbaShell(meta.gbaShell, meta.color);
  const shell = getGbaShellPalette(shellId);
  const lcdId = normalizeGbaLcd(meta.gbaLcd);
  const lcd = getGbaLcdPalette(lcdId);
  const stickerId = normalizeGbaSticker(meta.gbaSticker);
  const sticker = getGbaStickerPreset(stickerId);
  const detailedMode = meta.gbaDetailed === true;
  const scanlinesOn = meta.gbaScanlines !== false;

  const pct = totalLessons > 0 ? Math.round((doneCount / totalLessons) * 100) : 0;
  const modelTag = (meta.gbaModel || meta.courseNumber || 'PA-01').toUpperCase();

  const unitKeys = useMemo(() => {
    const set = new Set<string>();
    for (const l of sortedLessons) set.add(String(l.unit || 1));
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [sortedLessons]);

  const filteredQuizzes = useMemo(() => {
    return uniqueQuizzes.filter((q) => {
      if (quizListFilter === 'upcoming') return !q.done;
      if (quizListFilter === 'done') return q.done;
      return true;
    });
  }, [uniqueQuizzes, quizListFilter]);

  const liveDraftPct = useMemo(() => {
    const sc = parseFloat(quizDraft.score);
    const tot = parseFloat(quizDraft.total);
    if (!Number.isNaN(sc) && tot > 0) return Math.round((sc / tot) * 100);
    return null;
  }, [quizDraft.score, quizDraft.total]);

  const cleanCreateName = collectionQuery
    .replace(/[\\/:*?"<>|#^\[\]]/g, '')
    .trim();

  const screenBadge =
    screen === 'home'
      ? 'HUD'
      : screen === 'search'
        ? 'FIND'
        : screen === 'collection'
          ? 'CARTS'
          : screen === 'settings'
            ? 'SETUP'
            : quizView === 'menu'
              ? 'QUIZ OS'
              : quizView === 'log'
                ? 'SCORES'
                : quizView === 'midterm'
                  ? 'MIDTERM'
                  : quizView === 'final'
                    ? 'FINAL'
                    : 'PLANNER';

  const isPlanStep = PLAN_STEPS.some((s) => s.view === quizView);
  const hasFilterActive = Boolean(searchQuery.trim()) || lessonFilter !== 'all';

  const toggleExamUnit = (termKey: 'midterm' | 'final', unitKey: string) => {
    const cur = examDraft[termKey].coverage;
    const next = cur.includes(unitKey)
      ? cur.filter((u) => u !== unitKey)
      : [...cur, unitKey];
    onUpdateExamDraft({
      ...examDraft,
      [termKey]: { ...examDraft[termKey], coverage: next },
    });
  };

  const renderDpad = (compact = false) => (
    <div
      className={`relative shrink-0 rounded-full border-[2.5px] border-[#231F1C] bg-[#1E2228] shadow-[inset_0_3px_5px_rgba(0,0,0,0.6),0_3px_0_0_rgba(0,0,0,0.35)] ${
        compact ? 'h-[72px] w-[72px]' : 'h-[86px] w-[86px]'
      }`}
    >
      <button
        type="button"
        onClick={() => onDpad('up')}
        aria-label="D-pad up"
        title="Up"
        className="absolute left-1/2 top-0.5 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full p-0 text-[#D8DEE6] hover:text-white active:scale-90 cursor-pointer"
      >
        <ChevronUp className="h-4 w-4 shrink-0" strokeWidth={3} />
      </button>
      <button
        type="button"
        onClick={() => onDpad('down')}
        aria-label="D-pad down"
        title="Down"
        className="absolute bottom-0.5 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full p-0 text-[#D8DEE6] hover:text-white active:scale-90 cursor-pointer"
      >
        <ChevronDown className="h-4 w-4 shrink-0" strokeWidth={3} />
      </button>
      <button
        type="button"
        onClick={() => onDpad('left')}
        aria-label="D-pad left"
        title="Left"
        className="absolute left-0.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full p-0 text-[#D8DEE6] hover:text-white active:scale-90 cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={3} />
      </button>
      <button
        type="button"
        onClick={() => onDpad('right')}
        aria-label="D-pad right"
        title="Right"
        className="absolute right-0.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full p-0 text-[#D8DEE6] hover:text-white active:scale-90 cursor-pointer"
      >
        <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={3} />
      </button>
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-[#2C313A] shadow-[inset_0_2px_3px_rgba(0,0,0,0.65)]"
        aria-hidden="true"
      />
    </div>
  );

  const renderActionButtons = (compact = false) => (
    <div
      className={`relative shrink-0 ${
        compact ? 'h-[72px] w-[78px]' : 'h-[86px] w-[86px]'
      }`}
    >
      <button
        type="button"
        onClick={onPressOk}
        title="Confirm / Next"
        aria-label="Primary action button A"
        className={`absolute right-0 top-0.5 flex items-center justify-center rounded-full border-[2.5px] border-[#231F1C] p-0 font-pixel font-bold leading-none shadow-[0_4px_0_0_#231F1C] active:translate-y-[2px] active:shadow-[0_1px_0_0_#231F1C] cursor-pointer ${
          compact ? 'h-9 w-9 text-[10px]' : 'h-11 w-11 text-[11px]'
        }`}
        style={{ backgroundColor: shell.buttonAccent, color: '#FFFCF0' }}
      >
        A
      </button>
      <button
        type="button"
        onClick={onPressBack}
        title="Back"
        aria-label="Back button B"
        className={`absolute bottom-1 left-0 flex items-center justify-center rounded-full border-[2.5px] border-[#231F1C] bg-[#2C313A] p-0 font-pixel font-bold leading-none text-[#F3EFE6] shadow-[0_4px_0_0_#231F1C] active:translate-y-[2px] active:shadow-[0_1px_0_0_#231F1C] cursor-pointer ${
          compact ? 'h-9 w-9 text-[9.5px]' : 'h-10 w-10 text-[10px]'
        }`}
      >
        B
      </button>
      <button
        type="button"
        onClick={onOpenNewLessonModal}
        title="New lesson"
        aria-label="Create new lesson"
        className="absolute bottom-0 right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#231F1C] bg-[#FFFCF0] p-0 text-[#231F1C] shadow-[0_2px_0_0_#231F1C] active:translate-y-0.5 cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5 shrink-0 text-[#231F1C]" strokeWidth={3} />
      </button>
    </div>
  );

  const renderExamScreen = (termKey: 'midterm' | 'final') => {
    const entry = examDraft[termKey];
    const gradeVal = termKey === 'midterm' ? term1Draft : term2Draft;
    const targetField: KeypadTargetField = termKey === 'midterm' ? 'term1' : 'term2';
    const isTarget = keypadTarget === targetField;
    return (
      <div className="flex min-h-full flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSetQuizView('menu')}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-pixel text-[8px] font-bold leading-normal cursor-pointer"
            style={{ backgroundColor: 'rgba(0,0,0,0.12)', color: lcd.ink }}
          >
            <ArrowLeft className="h-3 w-3 shrink-0" />
            <span>BACK</span>
          </button>
          <span className="font-pixel text-[8px] font-bold leading-normal" style={{ color: lcd.ink }}>
            {termKey === 'midterm' ? 'MIDTERM EXAM' : 'FINAL EXAM'}
          </span>
          <button
            type="button"
            onClick={onSaveExam}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-pixel text-[8px] font-bold leading-normal cursor-pointer"
            style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
          >
            <Check className="h-3 w-3 shrink-0" />
            <span>{examSaved ? 'SAVED' : 'SAVE'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSetKeypadTarget(targetField)}
            className="flex flex-col items-start rounded-md border px-2 py-1 text-left cursor-pointer"
            style={{
              borderColor: isTarget ? lcd.ink : 'rgba(0,0,0,0.22)',
              borderWidth: isTarget ? 2 : 1,
              backgroundColor: isTarget ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.05)',
            }}
          >
            <span className="block font-pixel text-[6.5px] leading-normal" style={{ color: lcd.mutedInk }}>
              GRADE {isTarget ? '● PAD' : ''}
            </span>
            <input
              type="text"
              value={gradeVal}
              onFocus={() => onSetKeypadTarget(targetField)}
              onChange={(e) =>
                termKey === 'midterm'
                  ? onTerm1Change(e.target.value)
                  : onTerm2Change(e.target.value)
              }
              placeholder="e.g. 92%"
              className="w-full bg-transparent font-pixel text-[11px] font-bold tabular-nums focus:outline-none"
              style={{ color: lcd.ink }}
            />
          </button>
          <label
            className="block rounded-md border px-2 py-1"
            style={{
              borderColor: 'rgba(0,0,0,0.22)',
              backgroundColor: 'rgba(0,0,0,0.05)',
            }}
          >
            <span className="block font-pixel text-[6.5px] leading-normal" style={{ color: lcd.mutedInk }}>
              EXAM DATE
            </span>
            <input
              type="date"
              value={entry.date ?? ''}
              onChange={(e) =>
                onUpdateExamDraft({
                  ...examDraft,
                  [termKey]: { ...entry, date: e.target.value },
                })
              }
              className="w-full bg-transparent font-mono text-[10px] font-bold focus:outline-none"
              style={{ color: lcd.ink }}
            />
          </label>
        </div>

        {unitKeys.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-0.5 font-pixel text-[6.5px] leading-normal" style={{ color: lcd.mutedInk }}>
              UNITS:
            </span>
            {unitKeys.map((u) => {
              const on = entry.coverage.includes(u);
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => toggleExamUnit(termKey, u)}
                  className="rounded px-1.5 py-0.5 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer"
                  style={{
                    backgroundColor: on ? lcd.ink : 'rgba(0,0,0,0.08)',
                    color: on ? lcd.swatch : lcd.ink,
                  }}
                >
                  U{u}
                </button>
              );
            })}
          </div>
        )}

        <input
          type="text"
          value={entry.notes ?? ''}
          onChange={(e) =>
            onUpdateExamDraft({
              ...examDraft,
              [termKey]: { ...entry, notes: e.target.value },
            })
          }
          placeholder="Coverage pointers / room / focus..."
          className="h-7 w-full rounded-md border px-2 text-[11px] font-medium focus:outline-none"
          style={{
            borderColor: 'rgba(0,0,0,0.22)',
            backgroundColor: 'rgba(255,255,255,0.28)',
            color: lcd.ink,
          }}
        />
      </div>
    );
  };

  return (
    <section
      className="badge-ink relative w-full min-w-0 select-none"
      aria-label={`${meta.courseTitle} handheld console`}
    >
      {/* MAIN HANDHELD SHELL — Fixed shape regardless of active screen or extension */}
      <div
        className="relative z-10 overflow-hidden rounded-[26px] border-[3px] border-[#231F1C] px-3 pt-2.5 pb-3 sm:px-4 sm:pt-3 sm:pb-3.5 shadow-[0_7px_0_0_#231F1C]"
        style={{ background: shell.bodyGradient }}
      >
        {/* Translucent Atomic Purple subtle PCB trace detail */}
        {shell.translucent && (
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 18% 28%, rgba(255,255,255,0.35) 0 1px, transparent 1.5px), radial-gradient(circle at 82% 72%, rgba(255,255,255,0.3) 0 1px, transparent 1.5px), repeating-linear-gradient(90deg, rgba(255,255,255,0.06) 0 1px, transparent 1px 18px)',
            }}
            aria-hidden="true"
          />
        )}

        {/* Top molded port ridge */}
        <div
          className="relative z-10 mb-2 flex items-center justify-between gap-2 px-1.5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#5CF29B] shadow-[0_0_5px_#5CF29B]" />
            <span className="h-1.5 w-5 rounded-full bg-black/25" />
          </div>
          <div className="flex items-center gap-2 rounded-full bg-black/22 px-2.5 py-0.5">
            <span className="hidden h-1 w-3 rounded-full bg-black/35 sm:inline-block" />
            <span className="font-pixel text-[7px] leading-normal tracking-widest text-white/80">
              POCKET DECK · {modelTag}
            </span>
            <span className="hidden h-1 w-3 rounded-full bg-black/35 sm:inline-block" />
          </div>
          <div className="flex items-center gap-1.5">
            {!detailedMode && sticker.id !== 'none' && (
              <span
                className="inline-flex items-center rounded border border-[#231F1C] px-1.5 py-0.5 font-pixel text-[6px] font-bold leading-none"
                style={{ backgroundColor: sticker.bg, color: sticker.text }}
              >
                {sticker.label}
              </span>
            )}
            <span className="hw-screw" />
          </div>
        </div>

        {/* CONSOLE BODY — Compact single-column OR Detailed 3-column wings */}
        <div
          className={
            detailedMode
              ? 'relative z-10 grid grid-cols-1 items-center gap-3 md:grid-cols-[96px_minmax(0,1fr)_96px] lg:grid-cols-[112px_minmax(0,1fr)_112px]'
              : 'relative z-10 w-full min-w-0'
          }
        >
          {/* OPTIONAL LEFT WING (Desktop/Landscape when Detailed mode is ON) */}
          {detailedMode && (
            <div className="hidden md:flex flex-col items-center justify-center gap-3">
              <div className="flex items-center gap-2 rounded-lg bg-black/25 px-2.5 py-1">
                <span className="h-2 w-2 rounded-full bg-[#5CF29B] shadow-[0_0_5px_#5CF29B]" />
                <span
                  className={`h-2 w-2 rounded-full ${
                    nextQuiz && (nextQuiz.diffDays ?? 99) <= 3
                      ? 'bg-[#FBC052] shadow-[0_0_5px_#FBC052]'
                      : 'bg-white/20'
                  }`}
                />
                <span
                  className={`h-2 w-2 rounded-full ${
                    extension !== 'none'
                      ? 'bg-[#63D2FF] shadow-[0_0_5px_#63D2FF]'
                      : 'bg-white/20'
                  }`}
                />
              </div>
              {renderDpad(false)}
              {sticker.id !== 'none' && (
                <span
                  className="inline-flex items-center rounded-md border-[2px] border-[#231F1C] px-1.5 py-0.5 font-pixel text-[6.5px] font-bold leading-normal shadow-[0_2px_0_0_#231F1C] -rotate-2"
                  style={{ backgroundColor: sticker.bg, color: sticker.text }}
                >
                  {sticker.label}
                </span>
              )}
            </div>
          )}

          {/* CENTER — Recessed Dark Bezel + Interactive LCD Screen + 5 Physical Keys */}
          <div className="min-w-0 rounded-[18px] border-[3px] border-[#1A1715] bg-[#1E2228] p-2 sm:p-2.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.08),0_3px_0_0_rgba(0,0,0,0.35)]">
            {/* LCD Display Viewport — Fixed height so shell never resizes; content scrolls inside */}
            <div
              className="relative flex h-[218px] sm:h-[228px] flex-col overflow-hidden rounded-[11px] border-[2.5px] border-[#111316] px-3 py-2.5 shadow-[inset_0_3px_10px_rgba(0,0,0,0.28)]"
              style={{ background: lcd.bg, color: lcd.ink }}
            >
              {/* Toggleable scanlines */}
              {scanlinesOn && (
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.07]"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(0deg, #000 0 1px, transparent 1px 3px)',
                  }}
                  aria-hidden="true"
                />
              )}

              {/* Persistent Mini OS Status Bar */}
              <div
                className="relative z-10 mb-2 flex items-center justify-between gap-2 border-b pb-1"
                style={{ borderColor: 'rgba(0,0,0,0.16)' }}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="rounded px-1.5 py-0.5 font-pixel text-[7.5px] font-bold leading-normal"
                    style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
                  >
                    {screenBadge}
                  </span>
                  <span
                    className="truncate font-pixel text-[7.5px] font-bold leading-normal"
                    style={{ color: lcd.mutedInk }}
                  >
                    {meta.courseNumber}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2 font-pixel text-[8px] font-bold leading-normal tabular-nums">
                  {avgQuizPct !== null && meta.showScores && (
                    <span style={{ color: lcd.mutedInk }}>AVG {avgQuizPct}%</span>
                  )}
                  <span style={{ color: lcd.ink }}>{pct}%</span>
                </div>
              </div>

              {/* SCREEN CONTENT AREA — Scrolls smoothly inside fixed LCD */}
              <div className="pa-lcd-scroll relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-0.5">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={screen === 'quiz' ? `quiz-${quizView}` : screen === 'settings' ? `settings-${settingsTab}` : screen}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="flex min-h-full flex-col justify-between"
                  >
                {/* 1. HOME HUD SCREEN */}
                {screen === 'home' && (
                  <div className="flex min-h-full flex-col justify-between gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px]"
                          style={{
                            borderColor: 'rgba(0,0,0,0.28)',
                            backgroundColor: 'rgba(0,0,0,0.08)',
                            color: lcd.ink,
                          }}
                          aria-hidden="true"
                        >
                          <DeckIcon
                            name={meta.icon}
                            className="h-5 w-5 sm:h-6 sm:w-6 shrink-0"
                            strokeWidth={2.3}
                          />
                        </div>
                        <div className="min-w-0">
                          <h1
                            className="truncate font-display text-lg sm:text-[22px] font-bold leading-tight"
                            style={{ color: lcd.ink }}
                          >
                            {meta.courseTitle}
                          </h1>
                          <p
                            className="truncate text-[11px] font-semibold"
                            style={{ color: lcd.mutedInk }}
                          >
                            {[
                              meta.units ? `${meta.units}u` : null,
                              meta.room ? `Rm ${meta.room}` : null,
                              meta.instructor || null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || `${doneCount}/${totalLessons} completed`}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-pixel text-[8.5px] font-bold leading-normal tabular-nums">
                        <div>
                          {doneCount}/{totalLessons}
                        </div>
                        <div className="text-[6.5px]" style={{ color: lcd.mutedInk }}>
                          DONE
                        </div>
                      </div>
                    </div>

                    {/* Pixel progress bar */}
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full border p-0.5"
                      style={{
                        borderColor: 'rgba(0,0,0,0.32)',
                        backgroundColor: 'rgba(0,0,0,0.08)',
                      }}
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                          width: `${Math.max(pct > 0 ? 4 : 0, pct)}%`,
                          backgroundColor: lcd.barFill,
                        }}
                      />
                    </div>

                    {/* 4 clickable compact icon stat tiles */}
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      <button
                        type="button"
                        onClick={onToggleQuizKeypad}
                        className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors hover:brightness-95 cursor-pointer"
                        style={{
                          borderColor: 'rgba(0,0,0,0.18)',
                          backgroundColor: 'rgba(0,0,0,0.06)',
                        }}
                      >
                        <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                        <div className="min-w-0">
                          <div className="truncate font-pixel text-[8px] font-bold leading-normal tabular-nums">
                            {nextQuiz
                              ? nextQuiz.diffDays === 0
                                ? 'TODAY'
                                : nextQuiz.diffDays === 1
                                  ? '1 DAY'
                                  : `${nextQuiz.diffDays}D`
                              : 'NONE'}
                          </div>
                          <div
                            className="truncate text-[9px] font-semibold leading-none"
                            style={{ color: lcd.mutedInk }}
                          >
                            Next quiz
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onLessonFilterChange(shakyCount > 0 ? 'shaky' : 'ongoing');
                          onPressSearch();
                        }}
                        className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors hover:brightness-95 cursor-pointer"
                        style={{
                          borderColor: 'rgba(0,0,0,0.18)',
                          backgroundColor: 'rgba(0,0,0,0.06)',
                        }}
                      >
                        <CircleDot className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                        <div className="min-w-0">
                          <div className="font-pixel text-[8px] font-bold leading-normal tabular-nums">
                            {shakyCount > 0 ? shakyCount : ongoingCount}
                          </div>
                          <div
                            className="truncate text-[9px] font-semibold leading-none"
                            style={{ color: lcd.mutedInk }}
                          >
                            {shakyCount > 0 ? 'Shaky' : 'Ongoing'}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={onToggleCollectionDrawer}
                        className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors hover:brightness-95 cursor-pointer"
                        style={{
                          borderColor: 'rgba(0,0,0,0.18)',
                          backgroundColor: 'rgba(0,0,0,0.06)',
                        }}
                      >
                        <HardDrive className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                        <div className="min-w-0">
                          <div className="font-pixel text-[8px] font-bold leading-normal tabular-nums">
                            {projectsCount} SD · {pendingActivities}
                          </div>
                          <div
                            className="truncate text-[9px] font-semibold leading-none"
                            style={{ color: lcd.mutedInk }}
                          >
                            Collection
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={onOpenNewLessonModal}
                        className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors hover:brightness-95 cursor-pointer"
                        style={{
                          borderColor: lcd.ink,
                          backgroundColor: lcd.ink,
                          color: lcd.swatch,
                        }}
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2.8} />
                        <div className="min-w-0">
                          <div className="font-pixel text-[8px] font-bold leading-normal">NEW</div>
                          <div className="truncate text-[9px] font-semibold leading-none opacity-80">
                            Lesson
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. SEARCH & FILTER SCREEN */}
                {screen === 'search' && (
                  <div className="flex min-h-full flex-col justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="relative flex min-w-0 flex-1 items-center rounded-lg border px-2"
                        style={{
                          borderColor: lcd.ink,
                          backgroundColor: 'rgba(255,255,255,0.28)',
                        }}
                      >
                        <Search className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <input
                          type="text"
                          autoFocus
                          value={searchQuery}
                          onChange={(e) => onSearchQueryChange(e.target.value)}
                          placeholder="Search unit or topic..."
                          className="h-8 w-full bg-transparent px-2 text-xs font-semibold focus:outline-none"
                          style={{ color: lcd.ink }}
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => onSearchQueryChange('')}
                            aria-label="Clear search"
                            className="flex h-5 w-5 shrink-0 items-center justify-center p-0 opacity-70 hover:opacity-100 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5 shrink-0" />
                          </button>
                        )}
                      </div>
                      {hasFilterActive && (
                        <button
                          type="button"
                          onClick={() => {
                            onSearchQueryChange('');
                            onLessonFilterChange('all');
                          }}
                          title="Reset filters"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border p-0 cursor-pointer"
                          style={{
                            borderColor: 'rgba(0,0,0,0.25)',
                            backgroundColor: 'rgba(0,0,0,0.08)',
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {(
                        [
                          { id: 'all', label: `All ${totalLessons}` },
                          { id: 'not-started', label: `Todo ${notStartedCount}` },
                          { id: 'ongoing', label: `Active ${ongoingCount}` },
                          { id: 'done', label: `Done ${doneCount}` },
                          { id: 'shaky', label: '● Shaky' },
                          { id: 'okay', label: '●● Okay' },
                          { id: 'solid', label: '●●● Solid' },
                          { id: 'quiz', label: 'Quiz' },
                        ] as const
                      ).map((opt) => {
                        const active = lessonFilter === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onLessonFilterChange(opt.id)}
                            className="rounded-md px-2 py-1 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer"
                            style={{
                              backgroundColor: active ? lcd.ink : 'rgba(0,0,0,0.08)',
                              color: active ? lcd.swatch : lcd.ink,
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div
                      className="flex items-center justify-between font-pixel text-[7.5px] font-bold leading-normal tabular-nums"
                      style={{ color: lcd.mutedInk }}
                    >
                      <span>
                        SHOWING {filteredLessonCount} OF {totalLessons}
                      </span>
                      <button
                        type="button"
                        onClick={onPressHome}
                        className="underline cursor-pointer"
                        style={{ color: lcd.ink }}
                      >
                        DONE
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. COLLECTION MANAGER SCREEN */}
                {screen === 'collection' && (
                  <div className="flex min-h-full flex-col justify-between gap-2">
                    {collectionAddKind ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-pixel text-[8px] font-bold leading-normal">
                            {collectionAddKind === 'project' ? (
                              <HardDrive className="h-3 w-3 shrink-0" />
                            ) : (
                              <Gamepad2 className="h-3 w-3 shrink-0" />
                            )}
                            <span>
                              {collectionAddKind === 'project'
                                ? 'LINK SD PROJECT'
                                : 'LINK CARTRIDGE'}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onSetCollectionAddKind(null)}
                            className="rounded px-1.5 py-0.5 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer"
                            style={{ backgroundColor: 'rgba(0,0,0,0.12)' }}
                          >
                            BACK
                          </button>
                        </div>

                        {collectionAddKind === 'activity' && (
                          <div className="flex items-center gap-1 rounded-lg bg-black/10 p-0.5">
                            {(
                              [
                                { label: 'NORMAL NOTE', val: false },
                                { label: 'PROJECT NOTE', val: true },
                              ] as const
                            ).map((opt) => {
                              const active = activityCreateAsProject === opt.val;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => onSetActivityCreateAsProject(opt.val)}
                                  className="flex-1 rounded-md px-2 py-1 font-pixel text-[6.5px] font-bold leading-normal transition-colors duration-150 cursor-pointer"
                                  style={{
                                    backgroundColor: active ? lcd.ink : 'transparent',
                                    color: active ? lcd.swatch : lcd.ink,
                                  }}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div
                          className="relative flex items-center rounded-lg border px-2"
                          style={{
                            borderColor: lcd.ink,
                            backgroundColor: 'rgba(255,255,255,0.28)',
                          }}
                        >
                          <Search className="h-3 w-3 shrink-0 opacity-70" />
                          <input
                            type="text"
                            autoFocus
                            value={collectionQuery}
                            onChange={(e) => onCollectionQueryChange(e.target.value)}
                            placeholder={
                              collectionAddKind === 'activity' && activityCreateAsProject
                                ? 'Find note or create new project...'
                                : 'Find vault note or type new...'
                            }
                            className="h-7 w-full bg-transparent px-1.5 text-xs font-semibold focus:outline-none"
                            style={{ color: lcd.ink }}
                          />
                        </div>

                        <div className="space-y-1">
                          {collectionSuggestions.slice(0, 4).map((cand) => (
                            <button
                              key={cand.path}
                              type="button"
                              onClick={() => onPickCollectionCandidate(cand)}
                              className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[11px] font-semibold cursor-pointer"
                              style={{ backgroundColor: 'rgba(0,0,0,0.08)' }}
                            >
                              <span className="truncate">{cand.basename}</span>
                              <Plus className="h-3 w-3 shrink-0" />
                            </button>
                          ))}
                          {cleanCreateName && (
                            <button
                              type="button"
                              onClick={() => onCreateCollectionItem(cleanCreateName)}
                              className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-[11px] font-bold cursor-pointer"
                              style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
                            >
                              <FolderPlus className="h-3 w-3 shrink-0" />
                              <span className="truncate">
                                {collectionAddKind === 'project' || activityCreateAsProject
                                  ? `Create Project "${cleanCreateName}"`
                                  : `Create "${cleanCreateName}"`}
                              </span>
                            </button>
                          )}
                          {collectionMsg && (
                            <p className="text-[10px] font-bold">{collectionMsg}</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-display text-base font-bold leading-tight">
                              Game Case
                            </div>
                            <div
                              className="font-pixel text-[7.5px] font-bold leading-normal tabular-nums"
                              style={{ color: lcd.mutedInk }}
                            >
                              {projectsCount} SD · {activitiesCount} CART
                            </div>
                          </div>

                          <div className="flex items-center gap-1 rounded-lg bg-black/10 p-0.5">
                            {(
                              [
                                { id: 'all', label: 'ALL' },
                                { id: 'project', label: 'SD' },
                                { id: 'activity', label: 'CART' },
                              ] as const
                            ).map((f) => {
                              const active = collectionFilter === f.id;
                              return (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => onCollectionFilterChange(f.id)}
                                  className="rounded px-2 py-1 font-pixel text-[7px] font-bold leading-normal cursor-pointer"
                                  style={{
                                    backgroundColor: active ? lcd.ink : 'transparent',
                                    color: active ? lcd.swatch : lcd.ink,
                                  }}
                                >
                                  {f.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSetCollectionAddKind('project')}
                            className="flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer whitespace-nowrap"
                            style={{
                              borderColor: lcd.ink,
                              backgroundColor: lcd.ink,
                              color: lcd.swatch,
                            }}
                          >
                            <HardDrive className="h-3.5 w-3.5 shrink-0" />
                            <span>+ SD</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetCollectionAddKind('activity')}
                            className="flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer whitespace-nowrap"
                            style={{
                              borderColor: 'rgba(0,0,0,0.28)',
                              backgroundColor: 'rgba(0,0,0,0.08)',
                            }}
                          >
                            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                            <span>+ CART</span>
                          </button>
                          <button
                            type="button"
                            onClick={onToggleCollectionEdit}
                            className="flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer whitespace-nowrap"
                            style={{
                              borderColor: collectionEditMode
                                ? lcd.ink
                                : 'rgba(0,0,0,0.28)',
                              backgroundColor: collectionEditMode
                                ? lcd.ink
                                : 'rgba(0,0,0,0.08)',
                              color: collectionEditMode ? lcd.swatch : lcd.ink,
                            }}
                          >
                            <Pencil className="h-3 w-3 shrink-0" />
                            <span>{collectionEditMode ? 'DONE' : 'EDIT'}</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* 4. STEP-BY-STEP QUIZ & EXAM OS SCREEN */}
                {screen === 'quiz' && (
                  <div className="flex min-h-full flex-col justify-between gap-2">
                    {quizView === 'menu' && (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold">
                            Assessments
                          </span>
                          <span
                            className="font-pixel text-[7.5px] font-bold leading-normal tabular-nums"
                            style={{ color: lcd.mutedInk }}
                          >
                            {uniqueQuizzes.length} SAVED
                            {avgQuizPct !== null ? ` · ${avgQuizPct}% AVG` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                          <button
                            type="button"
                            onClick={onStartNewQuiz}
                            className="flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2.5 cursor-pointer"
                            style={{
                              borderColor: lcd.ink,
                              backgroundColor: lcd.ink,
                              color: lcd.swatch,
                            }}
                          >
                            <Plus className="h-4 w-4 shrink-0" strokeWidth={2.6} />
                            <span className="font-pixel text-[7.5px] font-bold leading-normal">
                              NEW QUIZ
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetQuizView('log')}
                            className="flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2.5 cursor-pointer"
                            style={{
                              borderColor: 'rgba(0,0,0,0.22)',
                              backgroundColor: 'rgba(0,0,0,0.07)',
                            }}
                          >
                            <ListChecks className="h-4 w-4 shrink-0" strokeWidth={2.3} />
                            <span className="font-pixel text-[7.5px] font-bold leading-normal">
                              SCORES
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSetKeypadTarget('term1');
                              onSetQuizView('midterm');
                            }}
                            className="flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2.5 cursor-pointer"
                            style={{
                              borderColor: 'rgba(0,0,0,0.22)',
                              backgroundColor: 'rgba(0,0,0,0.07)',
                            }}
                          >
                            <GraduationCap className="h-4 w-4 shrink-0" strokeWidth={2.3} />
                            <span className="font-pixel text-[7.5px] font-bold leading-normal">
                              MIDTERM
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSetKeypadTarget('term2');
                              onSetQuizView('final');
                            }}
                            className="flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2.5 cursor-pointer"
                            style={{
                              borderColor: 'rgba(0,0,0,0.22)',
                              backgroundColor: 'rgba(0,0,0,0.07)',
                            }}
                          >
                            <Award className="h-4 w-4 shrink-0" strokeWidth={2.3} />
                            <span className="font-pixel text-[7.5px] font-bold leading-normal">
                              FINAL
                            </span>
                          </button>
                        </div>
                      </>
                    )}

                    {quizView === 'log' && (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSetQuizView('menu')}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer"
                            style={{ backgroundColor: 'rgba(0,0,0,0.12)' }}
                          >
                            <ArrowLeft className="h-3 w-3 shrink-0" />
                            <span>MENU</span>
                          </button>
                          <div className="flex items-center gap-0.5 rounded bg-black/10 p-0.5">
                            {(['all', 'upcoming', 'done'] as const).map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => onSetQuizListFilter(f)}
                                className="rounded px-1.5 py-0.5 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                                style={{
                                  backgroundColor:
                                    quizListFilter === f ? lcd.ink : 'transparent',
                                  color:
                                    quizListFilter === f ? lcd.swatch : lcd.ink,
                                }}
                              >
                                {f === 'upcoming' ? 'SOON' : f.toUpperCase()}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="max-h-[96px] space-y-1 overflow-y-auto pr-0.5">
                          {filteredQuizzes.length === 0 ? (
                            <p
                              className="py-3 text-center text-[11px] font-semibold"
                              style={{ color: lcd.mutedInk }}
                            >
                              No quizzes here yet.
                            </p>
                          ) : (
                            filteredQuizzes.map((q) => (
                              <button
                                key={q.key}
                                type="button"
                                onClick={() => onLoadQuiz(q)}
                                className="flex w-full items-center justify-between gap-2 rounded-md border px-2 py-1 text-left cursor-pointer"
                                style={{
                                  borderColor: 'rgba(0,0,0,0.16)',
                                  backgroundColor: 'rgba(0,0,0,0.06)',
                                }}
                              >
                                <div className="flex min-w-0 items-center gap-1.5">
                                  {q.done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                  ) : (
                                    <Circle className="h-3.5 w-3.5 shrink-0 opacity-60" />
                                  )}
                                  <span className="truncate text-[11px] font-bold">
                                    {q.name || 'Quiz'}
                                  </span>
                                  {q.lessonIds.length > 1 && (
                                    <span className="font-pixel text-[6.5px] opacity-70">
                                      ({q.lessonIds.length}L)
                                    </span>
                                  )}
                                </div>
                                <span className="shrink-0 font-pixel text-[7.5px] font-bold leading-normal tabular-nums">
                                  {q.score !== null && q.total
                                    ? `${formatScoreNum(q.score)}/${formatScoreNum(q.total)}`
                                    : q.date
                                      ? formatShortDate(q.date)
                                      : q.done
                                        ? 'DONE'
                                        : 'TBD'}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      </>
                    )}

                    {isPlanStep && (
                      <>
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => onSetQuizView('menu')}
                            aria-label="Back to quiz menu"
                            className="flex h-6 w-6 items-center justify-center rounded p-0 cursor-pointer"
                            style={{ backgroundColor: 'rgba(0,0,0,0.12)' }}
                          >
                            <ArrowLeft className="h-3 w-3 shrink-0" />
                          </button>
                          <div className="flex items-center gap-1">
                            {PLAN_STEPS.map((st) => {
                              const active = st.view === quizView;
                              return (
                                <button
                                  key={st.view}
                                  type="button"
                                  onClick={() => {
                                    if (st.view === 'plan-score') onSetKeypadTarget('score');
                                    onSetQuizView(st.view);
                                  }}
                                  className="rounded px-1.5 py-0.5 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                                  style={{
                                    backgroundColor: active
                                      ? lcd.ink
                                      : 'rgba(0,0,0,0.08)',
                                    color: active ? lcd.swatch : lcd.ink,
                                  }}
                                >
                                  {st.num}.{st.label}
                                </button>
                              );
                            })}
                          </div>
                          {quizDraft.editingKey ? (
                            <button
                              type="button"
                              onClick={onClearQuizDraft}
                              title="Remove quiz"
                              className="flex h-6 w-6 items-center justify-center rounded p-0 cursor-pointer"
                              style={{ backgroundColor: 'rgba(0,0,0,0.12)' }}
                            >
                              <Trash2 className="h-3 w-3 shrink-0" />
                            </button>
                          ) : (
                            <span className="w-6" />
                          )}
                        </div>

                        {quizView === 'plan-name' && (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={quizDraft.name}
                              onChange={(e) =>
                                onUpdateQuizDraft({ name: e.target.value, msg: null })
                              }
                              placeholder="Quiz name (e.g. Quiz 2)..."
                              className="h-8 w-full rounded-md border px-2 text-xs font-bold focus:outline-none"
                              style={{
                                borderColor: lcd.ink,
                                backgroundColor: 'rgba(255,255,255,0.28)',
                                color: lcd.ink,
                              }}
                            />
                            <div className="flex flex-wrap gap-1">
                              {['Quiz 1', 'Quiz 2', 'Quiz 3', 'Long Quiz', 'Practical'].map(
                                (preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() =>
                                      onUpdateQuizDraft({ name: preset, msg: null })
                                    }
                                    className="rounded px-1.5 py-0.5 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                                    style={{
                                      backgroundColor:
                                        quizDraft.name === preset
                                          ? lcd.ink
                                          : 'rgba(0,0,0,0.09)',
                                      color:
                                        quizDraft.name === preset
                                          ? lcd.swatch
                                          : lcd.ink,
                                    }}
                                  >
                                    {preset}
                                  </button>
                                ),
                              )}
                            </div>
                          </div>
                        )}

                        {quizView === 'plan-lessons' && (
                          <div className="max-h-[76px] space-y-1 overflow-y-auto pr-0.5">
                            {sortedLessons.map((l) => {
                              const on = quizDraft.selectedIds.includes(l.id);
                              return (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => {
                                    const next = on
                                      ? quizDraft.selectedIds.filter((id) => id !== l.id)
                                      : [...quizDraft.selectedIds, l.id];
                                    onUpdateQuizDraft({ selectedIds: next, msg: null });
                                  }}
                                  className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-[11px] font-semibold cursor-pointer"
                                  style={{
                                    backgroundColor: on
                                      ? lcd.ink
                                      : 'rgba(0,0,0,0.07)',
                                    color: on ? lcd.swatch : lcd.ink,
                                  }}
                                >
                                  <span className="shrink-0 font-pixel text-[7px] leading-normal">
                                    {l.unit}.{l.subUnit ?? '1'}
                                  </span>
                                  <span className="truncate">{l.topic}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {quizView === 'plan-date' && (
                          <div className="space-y-1.5">
                            <div
                              className="flex items-center gap-1.5 rounded-md border px-2"
                              style={{
                                borderColor: lcd.ink,
                                backgroundColor: 'rgba(255,255,255,0.28)',
                              }}
                            >
                              <Calendar className="h-3.5 w-3.5 shrink-0" />
                              <input
                                type="date"
                                value={quizDraft.date}
                                onChange={(e) =>
                                  onUpdateQuizDraft({ date: e.target.value, msg: null })
                                }
                                className="h-8 w-full bg-transparent font-mono text-xs font-bold focus:outline-none"
                                style={{ color: lcd.ink }}
                              />
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {[
                                { label: 'TODAY', val: today },
                                { label: '+3D', val: addDaysISO(today, 3) },
                                { label: '+7D', val: addDaysISO(today, 7) },
                                { label: 'CLEAR', val: '' },
                              ].map((d) => (
                                <button
                                  key={d.label}
                                  type="button"
                                  onClick={() =>
                                    onUpdateQuizDraft({ date: d.val, msg: null })
                                  }
                                  className="rounded px-2 py-0.5 font-pixel text-[7px] font-bold leading-normal cursor-pointer"
                                  style={{ backgroundColor: 'rgba(0,0,0,0.1)' }}
                                >
                                  {d.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {quizView === 'plan-score' && (
                          <div className="space-y-1.5">
                            <div className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSetKeypadTarget('score')}
                                className="flex flex-col items-start rounded border px-2 py-1 text-left cursor-pointer"
                                style={{
                                  borderColor:
                                    keypadTarget === 'score'
                                      ? lcd.ink
                                      : 'rgba(0,0,0,0.2)',
                                  borderWidth: keypadTarget === 'score' ? 2 : 1,
                                  backgroundColor:
                                    keypadTarget === 'score'
                                      ? 'rgba(0,0,0,0.14)'
                                      : 'rgba(0,0,0,0.05)',
                                }}
                              >
                                <span className="block font-pixel text-[6px] leading-normal">SCORE</span>
                                <span className="font-pixel text-[12px] font-bold leading-normal tabular-nums">
                                  {quizDraft.score || '—'}
                                </span>
                              </button>
                              <span className="font-pixel text-xs font-bold">/</span>
                              <button
                                type="button"
                                onClick={() => onSetKeypadTarget('total')}
                                className="flex flex-col items-start rounded border px-2 py-1 text-left cursor-pointer"
                                style={{
                                  borderColor:
                                    keypadTarget === 'total'
                                      ? lcd.ink
                                      : 'rgba(0,0,0,0.2)',
                                  borderWidth: keypadTarget === 'total' ? 2 : 1,
                                  backgroundColor:
                                    keypadTarget === 'total'
                                      ? 'rgba(0,0,0,0.14)'
                                      : 'rgba(0,0,0,0.05)',
                                }}
                              >
                                <span className="block font-pixel text-[6px] leading-normal">TOTAL</span>
                                <span className="font-pixel text-[12px] font-bold leading-normal tabular-nums">
                                  {quizDraft.total || '—'}
                                </span>
                              </button>
                              <span className="rounded bg-black/12 px-1.5 py-1 font-pixel text-[9px] font-bold leading-normal tabular-nums">
                                {liveDraftPct !== null ? `${liveDraftPct}%` : '--%'}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={quizDraft.pointers}
                                onChange={(e) =>
                                  onUpdateQuizDraft({ pointers: e.target.value })
                                }
                                placeholder="Study pointers..."
                                className="h-6 min-w-0 flex-1 rounded border px-2 text-[10px] font-medium focus:outline-none"
                                style={{
                                  borderColor: 'rgba(0,0,0,0.22)',
                                  backgroundColor: 'rgba(255,255,255,0.26)',
                                  color: lcd.ink,
                                }}
                              />
                              <div className="flex shrink-0 rounded bg-black/10 p-0.5">
                                {(
                                  [
                                    { l: 'A', v: null, t: 'Auto' },
                                    { l: '✓', v: true, t: 'Done' },
                                    { l: '○', v: false, t: 'Pending' },
                                  ] as const
                                ).map((opt) => (
                                  <button
                                    key={opt.t}
                                    type="button"
                                    title={opt.t}
                                    onClick={() =>
                                      onUpdateQuizDraft({ explicitDone: opt.v })
                                    }
                                    className="rounded px-1.5 py-0.5 font-pixel text-[7px] font-bold leading-normal cursor-pointer"
                                    style={{
                                      backgroundColor:
                                        quizDraft.explicitDone === opt.v
                                          ? lcd.ink
                                          : 'transparent',
                                      color:
                                        quizDraft.explicitDone === opt.v
                                          ? lcd.swatch
                                          : lcd.ink,
                                    }}
                                  >
                                    {opt.l}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-pixel text-[6.5px] font-bold leading-normal">
                            {quizDraft.msg ||
                              `${quizDraft.selectedIds.length} LESSON${quizDraft.selectedIds.length === 1 ? '' : 'S'}`}
                          </span>
                          {quizView !== 'plan-score' ? (
                            <button
                              type="button"
                              onClick={() => {
                                const idx = PLAN_STEPS.findIndex(
                                  (s) => s.view === quizView,
                                );
                                const next = PLAN_STEPS[idx + 1]?.view;
                                if (next === 'plan-score') onSetKeypadTarget('score');
                                if (next) onSetQuizView(next);
                              }}
                              className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer"
                              style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
                            >
                              <span>NEXT</span>
                              <ArrowRight className="h-3 w-3 shrink-0" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={onSaveQuizDraft}
                              className="inline-flex items-center gap-1 rounded px-2.5 py-0.5 font-pixel text-[7.5px] font-bold leading-normal cursor-pointer"
                              style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
                            >
                              <Check className="h-3 w-3 shrink-0" />
                              <span>SAVE</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}

                    {quizView === 'midterm' && renderExamScreen('midterm')}
                    {quizView === 'final' && renderExamScreen('final')}
                  </div>
                )}

                {/* 5. ON-SCREEN CONSOLE SETTINGS */}
                {screen === 'settings' && (
                  <div className="flex min-h-full flex-col justify-between gap-2">
                    {/* Sub-tabs */}
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1 rounded-lg bg-black/10 p-0.5">
                        {(
                          [
                            { id: 'shell', label: 'SHELL', icon: Palette },
                            { id: 'screen', label: 'SCREEN', icon: Monitor },
                            { id: 'tag', label: 'TAG', icon: Tag },
                          ] as const
                        ).map((t) => {
                          const Icon = t.icon;
                          const active = settingsTab === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setSettingsTab(t.id)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-pixel text-[7px] font-bold leading-normal cursor-pointer"
                              style={{
                                backgroundColor: active ? lcd.ink : 'transparent',
                                color: active ? lcd.swatch : lcd.ink,
                              }}
                            >
                              <Icon className="h-2.5 w-2.5 shrink-0" />
                              <span>{t.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={onPressHome}
                        className="rounded px-2 py-1 font-pixel text-[7px] font-bold leading-normal cursor-pointer"
                        style={{ backgroundColor: 'rgba(0,0,0,0.12)', color: lcd.ink }}
                      >
                        DONE
                      </button>
                    </div>

                    {/* TAB A: 24 SHELL COLORWAYS + DETAILED HEADER TOGGLE */}
                    {settingsTab === 'shell' && (
                      <div className="pa-screen-in space-y-1.5">
                        <div className="grid grid-cols-8 gap-1">
                          {GBA_SHELL_PRESETS.map((preset) => {
                            const active = shellId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => onChangeGbaConfig({ gbaShell: preset.id })}
                                title={preset.label}
                                aria-label={`Shell color ${preset.label}`}
                                className={`pa-btn-hw flex h-5.5 sm:h-6 w-full items-center justify-center rounded-md border-[1.5px] p-0 cursor-pointer ${
                                  active ? 'scale-105 ring-1 ring-black/45' : 'opacity-90 hover:opacity-100'
                                }`}
                                style={{
                                  backgroundColor: preset.swatch,
                                  borderColor: active ? lcd.ink : 'rgba(0,0,0,0.35)',
                                }}
                              >
                                {active && (
                                  <Check
                                    className="h-3 w-3 shrink-0"
                                    style={{ color: preset.isLight ? '#231F1C' : '#FFFFFF' }}
                                    strokeWidth={3.2}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-lg bg-black/8 px-2 py-1.5">
                          <span className="font-pixel text-[7px] font-bold leading-normal">
                            CONSOLE LAYOUT
                          </span>
                          <div className="flex items-center gap-0.5 rounded bg-black/12 p-0.5">
                            {(
                              [
                                { label: 'COMPACT', val: false },
                                { label: 'DETAILED', val: true },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() =>
                                  onChangeGbaConfig({ gbaDetailed: opt.val })
                                }
                                className="rounded px-2 py-0.5 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                                style={{
                                  backgroundColor:
                                    detailedMode === opt.val ? lcd.ink : 'transparent',
                                  color:
                                    detailedMode === opt.val ? lcd.swatch : lcd.ink,
                                }}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB B: LCD TINT (12) + SCANLINES + AVG SCORE HUD + ACCENT */}
                    {settingsTab === 'screen' && (
                      <div className="pa-screen-in space-y-1.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-pixel text-[6px] font-bold leading-normal opacity-80">
                              LCD SCREEN ({GBA_LCD_PRESETS.length})
                            </span>
                            <span className="font-pixel text-[6px] font-bold leading-normal truncate opacity-80">
                              {lcd.label}
                            </span>
                          </div>
                          <div className="grid grid-cols-6 gap-1">
                            {GBA_LCD_PRESETS.map((preset) => {
                              const active = lcdId === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => onChangeGbaConfig({ gbaLcd: preset.id })}
                                  title={preset.label}
                                  aria-label={`LCD screen tint ${preset.label}`}
                                  className={`pa-btn-hw flex h-5.5 w-full items-center justify-center rounded-md border-[1.5px] p-0 cursor-pointer ${
                                    active ? 'scale-105 ring-1 ring-black/45' : 'opacity-90 hover:opacity-100'
                                  }`}
                                  style={{
                                    borderColor: active ? lcd.ink : 'rgba(0,0,0,0.32)',
                                    backgroundColor: preset.swatch,
                                  }}
                                >
                                  {active && (
                                    <Check
                                      className="h-3 w-3 shrink-0"
                                      style={{ color: preset.ink }}
                                      strokeWidth={3.2}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeGbaConfig({ gbaScanlines: !scanlinesOn })
                            }
                            className="flex items-center justify-between rounded-md bg-black/8 px-2 py-1 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                          >
                            <span>SCANLINES</span>
                            <span>{scanlinesOn ? 'ON' : 'OFF'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onChangeGbaConfig({ showScores: !meta.showScores })
                            }
                            className="flex items-center justify-between rounded-md bg-black/8 px-2 py-1 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                          >
                            <span>AVG HUD</span>
                            <span>{meta.showScores ? 'ON' : 'OFF'}</span>
                          </button>
                        </div>

                        {/* Shared 5-preset Whole-Screen Margin control */}
                        {onChangePageMargin && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-pixel text-[6px] font-bold leading-normal opacity-80">
                                MARGIN
                              </span>
                              <span className="font-pixel text-[6px] leading-normal opacity-75">
                                {PAGE_MARGIN_OPTIONS.find((m) => m.id === pageMargin)?.label ?? 'Balanced'}
                              </span>
                            </div>
                            <div className="grid grid-cols-5 gap-1">
                              {PAGE_MARGIN_OPTIONS.map((opt) => {
                                const active = pageMargin === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => onChangePageMargin(opt.id)}
                                    title={opt.hint}
                                    className="rounded px-0.5 py-1 font-pixel text-[5.8px] sm:text-[6.2px] font-bold leading-normal truncate cursor-pointer"
                                    style={{
                                      backgroundColor: active ? lcd.ink : 'rgba(0,0,0,0.08)',
                                      color: active ? lcd.swatch : lcd.ink,
                                    }}
                                  >
                                    {opt.label.toUpperCase()}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          <span className="shrink-0 font-pixel text-[6px] font-bold leading-normal opacity-80">
                            ACCENT
                          </span>
                          <div className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto py-0.5">
                            {SUBJECT_COLOR_PRESETS.map((c) => {
                              const active = meta.color === c.id;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => onChangeAccentColor(c.id)}
                                  title={c.label}
                                  className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border p-0 cursor-pointer"
                                  style={{
                                    backgroundColor: c.swatch,
                                    borderColor: active ? lcd.ink : 'rgba(0,0,0,0.25)',
                                    borderWidth: active ? 2 : 1,
                                  }}
                                >
                                  {active && (
                                    <Check
                                      className="h-2.5 w-2.5 shrink-0"
                                      style={{ color: c.isLightSwatch ? '#231F1C' : '#FFFFFF' }}
                                      strokeWidth={3.2}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB C: STICKER BADGE + MODEL TAG + TEMPLATE */}
                    {settingsTab === 'tag' && (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap gap-1">
                          {GBA_STICKER_PRESETS.map((st) => {
                            const active = stickerId === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() =>
                                  onChangeGbaConfig({ gbaSticker: st.id })
                                }
                                className="rounded px-1.5 py-0.5 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                                style={{
                                  backgroundColor: active
                                    ? lcd.ink
                                    : 'rgba(0,0,0,0.09)',
                                  color: active ? lcd.swatch : lcd.ink,
                                }}
                              >
                                {st.id === 'none' ? 'NONE' : st.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={14}
                            value={modelDraft}
                            onChange={(e) => setModelDraft(e.target.value)}
                            onBlur={() =>
                              onChangeGbaConfig({
                                gbaModel: modelDraft.trim() || meta.courseNumber,
                              })
                            }
                            placeholder="Model tag..."
                            className="h-7 min-w-0 flex-1 rounded-md border px-2 font-pixel text-[8px] font-bold uppercase focus:outline-none"
                            style={{
                              borderColor: 'rgba(0,0,0,0.28)',
                              backgroundColor: 'rgba(255,255,255,0.28)',
                              color: lcd.ink,
                            }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onChangeGbaConfig({
                                gbaModel: modelDraft.trim() || meta.courseNumber,
                              })
                            }
                            className="h-7 shrink-0 rounded-md px-2 font-pixel text-[7px] font-bold leading-normal cursor-pointer"
                            style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
                          >
                            SET
                          </button>
                          {isWebPreview && onCopyTemplate && (
                            <button
                              type="button"
                              onClick={onCopyTemplate}
                              title="Copy Obsidian Subject Note template"
                              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 font-pixel text-[6.5px] font-bold leading-normal cursor-pointer"
                              style={{
                                borderColor: 'rgba(0,0,0,0.28)',
                                backgroundColor: 'rgba(0,0,0,0.08)',
                              }}
                            >
                              {copiedTpl ? (
                                <Check className="h-3 w-3 shrink-0" />
                              ) : (
                                <Copy className="h-3 w-3 shrink-0" />
                              )}
                              <span>TPL</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* 5 TACTILE PHYSICAL FUNCTION KEYS DIRECTLY UNDER THE SCREEN */}
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {(
                [
                  {
                    id: 'home',
                    icon: Home,
                    label: 'Home',
                    active: screen === 'home' && extension === 'none',
                    onClick: onPressHome,
                  },
                  {
                    id: 'search',
                    icon: Search,
                    label: 'Filter',
                    active: screen === 'search' || hasFilterActive,
                    onClick: onPressSearch,
                  },
                  {
                    id: 'collection',
                    icon: HardDrive,
                    label: 'Projects',
                    active: extension === 'collection',
                    onClick: onToggleCollectionDrawer,
                  },
                  {
                    id: 'quiz',
                    icon: ListChecks,
                    label: 'Quizzes',
                    active: extension === 'keypad',
                    onClick: onToggleQuizKeypad,
                  },
                  {
                    id: 'settings',
                    icon: SlidersHorizontal,
                    label: 'Settings',
                    active: screen === 'settings',
                    onClick: onPressSettings,
                  },
                ] as const
              ).map((btn) => {
                const Icon = btn.icon;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={btn.onClick}
                    title={btn.label}
                    aria-label={btn.label}
                    aria-pressed={btn.active}
                    className={`relative flex h-9 w-full flex-col items-center justify-center rounded-lg border-2 border-[#0E1013] p-0 transition-all cursor-pointer ${
                      btn.active
                        ? 'translate-y-[2px] bg-[#14171B] text-[#FFFCF0] shadow-[inset_0_2px_4px_rgba(0,0,0,0.75)]'
                        : 'bg-[#2C313A] text-[#C9D0D8] shadow-[0_3px_0_0_#0E1013] hover:bg-[#353B46] hover:text-white active:translate-y-[2px] active:shadow-[0_1px_0_0_#0E1013]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={2.3} />
                    <span
                      className={`mt-0.5 h-1 w-3 rounded-full transition-colors ${
                        btn.active ? 'bg-[#5CF29B]' : 'bg-white/15'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* OPTIONAL RIGHT WING (Desktop/Landscape when Detailed mode is ON) */}
          {detailedMode && (
            <div className="hidden md:flex flex-col items-center justify-center gap-3">
              {renderActionButtons(false)}
              <div
                className="grid grid-cols-4 gap-1.5 opacity-80"
                aria-hidden="true"
              >
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="hw-speaker-dot" />
                ))}
              </div>
            </div>
          )}

          {/* OPTIONAL MOBILE/PORTRAIT CONTROLLER STRIP (when Detailed mode is ON on narrow screens) */}
          {detailedMode && (
            <div className="flex items-center justify-between gap-3 px-2 pt-1 md:hidden">
              {renderDpad(true)}
              <div className="flex flex-col items-center gap-1.5">
                {sticker.id !== 'none' && (
                  <span
                    className="inline-flex items-center rounded border-[2px] border-[#231F1C] px-1.5 py-0.5 font-pixel text-[6.5px] font-bold leading-normal shadow-[0_2px_0_0_#231F1C]"
                    style={{ backgroundColor: sticker.bg, color: sticker.text }}
                  >
                    {sticker.label}
                  </span>
                )}
                <div className="grid grid-cols-4 gap-1 opacity-75" aria-hidden="true">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <span key={i} className="hw-speaker-dot" />
                  ))}
                </div>
              </div>
              {renderActionButtons(true)}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
