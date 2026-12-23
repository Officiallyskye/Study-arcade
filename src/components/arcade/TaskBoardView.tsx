import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Circle,
  Play,
  Plus,
} from 'lucide-react';
import {
  SubjectDeck,
  VaultTask,
  formatShortDate,
} from '@/src/lib/arcade';
import {
  getSubjectColorPalette,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import {
  PRIORITY_META,
  TaskBoardStatus,
  TaskMetaPatch,
  getTaskBoardStatus,
  normalizeTaskPriority,
  priorityRank,
} from '@/src/lib/tasks-hub';
import { getPriorityAccentColor } from './TaskWorkbenchCards';

interface TaskBoardViewProps {
  tasks: VaultTask[];
  decks: SubjectDeck[];
  today: string;
  onUpdateTask: (taskId: string, patch: TaskMetaPatch) => void | Promise<void>;
  onOpenDetail: (taskId: string) => void;
  onQuickAdd: (status: TaskBoardStatus) => void;
}

const BOARD_COLUMNS: Array<{
  id: TaskBoardStatus;
  label: string;
  emptyText: string;
}> = [
  { id: 'todo', label: 'To Do', emptyText: 'No tasks waiting in To Do.' },
  { id: 'in-progress', label: 'In Progress', emptyText: 'Move active tasks here while working.' },
  { id: 'completed', label: 'Completed', emptyText: 'Completed tasks appear here.' },
];

export const TaskBoardView: React.FC<TaskBoardViewProps> = ({
  tasks,
  decks,
  today,
  onUpdateTask,
  onOpenDetail,
  onQuickAdd,
}) => {
  const [mobileColumn, setMobileColumn] = useState<TaskBoardStatus>('todo');
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskBoardStatus | null>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  const grouped = useMemo(() => {
    const map: Record<TaskBoardStatus, VaultTask[]> = {
      todo: [],
      'in-progress': [],
      completed: [],
    };
    for (const t of tasks) {
      map[getTaskBoardStatus(t)].push(t);
    }
    const sortOpen = (a: VaultTask, b: VaultTask) => {
      const pr = priorityRank(a.priority) - priorityRank(b.priority);
      if (pr !== 0) return pr;
      return (a.scheduled || a.due || '9999').localeCompare(b.scheduled || b.due || '9999');
    };
    map.todo.sort(sortOpen);
    map['in-progress'].sort(sortOpen);
    map.completed.sort((a, b) => (b.doneDate ?? '').localeCompare(a.doneDate ?? ''));
    return map;
  }, [tasks]);

  const moveToStatus = async (task: VaultTask, nextStatus: TaskBoardStatus) => {
    const cur = getTaskBoardStatus(task);
    if (cur === nextStatus) return;
    if (nextStatus === 'completed') {
      await onUpdateTask(task.id, { done: true, inProgress: false });
    } else if (nextStatus === 'in-progress') {
      await onUpdateTask(task.id, { done: false, inProgress: true });
    } else {
      await onUpdateTask(task.id, { done: false, inProgress: false });
    }
  };

  const handleSelectMobileCol = (next: TaskBoardStatus) => {
    const curIdx = BOARD_COLUMNS.findIndex((c) => c.id === mobileColumn);
    const nextIdx = BOARD_COLUMNS.findIndex((c) => c.id === next);
    setSlideDir(nextIdx >= curIdx ? 1 : -1);
    setMobileColumn(next);
  };

  const renderCard = (task: VaultTask, col: TaskBoardStatus) => {
    const deck = task.subjectId ? deckById.get(task.subjectId) : undefined;
    const deckPalette = deck
      ? getSubjectColorPalette(
          normalizeSubjectColor(deck.color, deck.hue === 'terra' ? 'orange' : deck.hue),
        )
      : null;
    const prio = normalizeTaskPriority(task.priority);
    const prioColor = getPriorityAccentColor(prio);
    const isOverdue = !task.done && Boolean(task.due && task.due < today);

    const meta = [
      prio ? PRIORITY_META[prio].shortLabel : null,
      deck?.code,
      task.project,
      task.due ? `Due ${formatShortDate(task.due)}` : task.scheduled ? `Plan ${formatShortDate(task.scheduled)}` : null,
    ].filter(Boolean);

    return (
      <motion.div
        key={task.id}
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.15 }}
        draggable
        onDragStart={() => setDragTaskId(task.id)}
        onDragEnd={() => {
          setDragTaskId(null);
          setDragOverCol(null);
        }}
        className={`group relative overflow-hidden rounded-2xl border-2 bg-surface-card p-3 transition-colors ${
          dragTaskId === task.id
            ? 'opacity-50 border-outline'
            : isOverdue
              ? 'border-terra/65 hover:border-outline'
              : 'border-line hover:border-outline'
        }`}
      >
        {prioColor && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
            style={{ backgroundColor: prioColor }}
          />
        )}

        <div className="flex items-start gap-2.5 pl-1">
          <button
            type="button"
            onClick={() =>
              void moveToStatus(task, col === 'completed' ? 'todo' : 'completed')
            }
            aria-label={col === 'completed' ? `Reopen ${task.title}` : `Complete ${task.title}`}
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-outline bg-paper transition-colors cursor-pointer"
            style={
              deckPalette
                ? {
                    borderColor: deckPalette.swatch,
                    backgroundColor: col === 'completed' ? deckPalette.swatch : undefined,
                    color: col === 'completed' ? deckPalette.accentText : deckPalette.swatch,
                  }
                : col === 'completed'
                  ? { backgroundColor: 'var(--teal)', color: '#FFFFFF' }
                  : undefined
            }
          >
            {col === 'completed' ? (
              <Check className="h-4 w-4" strokeWidth={3} />
            ) : col === 'in-progress' ? (
              <Play className="h-3 w-3 fill-current" />
            ) : (
              <Circle className="h-3.5 w-3.5 opacity-35" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenDetail(task.id)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <p
              className={`text-sm font-semibold leading-snug ${
                col === 'completed' ? 'line-through text-muted-foreground' : 'text-foreground'
              }`}
            >
              {task.title}
            </p>
            {meta.length > 0 && (
              <p
                className={`mt-1 text-[11px] font-medium truncate ${
                  isOverdue ? 'text-terra-deep font-semibold' : 'text-muted-foreground'
                }`}
              >
                {meta.join(' · ')}
              </p>
            )}
          </button>
        </div>

        {/* Tactile Status Stepper Row (Works everywhere on touchscreens without drag) */}
        <div className="mt-2.5 flex items-center justify-end gap-1.5 border-t border-dashed border-line pt-2 pl-1">
          {col !== 'todo' && (
            <button
              type="button"
              onClick={() => void moveToStatus(task, 'todo')}
              className="press inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-line bg-paper px-2 py-1 text-[11px] font-bold text-muted-foreground hover:border-outline hover:text-foreground cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>To Do</span>
            </button>
          )}
          {col !== 'in-progress' && (
            <button
              type="button"
              onClick={() => void moveToStatus(task, 'in-progress')}
              className="press inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-line bg-paper px-2 py-1 text-[11px] font-bold text-foreground hover:border-outline cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3 w-3 text-teal-deep" />
              <span>In Progress</span>
            </button>
          )}
          {col !== 'completed' && (
            <button
              type="button"
              onClick={() => void moveToStatus(task, 'completed')}
              className="press inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-outline/40 bg-teal-soft px-2 py-1 text-[11px] font-bold text-teal-deep hover:border-outline cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3 w-3" />
              <span>Done</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      </motion.div>
    );
  };

  const renderColumnBody = (colMeta: (typeof BOARD_COLUMNS)[number]) => {
    const items = grouped[colMeta.id];
    const visibleItems = colMeta.id === 'completed' ? items.slice(0, 14) : items;
    const isDropTarget = dragOverCol === colMeta.id;

    return (
      <div
        key={colMeta.id}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragOverCol !== colMeta.id) setDragOverCol(colMeta.id);
        }}
        onDragLeave={() => {
          if (dragOverCol === colMeta.id) setDragOverCol(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverCol(null);
          if (!dragTaskId) return;
          const dragged = tasks.find((t) => t.id === dragTaskId);
          setDragTaskId(null);
          if (dragged) void moveToStatus(dragged, colMeta.id);
        }}
        className={`pa-card-frame flex min-h-[260px] flex-col rounded-[22px] bg-paper p-3.5 transition-colors ${
          isDropTarget ? 'ring-2 ring-teal bg-teal-soft/20' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b-2 border-line">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-base font-bold text-foreground">
              {colMeta.label}
            </h3>
            <span className="font-pixel text-[10px] font-bold text-muted-foreground tabular-nums">
              {items.length}
            </span>
          </div>

          {colMeta.id !== 'completed' && (
            <button
              type="button"
              onClick={() => onQuickAdd(colMeta.id)}
              className="press inline-flex min-h-[34px] items-center gap-1 rounded-xl border-2 border-line bg-surface-card px-2.5 py-1 text-xs font-bold text-foreground hover:border-outline cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          )}
        </div>

        <div className="mt-3 flex-1 space-y-2.5">
          {visibleItems.length === 0 ? (
            <div className="flex h-32 items-center justify-center rounded-2xl border-2 border-dashed border-line bg-background/60 px-3 text-center text-xs font-semibold text-muted-foreground">
              {colMeta.emptyText}
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {visibleItems.map((task) => renderCard(task, colMeta.id))}
            </AnimatePresence>
          )}
        </div>
      </div>
    );
  };

  const activeColMeta = BOARD_COLUMNS.find((c) => c.id === mobileColumn) ?? BOARD_COLUMNS[0];

  return (
    <section aria-label="Status Board" className="space-y-3">
      {/* Portrait / Compact Touch Switcher (swipeable) */}
      <div className="lg:hidden">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-outline bg-paper p-1.5">
          {BOARD_COLUMNS.map((col) => {
            const active = mobileColumn === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => handleSelectMobileCol(col.id)}
                className={`min-h-[40px] rounded-xl px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {col.label} ({grouped[col.id].length})
              </button>
            );
          })}
        </div>

        <div
          className="mt-3"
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
            if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.35) {
              const idx = BOARD_COLUMNS.findIndex((c) => c.id === mobileColumn);
              const nextIdx = (idx + (dx < 0 ? 1 : -1) + BOARD_COLUMNS.length) % BOARD_COLUMNS.length;
              handleSelectMobileCol(BOARD_COLUMNS[nextIdx].id);
            }
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mobileColumn}
              initial={{ opacity: 0, x: slideDir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -slideDir * 24 }}
              transition={{ duration: 0.16 }}
            >
              {renderColumnBody(activeColMeta)}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Landscape / Desktop 3-Column Grid */}
      <div className="hidden lg:grid lg:grid-cols-3 lg:gap-4 lg:items-start">
        {BOARD_COLUMNS.map((col) => renderColumnBody(col))}
      </div>
    </section>
  );
};
