import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Diamond,
  FolderKanban,
  Plus,
} from 'lucide-react';
import {
  ArcadeProject,
  SubjectDeck,
  VaultTask,
  addDaysISO,
  formatShortDate,
  iso,
} from '@/src/lib/arcade';
import {
  getSubjectColorPalette,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import { getProjectProgress } from '@/src/lib/tasks-hub';
import { WorkOrderSlip, formatMonthDayParts } from './TaskWorkbenchCards';

export type PlanningBoardMode = 'week' | 'month';

interface TaskPlanningBoardProps {
  today: string;
  tasks: VaultTask[];
  allTasks: VaultTask[];
  projects: ArcadeProject[];
  decks: SubjectDeck[];
  dailyCapacity: number;
  selectedDay: string;
  onSelectDay: (dayISO: string) => void;
  onToggleTask: (taskId: string) => void | Promise<void>;
  onOpenTaskPlan: (taskId: string) => void;
  onOpenTaskDetail: (taskId: string) => void;
  onOpenProjectWorkspace: (projectId: string) => void;
  onQuickAddForDay: (dayISO: string) => void;
}

function getMondayStart(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00`);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDaysISO(dateISO, diff);
}

function formatDayHeadline(dateISO: string, todayISO: string): string {
  const d = new Date(`${dateISO}T00:00:00`);
  const base = d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  if (dateISO === todayISO) return `Today · ${base}`;
  if (dateISO === addDaysISO(todayISO, 1)) return `Tomorrow · ${base}`;
  return base;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const TaskPlanningBoard: React.FC<TaskPlanningBoardProps> = ({
  today,
  tasks,
  allTasks,
  projects,
  decks,
  dailyCapacity,
  selectedDay,
  onSelectDay,
  onToggleTask,
  onOpenTaskPlan,
  onOpenTaskDetail,
  onOpenProjectWorkspace,
  onQuickAddForDay,
}) => {
  const [boardMode, setBoardMode] = useState<PlanningBoardMode>('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date(`${today}T00:00:00`);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  const tasksForDay = (dayISO: string) =>
    tasks.filter(
      (t) => !t.done && (t.scheduled === dayISO || (!t.scheduled && t.due === dayISO)),
    );

  const projectsDueOnDay = (dayISO: string) =>
    projects.filter((p) => p.due === dayISO && p.status !== 'completed');

  const weekStartISO = useMemo(() => {
    const monday = getMondayStart(today);
    return addDaysISO(monday, weekOffset * 7);
  }, [today, weekOffset]);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysISO(weekStartISO, i)),
    [weekStartISO],
  );

  const monthCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const firstISO = iso(firstOfMonth);
    const gridStart = getMondayStart(firstISO);
    const lastOfMonth = new Date(year, month + 1, 0);
    const totalDaysNeeded = (() => {
      const startDate = new Date(`${gridStart}T00:00:00`);
      const diff = Math.round((lastOfMonth.getTime() - startDate.getTime()) / 86400000) + 1;
      return diff <= 35 ? 35 : 42;
    })();
    return Array.from({ length: totalDaysNeeded }, (_, i) => {
      const dayISO = addDaysISO(gridStart, i);
      const cellMonth = Number(dayISO.slice(5, 7)) - 1;
      return {
        iso: dayISO,
        dayNum: Number(dayISO.slice(8, 10)),
        inMonth: cellMonth === month,
      };
    });
  }, [monthCursor]);

  const monthLabel = monthCursor.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedDayTasks = tasksForDay(selectedDay);
  const selectedDayProjects = projectsDueOnDay(selectedDay);

  const stepPeriod = (delta: 1 | -1) => {
    setSlideDir(delta);
    if (boardMode === 'week') setWeekOffset((w) => w + delta);
    else {
      setMonthCursor(
        (cur) => new Date(cur.getFullYear(), cur.getMonth() + delta, 1),
      );
    }
  };

  const jumpToToday = () => {
    setSlideDir(weekOffset > 0 ? -1 : 1);
    setWeekOffset(0);
    const d = new Date(`${today}T00:00:00`);
    setMonthCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    onSelectDay(today);
  };

  const periodKey =
    boardMode === 'week'
      ? `week-${weekStartISO}`
      : `month-${monthCursor.getFullYear()}-${monthCursor.getMonth()}`;

  return (
    <section
      aria-label="Planning Board Calendar"
      className="pa-card-frame rounded-[24px] bg-paper p-3.5 sm:p-4"
    >
      {/* Top Bar: Title + Week/Month Switch + Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-teal-soft text-teal-deep">
            <CalendarIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-foreground leading-tight">
              {boardMode === 'week'
                ? `${formatShortDate(weekDays[0])} – ${formatShortDate(weekDays[6])}`
                : monthLabel}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Week / Month Toggle */}
          <div
            role="group"
            aria-label="Calendar view mode"
            className="inline-flex items-center rounded-xl border-2 border-line bg-surface-card p-0.5"
          >
            {(['week', 'month'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setSlideDir(m === 'month' ? 1 : -1);
                  setBoardMode(m);
                }}
                className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-bold capitalize cursor-pointer whitespace-nowrap transition-colors ${
                  boardMode === m
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={jumpToToday}
            className="press min-h-[34px] rounded-xl border-2 border-line bg-surface-card px-2.5 py-1 text-xs font-bold text-foreground hover:border-outline cursor-pointer whitespace-nowrap"
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => stepPeriod(-1)}
            aria-label={boardMode === 'week' ? 'Previous week' : 'Previous month'}
            className="press flex h-9 w-9 items-center justify-center rounded-xl border-2 border-line bg-surface-card text-foreground hover:border-outline cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => stepPeriod(1)}
            aria-label={boardMode === 'week' ? 'Next week' : 'Next month'}
            className="press flex h-9 w-9 items-center justify-center rounded-xl border-2 border-line bg-surface-card text-foreground hover:border-outline cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />
          <span>Scheduled Task</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Diamond className="h-3 w-3 fill-terra text-terra" aria-hidden="true" />
          <span>Project Deadline</span>
        </span>
      </div>

      {/* Swipeable Sliding Calendar Grid */}
      <div
        className="mt-2.5 overflow-hidden"
        onTouchStart={(e) => {
          const t = e.changedTouches[0];
          touchRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchRef.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchRef.current.x;
          const dy = t.clientY - touchRef.current.y;
          touchRef.current = null;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            stepPeriod(dx < 0 ? 1 : -1);
          }
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={periodKey}
            initial={{ opacity: 0, x: slideDir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -slideDir * 24 }}
            transition={{ duration: 0.16 }}
          >
            {boardMode === 'week' ? (
              <div className="grid grid-cols-7 gap-1.5">
                {weekDays.map((day) => {
                  const parts = formatMonthDayParts(day);
                  const dayTasks = tasksForDay(day);
                  const dayProjects = projectsDueOnDay(day);
                  const isToday = day === today;
                  const isSel = day === selectedDay;
                  const isFull = dayTasks.length >= dailyCapacity;

                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => onSelectDay(day)}
                      className={`press flex min-h-[76px] flex-col items-center justify-between rounded-2xl border-2 px-1 py-2 transition-colors cursor-pointer ${
                        isSel
                          ? 'border-outline bg-teal text-white shadow-[0_3px_0_0_var(--shadow-ink)]'
                          : isToday
                            ? 'border-terra bg-surface-card text-foreground'
                            : 'border-line bg-surface-card text-foreground hover:border-outline'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase opacity-80">
                        {parts.weekday}
                      </span>
                      <span className="font-display text-lg font-bold tabular-nums leading-none">
                        {parts.day}
                      </span>
                      <div className="flex h-3 items-center justify-center gap-0.5">
                        {dayProjects.length > 0 && (
                          <Diamond
                            className={`h-2.5 w-2.5 ${
                              isSel ? 'fill-white text-white' : 'fill-terra text-terra'
                            }`}
                          />
                        )}
                        {Array.from({ length: Math.min(dayTasks.length, 3) }).map((_, i) => (
                          <span
                            key={i}
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSel ? 'bg-white' : isFull ? 'bg-terra' : 'bg-teal'
                            }`}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {WEEKDAY_HEADERS.map((h) => (
                    <span
                      key={h}
                      className="font-pixel py-1 text-[9px] font-bold text-muted-foreground"
                    >
                      {h}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {monthCells.map((cell) => {
                    const dayTasks = tasksForDay(cell.iso);
                    const dayProjects = projectsDueOnDay(cell.iso);
                    const isToday = cell.iso === today;
                    const isSel = cell.iso === selectedDay;

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => onSelectDay(cell.iso)}
                        className={`press flex min-h-[50px] flex-col items-center justify-between rounded-xl border-2 px-1 py-1.5 transition-colors cursor-pointer ${
                          isSel
                            ? 'border-outline bg-teal text-white shadow-[0_2px_0_0_var(--shadow-ink)]'
                            : isToday
                              ? 'border-terra bg-surface-card text-foreground'
                              : cell.inMonth
                                ? 'border-line bg-surface-card text-foreground hover:border-outline'
                                : 'border-transparent bg-background/50 text-muted-foreground/55 hover:border-line'
                        }`}
                      >
                        <span className="font-display text-xs sm:text-sm font-bold tabular-nums leading-none">
                          {cell.dayNum}
                        </span>
                        <div className="flex h-2.5 items-center justify-center gap-0.5">
                          {dayProjects.length > 0 && (
                            <Diamond
                              className={`h-2.5 w-2.5 ${
                                isSel ? 'fill-white text-white' : 'fill-terra text-terra'
                              }`}
                            />
                          )}
                          {Array.from({ length: Math.min(dayTasks.length, 3) }).map((_, i) => (
                            <span
                              key={i}
                              className={`h-1.5 w-1.5 rounded-full ${
                                isSel ? 'bg-white' : 'bg-teal'
                              }`}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Selected Day Workbench Agenda */}
      <div className="mt-4 space-y-2.5 border-t-2 border-line pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-foreground">
            {formatDayHeadline(selectedDay, today)}
          </h3>
          <span className="font-pixel text-[10px] font-bold text-muted-foreground tabular-nums">
            {selectedDayTasks.length} tasks
            {selectedDayProjects.length > 0
              ? ` · ${selectedDayProjects.length} deadline${selectedDayProjects.length > 1 ? 's' : ''}`
              : ''}
          </span>
        </div>

        {/* Project Deadlines on Selected Day */}
        {selectedDayProjects.length > 0 && (
          <div className="space-y-1.5">
            {selectedDayProjects.map((proj) => {
              const deck = proj.subjectId ? deckById.get(proj.subjectId) : undefined;
              const palette = deck
                ? getSubjectColorPalette(
                    normalizeSubjectColor(
                      deck.color,
                      deck.hue === 'terra' ? 'orange' : deck.hue,
                    ),
                  )
                : null;
              const prog = getProjectProgress(proj, allTasks);
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProjectWorkspace(proj.id)}
                  className="press flex w-full items-center justify-between gap-2.5 rounded-xl border-2 border-terra/55 bg-terra-soft/45 px-3 py-2 text-left hover:border-outline cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-outline/40"
                      style={{
                        backgroundColor: palette ? palette.accentBg : 'var(--terra)',
                        color: palette ? palette.accentText : '#FFFFFF',
                      }}
                    >
                      <FolderKanban className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs sm:text-sm font-bold text-foreground">
                        Deadline: {proj.name}
                      </p>
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {[deck?.code || proj.category, `${prog.done}/${prog.total} subtasks`]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              );
            })}
          </div>
        )}

        {/* Quick Tasks on Selected Day */}
        {selectedDayTasks.length === 0 && selectedDayProjects.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-line bg-background/60 px-4 py-4 text-center text-xs font-semibold text-muted-foreground">
            Nothing scheduled or due on this date.
          </div>
        ) : (
          <div className="space-y-2">
            {selectedDayTasks.map((task) => (
              <WorkOrderSlip
                key={task.id}
                task={task}
                deck={task.subjectId ? deckById.get(task.subjectId) : undefined}
                today={today}
                compact
                onToggle={onToggleTask}
                onOpenPlan={onOpenTaskPlan}
                onOpenDetail={onOpenTaskDetail}
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => onQuickAddForDay(selectedDay)}
          className="press flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-outline bg-surface-card px-4 py-2 text-xs font-bold text-foreground hover:bg-teal-soft cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add task for {formatShortDate(selectedDay)}</span>
        </button>
      </div>
    </section>
  );
};
