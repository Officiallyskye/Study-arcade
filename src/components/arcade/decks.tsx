import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  X,
} from 'lucide-react';
import {
  DeckHue,
  DeckIconName,
  LessonNote,
  QuizEvent,
  SubjectDeck,
  VaultTask,
} from '@/src/lib/arcade';
import {
  getSubjectColorPalette,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import { DECK_ICON_OPTIONS, DeckIcon } from './icons';

interface DecksProps {
  decks: SubjectDeck[];
  lessons: LessonNote[];
  tasks: VaultTask[];
  quizzes: QuizEvent[];
  today: string;
  syncDeckColors?: boolean;
  onSelectDeck?: (deckId: string, newLeaf?: boolean) => void;
  onIcon: (deckId: string, icon: DeckIconName) => void;
  onResetFilter?: () => void;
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

export const Decks: React.FC<DecksProps> = ({
  decks,
  lessons,
  quizzes,
  syncDeckColors = true,
  onSelectDeck,
  onIcon,
  onResetFilter,
}) => {
  const [editingIconDeckId, setEditingIconDeckId] = useState<string | null>(null);
  const [centeredIndex, setCenteredIndex] = useState(0);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const cardInnerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const cardCentersRef = useRef<number[]>([]);
  const centeredIndexRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastCenteredCountRef = useRef<number>(0);
  const pointerDragRef = useRef<{ active: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const measureCards = useCallback(() => {
    cardCentersRef.current = decks.map((_, idx) => {
      const el = cardRefs.current[idx];
      return el ? el.offsetLeft + el.offsetWidth / 2 : 0;
    });
  }, [decks]);

  const updateScrollPoses = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const centers = cardCentersRef.current;
    if (centers.length !== decks.length) {
      measureCards();
    }

    const trackWidth = track.clientWidth;
    const trackCenter = trackWidth / 2;
    const scrollLeft = track.scrollLeft;
    const spread = Math.max(260, trackWidth * 0.44);
    const reduced =
      Boolean(track.closest('.pa-anim-none')) ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let closestIdx = 0;
    let closestDist = Infinity;

    for (let idx = 0; idx < decks.length; idx++) {
      const inner = cardInnerRefs.current[idx];
      if (!inner) continue;

      const cardCenter = (cardCentersRef.current[idx] ?? 0) - scrollLeft;
      const rawOffset = (cardCenter - trackCenter) / spread;
      const clamped = Math.max(-1.35, Math.min(1.35, rawOffset));
      const absD = Math.abs(clamped);

      if (absD < closestDist) {
        closestDist = absD;
        closestIdx = idx;
      }

      const isCentered = absD < 0.28;
      if (reduced) {
        inner.style.transform = isCentered ? 'translate3d(0, -4px, 0)' : 'translate3d(0, 0, 0)';
        inner.style.opacity = '1';
      } else {
        const rotate = (clamped * 5.8).toFixed(2);
        const translateY = (-10 + Math.pow(absD, 1.15) * 24).toFixed(1);
        const scale = (1.04 - Math.min(0.14, absD * 0.11)).toFixed(3);
        const opacity = (1 - Math.min(0.24, absD * 0.16)).toFixed(3);
        inner.style.transform = `translate3d(0, ${translateY}px, 0) rotate(${rotate}deg) scale(${scale})`;
        inner.style.opacity = opacity;
      }
      inner.style.zIndex = isCentered ? '10' : '';
      inner.style.boxShadow = isCentered ? '0 8px 0 0 var(--shadow-ink)' : '';
    }

    if (closestIdx !== centeredIndexRef.current) {
      centeredIndexRef.current = closestIdx;
      setCenteredIndex(closestIdx);
    }
  }, [decks.length, measureCards]);

  const schedulePoseUpdate = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      updateScrollPoses();
    });
  }, [updateScrollPoses]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    measureCards();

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

    const ro = new ResizeObserver(() => {
      measureCards();
      schedulePoseUpdate();
    });
    ro.observe(track);
    return () => {
      ro.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [decks.length, measureCards, schedulePoseUpdate, updateScrollPoses]);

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
        </div>

        {decks.length > 0 && (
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
        )}
      </div>

      {decks.length === 0 ? (
        <div className="pa-card-frame mt-2 flex flex-col items-center justify-center gap-2.5 rounded-[22px] bg-paper px-4 py-7 text-center">
          <p className="font-display text-base font-bold text-foreground">
            No decks
          </p>
          {onResetFilter && (
            <button
              type="button"
              onClick={onResetFilter}
              className="keycap mt-1 inline-flex min-h-[38px] items-center rounded-xl border-2 border-outline bg-surface-card px-4 py-1.5 text-xs font-bold text-foreground cursor-pointer"
            >
              1 · 1 · Midterms
            </button>
          )}
        </div>
      ) : (
        <div
          ref={trackRef}
          onScroll={schedulePoseUpdate}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="no-scrollbar pa-scroll-shelf relative -mx-3 flex w-[calc(100%+1.5rem)] min-w-0 items-center gap-4 overflow-x-auto px-[max(24px,calc(50%-89px))] pt-6 pb-9 select-none cursor-grab active:cursor-grabbing sm:-mx-5 sm:w-[calc(100%+2.5rem)] md:-mx-6 md:w-[calc(100%+3rem)] md:gap-5 lg:-mx-8 lg:w-[calc(100%+4rem)]"
        >
        {decks.map((deck, idx) => {
          const deckLessons = lessons.filter((l) => l.subjectId === deck.id);
          const lessonsDone = deckLessons.filter((l) => l.status === 'done').length;
          const lessonsLeft = deckLessons.length - lessonsDone;
          const progressPct =
            deckLessons.length > 0 ? Math.round((lessonsDone / deckLessons.length) * 100) : 100;
          const nextQuiz = quizzes.find((q) => q.subjectId === deck.id);
          const hue = HUE_CLASSES[deck.hue];
          const fallbackHueColor = deck.hue === 'terra' ? 'orange' : deck.hue;
          const syncedPalette =
            syncDeckColors && (deck.gbaShell || deck.color)
              ? getSubjectColorPalette(
                  normalizeSubjectColor(deck.gbaShell || deck.color, fallbackHueColor),
                )
              : null;
          return (
            <div
              key={deck.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              className="shrink-0 [contain:layout_style]"
            >
              <div
                ref={(el) => {
                  cardInnerRefs.current[idx] = el;
                }}
                onClick={(e) => {
                  if (pointerDragRef.current.moved) {
                    pointerDragRef.current.moved = false;
                    return;
                  }
                  onSelectDeck?.(deck.id, e.metaKey || e.ctrlKey);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDeck?.(deck.id, e.metaKey || e.ctrlKey);
                  }
                }}
                aria-label={`${deck.code}, ${lessonsLeft} lessons left`}
                className="surface-white group relative flex h-[228px] w-[174px] sm:h-[238px] sm:w-[180px] flex-col justify-between overflow-hidden rounded-[22px] border-[3px] border-outline bg-surface-card p-3 pt-2.5 text-left shadow-[0_4px_0_0_var(--shadow-ink)] cursor-pointer will-change-transform hover:z-20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal"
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
                  className={`pointer-events-none absolute -left-8 top-11 h-24 w-[240px] -rotate-18 ${
                    syncedPalette ? '' : hue.band
                  } opacity-90`}
                  style={syncedPalette ? { backgroundColor: syncedPalette.accentBg } : undefined}
                  aria-hidden="true"
                >
                  <div className="halftone h-full w-full bg-white/30" />
                </div>
                <div
                  className={`pointer-events-none absolute -left-8 bottom-10 h-6 w-[240px] -rotate-18 ${
                    syncedPalette ? '' : hue.soft
                  } border-y-2 border-outline/20`}
                  style={syncedPalette ? { backgroundColor: syncedPalette.softBg } : undefined}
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
                      className={`inline-flex items-center gap-1 rounded-md border-2 border-outline px-1.5 py-0.5 font-pixel text-[9px] font-bold shadow-[0_2px_0_0_var(--shadow-ink)] ${
                        syncedPalette ? '' : hue.quizBg
                      }`}
                      style={
                        syncedPalette
                          ? {
                              backgroundColor: syncedPalette.accentBg,
                              color: syncedPalette.accentText,
                            }
                          : undefined
                      }
                    >
                      <GraduationCap className="h-3 w-3 shrink-0" />
                      <span>{nextQuiz.daysLeft === 0 ? 'Quiz' : `${nextQuiz.daysLeft}d`}</span>
                    </motion.span>
                  )}
                </div>

                <div className="relative z-10 my-auto flex items-center justify-center">
                  <SparkleDiamond
                    className={`mr-1.5 h-3 w-3 transition-transform duration-300 group-hover:rotate-45 group-hover:scale-125 ${
                      syncedPalette ? '' : hue.deep
                    }`}
                  />

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.93 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingIconDeckId(deck.id);
                    }}
                    title={`Tap to change ${deck.code} icon`}
                    aria-label={`Edit ${deck.code} icon`}
                    className={`surface-white relative flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-outline bg-surface-card shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer ${
                      syncedPalette ? '' : hue.deep
                    }`}
                    style={
                      syncedPalette
                        ? { color: syncedPalette.isLightSwatch ? '#5E5346' : syncedPalette.accentBg }
                        : undefined
                    }
                  >
                    <DeckIcon name={deck.icon} className="h-8 w-8" strokeWidth={2.2} />
                  </motion.button>

                  <SparkleDiamond
                    className={`ml-1.5 h-2.5 w-2.5 transition-transform duration-300 group-hover:-rotate-45 group-hover:scale-125 ${
                      syncedPalette ? '' : hue.deep
                    }`}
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
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          syncedPalette ? '' : hue.band
                        }`}
                        style={{
                          width: `${progressPct}%`,
                          ...(syncedPalette
                            ? {
                                backgroundColor: syncedPalette.isLightSwatch
                                  ? '#8E7D6A'
                                  : syncedPalette.accentBg,
                              }
                            : undefined),
                        }}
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
            </div>
          );
        })}
        </div>
      )}

      {/* Fast Zero-Blur Icon Picker Modal */}
      {editingDeck && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Choose icon for ${editingDeck.code}`}
          onClick={() => setEditingIconDeckId(null)}
        >
          <div
            className="pa-pop-in w-full max-w-sm rounded-[22px] border-[3px] border-outline bg-background p-4 shadow-[0_6px_0_0_var(--shadow-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-pixel text-[9px] text-muted-foreground">
                  {editingDeck.code}
                </span>
                <h3 className="font-display text-lg font-bold text-foreground">
                  Choose deck icon
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingIconDeckId(null)}
                aria-label="Close icon picker"
                className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-5 gap-2">
              {DECK_ICON_OPTIONS.map((opt) => {
                const selected = editingDeck.icon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onIcon(editingDeck.id, opt.id);
                      setEditingIconDeckId(null);
                    }}
                    className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl border-2 p-1.5 transition-transform active:scale-95 cursor-pointer ${
                      selected
                        ? 'border-outline bg-terra text-white shadow-[0_3px_0_0_var(--shadow-ink)]'
                        : 'border-line bg-paper text-foreground hover:border-outline'
                    }`}
                  >
                    <DeckIcon name={opt.id} className="h-5 w-5" />
                    <span className="text-[10px] font-semibold whitespace-nowrap">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
};
