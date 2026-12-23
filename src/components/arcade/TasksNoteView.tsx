import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Columns3,
  Filter,
  FolderKanban,
  Inbox,
  LayoutGrid,
  ListTodo,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import {
  ArcadeProject,
  ProjectStatus,
  SubjectDeck,
  VaultTask,
  addDaysISO,
  diffDays,
} from '@/src/lib/arcade';
import { PageMarginPreset, getPageMarginClass } from '@/src/lib/hero-modules';
import {
  getGbaLcdPalette,
  getGbaShellPalette,
  getSubjectColorPalette,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import {
  NewProjectPayload,
  NewTaskPayload,
  PROJECT_STATUS_META,
  ProjectPatch,
  TaskBucket,
  TaskMetaPatch,
  TasksHubNoteSettings,
  classifyTaskBucket,
  getNextMondayISO,
  getTasksMascotMood,
  normalizeProjectStatus,
  normalizeTaskPriority,
  priorityRank,
} from '@/src/lib/tasks-hub';
import { DeckIcon } from './icons';
import { TaskBoardView } from './TaskBoardView';
import { TaskPlanningBoard } from './TaskPlanningBoard';
import { ProjectFolderCard, WorkOrderSlip } from './TaskWorkbenchCards';
import {
  ConsoleDeckScreen,
  TaskConsoleModal,
  TaskWorkbenchConsole,
  computeTaskDistribution,
} from './TaskWorkbenchConsole';
import {
  CreateWorkbenchMode,
  FocusDeckModal,
  ProjectDossierModal,
  TaskDetailModal,
  TaskPlanModal,
  WorkbenchCreateModal,
} from './TaskWorkbenchModals';

export interface TasksNoteViewProps {
  decks: SubjectDeck[];
  tasks: VaultTask[];
  projects?: ArcadeProject[];
  today: string;
  noteSettings: TasksHubNoteSettings;
  isObsidian?: boolean;
  pageMargin?: PageMarginPreset;
  onChangePageMargin?: (preset: PageMarginPreset) => void;
  onUpdateNoteSettings: (patch: Partial<TasksHubNoteSettings>) => void | Promise<void>;
  onToggleTask: (taskId: string) => void | Promise<void>;
  onUpdateTask: (taskId: string, patch: TaskMetaPatch) => void | Promise<void>;
  onBulkScheduleTasks: (taskIds: string[], dateISO: string) => void | Promise<void>;
  onCreateTask: (payload: NewTaskPayload) => void | Promise<void>;
  onCreateProject?: (payload: NewProjectPayload) => void | Promise<void>;
  onUpdateProject?: (projectId: string, patch: ProjectPatch) => void | Promise<void>;
  onAddProjectSubtask?: (projectId: string, title: string) => void | Promise<void>;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onBackToHub?: () => void;
}

type WorkbenchTab = 'overview' | 'tasks' | 'projects' | 'board';
type TasksCategoryTab = 'today' | 'upcoming' | 'overdue' | 'unscheduled' | 'all' | 'completed';
type TaskFilterMode = 'all' | 'high' | 'due-soon';
type ProjectFilterStatus = 'all' | ProjectStatus;
type ProjectSortMode = 'deadline' | 'priority' | 'activity';

const WORKBENCH_TABS: Array<{ id: WorkbenchTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'projects', label: 'Projects' },
  { id: 'board', label: 'Board' },
];

const TASK_CATEGORY_TABS: Array<{ id: TasksCategoryTab; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'unscheduled', label: 'Unscheduled' },
  { id: 'all', label: 'All Open' },
  { id: 'completed', label: 'Completed' },
];

export const TasksNoteView: React.FC<TasksNoteViewProps> = ({
  decks,
  tasks,
  projects = [],
  today,
  noteSettings,
  isObsidian = false,
  pageMargin = 'balanced',
  onChangePageMargin,
  onUpdateNoteSettings,
  onToggleTask,
  onUpdateTask,
  onBulkScheduleTasks,
  onCreateTask,
  onCreateProject,
  onUpdateProject,
  onAddProjectSubtask,
  onOpenNote,
  onBackToHub,
}) => {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('overview');
  const [tabSlideDir, setTabSlideDir] = useState<1 | -1>(1);
  const [tasksCategory, setTasksCategory] = useState<TasksCategoryTab>('today');
  const [catSlideDir, setCatSlideDir] = useState<1 | -1>(1);

  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [showSubjectsRail, setShowSubjectsRail] = useState(false);
  const [taskSearch, setTaskSearch] = useState('');
  const [taskFilterMode, setTaskFilterMode] = useState<TaskFilterMode>('all');
  const [projectFilterStatus, setProjectFilterStatus] = useState<ProjectFilterStatus>('all');
  const [projectSort, setProjectSort] = useState<ProjectSortMode>('deadline');

  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleScreen, setConsoleScreen] = useState<ConsoleDeckScreen>('all');
  const [justCompletedPulse, setJustCompletedPulse] = useState(false);
  const pulseTimerRef = useRef<number | null>(null);
  const tasksSwipeRef = useRef<{ x: number; y: number } | null>(null);

  const [selectedDay, setSelectedDay] = useState(today);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [planOnlyTaskId, setPlanOnlyTaskId] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [focusOpen, setFocusOpen] = useState(false);
  const [skippedIds, setSkippedIds] = useState<string[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<CreateWorkbenchMode>('choose');
  const [createPreset, setCreatePreset] = useState<{
    scheduled?: string;
    due?: string;
    subjectId?: string;
    project?: string;
    inProgress?: boolean;
  }>({});

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const triggerCompletedPulse = () => {
    setJustCompletedPulse(true);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setJustCompletedPulse(false);
      pulseTimerRef.current = null;
    }, 1150);
  };

  const handleToggleTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (target && !target.done) {
      triggerCompletedPulse();
    }
    await onToggleTask(taskId);
  };

  const handleUpdateTask = async (taskId: string, patch: TaskMetaPatch) => {
    if (patch.done === true) {
      const target = tasks.find((t) => t.id === taskId);
      if (target && !target.done) {
        triggerCompletedPulse();
      }
    }
    await onUpdateTask(taskId, patch);
  };

  const shell = useMemo(() => getGbaShellPalette(noteSettings.shell), [noteSettings.shell]);
  const lcd = useMemo(() => getGbaLcdPalette(noteSettings.lcd), [noteSettings.lcd]);
  const marginClass = getPageMarginClass(pageMargin);

  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  const openTasks = useMemo(() => tasks.filter((t) => !t.done), [tasks]);
  const doneTasks = useMemo(() => tasks.filter((t) => t.done), [tasks]);

  const matchesSubject = (subjectId?: string) => {
    if (subjectFilter === 'all') return true;
    if (subjectFilter === 'general') return !subjectId;
    return subjectId === subjectFilter;
  };

  const subjectScopedAllTasks = useMemo(
    () => tasks.filter((t) => matchesSubject(t.subjectId)),
    [tasks, subjectFilter],
  );

  const subjectScopedOpenTasks = useMemo(
    () => openTasks.filter((t) => matchesSubject(t.subjectId)),
    [openTasks, subjectFilter],
  );

  const filteredOpenTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return subjectScopedOpenTasks.filter((t) => {
      if (q) {
        const hay = `${t.title} ${t.project ?? ''} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (taskFilterMode === 'high') {
        return t.priority === 'high';
      }
      if (taskFilterMode === 'due-soon') {
        if (!t.due) return false;
        return diffDays(today, t.due) <= 3;
      }
      return true;
    });
  }, [subjectScopedOpenTasks, taskSearch, taskFilterMode, today]);

  const filteredCompletedTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return doneTasks
      .filter((t) => matchesSubject(t.subjectId))
      .filter((t) => {
        if (!q) return true;
        const hay = `${t.title} ${t.project ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => (b.doneDate ?? '').localeCompare(a.doneDate ?? ''));
  }, [doneTasks, subjectFilter, taskSearch]);

  const boardScopedTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return subjectScopedAllTasks.filter((t) => {
      if (!q) return true;
      const hay = `${t.title} ${t.project ?? ''} ${t.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [subjectScopedAllTasks, taskSearch]);

  const buckets = useMemo(() => {
    const overdue: VaultTask[] = [];
    const todayList: VaultTask[] = [];
    const upcoming: VaultTask[] = [];
    const unscheduled: VaultTask[] = [];

    for (const t of filteredOpenTasks) {
      const b = classifyTaskBucket(t, today);
      if (b === 'overdue' || b === 'slipped') overdue.push(t);
      else if (b === 'today') todayList.push(t);
      else if (b === 'week' || b === 'later') upcoming.push(t);
      else unscheduled.push(t);
    }

    const byPriorityAndDate = (a: VaultTask, b: VaultTask) => {
      const pr = priorityRank(a.priority) - priorityRank(b.priority);
      if (pr !== 0) return pr;
      return (a.scheduled || a.due || '9999').localeCompare(b.scheduled || b.due || '9999');
    };

    overdue.sort(byPriorityAndDate);
    todayList.sort(byPriorityAndDate);
    upcoming.sort(byPriorityAndDate);
    unscheduled.sort(byPriorityAndDate);

    const allSorted = [...filteredOpenTasks].sort(byPriorityAndDate);

    return { overdue, today: todayList, upcoming, unscheduled, allSorted };
  }, [filteredOpenTasks, today]);

  const safeProjects = useMemo(
    () =>
      projects.map((p) => ({
        ...p,
        status: normalizeProjectStatus(p.status),
        priority: normalizeTaskPriority(p.priority),
      })),
    [projects],
  );

  const visibleProjects = useMemo(() => {
    const scoped = safeProjects.filter((p) => matchesSubject(p.subjectId));
    const statusFiltered =
      projectFilterStatus === 'all'
        ? scoped
        : scoped.filter((p) => p.status === projectFilterStatus);

    return [...statusFiltered].sort((a, b) => {
      if (projectSort === 'priority') {
        const pr = priorityRank(a.priority) - priorityRank(b.priority);
        if (pr !== 0) return pr;
        return (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99');
      }
      if (projectSort === 'activity') {
        return (b.updatedISO ?? '').localeCompare(a.updatedISO ?? '');
      }
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (a.status !== 'completed' && b.status === 'completed') return -1;
      return (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99');
    });
  }, [safeProjects, subjectFilter, projectFilterStatus, projectSort]);

  const overviewProjectsPreview = useMemo(() => {
    return safeProjects
      .filter((p) => matchesSubject(p.subjectId) && p.status !== 'completed')
      .sort((a, b) => {
        const pr = priorityRank(a.priority) - priorityRank(b.priority);
        if (pr !== 0) return pr;
        return (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99');
      })
      .slice(0, 3);
  }, [safeProjects, subjectFilter]);

  const activeProjectsCount = useMemo(
    () =>
      safeProjects.filter((p) => matchesSubject(p.subjectId) && p.status !== 'completed').length,
    [safeProjects, subjectFilter],
  );

  const dist = useMemo(
    () => computeTaskDistribution(subjectScopedAllTasks, today),
    [subjectScopedAllTasks, today],
  );

  const mood = useMemo(
    () => getTasksMascotMood(subjectScopedOpenTasks, today, noteSettings.dailyCapacity),
    [subjectScopedOpenTasks, today, noteSettings.dailyCapacity],
  );

  const focusQueue = useMemo(() => {
    const order: Record<TaskBucket, number> = {
      today: 0,
      overdue: 1,
      slipped: 2,
      week: 3,
      toplan: 4,
      later: 5,
      backlog: 6,
    };
    const skipSet = new Set(skippedIds);
    return subjectScopedOpenTasks
      .filter((t) => {
        const b = classifyTaskBucket(t, today);
        return b === 'today' || b === 'overdue' || b === 'slipped' || b === 'week';
      })
      .sort((a, b) => {
        const sk = (skipSet.has(a.id) ? 1 : 0) - (skipSet.has(b.id) ? 1 : 0);
        if (sk !== 0) return sk;
        const ba = classifyTaskBucket(a, today);
        const bb = classifyTaskBucket(b, today);
        if (order[ba] !== order[bb]) return order[ba] - order[bb];
        const pr = priorityRank(a.priority) - priorityRank(b.priority);
        if (pr !== 0) return pr;
        return (a.scheduled || a.due || '9999').localeCompare(b.scheduled || b.due || '9999');
      });
  }, [subjectScopedOpenTasks, skippedIds, today]);

  const activeDetailTask = detailTaskId
    ? tasks.find((t) => t.id === detailTaskId) ?? null
    : null;
  const activePlanTask = planOnlyTaskId
    ? tasks.find((t) => t.id === planOnlyTaskId) ?? null
    : null;
  const activeProject = activeProjectId
    ? safeProjects.find((p) => p.id === activeProjectId || p.path === activeProjectId) ?? null
    : null;

  const switchTab = (next: WorkbenchTab) => {
    if (next === activeTab) return;
    const curIdx = WORKBENCH_TABS.findIndex((t) => t.id === activeTab);
    const nextIdx = WORKBENCH_TABS.findIndex((t) => t.id === next);
    setTabSlideDir(nextIdx >= curIdx ? 1 : -1);
    setActiveTab(next);
  };

  const switchTasksCategory = (next: TasksCategoryTab) => {
    if (next === tasksCategory) return;
    const curIdx = TASK_CATEGORY_TABS.findIndex((c) => c.id === tasksCategory);
    const nextIdx = TASK_CATEGORY_TABS.findIndex((c) => c.id === next);
    setCatSlideDir(nextIdx >= curIdx ? 1 : -1);
    setTasksCategory(next);
  };

  const stepTasksCategory = (delta: 1 | -1) => {
    const curIdx = TASK_CATEGORY_TABS.findIndex((c) => c.id === tasksCategory);
    const nextIdx = (curIdx + delta + TASK_CATEGORY_TABS.length) % TASK_CATEGORY_TABS.length;
    setCatSlideDir(delta);
    setTasksCategory(TASK_CATEGORY_TABS[nextIdx].id);
  };

  const openCreator = (
    mode: CreateWorkbenchMode,
    preset?: {
      scheduled?: string;
      due?: string;
      subjectId?: string;
      project?: string;
      inProgress?: boolean;
    },
  ) => {
    setCreateMode(mode);
    setCreatePreset({
      ...(preset ?? {}),
      subjectId:
        preset?.subjectId ??
        (subjectFilter !== 'all' && subjectFilter !== 'general' ? subjectFilter : undefined),
    });
    setCreateOpen(true);
  };

  const taskCategoryCounts: Record<TasksCategoryTab, number> = {
    today: buckets.today.length,
    upcoming: buckets.upcoming.length,
    overdue: buckets.overdue.length,
    unscheduled: buckets.unscheduled.length,
    all: buckets.allSorted.length,
    completed: filteredCompletedTasks.length,
  };

  const activeCategoryItems = useMemo(() => {
    switch (tasksCategory) {
      case 'today':
        return buckets.today;
      case 'upcoming':
        return buckets.upcoming;
      case 'overdue':
        return buckets.overdue;
      case 'unscheduled':
        return buckets.unscheduled;
      case 'all':
        return buckets.allSorted;
      case 'completed':
        return filteredCompletedTasks;
    }
  }, [tasksCategory, buckets, filteredCompletedTasks]);

  const activeCategoryMeta = (() => {
    switch (tasksCategory) {
      case 'today':
        return {
          title: 'Today',
          icon: <Sun className="h-4 w-4" />,
          emptyText: 'Nothing scheduled or due today.',
          addPreset: { scheduled: today },
        };
      case 'upcoming':
        return {
          title: 'Upcoming',
          icon: <Calendar className="h-4 w-4" />,
          emptyText: 'No upcoming scheduled work orders.',
          addPreset: { scheduled: addDaysISO(today, 1) },
        };
      case 'overdue':
        return {
          title: 'Overdue & Missed',
          icon: <AlertTriangle className="h-4 w-4" />,
          emptyText: 'No overdue tasks. Desk is clear!',
          addPreset: undefined,
        };
      case 'unscheduled':
        return {
          title: 'Unscheduled Queue',
          icon: <Inbox className="h-4 w-4" />,
          emptyText: 'All open tasks have planned dates.',
          addPreset: { scheduled: '', due: '' },
        };
      case 'all':
        return {
          title: 'All Open Tasks',
          icon: <ListTodo className="h-4 w-4" />,
          emptyText: 'No open tasks match your filters.',
          addPreset: { scheduled: today },
        };
      case 'completed':
        return {
          title: 'Completed Archive',
          icon: <CheckCircle2 className="h-4 w-4" />,
          emptyText: 'No completed tasks match this view.',
          addPreset: undefined,
        };
    }
  })();

  return (
    <main
      className={`mx-auto w-full min-w-0 overflow-x-clip pb-32 pt-3 md:pt-4 lg:pt-5 ${marginClass}`}
    >
      <div className="space-y-4">
        {/* 1. Pwnagotchi-Inspired Hardware Console */}
        <TaskWorkbenchConsole
          today={today}
          shell={shell}
          lcd={lcd}
          noteSettings={noteSettings}
          mood={mood}
          dist={dist}
          todayCount={buckets.today.length}
          activeProjectsCount={activeProjectsCount}
          justCompletedPulse={justCompletedPulse}
          pageMargin={pageMargin}
          onBackToHub={onBackToHub}
          onOpenConsoleModal={(screen) => {
            setConsoleScreen(screen ?? 'all');
            setConsoleOpen(true);
          }}
          onOpenFocus={() => setFocusOpen(true)}
          onOpenNewEntry={() => openCreator('choose')}
          onUpdateNoteSettings={onUpdateNoteSettings}
          onChangePageMargin={onChangePageMargin}
        />

        {/* 2. Unified Workbench Mode, Subject Filter Toggle & "+ New" Bar */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Workbench Views"
              className="grid flex-1 min-w-[260px] grid-cols-4 gap-1 rounded-[18px] border-2 border-outline bg-paper p-1 shadow-[0_3px_0_0_var(--shadow-ink)]"
            >
              {WORKBENCH_TABS.map((tab) => {
                const active = activeTab === tab.id;
                const icon =
                  tab.id === 'overview' ? (
                    <LayoutGrid className="h-4 w-4 shrink-0" />
                  ) : tab.id === 'tasks' ? (
                    <ListTodo className="h-4 w-4 shrink-0" />
                  ) : tab.id === 'projects' ? (
                    <FolderKanban className="h-4 w-4 shrink-0" />
                  ) : (
                    <Columns3 className="h-4 w-4 shrink-0" />
                  );
                const badge =
                  tab.id === 'tasks'
                    ? subjectScopedOpenTasks.length
                    : tab.id === 'projects'
                      ? activeProjectsCount
                      : null;

                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    aria-label={tab.label}
                    title={tab.label}
                    type="button"
                    onClick={() => switchTab(tab.id)}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-foreground text-background shadow-sm'
                        : 'text-muted-foreground hover:bg-surface-card hover:text-foreground'
                    }`}
                  >
                    {icon}
                    <span className="hidden sm:inline">{tab.label}</span>
                    {badge !== null && (
                      <span
                        className={`hidden md:inline font-pixel text-[9px] tabular-nums ${
                          active ? 'opacity-75' : 'text-muted-foreground'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {(() => {
                const activeDeck =
                  subjectFilter !== 'all' ? deckById.get(subjectFilter) : undefined;
                return (
                  <button
                    type="button"
                    onClick={() => setShowSubjectsRail((v) => !v)}
                    aria-expanded={showSubjectsRail}
                    className={`press inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
                      activeDeck || showSubjectsRail
                        ? 'border-outline bg-teal-soft text-teal-deep shadow-[0_2px_0_0_var(--shadow-ink)]'
                        : 'border-outline bg-paper text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                    }`}
                  >
                    <Filter className="h-3.5 w-3.5 shrink-0" />
                    <span>{activeDeck ? activeDeck.code : 'Subjects'}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        showSubjectsRail ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                );
              })()}

              <button
                type="button"
                onClick={() => openCreator('choose')}
                className="keycap inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 border-outline bg-terra px-3.5 py-2 font-display text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" strokeWidth={2.8} />
                <span>New</span>
              </button>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {showSubjectsRail && (
              <motion.section
                aria-label="Filter workbench by subject"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.14 }}
                className="w-full min-w-0 rounded-2xl border-2 border-line bg-paper/85 p-2"
              >
                <div className="pa-scroll-shelf no-scrollbar flex items-stretch gap-2 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setSubjectFilter('all')}
                    className={`press flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-left cursor-pointer ${
                      subjectFilter === 'all'
                        ? 'border-outline bg-foreground text-background'
                        : 'border-line bg-surface-card text-foreground hover:border-outline'
                    }`}
                  >
                    <span className="font-display text-xs font-bold whitespace-nowrap">
                      All Subjects
                    </span>
                    <span className="font-pixel text-[10px] font-bold tabular-nums opacity-80">
                      {openTasks.length}
                    </span>
                  </button>

                  {decks.map((deck) => {
                    const count = openTasks.filter((t) => t.subjectId === deck.id).length;
                    const active = subjectFilter === deck.id;
                    const palette = getSubjectColorPalette(
                      normalizeSubjectColor(
                        deck.color,
                        deck.hue === 'terra' ? 'orange' : deck.hue,
                      ),
                    );

                    return (
                      <button
                        key={deck.id}
                        type="button"
                        onClick={() => setSubjectFilter(active ? 'all' : deck.id)}
                        className={`press flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-outline shadow-[0_2px_0_0_var(--shadow-ink)]'
                            : 'border-line bg-surface-card text-foreground hover:border-outline'
                        }`}
                        style={
                          active
                            ? { backgroundColor: palette.accentBg, color: palette.accentText }
                            : undefined
                        }
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-outline/30"
                          style={{
                            backgroundColor: active ? 'rgba(255,255,255,0.2)' : palette.softBg,
                            color: active
                              ? palette.accentText
                              : deck.iconColor || palette.softText,
                          }}
                        >
                          <DeckIcon name={deck.icon} className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-pixel text-[9.5px] font-bold whitespace-nowrap">
                          {deck.code}
                        </span>
                        <span className="font-display text-xs font-bold tabular-nums opacity-85">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        {/* 4. Active Workbench View */}
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'overview' && (
            <motion.div
              key="view-overview"
              initial={{ opacity: 0, x: tabSlideDir * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -tabSlideDir * 20 }}
              transition={{ duration: 0.16 }}
              className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start"
            >
              {/* Left Column: Needs Attention + Today's Tasks + Active Projects Preview */}
              <div className="min-w-0 space-y-4 lg:col-span-7">
                {buckets.overdue.length > 0 && (
                  <section
                    aria-label="Needs attention"
                    className="pa-card-frame flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] border-terra bg-terra-soft/45 px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-terra text-white">
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                      <div className="flex min-w-0 items-center gap-2">
                        <p className="font-display text-sm sm:text-base font-bold text-foreground">
                          Overdue
                        </p>
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md border border-outline bg-terra px-1.5 font-pixel text-[9px] font-bold text-white tabular-nums">
                          {buckets.overdue.length}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void onBulkScheduleTasks(
                            buckets.overdue.map((t) => t.id),
                            today,
                          )
                        }
                        className="press min-h-[38px] rounded-xl border-2 border-outline bg-surface-card px-3 py-1.5 text-xs font-bold text-foreground cursor-pointer whitespace-nowrap"
                      >
                        All → Today
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConsoleScreen('overdue');
                          setConsoleOpen(true);
                        }}
                        className="keycap min-h-[38px] rounded-xl border-2 border-outline bg-terra px-3 py-1.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </div>
                  </section>
                )}

                {/* Today's Tasks Section */}
                <section
                  aria-label="Today's Tasks"
                  className="pa-card-frame rounded-[22px] bg-paper p-3.5 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-outline bg-teal-soft text-teal-deep">
                        <Sun className="h-4 w-4" />
                      </span>
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-base sm:text-lg font-bold text-foreground leading-tight">
                          Today&apos;s Tasks
                        </h2>
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md border border-line bg-surface-card px-1.5 font-pixel text-[9px] font-bold text-muted-foreground tabular-nums">
                          {buckets.today.length}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label="View all tasks"
                      title="View all tasks"
                      onClick={() => {
                        setTasksCategory('all');
                        switchTab('tasks');
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-teal-deep hover:bg-teal-soft/45 cursor-pointer"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-2">
                    {buckets.today.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-background/60 px-4 py-6 text-center">
                        <p className="text-sm font-semibold text-muted-foreground">
                          Nothing scheduled or due today.
                        </p>
                        <button
                          type="button"
                          onClick={() => openCreator('task', { scheduled: today })}
                          className="keycap inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline bg-teal px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Task for Today</span>
                        </button>
                      </div>
                    ) : (
                      <AnimatePresence initial={false}>
                        {buckets.today.map((task) => (
                          <WorkOrderSlip
                            key={task.id}
                            task={task}
                            deck={task.subjectId ? deckById.get(task.subjectId) : undefined}
                            today={today}
                            onToggle={handleToggleTask}
                            onOpenPlan={setPlanOnlyTaskId}
                            onOpenDetail={setDetailTaskId}
                          />
                        ))}
                      </AnimatePresence>
                    )}
                  </div>
                </section>

                {/* Active Projects Preview */}
                <section
                  aria-label="Active Projects Preview"
                  className="pa-card-frame rounded-[22px] bg-paper p-3.5 sm:p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-outline bg-terra-soft text-terra-deep">
                        <FolderKanban className="h-4 w-4" />
                      </span>
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-base sm:text-lg font-bold text-foreground leading-tight">
                          Active Projects
                        </h2>
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md border border-line bg-surface-card px-1.5 font-pixel text-[9px] font-bold text-muted-foreground tabular-nums">
                          {activeProjectsCount}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => switchTab('projects')}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold text-teal-deep hover:bg-teal-soft/45 cursor-pointer whitespace-nowrap"
                    >
                      <span>View all</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {overviewProjectsPreview.length === 0 ? (
                    <div className="mt-3 rounded-2xl border-2 border-dashed border-line bg-background/60 px-4 py-5 text-center text-xs font-semibold text-muted-foreground">
                      No active projects right now.
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      {overviewProjectsPreview.map((proj) => (
                        <ProjectFolderCard
                          key={proj.id}
                          project={proj}
                          deck={proj.subjectId ? deckById.get(proj.subjectId) : undefined}
                          allTasks={tasks}
                          today={today}
                          onOpenWorkspace={setActiveProjectId}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right Column: Integrated Sliding Calendar */}
              <div className="min-w-0 lg:col-span-5">
                <TaskPlanningBoard
                  today={today}
                  tasks={subjectScopedOpenTasks}
                  allTasks={tasks}
                  projects={safeProjects.filter((p) => matchesSubject(p.subjectId))}
                  decks={decks}
                  dailyCapacity={noteSettings.dailyCapacity}
                  selectedDay={selectedDay}
                  onSelectDay={setSelectedDay}
                  onToggleTask={handleToggleTask}
                  onOpenTaskPlan={setPlanOnlyTaskId}
                  onOpenTaskDetail={setDetailTaskId}
                  onOpenProjectWorkspace={setActiveProjectId}
                  onQuickAddForDay={(dayISO) => openCreator('task', { scheduled: dayISO })}
                />
              </div>
            </motion.div>
          )}

          {activeTab === 'tasks' && (
            <motion.section
              key="view-tasks"
              aria-label="Tasks View"
              initial={{ opacity: 0, x: tabSlideDir * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -tabSlideDir * 20 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              {/* Sliding Category Tab Rail */}
              <div className="pa-scroll-shelf no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                {TASK_CATEGORY_TABS.map((cat) => {
                  const active = tasksCategory === cat.id;
                  const count = taskCategoryCounts[cat.id];
                  const isAlert = cat.id === 'overdue' && count > 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => switchTasksCategory(cat.id)}
                      className={`press inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                        active
                          ? isAlert
                            ? 'border-outline bg-terra text-white'
                            : 'border-outline bg-foreground text-background'
                          : isAlert
                            ? 'border-terra/60 bg-terra-soft/45 text-terra-deep hover:border-outline'
                            : 'border-line bg-paper text-muted-foreground hover:border-outline hover:text-foreground'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span className="font-pixel text-[9px] tabular-nums opacity-85">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Swipeable Task Category Panel */}
              <div
                className="pa-card-frame overflow-hidden rounded-[22px] bg-paper p-3.5 sm:p-4"
                onTouchStart={(e) => {
                  const t = e.changedTouches[0];
                  tasksSwipeRef.current = { x: t.clientX, y: t.clientY };
                }}
                onTouchEnd={(e) => {
                  if (!tasksSwipeRef.current) return;
                  const t = e.changedTouches[0];
                  const dx = t.clientX - tasksSwipeRef.current.x;
                  const dy = t.clientY - tasksSwipeRef.current.y;
                  tasksSwipeRef.current = null;
                  if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                    stepTasksCategory(dx < 0 ? 1 : -1);
                  }
                }}
              >
                <div className="space-y-3 pb-3 border-b-2 border-line">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 ${
                          tasksCategory === 'overdue' && activeCategoryItems.length > 0
                            ? 'border-outline bg-terra-soft text-terra-deep'
                            : 'border-line bg-surface-card text-foreground'
                        }`}
                      >
                        {activeCategoryMeta.icon}
                      </span>
                      <div>
                        <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                          {activeCategoryMeta.title}
                        </h2>
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {activeCategoryItems.length} item
                          {activeCategoryItems.length === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {tasksCategory === 'overdue' &&
                        activeCategoryItems.length > 0 &&
                        [
                          { label: 'Today', dateISO: today },
                          { label: 'Tomorrow', dateISO: addDaysISO(today, 1) },
                          { label: 'Next week', dateISO: getNextMondayISO(today) },
                        ].map((act) => (
                          <button
                            key={act.label}
                            type="button"
                            onClick={() =>
                              void onBulkScheduleTasks(
                                activeCategoryItems.map((i) => i.id),
                                act.dateISO,
                              )
                            }
                            className="press min-h-[38px] rounded-xl border-2 border-line bg-surface-card px-2.5 py-1 text-xs font-bold text-foreground hover:border-outline cursor-pointer whitespace-nowrap"
                          >
                            All → {act.label}
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Integrated Search & Quick Priority Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="search"
                        value={taskSearch}
                        onChange={(e) => setTaskSearch(e.target.value)}
                        placeholder="Search tasks, projects, or #tags..."
                        className="h-10 w-full rounded-xl border-2 border-line bg-surface-card pl-9 pr-3 text-xs sm:text-sm font-semibold text-foreground placeholder:text-muted-foreground focus:border-outline focus:outline-none"
                      />
                    </div>

                    {tasksCategory !== 'completed' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'high', label: 'High' },
                            { id: 'due-soon', label: 'Due Soon' },
                          ] as const
                        ).map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setTaskFilterMode(chip.id)}
                            className={`min-h-[40px] rounded-xl border-2 px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                              taskFilterMode === chip.id
                                ? 'border-outline bg-foreground text-background'
                                : 'border-line bg-surface-card text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={tasksCategory}
                    initial={{ opacity: 0, x: catSlideDir * 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -catSlideDir * 24 }}
                    transition={{ duration: 0.16 }}
                    className="mt-3 space-y-2"
                  >
                    {activeCategoryItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-background/60 px-4 py-8 text-center">
                        <p className="text-sm font-semibold text-muted-foreground">
                          {activeCategoryMeta.emptyText}
                        </p>
                        {activeCategoryMeta.addPreset && (
                          <button
                            type="button"
                            onClick={() => openCreator('task', activeCategoryMeta.addPreset)}
                            className="keycap inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline bg-teal-soft px-3.5 py-1.5 text-xs font-bold text-teal-deep cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add Task</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      activeCategoryItems.map((task) => (
                        <WorkOrderSlip
                          key={task.id}
                          task={task}
                          deck={task.subjectId ? deckById.get(task.subjectId) : undefined}
                          today={today}
                          onToggle={handleToggleTask}
                          onOpenPlan={setPlanOnlyTaskId}
                          onOpenDetail={setDetailTaskId}
                        />
                      ))
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.section>
          )}

          {activeTab === 'projects' && (
            <motion.section
              key="view-projects"
              aria-label="Project Files"
              initial={{ opacity: 0, x: tabSlideDir * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -tabSlideDir * 20 }}
              transition={{ duration: 0.16 }}
              className="pa-card-frame rounded-[24px] bg-paper p-3.5 sm:p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-terra-soft text-terra-deep">
                    <FolderKanban className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-foreground leading-tight">
                      Project Files
                    </h2>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Dossiers with live auto-calculated subtask progress
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Sort projects"
                    value={projectSort}
                    onChange={(e) => setProjectSort(e.target.value as ProjectSortMode)}
                    className="h-10 rounded-xl border-2 border-line bg-surface-card px-2.5 text-xs font-bold text-foreground cursor-pointer"
                  >
                    <option value="deadline">Sort: Deadline</option>
                    <option value="priority">Sort: Priority</option>
                    <option value="activity">Sort: Activity</option>
                  </select>

                  {onCreateProject && (
                    <button
                      type="button"
                      onClick={() => openCreator('project')}
                      className="keycap inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-outline bg-teal px-3.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.8} />
                      <span>New Project</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Projects' },
                    { id: 'ongoing', label: PROJECT_STATUS_META.ongoing.label },
                    { id: 'not-started', label: PROJECT_STATUS_META['not-started'].label },
                    { id: 'on-hold', label: PROJECT_STATUS_META['on-hold'].label },
                    { id: 'completed', label: PROJECT_STATUS_META.completed.label },
                  ] as const
                ).map((st) => {
                  const active = projectFilterStatus === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setProjectFilterStatus(st.id)}
                      className={`min-h-[38px] rounded-xl border-2 px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-outline bg-foreground text-background'
                          : 'border-line bg-surface-card text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              {visibleProjects.length === 0 ? (
                <div className="mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-background/60 px-4 py-8 text-center">
                  <p className="text-sm font-semibold text-muted-foreground">
                    No project files match this filter.
                  </p>
                  {onCreateProject && (
                    <button
                      type="button"
                      onClick={() => openCreator('project')}
                      className="keycap inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline bg-teal px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Create Project Note</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleProjects.map((proj) => (
                    <ProjectFolderCard
                      key={proj.id}
                      project={proj}
                      deck={proj.subjectId ? deckById.get(proj.subjectId) : undefined}
                      allTasks={tasks}
                      today={today}
                      onOpenWorkspace={setActiveProjectId}
                    />
                  ))}
                </div>
              )}
            </motion.section>
          )}

          {activeTab === 'board' && (
            <motion.div
              key="view-board"
              initial={{ opacity: 0, x: tabSlideDir * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -tabSlideDir * 20 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              <div className="pa-card-frame flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] bg-paper p-3">
                <div className="flex items-center gap-2">
                  <Columns3 className="h-4.5 w-4.5 text-teal-deep" />
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-foreground leading-tight">
                      Workflow Board
                    </h2>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Drag cards or tap status buttons to move between stages
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="search"
                      value={taskSearch}
                      onChange={(e) => setTaskSearch(e.target.value)}
                      placeholder="Filter board..."
                      className="h-9 w-40 sm:w-48 rounded-xl border-2 border-line bg-surface-card pl-8 pr-2.5 text-xs font-semibold text-foreground placeholder:text-muted-foreground focus:border-outline focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreator('task', { scheduled: today })}
                    className="keycap inline-flex h-9 items-center gap-1.5 rounded-xl border-2 border-outline bg-teal px-3 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Task</span>
                  </button>
                </div>
              </div>

              <TaskBoardView
                tasks={boardScopedTasks}
                decks={decks}
                today={today}
                onUpdateTask={handleUpdateTask}
                onOpenDetail={setDetailTaskId}
                onQuickAdd={(col) =>
                  openCreator(
                    'task',
                    col === 'in-progress'
                      ? { scheduled: today, inProgress: true }
                      : { scheduled: today },
                  )
                }
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Console Command Window + Workbench Pop-Ups */}
      <TaskConsoleModal
        open={consoleOpen}
        initialScreen={consoleScreen}
        tasks={tasks}
        decks={decks}
        today={today}
        shell={shell}
        lcd={lcd}
        scanlines={noteSettings.scanlines}
        onClose={() => setConsoleOpen(false)}
        onToggleTask={handleToggleTask}
        onBulkScheduleTasks={onBulkScheduleTasks}
        onOpenTaskPlan={(taskId) => {
          setConsoleOpen(false);
          setPlanOnlyTaskId(taskId);
        }}
        onOpenTaskDetail={(taskId) => {
          setConsoleOpen(false);
          setDetailTaskId(taskId);
        }}
        onOpenNewEntry={() => openCreator('choose')}
      />

      <TaskPlanModal
        task={activePlanTask}
        today={today}
        onClose={() => setPlanOnlyTaskId(null)}
        onUpdateTask={handleUpdateTask}
      />

      <TaskDetailModal
        task={activeDetailTask}
        decks={decks}
        projects={safeProjects}
        today={today}
        onClose={() => setDetailTaskId(null)}
        onToggleTask={handleToggleTask}
        onUpdateTask={handleUpdateTask}
        onOpenNote={onOpenNote}
      />

      <WorkbenchCreateModal
        open={createOpen}
        initialMode={createMode}
        preset={createPreset}
        decks={decks}
        projects={safeProjects}
        today={today}
        smartAdd={noteSettings.smartAdd}
        onClose={() => setCreateOpen(false)}
        onCreateTask={onCreateTask}
        onCreateProject={onCreateProject}
      />

      <ProjectDossierModal
        project={activeProject}
        decks={decks}
        allTasks={tasks}
        today={today}
        onClose={() => setActiveProjectId(null)}
        onUpdateProject={onUpdateProject}
        onAddSubtask={onAddProjectSubtask}
        onToggleTask={handleToggleTask}
        onOpenTaskPlan={setPlanOnlyTaskId}
        onOpenTaskDetail={setDetailTaskId}
        onOpenNote={onOpenNote}
      />

      <FocusDeckModal
        open={focusOpen}
        focusQueue={focusQueue}
        decks={decks}
        today={today}
        onClose={() => setFocusOpen(false)}
        onToggleTask={handleToggleTask}
        onUpdateTask={handleUpdateTask}
        onSkipTask={(taskId) => setSkippedIds((prev) => [...prev, taskId])}
      />
    </main>
  );
};
