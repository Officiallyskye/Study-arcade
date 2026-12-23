import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck2,
  Check,
  ExternalLink,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { VaultTask } from '@/src/lib/arcade';
import {
  BudgetEntry,
  BudgetEntryKind,
  BudgetEntryPatch,
  BudgetHubNoteSettings,
  computeTodayBudgetSnapshot,
  computeWalletBreakdown,
  formatMoney,
} from '@/src/lib/budget-hub';
import { PageMarginPreset } from '@/src/lib/hero-modules';
import { GBA_SHELL_PRESETS } from '@/src/lib/subject-note';

interface BudgetSettingsModalProps {
  open: boolean;
  onClose: () => void;
  noteSettings: BudgetHubNoteSettings;
  pageMargin: PageMarginPreset;
  onChangePageMargin?: (preset: PageMarginPreset) => void;
  onSaveSettings: (patch: Partial<BudgetHubNoteSettings>) => void | Promise<void>;
}

const MARGIN_PRESETS: Array<{ id: PageMarginPreset; label: string }> = [
  { id: 'edge', label: 'Edge' },
  { id: 'wide', label: 'Wide' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'cozy', label: 'Cozy' },
  { id: 'focused', label: 'Focused' },
];

export const BudgetSettingsModal: React.FC<BudgetSettingsModalProps> = ({
  open,
  onClose,
  noteSettings,
  pageMargin,
  onChangePageMargin,
  onSaveSettings,
}) => {
  const [weeklyBudget, setWeeklyBudget] = useState(String(noteSettings.weeklyBudget ?? 0));
  const [startingBalance, setStartingBalance] = useState(
    noteSettings.startingBalance !== null ? String(noteSettings.startingBalance) : '',
  );
  const [startingDate, setStartingDate] = useState(noteSettings.startingDate ?? '');
  const [dailyFolder, setDailyFolder] = useState(noteSettings.dailyFolder);
  const [spentHeading, setSpentHeading] = useState(noteSettings.spentHeading);
  const [receivedHeading, setReceivedHeading] = useState(noteSettings.receivedHeading);
  const [weekStart, setWeekStart] = useState<number>(noteSettings.weekStart);
  const [categoriesText, setCategoriesText] = useState(noteSettings.categories.join(', '));
  const [sourcesText, setSourcesText] = useState(noteSettings.incomeSources.join(', '));
  const [shell, setShell] = useState(noteSettings.shell);

  useEffect(() => {
    if (!open) return;
    setWeeklyBudget(String(noteSettings.weeklyBudget ?? 0));
    setStartingBalance(
      noteSettings.startingBalance !== null ? String(noteSettings.startingBalance) : '',
    );
    setStartingDate(noteSettings.startingDate ?? '');
    setDailyFolder(noteSettings.dailyFolder);
    setSpentHeading(noteSettings.spentHeading);
    setReceivedHeading(noteSettings.receivedHeading);
    setWeekStart(noteSettings.weekStart);
    setCategoriesText(noteSettings.categories.join(', '));
    setSourcesText(noteSettings.incomeSources.join(', '));
    setShell(noteSettings.shell);
  }, [open, noteSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBudget = Number(weeklyBudget.replace(/[₱,\s]/g, ''));
    const parsedStartBal = startingBalance.trim()
      ? Number(startingBalance.replace(/[₱,\s]/g, ''))
      : null;

    const cats = categoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const srcs = sourcesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await onSaveSettings({
      weeklyBudget: Number.isFinite(parsedBudget) && parsedBudget >= 0 ? parsedBudget : 0,
      startingBalance:
        parsedStartBal !== null && Number.isFinite(parsedStartBal) ? parsedStartBal : null,
      startingDate: startingDate.trim() || null,
      dailyFolder: dailyFolder.trim().replace(/^\/+|\/+$/g, '') || '02 - Personal/Daily',
      spentHeading: spentHeading.trim() || 'Spent',
      receivedHeading: receivedHeading.trim() || 'Received',
      weekStart,
      categories: cats.length > 0 ? cats : noteSettings.categories,
      incomeSources: srcs.length > 0 ? srcs : noteSettings.incomeSources,
      shell,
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Budget Hub Settings"
          onClick={onClose}
        >
          <motion.form
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 pb-7 shadow-[0_8px_0_0_var(--shadow-ink)]"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="font-pixel text-[10px] text-terra-deep">BUDGET PROPERTIES</span>
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Budget Configuration
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close budget settings"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Weekly Budget ({noteSettings.currency})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weeklyBudget}
                  onChange={(e) => setWeeklyBudget(e.target.value)}
                  placeholder="1500"
                  className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Base Balance ({noteSettings.currency})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={startingBalance}
                  onChange={(e) => setStartingBalance(e.target.value)}
                  placeholder="700"
                  className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Balance Start Date
                </span>
                <input
                  type="date"
                  value={startingDate}
                  onChange={(e) => setStartingDate(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>

              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">Week Starts On</span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border-2 border-line bg-paper p-1">
                  {[
                    { val: 1, label: 'Monday' },
                    { val: 7, label: 'Sunday' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setWeekStart(opt.val)}
                      className={`min-h-[34px] rounded-lg border-2 text-xs font-semibold transition-colors cursor-pointer ${
                        weekStart === opt.val
                          ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block sm:col-span-3">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Daily Notes Folder
                </span>
                <input
                  type="text"
                  value={dailyFolder}
                  onChange={(e) => setDailyFolder(e.target.value)}
                  placeholder="02 - Personal/Daily"
                  className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-3 sm:grid sm:grid-cols-2 sm:gap-3">
                <div>
                  <span className="font-pixel text-[10px] text-muted-foreground">
                    Spent Heading
                  </span>
                  <input
                    type="text"
                    value={spentHeading}
                    onChange={(e) => setSpentHeading(e.target.value)}
                    placeholder="Spent"
                    className="mt-1.5 h-10 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
                  />
                </div>
                <div className="mt-2 sm:mt-0">
                  <span className="font-pixel text-[10px] text-muted-foreground">
                    Received Heading
                  </span>
                  <input
                    type="text"
                    value={receivedHeading}
                    onChange={(e) => setReceivedHeading(e.target.value)}
                    placeholder="Received"
                    className="mt-1.5 h-10 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
                  />
                </div>
              </label>
            </div>

            <label className="mt-3.5 block">
              <span className="font-pixel text-[10px] text-muted-foreground">
                Categories (comma separated)
              </span>
              <input
                type="text"
                value={categoriesText}
                onChange={(e) => setCategoriesText(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
              />
            </label>

            <label className="mt-3 block">
              <span className="font-pixel text-[10px] text-muted-foreground">
                Income Sources (comma separated)
              </span>
              <input
                type="text"
                value={sourcesText}
                onChange={(e) => setSourcesText(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
              />
            </label>

            <div className="mt-4">
              <span className="font-pixel text-[10px] text-muted-foreground">Console Shell</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {GBA_SHELL_PRESETS.map((opt) => {
                  const active = shell === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShell(opt.id)}
                      title={opt.label}
                      className={`flex h-9 items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-semibold cursor-pointer ${
                        active
                          ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-line bg-paper text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-outline"
                        style={{ background: opt.swatch }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {onChangePageMargin && (
              <div className="mt-4">
                <span className="font-pixel text-[10px] text-muted-foreground">Page Width</span>
                <div className="mt-1.5 grid grid-cols-5 gap-1 rounded-xl border-2 border-line bg-paper p-1">
                  {MARGIN_PRESETS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangePageMargin(m.id)}
                      className={`min-h-[34px] rounded-lg border-2 text-[11px] font-semibold cursor-pointer ${
                        pageMargin === m.id
                          ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border-2 border-line bg-paper px-4 text-sm font-semibold text-foreground hover:border-outline cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="keycap min-h-[42px] rounded-xl border-2 border-outline bg-terra px-5 text-sm font-bold text-white cursor-pointer"
              >
                Save configuration
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface BudgetEntryModalProps {
  entry: BudgetEntry | null;
  currency: string;
  categories: string[];
  sources: string[];
  onClose: () => void;
  onSave: (entryId: string, patch: BudgetEntryPatch) => void | Promise<void>;
  onDelete: (entryId: string) => void | Promise<void>;
  onOpenDailyNote?: (notePath: string, newLeaf?: boolean) => void;
}

export const BudgetEntryModal: React.FC<BudgetEntryModalProps> = ({
  entry,
  currency,
  categories,
  sources,
  onClose,
  onSave,
  onDelete,
  onOpenDailyNote,
}) => {
  const [kind, setKind] = useState<BudgetEntryKind>('spend');
  const [item, setItem] = useState('');
  const [amount, setAmount] = useState('');
  const [tag, setTag] = useState('');
  const [day, setDay] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setKind(entry.kind);
    setItem(entry.item);
    setAmount(String(entry.amount));
    setTag(entry.kind === 'spend' ? entry.category : entry.source);
    setDay(entry.day);
    setConfirmDelete(false);
  }, [entry]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entry) return;
    const parsedAmt = parseFloat(amount.replace(/[₱,\s]/g, ''));
    if (!(parsedAmt > 0) || !item.trim()) return;
    await onSave(entry.id, {
      kind,
      item: item.trim(),
      amount: parsedAmt,
      tag: tag.trim() || 'Other',
      day: day || entry.day,
    });
    onClose();
  };

  const quickTags = kind === 'spend' ? categories : sources;

  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Budget Entry"
          onClick={onClose}
        >
          <motion.form
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 pb-7 shadow-[0_8px_0_0_var(--shadow-ink)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-pixel text-[10px] text-terra-deep">DAILY NOTE ENTRY</span>
                <h3 className="font-display text-xl font-bold text-foreground">Edit Entry</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close entry editor"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl border-2 border-line bg-paper p-1">
              {(
                [
                  { id: 'spend', label: 'Spent' },
                  { id: 'recv', label: 'Received' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setKind(tab.id);
                    setTag(tab.id === 'spend' ? categories[0] ?? 'Other' : sources[0] ?? 'Other');
                  }}
                  className={`min-h-[36px] rounded-lg border-2 text-xs font-semibold cursor-pointer ${
                    kind === tab.id
                      ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block sm:col-span-2">
                <span className="font-pixel text-[10px] text-muted-foreground">Item</span>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => setItem(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Amount ({currency})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-bold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  {kind === 'spend' ? 'Category' : 'Source'}
                </span>
                <input
                  type="text"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">Date</span>
                <input
                  type="date"
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {quickTags.slice(0, 10).map((t) => {
                const active = tag.toLowerCase() === t.toLowerCase();
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTag(t)}
                    className={`min-h-[32px] rounded-xl border-2 px-2.5 text-xs font-semibold cursor-pointer ${
                      active
                        ? 'border-outline bg-terra-soft text-terra-deep'
                        : 'border-line bg-paper text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    await onDelete(entry.id);
                    onClose();
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-semibold cursor-pointer ${
                    confirmDelete
                      ? 'border-outline bg-terra text-white'
                      : 'border-line bg-paper text-terra-deep hover:border-outline'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{confirmDelete ? 'Confirm remove' : 'Remove'}</span>
                </button>
                {onOpenDailyNote && entry.path && (
                  <button
                    type="button"
                    onClick={(e) => onOpenDailyNote(entry.path, e.metaKey || e.ctrlKey)}
                    className="min-h-[40px] rounded-xl border-2 border-line bg-paper px-3 text-xs font-semibold text-foreground hover:border-outline cursor-pointer"
                  >
                    Open daily note
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="keycap min-h-[40px] rounded-xl border-2 border-outline bg-teal px-4 text-sm font-bold text-white cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface BudgetWalletModalProps {
  open: boolean;
  onClose: () => void;
  entries: BudgetEntry[];
  noteSettings: BudgetHubNoteSettings;
  onSaveBaseBalance: (patch: Partial<BudgetHubNoteSettings>) => void | Promise<void>;
  onOpenBaseNote?: (notePath: string, newLeaf?: boolean) => void;
}

export const BudgetWalletModal: React.FC<BudgetWalletModalProps> = ({
  open,
  onClose,
  entries,
  noteSettings,
  onSaveBaseBalance,
  onOpenBaseNote,
}) => {
  const [startingBalance, setStartingBalance] = useState(
    noteSettings.startingBalance !== null ? String(noteSettings.startingBalance) : '',
  );
  const [startingDate, setStartingDate] = useState(noteSettings.startingDate ?? '');
  const [weeklyBudget, setWeeklyBudget] = useState(String(noteSettings.weeklyBudget ?? 0));

  useEffect(() => {
    if (!open) return;
    setStartingBalance(
      noteSettings.startingBalance !== null ? String(noteSettings.startingBalance) : '',
    );
    setStartingDate(noteSettings.startingDate ?? '');
    setWeeklyBudget(String(noteSettings.weeklyBudget ?? 0));
  }, [open, noteSettings]);

  const previewSettings = useMemo<BudgetHubNoteSettings>(() => {
    const parsedBal = startingBalance.trim()
      ? Number(startingBalance.replace(/[₱,\s]/g, ''))
      : null;
    return {
      ...noteSettings,
      startingBalance: parsedBal !== null && Number.isFinite(parsedBal) ? parsedBal : null,
      startingDate: startingDate.trim() || null,
    };
  }, [noteSettings, startingBalance, startingDate]);

  const breakdown = useMemo(
    () => computeWalletBreakdown(entries, previewSettings),
    [entries, previewSettings],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBal = startingBalance.trim()
      ? Number(startingBalance.replace(/[₱,\s]/g, ''))
      : null;
    const parsedBudget = Number(weeklyBudget.replace(/[₱,\s]/g, ''));
    await onSaveBaseBalance({
      startingBalance: parsedBal !== null && Number.isFinite(parsedBal) ? parsedBal : null,
      startingDate: startingDate.trim() || null,
      weeklyBudget:
        Number.isFinite(parsedBudget) && parsedBudget >= 0
          ? parsedBudget
          : noteSettings.weeklyBudget,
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Wallet and Base Balance"
          onClick={onClose}
        >
          <motion.form
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 pb-7 shadow-[0_8px_0_0_var(--shadow-ink)]"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="font-pixel text-[10px] text-teal-deep">WALLET LEDGER</span>
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Wallet &amp; Base Balance
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close wallet dialog"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Balance Math Breakdown Card */}
            <div className="mt-4 rounded-2xl border-2 border-outline bg-paper p-3.5 shadow-[0_3px_0_0_var(--shadow-ink)]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-pixel text-[9px] text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5 text-teal-deep" />
                  <span>CURRENT WALLET</span>
                </span>
                <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                  {breakdown.startingDate
                    ? `${breakdown.countSinceDate} entries since ${breakdown.startingDate}`
                    : `${breakdown.countSinceDate} logged entries`}
                </span>
              </div>

              <p
                className={`mt-1 font-display text-3xl font-bold tabular-nums ${
                  breakdown.walletBalance >= 0 ? 'text-teal-deep' : 'text-terra-deep'
                }`}
              >
                {formatMoney(breakdown.walletBalance, noteSettings.currency, noteSettings.locale)}
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-2.5 text-xs tabular-nums">
                <div>
                  <span className="block font-pixel text-[8px] text-muted-foreground">BASE</span>
                  <span className="font-bold text-foreground">
                    {formatMoney(
                      breakdown.startingBalance,
                      noteSettings.currency,
                      noteSettings.locale,
                      0,
                    )}
                  </span>
                </div>
                <div>
                  <span className="block font-pixel text-[8px] text-teal-deep">+ RECEIVED</span>
                  <span className="font-bold text-teal-deep">
                    +
                    {formatMoney(
                      breakdown.totalReceived,
                      noteSettings.currency,
                      noteSettings.locale,
                      0,
                    )}
                  </span>
                </div>
                <div>
                  <span className="block font-pixel text-[8px] text-terra-deep">- SPENT</span>
                  <span className="font-bold text-terra-deep">
                    -
                    {formatMoney(
                      breakdown.totalSpent,
                      noteSettings.currency,
                      noteSettings.locale,
                      0,
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Starting Balance ({noteSettings.currency})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={startingBalance}
                  onChange={(e) => setStartingBalance(e.target.value)}
                  placeholder="700"
                  className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-pixel text-[10px] text-muted-foreground">Start Date</span>
                <input
                  type="date"
                  value={startingDate}
                  onChange={(e) => setStartingDate(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3 text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Weekly Budget Target ({noteSettings.currency})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weeklyBudget}
                  onChange={(e) => setWeeklyBudget(e.target.value)}
                  placeholder="1500"
                  className="mt-1.5 h-11 w-full rounded-xl border-2 border-line bg-paper px-3.5 text-sm font-semibold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              {onOpenBaseNote && noteSettings.baseBalancePath ? (
                <button
                  type="button"
                  onClick={(e) =>
                    onOpenBaseNote(noteSettings.baseBalancePath, e.metaKey || e.ctrlKey)
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-line bg-paper px-3 text-xs font-semibold text-foreground hover:border-outline cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Base Balance note</span>
                </button>
              ) : (
                <span />
              )}

              <button
                type="submit"
                className="keycap min-h-[42px] rounded-xl border-2 border-outline bg-teal px-4 text-sm font-bold text-white cursor-pointer"
              >
                Save base balance
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface BudgetTodayDrawerProps {
  open: boolean;
  onClose: () => void;
  today: string;
  entries: BudgetEntry[];
  tasks?: VaultTask[];
  noteSettings: BudgetHubNoteSettings;
  onToggleTask?: (taskId: string) => void | Promise<void>;
  onEditEntry: (entry: BudgetEntry) => void;
  onLogForToday: () => void;
  onOpenDailyNote?: () => void;
}

export const BudgetTodayDrawer: React.FC<BudgetTodayDrawerProps> = ({
  open,
  onClose,
  today,
  entries,
  tasks = [],
  noteSettings,
  onToggleTask,
  onEditEntry,
  onLogForToday,
  onOpenDailyNote,
}) => {
  const snapshot = useMemo(
    () => computeTodayBudgetSnapshot(entries, today, noteSettings),
    [entries, today, noteSettings],
  );

  const todayTasks = useMemo(() => {
    const dueOrScheduled = tasks.filter(
      (t) =>
        (!t.done && (t.scheduled === today || t.due === today)) ||
        (t.done && t.doneDate === today),
    );
    return [...dueOrScheduled].sort((a, b) => Number(a.done) - Number(b.done));
  }, [tasks, today]);

  const formattedDate = useMemo(() => {
    const d = new Date(`${today}T00:00:00`);
    return Number.isNaN(d.getTime())
      ? today
      : d.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
  }, [today]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-label="Today Summary Drawer"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l-[3px] border-outline bg-background shadow-[-8px_0_24px_rgba(0,0,0,0.28)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b-2 border-line bg-paper px-4 py-3.5">
              <div>
                <span className="font-pixel text-[9px] text-terra-deep">DAILY SNAPSHOT</span>
                <h2 className="font-display text-xl font-bold text-foreground">
                  Today · {formattedDate}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close today drawer"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* 3 Today Readout Tiles */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border-2 border-line bg-paper p-2.5">
                  <span className="flex items-center gap-1 font-pixel text-[8px] text-terra-deep">
                    <ArrowUpRight className="h-3 w-3 shrink-0" />
                    <span>SPENT</span>
                  </span>
                  <p className="mt-0.5 font-display text-lg font-bold text-foreground tabular-nums truncate">
                    {formatMoney(snapshot.spent, noteSettings.currency, noteSettings.locale, 0)}
                  </p>
                </div>

                <div className="rounded-xl border-2 border-line bg-paper p-2.5">
                  <span className="flex items-center gap-1 font-pixel text-[8px] text-teal-deep">
                    <ArrowDownLeft className="h-3 w-3 shrink-0" />
                    <span>RECEIVED</span>
                  </span>
                  <p className="mt-0.5 font-display text-lg font-bold text-foreground tabular-nums truncate">
                    {formatMoney(
                      snapshot.received,
                      noteSettings.currency,
                      noteSettings.locale,
                      0,
                    )}
                  </p>
                </div>

                <div className="rounded-xl border-2 border-line bg-paper p-2.5">
                  <span className="font-pixel text-[8px] text-muted-foreground">NET TODAY</span>
                  <p
                    className={`mt-0.5 font-display text-lg font-bold tabular-nums truncate ${
                      snapshot.net >= 0 ? 'text-teal-deep' : 'text-terra-deep'
                    }`}
                  >
                    {snapshot.net > 0 ? '+' : ''}
                    {formatMoney(snapshot.net, noteSettings.currency, noteSettings.locale, 0)}
                  </p>
                </div>
              </div>

              {/* Today Category Mix Bar */}
              {snapshot.spent > 0 && snapshot.categories.length > 0 && (
                <div className="rounded-2xl border-2 border-line bg-paper p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="font-pixel text-[9px] text-muted-foreground">
                      TODAY MIX
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {snapshot.spendEntries.length}{' '}
                      {snapshot.spendEntries.length === 1 ? 'expense' : 'expenses'}
                    </span>
                  </div>
                  <div className="mt-2 flex h-3 w-full overflow-hidden rounded-lg border border-outline bg-surface-card">
                    {snapshot.categories.map((cat) => (
                      <div
                        key={cat.name}
                        style={{
                          width: `${Math.max(cat.pct, 4)}%`,
                          backgroundColor: cat.color,
                        }}
                        title={`${cat.name}: ${formatMoney(cat.total, noteSettings.currency, noteSettings.locale, 0)}`}
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {snapshot.categories.map((cat) => (
                      <span
                        key={cat.name}
                        className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-outline/40"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span>{cat.name}</span>
                        <span className="text-muted-foreground">{cat.pct}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Today's Logged Transactions */}
              <section aria-label="Today's transactions" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-pixel text-[10px] text-muted-foreground">
                    LOGGED TODAY
                  </h3>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {snapshot.spendEntries.length + snapshot.recvEntries.length} items
                  </span>
                </div>

                {snapshot.spendEntries.length === 0 && snapshot.recvEntries.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-line bg-paper p-4 text-center text-xs font-medium text-muted-foreground">
                    No spending or income logged for today yet.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {[...snapshot.spendEntries, ...snapshot.recvEntries].map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditEntry(entry);
                        }}
                        className="flex w-full min-h-[44px] items-center justify-between gap-2.5 rounded-xl border-2 border-line bg-surface-card px-3 py-2 text-left hover:border-outline cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {entry.item}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {entry.kind === 'spend'
                              ? entry.category || 'Expense'
                              : entry.source || 'Income'}
                          </p>
                        </div>
                        <span
                          className={`font-display text-sm font-bold tabular-nums shrink-0 ${
                            entry.kind === 'recv' ? 'text-teal-deep' : 'text-foreground'
                          }`}
                        >
                          {entry.kind === 'recv' ? '+' : ''}
                          {formatMoney(entry.amount, noteSettings.currency, noteSettings.locale)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Today's Tasks */}
              <section aria-label="Today's tasks" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-pixel text-[10px] text-muted-foreground">TODAY TASKS</h3>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {todayTasks.filter((t) => !t.done).length} open
                  </span>
                </div>

                {todayTasks.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-line bg-paper p-4 text-center text-xs font-medium text-muted-foreground">
                    No tasks scheduled or due today.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {todayTasks.slice(0, 8).map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        disabled={!onToggleTask}
                        onClick={() => onToggleTask?.(task.id)}
                        className="flex w-full min-h-[42px] items-center gap-2.5 rounded-xl border-2 border-line bg-surface-card px-3 py-2 text-left hover:border-outline cursor-pointer disabled:cursor-default"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                            task.done
                              ? 'border-teal bg-teal text-white'
                              : 'border-outline/50 bg-paper text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                        <span
                          className={`min-w-0 flex-1 truncate text-sm font-medium ${
                            task.done ? 'line-through text-muted-foreground' : 'text-foreground'
                          }`}
                        >
                          {task.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center gap-2 border-t-2 border-line bg-paper p-4">
              <button
                type="button"
                onClick={() => {
                  onLogForToday();
                  onClose();
                }}
                className="keycap inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-terra px-3.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" strokeWidth={2.6} />
                <span>Log for today</span>
              </button>

              {onOpenDailyNote && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDailyNote();
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-3.5 text-xs font-bold text-foreground hover:bg-teal-soft cursor-pointer whitespace-nowrap"
                >
                  <CalendarCheck2 className="h-4 w-4 text-teal-deep" />
                  <span>Open Daily Note</span>
                </button>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
