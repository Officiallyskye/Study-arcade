import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gauge,
  Pencil,
  Plus,
  Search,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { VaultTask, addDaysISO } from '@/src/lib/arcade';
import {
  BudgetEntry,
  BudgetEntryKind,
  BudgetEntryPatch,
  BudgetHubNoteSettings,
  BudgetScope,
  NewBudgetEntryPayload,
  cleanBudgetFieldText,
  computeBudgetMetrics,
  formatMoney,
  getCategoryColor,
  splitMoneyParts,
} from '@/src/lib/budget-hub';
import { PageMarginPreset, getPageMarginClass } from '@/src/lib/hero-modules';
import { getGbaShellPalette, normalizeGbaShell } from '@/src/lib/subject-note';
import {
  BudgetEntryModal,
  BudgetSettingsModal,
  BudgetTodayDrawer,
  BudgetWalletModal,
} from './BudgetModals';

export interface BudgetNoteViewProps {
  entries: BudgetEntry[];
  tasks?: VaultTask[];
  today: string;
  noteSettings: BudgetHubNoteSettings;
  isObsidian?: boolean;
  pageMargin?: PageMarginPreset;
  onChangePageMargin?: (preset: PageMarginPreset) => void;
  onUpdateNoteSettings: (patch: Partial<BudgetHubNoteSettings>) => void | Promise<void>;
  onCreateEntry: (payload: NewBudgetEntryPayload) => void | Promise<void>;
  onUpdateEntry: (entryId: string, patch: BudgetEntryPatch) => void | Promise<void>;
  onDeleteEntry: (entryId: string) => void | Promise<void>;
  onToggleTask?: (taskId: string) => void | Promise<void>;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onOpenDailyNoteModal?: (dayISO: string) => void;
  onBackToHub?: () => void;
}

function formatLedgerDayHeading(dayISO: string, todayISO: string): string {
  if (dayISO === todayISO) return 'Today';
  if (dayISO === addDaysISO(todayISO, -1)) return 'Yesterday';
  const d = new Date(`${dayISO}T00:00:00`);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

function formatChipDayLabel(dayISO: string): string {
  const d = new Date(`${dayISO}T00:00:00`);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export const BudgetNoteView: React.FC<BudgetNoteViewProps> = ({
  entries,
  tasks = [],
  today,
  noteSettings,
  isObsidian = false,
  pageMargin = 'balanced',
  onChangePageMargin,
  onUpdateNoteSettings,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onToggleTask,
  onOpenNote,
  onOpenDailyNoteModal,
  onBackToHub,
}) => {
  const [scope, setScope] = useState<BudgetScope>('week');
  const [offset, setOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [swingKey, setSwingKey] = useState(0);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [todayDrawerOpen, setTodayDrawerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BudgetEntry | null>(null);
  const quickItemInputRef = useRef<HTMLInputElement | null>(null);

  // Quick Add composer state
  const [formKind, setFormKind] = useState<BudgetEntryKind>('spend');
  const [formItem, setFormItem] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formTag, setFormTag] = useState<string>(noteSettings.categories[0] ?? 'Food');
  const [formDay, setFormDay] = useState(today);
  const [formFeedback, setFormFeedback] = useState<{
    text: string;
    isError?: boolean;
    path?: string;
  } | null>(null);

  useEffect(() => {
    if (selectedDay) {
      setFormDay(selectedDay);
    }
  }, [selectedDay]);

  const metrics = useMemo(
    () => computeBudgetMetrics(entries, scope, offset, today, noteSettings),
    [entries, scope, offset, today, noteSettings],
  );

  const shell = useMemo(
    () => getGbaShellPalette(normalizeGbaShell(noteSettings.shell, 'orange')),
    [noteSettings.shell],
  );
  const marginClass = getPageMarginClass(pageMargin);
  const spentParts = splitMoneyParts(metrics.spent, noteSettings.locale);

  const dailyBudget = metrics.budget > 0 ? metrics.budget / metrics.days : 0;
  const maxDaySpend = useMemo(
    () => Math.max(...metrics.perDay.map((d) => d.spent), dailyBudget, 1) * 1.12,
    [metrics.perDay, dailyBudget],
  );

  const filteredSpend = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return metrics.spend.filter((e) => {
      if (selectedDay && e.day !== selectedDay) return false;
      if (selectedCat && e.category.toLowerCase() !== selectedCat.toLowerCase()) return false;
      if (q && !`${e.item} ${e.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [metrics.spend, selectedDay, selectedCat, searchQuery]);

  const filteredRecv = useMemo(() => {
    return metrics.recv.filter((e) => !selectedDay || e.day === selectedDay);
  }, [metrics.recv, selectedDay]);

  const groupedSpend = useMemo(() => {
    const map = new Map<string, BudgetEntry[]>();
    const sorted = [...filteredSpend].sort((a, b) => b.day.localeCompare(a.day));
    for (const e of sorted) {
      const list = map.get(e.day) ?? [];
      list.push(e);
      map.set(e.day, list);
    }
    return [...map.entries()];
  }, [filteredSpend]);

  const groupedRecv = useMemo(() => {
    const map = new Map<string, BudgetEntry[]>();
    const sorted = [...filteredRecv].sort((a, b) => b.day.localeCompare(a.day));
    for (const e of sorted) {
      const list = map.get(e.day) ?? [];
      list.push(e);
      map.set(e.day, list);
    }
    return [...map.entries()];
  }, [filteredRecv]);

  const quickTags = (formKind === 'spend' ? metrics.allCategories : metrics.allSources).slice(0, 10);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const item = cleanBudgetFieldText(formItem);
    const tag = cleanBudgetFieldText(formTag);
    const amount = parseFloat(formAmount.replace(/[₱,\s]/g, ''));
    if (!item) {
      setFormFeedback({ text: 'Add a short item name.', isError: true });
      return;
    }
    if (!(amount > 0)) {
      setFormFeedback({ text: 'Enter an amount above zero.', isError: true });
      return;
    }
    if (!tag) {
      setFormFeedback({
        text: formKind === 'spend' ? 'Pick or type a category.' : 'Pick or type a source.',
        isError: true,
      });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(formDay)) {
      setFormFeedback({ text: 'Choose a valid date.', isError: true });
      return;
    }

    await onCreateEntry({
      kind: formKind,
      item,
      amount,
      tag,
      day: formDay,
    });

    const targetPath = `${noteSettings.dailyFolder}/${formDay}.md`;
    const inPeriod = formDay >= metrics.startISO && formDay <= metrics.endISO;
    setFormItem('');
    setFormAmount('');
    setFormFeedback({
      text: `Saved to ${formatChipDayLabel(formDay)}${inPeriod ? '' : ' (outside viewed period)'}`,
      path: targetPath,
    });
  };

  const todayNotePath = `${noteSettings.dailyFolder}/${today}.md`;

  return (
    <main
      className={`mx-auto w-full min-w-0 overflow-x-clip pb-36 pt-3 md:pt-4 lg:pt-5 transition-[max-width,padding] duration-150 ${marginClass}`}
    >
      {/* Top Row: Main-Hub-Styled Hero Console + Quick Log Panel */}
      <div className="grid w-full min-w-0 gap-4 md:grid-cols-8 md:gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Left: Budget Hero Console */}
        <div className="min-w-0 md:col-span-8 lg:col-span-7">
          <motion.section
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="badge-ink relative w-full min-w-0 pt-5"
            aria-label="Budget Console Hero"
            style={{ filter: 'drop-shadow(0 10px 16px rgba(0, 0, 0, 0.22))' }}
          >
            {/* Lanyard Clip Tab */}
            <div
              className="absolute top-0.5 left-10 z-10 h-6 w-24 rounded-t-xl border-[3px] border-b-0 border-outline"
              style={{ background: shell.bumperBg }}
              aria-hidden="true"
            >
              <div className="mx-auto mt-1.5 h-2 w-11 rounded-full bg-hero-light opacity-90" />
            </div>

            {/* Dangling Interactive Wallet Balance Hang Tag */}
            <motion.button
              key={swingKey}
              type="button"
              onClick={() => {
                setSwingKey((k) => k + 1);
                setWalletModalOpen(true);
              }}
              initial={{ rotate: -10 }}
              animate={{ rotate: [-10, 8, -5, 2, -4] }}
              transition={{ duration: 0.75, ease: [0.3, 1.4, 0.5, 1] }}
              whileHover={{ rotate: 0, scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Inspect or edit wallet and base balance"
              className="surface-white absolute top-0 left-32 z-20 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-[3px] border-outline bg-surface-card px-2.5 py-1 text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer origin-top"
              title={
                noteSettings.startingBalance !== null
                  ? `Tap to edit base balance (${formatMoney(noteSettings.startingBalance, noteSettings.currency, noteSettings.locale, 0)})`
                  : 'Tap to inspect wallet or set base balance'
              }
            >
              <span
                className="h-2 w-2 rounded-full border border-outline"
                style={{ background: shell.bumperBg }}
                aria-hidden="true"
              />
              <Wallet className="h-3.5 w-3.5 text-teal-deep" strokeWidth={2.4} />
              <span className="font-pixel text-[10px] font-bold text-foreground tabular-nums">
                {metrics.walletBalance !== null
                  ? formatMoney(metrics.walletBalance, noteSettings.currency, noteSettings.locale, 0)
                  : 'WALLET'}
              </span>
            </motion.button>

            {/* Main Console Shell */}
            <div
              className="badge-shell-clip relative w-full min-w-0 overflow-hidden border-[3px] border-outline text-primary-foreground shadow-[inset_0_2px_0_rgba(255,255,255,0.22)]"
              style={{ background: shell.bodyGradient }}
            >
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

              <div className="relative z-10 min-w-0 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
                {/* Top Nameplate Bar */}
                <div className="flex min-w-0 items-center justify-between gap-2 pl-5 sm:pl-6">
                  <div
                    className={`min-w-0 flex flex-wrap items-center gap-2 ${
                      shell.isLight ? 'text-[#231F1C]' : 'text-hero-light'
                    }`}
                  >
                    {onBackToHub && (
                      <button
                        type="button"
                        onClick={onBackToHub}
                        className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border-[1.5px] px-2 py-0.5 font-pixel text-[9px] font-bold cursor-pointer ${
                          shell.isLight
                            ? 'border-[#231F1C]/35 bg-[#231F1C]/10 text-[#231F1C] hover:bg-[#231F1C]/18'
                            : 'border-white/35 bg-black/18 text-hero-light hover:bg-black/28'
                        }`}
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>HUB</span>
                      </button>
                    )}
                    <span className="font-pixel text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                      BUDGET 01
                    </span>
                    <span className="font-pixel text-[10px] opacity-80 truncate">
                      · {metrics.periodTitle.toUpperCase()}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <div
                      className={`barcode-strip hidden min-[480px]:block ${
                        shell.isLight ? 'text-[#231F1C]/75' : 'text-hero-light/85'
                      }`}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => setTodayDrawerOpen(true)}
                      title={`Inspect today's spending & tasks (${today})`}
                      className="surface-white flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-2.5 text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer"
                    >
                      <Calendar className="h-3.5 w-3.5 text-terra-deep" />
                      <span className="font-pixel text-[9px] font-bold">Today</span>
                    </button>
                    {(onOpenDailyNoteModal || onOpenNote) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          if (isObsidian && onOpenNote) {
                            onOpenNote(todayNotePath, e.metaKey || e.ctrlKey);
                          } else if (onOpenDailyNoteModal) {
                            onOpenDailyNoteModal(today);
                          } else if (onOpenNote) {
                            onOpenNote(todayNotePath, e.metaKey || e.ctrlKey);
                          }
                        }}
                        title={`Open today's daily note (${today})`}
                        className="surface-white flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-2.5 text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span className="hidden min-[520px]:inline font-pixel text-[9px] font-bold">
                          Daily
                        </span>
                      </button>
                    )}
                    <motion.button
                      type="button"
                      whileHover={{ rotate: 45 }}
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                      onClick={() => setSettingsOpen(true)}
                      aria-label="Configure budget settings"
                      className="surface-white flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground shadow-[0_3px_0_0_var(--shadow-ink)] cursor-pointer"
                    >
                      <Settings className="h-4.5 w-4.5" strokeWidth={2.2} />
                    </motion.button>
                  </div>
                </div>

                {/* Inner Recessed Display Screen */}
                <div className="surface-white mt-3.5 rounded-[20px] border-[3px] border-outline bg-surface-card p-3.5 sm:p-4 text-foreground shadow-[inset_0_3px_0_rgba(35,31,28,0.08)]">
                  {/* Period Controls Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setOffset((o) => o - 1);
                          setSelectedDay(null);
                          setSelectedCat(null);
                        }}
                        aria-label={`Previous ${scope}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
                      </button>

                      <div className="px-1.5">
                        <span className="block font-pixel text-[9px] text-terra-deep">
                          {metrics.periodTitle}
                        </span>
                        <p className="font-display text-sm sm:text-base font-bold text-foreground leading-tight whitespace-nowrap">
                          {metrics.periodSubtitle}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setOffset((o) => o + 1);
                          setSelectedDay(null);
                          setSelectedCat(null);
                        }}
                        aria-label={`Next ${scope}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {offset !== 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOffset(0);
                            setSelectedDay(null);
                            setSelectedCat(null);
                          }}
                          className="min-h-[34px] rounded-xl border-2 border-outline bg-teal-soft px-2.5 text-xs font-bold text-teal-deep cursor-pointer whitespace-nowrap"
                        >
                          Today
                        </button>
                      )}
                      <div
                        className="grid grid-cols-2 gap-1 rounded-xl border-2 border-line bg-paper p-0.5"
                        role="tablist"
                        aria-label="Budget timeframe"
                      >
                        {(['week', 'month'] as const).map((s) => {
                          const active = scope === s;
                          return (
                            <button
                              key={s}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => {
                                setScope(s);
                                setOffset(0);
                                setSelectedDay(null);
                                setSelectedCat(null);
                              }}
                              className={`min-h-[32px] rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'border-2 border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                                  : 'border-2 border-transparent text-muted-foreground hover:text-foreground'
                              }`}
                            >
                              {s === 'week' ? 'Week' : 'Month'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Primary Spend Readout & Budget Pace Bar */}
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <span className="font-pixel text-[10px] text-muted-foreground">SPENT</span>
                      <div className="mt-0.5 flex items-baseline font-display font-bold tracking-tight text-foreground tabular-nums">
                        <span className="text-xl sm:text-2xl text-terra-deep mr-0.5">
                          {noteSettings.currency}
                        </span>
                        <span className="text-4xl sm:text-[44px] leading-none">
                          {spentParts.integer}
                        </span>
                        <span className="text-xl sm:text-2xl text-muted-foreground">
                          .{spentParts.decimal}
                        </span>
                      </div>
                    </div>

                    {metrics.budget > 0 ? (
                      <div className="sm:text-right">
                        <span className="font-pixel text-[10px] text-muted-foreground">
                          BUDGET TARGET
                        </span>
                        <p className="font-display text-lg font-bold text-foreground tabular-nums">
                          {formatMoney(
                            metrics.budget,
                            noteSettings.currency,
                            noteSettings.locale,
                            0,
                          )}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="text-xs font-semibold text-terra-deep underline underline-offset-2 cursor-pointer self-start sm:self-end"
                      >
                        Set weekly budget
                      </button>
                    )}
                  </div>

                  {metrics.budget > 0 && (
                    <div className="mt-3">
                      <div className="relative h-3.5 w-full overflow-hidden rounded-full border-2 border-outline bg-paper">
                        <div
                          className={`h-full transition-all duration-300 ${
                            metrics.overBudget ? 'bg-terra' : 'bg-teal'
                          }`}
                          style={{ width: `${Math.min(100, metrics.budgetPct)}%` }}
                        />
                        {metrics.isCurrent && metrics.elapsed < metrics.days && (
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-foreground"
                            style={{ left: `${(metrics.elapsed / metrics.days) * 100}%` }}
                            title={`Day ${metrics.elapsed} of ${metrics.days}`}
                          />
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-xs font-semibold tabular-nums">
                        <span className={metrics.overBudget ? 'text-terra-deep' : 'text-teal-deep'}>
                          {Math.round(metrics.budgetPct)}% used
                        </span>
                        <span className="text-muted-foreground">
                          {metrics.overBudget
                            ? `Over by ${formatMoney(metrics.spent - metrics.budget, noteSettings.currency, noteSettings.locale, 0)}`
                            : `${formatMoney(metrics.budgetLeft, noteSettings.currency, noteSettings.locale, 0)} left`}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Bottom Console Stat Tiles */}
                  <div className="mt-3.5 grid grid-cols-3 gap-2">
                    <div className="rounded-xl border-2 border-line bg-paper px-2.5 py-2">
                      <span className="flex items-center gap-1 font-pixel text-[8px] text-teal-deep">
                        <ArrowDownLeft className="h-3 w-3 shrink-0" />
                        <span>RECEIVED</span>
                      </span>
                      <p className="mt-0.5 font-display text-base sm:text-lg font-bold text-foreground tabular-nums truncate">
                        {formatMoney(
                          metrics.received,
                          noteSettings.currency,
                          noteSettings.locale,
                          0,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border-2 border-line bg-paper px-2.5 py-2">
                      <span className="flex items-center gap-1 font-pixel text-[8px] text-muted-foreground">
                        <Wallet className="h-3 w-3 shrink-0" />
                        <span>PERIOD NET</span>
                      </span>
                      <p
                        className={`mt-0.5 font-display text-base sm:text-lg font-bold tabular-nums truncate ${
                          metrics.net >= 0 ? 'text-teal-deep' : 'text-terra-deep'
                        }`}
                      >
                        {metrics.net > 0 ? '+' : ''}
                        {formatMoney(
                          metrics.net,
                          noteSettings.currency,
                          noteSettings.locale,
                          0,
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border-2 border-line bg-paper px-2.5 py-2">
                      <span className="flex items-center gap-1 font-pixel text-[8px] text-terra-deep">
                        <Gauge className="h-3 w-3 shrink-0" />
                        <span>
                          {metrics.budget > 0 && metrics.isCurrent && metrics.budgetLeft > 0
                            ? 'PER DAY LEFT'
                            : 'DAILY AVG'}
                        </span>
                      </span>
                      <p className="mt-0.5 font-display text-base sm:text-lg font-bold text-foreground tabular-nums truncate">
                        {formatMoney(
                          metrics.budget > 0 && metrics.isCurrent && metrics.budgetLeft > 0
                            ? metrics.perDayLeft
                            : metrics.dailyAverage,
                          noteSettings.currency,
                          noteSettings.locale,
                          0,
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Merged Console Pace & Comparison Footer */}
                  <div className="mt-3 border-t-2 border-line pt-2.5 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-foreground tabular-nums">
                      {metrics.projectedTotal !== null && (
                        <>
                          <span>
                            On pace:{' '}
                            <span
                              className={
                                metrics.budget > 0 && metrics.projectedTotal > metrics.budget
                                  ? 'text-terra-deep'
                                  : 'text-teal-deep'
                              }
                            >
                              {formatMoney(
                                metrics.projectedTotal,
                                noteSettings.currency,
                                noteSettings.locale,
                                0,
                              )}
                            </span>
                          </span>
                          <span className="text-muted-foreground" aria-hidden="true">
                            ·
                          </span>
                        </>
                      )}
                      <span>
                        Vs last {scope}:{' '}
                        <span
                          className={
                            metrics.vsPrevPct !== null && metrics.vsPrevPct > 0
                              ? 'text-terra-deep'
                              : 'text-teal-deep'
                          }
                        >
                          {metrics.vsPrevPct === null
                            ? 'New'
                            : `${metrics.vsPrevPct > 0 ? '+' : ''}${metrics.vsPrevPct}%`}
                        </span>
                      </span>
                      <span className="text-muted-foreground" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        No-spend: {metrics.noSpendDays}/{metrics.elapsed}d
                      </span>
                    </div>
                    <p className="text-xs font-medium text-muted-foreground leading-snug">
                      {metrics.narrativeRead}
                    </p>
                  </div>
                </div>
              </div>

              <div className="checker h-3 w-full opacity-35" aria-hidden="true" />
            </div>
          </motion.section>
        </div>

        {/* Right: Quick Log Entry Panel (Matches Main Hub Queue Card) */}
        <div className="min-w-0 md:col-span-8 lg:col-span-5 lg:pt-5">
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.06 }}
            className="flex h-full flex-col justify-between rounded-[22px] border-[3px] border-outline bg-paper p-3.5 sm:p-4 shadow-[0_4px_0_0_var(--shadow-ink)]"
            aria-label="Quick Log Entry"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="hw-screw" aria-hidden="true" />
                  <h2 className="font-pixel text-xs font-bold text-muted-foreground">Log Entry</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Daily note sync
                  </span>
                  <span className="hw-screw" aria-hidden="true" />
                </div>
              </div>

              {/* Spent / Received Switcher */}
              <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-2xl border-2 border-line bg-background/70 p-1">
                {(
                  [
                    { id: 'spend', label: 'Spent' },
                    { id: 'recv', label: 'Received' },
                  ] as const
                ).map((k) => {
                  const active = formKind === k.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        setFormKind(k.id);
                        setFormTag(
                          k.id === 'spend'
                            ? metrics.allCategories[0] ?? 'Food'
                            : metrics.allSources[0] ?? 'Allowance',
                        );
                        setFormFeedback(null);
                      }}
                      className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-2 border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-2 border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {k.id === 'spend' ? (
                        <ArrowUpRight className="h-3.5 w-3.5 text-terra-deep" />
                      ) : (
                        <ArrowDownLeft className="h-3.5 w-3.5 text-teal-deep" />
                      )}
                      <span>{k.label}</span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleQuickAdd} className="mt-3 space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    ref={quickItemInputRef}
                    type="text"
                    value={formItem}
                    onChange={(e) => setFormItem(e.target.value)}
                    placeholder={
                      formKind === 'spend' ? 'What was it? (e.g. Coffee)' : 'Income item (e.g. Allowance)'
                    }
                    className="h-11 sm:col-span-7 rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-semibold text-foreground placeholder:text-muted-foreground/75 focus:border-outline focus:outline-none"
                  />
                  <div className="relative sm:col-span-5">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-display text-sm font-bold text-muted-foreground">
                      {noteSettings.currency}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      placeholder="0.00"
                      className="h-11 w-full rounded-xl border-2 border-line bg-surface-card pl-7 pr-3 text-right font-display text-base font-bold text-foreground tabular-nums placeholder:text-muted-foreground/60 focus:border-outline focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={formTag}
                    onChange={(e) => setFormTag(e.target.value)}
                    placeholder={formKind === 'spend' ? 'Category' : 'Source'}
                    className="h-10 sm:col-span-6 rounded-xl border-2 border-line bg-surface-card px-3 text-xs sm:text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
                  />
                  <input
                    type="date"
                    value={formDay}
                    onChange={(e) => setFormDay(e.target.value)}
                    aria-label="Entry date"
                    className="h-10 sm:col-span-6 rounded-xl border-2 border-line bg-surface-card px-2.5 text-xs sm:text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                  />
                </div>

                {/* Interactive Quick Tag Buttons */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {quickTags.map((tagName) => {
                    const active = formTag.toLowerCase() === tagName.toLowerCase();
                    return (
                      <button
                        key={tagName}
                        type="button"
                        onClick={() => setFormTag(tagName)}
                        className={`min-h-[32px] rounded-xl border-2 px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? formKind === 'spend'
                              ? 'border-outline bg-terra-soft text-terra-deep'
                              : 'border-outline bg-teal-soft text-teal-deep'
                            : 'border-line bg-surface-card text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {tagName}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1 flex items-center justify-between gap-2">
                  <button
                    type="submit"
                    className={`keycap inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-outline px-4 text-sm font-bold text-white cursor-pointer ${
                      formKind === 'spend' ? 'bg-terra' : 'bg-teal'
                    }`}
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.6} />
                    <span>Add {formKind === 'spend' ? 'expense' : 'income'}</span>
                  </button>
                </div>
              </form>
            </div>

            {formFeedback && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-card px-3 py-2 text-xs">
                <span
                  className={
                    formFeedback.isError
                      ? 'font-semibold text-terra-deep'
                      : 'font-semibold text-teal-deep'
                  }
                >
                  {formFeedback.text}
                </span>
                {formFeedback.path && onOpenNote && (
                  <button
                    type="button"
                    onClick={(e) => onOpenNote(formFeedback.path!, e.metaKey || e.ctrlKey)}
                    className="font-semibold text-foreground underline underline-offset-2 shrink-0 cursor-pointer"
                  >
                    Open note
                  </button>
                )}
              </div>
            )}
          </motion.section>
        </div>
      </div>

      {/* Charts Row: Spending by Day + Where It Went */}
      <div className="mt-5 grid gap-4 md:gap-5 lg:grid-cols-12">
        {/* Spending by Day Interactive Bar Chart */}
        <section
          className="min-w-0 rounded-[22px] border-[3px] border-outline bg-paper p-4 shadow-[0_4px_0_0_var(--shadow-ink)] lg:col-span-7"
          aria-label="Spending by Day Chart"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-pixel text-xs font-bold text-foreground">Spending by day</h2>
            <span className="text-xs font-medium text-muted-foreground">
              {selectedDay ? (
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="font-semibold text-terra-deep underline underline-offset-2 cursor-pointer"
                >
                  Showing {formatChipDayLabel(selectedDay)} · Clear
                </button>
              ) : (
                'Tap a bar to filter'
              )}
            </span>
          </div>

          <div className="mt-4 relative">
            <div
              className="relative grid h-44 items-end gap-1.5 pt-5"
              style={{ gridTemplateColumns: `repeat(${metrics.perDay.length}, minmax(0, 1fr))` }}
            >
              {dailyBudget > 0 && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-terra/75"
                  style={{ bottom: `${Math.min(98, (dailyBudget / maxDaySpend) * 100)}%` }}
                >
                  <span className=" -top-4 right-0 absolute bg-paper px-1 font-pixel text-[8px] text-terra-deep tabular-nums">
                    {formatMoney(dailyBudget, noteSettings.currency, noteSettings.locale, 0)}/day
                  </span>
                </div>
              )}

              {metrics.perDay.map((d) => {
                const isSelected = selectedDay === d.day;
                const isOverDay = dailyBudget > 0 && d.spent > dailyBudget;
                const heightPct = d.spent > 0 ? Math.max(6, (d.spent / maxDaySpend) * 100) : 0;

                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => setSelectedDay((prev) => (prev === d.day ? null : d.day))}
                    title={`${formatChipDayLabel(d.day)} · ${formatMoney(d.spent, noteSettings.currency, noteSettings.locale)}`}
                    aria-label={`${formatChipDayLabel(d.day)}, spent ${formatMoney(d.spent, noteSettings.currency, noteSettings.locale, 0)}`}
                    className={`group relative flex h-full flex-col justify-end rounded-lg px-0.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-terra-soft/55 ring-2 ring-outline' : 'hover:bg-surface-card/70'
                    }`}
                  >
                    {metrics.perDay.length <= 10 && d.spent > 0 && (
                      <span className="mb-1 block w-full text-center font-pixel text-[8px] font-bold text-foreground/85 tabular-nums truncate">
                        {formatMoney(d.spent, noteSettings.currency, noteSettings.locale, 0)}
                      </span>
                    )}
                    <div
                      className={`w-full rounded-t-md border-2 transition-all ${
                        d.spent === 0
                          ? 'border-transparent bg-line/40 h-1'
                          : isOverDay
                            ? 'border-outline bg-terra'
                            : d.future
                              ? 'border-outline/40 bg-teal/40'
                              : 'border-outline bg-teal'
                      }`}
                      style={d.spent > 0 ? { height: `${heightPct}%` } : undefined}
                    />
                  </button>
                );
              })}
            </div>

            <div
              className="mt-1.5 grid gap-1.5 text-center"
              style={{ gridTemplateColumns: `repeat(${metrics.perDay.length}, minmax(0, 1fr))` }}
            >
              {metrics.perDay.map((d, idx) => {
                const showLabel =
                  metrics.perDay.length <= 10 || idx % 5 === 0 || d.isToday;
                return (
                  <span
                    key={d.day}
                    className={`font-pixel text-[9px] tabular-nums ${
                      d.isToday
                        ? 'font-bold text-terra-deep'
                        : selectedDay === d.day
                          ? 'font-bold text-foreground'
                          : 'text-muted-foreground'
                    }`}
                  >
                    {showLabel ? d.shortLabel : ''}
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* Where It Went Category Breakdown */}
        <section
          className="min-w-0 rounded-[22px] border-[3px] border-outline bg-paper p-4 shadow-[0_4px_0_0_var(--shadow-ink)] lg:col-span-5"
          aria-label="Category Breakdown"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-pixel text-xs font-bold text-foreground">Where it went</h2>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {metrics.categories.length > 0
                ? `${metrics.categories.length} ${metrics.categories.length === 1 ? 'category' : 'categories'}`
                : 'No spending yet'}
            </span>
          </div>

          {metrics.categories.length === 0 ? (
            <div className="mt-6 rounded-2xl border-2 border-dashed border-line bg-surface-card p-6 text-center text-sm text-muted-foreground">
              No spending logged in this {scope}.
            </div>
          ) : (
            <>
              {/* Stacked Proportion Bar */}
              <div className="mt-3.5 flex h-4 w-full overflow-hidden rounded-full border-2 border-outline bg-surface-card">
                {metrics.categories.map((cat) => {
                  const dimmed =
                    selectedCat !== null &&
                    selectedCat.toLowerCase() !== cat.name.toLowerCase();
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() =>
                        setSelectedCat((prev) =>
                          prev && prev.toLowerCase() === cat.name.toLowerCase() ? null : cat.name,
                        )
                      }
                      title={`${cat.name}: ${cat.pct}%`}
                      className={`h-full transition-opacity cursor-pointer ${
                        dimmed ? 'opacity-30' : 'opacity-100'
                      }`}
                      style={{ flexGrow: cat.total, backgroundColor: cat.color }}
                    />
                  );
                })}
              </div>

              <div className="mt-3.5 space-y-1.5">
                {metrics.categories.map((cat) => {
                  const isSel =
                    selectedCat !== null &&
                    selectedCat.toLowerCase() === cat.name.toLowerCase();
                  const dimmed = selectedCat !== null && !isSel;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() =>
                        setSelectedCat((prev) =>
                          prev && prev.toLowerCase() === cat.name.toLowerCase() ? null : cat.name,
                        )
                      }
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-2 text-left transition-all cursor-pointer ${
                        isSel
                          ? 'border-outline bg-surface-card shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-line bg-surface-card/75 hover:border-outline/60'
                      } ${dimmed ? 'opacity-50' : ''}`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-md border border-outline"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="truncate text-sm font-semibold text-foreground">
                          {cat.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 tabular-nums">
                        <span className="text-xs font-medium text-muted-foreground">
                          {cat.pct}%
                        </span>
                        <span className="text-sm font-bold text-foreground">
                          {formatMoney(cat.total, noteSettings.currency, noteSettings.locale)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Ledgers Row: Spent Ledger + Received Ledger */}
      <div className="mt-5 grid gap-4 md:gap-5 lg:grid-cols-12">
        {/* Spent Ledger */}
        <section
          className="min-w-0 rounded-[22px] border-[3px] border-outline bg-paper p-4 shadow-[0_4px_0_0_var(--shadow-ink)] lg:col-span-7"
          aria-label="Spent Ledger"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-pixel text-xs font-bold text-foreground">Spent</h2>
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              {filteredSpend.length} {filteredSpend.length === 1 ? 'entry' : 'entries'} ·{' '}
              {formatMoney(
                filteredSpend.reduce((t, e) => t + e.amount, 0),
                noteSettings.currency,
                noteSettings.locale,
              )}
            </span>
          </div>

          {/* Search & Active Filter Chips */}
          <div className="mt-3 space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items or categories"
                className="h-10 w-full rounded-xl border-2 border-line bg-surface-card pl-9 pr-3 text-sm font-medium text-foreground placeholder:text-muted-foreground/75 focus:border-outline focus:outline-none"
              />
            </div>

            {(selectedDay || selectedCat) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedDay && (
                  <button
                    type="button"
                    onClick={() => setSelectedDay(null)}
                    className="inline-flex min-h-[30px] items-center gap-1.5 rounded-xl border-2 border-outline bg-teal-soft px-2.5 text-xs font-semibold text-teal-deep cursor-pointer"
                  >
                    <span>{formatChipDayLabel(selectedDay)}</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
                {selectedCat && (
                  <button
                    type="button"
                    onClick={() => setSelectedCat(null)}
                    className="inline-flex min-h-[30px] items-center gap-1.5 rounded-xl border-2 border-outline bg-terra-soft px-2.5 text-xs font-semibold text-terra-deep cursor-pointer"
                  >
                    <span>{selectedCat}</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="mt-3.5 space-y-4">
            {groupedSpend.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-line bg-surface-card p-6 text-center text-sm text-muted-foreground">
                Nothing matches. Log an entry above or clear filters.
              </div>
            ) : (
              groupedSpend.map(([day, dayItems]) => {
                const dayTotal = dayItems.reduce((t, e) => t + e.amount, 0);
                return (
                  <div key={day}>
                    <div className="mb-1.5 flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground">
                      <span>{formatLedgerDayHeading(day, today)}</span>
                      <span className="tabular-nums">
                        {formatMoney(dayTotal, noteSettings.currency, noteSettings.locale)}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayItems.map((entry) => {
                        const color = getCategoryColor(entry.category, metrics.allCategories);
                        return (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-line bg-surface-card px-3 py-2.5 transition-colors hover:border-outline/70"
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                if ((e.metaKey || e.ctrlKey) && onOpenNote && entry.path) {
                                  onOpenNote(entry.path, true);
                                  return;
                                }
                                setEditingEntry(entry);
                              }}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                            >
                              <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-outline font-display text-sm font-bold text-white"
                                style={{ backgroundColor: color }}
                              >
                                {(entry.category || '?')[0].toUpperCase()}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-foreground">
                                  {entry.item}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {entry.category}
                                </span>
                              </span>
                            </button>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-display text-sm sm:text-base font-bold text-foreground tabular-nums">
                                {formatMoney(
                                  entry.amount,
                                  noteSettings.currency,
                                  noteSettings.locale,
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditingEntry(entry)}
                                aria-label={`Edit ${entry.item}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-paper text-muted-foreground hover:border-outline hover:text-foreground cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Received Ledger */}
        <section
          className="min-w-0 rounded-[22px] border-[3px] border-outline bg-paper p-4 shadow-[0_4px_0_0_var(--shadow-ink)] lg:col-span-5"
          aria-label="Received Ledger"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-pixel text-xs font-bold text-foreground">Received</h2>
            <span className="text-xs font-semibold text-teal-deep tabular-nums">
              {filteredRecv.length > 0
                ? `+${formatMoney(
                    filteredRecv.reduce((t, e) => t + e.amount, 0),
                    noteSettings.currency,
                    noteSettings.locale,
                  )}`
                : ''}
            </span>
          </div>

          <div className="mt-3.5 space-y-4">
            {groupedRecv.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-line bg-surface-card p-6 text-center text-sm text-muted-foreground">
                No income logged in this {scope}.
              </div>
            ) : (
              groupedRecv.map(([day, dayItems]) => {
                const dayTotal = dayItems.reduce((t, e) => t + e.amount, 0);
                return (
                  <div key={day}>
                    <div className="mb-1.5 flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground">
                      <span>{formatLedgerDayHeading(day, today)}</span>
                      <span className="tabular-nums text-teal-deep">
                        +{formatMoney(dayTotal, noteSettings.currency, noteSettings.locale)}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayItems.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-line bg-surface-card px-3 py-2.5 transition-colors hover:border-outline/70"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              if ((e.metaKey || e.ctrlKey) && onOpenNote && entry.path) {
                                onOpenNote(entry.path, true);
                                return;
                              }
                              setEditingEntry(entry);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-teal-soft text-teal-deep">
                              <ArrowDownLeft className="h-4 w-4" strokeWidth={2.5} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-foreground">
                                {entry.item}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {entry.source}
                              </span>
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-display text-sm sm:text-base font-bold text-teal-deep tabular-nums">
                              +{formatMoney(
                                entry.amount,
                                noteSettings.currency,
                                noteSettings.locale,
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingEntry(entry)}
                              aria-label={`Edit ${entry.item}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-paper text-muted-foreground hover:border-outline hover:text-foreground cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <footer className="mt-5 px-1 text-xs text-muted-foreground tabular-nums">
        {entries.length} entries synced from {noteSettings.dailyFolder}
        {noteSettings.startingBalance !== null
          ? ` · Base balance ${formatMoney(noteSettings.startingBalance, noteSettings.currency, noteSettings.locale, 0)}${noteSettings.startingDate ? ` since ${noteSettings.startingDate}` : ''}`
          : ''}
        {isObsidian ? ' · DailyUI & Dataview compatible' : ' · Web preview'}
      </footer>

      <BudgetSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        noteSettings={noteSettings}
        pageMargin={pageMargin}
        onChangePageMargin={onChangePageMargin}
        onSaveSettings={onUpdateNoteSettings}
      />

      <BudgetEntryModal
        entry={editingEntry}
        currency={noteSettings.currency}
        categories={metrics.allCategories}
        sources={metrics.allSources}
        onClose={() => setEditingEntry(null)}
        onSave={onUpdateEntry}
        onDelete={onDeleteEntry}
        onOpenDailyNote={onOpenNote}
      />

      <BudgetWalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        entries={entries}
        noteSettings={noteSettings}
        onSaveBaseBalance={onUpdateNoteSettings}
        onOpenBaseNote={onOpenNote}
      />

      <BudgetTodayDrawer
        open={todayDrawerOpen}
        onClose={() => setTodayDrawerOpen(false)}
        today={today}
        entries={entries}
        tasks={tasks}
        noteSettings={noteSettings}
        onToggleTask={onToggleTask}
        onEditEntry={setEditingEntry}
        onLogForToday={() => {
          setFormDay(today);
          window.setTimeout(() => quickItemInputRef.current?.focus(), 60);
        }}
        onOpenDailyNote={
          isObsidian && onOpenNote
            ? () => onOpenNote(todayNotePath)
            : onOpenDailyNoteModal
              ? () => onOpenDailyNoteModal(today)
              : onOpenNote
                ? () => onOpenNote(todayNotePath)
                : undefined
        }
      />
    </main>
  );
};
