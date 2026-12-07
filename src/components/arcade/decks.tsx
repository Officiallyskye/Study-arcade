import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ExternalLink,
  GraduationCap,
  Pencil,
  X,
} from 'lucide-react';
import {
  ConfidenceLevel,
  DeckHue,
  DeckIconName,
  LessonNote,
  QuizEvent,
  SubjectDeck,
  VaultTask,
  formatRelativeEdit,
  formatShortDate,
} from '@/src/lib/arcade';
import { DECK_ICON_OPTIONS, DeckIcon } from './icons';

interface DecksProps {
  decks: SubjectDeck[];
  lessons: LessonNote[];
  tasks: VaultTask[];
  quizzes: QuizEvent[];
  today: string;
  activeDeckId?: string | null;
  onSelectDeck?: (deckId: string | null) => void;
  onIcon: (deckId: string, icon: DeckIconName) => void;
  onToggleLesson: (lessonId: string) => void;
  onSetConfidence?: (lessonId: string, confidence: ConfidenceLevel | undefined) => void;
  onToggleTask: (taskId: string) => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
}

const HUE_CLASSES: Record<
  DeckHue,
  {
    band: string;
    soft: string;
    deep: string;
    quizBg: string;
  }
> = {
  teal: {
    band: 'bg-teal',
    soft: 'bg-teal-soft',
    deep: 'text-teal-deep',
    quizBg: 'bg-teal text-white',
  },
  green: {
    band: 'bg-green',
    soft: 'bg-green-soft',
    deep: 'text-green-deep',
    quizBg: 'bg-green text-white',
  },
  terra: {
    band: 'bg-terra',
    soft: 'bg-terra-soft',
    deep: 'text-terra-deep',
    quizBg: 'bg-terra text-white',
  },
  violet: {
    band: 'bg-violet',
    soft: 'bg-violet-soft',
    deep: 'text-violet-deep',
    quizBg: 'bg-violet text-white',
  },
};

function SparkleDiamond({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 0L10 6L16 8L10 10L8 16L6 10L0 8L6 6L8 0Z" />
    </svg>
  );
}

interface CardScrollPose {
  rotate: number;
  translateY: number;
  scale: number;
  opacity: number;
  isCentered: boolean;
}

export const Decks: React.FC<DecksProps> = ({
  decks,
  lessons,
  tasks,
  quizzes,
  today,
  activeDeckId,
  onSelectDeck,
  onIcon,
  onToggleLesson,
  onSetConfidence,
  onToggleTask,
  onOpenNote,
}) => {
  const [editingIconDeckId, setEditingIconDeckId] = useState<string | null>(null);
  const [internalOpenDeckId, setInternalOpenDeckId] = useState<string | null>(null);
  const [centeredIndex, setCenteredIndex] = useState(0);
  const [poses, setPoses] = useState<CardScrollPose[]>(() =>
    decks.map((_, i) => ({
      rotate: (i - 1) * 3.5,
      translateY: Math.abs(i - 1) * 6,
      scale: i === 1 ? 1 : 0.94,
      opacity: 1,
      isCentered: i === 1,
    })),
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const rafRef = useRef<number | null>(null);
  const lastCenteredCountRef = useRef<number>(0);
  const pointerDragRef = useRef<{ active: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const openDeckId = activeDeckId !== undefined ? activeDeckId : internalOpenDeckId;
  const setOpenDeckId = (id: string | null) => {
    setInternalOpenDeckId(id);
    onSelectDeck?.(id);
  };

  const updateScrollPoses = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const trackCenter = track.clientWidth / 2;
    const spread = Math.max(260, track.clientWidth * 0.44);

    let closestIdx = 0;
    let closestDist = Infinity;

    const nextPoses: CardScrollPose[] = decks.map((_, idx) => {
      const el = cardRefs.current[idx];
      if (!el) {
        return { rotate: 0, translateY: 0, scale: 1, opacity: 1, isCentered: false };
      }
      const cardCenter = el.offsetLeft + el.offsetWidth / 2 - track.scrollLeft;
      const rawOffset = (cardCenter - trackCenter) / spread;
      const clamped = Math.max(-1.35, Math.min(1.35, rawOffset));
      const absD = Math.abs(clamped);

      if (absD < closestDist) {
        closestDist = absD;
        closestIdx = idx;
      }

      return {
        rotate: Number((clamped * 6.5).toFixed(2)),
        translateY: Number((Math.pow(absD, 1.3) * 14).toFixed(1)),
        scale: Number((1 - Math.min(0.11, absD * 0.08)).toFixed(3)),
        opacity: Number((1 - Math.min(0.18, absD * 0.12)).toFixed(3)),
        isCentered: absD < 0.28,
      };
    });

    setCenteredIndex(closestIdx);
    setPoses(nextPoses);
  }, [decks]);

  const schedulePoseUpdate = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      updateScrollPoses();
      rafRef.current = null;
    });
  }, [updateScrollPoses]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    if (decks.length > 0 && lastCenteredCountRef.current !== decks.length) {
      lastCenteredCountRef.current = decks.length;
      const isWide = track.clientWidth >= 560;
      const startIdx = isWide && decks.length > 2 ? 1 : 0;
      const startCard = cardRefs.current[startIdx] ?? cardRefs.current[0];
      if (startCard) {
        const targetLeft =
          startCard.offsetLeft - track.clientWidth / 2 + startCard.clientWidth / 2;
        track.scrollLeft = Math.max(0, targetLeft);
      }
    }
    updateScrollPoses();

    const ro = new ResizeObserver(() => schedulePoseUpdate());
    ro.observe(track);
    return () => {
      ro.disconnect();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [decks.length, schedulePoseUpdate, updateScrollPoses]);

  const scrollToCard = (idx: number) => {
    const track = trackRef.current;
    const clampedIdx = Math.max(0, Math.min(decks.length - 1, idx));
    const card = cardRefs.current[clampedIdx];
    if (!track || !card) return;
    const left = card.offsetLeft - track.clientWidth / 2 + card.clientWidth / 2;
    track.scrollTo({ left, behavior: 'smooth' });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      track.scrollLeft += e.deltaY * 0.85;
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    pointerDragRef.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: track.scrollLeft,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const drag = pointerDragRef.current;
    if (!track || !drag.active) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 6) drag.moved = true;
    track.scrollLeft = drag.scrollLeft - dx;
  };

  const handleMouseUp = () => {
    pointerDragRef.current.active = false;
  };

  const editingDeck = decks.find((d) => d.id === editingIconDeckId) ?? null;
  const openDeck = decks.find((d) => d.id === openDeckId) ?? null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.12 }}
      className="w-full min-w-0 overflow-visible"
      aria-label="Subject Decks"
    >
      <div className="mb-1 flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <h2 className="font-pixel shrink-0 text-xs text-muted-foreground">Decks</h2>
          <span className="truncate text-xs font-medium text-muted-foreground hidden sm:inline">
            Swipe or scroll cards · Tap icon to edit
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollToCard(centeredIndex - 1)}
            disabled={centeredIndex === 0}
            aria-label="Scroll decks left"
            className="surface-white press flex h-8 w-8 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.6} />
          </button>
          <div className="flex items-center gap-1 px-1" aria-hidden="true">
            {decks.map((d, i) => (
              <button
                key={d.id}
                type="button"
                onClick={() => scrollToCard(i)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  centeredIndex === i ? 'w-5 bg-terra' : 'w-2 bg-line hover:bg-muted-foreground/40'
                }`}
                tabIndex={-1}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => scrollToCard(centeredIndex + 1)}
            disabled={centeredIndex === decks.length - 1}
            aria-label="Scroll decks right"
            className="surface-white press flex h-8 w-8 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2.6} />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={schedulePoseUpdate}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="no-scrollbar relative -mx-3 flex w-[calc(100%+1.5rem)] min-w-0 items-center gap-4 overflow-x-auto px-[max(24px,calc(50%-89px))] pt-6 pb-9 select-none cursor-grab active:cursor-grabbing sm:-mx-5 sm:w-[calc(100%+2.5rem)] md:-mx-6 md:w-[calc(100%+3rem)] md:gap-5 lg:-mx-8 lg:w-[calc(100%+4rem)]"
      >
        {decks.map((deck, idx) => {
          const deckLessons = lessons.filter((l) => l.subjectId === deck.id);
          const lessonsDone = deckLessons.filter((l) => l.status === 'done').length;
          const lessonsLeft = deckLessons.length - lessonsDone;
          const progressPct =
            deckLessons.length > 0 ? Math.round((lessonsDone / deckLessons.length) * 100) : 100;
          const nextQuiz = quizzes.find((q) => q.subjectId === deck.id);
          const hue = HUE_CLASSES[deck.hue];
          const pose = poses[idx] ?? {
            rotate: 0,
            translateY: 0,
            scale: 1,
            opacity: 1,
            isCentered: false,
          };

          return (
            <motion.div
              key={deck.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: 'spring',
                stiffness: 280,
                damping: 24,
                delay: 0.08 + idx * 0.04,
              }}
              className="shrink-0"
            >
              <div
                onClick={() => {
                  if (pointerDragRef.current.moved) {
                    pointerDragRef.current.moved = false;
                    return;
                  }
                  setOpenDeckId(deck.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setOpenDeckId(deck.id);
                  }
                }}
                aria-label={`${deck.code}, ${lessonsLeft} lessons left`}
                style={{
                  transform: `translateY(${pose.translateY}px) rotate(${pose.rotate}deg) scale(${pose.scale})`,
                  opacity: pose.opacity,
                }}
                className={`surface-white keycap group relative flex h-[228px] w-[174px] sm:h-[238px] sm:w-[180px] flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-outline bg-surface-card p-3 pt-2.5 text-left cursor-pointer transition-[box-shadow,filter] duration-150 will-change-transform hover:z-20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal ${
                  pose.isCentered ? 'z-10' : ''
                }`}
              >
                {/* Molded Cartridge Top Grip Grooves */}
                <div
                  className="cartridge-grip pointer-events-none mx-auto mb-0.5 h-1.5 w-14 rounded-sm opacity-75"
                  aria-hidden="true"
                />

                <div
                  className="pointer-events-none absolute inset-y-0 -left-16 w-14 bg-white/35 opacity-0 blur-[1px] group-hover:opacity-100 group-hover:card-sheen"
                  aria-hidden="true"
                />

                <div
                  className={`pointer-events-none absolute -left-8 top-11 h-24 w-[240px] -rotate-18 ${hue.band} opacity-90`}
                  aria-hidden="true"
                >
                  <div className="halftone h-full w-full bg-white/30" />
                </div>
                <div
                  className={`pointer-events-none absolute -left-8 bottom-10 h-6 w-[240px] -rotate-18 ${hue.soft} border-y-2 border-outline/20`}
                  aria-hidden="true"
                />

                <div className="relative z-10 flex items-start justify-between gap-1">
                  <div className="leading-none">
                    <span className="font-display text-2xl font-bold text-foreground tabular-nums">
                      {lessonsLeft}
                    </span>
                    <span className="block font-pixel text-[9px] font-bold text-muted-foreground mt-0.5">
                      left
                    </span>
                  </div>

                  {nextQuiz && (
                    <motion.span
                      initial={{ scale: 0.85 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                      className={`inline-flex items-center gap-1 rounded-full border-2 border-outline px-2 py-0.5 font-pixel text-[9px] font-bold shadow-[0_2px_0_0_var(--shadow-ink)] ${hue.quizBg}`}
                    >
                      <GraduationCap className="h-3 w-3 shrink-0" />
                      <span>{nextQuiz.daysLeft === 0 ? 'Quiz' : `${nextQuiz.daysLeft}d`}</span>
                    </motion.span>
                  )}
                </div>

                <div className="relative z-10 my-auto flex items-center justify-center">
                  <SparkleDiamond
                    className={`mr-1.5 h-3 w-3 transition-transform duration-300 group-hover:rotate-45 group-hover:scale-125 ${hue.deep}`}
                  />

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.93 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingIconDeckId(deck.id);
                    }}
                    aria-label={`Edit ${deck.code} icon`}
                    className={`surface-white relative flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-outline bg-surface-card shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer ${hue.deep}`}
                  >
                    <DeckIcon name={deck.icon} className="h-8 w-8" strokeWidth={2.2} />
                    <span className="surface-white absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-outline bg-surface-card text-foreground">
                      <Pencil className="h-3 w-3" strokeWidth={2.3} />
                    </span>
                  </motion.button>

                  <SparkleDiamond
                    className={`ml-1.5 h-2.5 w-2.5 transition-transform duration-300 group-hover:-rotate-45 group-hover:scale-125 ${hue.deep}`}
                  />
                </div>

                <div className="relative z-10 flex items-end justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="block font-pixel text-[10px] font-bold text-foreground truncate">
                      {deck.code}
                    </span>
                    <div
                      className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-outline/40 bg-line/60"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full rounded-full ${hue.band}`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="rotate-180 leading-none shrink-0">
                    <span className="font-display text-xl font-bold text-foreground tabular-nums">
                      {lessonsLeft}
                    </span>
                    <span className="block font-pixel text-[8px] font-bold text-muted-foreground mt-0.5">
                      left
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Icon Picker Modal */}
      <AnimatePresence>
        {editingDeck && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Choose icon for ${editingDeck.code}`}
            onClick={() => setEditingIconDeckId(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="w-full max-w-sm rounded-[24px] border-[3px] border-outline bg-background p-5 shadow-[0_6px_0_0_var(--shadow-ink)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-pixel text-[10px] text-muted-foreground">
                    {editingDeck.code}
                  </span>
                  <h3 className="font-display text-xl font-bold text-foreground">
                    Choose deck icon
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingIconDeckId(null)}
                  aria-label="Close icon picker"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-5 gap-2.5">
                {DECK_ICON_OPTIONS.map((opt) => {
                  const selected = editingDeck.icon === opt.id;
                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        onIcon(editingDeck.id, opt.id);
                        setEditingIconDeckId(null);
                      }}
                      className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 cursor-pointer ${
                        selected
                          ? 'border-outline bg-terra text-white shadow-[0_3px_0_0_var(--shadow-ink)]'
                          : 'border-line bg-paper text-foreground hover:border-outline'
                      }`}
                    >
                      <DeckIcon name={opt.id} className="h-5 w-5" />
                      <span className="text-[10px] font-semibold">{opt.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subject Detail Sheet */}
      <AnimatePresence>
        {openDeck && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={openDeck.title}
            onClick={() => setOpenDeckId(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 36, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
              className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 shadow-[0_8px_0_0_var(--shadow-ink)]"
              onClick={(e) => e.stopPropagation()}
            >
              {(() => {
                const deckLessons = lessons
                  .filter((l) => l.subjectId === openDeck.id)
                  .sort((a, b) => b.lastEditedISO.localeCompare(a.lastEditedISO));
                const lastEdited = deckLessons[0];
                const deckTasks = tasks.filter((t) => t.subjectId === openDeck.id);
                const nextQuiz = quizzes.find((q) => q.subjectId === openDeck.id);
                const hue = HUE_CLASSES[openDeck.hue];

                return (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`squircle flex h-12 w-12 items-center justify-center border-2 border-outline ${hue.soft} ${hue.deep}`}
                        >
                          <DeckIcon name={openDeck.icon} className="h-6 w-6" />
                        </div>
                        <div>
                          <span className="font-pixel text-[10px] text-muted-foreground">
                            {openDeck.code} · #{openDeck.taskTag}
                          </span>
                          <h3 className="font-display text-xl font-bold text-foreground">
                            {openDeck.title}
                          </h3>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {onOpenNote && (
                          <button
                            type="button"
                            onClick={(e) => onOpenNote(openDeck.notePath, e.metaKey || e.ctrlKey)}
                            className="press inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-outline bg-teal-soft px-3 text-xs font-semibold text-teal-deep cursor-pointer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Open note</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOpenDeckId(null)}
                          aria-label="Close subject details"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
                        >
                          <X className="h-4.5 w-4.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-2xl border-2 border-line bg-paper p-3">
                        <span className="font-pixel text-[10px] text-muted-foreground">
                          Next Quiz
                        </span>
                        <p className="mt-0.5 font-display text-base font-semibold text-foreground">
                          {nextQuiz
                            ? `${nextQuiz.title} · ${formatShortDate(nextQuiz.date)}`
                            : 'No quiz scheduled'}
                        </p>
                      </div>
                      <div className="rounded-2xl border-2 border-line bg-paper p-3">
                        <span className="font-pixel text-[10px] text-muted-foreground">
                          Last Lesson (D12)
                        </span>
                        <p className="mt-0.5 font-display text-base font-semibold text-foreground truncate">
                          {lastEdited
                            ? `${lastEdited.topic} · ${formatRelativeEdit(lastEdited.lastEditedISO, today)}`
                            : 'No lessons'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <span className="font-pixel text-[10px] text-muted-foreground">
                        Lessons ({deckLessons.filter((l) => l.status !== 'done').length} left)
                      </span>
                      <div className="mt-2 space-y-2">
                        {deckLessons.slice(0, 6).map((l) => (
                          <div
                            key={l.id}
                            className="rounded-2xl border-2 border-line bg-paper px-3.5 py-2.5 hover:border-outline"
                          >
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onToggleLesson(l.id)}
                                className="press flex min-w-0 flex-1 items-center justify-between gap-3 text-left cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-foreground truncate">
                                    {l.topic}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    Unit {l.unit} · {formatRelativeEdit(l.lastEditedISO, today)}
                                    {l.quizDate ? ` · Quiz ${formatShortDate(l.quizDate)}` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-outline px-2.5 py-1 font-pixel text-[10px] ${
                                    l.status === 'done'
                                      ? 'bg-teal-soft text-teal-deep'
                                      : 'bg-terra-soft text-terra-deep'
                                  }`}
                                >
                                  {l.status === 'done' ? (
                                    <CheckCircle2 className="h-3 w-3" />
                                  ) : (
                                    <Circle className="h-3 w-3" />
                                  )}
                                  <span>{l.status}</span>
                                </span>
                              </button>
                              {onOpenNote && l.notePath && (
                                <button
                                  type="button"
                                  onClick={(e) => onOpenNote(l.notePath!, e.metaKey || e.ctrlKey)}
                                  aria-label={`Open ${l.topic} note`}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-surface-card text-muted-foreground hover:border-outline hover:text-foreground cursor-pointer"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>

                            {onSetConfidence && (
                              <div className="mt-2 flex items-center gap-1.5 border-t border-line/70 pt-2">
                                <span className="font-pixel text-[9px] text-muted-foreground mr-1">
                                  Confidence
                                </span>
                                {(['shaky', 'okay', 'solid'] as const).map((level) => {
                                  const selected = l.confidence === level;
                                  const activeStyle =
                                    level === 'shaky'
                                      ? 'border-outline bg-terra-soft text-terra-deep'
                                      : level === 'okay'
                                        ? 'border-outline bg-violet-soft text-violet-deep'
                                        : 'border-outline bg-teal-soft text-teal-deep';
                                  return (
                                    <button
                                      key={level}
                                      type="button"
                                      onClick={() =>
                                        onSetConfidence(l.id, selected ? undefined : level)
                                      }
                                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                                        selected
                                          ? activeStyle
                                          : 'border-line bg-surface-card text-muted-foreground hover:border-outline hover:text-foreground'
                                      }`}
                                    >
                                      {level}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {deckTasks.length > 0 && (
                      <div className="mt-4">
                        <span className="font-pixel text-[10px] text-muted-foreground">
                          Tasks (#{openDeck.taskTag})
                        </span>
                        <div className="mt-2 space-y-2">
                          {deckTasks.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onToggleTask(t.id)}
                              className="flex w-full items-center gap-3 rounded-2xl border-2 border-line bg-paper px-3.5 py-2.5 text-left cursor-pointer"
                            >
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-teal ${
                                  t.done ? 'bg-teal text-white' : 'text-transparent'
                                }`}
                              >
                                <Check className="h-3 w-3" strokeWidth={3} />
                              </span>
                              <span
                                className={`text-sm font-medium ${
                                  t.done ? 'opacity-55 line-through' : 'text-foreground'
                                }`}
                              >
                                {t.title}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
