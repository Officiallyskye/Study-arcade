import React from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  FolderKanban,
  Play,
} from 'lucide-react';
import {
  ArcadeProject,
  ProjectStatus,
  SubjectDeck,
  TaskPriority,
  VaultTask,
  diffDays,
  formatShortDate,
} from '@/src/lib/arcade';
import {
  getSubjectColorPalette,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import {
  PROJECT_STATUS_META,
  getProjectProgress,
  normalizeProjectStatus,
  normalizeTaskPriority,
} from '@/src/lib/tasks-hub';

export function formatMonthDayParts(dateISO: string): { mon: string; day: string; weekday: string } {
  const d = new Date(`${dateISO}T00:00:00`);
  return {
    mon: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(d.getDate()),
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
  };
}

export function getPriorityAccentColor(priority?: TaskPriority): string | undefined {
  if (priority === 'high') return '#D65D2E';
  if (priority === 'medium') return '#D9922A';
  if (priority === 'low') return '#2FA4A0';
  return undefined;
}

export function getStatusColor(status: ProjectStatus): { bg: string; text: string } {
  if (status === 'ongoing') return { bg: 'var(--teal-soft)', text: 'var(--teal-deep)' };
  if (status === 'on-hold') return { bg: 'var(--terra-soft)', text: 'var(--terra-deep)' };
  if (status === 'completed') return { bg: 'var(--green-soft)', text: 'var(--green-deep)' };
  return { bg: 'var(--paper)', text: 'var(--muted-foreground)' };
}

interface WorkOrderSlipProps {
  task: VaultTask;
  deck?: SubjectDeck;
  today: string;
  compact?: boolean;
  hideProject?: boolean;
  onToggle: (taskId: string) => void | Promise<void>;
  onOpenPlan: (taskId: string) => void;
  onOpenDetail: (taskId: string) => void;
}

export const WorkOrderSlip: React.FC<WorkOrderSlipProps> = ({
  task,
  deck,
  today,
  compact = false,
  hideProject: _hideProject = false,
  onToggle,
  onOpenPlan,
  onOpenDetail,
}) => {
  void _hideProject;
  const deckPalette = deck
    ? getSubjectColorPalette(
        normalizeSubjectColor(deck.color, deck.hue === 'terra' ? 'orange' : deck.hue),
      )
    : null;
  const schedParts = task.scheduled ? formatMonthDayParts(task.scheduled) : null;
  const dueDelta = task.due ? diffDays(today, task.due) : null;
  const isOverdueDue = !task.done && dueDelta !== null && dueDelta < 0;
  const isDueSoon = !task.done && dueDelta !== null && dueDelta >= 0 && dueDelta <= 2;
  const isInProgress = !task.done && Boolean(task.inProgress);
  const taskPriority = normalizeTaskPriority(task.priority);
  const prioColor = getPriorityAccentColor(taskPriority);

  const metaParts: Array<{ text: string; tone?: 'late' | 'soon' | 'prio' | 'active' | 'normal' }> = [];
  if (deck) metaParts.push({ text: deck.code });
  if (task.due) {
    const label = task.done
      ? formatShortDate(task.due)
      : dueDelta === 0
        ? 'Today'
        : dueDelta === 1
          ? 'Tmrw'
          : isOverdueDue
            ? `Late · ${formatShortDate(task.due)}`
            : formatShortDate(task.due);
    metaParts.push({
      text: label,
      tone: isOverdueDue ? 'late' : isDueSoon ? 'soon' : 'normal',
    });
  } else if (task.done && task.doneDate) {
    metaParts.push({ text: formatShortDate(task.doneDate) });
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16, transition: { duration: 0.14 } }}
      transition={{ duration: 0.16 }}
      className={`group relative flex items-center gap-2.5 overflow-hidden rounded-xl border-2 transition-colors ${
        task.done
          ? 'border-line/70 bg-surface-card opacity-75'
          : isOverdueDue
            ? 'border-terra/60 bg-surface-card hover:border-outline'
            : isInProgress
              ? 'border-teal/65 bg-teal-soft/15 hover:border-outline'
              : 'border-line bg-surface-card hover:border-outline'
      } ${compact ? 'px-2 py-1.5' : 'px-2.5 py-2'}`}
    >
      {/* Priority Edge Notch on Work-Order Slip */}
      <span
        aria-hidden="true"
        className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full"
        style={{ backgroundColor: prioColor ?? 'transparent' }}
      />

      {/* Left Day Plan Keycap */}
      {!task.done && (
        <button
          type="button"
          onClick={() => onOpenPlan(task.id)}
          aria-label={task.scheduled ? `Reschedule ${task.title}` : `Plan ${task.title}`}
          className={`press ml-0.5 flex shrink-0 flex-col items-center justify-center rounded-xl border-2 text-center cursor-pointer tabular-nums ${
            compact ? 'h-10 w-10' : 'h-11 w-11'
          } ${
            schedParts
              ? task.scheduled! < today
                ? 'border-terra bg-terra-soft text-terra-deep'
                : task.scheduled === today
                  ? 'border-outline bg-teal text-white shadow-[0_2px_0_0_var(--shadow-ink)]'
                  : 'border-outline/30 bg-paper text-foreground'
              : 'border-dashed border-line bg-background text-muted-foreground hover:border-outline hover:text-foreground'
          }`}
        >
          {schedParts ? (
            <>
              <span className="text-[8px] font-bold leading-none tracking-wider">
                {schedParts.mon}
              </span>
              <span className="font-display text-sm font-bold leading-tight">
                {schedParts.day}
              </span>
            </>
          ) : (
            <span className="font-pixel text-[8px] font-bold leading-none">Plan</span>
          )}
        </button>
      )}

      {/* Subject-Tinted Check Key */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.86 }}
        onClick={() => void onToggle(task.id)}
        aria-label={task.done ? `Reopen ${task.title}` : `Complete ${task.title}`}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-outline bg-paper transition-colors cursor-pointer ${
          task.done ? 'ml-1' : ''
        }`}
        style={
          deckPalette
            ? {
                borderColor: deckPalette.swatch,
                backgroundColor: task.done ? deckPalette.swatch : undefined,
                color: task.done ? deckPalette.accentText : deckPalette.swatch,
              }
            : task.done
              ? {
                  backgroundColor: 'var(--teal)',
                  color: '#FFFFFF',
                }
              : isInProgress
                ? {
                    borderColor: 'var(--teal-deep)',
                    color: 'var(--teal-deep)',
                  }
                : undefined
        }
      >
        {isInProgress ? (
          <Play className="h-3.5 w-3.5 fill-current" />
        ) : (
          <Check
            className={`h-4 w-4 ${task.done ? 'opacity-100' : 'opacity-25 hover:opacity-75'}`}
            strokeWidth={3}
          />
        )}
      </motion.button>

      {/* Title & Unboxed Technical Metadata */}
      <button
        type="button"
        onClick={() => onOpenDetail(task.id)}
        className="min-w-0 flex-1 py-0.5 text-left cursor-pointer"
      >
        <p
          className={`truncate text-sm sm:text-[15px] font-semibold leading-snug ${
            task.done ? 'line-through text-muted-foreground' : 'text-foreground'
          }`}
        >
          {task.title}
        </p>
        {metaParts.length > 0 && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-muted-foreground">
            {metaParts.map((part, i) => (
              <React.Fragment key={`${part.text}-${i}`}>
                {i > 0 && <span aria-hidden="true">·</span>}
                <span
                  className={
                    part.tone === 'late'
                      ? 'font-semibold text-terra-deep'
                      : part.tone === 'active'
                        ? 'font-semibold text-teal-deep'
                        : part.tone === 'soon' || part.tone === 'prio'
                          ? 'font-semibold text-foreground'
                          : ''
                  }
                >
                  {part.text}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}
      </button>

      <button
        type="button"
        onClick={() => onOpenDetail(task.id)}
        aria-label={`Inspect ${task.title}`}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-paper hover:text-foreground cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </motion.div>
  );
};

interface ProjectFolderCardProps {
  project: ArcadeProject;
  deck?: SubjectDeck;
  allTasks: VaultTask[];
  today: string;
  onOpenWorkspace: (projectId: string) => void;
}

export const ProjectFolderCard: React.FC<ProjectFolderCardProps> = ({
  project,
  deck,
  allTasks,
  today,
  onOpenWorkspace,
}) => {
  const palette = deck
    ? getSubjectColorPalette(
        normalizeSubjectColor(deck.color, deck.hue === 'terra' ? 'orange' : deck.hue),
      )
    : null;
  const progress = getProjectProgress(project, allTasks);
  const safeStatus = normalizeProjectStatus(project.status);
  const dueDelta = project.due ? diffDays(today, project.due) : null;
  const isOverdue = safeStatus !== 'completed' && dueDelta !== null && dueDelta < 0;
  const isSoon = safeStatus !== 'completed' && dueDelta !== null && dueDelta >= 0 && dueDelta <= 5;
  const statusInfo = PROJECT_STATUS_META[safeStatus];
  const statusColor = getStatusColor(safeStatus);
  const tabLabel = deck?.code || project.category || 'PROJECT';
  const segTotal = 8;
  const segFilled = Math.round((progress.percent / 100) * segTotal);

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      onClick={() => onOpenWorkspace(project.id)}
      className="group relative w-full text-left cursor-pointer focus:outline-none"
    >
      {/* Protruding Top Folder Tab */}
      <div className="flex items-end justify-between px-1">
        <div
          className="inline-flex max-w-[68%] items-center gap-1.5 rounded-t-xl border-2 border-b-0 border-outline px-3 py-1"
          style={{
            backgroundColor: palette ? palette.accentBg : 'var(--foreground)',
            color: palette ? palette.accentText : 'var(--background)',
          }}
        >
          <FolderKanban className="h-3 w-3 shrink-0" />
          <span className="font-pixel truncate text-[9px] font-bold tracking-wider">
            {tabLabel}
          </span>
        </div>

        <span
          className="mb-0.5 font-pixel text-[9px] font-bold tracking-wider"
          style={{ color: statusColor.text }}
        >
          {statusInfo.shortLabel.toUpperCase()}
        </span>
      </div>

      {/* Manila / Dossier Folder Body */}
      <div
        className={`pa-card-frame relative overflow-hidden rounded-b-[20px] rounded-tr-[20px] rounded-tl-none p-3.5 transition-colors ${
          safeStatus === 'completed' ? 'bg-paper/75 opacity-85' : 'bg-surface-card'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-display truncate text-base sm:text-[17px] font-bold text-foreground leading-snug group-hover:text-teal-deep transition-colors">
              {project.name}
            </h3>

            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-muted-foreground">
              {project.due ? (
                <span
                  className={
                    isOverdue
                      ? 'inline-flex items-center gap-1 font-bold text-terra-deep'
                      : isSoon
                        ? 'inline-flex items-center gap-1 font-bold text-foreground'
                        : 'inline-flex items-center gap-1'
                  }
                >
                  {isOverdue && <AlertTriangle className="h-3 w-3" />}
                  {dueDelta === 0
                    ? 'Due today'
                    : isOverdue
                      ? `Late ${Math.abs(dueDelta!)}d`
                      : `Due ${formatShortDate(project.due)}`}
                </span>
              ) : (
                <span>No deadline</span>
              )}
            </div>
          </div>

          <span className="font-display shrink-0 text-sm font-bold tabular-nums text-foreground">
            {progress.percent}%
          </span>
        </div>

        {/* Segmented Subtask Progress Gauge */}
        <div className="mt-3 flex items-center gap-2">
          <div
            className="grid flex-1 grid-cols-8 gap-1 rounded-lg border border-line bg-paper p-1"
            aria-label={`${progress.done} of ${progress.total} subtasks complete`}
          >
            {Array.from({ length: segTotal }).map((_, i) => (
              <span
                key={i}
                className="h-2 rounded-[3px] transition-colors"
                style={{
                  backgroundColor:
                    i < segFilled
                      ? palette
                        ? palette.swatch
                        : 'var(--teal)'
                      : 'var(--line)',
                }}
              />
            ))}
          </div>
          <span className="font-pixel shrink-0 text-[9px] font-bold text-muted-foreground tabular-nums">
            {progress.done}/{progress.total}
          </span>
        </div>
      </div>
    </motion.button>
  );
};
