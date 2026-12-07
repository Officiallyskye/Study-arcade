import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Banknote,
  Box,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  ExternalLink,
  Flame,
  Gamepad2,
  GraduationCap,
  Minus,
  Play,
  Plus,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  ArcadeState,
  QuizEvent,
  VaultTask,
  diffDays,
  formatRelativeEdit,
  formatShortDate,
  formatWeekdayShort,
  getReviewCandidates,
  getWeekRail,
  pickSurpriseReviewLesson,
} from '@/src/lib/arcade';
import {
  HERO_SLOT_META,
  HeroConfig,
  HeroModuleId,
  HeroSlotId,
  canPlaceInSlot,
  getCrtColor,
  getShellAccent,
  getStickerTag,
  resolveHeroConfig,
} from '@/src/lib/hero-modules';
import { AvatarFaceScreen } from '@/src/components/arcade/AvatarFaceScreen';

export interface BadgeProps {
  state: ArcadeState;
  today: string;
  nextQuiz?: QuizEvent;
  quizzes?: QuizEvent[];
  onSettings: () => void;
  onOpenModules?: () => void;
  onStart: () => void;
  onStepContinue?: (newLeaf?: boolean) => void;
  onReviewDeck: (subjectId: string) => void;
  onWeekTap: (dateISO: string, newLeaf?: boolean) => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onOpenDeck?: (subjectId: string) => void;
  onDockNavigate?: (appId: string, newLeaf?: boolean) => void;
  heroConfigOverride?: HeroConfig;
  editMode?: boolean;
  selectedSlot?: HeroSlotId | null;
  draggingModuleId?: HeroModuleId | null;
  onSelectSlot?: (slot: HeroSlotId) => void;
  onDropModule?: (slot: HeroSlotId, moduleId: HeroModuleId) => void;
  onClearSlot?: (slot: HeroSlotId) => void;
}

const MISSION_TABS = [
  { id: 0 as const, label: 'Mission' },
  { id: 1 as const, label: 'Quiz' },
  { id: 2 as const, label: 'Brief' },
];

const LCD_MODES = [
  { id: 0 as const, tag: 'SYNC', short: 'SYNC' },
  { id: 1 as const, tag: 'RADAR', short: 'RDR' },
  { id: 2 as const, tag: 'WEEK', short: 'WK' },
];

const SHORTCUT_ITEMS: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'nursing', label: 'Nursing', icon: Stethoscope },
  { id: 'tasks', label: 'Tasks', icon: CalendarCheck2 },
  { id: 'movies', label: 'Movies', icon: Clapperboard },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'budget', label: 'Budget', icon: Banknote },
  { id: 'projects', label: 'Projects', icon: Box },
];

export const Badge: React.FC<BadgeProps> = ({
  state,
  today,
  nextQuiz,
  quizzes = [],
  onSettings,
  onOpenModules,
  onStart,
  onStepContinue,
  onReviewDeck,
  onWeekTap,
  onOpenNote,
  onOpenDeck,
  onDockNavigate,
  heroConfigOverride,
  editMode = false,
  selectedSlot = null,
  draggingModuleId = null,
  onSelectSlot,
  onDropModule,
  onClearSlot,
}) => {
  const [page, setPage] = useState<0 | 1 | 2>(0);
  const [lcdMode, setLcdMode] = useState<0 | 1 | 2>(0);
  const [swingKey, setSwingKey] = useState(0);
  const [selectedDay, setSelectedDay] = useState(today);
  const [lastSurpriseId, setLastSurpriseId] = useState<string | null>(null);
  const [hoverDropSlot, setHoverDropSlot] = useState<HeroSlotId | null>(null);
  const [pokeWink, setPokeWink] = useState(false);
  const pokeTimerRef = useRef<number | null>(null);
  const dragStartX = useRef<number | null>(null);

  const config = resolveHeroConfig(heroConfigOverride ?? state.settings.heroConfig);
  const { upperRight, screenPrimary, screenCompanion, lowerRail } = config.slots;
  const crtPalette = getCrtColor(config.crtColor);
  const shellPalette = getShellAccent(config.shellAccent);
  const sticker = getStickerTag(config.stickerTag);

  const currentHour = new Date().getHours();
  const autoGreeting =
    currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening';
  const greetingText = config.customGreeting.trim() || autoGreeting;

  const triggerAvatarPoke = () => {
    if (editMode) return;
    setPokeWink(true);
    if (pokeTimerRef.current) window.clearTimeout(pokeTimerRef.current);
    pokeTimerRef.current = window.setTimeout(() => setPokeWink(false), 650);
  };

  const weekDays = getWeekRail(today);
  const openTasks = state.tasks.filter((t) => !t.done);
  const overdueCount = openTasks.filter((t) => t.due && diffDays(today, t.due) < 0).length;
  const dueTodayCount = openTasks.filter(
    (t) => t.due === today || t.scheduled === today,
  ).length;
  const toReviewCount = state.lessons.filter((l) => l.status === 'ongoing').length;
  const doneLessonsCount = state.lessons.filter((l) => l.status === 'done').length;
  const totalLessonsCount = state.lessons.length;
  const readinessPct =
    totalLessonsCount > 0 ? Math.round((doneLessonsCount / totalLessonsCount) * 100) : 100;

  const urgentTask: VaultTask | undefined =
    openTasks.find((t) => t.due && diffDays(today, t.due) <= 0) ?? openTasks[0];
  const urgentDeck = state.decks.find((d) => d.id === urgentTask?.subjectId);

  const upNextTasks = openTasks.filter((t) => t.id !== urgentTask?.id).slice(0, 2);
  const focusTasks = state.tasks.filter(
    (t) => (t.due && diffDays(today, t.due) <= 0) || t.scheduled === today,
  );
  const focusDoneCount = focusTasks.filter((t) => t.done).length;
  const focusTotalCount = focusTasks.length;
  const focusPct =
    focusTotalCount > 0 ? Math.round((focusDoneCount / focusTotalCount) * 100) : 100;

  const quizSubjectLessons = nextQuiz
    ? state.lessons.filter((l) => l.subjectId === nextQuiz.subjectId)
    : [];
  const quizPct =
    nextQuiz && nextQuiz.lessonCount > 0
      ? Math.round((nextQuiz.doneCount / nextQuiz.lessonCount) * 100)
      : 0;
  const shakyCount = quizSubjectLessons.filter((l) => l.confidence === 'shaky').length;
  const okayCount = quizSubjectLessons.filter((l) => l.confidence === 'okay').length;
  const solidCount = quizSubjectLessons.filter((l) => l.confidence === 'solid').length;

  const reviewCandidates = getReviewCandidates(state.lessons, quizzes, today);
  const topReview = reviewCandidates[0];
  const topReviewDeck = topReview
    ? state.decks.find((d) => d.id === topReview.subjectId)
    : undefined;

  const todayDisplay = new Date(`${today}T00:00:00`)
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .toUpperCase();

  const handlePointerDown = (e: React.PointerEvent) => {
    if (editMode) return;
    dragStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (editMode || dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 36) {
      setPage((prev) => {
        if (dx < 0) return prev < 2 ? ((prev + 1) as 0 | 1 | 2) : 2;
        return prev > 0 ? ((prev - 1) as 0 | 1 | 2) : 0;
      });
    }
  };

  const weekCompletedCount = state.weekDaysActive.length;
  const lcdLedClass =
    overdueCount > 0
      ? 'bg-[#FB7185] shadow-[0_0_6px_#FB7185]'
      : nextQuiz && nextQuiz.daysLeft <= 4
        ? 'bg-[#FBBF24] shadow-[0_0_6px_#FBBF24]'
        : 'bg-[#64F5A3] shadow-[0_0_6px_#64F5A3]';

  const getDeckTag = (subjectId?: string) =>
    state.decks.find((d) => d.id === subjectId)?.taskTag ?? 'general';

  const cycleLcd = (dir: -1 | 1) => {
    setLcdMode((m) => (((m + dir + 3) % 3) as 0 | 1 | 2));
  };

  const marginShellPadding =
    config.margins === 'compact'
      ? 'px-3 pt-3 pb-2.5 sm:px-4 sm:pt-3.5'
      : config.margins === 'spacious'
        ? 'px-5 pt-5 pb-4 sm:px-6 sm:pt-6'
        : 'px-4 pt-4 pb-3 sm:px-5 sm:pt-5';

  const marginSectionGap =
    config.margins === 'compact'
      ? 'mt-2.5 gap-2.5'
      : config.margins === 'spacious'
        ? 'mt-4 gap-4'
        : 'mt-3.5 gap-3.5';

  const renderSlotFrame = (
    slotId: HeroSlotId,
    content: React.ReactNode,
    options?: {
      className?: string;
      emptyLabel?: string;
      lightSurface?: boolean;
      canClear?: boolean;
    },
  ) => {
    if (!editMode) {
      return content;
    }

    const isSelected = selectedSlot === slotId;
    const isDropCandidate = Boolean(
      draggingModuleId && canPlaceInSlot(draggingModuleId, slotId),
    );
    const isDropActive = hoverDropSlot === slotId && isDropCandidate;
    const hasContent = Boolean(config.slots[slotId]);
    const meta = HERO_SLOT_META[slotId];

    const ringClass = isDropActive
      ? 'border-teal bg-teal/20 ring-2 ring-teal'
      : isDropCandidate
        ? 'border-teal/90 bg-teal/10'
        : isSelected
          ? options?.lightSurface
            ? 'border-terra bg-terra/8 ring-2 ring-terra/55'
            : 'border-[#FFFCF0] bg-white/15 ring-2 ring-[#FFFCF0]/65'
          : options?.lightSurface
            ? 'border-outline/40 hover:border-outline/80'
            : 'border-white/45 hover:border-white/80';

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onSelectSlot?.(slotId);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectSlot?.(slotId);
          }
        }}
        onDragOver={(e) => {
          const modId =
            (e.dataTransfer.getData('text/plain') as HeroModuleId) || draggingModuleId;
          if (modId && canPlaceInSlot(modId, slotId)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (hoverDropSlot !== slotId) setHoverDropSlot(slotId);
          }
        }}
        onDragLeave={() => {
          if (hoverDropSlot === slotId) setHoverDropSlot(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setHoverDropSlot(null);
          const raw =
            (e.dataTransfer.getData('text/plain') as HeroModuleId) || draggingModuleId;
          if (raw && canPlaceInSlot(raw, slotId)) {
            onDropModule?.(slotId, raw);
          }
        }}
        className={`relative rounded-[16px] border-2 border-dashed p-1.5 transition-all cursor-pointer ${ringClass} ${options?.className ?? ''}`}
      >
        <div className="mb-1 flex items-center justify-between gap-1.5 px-1">
          <span
            className={`font-pixel text-[8px] font-bold ${
              options?.lightSurface ? 'text-foreground/75' : 'text-hero-light'
            }`}
          >
            {meta.label}
          </span>
          {hasContent && options?.canClear !== false && onClearSlot && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearSlot(slotId);
              }}
              aria-label={`Remove module from ${meta.label}`}
              className="flex h-5 w-5 items-center justify-center rounded-md border border-outline bg-[#FFFCF0] text-foreground hover:bg-terra-soft cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        {content ?? (
          <div
            className={`flex min-h-[58px] items-center justify-center rounded-xl px-3 py-2 text-center text-[11px] font-medium ${
              options?.lightSurface ? 'text-muted-foreground' : 'text-white/80'
            }`}
          >
            {options?.emptyLabel ?? 'Tap or drop module'}
          </div>
        )}
      </div>
    );
  };

  const renderWeekButtons = (vertical: boolean, showDateNumbers = false) =>
    weekDays.map((d) => {
      const isToday = d.iso === today;
      const isFuture = d.iso > today;
      const hasDaily =
        state.dailyNotesExisting?.includes(d.iso) || state.weekDaysActive.includes(d.iso);
      const hasDeadline =
        state.tasks.some((t) => !t.done && (t.due === d.iso || t.scheduled === d.iso)) ||
        state.lessons.some((l) => l.quizDate === d.iso);
      const isSelected = selectedDay === d.iso;

      if (vertical) {
        return (
          <motion.button
            key={d.iso}
            type="button"
            whileTap={{ scale: 0.94 }}
            title={
              isFuture
                ? `${formatWeekdayShort(d.iso)}${hasDeadline ? ' · Deadline' : ''}`
                : `Open daily note · ${formatWeekdayShort(d.iso)}${hasDeadline ? ' · Deadline' : ''}`
            }
            aria-label={`Daily note ${formatWeekdayShort(d.iso)}`}
            onClick={(e) => {
              if (editMode) return;
              setSelectedDay(d.iso);
              onWeekTap(d.iso, e.metaKey || e.ctrlKey);
            }}
            className={`flex items-center justify-between rounded-lg px-2 py-0.5 text-xs font-semibold cursor-pointer ${
              isSelected
                ? 'surface-white bg-surface-card text-terra-deep shadow-[0_2px_0_0_var(--shadow-ink)]'
                : isFuture
                  ? 'bg-white/8 text-white/65 hover:bg-white/15'
                  : isToday
                    ? 'bg-white/22 text-white ring-1 ring-white/45'
                    : 'bg-white/12 text-white hover:bg-white/22'
            }`}
          >
            <span className="font-pixel text-[10px]">{d.letter}</span>
            <span className="flex items-center gap-1">
              {hasDeadline && (
                <span
                  className="h-1.5 w-1.5 rotate-45 bg-[#FBBF24]"
                  aria-label="Deadline scheduled"
                />
              )}
              <motion.span
                animate={hasDaily ? { scale: [1, 1.35, 1] } : {}}
                transition={{ duration: 0.35 }}
                className={`h-2 w-2 rounded-full ${
                  hasDaily
                    ? 'bg-teal'
                    : isToday
                      ? 'bg-terra'
                      : 'bg-current opacity-30'
                }`}
              />
            </span>
          </motion.button>
        );
      }

      return (
        <motion.button
          key={d.iso}
          type="button"
          whileTap={{ scale: 0.9 }}
          title={
            isFuture
              ? `${formatWeekdayShort(d.iso)}${hasDeadline ? ' · Deadline' : ''}`
              : `Open daily note · ${formatWeekdayShort(d.iso)}${hasDeadline ? ' · Deadline' : ''}`
          }
          aria-label={`Daily note ${formatWeekdayShort(d.iso)}`}
          onClick={(e) => {
            if (editMode) return;
            setSelectedDay(d.iso);
            onWeekTap(d.iso, e.metaKey || e.ctrlKey);
          }}
          className={`flex min-h-[42px] flex-col items-center justify-center rounded-xl border-2 text-center cursor-pointer ${
            isSelected
              ? 'surface-white border-outline bg-surface-card text-terra-deep shadow-[0_2px_0_0_var(--shadow-ink)]'
              : isFuture
                ? 'border-transparent bg-white/10 text-white/65'
                : isToday
                  ? 'border-white/40 bg-white/20 text-white'
                  : 'border-transparent bg-white/15 text-white'
          }`}
        >
          <span className="font-pixel text-[10px]">
            {showDateNumbers ? `${d.letter} ${d.dayNum}` : d.letter}
          </span>
          <span className="mt-1 flex items-center gap-0.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hasDaily
                  ? 'bg-teal'
                  : isToday
                    ? 'bg-terra'
                    : 'bg-current opacity-30'
              }`}
            />
            {hasDeadline && (
              <span
                className="h-1.5 w-1.5 rotate-45 bg-[#FBBF24]"
                aria-label="Deadline scheduled"
              />
            )}
          </span>
        </motion.button>
      );
    });

  const renderUpperRightModule = (): React.ReactNode => {
    if (!upperRight) return null;
    const isSmall = upperRight.size === 'small';

    if (upperRight.moduleId === 'crt-telemetry') {
      const crtWidthClass = isSmall
        ? 'min-[540px]:w-[188px] sm:w-[206px]'
        : 'min-[540px]:w-[216px] sm:w-[238px]';
      return (
        <div className="flex shrink-0 items-stretch gap-2 self-stretch min-[540px]:self-auto">
          <div
            className={`flex flex-1 min-[540px]:flex-initial ${crtWidthClass} flex-col rounded-[16px] border-[3px] border-outline bg-[#222629] p-1.5 shadow-[0_4px_0_0_var(--shadow-ink)]`}
          >
            <div className="mb-1 flex items-center justify-between gap-1.5 px-1">
              <div className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${lcdLedClass}`} aria-hidden="true" />
                {config.hardwareDecor && (
                  <span className="font-pixel text-[8px] text-white/65">CRT-01</span>
                )}
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="Telemetry display mode">
                {LCD_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={(e) => {
                      if (editMode) return;
                      e.stopPropagation();
                      setLcdMode(m.id);
                    }}
                    className={`rounded px-1.5 py-0.5 font-pixel text-[8px] transition-colors cursor-pointer ${
                      lcdMode === m.id
                        ? 'font-bold'
                        : 'bg-white/10 text-white/65 hover:bg-white/20'
                    }`}
                    style={
                      lcdMode === m.id
                        ? { backgroundColor: crtPalette.glow, color: crtPalette.pillText }
                        : undefined
                    }
                  >
                    {m.short}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                if (editMode) return;
                e.stopPropagation();
                cycleLcd(1);
              }}
              title="Tap to cycle telemetry monitor"
              aria-label={`Phosphor monitor mode ${LCD_MODES[lcdMode].tag}`}
              className={`lcd-screen ${config.scanlines ? '' : 'lcd-no-scanlines'} flex flex-1 flex-col justify-between rounded-[10px] border border-black/80 px-2.5 py-1.5 text-left cursor-pointer`}
              style={{ background: crtPalette.bg, color: crtPalette.glow }}
            >
              {lcdMode === 0 && (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-pixel text-[13px] sm:text-[14px] font-bold tabular-nums">
                      {readinessPct}% READY
                    </span>
                    <span className="font-pixel text-[9px] opacity-75 tabular-nums">
                      {openTasks.length} TODO
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-10 gap-0.5" aria-hidden="true">
                    {Array.from({ length: 10 }).map((_, idx) => {
                      const lit =
                        (idx + 1) * 10 <= readinessPct || (idx === 0 && readinessPct > 0);
                      return (
                        <span
                          key={idx}
                          className="h-1.5 rounded-[1px]"
                          style={{ backgroundColor: lit ? crtPalette.glow : crtPalette.dim }}
                        />
                      );
                    })}
                  </div>
                </>
              )}

              {lcdMode === 1 && (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-pixel text-[12px] font-bold truncate tabular-nums">
                      {nextQuiz ? `${nextQuiz.subjectCode} · ${nextQuiz.daysLeft}D` : 'NO QUIZ'}
                    </span>
                    <span className="font-pixel text-[9px] opacity-75 tabular-nums shrink-0">
                      {overdueCount > 0 ? `${overdueCount} LATE` : 'CLEAR'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-[2px]"
                      style={{ backgroundColor: crtPalette.dim }}
                    >
                      <div
                        className="h-full"
                        style={{
                          width: `${nextQuiz ? quizPct : 100}%`,
                          backgroundColor: crtPalette.glow,
                        }}
                      />
                    </div>
                    <span className="font-pixel text-[8px] opacity-80 tabular-nums">
                      {nextQuiz ? `${nextQuiz.doneCount}/${nextQuiz.lessonCount}` : '0/0'}
                    </span>
                  </div>
                </>
              )}

              {lcdMode === 2 && (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-pixel text-[12px] font-bold tabular-nums">
                      WEEK {weekCompletedCount}/7
                    </span>
                    <span className="font-pixel text-[9px] opacity-75 tabular-nums">
                      {state.dailyNotesExisting?.length ?? 0} NOTES
                    </span>
                  </div>
                  <div
                    className="mt-1.5 flex h-3.5 items-end justify-between gap-1"
                    aria-hidden="true"
                  >
                    {weekDays.map((d) => {
                      const active =
                        state.dailyNotesExisting?.includes(d.iso) ||
                        state.weekDaysActive.includes(d.iso);
                      const isToday = d.iso === today;
                      return (
                        <span
                          key={d.iso}
                          className={`flex-1 rounded-[2px] ${
                            active ? 'h-full' : isToday ? 'h-2 opacity-60' : 'h-1'
                          }`}
                          style={{
                            backgroundColor: active || isToday ? crtPalette.glow : crtPalette.dim,
                          }}
                        />
                      );
                    })}
                  </div>
                </>
              )}
            </button>
          </div>

          {!isSmall && config.hardwareDecor && (
            <div className="flex flex-col items-center justify-between py-0.5">
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    if (editMode) return;
                    e.stopPropagation();
                    cycleLcd(1);
                  }}
                  aria-label="Next monitor mode"
                  className="flex h-6 w-7 items-center justify-center rounded-md border-2 border-outline bg-[#222629] text-white/90 shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                >
                  <Plus className="h-3 w-3" strokeWidth={2.75} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    if (editMode) return;
                    e.stopPropagation();
                    cycleLcd(-1);
                  }}
                  aria-label="Previous monitor mode"
                  className="flex h-6 w-7 items-center justify-center rounded-md border-2 border-outline bg-[#222629] text-white/90 shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                >
                  <Minus className="h-3 w-3" strokeWidth={2.75} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1 pt-1" aria-hidden="true">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span key={i} className="hw-speaker-dot" />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (upperRight.moduleId === 'compact-stats') {
      return (
        <div
          className={`flex shrink-0 items-center gap-2 rounded-[14px] border-2 border-white/25 bg-black/20 px-3 py-2 text-white ${
            isSmall ? '' : 'min-[540px]:min-w-[200px]'
          }`}
        >
          <div className="min-w-0 flex-1">
            <span className="block font-pixel text-[9px] text-hero-light">READINESS</span>
            <p className="font-display text-lg font-bold leading-tight tabular-nums">
              {readinessPct}% ready
            </p>
          </div>
          <div className="h-7 w-px bg-white/20" aria-hidden="true" />
          <div className="text-right">
            <span className="block font-pixel text-[9px] text-hero-light">
              {nextQuiz ? nextQuiz.subjectCode : 'TASKS'}
            </span>
            <p className="font-display text-sm font-bold leading-tight tabular-nums">
              {nextQuiz ? `${nextQuiz.daysLeft}d left` : `${openTasks.length} todo`}
            </p>
          </div>
        </div>
      );
    }

    if (upperRight.moduleId === 'continue-chip') {
      return (
        <button
          type="button"
          onClick={(e) => {
            if (editMode) return;
            e.stopPropagation();
            onStepContinue?.(e.metaKey || e.ctrlKey);
          }}
          className="surface-white flex shrink-0 items-center gap-2.5 rounded-[16px] border-2 border-outline bg-surface-card px-3 py-2 text-left text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer min-[540px]:max-w-[240px]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-outline bg-terra text-white">
            <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
          </span>
          <div className="min-w-0 flex-1">
            <span className="block font-pixel text-[8px] font-bold text-terra-deep">
              LAST NOTE
            </span>
            <p className="truncate text-xs font-bold text-foreground">{state.lesson.title}</p>
          </div>
        </button>
      );
    }

    return null;
  };

  const renderCompanionContent = (
    moduleId: 'focus-queue' | 'confidence-radar' | 'priority-review',
  ) => {
    if (moduleId === 'focus-queue') {
      return (
        <div className="flex h-full flex-col justify-between rounded-[14px] border-2 border-outline/18 bg-[#F4EFE0] p-2.5 sm:p-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[9px] font-bold text-foreground/75">
                TODAY FOCUS
              </span>
              <span className="font-pixel text-[9px] font-bold text-terra-deep tabular-nums">
                {focusDoneCount}/{focusTotalCount} DONE
              </span>
            </div>

            <div
              className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-outline/25 bg-white"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-terra transition-all duration-300"
                style={{ width: `${focusPct}%` }}
              />
            </div>
          </div>

          <div className="mt-2.5 space-y-1.5">
            <span className="block font-pixel text-[8px] font-bold text-muted-foreground">
              UP NEXT
            </span>
            {upNextTasks.length > 0 ? (
              upNextTasks.map((t) => {
                const tag = getDeckTag(t.subjectId);
                const dueText = t.due ? formatShortDate(t.due) : 'Today';
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={(e) => {
                      if (editMode) return;
                      if (onOpenNote && t.path) {
                        onOpenNote(t.path, e.metaKey || e.ctrlKey);
                      } else if (onOpenDeck && t.subjectId) {
                        onOpenDeck(t.subjectId);
                      }
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-outline/20 bg-white px-2 py-1 text-left transition-colors hover:border-outline cursor-pointer"
                  >
                    <span className="min-w-0 truncate text-xs font-semibold text-foreground">
                      {t.title}
                    </span>
                    <span className="shrink-0 font-pixel text-[8px] text-terra-deep">
                      #{tag} · {dueText}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="rounded-lg border border-dashed border-outline/25 bg-white/70 px-2.5 py-2 text-[11px] font-medium text-muted-foreground">
                Queue clear after this mission
              </div>
            )}
          </div>
        </div>
      );
    }

    if (moduleId === 'confidence-radar') {
      return (
        <div className="flex h-full flex-col justify-between rounded-[14px] border-2 border-outline/18 bg-[#E8F4F3] p-2.5 sm:p-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[9px] font-bold text-teal-deep">READINESS</span>
              <span className="font-pixel text-[10px] font-bold text-teal-deep tabular-nums">
                {nextQuiz ? `${quizPct}%` : '—'}
              </span>
            </div>
            <div
              className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-outline/25 bg-white"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-teal transition-all duration-300"
                style={{ width: `${quizPct}%` }}
              />
            </div>
          </div>

          <div className="mt-2.5">
            <span className="block font-pixel text-[8px] font-bold text-muted-foreground">
              CONFIDENCE TAGS
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg border border-outline/20 bg-white px-1.5 py-1">
                <span className="block font-display text-sm font-bold text-terra-deep tabular-nums">
                  {shakyCount}
                </span>
                <span className="block text-[10px] font-semibold text-muted-foreground">Shaky</span>
              </div>
              <div className="rounded-lg border border-outline/20 bg-white px-1.5 py-1">
                <span className="block font-display text-sm font-bold text-violet-deep tabular-nums">
                  {okayCount}
                </span>
                <span className="block text-[10px] font-semibold text-muted-foreground">Okay</span>
              </div>
              <div className="rounded-lg border border-outline/20 bg-white px-1.5 py-1">
                <span className="block font-display text-sm font-bold text-teal-deep tabular-nums">
                  {solidCount}
                </span>
                <span className="block text-[10px] font-semibold text-muted-foreground">Solid</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full flex-col justify-between rounded-[14px] border-2 border-outline/18 bg-[#EFEBF9] p-2.5 sm:p-3">
        <div className="min-w-0">
          <span className="block font-pixel text-[9px] font-bold text-violet-deep">
            PRIORITY REVIEW
          </span>
          {topReview ? (
            <div className="mt-1 rounded-lg border border-outline/20 bg-white px-2.5 py-1.5">
              <p className="truncate text-xs font-bold text-foreground">{topReview.topic}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {topReviewDeck?.code} · {formatRelativeEdit(topReview.lastEditedISO, today)}
                {topReview.confidence ? ` · ${topReview.confidence}` : ''}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">All lessons reviewed</p>
          )}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={(e) => {
            if (editMode) return;
            const picked = pickSurpriseReviewLesson(
              state.lessons,
              quizzes,
              today,
              lastSurpriseId ?? undefined,
            );
            if (!picked) return;
            setLastSurpriseId(picked.id);
            if (onOpenNote && picked.notePath) {
              onOpenNote(picked.notePath, e.metaKey || e.ctrlKey);
            } else if (onOpenDeck) {
              onOpenDeck(picked.subjectId);
            } else {
              onReviewDeck(picked.subjectId);
            }
          }}
          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-white px-2.5 py-1.5 text-xs font-bold text-violet-deep shadow-[0_2px_0_0_var(--shadow-ink)] hover:bg-violet-soft/50 cursor-pointer"
        >
          <Shuffle className="h-3.5 w-3.5 shrink-0" />
          <span>Surprise me</span>
        </motion.button>
      </div>
    );
  };

  const resolveCompanionForPage = (
    tabIdx: 0 | 1 | 2,
  ): 'focus-queue' | 'confidence-radar' | 'priority-review' | null => {
    if (!screenCompanion || screenPrimary?.size === 'wide') return null;
    if (screenCompanion.moduleId === 'auto-companion') {
      if (tabIdx === 1) return 'confidence-radar';
      if (tabIdx === 2) return 'priority-review';
      return 'focus-queue';
    }
    if (
      screenCompanion.moduleId === 'focus-queue' ||
      screenCompanion.moduleId === 'confidence-radar' ||
      screenCompanion.moduleId === 'priority-review'
    ) {
      return screenCompanion.moduleId;
    }
    return null;
  };

  const renderPrimaryMissionCard = (showSwipeNext: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="font-pixel text-[10px] font-bold text-terra-deep">DO THIS NOW</span>
        {urgentDeck && (
          <span className="rounded-md border border-outline/25 bg-terra-soft px-1.5 py-0.5 text-[11px] font-semibold text-terra-deep">
            #{urgentDeck.taskTag}
          </span>
        )}
      </div>

      {urgentTask ? (
        <>
          <div className="my-1.5">
            <p className="font-display text-xl sm:text-[22px] font-bold leading-snug text-foreground line-clamp-2">
              {urgentTask.title}
            </p>
            <p className="mt-0.5 text-xs font-medium text-terra-deep">
              {urgentTask.due && diffDays(today, urgentTask.due) < 0
                ? `Overdue · ${formatShortDate(urgentTask.due)}`
                : urgentTask.due
                  ? `Due · ${formatShortDate(urgentTask.due)}`
                  : 'Scheduled today'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.95, y: 2 }}
                onClick={() => {
                  if (!editMode) onStart();
                }}
                className="keycap inline-flex min-h-[38px] items-center gap-2 rounded-xl border-2 border-outline bg-terra px-4 py-1 text-sm font-semibold text-white cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Start</span>
              </motion.button>

              {onOpenNote && urgentTask.path && (
                <button
                  type="button"
                  onClick={(e) => {
                    if (!editMode) onOpenNote(urgentTask.path, e.metaKey || e.ctrlKey);
                  }}
                  aria-label="Open task note"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border-2 border-line bg-paper px-2.5 py-1 text-xs font-semibold text-foreground hover:border-outline cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Note</span>
                </button>
              )}
            </div>

            {showSwipeNext && (
              <button
                type="button"
                onClick={() => {
                  if (!editMode) setPage(1);
                }}
                className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer whitespace-nowrap min-[540px]:hidden"
              >
                Next: Quiz →
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="my-2">
          <p className="font-display text-lg font-semibold text-foreground">All focus tasks done</p>
          {showSwipeNext && (
            <button
              type="button"
              onClick={() => {
                if (!editMode) setPage(1);
              }}
              className="mt-1 text-xs font-semibold text-teal-deep cursor-pointer"
            >
              View Upcoming Quiz →
            </button>
          )}
        </div>
      )}
    </div>
  );

  const renderPrimaryQuizCard = (showSwipeNext: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="font-pixel text-[10px] font-bold text-teal-deep">UPCOMING QUIZ</span>
        {nextQuiz && (
          <span className="rounded-md border border-outline/25 bg-teal-soft px-1.5 py-0.5 text-[11px] font-semibold text-teal-deep tabular-nums">
            in {nextQuiz.daysLeft}d
          </span>
        )}
      </div>

      {nextQuiz ? (
        <>
          <div className="my-1.5">
            <p className="font-display text-xl sm:text-[22px] font-bold leading-snug text-foreground line-clamp-2">
              {nextQuiz.subjectCode} · {nextQuiz.title}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground tabular-nums">
              {formatWeekdayShort(nextQuiz.date)} · {nextQuiz.doneCount}/{nextQuiz.lessonCount}{' '}
              lessons ready
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95, y: 2 }}
              onClick={() => {
                if (!editMode) onReviewDeck(nextQuiz.subjectId);
              }}
              className="keycap inline-flex min-h-[38px] items-center gap-2 rounded-xl border-2 border-outline bg-teal px-4 py-1 text-sm font-semibold text-white cursor-pointer"
            >
              <GraduationCap className="h-4 w-4" />
              <span>Review deck</span>
            </motion.button>
            {showSwipeNext && (
              <button
                type="button"
                onClick={() => {
                  if (!editMode) setPage(2);
                }}
                className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer whitespace-nowrap min-[540px]:hidden"
              >
                Next: Brief →
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="my-2">
          <p className="font-display text-lg font-semibold text-foreground">No upcoming quiz</p>
          <p className="text-xs text-muted-foreground">Add a quiz date to any lesson note.</p>
        </div>
      )}
    </div>
  );

  const renderPrimaryBriefCard = (showSwipeNext: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="font-pixel text-[10px] font-bold text-violet-deep">DAILY BRIEF</span>
        <span className="rounded-md border border-outline/25 bg-violet-soft px-1.5 py-0.5 text-[11px] font-semibold text-violet-deep tabular-nums">
          {doneLessonsCount}/{totalLessonsCount} ready
        </span>
      </div>

      <div className="my-1.5">
        <p className="font-display text-xl sm:text-[22px] font-bold leading-snug text-foreground line-clamp-2 tabular-nums">
          {dueTodayCount} due today · {toReviewCount} to review
        </p>
        <p className="mt-0.5 text-xs font-medium text-muted-foreground">
          {state.dailyNotesExisting?.includes(today)
            ? "Today's daily note is active in vault"
            : "Start today's daily note to log progress"}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <motion.button
          type="button"
          whileTap={{ scale: 0.95, y: 2 }}
          onClick={(e) => {
            if (editMode) return;
            setSelectedDay(today);
            onWeekTap(today, e.metaKey || e.ctrlKey);
          }}
          className="keycap inline-flex min-h-[38px] items-center gap-2 rounded-xl border-2 border-outline bg-violet px-4 py-1 text-sm font-semibold text-white cursor-pointer"
        >
          <CalendarCheck2 className="h-4 w-4" />
          <span>Open daily note</span>
        </motion.button>
        {showSwipeNext && (
          <button
            type="button"
            onClick={() => {
              if (!editMode) setPage(0);
            }}
            className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer whitespace-nowrap min-[540px]:hidden"
          >
            ← Mission
          </button>
        )}
      </div>
    </div>
  );

  const renderSplitSlide = (
    primaryNode: React.ReactNode,
    companionKind: 'focus-queue' | 'confidence-radar' | 'priority-review' | null,
  ) => {
    const showCompanionArea = Boolean(companionKind) || (editMode && screenPrimary?.size !== 'wide');
    return (
      <div className="w-full shrink-0 p-3.5 sm:p-4 grid gap-3 min-[540px]:grid-cols-12 min-[540px]:items-stretch min-h-[154px]">
        <div
          className={`min-w-0 ${
            showCompanionArea ? 'min-[540px]:col-span-7' : 'min-[540px]:col-span-12'
          }`}
        >
          {renderSlotFrame('screenPrimary', primaryNode, {
            lightSurface: true,
            canClear: false,
          })}
        </div>

        {showCompanionArea && (
          <div className="min-w-0 min-[540px]:col-span-5 flex flex-col">
            {renderSlotFrame(
              'screenCompanion',
              companionKind ? renderCompanionContent(companionKind) : null,
              {
                lightSurface: true,
                className: 'h-full flex-1',
                emptyLabel: 'Optional side bay',
              },
            )}
          </div>
        )}
      </div>
    );
  };

  const renderLowerRailModule = () => {
    if (!lowerRail) return null;

    if (lowerRail.moduleId === 'week-selector') {
      const isSideColumn = lowerRail.size === 'standard';
      const showNumbers = lowerRail.size === 'wide';

      if (isSideColumn) {
        return (
          <div className="flex h-full flex-col justify-between rounded-[18px] border border-white/15 bg-black/22 p-2">
            <span className="font-pixel text-[10px] text-center text-hero-light tabular-nums">
              LVL {weekCompletedCount}/7
            </span>
            <div className="mt-2 grid grid-cols-7 gap-1.5 md:hidden">
              {renderWeekButtons(false, false)}
            </div>
            <div className="hidden md:flex md:flex-col md:gap-1 md:mt-1.5">
              {renderWeekButtons(true, false)}
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-col gap-2 rounded-[18px] border border-white/15 bg-black/22 p-2.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-pixel text-[10px] text-hero-light tabular-nums shrink-0 px-1">
            LVL {weekCompletedCount}/7 · DAILY
          </span>
          <div className="grid flex-1 grid-cols-7 gap-1.5">
            {renderWeekButtons(false, showNumbers)}
          </div>
        </div>
      );
    }

    if (lowerRail.moduleId === 'dock-shortcuts') {
      const compact = lowerRail.size === 'small';
      return (
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[18px] border border-white/15 bg-black/22 p-2">
          <span className="font-pixel text-[9px] text-hero-light px-1.5 shrink-0">
            JUMP TO
          </span>
          <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
            {SHORTCUT_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    if (editMode) return;
                    onDockNavigate?.(item.id, e.metaKey || e.ctrlKey);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/12 text-white hover:bg-white/22 cursor-pointer ${
                    compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs font-semibold'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    return null;
  };

  const isVerticalRail = Boolean(
    lowerRail && lowerRail.moduleId === 'week-selector' && lowerRail.size === 'standard',
  );
  const showLowerRow = Boolean(lowerRail) || editMode;

  return (
    <motion.section
      initial={editMode ? false : { opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      className="badge-ink relative w-full min-w-0 pt-5"
      aria-label="Player Console Badge"
      style={{ filter: 'drop-shadow(0 10px 16px rgba(0, 0, 0, 0.25))' }}
    >
      {/* Lanyard Clip Tab + Slot breaking top edge */}
      <div
        className="absolute top-0.5 left-10 z-10 h-6 w-24 rounded-t-xl border-[3px] border-b-0 border-outline"
        style={{ background: shellPalette.tabBg }}
        aria-hidden="true"
      >
        <div className="mx-auto mt-1.5 h-2 w-11 rounded-full bg-hero-light opacity-90" />
      </div>

      {/* Dangling Streak Hang Tag with metal grommet */}
      <motion.button
        key={swingKey}
        type="button"
        onClick={() => {
          if (!editMode) setSwingKey((k) => k + 1);
        }}
        initial={editMode ? false : { rotate: -14 }}
        animate={{ rotate: [-14, 10, -7, 4, -6] }}
        transition={{ duration: 0.85, ease: [0.3, 1.4, 0.5, 1] }}
        whileHover={editMode ? undefined : { rotate: 0, scale: 1.05 }}
        whileTap={editMode ? undefined : { scale: 0.95 }}
        className="surface-white absolute top-0 left-32 z-20 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-[3px] border-outline bg-surface-card px-2.5 py-1 text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer origin-top"
        aria-label={`${state.streak} day streak`}
      >
        <span
          className="h-2 w-2 rounded-full border border-outline"
          style={{ background: shellPalette.tabBg }}
          aria-hidden="true"
        />
        <Flame className="h-3.5 w-3.5 text-terra-deep" strokeWidth={2.4} />
        <span className="font-pixel text-[10px] font-bold text-foreground tabular-nums">
          {state.streak}d streak
        </span>
      </motion.button>

      {/* Main Console Frame */}
      <div
        className="badge-shell-clip relative w-full min-w-0 overflow-hidden border-[3px] border-outline text-primary-foreground shadow-[inset_0_2px_0_rgba(255,255,255,0.22)]"
        style={{ background: shellPalette.gradient }}
      >
        {config.hardwareDecor && (
          <>
            <div
              className="halftone pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/18"
              aria-hidden="true"
            />
            <span
              className="hw-screw pointer-events-none absolute top-3.5 left-3.5 opacity-60"
              aria-hidden="true"
            />
            <span
              className="hw-screw pointer-events-none absolute bottom-5 left-3.5 opacity-60"
              aria-hidden="true"
            />
          </>
        )}

        <div className={`relative z-10 min-w-0 ${marginShellPadding}`}>
          {/* Top Nameplate Bar */}
          <div className="flex min-w-0 items-center justify-between gap-2 pl-5 sm:pl-6">
            <div className="min-w-0 flex flex-wrap items-center gap-2 text-hero-light">
              <span className="font-pixel text-[10px] sm:text-[11px] font-bold truncate">
                PLAYER {state.settings.player || '01'} · {todayDisplay}
              </span>
              {sticker.id !== 'none' && (
                <span
                  className="inline-block -rotate-2 rounded-md border-2 border-outline px-1.5 py-0.5 font-pixel text-[8px] font-bold shadow-[0_2px_0_0_var(--shadow-ink)] whitespace-nowrap"
                  style={{ backgroundColor: sticker.bg, color: sticker.text }}
                >
                  {sticker.badgeText}
                </span>
              )}
            </div>

            {!editMode && (
              <div className="flex shrink-0 items-center gap-2">
                {config.hardwareDecor && (
                  <div
                    className="barcode-strip hidden min-[480px]:block text-hero-light/85"
                    aria-hidden="true"
                  />
                )}
                {onOpenModules && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={onOpenModules}
                    aria-label="Customize hero modules"
                    title="Customize console modules"
                    className="surface-white flex h-10 sm:h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-2.5 text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer"
                  >
                    <SlidersHorizontal className="h-4 w-4" strokeWidth={2.2} />
                    <span className="hidden min-[520px]:inline font-pixel text-[9px] font-bold">
                      Modules
                    </span>
                  </motion.button>
                )}
                <motion.button
                  type="button"
                  whileHover={{ rotate: 45 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                  onClick={onSettings}
                  aria-label="Open badge settings"
                  className="surface-white flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer"
                >
                  <Settings className="h-4.5 w-4.5" strokeWidth={2.2} />
                </motion.button>
              </div>
            )}
          </div>

          {/* Zone 1 Upper Console Bay: Avatar + Greeting (Left) | Modular Upper Right Slot */}
          <div
            className={`mt-3 flex min-w-0 flex-col gap-3 min-[540px]:flex-row min-[540px]:items-center min-[540px]:justify-between`}
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <AvatarFaceScreen
                face={pokeWink ? 'wink' : config.avatarFace}
                tint={config.avatarTint}
                mood={{
                  overdueCount,
                  openTaskCount: openTasks.length,
                  streak: state.streak,
                  hour: currentHour,
                }}
                animateBlink={!editMode && !pokeWink}
                onClick={editMode ? undefined : triggerAvatarPoke}
                title="Tap mascot screen"
                ariaLabel={`Console avatar face (${config.avatarFace})`}
              />

              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-[27px] lg:text-[29px] font-bold leading-tight text-white truncate">
                  {greetingText}
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm font-medium text-hero-light tabular-nums">
                  {overdueCount} overdue · {toReviewCount} to review
                </p>
              </div>
            </div>

            {renderSlotFrame('upperRight', renderUpperRightModule(), {
              emptyLabel: 'Upper Right (Optional)',
            })}
          </div>

          {/* Lower Console Body: Modular Screen + Rail */}
          <div className={`grid w-full min-w-0 md:grid-cols-12 md:items-stretch ${marginSectionGap}`}>
            {/* Main Screen Column */}
            <div
              className={`min-w-0 flex flex-col justify-between ${
                isVerticalRail ? 'md:col-span-10' : 'md:col-span-12'
              }`}
            >
              {screenPrimary?.moduleId === 'mission-tabs' ? (
                <>
                  {/* Attached Mission Tab Ears + Hardware Page Flippers */}
                  <div className="relative z-10 flex items-end justify-between gap-2 px-0.5">
                    <div
                      className="flex items-end gap-1"
                      role="tablist"
                      aria-label="Mission screen tabs"
                    >
                      {MISSION_TABS.map((t) => {
                        const active = page === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setPage(t.id)}
                            className={`rounded-t-xl border-b-0 px-3 font-pixel text-[9px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'surface-white relative z-10 -mb-[3px] border-[3px] border-outline bg-surface-card pt-1.5 pb-2 text-foreground'
                                : 'mb-0.5 border-2 border-transparent bg-black/22 pt-1 pb-1 text-hero-light/85 hover:bg-black/32'
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mb-1 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPage((p) => (p > 0 ? ((p - 1) as 0 | 1 | 2) : 2))}
                        aria-label="Previous mission page"
                        className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-outline bg-[#222629] text-white/90 shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPage((p) => ((p + 1) % 3) as 0 | 1 | 2)}
                        aria-label="Next mission page"
                        className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-outline bg-[#222629] text-white/90 shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div
                    onPointerDown={handlePointerDown}
                    onPointerUp={handlePointerUp}
                    className={`surface-white relative w-full min-w-0 overflow-hidden rounded-[20px] border-[3px] border-outline bg-surface-card text-foreground shadow-[inset_0_3px_0_rgba(35,31,28,0.08)] touch-pan-y select-none ${
                      page === 0 ? 'rounded-tl-none' : ''
                    }`}
                  >
                    <motion.div
                      className="flex w-full"
                      animate={{ x: `${-page * 100}%` }}
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    >
                      {renderSplitSlide(
                        renderPrimaryMissionCard(true),
                        resolveCompanionForPage(0),
                      )}
                      {renderSplitSlide(
                        renderPrimaryQuizCard(true),
                        resolveCompanionForPage(1),
                      )}
                      {renderSplitSlide(
                        renderPrimaryBriefCard(true),
                        resolveCompanionForPage(2),
                      )}
                    </motion.div>
                  </div>

                  {/* Pager Dots */}
                  <div className="mt-2 flex items-center justify-center gap-2" aria-hidden="true">
                    {MISSION_TABS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        tabIndex={-1}
                        onClick={() => setPage(t.id)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          page === t.id
                            ? 'w-6 bg-[#FFFCF0]'
                            : 'w-2 bg-[#FFFCF0]/45 hover:bg-[#FFFCF0]/75'
                        }`}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="surface-white relative w-full min-w-0 overflow-hidden rounded-[20px] border-[3px] border-outline bg-surface-card text-foreground shadow-[inset_0_3px_0_rgba(35,31,28,0.08)]">
                  {screenPrimary?.moduleId === 'quiz-focus'
                    ? renderSplitSlide(renderPrimaryQuizCard(false), resolveCompanionForPage(1))
                    : screenPrimary?.moduleId === 'daily-brief'
                      ? renderSplitSlide(renderPrimaryBriefCard(false), resolveCompanionForPage(2))
                      : screenPrimary?.moduleId === 'today-mission'
                        ? renderSplitSlide(
                            renderPrimaryMissionCard(false),
                            resolveCompanionForPage(0),
                          )
                        : renderSplitSlide(null, resolveCompanionForPage(0))}
                </div>
              )}
            </div>

            {/* Lower / Side Rail Slot */}
            {showLowerRow && (
              <div
                className={`min-w-0 flex flex-col ${
                  isVerticalRail ? 'md:col-span-2' : 'md:col-span-12'
                }`}
              >
                {renderSlotFrame('lowerRail', renderLowerRailModule(), {
                  className: 'h-full flex-1',
                  emptyLabel: 'Console Rail (Optional)',
                })}
              </div>
            )}
          </div>
        </div>

        <div className="checker h-3 w-full opacity-35" aria-hidden="true" />
      </div>
    </motion.section>
  );
};
