import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Banknote,
  Box,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clapperboard,
  Gamepad2,
  Play,
  Shuffle,
  Stethoscope,
} from 'lucide-react';
import {
  ArcadeState,
  ContinueLesson,
  QuizEvent,
  diffDays,
  formatRelativeEdit,
  formatShortDate,
  getReviewCandidates,
  getUnplannedDeadlines,
  pickSurpriseReviewLesson,
} from '@/src/lib/arcade';

interface ContinueProps {
  lesson: ContinueLesson;
  today: string;
  onStep: (newLeaf?: boolean) => void;
}

export const Continue: React.FC<ContinueProps> = ({ lesson, today, onStep }) => {
  const editedMeta = [
    lesson.subjectCode,
    lesson.lastEditedISO ? formatRelativeEdit(lesson.lastEditedISO, today) : undefined,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.06 }}
      whileTap={{ scale: 0.985, y: 2 }}
      onClick={(e) => onStep(e.metaKey || e.ctrlKey)}
      className="keycap flex w-full min-w-0 items-center justify-between gap-3.5 rounded-[22px] border-[3px] border-outline bg-paper p-3.5 sm:p-4 text-left cursor-pointer"
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <div className="squircle relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border-2 border-outline bg-terra text-white shadow-[0_3px_0_0_var(--shadow-ink)]">
          <div className="halftone pointer-events-none absolute inset-0 bg-white/25" />
          <Play className="relative z-10 h-5 w-5 fill-current ml-0.5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-[10px] text-muted-foreground">Continue</span>
            {editedMeta && (
              <span className="truncate text-[11px] font-medium text-muted-foreground">
                {editedMeta}
              </span>
            )}
          </div>
          <p className="font-display text-lg font-semibold leading-tight text-foreground truncate">
            {lesson.title}
          </p>

          <div className="mt-2 flex items-center gap-2.5">
            <div className="flex flex-1 gap-1" aria-label={`${lesson.step} of ${lesson.total} steps`}>
              {Array.from({ length: Math.max(1, lesson.total) }).map((_, i) => {
                const filled = i < lesson.step;
                return (
                  <motion.span
                    key={i}
                    initial={false}
                    animate={{ scale: filled ? 1 : 0.92 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                    className={`h-2 flex-1 rounded-[3px] transition-colors ${
                      filled ? 'bg-terra' : 'bg-terra-soft'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-pixel text-[10px] font-bold text-terra-deep tabular-nums shrink-0">
              {lesson.step}/{lesson.total}
            </span>
          </div>
        </div>
      </div>

      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </motion.button>
  );
};

interface QueueProps {
  state: ArcadeState;
  today: string;
  quizzes: QuizEvent[];
  onToggle: (taskId: string) => void;
  onSchedule: (taskId: string, dateISO: string) => void;
  onOpenDeck: (subjectId: string) => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
}

type QueueTab = 'focus' | 'review' | 'recent';
type TimeFilter = 'now' | 'today' | 'overdue' | 'soon' | 'later';

export const Queue: React.FC<QueueProps> = ({
  state,
  today,
  quizzes,
  onToggle,
  onSchedule,
  onOpenDeck,
  onOpenNote,
}) => {
  const [tab, setTab] = useState<QueueTab>('focus');
  const [filter, setFilter] = useState<TimeFilter>('now');
  const [showPlanThis, setShowPlanThis] = useState(false);
  const [lastSurpriseId, setLastSurpriseId] = useState<string | null>(null);

  const openTasks = state.tasks.filter((t) => !t.done);
  const unplanned = getUnplannedDeadlines(state.tasks, today, 5);
  const reviewList = getReviewCandidates(state.lessons, quizzes, today);
  const recentLessons = [...state.lessons].sort((a, b) =>
    b.lastEditedISO.localeCompare(a.lastEditedISO),
  );

  const filteredTasks = state.tasks.filter((t) => {
    if (filter === 'now') {
      return !t.done && ((t.due && diffDays(today, t.due) <= 0) || t.scheduled === today);
    }
    if (filter === 'today') {
      return t.due === today || t.scheduled === today;
    }
    if (filter === 'overdue') {
      return !t.done && Boolean(t.due && diffDays(today, t.due) < 0);
    }
    if (filter === 'soon') {
      if (t.done) return false;
      const target = t.scheduled ?? t.due;
      if (!target) return false;
      const delta = diffDays(today, target);
      return delta > 0 && delta <= 5;
    }
    if (filter === 'later') {
      if (t.done) return false;
      const target = t.scheduled ?? t.due;
      return !target || diffDays(today, target) > 5;
    }
    return true;
  });

  const getDeckCode = (subjectId?: string) =>
    state.decks.find((d) => d.id === subjectId)?.taskTag ?? 'general';

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.1 }}
      className="relative flex w-full min-w-0 flex-col rounded-[22px] border-[3px] border-outline bg-paper p-3.5 sm:p-4 shadow-[0_4px_0_0_var(--shadow-ink)]"
      aria-label="Queue Control Panel"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="hw-screw" aria-hidden="true" />
          <h2 className="font-pixel text-xs font-bold text-muted-foreground">Queue</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground tabular-nums">
            {openTasks.length} to do
          </span>
          <span className="hw-screw" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-2xl border-2 border-line bg-background/70 p-1">
        {(
          [
            { id: 'focus', label: 'Focus', count: openTasks.length },
            { id: 'review', label: 'Review', count: reviewList.length },
            { id: 'recent', label: 'Recent' },
          ] as Array<{ id: QueueTab; label: string; count?: number }>
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="queue-tab-bg"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl border-2 border-outline bg-surface-card shadow-[0_2px_0_0_var(--shadow-ink)]"
                />
              )}
              <span className="relative z-10">{item.label}</span>
              {item.count !== undefined && (
                <span
                  className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    active ? 'bg-terra-soft text-terra-deep' : 'bg-line text-muted-foreground'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'focus' && (
        <div className="mt-2.5 space-y-2.5">
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'now', label: 'Now' },
                { id: 'today', label: 'Today' },
                { id: 'overdue', label: 'Overdue' },
                { id: 'soon', label: 'Soon' },
                { id: 'later', label: 'Later' },
              ] as const
            ).map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`relative min-h-[32px] rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active ? 'text-terra-deep' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="queue-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-terra-soft"
                    />
                  )}
                  <span className="relative z-10">{chip.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <AnimatePresence mode="popLayout" initial={false}>
              {filteredTasks.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="rounded-[18px] border-2 border-line bg-surface-card p-3.5 text-center"
                >
                  <p className="font-display text-base font-semibold text-foreground">
                    Nothing in {filter}
                  </p>
                  <p className="text-xs text-muted-foreground">That&apos;s everything for now.</p>
                </motion.div>
              ) : (
                filteredTasks.map((task) => {
                  const isOverdue = Boolean(!task.done && task.due && diffDays(today, task.due) < 0);
                  const statusLabel = isOverdue
                    ? `Overdue · ${formatShortDate(task.due!)}`
                    : task.due
                      ? `Due · ${formatShortDate(task.due)}`
                      : task.scheduled
                        ? `Planned · ${formatShortDate(task.scheduled)}`
                        : 'Backlog';

                  return (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20, transition: { duration: 0.16 } }}
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="flex items-center gap-3 rounded-[18px] border-2 border-line bg-surface-card p-2.5 sm:p-3"
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        onClick={() => onToggle(task.id)}
                        aria-label={`Toggle ${task.title}`}
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[2.5px] border-teal transition-colors cursor-pointer ${
                          task.done ? 'bg-teal text-white' : 'bg-transparent text-transparent'
                        }`}
                      >
                        <motion.span
                          initial={false}
                          animate={{ scale: task.done ? 1 : 0.6 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                        >
                          <Check className="h-4 w-4" strokeWidth={3} />
                        </motion.span>
                      </motion.button>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-[15px] font-semibold leading-snug ${
                            task.done ? 'text-muted-foreground opacity-60' : 'text-foreground'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              isOverdue
                                ? 'bg-terra-soft text-terra-deep'
                                : 'bg-teal-soft text-teal-deep'
                            }`}
                          >
                            {statusLabel}
                          </span>
                          <span className="font-medium text-muted-foreground">
                            #{getDeckCode(task.subjectId)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>

          {unplanned.length > 0 && (
            <div className="rounded-[18px] border-2 border-line bg-surface-card p-2.5 sm:p-3">
              <button
                type="button"
                onClick={() => setShowPlanThis((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <CalendarPlus className="h-4 w-4 text-terra-deep shrink-0" />
                  <span className="text-xs font-semibold text-foreground">
                    Plan this · {unplanned.length} due tasks unscheduled
                  </span>
                </div>
                {showPlanThis ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              <AnimatePresence initial={false}>
                {showPlanThis && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="mt-2.5 space-y-2 border-t border-line pt-2.5"
                  >
                    {unplanned.map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{t.title}</p>
                          <p className="text-muted-foreground">
                            Due {formatShortDate(t.due!)} · #{getDeckCode(t.subjectId)}
                          </p>
                        </div>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => onSchedule(t.id, today)}
                          className="shrink-0 rounded-xl border-2 border-outline bg-teal-soft px-2.5 py-1 font-semibold text-teal-deep cursor-pointer"
                        >
                          Plan today
                        </motion.button>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {tab === 'review' && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-2.5 space-y-2"
        >
          {reviewList.length > 0 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={(e) => {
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
                } else {
                  onOpenDeck(picked.subjectId);
                }
              }}
              className="press flex w-full items-center justify-between gap-2 rounded-[16px] border-2 border-outline bg-teal-soft px-3 py-2 text-left text-teal-deep cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Shuffle className="h-4 w-4 shrink-0" />
                <span className="font-display text-sm font-bold">Surprise me</span>
              </div>
              <span className="text-[11px] font-semibold opacity-85">
                Weighted by shaky &amp; stale
              </span>
            </motion.button>
          )}

          {reviewList.slice(0, 4).map((l) => {
            const deck = state.decks.find((d) => d.id === l.subjectId);
            const isPicked = lastSurpriseId === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={(e) => {
                  if (onOpenNote && l.notePath) {
                    onOpenNote(l.notePath, e.metaKey || e.ctrlKey);
                  } else {
                    onOpenDeck(l.subjectId);
                  }
                }}
                className={`press flex w-full items-center justify-between gap-2 rounded-[16px] border-2 bg-surface-card p-2.5 text-left hover:border-outline cursor-pointer ${
                  isPicked ? 'border-teal' : 'border-line'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{l.topic}</p>
                  <p className="text-xs text-muted-foreground">
                    {deck?.code} · {formatRelativeEdit(l.lastEditedISO, today)}
                    {l.confidence ? ` · ${l.confidence}` : ''}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </button>
            );
          })}
        </motion.div>
      )}

      {tab === 'recent' && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-2.5 space-y-2"
        >
          {recentLessons.slice(0, 4).map((l) => {
            const deck = state.decks.find((d) => d.id === l.subjectId);
            return (
              <button
                key={l.id}
                type="button"
                onClick={(e) => {
                  if (onOpenNote && l.notePath) {
                    onOpenNote(l.notePath, e.metaKey || e.ctrlKey);
                  } else {
                    onOpenDeck(l.subjectId);
                  }
                }}
                className="press flex w-full items-center justify-between gap-2 rounded-[16px] border-2 border-line bg-surface-card p-2.5 text-left hover:border-outline cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{l.topic}</p>
                  <p className="text-xs text-muted-foreground">
                    {deck?.code} · {formatRelativeEdit(l.lastEditedISO, today)}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </button>
            );
          })}
        </motion.div>
      )}
    </motion.section>
  );
};

const DOCK_APPS = [
  { id: 'nursing', label: 'Nursing', icon: Stethoscope, tone: 'terra' as const },
  { id: 'tasks', label: 'Tasks', icon: CircleCheck, tone: 'teal' as const },
  { id: 'movies', label: 'Movies', icon: Clapperboard, tone: 'terra' as const },
  { id: 'games', label: 'Games', icon: Gamepad2, tone: 'teal' as const },
  { id: 'budget', label: 'Budget', icon: Banknote, tone: 'terra' as const },
  { id: 'projects', label: 'Projects', icon: Box, tone: 'teal' as const },
];

interface DockProps {
  onNavigate?: (appId: string, newLeaf?: boolean) => void;
  sticky?: boolean;
}

export const Dock: React.FC<DockProps> = ({ onNavigate, sticky = false }) => {
  const [activeApp, setActiveApp] = useState<string>('nursing');

  return (
    <motion.nav
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.22 }}
      aria-label="Hub Launcher Dock"
      className={
        sticky
          ? 'sticky bottom-3 z-40 mx-auto mt-4 mb-[env(safe-area-inset-bottom)] w-fit max-w-[calc(100%-24px)] rounded-[26px] border-[3px] border-outline bg-paper/95 px-2.5 py-2 shadow-[0_5px_0_0_var(--shadow-ink),0_12px_24px_rgba(0,0,0,0.28)] backdrop-blur-md'
          : 'fixed bottom-3 md:bottom-4 left-1/2 z-40 mb-[env(safe-area-inset-bottom)] max-w-[calc(100vw-24px)] -translate-x-1/2 rounded-[26px] border-[3px] border-outline bg-paper/95 px-2.5 py-2 shadow-[0_5px_0_0_var(--shadow-ink),0_12px_24px_rgba(0,0,0,0.28)] backdrop-blur-md'
      }
    >
      <div className="flex items-center gap-1 md:gap-2">
        {DOCK_APPS.map((app) => {
          const Icon = app.icon;
          const isActive = activeApp === app.id;
          return (
            <motion.button
              key={app.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.9 }}
              onClick={(e) => {
                setActiveApp(app.id);
                onNavigate?.(app.id, e.metaKey || e.ctrlKey);
              }}
              className="flex min-h-[48px] w-[50px] md:w-[60px] flex-col items-center justify-center gap-1 rounded-2xl py-0.5 cursor-pointer"
            >
              <span
                className={`squircle relative flex h-9 w-9 md:h-10 md:w-10 items-center justify-center overflow-hidden border-2 transition-colors ${
                  isActive
                    ? 'border-outline text-background shadow-[0_2px_0_0_var(--shadow-ink)]'
                    : app.tone === 'terra'
                      ? 'border-outline/20 bg-terra-soft text-terra-deep'
                      : 'border-outline/20 bg-teal-soft text-teal-deep'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="dock-active-squircle"
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="absolute inset-0 bg-foreground"
                  />
                )}
                <Icon className="relative z-10 h-4.5 w-4.5 md:h-5 md:w-5" strokeWidth={2.1} />
              </span>
              <span
                className={`text-[10px] md:text-[11px] leading-none whitespace-nowrap ${
                  isActive ? 'font-bold text-foreground' : 'font-medium text-muted-foreground'
                }`}
              >
                {app.label}
              </span>
              <span
                className={`h-1 rounded-full transition-all ${
                  isActive ? 'w-3.5 bg-terra' : 'w-1 bg-transparent'
                }`}
                aria-hidden="true"
              />
            </motion.button>
          );
        })}
      </div>
    </motion.nav>
  );
};
