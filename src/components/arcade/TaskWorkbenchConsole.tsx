import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  ListTodo,
  Monitor,
  Palette,
  Plus,
  Search,
  SlidersHorizontal,
  Target,
  X,
} from 'lucide-react';
import {
  SubjectDeck,
  VaultTask,
  addDaysISO,
  diffDays,
} from '@/src/lib/arcade';
import { PAGE_MARGIN_OPTIONS, PageMarginPreset } from '@/src/lib/hero-modules';
import {
  GBA_LCD_PRESETS,
  GBA_SHELL_PRESETS,
  GbaLcdPalette,
  GbaLcdTintId,
  GbaShellId,
  GbaShellPalette,
} from '@/src/lib/subject-note';
import {
  TaskMetaPatch,
  TasksHubNoteSettings,
  TasksMascotMood,
  classifyTaskBucket,
  getGreetingForHour,
  getNextMondayISO,
  priorityRank,
} from '@/src/lib/tasks-hub';
import { WorkOrderSlip } from './TaskWorkbenchCards';

export type ConsoleDeckScreen = 'all' | 'overdue' | 'unscheduled' | 'completed';

const CONSOLE_SCREENS: Array<{ id: ConsoleDeckScreen; label: string }> = [
  { id: 'all', label: 'All Tasks' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'unscheduled', label: 'Unscheduled' },
  { id: 'completed', label: 'Completed' },
];

const QUICK_SHELL_IDS: GbaShellId[] = [
  'teal',
  'orange',
  'cream',
  'butter',
  'jade',
  'glacier',
  'indigo',
  'sakura',
  'midnight',
  'charcoal',
];

function formatEinkDate(todayISO: string): string {
  const d = new Date(`${todayISO}T00:00:00`);
  return d
    .toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
    .toUpperCase();
}

function getAsciiCompanion(
  mood: TasksMascotMood,
  opts: { justCompleted: boolean; blinking: boolean; totalOpen: number; overdue: number },
): { face: string; status: string; channel: string } {
  if (opts.justCompleted) {
    return { face: '( ^ ‿ ^ )', status: 'Task cleared!', channel: 'DONE!' };
  }
  if (opts.blinking) {
    return { face: '( - ᴥ - )', status: 'Watching queue', channel: 'SYNC' };
  }
  if (opts.totalOpen === 0) {
    return { face: '( ˘ ᴥ ˘ )', status: 'Clear desk', channel: 'IDLE' };
  }
  if (mood === 'worried' || opts.overdue > 0) {
    return {
      face: '( •̀ ︵ •́ )',
      status: `${opts.overdue} need attention`,
      channel: 'ALERT',
    };
  }
  if (mood === 'busy') {
    return { face: '( ⊙ _ ⊙ )', status: 'Full capacity', channel: 'BUSY' };
  }
  if (mood === 'calm') {
    return { face: '( • ᴥ • )', status: 'Steady pace', channel: 'FOCUS' };
  }
  return { face: '( • ‿ • )', status: 'Ready for work', channel: 'READY' };
}

export interface TaskDistributionCounts {
  completed: number;
  pending: number;
  overdue: number;
  unscheduled: number;
  total: number;
}

export function computeTaskDistribution(
  allTasks: VaultTask[],
  todayISO: string,
): TaskDistributionCounts {
  let completed = 0;
  let pending = 0;
  let overdue = 0;
  let unscheduled = 0;

  for (const t of allTasks) {
    if (t.done) {
      completed++;
      continue;
    }
    const b = classifyTaskBucket(t, todayISO);
    if (b === 'overdue' || b === 'slipped') overdue++;
    else if (b === 'backlog') unscheduled++;
    else pending++;
  }

  return {
    completed,
    pending,
    overdue,
    unscheduled,
    total: allTasks.length,
  };
}

const CircularDistributionRing: React.FC<{
  dist: TaskDistributionCounts;
  lcd: GbaLcdPalette;
}> = ({ dist, lcd }) => {
  const size = 86;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const total = Math.max(1, dist.total);
  const donePct = Math.round((dist.completed / total) * 100);

  const segments = [
    { key: 'completed', value: dist.completed, color: '#2FA4A0', label: 'Done' },
    { key: 'pending', value: dist.pending, color: '#D9922A', label: 'Active' },
    { key: 'overdue', value: dist.overdue, color: '#D65D2E', label: 'Late' },
    { key: 'unscheduled', value: dist.unscheduled, color: lcd.mutedInk, label: 'Queue' },
  ];

  let acc = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((seg) => {
      const len = (seg.value / total) * circ;
      const dashArray = `${Math.max(0, len - 2)} ${circ}`;
      const dashOffset = -acc;
      acc += len;
      return { ...seg, dashArray, dashOffset };
    });

  return (
    <div className="flex items-center gap-3">
      <div className="relative h-[86px] w-[86px] shrink-0">
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={lcd.barTrack}
            strokeWidth={stroke}
          />
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={arc.color}
              strokeWidth={stroke}
              strokeDasharray={arc.dashArray}
              strokeDashoffset={arc.dashOffset}
              strokeLinecap="butt"
              className="transition-[stroke-dasharray,stroke-dashoffset] duration-300"
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-base font-bold leading-none tabular-nums">
            {donePct}%
          </span>
          <span
            className="font-pixel mt-0.5 text-[7px] font-bold tracking-wider"
            style={{ color: lcd.mutedInk }}
          >
            DONE
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-bold">
        {segments.map((seg) => (
          <div key={seg.key} className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="h-2 w-2 shrink-0 rounded-[2px] border border-black/25"
              style={{ backgroundColor: seg.color }}
              aria-hidden="true"
            />
            <span style={{ color: lcd.mutedInk }}>{seg.label}</span>
            <span className="tabular-nums">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface TaskWorkbenchConsoleProps {
  today: string;
  shell: GbaShellPalette;
  lcd: GbaLcdPalette;
  noteSettings: TasksHubNoteSettings;
  mood: TasksMascotMood;
  dist: TaskDistributionCounts;
  todayCount: number;
  activeProjectsCount: number;
  justCompletedPulse?: boolean;
  pageMargin?: PageMarginPreset;
  onBackToHub?: () => void;
  onOpenConsoleModal: (initialScreen?: ConsoleDeckScreen) => void;
  onOpenFocus: () => void;
  onOpenNewEntry: () => void;
  onUpdateNoteSettings: (patch: Partial<TasksHubNoteSettings>) => void | Promise<void>;
  onChangePageMargin?: (preset: PageMarginPreset) => void;
}

export const TaskWorkbenchConsole: React.FC<TaskWorkbenchConsoleProps> = ({
  today,
  shell,
  lcd,
  noteSettings,
  mood,
  dist,
  todayCount,
  activeProjectsCount,
  justCompletedPulse = false,
  pageMargin = 'balanced',
  onBackToHub,
  onOpenConsoleModal,
  onOpenFocus,
  onOpenNewEntry: _onOpenNewEntry,
  onUpdateNoteSettings,
  onChangePageMargin,
}) => {
  void _onOpenNewEntry;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAllShells, setShowAllShells] = useState(false);
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!noteSettings.showMascot) return;
    const id = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), 180);
    }, 5200);
    return () => window.clearInterval(id);
  }, [noteSettings.showMascot]);

  const companion = getAsciiCompanion(mood, {
    justCompleted: justCompletedPulse,
    blinking,
    totalOpen: dist.pending + dist.overdue + dist.unscheduled,
    overdue: dist.overdue,
  });

  const visibleShellPresets = showAllShells
    ? GBA_SHELL_PRESETS
    : GBA_SHELL_PRESETS.filter((p) => QUICK_SHELL_IDS.includes(p.id));

  return (
    <section
      aria-label="Operations Workbench Console"
      className="relative overflow-hidden rounded-[26px] border-[3px] border-outline p-3 sm:p-3.5 shadow-[0_6px_0_0_var(--shadow-ink)]"
      style={{
        background: shell.bodyGradient,
        color: shell.textColor,
      }}
    >
      {/* Top Hardware Control Rail */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="keycap inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline bg-paper px-3 py-1 text-xs font-bold text-foreground cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Hub</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenConsoleModal('all')}
            className="keycap inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline bg-paper px-3 py-1 text-xs font-bold text-foreground cursor-pointer whitespace-nowrap shrink-0"
          >
            <Monitor className="h-3.5 w-3.5 text-teal-deep" />
            <span>Console</span>
          </button>

          <button
            type="button"
            onClick={onOpenFocus}
            className="keycap inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline px-3 py-1 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: shell.buttonAccent,
              color: '#231F1C',
            }}
          >
            <Target className="h-3.5 w-3.5" />
            <span>Do Next</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
            aria-label="Console settings"
            className={`keycap inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border-2 border-outline px-2.5 py-1 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              settingsOpen ? 'bg-foreground text-background' : 'bg-paper text-foreground'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Pwnagotchi-Inspired Recessed Hardware Bezel & E-ink / LCD Screen */}
      <div
        className="rounded-[20px] border-[3px] border-outline p-2 sm:p-2.5"
        style={{ backgroundColor: shell.bezelBg }}
      >
        <div
          className={`relative overflow-hidden rounded-[14px] border-2 border-black/45 ${
            noteSettings.scanlines ? 'lcd-screen' : 'lcd-screen lcd-no-scanlines'
          }`}
          style={{
            background: lcd.bg,
            color: lcd.ink,
          }}
        >
          {/* E-ink Top Bar */}
          <div
            className="relative z-10 flex items-center justify-between gap-2 border-b-2 px-3 py-1.5"
            style={{ borderColor: `${lcd.ink}30` }}
          >
            <span className="font-pixel text-[9px] font-bold tracking-wider">
              {formatEinkDate(today)} · {companion.channel}
            </span>
          </div>

          {/* Main E-ink Screen Split: ASCII Companion + Greeting & Circular Ring */}
          <div className="relative z-10 flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              {noteSettings.showMascot && (
                <button
                  type="button"
                  onClick={() => onOpenConsoleModal(dist.overdue > 0 ? 'overdue' : 'all')}
                  className="press flex shrink-0 flex-col items-center justify-center rounded-xl border-2 px-2.5 py-2 text-center cursor-pointer"
                  style={{
                    borderColor: `${lcd.ink}55`,
                    backgroundColor: lcd.barTrack,
                  }}
                  title="Open Console"
                >
                  <span className="font-mono text-base sm:text-lg font-bold tracking-tight leading-none whitespace-nowrap">
                    {companion.face}
                  </span>
                  <span
                    className="font-pixel mt-1 text-[8px] font-bold whitespace-nowrap"
                    style={{ color: lcd.mutedInk }}
                  >
                    {companion.status}
                  </span>
                </button>
              )}

              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight truncate">
                  {getGreetingForHour()}
                </h1>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end">
              <CircularDistributionRing dist={dist} lcd={lcd} />
            </div>
          </div>

          {/* E-ink Bottom Command Strip */}
          <div
            className="relative z-10 flex flex-wrap items-center justify-between gap-1.5 border-t-2 px-3 py-1.5 text-[10px] font-bold"
            style={{ borderColor: `${lcd.ink}30`, backgroundColor: lcd.barTrack }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All tasks', count: dist.total, Icon: ListTodo },
                  {
                    id: 'overdue',
                    label: 'Overdue',
                    count: dist.overdue,
                    Icon: AlertTriangle,
                    alert: dist.overdue > 0,
                  },
                  { id: 'unscheduled', label: 'Unscheduled', count: dist.unscheduled, Icon: Inbox },
                  { id: 'completed', label: 'Done', count: dist.completed, Icon: CheckCircle2 },
                ] as const
              ).map(({ id, label, count, Icon, ...rest }) => {
                const isAlert = 'alert' in rest && Boolean(rest.alert);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`${label}: ${count}`}
                    title={label}
                    onClick={() => onOpenConsoleModal(id)}
                    className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-pixel text-[9px] font-bold tabular-nums transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                    style={{
                      borderColor: isAlert ? '#C23841' : `${lcd.ink}40`,
                      backgroundColor: isAlert ? 'rgba(194,56,65,0.16)' : 'transparent',
                      color: lcd.ink,
                    }}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{count}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Open console menu"
              title="Open console menu"
              onClick={() => onOpenConsoleModal('all')}
              className="inline-flex items-center justify-center rounded-lg border px-1.5 py-1 hover:opacity-80 cursor-pointer"
              style={{ borderColor: `${lcd.ink}40`, color: lcd.ink }}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Hardware Customize Panel */}
      <AnimatePresence initial={false}>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="mt-3 rounded-[20px] border-2 border-outline bg-paper p-3.5 text-foreground"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-teal-deep" />
                <span className="font-pixel text-[10px] font-bold text-muted-foreground">
                  WORKBENCH CONSOLE SETTINGS
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-line bg-surface-card text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Close customize panel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground">Shell Colorway</span>
                  <button
                    type="button"
                    onClick={() => setShowAllShells((v) => !v)}
                    className="text-[11px] font-semibold text-teal-deep underline-offset-2 hover:underline cursor-pointer"
                  >
                    {showAllShells ? 'Show quick' : `Show all ${GBA_SHELL_PRESETS.length}`}
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {visibleShellPresets.map((preset) => {
                    const active = noteSettings.shell === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.label}
                        aria-label={`Shell ${preset.label}`}
                        onClick={() => void onUpdateNoteSettings({ shell: preset.id })}
                        className={`h-7 w-7 rounded-lg border-2 transition-transform cursor-pointer ${
                          active
                            ? 'scale-110 border-outline ring-2 ring-foreground/40'
                            : 'border-outline/40 hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.swatch }}
                      />
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-foreground">Screen Tint</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {GBA_LCD_PRESETS.map((preset) => {
                    const active = noteSettings.lcd === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.label}
                        aria-label={`LCD ${preset.label}`}
                        onClick={() =>
                          void onUpdateNoteSettings({ lcd: preset.id as GbaLcdTintId })
                        }
                        className={`h-7 w-7 rounded-lg border-2 transition-transform cursor-pointer ${
                          active
                            ? 'scale-110 border-outline ring-2 ring-foreground/40'
                            : 'border-outline/40 hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.swatch }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateNoteSettings({ showMascot: !noteSettings.showMascot })
                  }
                  className={`flex min-h-[42px] items-center justify-between rounded-xl border-2 px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    noteSettings.showMascot
                      ? 'border-outline bg-teal-soft text-teal-deep'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>ASCII Companion</span>
                  <span>{noteSettings.showMascot ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void onUpdateNoteSettings({ smartAdd: !noteSettings.smartAdd })
                  }
                  className={`flex min-h-[42px] items-center justify-between rounded-xl border-2 px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    noteSettings.smartAdd
                      ? 'border-outline bg-teal-soft text-teal-deep'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>Smart Add</span>
                  <span>{noteSettings.smartAdd ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void onUpdateNoteSettings({ scanlines: !noteSettings.scanlines })
                  }
                  className={`flex min-h-[42px] items-center justify-between rounded-xl border-2 px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    noteSettings.scanlines
                      ? 'border-outline bg-teal-soft text-teal-deep'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>LCD Scanlines</span>
                  <span>{noteSettings.scanlines ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground">Daily capacity</span>
                  <div className="inline-flex items-center gap-1 rounded-xl border-2 border-line bg-surface-card p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateNoteSettings({
                          dailyCapacity: Math.max(1, noteSettings.dailyCapacity - 1),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg font-bold hover:bg-paper cursor-pointer"
                      aria-label="Decrease daily capacity"
                    >
                      -
                    </button>
                    <span className="min-w-[26px] text-center font-display text-sm font-bold tabular-nums">
                      {noteSettings.dailyCapacity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateNoteSettings({
                          dailyCapacity: Math.min(12, noteSettings.dailyCapacity + 1),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg font-bold hover:bg-paper cursor-pointer"
                      aria-label="Increase daily capacity"
                    >
                      +
                    </button>
                  </div>
                </div>

                {onChangePageMargin && (
                  <div className="flex flex-wrap items-center gap-1">
                    {PAGE_MARGIN_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangePageMargin(opt.id)}
                        className={`rounded-lg border-2 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                          pageMargin === opt.id
                            ? 'border-outline bg-foreground text-background'
                            : 'border-line bg-surface-card text-muted-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* Console Command Interface Modal (Device-Inspired Sliding OS Window)        */
/* -------------------------------------------------------------------------- */
export const TaskConsoleModal: React.FC<{
  open: boolean;
  initialScreen: ConsoleDeckScreen;
  tasks: VaultTask[];
  decks: SubjectDeck[];
  today: string;
  shell: GbaShellPalette;
  lcd: GbaLcdPalette;
  scanlines: boolean;
  onClose: () => void;
  onToggleTask: (taskId: string) => void | Promise<void>;
  onBulkScheduleTasks: (taskIds: string[], dateISO: string) => void | Promise<void>;
  onOpenTaskPlan: (taskId: string) => void;
  onOpenTaskDetail: (taskId: string) => void;
  onOpenNewEntry: () => void;
}> = ({
  open,
  initialScreen,
  tasks,
  decks,
  today,
  shell,
  lcd,
  scanlines,
  onClose,
  onToggleTask,
  onBulkScheduleTasks,
  onOpenTaskPlan,
  onOpenTaskDetail,
  onOpenNewEntry,
}) => {
  const [screen, setScreen] = useState<ConsoleDeckScreen>(initialScreen);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'high' | 'due-soon'>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setScreen(initialScreen);
    setSearch('');
    setQuickFilter('all');
    setSubjectFilter('all');
  }, [open, initialScreen]);

  const deckById = useMemo(() => new Map(decks.map((d) => [d.id, d])), [decks]);

  const switchScreen = (next: ConsoleDeckScreen) => {
    const curIdx = CONSOLE_SCREENS.findIndex((s) => s.id === screen);
    const nextIdx = CONSOLE_SCREENS.findIndex((s) => s.id === next);
    setSlideDir(nextIdx >= curIdx ? 1 : -1);
    setScreen(next);
  };

  const stepScreen = (delta: 1 | -1) => {
    const curIdx = CONSOLE_SCREENS.findIndex((s) => s.id === screen);
    const nextIdx = (curIdx + delta + CONSOLE_SCREENS.length) % CONSOLE_SCREENS.length;
    setSlideDir(delta);
    setScreen(CONSOLE_SCREENS[nextIdx].id);
  };

  const listForScreen = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = tasks.filter((t) => {
      if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;
      if (q) {
        const deck = t.subjectId ? deckById.get(t.subjectId) : undefined;
        const hay = `${t.title} ${t.project ?? ''} ${deck?.code ?? ''} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (screen === 'completed') return t.done;
      if (t.done) return false;

      if (quickFilter === 'high' && t.priority !== 'high') return false;
      if (quickFilter === 'due-soon') {
        if (!t.due) return false;
        const delta = diffDays(today, t.due);
        if (delta < 0 || delta > 3) return false;
      }

      const bucket = classifyTaskBucket(t, today);
      if (screen === 'overdue') return bucket === 'overdue' || bucket === 'slipped';
      if (screen === 'unscheduled') return bucket === 'backlog';
      return true;
    });

    if (screen === 'completed') {
      return [...filtered].sort((a, b) => (b.doneDate ?? '').localeCompare(a.doneDate ?? ''));
    }

    return [...filtered].sort((a, b) => {
      const pr = priorityRank(a.priority) - priorityRank(b.priority);
      if (pr !== 0) return pr;
      return (a.scheduled || a.due || '9999').localeCompare(b.scheduled || b.due || '9999');
    });
  }, [tasks, screen, search, quickFilter, subjectFilter, deckById, today]);

  const overdueItems = useMemo(
    () =>
      tasks.filter((t) => {
        if (t.done) return false;
        const b = classifyTaskBucket(t, today);
        return b === 'overdue' || b === 'slipped';
      }),
    [tasks, today],
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] border-[3px] border-outline p-3 sm:p-4 shadow-[0_8px_0_0_var(--shadow-ink)]"
            style={{ background: shell.bodyGradient, color: shell.textColor }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Device Bezel Header */}
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-2">
                <Monitor className="h-4 w-4" />
                <span className="font-pixel text-[10px] font-bold tracking-wider">
                  TASK-OS COMMAND DECK
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenNewEntry();
                  }}
                  className="keycap inline-flex min-h-[36px] items-center gap-1 rounded-xl border-2 border-outline bg-terra px-3 py-1 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
                  aria-label="Close console command window"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* E-ink Screen Header Strip + Sliding Tabs */}
            <div
              className="rounded-[18px] border-[3px] border-outline p-2"
              style={{ backgroundColor: shell.bezelBg }}
            >
              <div
                className={`rounded-[12px] border-2 border-black/45 p-2.5 ${
                  scanlines ? 'lcd-screen' : 'lcd-screen lcd-no-scanlines'
                }`}
                style={{ background: lcd.bg, color: lcd.ink }}
              >
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => stepScreen(-1)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                    style={{ borderColor: `${lcd.ink}45` }}
                    aria-label="Previous console screen"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div className="flex flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
                    {CONSOLE_SCREENS.map((tab) => {
                      const active = screen === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => switchScreen(tab.id)}
                          className="flex-1 min-w-[78px] rounded-lg border px-2 py-1.5 text-center font-pixel text-[8px] font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                          style={{
                            borderColor: active ? lcd.ink : `${lcd.ink}30`,
                            backgroundColor: active ? lcd.ink : 'transparent',
                            color: active ? lcd.bg : lcd.ink,
                          }}
                        >
                          {tab.label.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => stepScreen(1)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
                    style={{ borderColor: `${lcd.ink}45` }}
                    aria-label="Next console screen"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Search & Quick Filter Bar */}
            <div className="mt-3 rounded-[20px] border-2 border-outline bg-paper p-3 text-foreground">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, project, #tag..."
                    className="h-10 w-full rounded-xl border-2 border-line bg-surface-card pl-8 pr-3 text-xs font-semibold text-foreground placeholder:text-muted-foreground focus:border-outline focus:outline-none"
                  />
                </div>

                {screen !== 'completed' && (
                  <div className="flex items-center gap-1">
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
                        onClick={() => setQuickFilter(chip.id)}
                        className={`min-h-[38px] rounded-xl border-2 px-2.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                          quickFilter === chip.id
                            ? 'border-outline bg-foreground text-background'
                            : 'border-line bg-surface-card text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                )}

                <select
                  aria-label="Filter by subject"
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="h-10 rounded-xl border-2 border-line bg-surface-card px-2.5 text-xs font-bold text-foreground cursor-pointer"
                >
                  <option value="all">All Subjects</option>
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code}
                    </option>
                  ))}
                </select>
              </div>

              {screen === 'overdue' && overdueItems.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-terra/50 bg-terra-soft/45 px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-terra-deep">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Reschedule all overdue:</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: 'Today', dateISO: today },
                      { label: 'Tomorrow', dateISO: addDaysISO(today, 1) },
                      { label: 'Next week', dateISO: getNextMondayISO(today) },
                    ].map((act) => (
                      <button
                        key={act.label}
                        type="button"
                        onClick={() =>
                          void onBulkScheduleTasks(
                            overdueItems.map((i) => i.id),
                            act.dateISO,
                          )
                        }
                        className="press rounded-lg border-2 border-outline bg-surface-card px-2.5 py-1 text-[11px] font-bold text-foreground cursor-pointer"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Swipeable Console Task List */}
            <div
              className="mt-3 min-h-[240px] flex-1 overflow-y-auto rounded-[20px] border-2 border-outline bg-background p-3 text-foreground"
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
                if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                  stepScreen(dx < 0 ? 1 : -1);
                }
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={screen}
                  initial={{ opacity: 0, x: slideDir * 22 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -slideDir * 22 }}
                  transition={{ duration: 0.16 }}
                  className="space-y-2"
                >
                  {listForScreen.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-paper px-4 py-8 text-center">
                      <p className="text-sm font-semibold text-muted-foreground">
                        No matching tasks in this view.
                      </p>
                    </div>
                  ) : (
                    listForScreen.map((task) => (
                      <WorkOrderSlip
                        key={task.id}
                        task={task}
                        deck={task.subjectId ? deckById.get(task.subjectId) : undefined}
                        today={today}
                        onToggle={onToggleTask}
                        onOpenPlan={onOpenTaskPlan}
                        onOpenDetail={onOpenTaskDetail}
                      />
                    ))
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
