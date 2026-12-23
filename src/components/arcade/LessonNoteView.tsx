import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDot,
  Gamepad2,
  Layers,
  X,
} from 'lucide-react';
import {
  ConfidenceLevel,
  LessonStatus,
  diffDays,
  formatShortDate,
} from '@/src/lib/arcade';
import { PageMarginPreset, getPageMarginClass } from '@/src/lib/hero-modules';
import {
  LessonConnectedNote,
  LessonNavTarget,
  LessonNoteMetadata,
  LessonParentSubjectInfo,
  formatLessonShortTag,
  formatLessonUnitBadge,
} from '@/src/lib/lesson-note';
import {
  VaultSearchCandidate,
  confidenceToDots,
  cycleConfidenceLevel,
  formatScoreNum,
  getGbaLcdPalette,
  getGbaShellPalette,
  nextLessonStatus,
} from '@/src/lib/subject-note';
import { LessonCartridgeShelf } from './LessonCartridgeShelf';
import { SubjectItemIcon } from './SubjectItemIcon';

export interface LessonQuickQuizPatch {
  quizDate: string | null;
  quizScore: number | null;
  quizTotal: number | null;
  quizDone: boolean | null;
}

interface LessonNoteViewProps {
  meta: LessonNoteMetadata;
  parent: LessonParentSubjectInfo;
  today: string;
  /** Sibling navigation resolved by true numeric sequence (`unit` → `sub_unit`). */
  prevLesson: LessonNavTarget | null;
  nextLesson: LessonNavTarget | null;
  /** 1-based position inside the sorted sequence (e.g. `3`). */
  sequenceIndex: number;
  /** Total sibling lessons in the sequence (e.g. `12`). */
  sequenceTotal: number;
  /** Directly connected notes (frontmatter `related`, outgoing wikilinks, incoming backlinks). */
  connectedNotes: LessonConnectedNote[];
  pageMargin?: PageMarginPreset;
  /** Shown in web preview to return back to the Subject Note. */
  onBackToSubject?: () => void;
  onOpenNote?: (path: string, newLeaf?: boolean) => void;
  onChangeStatus?: (next: LessonStatus) => void | Promise<void>;
  onChangeConfidence?: (next: ConfidenceLevel | undefined) => void | Promise<void>;
  onSaveQuickQuiz?: (patch: LessonQuickQuizPatch) => void | Promise<void>;
  onSearchVaultNotes?: (query: string) => VaultSearchCandidate[];
  onLinkRelatedNote?: (candidate: VaultSearchCandidate) => void | Promise<void>;
  onUnlinkRelatedNote?: (note: LessonConnectedNote) => void | Promise<void>;
  onResolveAssetUrl?: (raw: string) => string | undefined;
}

const STATUS_DISPLAY: Record<
  LessonStatus,
  { label: string; short: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  'not-started': { label: 'Not started', short: 'TODO', Icon: Circle },
  ongoing: { label: 'Ongoing', short: 'STUDY', Icon: CircleDot },
  done: { label: 'Completed', short: 'DONE', Icon: CheckCircle2 },
};

const CONF_LABEL: Record<0 | 1 | 2 | 3, string> = {
  0: 'NONE',
  1: 'LOW',
  2: 'MID',
  3: 'HIGH',
};

/**
 * OS-X1 × Bricky Boy horizontal handheld console header for Lesson Notes.
 * Automatically inherits shell colorway, LCD tint, and scanlines from its parent Subject Note.
 */
export const LessonNoteView: React.FC<LessonNoteViewProps> = ({
  meta,
  parent,
  today,
  prevLesson,
  nextLesson,
  sequenceIndex,
  sequenceTotal,
  connectedNotes,
  pageMargin = 'balanced',
  onBackToSubject,
  onOpenNote,
  onChangeStatus,
  onChangeConfidence,
  onSaveQuickQuiz,
  onSearchVaultNotes,
  onLinkRelatedNote,
  onUnlinkRelatedNote,
  onResolveAssetUrl,
}) => {
  const [cartsOpen, setCartsOpen] = useState(connectedNotes.length > 0);
  const [quizEditorOpen, setQuizEditorOpen] = useState(false);

  const [draftDate, setDraftDate] = useState(meta.quizDate ?? '');
  const [draftScore, setDraftScore] = useState(
    meta.quizScore !== undefined ? String(meta.quizScore) : '',
  );
  const [draftTotal, setDraftTotal] = useState(
    meta.quizTotal !== undefined ? String(meta.quizTotal) : '',
  );
  const [draftDone, setDraftDone] = useState(meta.quizDone === true);

  const shell = getGbaShellPalette(parent.shell);
  const lcd = getGbaLcdPalette(parent.lcd);
  const statusInfo = STATUS_DISPLAY[meta.status];
  const StatusIcon = statusInfo.Icon;
  const confDots = confidenceToDots(meta.confidence);
  const unitBadge = formatLessonUnitBadge(meta.unit, meta.subUnit);
  const marginClass = getPageMarginClass(pageMargin);

  const quizSummary = useMemo(() => {
    const hasScore =
      parent.showScores &&
      meta.quizScore !== undefined &&
      meta.quizTotal !== undefined &&
      meta.quizTotal > 0;
    const scoreText = hasScore
      ? `${formatScoreNum(meta.quizScore!)}/${formatScoreNum(meta.quizTotal!)}`
      : null;

    if (meta.quizDone === true) {
      return {
        label: scoreText ?? (meta.quizDate ? formatShortDate(meta.quizDate) : 'Done'),
        tag: 'DONE',
        done: true,
      };
    }
    if (meta.quizDate) {
      const d = diffDays(today, meta.quizDate);
      const tag = d < 0 ? 'PAST' : d === 0 ? 'TODAY' : `${d}D`;
      return {
        label: scoreText ? `${formatShortDate(meta.quizDate)} · ${scoreText}` : formatShortDate(meta.quizDate),
        tag,
        done: hasScore,
      };
    }
    if (meta.quizRaw) {
      return { label: meta.quizRaw, tag: 'QUIZ', done: false };
    }
    return { label: 'Set quiz', tag: '—', done: false };
  }, [meta.quizDate, meta.quizDone, meta.quizRaw, meta.quizScore, meta.quizTotal, parent.showScores, today]);

  const openQuizEditor = () => {
    setDraftDate(meta.quizDate ?? '');
    setDraftScore(meta.quizScore !== undefined ? String(meta.quizScore) : '');
    setDraftTotal(meta.quizTotal !== undefined ? String(meta.quizTotal) : '');
    setDraftDone(meta.quizDone === true);
    setQuizEditorOpen(true);
  };

  const handleSaveQuiz = () => {
    const sNum = draftScore.trim() === '' ? null : Number(draftScore);
    const tNum = draftTotal.trim() === '' ? null : Number(draftTotal);
    void onSaveQuickQuiz?.({
      quizDate: draftDate.trim() || null,
      quizScore: sNum !== null && !Number.isNaN(sNum) ? sNum : null,
      quizTotal: tNum !== null && !Number.isNaN(tNum) ? tNum : null,
      quizDone: draftDone ? true : null,
    });
    setQuizEditorOpen(false);
  };

  const handleOpenParent = (e: React.MouseEvent) => {
    if (onBackToSubject && !e.metaKey && !e.ctrlKey) {
      onBackToSubject();
      return;
    }
    if (parent.notePath && onOpenNote) {
      onOpenNote(parent.notePath, e.metaKey || e.ctrlKey);
    }
  };

  const shellText = shell.textColor;
  const shellMuted = shell.mutedText;
  const isLightShell = Boolean(shell.isLight);

  return (
    <section
      className={`w-full ${marginClass} mx-auto mb-5 select-none`}
      aria-label={`Lesson Console: ${meta.topic}`}
    >
      {/* OS-X1 × Bricky Boy horizontal console chassis */}
      <div
        className="pa-card-frame relative overflow-hidden rounded-[22px] p-2.5 sm:p-3"
        style={{
          background: shell.bodyGradient,
          color: shellText,
        }}
      >
        {/* Subtle translucent hardware inner grid (OS-X1 aesthetic) */}
        {shell.translucent && (
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
            aria-hidden="true"
          />
        )}

        {/* Top molded micro-bar: OS-X1 diagonal hatch + unit stamp + power LED */}
        <div className="relative z-10 mb-2 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            {onBackToSubject && (
              <button
                type="button"
                onClick={onBackToSubject}
                aria-label="Back to subject"
                title="Back to subject"
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-black/25 bg-black/15 hover:bg-black/25 cursor-pointer"
                style={{ color: shellText }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="pa-diag-stripe h-2.5 w-4 shrink-0 opacity-65" aria-hidden="true" />
            <span className="font-pixel text-[8px] font-bold tracking-widest truncate">
              {unitBadge}
            </span>
            <span className="pa-diag-stripe h-2.5 w-4 shrink-0 opacity-65" aria-hidden="true" />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {sequenceTotal > 0 && (
              <span
                className="font-pixel text-[7.5px] font-bold tabular-nums"
                style={{ color: shellMuted }}
              >
                {sequenceIndex}/{sequenceTotal}
              </span>
            )}
            <span
              className="h-2 w-2 rounded-full border border-black/40"
              style={{
                backgroundColor: meta.status === 'done' ? '#64F5A3' : shell.buttonAccent,
                boxShadow:
                  meta.status === 'done'
                    ? '0 0 6px rgba(100,245,163,0.75)'
                    : '0 0 4px rgba(0,0,0,0.25)',
              }}
              title={`Status: ${statusInfo.label}`}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Main 3-column horizontal handheld layout: [Left Wing] [Flush LCD] [Right Wing] */}
        <div className="relative z-10 flex flex-col gap-2 sm:flex-row sm:items-stretch sm:gap-2.5">
          {/* Left Console Wing — Prev Sequence Button (desktop/tablet) */}
          <div className="hidden sm:flex w-[64px] shrink-0 flex-col items-center justify-between py-1">
            <div className="flex items-center gap-1.5 opacity-60" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1C1F24] shadow-inner" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#1C1F24] shadow-inner" />
            </div>

            <button
              type="button"
              disabled={!prevLesson}
              onClick={(e) => {
                if (prevLesson) onOpenNote?.(prevLesson.path, e.metaKey || e.ctrlKey);
              }}
              title={
                prevLesson
                  ? `Previous: ${formatLessonShortTag(prevLesson.unit, prevLesson.subUnit)} · ${prevLesson.topic}`
                  : 'First lesson in sequence'
              }
              aria-label="Previous lesson"
              className={`press flex h-12 w-12 flex-col items-center justify-center rounded-2xl border-2 border-[#16191D] shadow-[0_3px_0_0_#16191D] transition-opacity ${
                prevLesson
                  ? 'bg-[#22262C] text-[#F5F2EA] hover:bg-[#2C3138] cursor-pointer'
                  : 'bg-[#22262C]/45 text-white/35 opacity-45 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="h-4.5 w-4.5" strokeWidth={2.8} />
              <span className="font-pixel text-[6.5px] leading-none">PREV</span>
            </button>

            <span
              className="font-pixel text-[6.5px] truncate max-w-full opacity-75"
              style={{ color: shellMuted }}
            >
              {prevLesson ? formatLessonShortTag(prevLesson.unit, prevLesson.subUnit) : 'START'}
            </span>
          </div>

          {/* Center Flush Glass Bezel + LCD Screen */}
          <div
            className="min-w-0 flex-1 rounded-[16px] border-[2.5px] border-[#15181C] p-1.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.08)]"
            style={{ backgroundColor: shell.bezelBg }}
          >
            <div
              className={`relative overflow-hidden rounded-[11px] px-3 py-2.5 sm:px-3.5 sm:py-3 ${
                parent.scanlines ? 'lcd-screen' : 'lcd-screen lcd-no-scanlines'
              }`}
              style={{
                background: lcd.bg,
                color: lcd.ink,
              }}
            >
              {/* Subtle LCD pixel grid */}
              <div
                className="pointer-events-none absolute inset-0 opacity-35"
                style={{
                  backgroundImage: `linear-gradient(to right, ${lcd.gridLine} 1px, transparent 1px), linear-gradient(to bottom, ${lcd.gridLine} 1px, transparent 1px)`,
                  backgroundSize: '12px 12px',
                }}
                aria-hidden="true"
              />

              <div className="relative z-10 flex flex-col gap-2.5">
                {/* LCD Top Row: Clickable parent subject badge + unit/term metadata */}
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={handleOpenParent}
                    disabled={!parent.notePath && !onBackToSubject}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full border-[1.5px] px-2 py-0.5 text-left transition-transform active:scale-95 ${
                      parent.notePath || onBackToSubject ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                    }`}
                    style={{
                      borderColor: lcd.ink,
                      backgroundColor: lcd.ink,
                      color: lcd.swatch,
                    }}
                    title={parent.courseTitle ? `Open ${parent.courseNumber} — ${parent.courseTitle}` : parent.courseNumber}
                  >
                    <SubjectItemIcon
                      name={parent.icon || 'book-open'}
                      className="h-3 w-3 shrink-0"
                      strokeWidth={2.5}
                      resolveAssetUrl={onResolveAssetUrl}
                    />
                    <span className="font-pixel text-[7.5px] font-bold tracking-wide truncate">
                      {parent.courseNumber}
                    </span>
                    {parent.courseTitle && (
                      <span className="hidden md:inline truncate text-[10px] font-semibold opacity-80">
                        · {parent.courseTitle}
                      </span>
                    )}
                  </button>

                  <div
                    className="flex items-center gap-1.5 font-pixel text-[7px] font-bold"
                    style={{ color: lcd.mutedInk }}
                  >
                    {meta.term && <span className="uppercase">{meta.term}</span>}
                    {meta.date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(meta.date)}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* LCD Hero: Iconize lesson icon tile + lesson title */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl border-2"
                    style={{
                      borderColor: lcd.ink,
                      backgroundColor: 'rgba(0,0,0,0.06)',
                      color: meta.iconColor || lcd.ink,
                    }}
                  >
                    <SubjectItemIcon
                      name={meta.icon || parent.icon || 'book-open'}
                      className="h-6 w-6 sm:h-7 sm:w-7"
                      strokeWidth={2.2}
                      resolveAssetUrl={onResolveAssetUrl}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h1
                      className="font-display text-lg sm:text-xl font-bold leading-tight tracking-tight break-words"
                      style={{ color: lcd.ink, margin: 0 }}
                    >
                      {meta.topic}
                    </h1>
                  </div>
                </div>

                {/* Hairline divider inside LCD */}
                <div
                  className="h-[1.5px] w-full opacity-25"
                  style={{ backgroundColor: lcd.ink }}
                  aria-hidden="true"
                />

                {/* Bricky-Boy style split pill controls inside LCD */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* 1. Completion Status pill */}
                  <button
                    type="button"
                    onClick={() => onChangeStatus?.(nextLessonStatus(meta.status))}
                    title={`Status: ${statusInfo.label} (tap to cycle)`}
                    aria-label={`Lesson status: ${statusInfo.label}`}
                    className="inline-flex h-7 items-center gap-1 rounded-full border-2 px-2.5 font-pixel text-[7.5px] font-bold active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                    style={
                      meta.status === 'done'
                        ? {
                            borderColor: lcd.ink,
                            backgroundColor: lcd.ink,
                            color: lcd.swatch,
                          }
                        : {
                            borderColor: lcd.ink,
                            backgroundColor: 'transparent',
                            color: lcd.ink,
                          }
                    }
                  >
                    <StatusIcon className="h-3 w-3 shrink-0" />
                    <span>{statusInfo.short}</span>
                  </button>

                  {/* 2. Confidence Level pill (1–3 dots) */}
                  <button
                    type="button"
                    onClick={() => onChangeConfidence?.(cycleConfidenceLevel(meta.confidence))}
                    title="Tap to cycle confidence level (1–3)"
                    aria-label={`Confidence level: ${CONF_LABEL[confDots]}`}
                    className="inline-flex h-7 items-center overflow-hidden rounded-full border-2 font-pixel text-[7.5px] font-bold active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                    style={{ borderColor: lcd.ink }}
                  >
                    <span className="inline-flex items-center gap-1 px-2 py-0.5" style={{ color: lcd.ink }}>
                      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                        {[1, 2, 3].map((dot) => (
                          <span
                            key={dot}
                            className="h-2 w-2 rounded-full border"
                            style={{
                              borderColor: lcd.ink,
                              backgroundColor: confDots >= dot ? lcd.ink : 'transparent',
                            }}
                          />
                        ))}
                      </span>
                    </span>
                    <span
                      className="inline-flex h-full items-center px-1.5"
                      style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
                    >
                      {CONF_LABEL[confDots]}
                    </span>
                  </button>

                  {/* 3. Quiz Date / Score pill */}
                  <button
                    type="button"
                    onClick={() => {
                      if (onSaveQuickQuiz) openQuizEditor();
                    }}
                    title={onSaveQuickQuiz ? 'Tap to edit quiz date & score' : quizSummary.label}
                    className={`inline-flex h-7 items-center overflow-hidden rounded-full border-2 font-pixel text-[7.5px] font-bold transition-transform whitespace-nowrap ${
                      onSaveQuickQuiz ? 'active:scale-95 cursor-pointer' : 'cursor-default'
                    }`}
                    style={{ borderColor: lcd.ink }}
                  >
                    <span className="inline-flex items-center gap-1 px-2 py-0.5" style={{ color: lcd.ink }}>
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span className="max-w-[115px] truncate">{quizSummary.label}</span>
                    </span>
                    <span
                      className="inline-flex h-full items-center gap-0.5 px-1.5"
                      style={{ backgroundColor: lcd.ink, color: lcd.swatch }}
                    >
                      {quizSummary.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      <span>{quizSummary.tag}</span>
                    </span>
                  </button>

                  {/* 4. Connected Cartridges drawer toggle */}
                  <button
                    type="button"
                    onClick={() => setCartsOpen((v) => !v)}
                    aria-expanded={cartsOpen}
                    aria-label={`${connectedNotes.length} connected ${connectedNotes.length === 1 ? 'note' : 'notes'}`}
                    title="Toggle connected-note cartridges"
                    className="ml-auto inline-flex h-7 items-center gap-1 rounded-full border-2 px-2.5 font-pixel text-[7.5px] font-bold tabular-nums active:scale-95 transition-colors cursor-pointer whitespace-nowrap"
                    style={{
                      borderColor: lcd.ink,
                      backgroundColor: cartsOpen ? lcd.ink : 'transparent',
                      color: cartsOpen ? lcd.swatch : lcd.ink,
                    }}
                  >
                    <Layers className="h-3 w-3 shrink-0" />
                    <span>{connectedNotes.length}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Console Wing — Next Sequence Button (desktop/tablet) */}
          <div className="hidden sm:flex w-[64px] shrink-0 flex-col items-center justify-between py-1">
            <div className="grid grid-cols-3 gap-1 opacity-55" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="hw-speaker-dot" />
              ))}
            </div>

            <button
              type="button"
              disabled={!nextLesson}
              onClick={(e) => {
                if (nextLesson) onOpenNote?.(nextLesson.path, e.metaKey || e.ctrlKey);
              }}
              title={
                nextLesson
                  ? `Next: ${formatLessonShortTag(nextLesson.unit, nextLesson.subUnit)} · ${nextLesson.topic}`
                  : 'Last lesson in sequence'
              }
              aria-label="Next lesson"
              className={`press flex h-12 w-12 flex-col items-center justify-center rounded-2xl border-2 border-[#16191D] shadow-[0_3px_0_0_#16191D] transition-opacity ${
                nextLesson
                  ? 'bg-[#22262C] text-[#F5F2EA] hover:bg-[#2C3138] cursor-pointer'
                  : 'bg-[#22262C]/45 text-white/35 opacity-45 cursor-not-allowed'
              }`}
            >
              <ChevronRight className="h-4.5 w-4.5" strokeWidth={2.8} />
              <span className="font-pixel text-[6.5px] leading-none">NEXT</span>
            </button>

            <span
              className="font-pixel text-[6.5px] truncate max-w-full opacity-75"
              style={{ color: shellMuted }}
            >
              {nextLesson ? formatLessonShortTag(nextLesson.unit, nextLesson.subUnit) : 'END'}
            </span>
          </div>

          {/* Mobile compact Prev / Next bar directly docked to bottom console bezel */}
          <div className="flex sm:hidden items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={!prevLesson}
              onClick={(e) => {
                if (prevLesson) onOpenNote?.(prevLesson.path, e.metaKey || e.ctrlKey);
              }}
              className={`press flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#16191D] px-2 font-pixel text-[8px] font-bold shadow-[0_2px_0_0_#16191D] ${
                prevLesson
                  ? 'bg-[#22262C] text-[#F5F2EA] cursor-pointer'
                  : 'bg-[#22262C]/40 text-white/40 opacity-50 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={2.8} />
              <span className="truncate">
                {prevLesson ? `PREV · ${formatLessonShortTag(prevLesson.unit, prevLesson.subUnit)}` : 'FIRST'}
              </span>
            </button>

            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                isLightShell ? 'border-black/20 bg-black/10' : 'border-white/20 bg-black/20'
              }`}
              aria-hidden="true"
            >
              <Gamepad2 className="h-3.5 w-3.5 opacity-75" />
            </span>

            <button
              type="button"
              disabled={!nextLesson}
              onClick={(e) => {
                if (nextLesson) onOpenNote?.(nextLesson.path, e.metaKey || e.ctrlKey);
              }}
              className={`press flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#16191D] px-2 font-pixel text-[8px] font-bold shadow-[0_2px_0_0_#16191D] ${
                nextLesson
                  ? 'bg-[#22262C] text-[#F5F2EA] cursor-pointer'
                  : 'bg-[#22262C]/40 text-white/40 opacity-50 cursor-not-allowed'
              }`}
            >
              <span className="truncate">
                {nextLesson ? `NEXT · ${formatLessonShortTag(nextLesson.unit, nextLesson.subUnit)}` : 'LAST'}
              </span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2.8} />
            </button>
          </div>
        </div>
      </div>

      {/* Inline quick Quiz Editor modal */}
      <AnimatePresence>
        {quizEditorOpen && (
          <motion.div
            key="lesson-quiz-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Edit lesson quiz"
            onClick={() => setQuizEditorOpen(false)}
          >
            <motion.div
              key="lesson-quiz-modal-card"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-xs rounded-[20px] border-[3px] border-outline bg-background p-4 text-foreground shadow-[0_6px_0_0_var(--shadow-ink)]"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <span className="font-pixel text-[8px] text-muted-foreground">{unitBadge}</span>
                <h3 className="font-display text-base font-bold text-foreground">Lesson quiz</h3>
              </div>
              <button
                type="button"
                onClick={() => setQuizEditorOpen(false)}
                aria-label="Close quiz editor"
                className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="block">
                <span className="font-pixel text-[7.5px] text-muted-foreground">QUIZ DATE</span>
                <input
                  type="date"
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-line bg-paper px-3 py-1.5 text-sm text-foreground outline-none focus:border-outline"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-pixel text-[7.5px] text-muted-foreground">SCORE</span>
                  <input
                    type="number"
                    step="any"
                    value={draftScore}
                    onChange={(e) => setDraftScore(e.target.value)}
                    placeholder="—"
                    className="mt-1 w-full rounded-xl border-2 border-line bg-paper px-3 py-1.5 text-sm text-foreground outline-none focus:border-outline"
                  />
                </label>
                <label className="block">
                  <span className="font-pixel text-[7.5px] text-muted-foreground">TOTAL</span>
                  <input
                    type="number"
                    step="any"
                    value={draftTotal}
                    onChange={(e) => setDraftTotal(e.target.value)}
                    placeholder="—"
                    className="mt-1 w-full rounded-xl border-2 border-line bg-paper px-3 py-1.5 text-sm text-foreground outline-none focus:border-outline"
                  />
                </label>
              </div>

              <label className="flex items-center justify-between rounded-xl border-2 border-line bg-paper px-3 py-2 cursor-pointer">
                <span className="text-xs font-semibold text-foreground">Mark quiz done</span>
                <input
                  type="checkbox"
                  checked={draftDone}
                  onChange={(e) => setDraftDone(e.target.checked)}
                  className="h-4 w-4 accent-teal"
                />
              </label>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuizEditorOpen(false)}
                className="rounded-xl border-2 border-line bg-paper px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveQuiz}
                className="pa-card-frame rounded-xl bg-teal px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Save
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-down Connected Notes Cartridge Shelf */}
      <AnimatePresence initial={false}>
        {cartsOpen && (
          <motion.div
            key="lesson-cartridge-shelf"
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <LessonCartridgeShelf
              notes={connectedNotes}
              accentColor={parent.shell}
              onOpenNote={onOpenNote}
              onSearchVaultNotes={onSearchVaultNotes}
              onLinkRelatedNote={onLinkRelatedNote}
              onUnlinkRelatedNote={onUnlinkRelatedNote}
              onResolveAssetUrl={onResolveAssetUrl}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle shared bottom rule separating the console from Markdown lesson notes */}
      <hr className="pa-divider mt-4" />
    </section>
  );
};
