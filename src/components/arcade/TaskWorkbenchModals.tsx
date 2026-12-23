import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CalendarPlus,
  Check,
  Circle,
  ClipboardCheck,
  ExternalLink,
  Flag,
  FolderKanban,
  FolderPlus,
  Link2,
  Play,
  Plus,
  SkipForward,
  Sparkles,
  Tag,
  Target,
  X,
} from 'lucide-react';
import {
  ArcadeProject,
  ProjectStatus,
  SubjectDeck,
  TaskPriority,
  VaultTask,
  addDaysISO,
  formatShortDate,
} from '@/src/lib/arcade';
import {
  getSubjectColorPalette,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import {
  NewProjectPayload,
  NewTaskPayload,
  PRIORITY_META,
  PROJECT_STATUS_META,
  ProjectPatch,
  TaskBoardStatus,
  TaskBucket,
  TaskMetaPatch,
  classifyTaskBucket,
  getNextMondayISO,
  getProjectProgress,
  getProjectTasks,
  getTaskBoardStatus,
  normalizeProjectStatus,
  normalizeTaskPriority,
  parseSmartTaskInput,
} from '@/src/lib/tasks-hub';
import { WorkOrderSlip, formatMonthDayParts, getStatusColor } from './TaskWorkbenchCards';

const SPRING = { type: 'spring' as const, stiffness: 400, damping: 30 };

export const DayQuickStrip: React.FC<{
  today: string;
  selected?: string;
  due?: string;
  onPick: (dayISO: string) => void;
}> = ({ today, selected, due, onPick }) => {
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysISO(today, i)),
    [today],
  );

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((day, idx) => {
        const parts = formatMonthDayParts(day);
        const isSel = selected === day;
        const isDue = due === day;
        return (
          <button
            key={day}
            type="button"
            onClick={() => onPick(isSel ? '' : day)}
            className={`press flex min-h-[54px] flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 text-center transition-colors cursor-pointer ${
              isSel
                ? 'border-outline bg-teal text-white shadow-[0_2px_0_0_var(--shadow-ink)]'
                : isDue
                  ? 'border-terra bg-terra-soft text-terra-deep'
                  : 'border-line bg-surface-card text-foreground hover:border-outline'
            }`}
          >
            <span className="text-[9px] font-bold uppercase opacity-80">
              {idx === 0 ? 'Today' : idx === 1 ? 'Tmrw' : parts.weekday}
            </span>
            <span className="font-display text-base font-bold tabular-nums leading-tight">
              {parts.day}
            </span>
          </button>
        );
      })}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 1. Plan-Only Quick Drawer (Warm Reminders Card Silhouette)                 */
/* -------------------------------------------------------------------------- */
export const TaskPlanModal: React.FC<{
  task: VaultTask | null;
  today: string;
  onClose: () => void;
  onUpdateTask: (taskId: string, patch: TaskMetaPatch) => void | Promise<void>;
}> = ({ task, today, onClose, onUpdateTask }) => (
  <AnimatePresence>
    {task && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-[2px]"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.97 }}
          transition={SPRING}
          className="max-h-[90vh] w-full max-w-md overflow-hidden rounded-t-[28px] sm:rounded-[28px] border-[3px] border-outline bg-background shadow-[0_8px_0_0_var(--shadow-ink)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Warm Amber/Terra Top Header Band */}
          <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#E68A2E] via-[#EE9B38] to-[#D97724] px-5 pt-4 pb-6 text-white">
            <div className="min-w-0">
              <p className="font-pixel text-[10px] font-bold tracking-wider text-white/90">
                REMINDERS · SCHEDULE
              </p>
              <p className="mt-0.5 text-xs font-semibold text-white/90">
                {task.scheduled ? `Planned ${formatShortDate(task.scheduled)}` : 'Pick a target day'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[38px] items-center justify-center rounded-full border border-white/40 bg-black/15 px-3.5 text-xs font-bold text-white hover:bg-black/25 cursor-pointer"
              aria-label="Close schedule sheet"
            >
              Done
            </button>
          </div>

          {/* Crisp Overlapping Cream Sheet */}
          <div className="-mt-3 max-h-[calc(90vh-76px)] overflow-y-auto rounded-t-[24px] border-t-2 border-outline/20 bg-background px-5 pt-4 pb-6">
            <h2 className="font-display text-lg sm:text-xl font-bold text-foreground leading-snug">
              {task.title}
            </h2>

            <div className="mt-4 space-y-3.5">
              {/* Quick 1-Tap Chips */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Today', date: today },
                  { label: 'Tomorrow', date: addDaysISO(today, 1) },
                  { label: 'Next Week', date: getNextMondayISO(today) },
                ].map((opt) => {
                  const active = task.scheduled === opt.date;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={async () => {
                        await onUpdateTask(task.id, { scheduled: opt.date });
                        onClose();
                      }}
                      className={`press min-h-[42px] rounded-xl border-2 px-2 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-outline bg-teal text-white'
                          : 'border-line bg-paper text-foreground hover:border-outline'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <DayQuickStrip
                today={today}
                selected={task.scheduled}
                due={task.due}
                onPick={async (day) => {
                  await onUpdateTask(task.id, { scheduled: day || null });
                  onClose();
                }}
              />

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="text-[11px] font-bold text-muted-foreground">
                    Custom Plan Day
                  </span>
                  <input
                    type="date"
                    value={task.scheduled ?? ''}
                    onChange={async (e) => {
                      await onUpdateTask(task.id, {
                        scheduled: e.target.value || null,
                      });
                      onClose();
                    }}
                    className="mt-1 h-11 w-full rounded-xl border-2 border-line bg-paper px-2.5 text-xs font-semibold text-foreground"
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateTask(task.id, { scheduled: null });
                      onClose();
                    }}
                    className="press h-11 w-full rounded-xl border-2 border-line bg-surface-card text-xs font-bold text-muted-foreground hover:border-outline hover:text-foreground cursor-pointer"
                  >
                    Clear Plan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

/* -------------------------------------------------------------------------- */
/* 2. Quick Task Slip Inspector / Editor (Work-Order Ticket Silhouette)       */
/* -------------------------------------------------------------------------- */
export const TaskDetailModal: React.FC<{
  task: VaultTask | null;
  decks: SubjectDeck[];
  projects: ArcadeProject[];
  today: string;
  onClose: () => void;
  onToggleTask: (taskId: string) => void | Promise<void>;
  onUpdateTask: (taskId: string, patch: TaskMetaPatch) => void | Promise<void>;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
}> = ({
  task,
  decks,
  projects,
  today,
  onClose,
  onToggleTask,
  onUpdateTask,
  onOpenNote,
}) => {
  const [titleDraft, setTitleDraft] = useState('');

  useEffect(() => {
    setTitleDraft(task?.title ?? '');
  }, [task?.id, task?.title]);

  const deck = task?.subjectId ? decks.find((d) => d.id === task.subjectId) : undefined;
  const boardStatus: TaskBoardStatus = task ? getTaskBoardStatus(task) : 'todo';

  return (
    <AnimatePresence>
      {task && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={SPRING}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background shadow-[0_8px_0_0_var(--shadow-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ticket Perforated Header Strip */}
            <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-line bg-paper px-5 py-3.5">
              <div className="min-w-0">
                <span className="font-pixel text-[10px] font-bold tracking-wider text-teal-deep">
                  {deck ? `${deck.code} · WORK ORDER TICKET` : 'WORK ORDER TICKET'}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer"
                aria-label="Close task detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 pb-7">
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={() => {
                  const clean = titleDraft.trim();
                  if (clean && clean !== task.title) {
                    void onUpdateTask(task.id, { title: clean });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                className="font-display w-full rounded-xl border-2 border-transparent bg-transparent px-1 py-0.5 text-xl font-bold text-foreground focus:border-line focus:bg-paper focus:outline-none"
              />

              {/* Live 3-Stage Status Switcher */}
              <div>
                <span className="text-xs font-bold text-foreground">Stage</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-line bg-paper p-1">
                  {(
                    [
                      { id: 'todo', label: 'To Do', icon: Circle },
                      { id: 'in-progress', label: 'In Progress', icon: Play },
                      { id: 'completed', label: 'Completed', icon: Check },
                    ] as const
                  ).map((st) => {
                    const Icon = st.icon;
                    const active = boardStatus === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          if (st.id === 'completed') {
                            void onUpdateTask(task.id, { done: true, inProgress: false });
                          } else if (st.id === 'in-progress') {
                            void onUpdateTask(task.id, { done: false, inProgress: true });
                          } else {
                            void onUpdateTask(task.id, { done: false, inProgress: false });
                          }
                        }}
                        className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? st.id === 'completed'
                              ? 'bg-teal text-white'
                              : st.id === 'in-progress'
                                ? 'bg-foreground text-background'
                                : 'bg-surface-card text-foreground border border-outline'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Priority Selector */}
              <div>
                <span className="text-xs font-bold text-foreground">Priority</span>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: '', label: 'None' },
                      { id: 'low', label: 'Low' },
                      { id: 'medium', label: 'Med' },
                      { id: 'high', label: 'High' },
                    ] as const
                  ).map((opt) => {
                    const active = (task.priority ?? '') === opt.id;
                    return (
                      <button
                        key={opt.id || 'none'}
                        type="button"
                        onClick={() =>
                          void onUpdateTask(task.id, {
                            priority: (opt.id || null) as TaskPriority | null,
                          })
                        }
                        className={`press min-h-[40px] rounded-xl border-2 px-2 py-1 text-xs font-bold cursor-pointer ${
                          active
                            ? opt.id === 'high'
                              ? 'border-outline bg-terra text-white'
                              : 'border-outline bg-foreground text-background'
                            : 'border-line bg-paper text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-foreground">Quick Plan</span>
                <div className="mt-1.5">
                  <DayQuickStrip
                    today={today}
                    selected={task.scheduled}
                    due={task.due}
                    onPick={(day) =>
                      void onUpdateTask(task.id, { scheduled: day || null })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs font-bold text-foreground">Plan Day (⏳)</span>
                  <input
                    type="date"
                    value={task.scheduled ?? ''}
                    onChange={(e) =>
                      void onUpdateTask(task.id, {
                        scheduled: e.target.value || null,
                      })
                    }
                    className="mt-1 h-11 w-full rounded-xl border-2 border-line bg-paper px-2.5 text-xs font-semibold text-foreground"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-foreground">Due Date (📅)</span>
                  <input
                    type="date"
                    value={task.due ?? ''}
                    onChange={(e) =>
                      void onUpdateTask(task.id, {
                        due: e.target.value || null,
                      })
                    }
                    className="mt-1 h-11 w-full rounded-xl border-2 border-line bg-paper px-2.5 text-xs font-semibold text-foreground"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-foreground">Linked Project</span>
                <select
                  value={task.project ?? ''}
                  onChange={(e) =>
                    void onUpdateTask(task.id, {
                      project: e.target.value || null,
                    })
                  }
                  className="mt-1 h-11 w-full rounded-xl border-2 border-line bg-paper px-3 text-xs font-semibold text-foreground"
                >
                  <option value="">No project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onToggleTask(task.id);
                    onClose();
                  }}
                  className="keycap flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-outline bg-teal font-display text-sm font-bold text-white cursor-pointer"
                >
                  <Check className="h-4 w-4" strokeWidth={3} />
                  <span>{task.done ? 'Reopen Task' : 'Mark Done'}</span>
                </button>

                {onOpenNote && task.path && (
                  <button
                    type="button"
                    onClick={(e) => {
                      onClose();
                      onOpenNote(task.path, e.metaKey || e.ctrlKey);
                    }}
                    className="press flex h-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-outline bg-paper px-4 text-xs font-bold text-foreground cursor-pointer whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Note</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Unified "+ New" Workbench Chooser & Creation Pop-up                     */
/* -------------------------------------------------------------------------- */
export type CreateWorkbenchMode = 'choose' | 'task' | 'project';

export const WorkbenchCreateModal: React.FC<{
  open: boolean;
  initialMode: CreateWorkbenchMode;
  preset?: {
    scheduled?: string;
    due?: string;
    subjectId?: string;
    project?: string;
    inProgress?: boolean;
  };
  decks: SubjectDeck[];
  projects: ArcadeProject[];
  today: string;
  smartAdd: boolean;
  onClose: () => void;
  onCreateTask: (payload: NewTaskPayload) => void | Promise<void>;
  onCreateProject?: (payload: NewProjectPayload) => void | Promise<void>;
}> = ({
  open,
  initialMode,
  preset,
  decks,
  projects,
  today,
  smartAdd,
  onClose,
  onCreateTask,
  onCreateProject,
}) => {
  const [mode, setMode] = useState<CreateWorkbenchMode>(initialMode);

  // Quick Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubjectId, setTaskSubjectId] = useState('');
  const [taskScheduled, setTaskScheduled] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskProject, setTaskProject] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority | ''>('');
  const [taskToolTab, setTaskToolTab] = useState<
    'subject' | 'plan' | 'due' | 'project' | null
  >(null);

  // Project Note state
  const [projName, setProjName] = useState('');
  const [projStatus, setProjStatus] = useState<ProjectStatus>('ongoing');
  const [projSubjectId, setProjSubjectId] = useState('');
  const [projCategory, setProjCategory] = useState('');
  const [projPriority, setProjPriority] = useState<TaskPriority>('medium');
  const [projStart, setProjStart] = useState(today);
  const [projDue, setProjDue] = useState('');
  const [projOverview, setProjOverview] = useState('');
  const [projFirstSubtask, setProjFirstSubtask] = useState('');

  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setFormError(null);
    setTaskToolTab(null);
    setTaskTitle('');
    setTaskSubjectId(preset?.subjectId ?? '');
    setTaskScheduled(preset?.scheduled ?? '');
    setTaskDue(preset?.due ?? '');
    setTaskProject(preset?.project ?? '');
    setTaskPriority('');

    setProjName('');
    setProjStatus('ongoing');
    setProjSubjectId(preset?.subjectId ?? '');
    setProjCategory('');
    setProjPriority('medium');
    setProjStart(today);
    setProjDue(preset?.due ?? '');
    setProjOverview('');
    setProjFirstSubtask('');
  }, [open, initialMode, preset, today]);

  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  const smartPreview = useMemo(() => {
    if (!smartAdd || !taskTitle.trim()) return null;
    return parseSmartTaskInput(taskTitle, decks, today);
  }, [smartAdd, taskTitle, decks, today]);

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalTitle = taskTitle.trim();
    let finalSubject = taskSubjectId || undefined;
    let finalScheduled = taskScheduled || undefined;
    let finalDue = taskDue || undefined;
    let finalPriority: TaskPriority | undefined = taskPriority || undefined;

    if (smartAdd && finalTitle) {
      const parsed = parseSmartTaskInput(finalTitle, decks, today);
      finalTitle = parsed.title;
      if (!finalSubject && parsed.subjectId) finalSubject = parsed.subjectId;
      if (!finalScheduled && parsed.scheduled) finalScheduled = parsed.scheduled;
      if (!finalDue && parsed.due) finalDue = parsed.due;
      if (!finalPriority && parsed.priority) finalPriority = parsed.priority;
    }

    if (!finalTitle) {
      setFormError('Write a task title first.');
      return;
    }

    await onCreateTask({
      title: finalTitle,
      subjectId: finalSubject,
      project: taskProject || undefined,
      scheduled: finalScheduled,
      due: finalDue,
      priority: finalPriority,
      inProgress: preset?.inProgress,
    });
    onClose();
  };

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = projName.trim();
    if (!cleanName) {
      setFormError('Enter a project title first.');
      return;
    }
    await onCreateProject?.({
      name: cleanName,
      subjectId: projSubjectId || undefined,
      category: projCategory.trim() || undefined,
      status: projStatus,
      start: projStart || today,
      due: projDue || undefined,
      priority: projPriority,
      overview: projOverview.trim() || undefined,
      initialSubtask: projFirstSubtask.trim() || undefined,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={SPRING}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 pb-7 shadow-[0_8px_0_0_var(--shadow-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header + Type Switcher */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {mode === 'project' ? (
                  <FolderPlus className="h-4.5 w-4.5 text-teal-deep" />
                ) : (
                  <Sparkles className="h-4.5 w-4.5 text-terra-deep" />
                )}
                <h2 className="font-display text-xl font-bold text-foreground">
                  {mode === 'choose'
                    ? 'Create Work Item'
                    : mode === 'task'
                      ? 'New Quick Task'
                      : 'New Project Note'}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
                aria-label="Close creation modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {mode === 'choose' ? (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setMode('task');
                  }}
                  className="pa-card-frame press flex flex-col items-start rounded-2xl bg-surface-card p-4 text-left hover:border-teal cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-terra-soft text-terra-deep">
                    <ClipboardCheck className="h-5 w-5" />
                  </span>
                  <h3 className="font-display mt-3 text-base font-bold text-foreground">
                    Quick Task
                  </h3>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    Single work-order slip with due date, priority, and optional project link.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setMode('project');
                  }}
                  className="pa-card-frame press flex flex-col items-start rounded-2xl bg-surface-card p-4 text-left hover:border-teal cursor-pointer"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-teal-soft text-teal-deep">
                    <FolderKanban className="h-5 w-5" />
                  </span>
                  <h3 className="font-display mt-3 text-base font-bold text-foreground">
                    Project Note
                  </h3>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    Dedicated Markdown dossier with status, dates, overview, and subtasks.
                  </p>
                </button>
              </div>
            ) : (
              <>
                {/* Compact Switcher between Quick Task and Project Note */}
                {onCreateProject && (
                  <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border-2 border-line bg-paper p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFormError(null);
                        setMode('task');
                      }}
                      className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        mode === 'task'
                          ? 'bg-foreground text-background'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      <span>Quick Task</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormError(null);
                        setMode('project');
                      }}
                      className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        mode === 'project'
                          ? 'bg-foreground text-background'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <FolderKanban className="h-3.5 w-3.5" />
                      <span>Project Note</span>
                    </button>
                  </div>
                )}

                {mode === 'task' ? (
                  <form onSubmit={(e) => void handleTaskSubmit(e)} className="mt-3 space-y-3">
                    {preset?.inProgress && (
                      <p className="text-[11px] font-bold text-teal-deep">
                        Stage: In Progress (- [/])
                      </p>
                    )}

                    <input
                      type="text"
                      autoFocus
                      value={taskTitle}
                      onChange={(e) => {
                        setTaskTitle(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder={
                        smartAdd
                          ? 'e.g. Read Ch 4 #bio270 tomorrow due fri !high'
                          : 'What needs doing?'
                      }
                      className="h-12 w-full rounded-2xl border-2 border-outline bg-paper px-3.5 text-sm font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-teal"
                    />

                    {smartPreview &&
                      (smartPreview.subjectId ||
                        smartPreview.scheduled ||
                        smartPreview.due ||
                        smartPreview.priority) && (
                        <p className="text-[11px] font-semibold text-teal-deep">
                          Smart Add:{' '}
                          {[
                            smartPreview.subjectId
                              ? `#${deckById.get(smartPreview.subjectId)?.taskTag ?? smartPreview.subjectId}`
                              : null,
                            smartPreview.priority
                              ? PRIORITY_META[smartPreview.priority].shortLabel
                              : null,
                            smartPreview.scheduled
                              ? `Plan ${formatShortDate(smartPreview.scheduled)}`
                              : null,
                            smartPreview.due ? `Due ${formatShortDate(smartPreview.due)}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}

                    {/* Priority Selector */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: '', label: 'Normal' },
                          { id: 'low', label: 'Low' },
                          { id: 'medium', label: 'Med' },
                          { id: 'high', label: 'High' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id || 'none'}
                          type="button"
                          onClick={() => setTaskPriority(opt.id)}
                          className={`press min-h-[36px] rounded-xl border-2 text-xs font-bold cursor-pointer ${
                            taskPriority === opt.id
                              ? opt.id === 'high'
                                ? 'border-outline bg-terra text-white'
                                : 'border-outline bg-foreground text-background'
                              : 'border-line bg-paper text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {/* 4 Tactile Selector Tabs */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          {
                            id: 'subject',
                            label: taskSubjectId
                              ? deckById.get(taskSubjectId)?.code ?? 'Subject'
                              : 'Subject',
                            icon: Tag,
                            active: Boolean(taskSubjectId),
                          },
                          {
                            id: 'plan',
                            label: taskScheduled ? formatShortDate(taskScheduled) : 'Plan',
                            icon: CalendarPlus,
                            active: Boolean(taskScheduled),
                          },
                          {
                            id: 'due',
                            label: taskDue ? formatShortDate(taskDue) : 'Due',
                            icon: Flag,
                            active: Boolean(taskDue),
                          },
                          {
                            id: 'project',
                            label: taskProject || 'Project',
                            icon: FolderKanban,
                            active: Boolean(taskProject),
                          },
                        ] as const
                      ).map((tool) => {
                        const Icon = tool.icon;
                        const isOpen = taskToolTab === tool.id;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => setTaskToolTab(isOpen ? null : tool.id)}
                            className={`press flex min-h-[42px] flex-col items-center justify-center rounded-xl border-2 px-1.5 py-1 text-center cursor-pointer ${
                              isOpen
                                ? 'border-outline bg-foreground text-background'
                                : tool.active
                                  ? 'border-outline bg-teal-soft text-teal-deep'
                                  : 'border-line bg-paper text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                            <span className="mt-0.5 max-w-full truncate text-[10px] font-bold">
                              {tool.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {taskToolTab === 'subject' && (
                      <div className="flex flex-wrap gap-1.5 rounded-2xl border-2 border-line bg-paper p-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setTaskSubjectId('');
                            setTaskToolTab(null);
                          }}
                          className={`rounded-xl border-2 px-2.5 py-1 text-xs font-bold cursor-pointer ${
                            !taskSubjectId
                              ? 'border-outline bg-foreground text-background'
                              : 'border-line bg-surface-card text-muted-foreground'
                          }`}
                        >
                          General
                        </button>
                        {decks.map((d) => {
                          const active = taskSubjectId === d.id;
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => {
                                setTaskSubjectId(active ? '' : d.id);
                                setTaskToolTab(null);
                              }}
                              className={`rounded-xl border-2 px-2.5 py-1 text-xs font-bold cursor-pointer ${
                                active
                                  ? 'border-outline bg-teal-soft text-teal-deep'
                                  : 'border-line bg-surface-card text-foreground'
                              }`}
                            >
                              {d.code}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {taskToolTab === 'plan' && (
                      <div className="space-y-2 rounded-2xl border-2 border-line bg-paper p-2.5">
                        <DayQuickStrip
                          today={today}
                          selected={taskScheduled}
                          due={taskDue}
                          onPick={(day) => {
                            setTaskScheduled(day);
                            setTaskToolTab(null);
                          }}
                        />
                        <input
                          type="date"
                          value={taskScheduled}
                          onChange={(e) => {
                            setTaskScheduled(e.target.value);
                            setTaskToolTab(null);
                          }}
                          className="h-9 w-full rounded-xl border-2 border-line bg-surface-card px-2.5 text-xs font-semibold text-foreground"
                        />
                      </div>
                    )}

                    {taskToolTab === 'due' && (
                      <div className="flex items-center gap-2 rounded-2xl border-2 border-line bg-paper p-2.5">
                        <input
                          type="date"
                          value={taskDue}
                          onChange={(e) => {
                            setTaskDue(e.target.value);
                            setTaskToolTab(null);
                          }}
                          className="h-9 flex-1 rounded-xl border-2 border-line bg-surface-card px-2.5 text-xs font-semibold text-foreground"
                        />
                        {taskDue && (
                          <button
                            type="button"
                            onClick={() => {
                              setTaskDue('');
                              setTaskToolTab(null);
                            }}
                            className="rounded-xl border-2 border-line bg-surface-card px-3 py-1.5 text-xs font-bold text-terra-deep cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    )}

                    {taskToolTab === 'project' && (
                      <div className="rounded-2xl border-2 border-line bg-paper p-2.5">
                        <select
                          value={taskProject}
                          onChange={(e) => {
                            setTaskProject(e.target.value);
                            setTaskToolTab(null);
                          }}
                          className="h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-xs font-semibold text-foreground"
                        >
                          <option value="">No project</option>
                          {projects
                            .filter(
                              (p) =>
                                p.status !== 'completed' &&
                                (!taskSubjectId || !p.subjectId || p.subjectId === taskSubjectId),
                            )
                            .map((p) => (
                              <option key={p.id} value={p.name}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    {formError && (
                      <p className="text-xs font-bold text-terra-deep">{formError}</p>
                    )}

                    <button
                      type="submit"
                      className="keycap flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-outline bg-terra font-display text-base font-bold text-white cursor-pointer"
                    >
                      <Plus className="h-4 w-4" strokeWidth={2.8} />
                      <span>Add Quick Task</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={(e) => void handleProjectSubmit(e)} className="mt-3 space-y-3">
                    <label className="block">
                      <span className="text-xs font-bold text-foreground">Project Title</span>
                      <input
                        type="text"
                        autoFocus
                        value={projName}
                        onChange={(e) => {
                          setProjName(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="e.g. Clinical Case Presentation"
                        className="mt-1 h-11 w-full rounded-2xl border-2 border-outline bg-paper px-3.5 text-sm font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-teal"
                      />
                    </label>

                    {/* Status */}
                    <div>
                      <span className="text-xs font-bold text-foreground">Status</span>
                      <div className="mt-1 grid grid-cols-4 gap-1.5">
                        {(['not-started', 'ongoing', 'on-hold', 'completed'] as const).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setProjStatus(st)}
                              className={`press min-h-[36px] rounded-xl border-2 px-1.5 text-[11px] font-bold cursor-pointer ${
                                projStatus === st
                                  ? 'border-outline bg-foreground text-background'
                                  : 'border-line bg-paper text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              {PROJECT_STATUS_META[st].shortLabel}
                            </button>
                          ),
                        )}
                      </div>
                    </div>

                    {/* Subject / Category */}
                    <div>
                      <span className="text-xs font-bold text-foreground">Subject or Category</span>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setProjSubjectId('')}
                          className={`rounded-xl border-2 px-2.5 py-1 text-xs font-bold cursor-pointer ${
                            !projSubjectId
                              ? 'border-outline bg-foreground text-background'
                              : 'border-line bg-paper text-muted-foreground'
                          }`}
                        >
                          General
                        </button>
                        {decks.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setProjSubjectId(projSubjectId === d.id ? '' : d.id)
                            }
                            className={`rounded-xl border-2 px-2.5 py-1 text-xs font-bold cursor-pointer ${
                              projSubjectId === d.id
                                ? 'border-outline bg-teal-soft text-teal-deep'
                                : 'border-line bg-paper text-foreground'
                            }`}
                          >
                            {d.code}
                          </button>
                        ))}
                      </div>
                      {!projSubjectId && (
                        <input
                          type="text"
                          value={projCategory}
                          onChange={(e) => setProjCategory(e.target.value)}
                          placeholder="Optional category tag (e.g. Org, Personal)"
                          className="mt-2 h-9 w-full rounded-xl border-2 border-line bg-paper px-3 text-xs font-semibold text-foreground"
                        />
                      )}
                    </div>

                    {/* Priority + Dates */}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-foreground">Priority</span>
                        <select
                          value={projPriority}
                          onChange={(e) => setProjPriority(e.target.value as TaskPriority)}
                          className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-paper px-2 text-xs font-semibold text-foreground"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </div>
                      <label className="block">
                        <span className="text-[11px] font-bold text-foreground">Start</span>
                        <input
                          type="date"
                          value={projStart}
                          onChange={(e) => setProjStart(e.target.value)}
                          className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-paper px-2 text-xs font-semibold text-foreground"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-bold text-foreground">Due</span>
                        <input
                          type="date"
                          value={projDue}
                          onChange={(e) => setProjDue(e.target.value)}
                          className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-paper px-2 text-xs font-semibold text-foreground"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-xs font-bold text-foreground">
                        First Subtask (optional)
                      </span>
                      <input
                        type="text"
                        value={projFirstSubtask}
                        onChange={(e) => setProjFirstSubtask(e.target.value)}
                        placeholder="e.g. Outline rubric requirements"
                        className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-paper px-3 text-xs font-semibold text-foreground"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-bold text-foreground">Overview (optional)</span>
                      <textarea
                        rows={2}
                        value={projOverview}
                        onChange={(e) => setProjOverview(e.target.value)}
                        placeholder="Short goal or deliverable summary..."
                        className="mt-1 w-full rounded-xl border-2 border-line bg-paper px-3 py-2 text-xs font-medium text-foreground"
                      />
                    </label>

                    {formError && (
                      <p className="text-xs font-bold text-terra-deep">{formError}</p>
                    )}

                    <button
                      type="submit"
                      className="keycap flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-outline bg-teal font-display text-base font-bold text-white cursor-pointer"
                    >
                      <FolderPlus className="h-4 w-4" strokeWidth={2.5} />
                      <span>Create Project Note</span>
                    </button>
                  </form>
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Project File Workspace Dossier Modal                                    */
/* -------------------------------------------------------------------------- */
export const ProjectDossierModal: React.FC<{
  project: ArcadeProject | null;
  decks: SubjectDeck[];
  allTasks: VaultTask[];
  today: string;
  onClose: () => void;
  onUpdateProject?: (projectId: string, patch: ProjectPatch) => void | Promise<void>;
  onAddSubtask?: (projectId: string, title: string) => void | Promise<void>;
  onToggleTask: (taskId: string) => void | Promise<void>;
  onOpenTaskPlan: (taskId: string) => void;
  onOpenTaskDetail: (taskId: string) => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
}> = ({
  project,
  decks,
  allTasks,
  today,
  onClose,
  onUpdateProject,
  onAddSubtask,
  onToggleTask,
  onOpenTaskPlan,
  onOpenTaskDetail,
  onOpenNote,
}) => {
  const [tab, setTab] = useState<'subtasks' | 'overview'>('subtasks');
  const [newSubtask, setNewSubtask] = useState('');
  const [overviewDraft, setOverviewDraft] = useState('');

  useEffect(() => {
    setTab('subtasks');
    setNewSubtask('');
    setOverviewDraft(project?.overview ?? '');
  }, [project?.id, project?.overview]);

  const deck = project?.subjectId ? decks.find((d) => d.id === project.subjectId) : undefined;
  const palette = deck
    ? getSubjectColorPalette(
        normalizeSubjectColor(deck.color, deck.hue === 'terra' ? 'orange' : deck.hue),
      )
    : null;

  const projectTasks = useMemo(
    () => (project ? getProjectTasks(project, allTasks) : []),
    [project, allTasks],
  );
  const progress = useMemo(
    () =>
      project
        ? getProjectProgress(project, allTasks)
        : { total: 0, done: 0, open: 0, percent: 0 },
    [project, allTasks],
  );

  const openSubtasks = projectTasks.filter((t) => !t.done);
  const doneSubtasks = projectTasks.filter((t) => t.done);
  const safeStatus = project ? normalizeProjectStatus(project.status) : 'ongoing';
  const safePriority = project ? normalizeTaskPriority(project.priority) : undefined;
  const statusColor = project ? getStatusColor(safeStatus) : undefined;

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newSubtask.trim()) return;
    await onAddSubtask?.(project.id, newSubtask.trim());
    setNewSubtask('');
  };

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={SPRING}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Manila Dossier Folder Top Tab */}
            <div className="flex items-end justify-between px-3">
              <div
                className="inline-flex items-center gap-1.5 rounded-t-2xl border-[3px] border-b-0 border-outline px-3.5 py-1.5"
                style={{
                  backgroundColor: palette ? palette.accentBg : 'var(--foreground)',
                  color: palette ? palette.accentText : 'var(--background)',
                }}
              >
                <FolderKanban className="h-3.5 w-3.5 shrink-0" />
                <span className="font-pixel text-[10px] font-bold tracking-wider">
                  {deck?.code || project.category || 'PROJECT FILE'}
                </span>
              </div>
              <span
                className="mb-1 rounded-full border border-outline/40 bg-paper px-2.5 py-0.5 font-pixel text-[9px] font-bold"
                style={{ color: statusColor?.text }}
              >
                {PROJECT_STATUS_META[safeStatus].label.toUpperCase()}
              </span>
            </div>

            <div className="overflow-hidden rounded-t-[24px] rounded-tl-none sm:rounded-[26px] sm:rounded-tl-none border-[3px] border-outline bg-background shadow-[0_8px_0_0_var(--shadow-ink)]">
              {/* Folder Header Band */}
              <div
                className="border-b-[3px] border-outline px-5 py-4"
                style={{
                  backgroundColor: palette ? palette.softBg : 'var(--paper)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="font-pixel text-[10px] font-bold text-muted-foreground tabular-nums">
                      PROGRESS {progress.done}/{progress.total} ({progress.percent}%)
                    </span>
                    <h2 className="font-display mt-1 text-xl sm:text-2xl font-bold text-foreground leading-snug">
                      {project.name}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onOpenNote && project.path && (
                      <button
                        type="button"
                        onClick={(e) => {
                          onClose();
                          onOpenNote(project.path, e.metaKey || e.ctrlKey);
                        }}
                        className="press inline-flex h-10 items-center gap-1 rounded-xl border-2 border-outline bg-surface-card px-3 text-xs font-bold text-foreground cursor-pointer whitespace-nowrap"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer"
                      aria-label="Close project workspace"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

              {/* Segmented Progress Bar */}
              <div className="mt-3 grid grid-cols-10 gap-1 rounded-xl border-2 border-outline bg-surface-card p-1">
                {Array.from({ length: 10 }).map((_, idx) => {
                  const active = idx < Math.round((progress.percent / 100) * 10);
                  return (
                    <span
                      key={idx}
                      className="h-2.5 rounded-[4px]"
                      style={{
                        backgroundColor: active
                          ? palette
                            ? palette.swatch
                            : 'var(--teal)'
                          : 'var(--line)',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 p-5 pb-7">
              {/* Editable Status + Dates + Priority */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="block">
                  <span className="text-[11px] font-bold text-muted-foreground">Status</span>
                  <select
                    value={safeStatus}
                    onChange={(e) =>
                      void onUpdateProject?.(project.id, {
                        status: e.target.value as ProjectStatus,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border-2 border-line bg-paper px-2 text-xs font-bold text-foreground"
                  >
                    <option value="not-started">Not Started</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="on-hold">On Hold</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-bold text-muted-foreground">Priority</span>
                  <select
                    value={safePriority ?? ''}
                    onChange={(e) =>
                      void onUpdateProject?.(project.id, {
                        priority: (e.target.value || null) as TaskPriority | null,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border-2 border-line bg-paper px-2 text-xs font-bold text-foreground"
                  >
                    <option value="">None</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-bold text-muted-foreground">Start</span>
                  <input
                    type="date"
                    value={project.start ?? ''}
                    onChange={(e) =>
                      void onUpdateProject?.(project.id, {
                        start: e.target.value || null,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border-2 border-line bg-paper px-2 text-xs font-semibold text-foreground"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] font-bold text-muted-foreground">Due</span>
                  <input
                    type="date"
                    value={project.due ?? ''}
                    onChange={(e) =>
                      void onUpdateProject?.(project.id, {
                        due: e.target.value || null,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-xl border-2 border-line bg-paper px-2 text-xs font-semibold text-foreground"
                  />
                </label>
              </div>

              {/* Workspace Tabs */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-line bg-paper p-1">
                <button
                  type="button"
                  onClick={() => setTab('subtasks')}
                  className={`min-h-[36px] rounded-lg text-xs font-bold cursor-pointer ${
                    tab === 'subtasks'
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Subtasks ({openSubtasks.length} open)
                </button>
                <button
                  type="button"
                  onClick={() => setTab('overview')}
                  className={`min-h-[36px] rounded-lg text-xs font-bold cursor-pointer ${
                    tab === 'overview'
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Overview &amp; Notes
                </button>
              </div>

              {tab === 'subtasks' ? (
                <div className="space-y-3">
                  {/* Inline Add Subtask directly inside Project Note */}
                  {onAddSubtask && (
                    <form onSubmit={(e) => void handleAddSubtask(e)} className="flex gap-2">
                      <input
                        type="text"
                        value={newSubtask}
                        onChange={(e) => setNewSubtask(e.target.value)}
                        placeholder="Add subtask inside this project..."
                        className="h-10 flex-1 rounded-xl border-2 border-line bg-paper px-3 text-xs font-semibold text-foreground focus:border-outline focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="keycap inline-flex h-10 items-center gap-1 rounded-xl border-2 border-outline bg-teal px-3 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </button>
                    </form>
                  )}

                  {projectTasks.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-line bg-paper/50 px-4 py-6 text-center text-xs font-medium text-muted-foreground">
                      No subtasks yet. Add one above or tag any task with{' '}
                      <code>[project:: {project.name}]</code>.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {openSubtasks.map((t) => (
                        <WorkOrderSlip
                          key={t.id}
                          task={t}
                          deck={t.subjectId ? decks.find((d) => d.id === t.subjectId) : undefined}
                          today={today}
                          compact
                          hideProject
                          onToggle={onToggleTask}
                          onOpenPlan={onOpenTaskPlan}
                          onOpenDetail={onOpenTaskDetail}
                        />
                      ))}
                      {doneSubtasks.length > 0 && (
                        <div className="pt-2 space-y-1.5">
                          <p className="font-pixel text-[9px] font-bold text-muted-foreground">
                            COMPLETED ({doneSubtasks.length})
                          </p>
                          {doneSubtasks.map((t) => (
                            <WorkOrderSlip
                              key={t.id}
                              task={t}
                              deck={
                                t.subjectId ? decks.find((d) => d.id === t.subjectId) : undefined
                              }
                              today={today}
                              compact
                              hideProject
                              onToggle={onToggleTask}
                              onOpenPlan={onOpenTaskPlan}
                              onOpenDetail={onOpenTaskDetail}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block">
                    <span className="text-xs font-bold text-foreground">Project Overview</span>
                    <textarea
                      rows={4}
                      value={overviewDraft}
                      onChange={(e) => setOverviewDraft(e.target.value)}
                      onBlur={() => {
                        const clean = overviewDraft.trim();
                        if (clean !== (project.overview ?? '')) {
                          void onUpdateProject?.(project.id, {
                            overview: clean || null,
                          });
                        }
                      }}
                      placeholder="Write project scope, deliverable notes, or milestone summary..."
                      className="mt-1 w-full rounded-2xl border-2 border-line bg-paper px-3.5 py-2.5 text-xs sm:text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                    />
                  </label>

                  {project.related && project.related.length > 0 && (
                    <div>
                      <span className="text-xs font-bold text-foreground">Related Notes</span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {project.related.map((raw) => {
                          const clean = raw.replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
                          return (
                            <button
                              key={raw}
                              type="button"
                              onClick={(e) => {
                                if (!onOpenNote) return;
                                onClose();
                                onOpenNote(clean, e.metaKey || e.ctrlKey);
                              }}
                              className="press inline-flex items-center gap-1.5 rounded-xl border-2 border-line bg-paper px-3 py-1.5 text-xs font-bold text-foreground hover:border-outline cursor-pointer"
                            >
                              <Link2 className="h-3.5 w-3.5 text-teal-deep" />
                              <span>{clean}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Focus ("Do Next") Card Deck Modal                                       */
/* -------------------------------------------------------------------------- */
export const FocusDeckModal: React.FC<{
  open: boolean;
  focusQueue: VaultTask[];
  decks: SubjectDeck[];
  today: string;
  onClose: () => void;
  onToggleTask: (taskId: string) => void | Promise<void>;
  onUpdateTask: (taskId: string, patch: TaskMetaPatch) => void | Promise<void>;
  onSkipTask: (taskId: string) => void;
}> = ({
  open,
  focusQueue,
  decks,
  today,
  onClose,
  onToggleTask,
  onUpdateTask,
  onSkipTask,
}) => {
  const [planning, setPlanning] = useState(false);
  const topTask = focusQueue[0] ?? null;

  useEffect(() => {
    if (!open) setPlanning(false);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={SPRING}
            className="w-full max-w-md rounded-[28px] border-[3px] border-outline bg-background p-5 shadow-[0_8px_0_0_var(--shadow-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-terra-deep" />
                <h2 className="font-display text-lg font-bold text-foreground">Do Next</h2>
                {focusQueue.length > 0 && (
                  <span className="font-pixel text-[10px] font-bold text-muted-foreground tabular-nums">
                    {focusQueue.length} left
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
                aria-label="Close Do Next deck"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!topTask ? (
              <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-outline bg-paper px-5 py-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-outline bg-teal text-white">
                  <Check className="h-6 w-6" strokeWidth={3} />
                </span>
                <h3 className="font-display text-xl font-bold text-foreground">All clear</h3>
                <p className="text-xs font-medium text-muted-foreground">
                  No urgent, overdue, or scheduled items left in this queue.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="keycap mt-2 rounded-xl border-2 border-outline bg-surface-card px-5 py-2 text-xs font-bold text-foreground cursor-pointer"
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="relative mt-4">
                {focusQueue.length > 1 && (
                  <div
                    aria-hidden="true"
                    className="mx-3 h-3 rounded-t-2xl border-2 border-b-0 border-outline/40 bg-paper/70"
                  />
                )}
                <motion.div
                  key={topTask.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={SPRING}
                  className="rounded-[22px] border-[3px] border-outline bg-paper p-4 shadow-[0_4px_0_0_var(--shadow-ink)]"
                >
                  {(() => {
                    const bucket: TaskBucket = classifyTaskBucket(topTask, today);
                    const deck = topTask.subjectId
                      ? decks.find((d) => d.id === topTask.subjectId)
                      : undefined;
                    const bucketLabel =
                      bucket === 'today'
                        ? 'Today'
                        : bucket === 'overdue'
                          ? 'Overdue'
                          : bucket === 'slipped'
                            ? 'Missed plan'
                            : 'This week';
                    return (
                      <>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span
                            className={
                              bucket === 'overdue' || bucket === 'slipped'
                                ? 'text-terra-deep'
                                : 'text-teal-deep'
                            }
                          >
                            {bucketLabel}
                          </span>
                          {topTask.priority && (
                            <>
                              <span aria-hidden="true" className="text-muted-foreground">
                                ·
                              </span>
                              <span
                                className={
                                  topTask.priority === 'high'
                                    ? 'text-terra-deep'
                                    : 'text-foreground'
                                }
                              >
                                {PRIORITY_META[topTask.priority].shortLabel}
                              </span>
                            </>
                          )}
                          {deck && (
                            <>
                              <span aria-hidden="true" className="text-muted-foreground">
                                ·
                              </span>
                              <span className="text-foreground">{deck.code}</span>
                            </>
                          )}
                          {topTask.due && (
                            <>
                              <span aria-hidden="true" className="text-muted-foreground">
                                ·
                              </span>
                              <span className="text-muted-foreground">
                                Due {formatShortDate(topTask.due)}
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="font-display mt-2 text-xl font-bold text-foreground leading-snug">
                          {topTask.title}
                        </h3>

                        {topTask.project && (
                          <p className="mt-1 text-xs font-medium text-muted-foreground">
                            Project: {topTask.project}
                          </p>
                        )}
                      </>
                    );
                  })()}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setPlanning(false);
                        await onToggleTask(topTask.id);
                      }}
                      className="keycap flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-teal px-4 font-display text-sm font-bold text-white cursor-pointer"
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                      <span>Done</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPlanning((v) => !v)}
                      className={`press flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 px-3.5 text-xs font-bold cursor-pointer ${
                        planning
                          ? 'border-outline bg-foreground text-background'
                          : 'border-line bg-surface-card text-foreground hover:border-outline'
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Plan</span>
                    </button>

                    {focusQueue.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlanning(false);
                          onSkipTask(topTask.id);
                        }}
                        className="press flex h-11 items-center justify-center gap-1 rounded-xl border-2 border-line bg-surface-card px-3 text-xs font-bold text-muted-foreground hover:border-outline hover:text-foreground cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                        <span>Skip</span>
                      </button>
                    )}
                  </div>

                  {planning && (
                    <div className="mt-3 border-t-2 border-line pt-3">
                      <DayQuickStrip
                        today={today}
                        selected={topTask.scheduled}
                        due={topTask.due}
                        onPick={async (day) => {
                          await onUpdateTask(topTask.id, { scheduled: day || null });
                          setPlanning(false);
                        }}
                      />
                    </div>
                  )}
                </motion.div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
