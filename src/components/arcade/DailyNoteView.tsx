import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Annoyed,
  ArrowDownLeft,
  ArrowUpRight,
  Battery,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  Bed,
  BookOpen,
  Building,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  CloudRain,
  CloudSun,
  Coffee,
  ExternalLink,
  Footprints,
  Frown,
  GraduationCap,
  Heart,
  Hospital,
  House,
  Image as ImageIcon,
  Laugh,
  MapPin,
  Meh,
  Minus,
  Moon,
  PartyPopper,
  PenLine,
  Pencil,
  Plus,
  School,
  Search,
  SlidersHorizontal,
  Smile,
  Snowflake,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  ThermometerSun,
  Tornado,
  Trash2,
  Wallet,
  Wind,
  X,
} from 'lucide-react';
import { SubjectDeck, VaultTask } from '@/src/lib/arcade';
import {
  BudgetEntry,
  BudgetEntryKind,
  BudgetEntryPatch,
  DEFAULT_BUDGET_CATEGORIES,
  DEFAULT_INCOME_SOURCES,
  NewBudgetEntryPayload,
  cleanBudgetFieldText,
  formatMoney,
} from '@/src/lib/budget-hub';
import {
  DEFAULT_DAILY_UI_SETTINGS,
  DEFAULT_QUICK_PROMPTS,
  DailyCheckIn,
  DailyContextData,
  DailyPropertyKey,
  DailyUiSettings,
  TimeOfDayBand,
  formatDailyHeaderDates,
  getSliderTone,
  getTimeOfDayBand,
  getTimeOfDayLabel,
  normalizeDailyUiSettings,
} from '@/src/lib/daily-note';
import { VaultImageCandidate } from '@/src/lib/subject-note';

export interface DailyNoteViewProps {
  data: DailyContextData;
  todayISO?: string;
  currency?: string;
  locale?: string;
  categories?: string[];
  incomeSources?: string[];
  dailyUiSettings?: Partial<DailyUiSettings>;
  isObsidian?: boolean;
  inDrawer?: boolean;
  onClose?: () => void;
  onNavigateDay?: (delta: -1 | 0 | 1) => void;
  onUpdateProperty: (key: DailyPropertyKey, value: string | number | null) => void | Promise<void>;
  onAddBudgetEntry?: (payload: NewBudgetEntryPayload) => void | Promise<void>;
  onUpdateBudgetEntry?: (entryId: string, patch: BudgetEntryPatch) => void | Promise<void>;
  onDeleteBudgetEntry?: (entryId: string) => void | Promise<void>;
  onToggleTask?: (taskId: string) => void | Promise<void>;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onOpenBudgetHub?: (newLeaf?: boolean) => void;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onResolveAssetUrl?: (raw: string) => string | undefined;
}

const ICON_MAP: Record<string, React.FC<{ className?: string; strokeWidth?: number }>> = {
  LiLaugh: Laugh,
  LiSmile: Smile,
  LiMeh: Meh,
  LiFrown: Frown,
  LiAnnoyed: Annoyed,
  LiBatteryFull: BatteryFull,
  LiBatteryMedium: BatteryMedium,
  LiBatteryLow: BatteryLow,
  LiSchool: School,
  LiStethoscope: Stethoscope,
  LiBookOpen: BookOpen,
  LiBed: Bed,
  LiPartyPopper: PartyPopper,
  LiStar: Star,
  LiSun: Sun,
  LiCloudSun: CloudSun,
  LiCloudRain: CloudRain,
  LiCloudLightning: CloudLightning,
  LiSnowflake: Snowflake,
  LiTornado: Tornado,
  LiThermometerSun: ThermometerSun,
  LiWind: Wind,
  LiHouse: House,
  LiBuilding: Building,
  LiGraduationCap: GraduationCap,
  LiHospital: Hospital,
  LiCoffee: Coffee,
  LiFootprints: Footprints,
  LiHeart: Heart,
  LiSparkles: Sparkles,
  LiPenLine: PenLine,
};

function renderDailyIcon(name?: string, className = 'h-3.5 w-3.5') {
  const Icon = (name && ICON_MAP[name]) || Sparkles;
  return <Icon className={className} />;
}

function todGradientClass(band: TimeOfDayBand): string {
  switch (band) {
    case 'morning':
      return 'bg-[radial-gradient(ellipse_at_85%_10%,rgba(245,176,102,0.38),transparent_58%),radial-gradient(ellipse_at_10%_90%,rgba(47,164,160,0.16),transparent_60%)]';
    case 'afternoon':
      return 'bg-[radial-gradient(ellipse_at_85%_10%,rgba(47,164,160,0.28),transparent_60%),radial-gradient(ellipse_at_15%_95%,rgba(214,93,46,0.14),transparent_60%)]';
    case 'evening':
      return 'bg-[radial-gradient(ellipse_at_85%_10%,rgba(214,93,46,0.34),transparent_58%),radial-gradient(ellipse_at_12%_90%,rgba(124,92,191,0.22),transparent_62%)]';
    case 'night':
      return 'bg-[radial-gradient(ellipse_at_80%_10%,rgba(104,88,186,0.32),transparent_60%),radial-gradient(ellipse_at_15%_90%,rgba(47,164,160,0.18),transparent_60%)]';
  }
}

function toneAccentStyles(tone: 'terra' | 'teal' | 'green' | 'violet' | 'neutral') {
  switch (tone) {
    case 'green':
      return {
        text: 'text-green',
        bg: 'bg-green',
        soft: 'bg-green/15 border-green/50',
        range: 'accent-green',
        hex: '#2e9e62',
      };
    case 'teal':
      return {
        text: 'text-teal-deep',
        bg: 'bg-teal',
        soft: 'bg-teal-soft border-teal/50',
        range: 'accent-teal',
        hex: '#2fa4a0',
      };
    case 'violet':
      return {
        text: 'text-violet',
        bg: 'bg-violet',
        soft: 'bg-violet/15 border-violet/50',
        range: 'accent-violet',
        hex: '#7c5cbf',
      };
    case 'terra':
      return {
        text: 'text-terra-deep',
        bg: 'bg-terra',
        soft: 'bg-terra-soft border-terra/50',
        range: 'accent-terra',
        hex: '#d65d2e',
      };
    default:
      return {
        text: 'text-muted-foreground',
        bg: 'bg-foreground',
        soft: 'bg-surface-card border-line',
        range: 'accent-foreground',
        hex: '#7d756d',
      };
  }
}

interface ScaleSliderProps {
  label: string;
  options: Record<string, string>;
  value: string;
  isEnergy?: boolean;
  onChange: (next: string | null) => void;
}

const TactileScaleSlider: React.FC<ScaleSliderProps> = ({
  label,
  options,
  value,
  isEnergy = false,
  onChange,
}) => {
  const keys = Object.keys(options);
  const idx = keys.indexOf(value);
  const hasVal = idx !== -1;
  const activeIdx = hasVal ? idx : Math.floor((keys.length - 1) / 2);
  const tone = hasVal ? getSliderTone(idx, keys.length) : 'neutral';
  const accent = toneAccentStyles(tone);
  const pct = keys.length > 1 && hasVal ? (activeIdx / (keys.length - 1)) * 100 : 0;

  const isHighFirst = /^(high|full|great|max)/i.test(keys[0] ?? '');
  const filledBars = !hasVal ? 0 : isHighFirst ? keys.length - idx : idx + 1;

  return (
    <div className={`rounded-2xl border-2 p-3.5 transition-colors ${accent.soft}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-pixel text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <div className="flex items-center gap-2">
          <motion.span
            key={hasVal ? value : 'empty'}
            initial={{ scale: 0.72, opacity: 0.5 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 460, damping: 22 }}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border-2 border-outline ${
              hasVal ? `${accent.bg} text-white` : 'bg-paper text-muted-foreground'
            }`}
          >
            {hasVal ? (
              renderDailyIcon(options[value], 'h-4 w-4')
            ) : isEnergy ? (
              <Battery className="h-4 w-4" />
            ) : (
              <Smile className="h-4 w-4" />
            )}
          </motion.span>
          <span className="font-display text-sm font-bold text-foreground">
            {hasVal ? value : 'Slide or tap'}
          </span>
          {isEnergy && (
            <span className="inline-flex items-end gap-0.5 h-4" aria-hidden="true">
              {keys.map((_, bi) => (
                <motion.span
                  key={bi}
                  animate={{
                    opacity: bi < filledBars ? 1 : 0.28,
                    scaleY: bi < filledBars ? 1 : 0.75,
                  }}
                  transition={{ duration: 0.18 }}
                  style={{ height: `${8 + bi * 3}px` }}
                  className={`w-1.5 origin-bottom rounded-[2px] ${
                    bi < filledBars ? accent.bg : 'bg-muted-foreground'
                  }`}
                />
              ))}
            </span>
          )}
          {hasVal && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="ml-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Custom tactile slider track */}
      <div className="relative mt-3 flex h-7 items-center">
        <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-outline/30 bg-paper">
          <div
            className={`h-full transition-[width] duration-150 ${accent.bg}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, keys.length - 1)}
          step={1}
          value={activeIdx}
          aria-label={label}
          onChange={(e) => {
            const nextKey = keys[Number(e.target.value)];
            if (nextKey) onChange(nextKey);
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        <motion.div
          animate={{
            left: `${keys.length > 1 ? (activeIdx / (keys.length - 1)) * 100 : 50}%`,
            scale: hasVal ? 1 : 0.85,
          }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
          className={`pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-outline shadow-[0_2px_0_0_var(--shadow-ink)] ${
            hasVal ? accent.bg : 'bg-paper'
          }`}
        />
      </div>

      {/* Clickable stops with icons */}
      <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${keys.length}, minmax(0, 1fr))` }}>
        {keys.map((optKey) => {
          const active = value === optKey;
          return (
            <button
              key={optKey}
              type="button"
              onClick={() => onChange(active ? null : optKey)}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1 py-1.5 text-[11px] font-semibold transition-transform active:scale-95 cursor-pointer ${
                active
                  ? `border-outline ${accent.bg} text-white shadow-[0_2px_0_0_var(--shadow-ink)]`
                  : 'border-transparent bg-paper/75 text-muted-foreground hover:border-line hover:text-foreground'
              }`}
            >
              {renderDailyIcon(options[optKey], 'h-3.5 w-3.5')}
              <span className="truncate max-w-full">{optKey}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface SleepGaugeProps {
  value: number | null;
  onChange: (next: number | null) => void;
}

const SleepArcGauge: React.FC<SleepGaugeProps> = ({ value, onChange }) => {
  const has = value !== null && Number.isFinite(value);
  const hours = has ? Math.min(14, Math.max(0, value)) : 0;
  const totalLen = Math.PI * 72; // r = 72
  const zStart = 7 / 14;
  const zLen = (9 - 7) / 14;

  let tone: 'terra' | 'teal' | 'green' | 'violet' | 'neutral' = 'neutral';
  let cue = 'Slide to log';
  if (has) {
    if (hours < 5.5) {
      tone = 'terra';
      cue = 'Short rest';
    } else if (hours < 7) {
      tone = 'teal';
      cue = 'Light rest';
    } else if (hours <= 9.5) {
      tone = 'green';
      cue = 'Restful';
    } else {
      tone = 'violet';
      cue = 'Extra long';
    }
  }
  const accent = toneAccentStyles(tone);

  const nudge = (delta: number) => {
    const base = has ? hours : 7.5;
    onChange(Math.min(14, Math.max(0, Math.round((base + delta) * 2) / 2)));
  };

  return (
    <div className="rounded-2xl border-2 border-line bg-paper p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-pixel text-[10px] uppercase tracking-wider text-muted-foreground">
          <Moon className="h-3.5 w-3.5 text-violet" />
          <span>Sleep</span>
        </span>
        {has && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-col items-center gap-3 sm:flex-row sm:items-center">
        <div className="relative h-[100px] w-[176px] shrink-0">
          <svg viewBox="0 0 180 104" className="h-full w-full overflow-visible">
            <path
              d="M 18 90 A 72 72 0 0 1 162 90"
              fill="none"
              stroke="var(--line)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 18 90 A 72 72 0 0 1 162 90"
              fill="none"
              stroke="var(--green)"
              strokeOpacity="0.28"
              strokeWidth="12"
              strokeDasharray={`${zLen * totalLen} ${totalLen}`}
              strokeDashoffset={`${-zStart * totalLen}`}
            />
            <motion.path
              d="M 18 90 A 72 72 0 0 1 162 90"
              fill="none"
              stroke={accent.hex}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={totalLen}
              animate={{ strokeDashoffset: totalLen * (1 - (has ? hours / 14 : 0)) }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            />
          </svg>
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center">
            <span className="font-display text-2xl font-bold leading-none text-foreground tabular-nums">
              {has ? `${hours} h` : '— h'}
            </span>
            <span className={`mt-1 text-[11px] font-semibold ${accent.text}`}>{cue}</span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease sleep hours"
              onClick={() => nudge(-0.5)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer active:translate-y-[1px]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <div className="relative flex h-7 flex-1 items-center">
              <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-outline/30 bg-surface-card">
                <div
                  className={`h-full transition-[width] duration-150 ${accent.bg}`}
                  style={{ width: `${has ? (hours / 14) * 100 : 0}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={has ? hours : 7.5}
                aria-label="Sleep hours"
                onChange={(e) => onChange(Number(e.target.value))}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <div
                className={`pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-outline shadow-[0_2px_0_0_var(--shadow-ink)] ${
                  has ? accent.bg : 'bg-paper'
                }`}
                style={{ left: `${((has ? hours : 7.5) / 14) * 100}%` }}
              />
            </div>
            <button
              type="button"
              aria-label="Increase sleep hours"
              onClick={() => nudge(0.5)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer active:translate-y-[1px]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-between px-12 text-[11px] font-medium text-muted-foreground tabular-nums">
            <span>0h</span>
            <span className="font-semibold text-green">7–9h goal</span>
            <span>14h</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DailyNoteView: React.FC<DailyNoteViewProps> = ({
  data,
  todayISO,
  currency = '₱',
  locale = 'en-PH',
  categories = DEFAULT_BUDGET_CATEGORIES,
  incomeSources = DEFAULT_INCOME_SOURCES,
  dailyUiSettings,
  isObsidian = false,
  inDrawer = false,
  onClose,
  onNavigateDay,
  onUpdateProperty,
  onAddBudgetEntry,
  onUpdateBudgetEntry,
  onDeleteBudgetEntry,
  onToggleTask,
  onOpenNote,
  onOpenBudgetHub,
  onSearchVaultImages,
  onResolveAssetUrl,
}) => {
  const cfg = useMemo(
    () => normalizeDailyUiSettings(dailyUiSettings ?? DEFAULT_DAILY_UI_SETTINGS),
    [dailyUiSettings],
  );
  const tracker: DailyCheckIn = data.tracker;
  const header = useMemo(() => formatDailyHeaderDates(data.dayISO), [data.dayISO]);
  const isToday = !todayISO || data.dayISO === todayISO;
  const todBand = cfg.timeOfDayTint ? getTimeOfDayBand() : null;

  const deckMap = useMemo(() => {
    const map = new Map<string, SubjectDeck>();
    for (const d of data.decks) map.set(d.id, d);
    return map;
  }, [data.decks]);

  const highlightRef = useRef<HTMLInputElement | null>(null);
  const journalRef = useRef<HTMLTextAreaElement | null>(null);

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [bannerPickerOpen, setBannerPickerOpen] = useState(false);
  const [bannerSearch, setBannerSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  // Secondary drawers default to collapsed so header + writing entry stay front and center
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const [highlightDraft, setHighlightDraft] = useState(tracker.highlight ?? '');
  const [journalDraft, setJournalDraft] = useState(tracker.journal ?? '');
  const [locationDraft, setLocationDraft] = useState(tracker.location ?? '');
  const [eventDraft, setEventDraft] = useState(tracker.event ?? '');
  const [promptFlash, setPromptFlash] = useState<string | null>(null);

  const [budgetKind, setBudgetKind] = useState<BudgetEntryKind>('spend');
  const [budgetItem, setBudgetItem] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetTag, setBudgetTag] = useState(categories[0] ?? 'Food');
  const [budgetMsg, setBudgetMsg] = useState('');

  const [editingEntry, setEditingEntry] = useState<BudgetEntry | null>(null);
  const [editItem, setEditItem] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editTag, setEditTag] = useState('');
  const [deleteArmed, setDeleteArmed] = useState(false);

  useEffect(() => {
    setHighlightDraft(tracker.highlight ?? '');
  }, [tracker.highlight, data.dayISO]);

  useEffect(() => {
    setJournalDraft(tracker.journal ?? '');
  }, [tracker.journal, data.dayISO]);

  useEffect(() => {
    setLocationDraft(tracker.location ?? '');
  }, [tracker.location, data.dayISO]);

  useEffect(() => {
    setEventDraft(tracker.event ?? '');
  }, [tracker.event, data.dayISO]);

  useEffect(() => {
    setBudgetTag(
      budgetKind === 'spend' ? categories[0] ?? 'Other' : incomeSources[0] ?? 'Other',
    );
  }, [budgetKind, categories, incomeSources]);

  useEffect(() => {
    if (!editingEntry) {
      setDeleteArmed(false);
      return;
    }
    setEditItem(editingEntry.item);
    setEditAmount(String(editingEntry.amount));
    setEditTag(
      editingEntry.kind === 'spend'
        ? editingEntry.category || categories[0] || 'Other'
        : editingEntry.source || incomeSources[0] || 'Other',
    );
    setDeleteArmed(false);
  }, [editingEntry, categories, incomeSources]);

  const resolvedBannerUrl = useMemo(() => {
    if (data.bannerUrl) return data.bannerUrl;
    if (tracker.image && onResolveAssetUrl) return onResolveAssetUrl(tracker.image);
    return undefined;
  }, [data.bannerUrl, tracker.image, onResolveAssetUrl]);

  const imageCandidates = useMemo(() => {
    if (!bannerPickerOpen || !onSearchVaultImages) return [];
    return onSearchVaultImages(bannerSearch).slice(0, 12);
  }, [bannerPickerOpen, bannerSearch, onSearchVaultImages]);

  const todayNet = data.dailyBudgetReceived - data.dailyBudgetSpent;
  const openTodayTasks = data.tasksDueOrScheduledToday.filter((t) => !t.done);
  const doneTodayTasks = useMemo(() => {
    const map = new Map<string, VaultTask>();
    for (const t of data.tasksCompletedToday) map.set(t.id, t);
    for (const t of data.tasksDueOrScheduledToday) {
      if (t.done) map.set(t.id, t);
    }
    return Array.from(map.values());
  }, [data.tasksCompletedToday, data.tasksDueOrScheduledToday]);

  const spendingByCategory = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const entry of data.budgetEntries) {
      if (entry.kind !== 'spend') continue;
      const key = (entry.category || 'Other').trim();
      totals[key] = (totals[key] || 0) + entry.amount;
    }
    return Object.entries(totals)
      .filter(([, value]) => value > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [data.budgetEntries]);

  const checkInSummary: Array<{ icon?: string; text: string }> = useMemo(() => {
    const list: Array<{ icon?: string; text: string }> = [];
    if (tracker.dayType) list.push({ icon: cfg.dayType[tracker.dayType], text: tracker.dayType });
    if (tracker.mood) list.push({ icon: cfg.mood[tracker.mood], text: tracker.mood });
    if (tracker.energy) list.push({ icon: cfg.energy[tracker.energy], text: tracker.energy });
    if (tracker.weather) list.push({ icon: cfg.weather[tracker.weather], text: tracker.weather });
    if (tracker.sleepHours !== null && tracker.sleepHours !== undefined) {
      list.push({ icon: 'LiMoon', text: `${tracker.sleepHours}h` });
    }
    if (tracker.location) {
      list.push({ icon: cfg.location[tracker.location], text: tracker.location });
    }
    if (tracker.event) list.push({ icon: 'LiSparkles', text: tracker.event });
    return list;
  }, [tracker, cfg]);

  const isSectionOpen = (key: string) =>
    openSections[key] !== undefined ? openSections[key] : !cfg.collapseSecondaryByDefault;

  const toggleSection = (key: string) =>
    setOpenSections((prev) => ({
      ...prev,
      [key]: !(prev[key] !== undefined ? prev[key] : !cfg.collapseSecondaryByDefault),
    }));

  const handleQuickPrompt = (prompt: string) => {
    setPromptFlash(prompt);
    window.setTimeout(() => setPromptFlash(null), 420);
    if (/highlight/i.test(prompt)) {
      highlightRef.current?.focus();
      return;
    }
    const line = `• ${prompt} `;
    const next = journalDraft.trim() ? `${journalDraft.replace(/\s*$/, '')}\n${line}` : line;
    setJournalDraft(next);
    void onUpdateProperty('journal', next);
    window.requestAnimationFrame(() => {
      const el = journalRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(next.length, next.length);
      }
    });
  };

  const handleBudgetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddBudgetEntry) return;
    const cleanedItem = cleanBudgetFieldText(budgetItem);
    const amountNum = Number(budgetAmount.replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setBudgetMsg('Enter an amount first.');
      return;
    }
    const label = cleanedItem || budgetTag || (budgetKind === 'spend' ? 'Expense' : 'Received');
    await onAddBudgetEntry({
      kind: budgetKind,
      item: label,
      amount: Math.round(amountNum * 100) / 100,
      tag: cleanBudgetFieldText(budgetTag) || 'Other',
      day: data.dayISO,
    });
    setBudgetItem('');
    setBudgetAmount('');
    setBudgetMsg(`Added ${label} · ${formatMoney(amountNum, currency, locale)}`);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry || !onUpdateBudgetEntry) return;
    const amountNum = Number(editAmount.replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(amountNum) || amountNum <= 0) return;
    await onUpdateBudgetEntry(editingEntry.id, {
      item: cleanBudgetFieldText(editItem) || editTag || editingEntry.item,
      amount: Math.round(amountNum * 100) / 100,
      tag: cleanBudgetFieldText(editTag) || 'Other',
    });
    setEditingEntry(null);
  };

  const handleDeleteEdit = async () => {
    if (!editingEntry || !onDeleteBudgetEntry) return;
    if (!deleteArmed) {
      setDeleteArmed(true);
      window.setTimeout(() => setDeleteArmed(false), 3000);
      return;
    }
    await onDeleteBudgetEntry(editingEntry.id);
    setEditingEntry(null);
  };

  const tasksOpen = isSectionOpen('tasks');
  const notesOpen = isSectionOpen('notes');
  const budgetOpen = isSectionOpen('budget');
  const prompts = cfg.quickPrompts.length > 0 ? cfg.quickPrompts : DEFAULT_QUICK_PROMPTS;

  return (
    <div className={inDrawer ? 'space-y-4' : 'mx-auto w-full max-w-4xl min-w-0 space-y-5 pb-8 pt-2'}>
      {/* HERO BANNER — Writing-first anchor with subtle time-of-day wash */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="pa-card-frame relative overflow-hidden rounded-[24px] border-[2.5px] border-outline bg-paper shadow-[0_4px_0_0_var(--shadow-ink)]"
      >
        {resolvedBannerUrl ? (
          <>
            <img
              src={resolvedBannerUrl}
              alt={`Daily banner for ${data.dayISO}`}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/30" />
          </>
        ) : (
          <>
            {todBand && (
              <div className={`pointer-events-none absolute inset-0 ${todGradientClass(todBand)}`} />
            )}
            <div className="pointer-events-none halftone absolute inset-0 opacity-35" />
          </>
        )}

        <div className={`relative z-10 p-4 sm:p-6 ${resolvedBannerUrl ? 'text-white' : ''}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div
                className={`flex flex-wrap items-center gap-1.5 font-pixel text-[10px] tracking-wider ${
                  resolvedBannerUrl ? 'text-white/85' : 'text-terra-deep'
                }`}
              >
                <span>{header.weekLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{data.dayISO}</span>
                {isToday && todBand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{getTimeOfDayLabel(todBand)}</span>
                  </>
                )}
              </div>
              <h1
                className={`mt-1 font-display text-2xl sm:text-[34px] font-bold leading-tight [text-wrap:balance] ${
                  resolvedBannerUrl ? 'text-white' : 'text-foreground'
                }`}
              >
                {header.weekday}
              </h1>
              <p
                className={`text-sm font-medium ${
                  resolvedBannerUrl ? 'text-white/85' : 'text-muted-foreground'
                }`}
              >
                {header.fullDate}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCheckInOpen(true)}
                className={`keycap inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-outline px-3.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  checkInSummary.length === 0
                    ? 'bg-terra text-white'
                    : 'bg-surface-card text-foreground'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Check in</span>
              </button>

              {onNavigateDay && (
                <div className="flex items-center overflow-hidden rounded-xl border-2 border-outline bg-surface-card shadow-[0_3px_0_0_var(--shadow-ink)]">
                  <button
                    type="button"
                    aria-label="Previous day"
                    onClick={() => onNavigateDay(-1)}
                    className="flex h-[40px] w-[40px] items-center justify-center text-foreground hover:bg-paper cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {!isToday && (
                    <button
                      type="button"
                      onClick={() => onNavigateDay(0)}
                      className="inline-flex h-[40px] items-center gap-1 border-x-2 border-line px-2.5 text-xs font-bold text-teal-deep hover:bg-teal-soft cursor-pointer whitespace-nowrap"
                    >
                      <CalendarCheck className="h-3.5 w-3.5" />
                      <span>Today</span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Next day"
                    onClick={() => onNavigateDay(1)}
                    className="flex h-[40px] w-[40px] items-center justify-center border-l-2 border-line text-foreground hover:bg-paper cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {onOpenBudgetHub && (
                <button
                  type="button"
                  onClick={(e) => onOpenBudgetHub(e.metaKey || e.ctrlKey)}
                  aria-label="Open Budget Hub"
                  title="Open Budget Hub"
                  className="press flex h-[40px] w-[40px] items-center justify-center rounded-xl border-2 border-outline bg-teal-soft text-teal-deep cursor-pointer"
                >
                  <Wallet className="h-4 w-4" />
                </button>
              )}

              {isObsidian && onOpenNote && data.notePath && inDrawer && (
                <button
                  type="button"
                  onClick={(e) => onOpenNote(data.notePath, e.metaKey || e.ctrlKey)}
                  aria-label="Open note"
                  className="press flex h-[40px] w-[40px] items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer"
                >
                  <ExternalLink className="h-4 w-4" />
                </button>
              )}

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close daily note"
                  className="press flex h-[40px] w-[40px] items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Quiet clickable check-in summary row (opens Check-in modal) */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-outline/15 pt-3">
            {checkInSummary.length > 0 ? (
              checkInSummary.map((item, idx) => (
                <button
                  key={`${item.text}-${idx}`}
                  type="button"
                  onClick={() => setCheckInOpen(true)}
                  className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    resolvedBannerUrl
                      ? 'text-white/95 hover:bg-white/15'
                      : 'text-foreground hover:bg-surface-card/80'
                  }`}
                >
                  <span className={resolvedBannerUrl ? 'text-white/90' : 'text-terra-deep'}>
                    {renderDailyIcon(item.icon, 'h-3.5 w-3.5')}
                  </span>
                  <span>{item.text}</span>
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={() => setCheckInOpen(true)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                  resolvedBannerUrl
                    ? 'text-white/90 hover:text-white'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tap to log your day</span>
              </button>
            )}
          </div>
        </div>
      </motion.section>

      {/* ONE-TAP GRATITUDE & HIGHLIGHT PROMPT STARTERS */}
      <div className="flex flex-wrap items-center gap-1.5 px-0.5">
        <span className="mr-1 font-pixel text-[9px] uppercase tracking-wider text-muted-foreground">
          Quick write
        </span>
        {prompts.map((prompt) => {
          const isFlash = promptFlash === prompt;
          const isGrat = /grateful/i.test(prompt);
          const isHigh = /highlight/i.test(prompt);
          return (
            <motion.button
              key={prompt}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => handleQuickPrompt(prompt)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isFlash
                  ? 'border-outline bg-teal text-white'
                  : 'border-line bg-paper text-foreground hover:border-outline'
              }`}
            >
              {isGrat ? (
                <Heart className="h-3 w-3 text-terra-deep" />
              ) : isHigh ? (
                <Sparkles className="h-3 w-3 text-teal-deep" />
              ) : (
                <PenLine className="h-3 w-3 text-muted-foreground" />
              )}
              <span>{prompt}</span>
            </motion.button>
          );
        })}
      </div>

      {/* WRITING-FIRST ENTRY AREA (Front and center, mirrors Obsidian Highlight & Log) */}
      <section className="space-y-3 rounded-[22px] border-2 border-outline/80 bg-paper p-4 sm:p-5">
        <div>
          <label
            htmlFor={`daily-highlight-${data.dayISO}`}
            className="font-pixel text-[10px] uppercase tracking-wider text-teal-deep"
          >
            Highlight
          </label>
          <input
            ref={highlightRef}
            id={`daily-highlight-${data.dayISO}`}
            type="text"
            value={highlightDraft}
            onChange={(e) => setHighlightDraft(e.target.value)}
            onBlur={() => {
              if (highlightDraft.trim() !== (tracker.highlight ?? '').trim()) {
                void onUpdateProperty('highlight', highlightDraft.trim() || null);
              }
            }}
            placeholder="What mattered most today?"
            className="mt-1 w-full border-b-2 border-line bg-transparent pb-2 font-display text-lg font-semibold text-foreground placeholder:text-muted-foreground/70 focus:border-teal focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`daily-journal-${data.dayISO}`}
            className="font-pixel text-[10px] uppercase tracking-wider text-muted-foreground"
          >
            Log
          </label>
          <textarea
            ref={journalRef}
            id={`daily-journal-${data.dayISO}`}
            rows={5}
            value={journalDraft}
            onChange={(e) => setJournalDraft(e.target.value)}
            onBlur={() => {
              if (journalDraft !== (tracker.journal ?? '')) {
                void onUpdateProperty('journal', journalDraft || null);
              }
            }}
            placeholder="Write freely about your day, thoughts, wins, or notes…"
            className="mt-1.5 w-full resize-y bg-transparent text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/65 focus:outline-none"
          />
        </div>
      </section>

      {/* SECONDARY COMPACT COLLAPSIBLE DRAWERS (Collapsed by default so entry stays focused) */}
      <div className="space-y-1.5 pt-1">
        {/* TASKS DRAWER */}
        <section className="rounded-2xl border-2 border-line bg-paper/75 transition-colors hover:border-outline/60">
          <button
            type="button"
            onClick={() => toggleSection('tasks')}
            className="flex w-full min-h-[46px] items-center justify-between gap-2 px-3.5 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                  tasksOpen ? '' : '-rotate-90'
                }`}
              />
              <span>Tasks</span>
            </span>
            <span className="text-xs font-semibold text-teal-deep tabular-nums">
              {doneTodayTasks.length > 0
                ? `${doneTodayTasks.length} done`
                : openTodayTasks.length > 0
                  ? `${openTodayTasks.length} open`
                  : 'none yet'}
            </span>
          </button>

          <AnimatePresence initial={false}>
            {tasksOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="border-t-2 border-line px-3 pb-3 pt-2.5 space-y-2"
              >
                {openTodayTasks.length === 0 && doneTodayTasks.length === 0 && (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    Nothing completed or scheduled on {data.dayISO}.
                  </p>
                )}

                {openTodayTasks.map((task) => {
                  const deck = task.subjectId ? deckMap.get(task.subjectId) : undefined;
                  return (
                    <div
                      key={task.id}
                      className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-card px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask?.(task.id)}
                        aria-label={`Complete ${task.title}`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-outline bg-paper text-transparent hover:border-teal cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          if (onOpenNote && task.path) onOpenNote(task.path, e.metaKey || e.ctrlKey);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-sm font-semibold text-foreground">{task.title}</p>
                        <p className="truncate text-[11px] font-medium text-muted-foreground">
                          {deck ? deck.code : task.project || 'Vault Task'}
                          {task.due ? ` · due ${task.due}` : ''}
                        </p>
                      </button>
                    </div>
                  );
                })}

                {doneTodayTasks.length > 0 && (
                  <div className="space-y-1.5">
                    {doneTodayTasks.map((task) => {
                      const deck = task.subjectId ? deckMap.get(task.subjectId) : undefined;
                      return (
                        <div
                          key={task.id}
                          className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-card/70 px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleTask?.(task.id)}
                            aria-label={`Reopen ${task.title}`}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-outline bg-teal text-white cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                          </button>
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground line-through">
                            {task.title}
                          </span>
                          {deck && (
                            <span className="text-[11px] font-semibold text-muted-foreground">
                              {deck.code}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* NEW NOTES DRAWER */}
        <section className="rounded-2xl border-2 border-line bg-paper/75 transition-colors hover:border-outline/60">
          <button
            type="button"
            onClick={() => toggleSection('notes')}
            className="flex w-full min-h-[46px] items-center justify-between gap-2 px-3.5 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                  notesOpen ? '' : '-rotate-90'
                }`}
              />
              <span>New notes</span>
            </span>
            <span className="text-xs font-semibold text-teal-deep tabular-nums">
              {data.notesCreatedToday.length > 0 ? `${data.notesCreatedToday.length} new` : 'none'}
            </span>
          </button>

          <AnimatePresence initial={false}>
            {notesOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="border-t-2 border-line px-3 pb-3 pt-2.5"
              >
                {data.notesCreatedToday.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    No new notes created today.
                  </p>
                ) : (
                  <div className="pa-scroll-shelf flex gap-2.5 overflow-x-auto pb-1">
                    {data.notesCreatedToday.map((note, idx) => (
                      <button
                        key={note.path}
                        type="button"
                        onClick={(e) => onOpenNote?.(note.path, e.metaKey || e.ctrlKey)}
                        className={`press flex w-44 shrink-0 flex-col items-start rounded-xl border-2 border-outline bg-surface-card p-3 text-left cursor-pointer ${
                          idx % 2 ? 'border-t-4 border-t-teal' : 'border-t-4 border-t-terra'
                        }`}
                      >
                        <span
                          className={`font-pixel text-[9px] uppercase ${
                            idx % 2 ? 'text-teal-deep' : 'text-terra-deep'
                          }`}
                        >
                          {note.folder || 'Vault'}
                        </span>
                        <span className="mt-1 w-full truncate text-sm font-bold text-foreground">
                          {note.name}
                        </span>
                        <span className="mt-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                          {note.timeLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* BUDGET DRAWER */}
        <section className="rounded-2xl border-2 border-line bg-paper/75 transition-colors hover:border-outline/60">
          <button
            type="button"
            onClick={() => toggleSection('budget')}
            className="flex w-full min-h-[46px] items-center justify-between gap-2 px-3.5 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-150 ${
                  budgetOpen ? '' : '-rotate-90'
                }`}
              />
              <span>Budget</span>
            </span>
            <span className="text-xs font-semibold text-terra-deep tabular-nums">
              {data.dailyBudgetSpent > 0
                ? `${formatMoney(data.dailyBudgetSpent, currency, locale)} spent`
                : 'no entries'}
            </span>
          </button>

          <AnimatePresence initial={false}>
            {budgetOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="border-t-2 border-line p-3 space-y-3"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="font-pixel text-[9px] uppercase text-muted-foreground">
                      Spent today
                    </div>
                    <div className="mt-0.5 font-display text-2xl font-bold text-foreground tabular-nums">
                      {formatMoney(data.dailyBudgetSpent, currency, locale)}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <div className="text-[11px] font-semibold text-muted-foreground">Received</div>
                      <div className="font-display text-sm font-bold text-teal-deep tabular-nums">
                        {formatMoney(data.dailyBudgetReceived, currency, locale)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-muted-foreground">Net</div>
                      <div
                        className={`font-display text-sm font-bold tabular-nums ${
                          todayNet >= 0 ? 'text-teal-deep' : 'text-terra-deep'
                        }`}
                      >
                        {formatMoney(todayNet, currency, locale)}
                      </div>
                    </div>
                  </div>
                </div>

                {spendingByCategory.length > 0 && (
                  <div className="flex h-2.5 w-full gap-1 overflow-hidden rounded-md bg-surface-card p-0.5">
                    {spendingByCategory.map(([cat, amount], i) => (
                      <div
                        key={cat}
                        title={`${cat}: ${formatMoney(amount, currency, locale)}`}
                        style={{ flexGrow: amount, opacity: Math.max(0.55, 1 - i * 0.1) }}
                        className={`h-full rounded-[3px] ${i % 2 ? 'bg-teal' : 'bg-terra'}`}
                      />
                    ))}
                  </div>
                )}

                {onAddBudgetEntry && (
                  <div className="rounded-xl border border-line bg-surface-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAddOpen((v) => !v)}
                      className="flex w-full min-h-[38px] items-center gap-2 px-3 text-xs font-bold text-foreground cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 text-terra-deep" />
                      <span>Add entry</span>
                    </button>

                    {addOpen && (
                      <form
                        onSubmit={handleBudgetSubmit}
                        className="border-t border-line bg-paper p-3 space-y-2.5"
                      >
                        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-card p-1">
                          <button
                            type="button"
                            onClick={() => setBudgetKind('spend')}
                            className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg text-xs font-bold cursor-pointer ${
                              budgetKind === 'spend'
                                ? 'bg-terra text-white'
                                : 'text-muted-foreground'
                            }`}
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            <span>Spent</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setBudgetKind('recv')}
                            className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg text-xs font-bold cursor-pointer ${
                              budgetKind === 'recv'
                                ? 'bg-teal text-white'
                                : 'text-muted-foreground'
                            }`}
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                            <span>Received</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            value={budgetItem}
                            onChange={(e) => setBudgetItem(e.target.value)}
                            placeholder={
                              budgetKind === 'spend' ? 'Coffee, lunch, fare…' : 'Allowance, refund…'
                            }
                            className="h-10 rounded-xl border border-line bg-surface-card px-3 text-sm text-foreground focus:border-outline focus:outline-none"
                          />
                          <input
                            type="text"
                            inputMode="decimal"
                            value={budgetAmount}
                            onChange={(e) => setBudgetAmount(e.target.value)}
                            placeholder={`${currency} Amount`}
                            className="h-10 rounded-xl border border-line bg-surface-card px-3 text-sm font-bold text-foreground tabular-nums focus:border-outline focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {(budgetKind === 'spend' ? categories : incomeSources).map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setBudgetTag(tag)}
                              className={`min-h-[32px] rounded-lg border px-2.5 text-xs font-semibold cursor-pointer ${
                                budgetTag === tag
                                  ? budgetKind === 'spend'
                                    ? 'border-outline bg-terra text-white'
                                    : 'border-outline bg-teal text-white'
                                  : 'border-line bg-surface-card text-muted-foreground'
                              }`}
                            >
                              {tag}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-muted-foreground">{budgetMsg}</span>
                          <button
                            type="submit"
                            className={`keycap inline-flex min-h-[36px] items-center gap-1 rounded-xl border-2 border-outline px-4 text-xs font-bold text-white cursor-pointer ${
                              budgetKind === 'spend' ? 'bg-terra' : 'bg-teal'
                            }`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  {data.budgetEntries.length === 0 ? (
                    <p className="py-2 text-center text-xs text-muted-foreground">
                      No receipt entries for {data.dayISO} yet.
                    </p>
                  ) : (
                    data.budgetEntries.map((entry) => {
                      const isSpend = entry.kind === 'spend';
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            if (onUpdateBudgetEntry || onDeleteBudgetEntry) setEditingEntry(entry);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-surface-card px-3 py-2 text-left hover:border-outline cursor-pointer"
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              isSpend
                                ? 'bg-terra-soft text-terra-deep'
                                : 'bg-teal-soft text-teal-deep'
                            }`}
                          >
                            {isSpend ? (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {entry.item}
                            </p>
                            <p className="truncate text-[11px] font-medium text-muted-foreground">
                              {isSpend ? entry.category : entry.source}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 font-display text-sm font-bold tabular-nums ${
                              isSpend ? 'text-foreground' : 'text-teal-deep'
                            }`}
                          >
                            {isSpend ? '-' : '+'}
                            {formatMoney(entry.amount, currency, locale)}
                          </span>
                          {(onUpdateBudgetEntry || onDeleteBudgetEntry) && (
                            <Pencil className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      {/* DYNAMIC CHECK-IN MODAL — Sliders, Sleep Arc Gauge, Animated Icons */}
      <AnimatePresence>
        {checkInOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Daily Check-in"
            onClick={() => setCheckInOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 shadow-[0_8px_0_0_var(--shadow-ink)] space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />

              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-pixel text-[10px] uppercase text-terra-deep">Check-in</span>
                  <h2 className="font-display text-2xl font-bold text-foreground">
                    {header.weekday}, {header.fullDate.replace(/,\s*\d{4}$/, '')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckInOpen(false)}
                  aria-label="Close check-in"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3.5">
                {/* Day Type icon tiles */}
                <div>
                  <div className="mb-1.5 font-pixel text-[10px] uppercase text-muted-foreground">
                    Day Type
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(cfg.dayType).map(([val, icon]) => {
                      const active = tracker.dayType.toLowerCase() === val.toLowerCase();
                      return (
                        <motion.button
                          key={val}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => void onUpdateProperty('day_type', active ? null : val)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-semibold cursor-pointer ${
                            active
                              ? 'border-outline bg-terra text-white shadow-[0_2px_0_0_var(--shadow-ink)]'
                              : 'border-line bg-surface-card text-muted-foreground hover:border-outline hover:text-foreground'
                          }`}
                        >
                          {renderDailyIcon(icon, 'h-3.5 w-3.5')}
                          <span>{val}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Tactile Mood Slider */}
                <TactileScaleSlider
                  label="Mood"
                  options={cfg.mood}
                  value={tracker.mood}
                  onChange={(next) => void onUpdateProperty('mood', next)}
                />

                {/* Tactile Energy Slider with charge bars */}
                <TactileScaleSlider
                  label="Energy"
                  options={cfg.energy}
                  value={tracker.energy}
                  isEnergy
                  onChange={(next) => void onUpdateProperty('energy', next)}
                />

                {/* Visual Sleep Arc Gauge */}
                <SleepArcGauge
                  value={tracker.sleepHours}
                  onChange={(next) => void onUpdateProperty('sleep_hours', next)}
                />

                {/* Weather icon tiles */}
                <div>
                  <div className="mb-1.5 font-pixel text-[10px] uppercase text-muted-foreground">
                    Weather
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(cfg.weather).map(([val, icon]) => {
                      const active = tracker.weather.toLowerCase() === val.toLowerCase();
                      return (
                        <motion.button
                          key={val}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => void onUpdateProperty('weather', active ? null : val)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-semibold cursor-pointer ${
                            active
                              ? 'border-outline bg-teal text-white shadow-[0_2px_0_0_var(--shadow-ink)]'
                              : 'border-line bg-surface-card text-muted-foreground hover:border-outline hover:text-foreground'
                          }`}
                        >
                          {renderDailyIcon(icon, 'h-3.5 w-3.5')}
                          <span>{val}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Where */}
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 font-pixel text-[10px] uppercase text-muted-foreground">
                    <MapPin className="h-3 w-3 text-teal-deep" />
                    <span>Where</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(cfg.location).map(([loc, icon]) => {
                      const active = tracker.location.toLowerCase() === loc.toLowerCase();
                      return (
                        <motion.button
                          key={loc}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => {
                            const next = active ? '' : loc;
                            setLocationDraft(next);
                            void onUpdateProperty('location', next || null);
                          }}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-semibold cursor-pointer ${
                            active
                              ? 'border-outline bg-teal text-white shadow-[0_2px_0_0_var(--shadow-ink)]'
                              : 'border-line bg-surface-card text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {renderDailyIcon(icon, 'h-3.5 w-3.5')}
                          <span>{loc}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={locationDraft}
                    onChange={(e) => setLocationDraft(e.target.value)}
                    onBlur={() => {
                      const clean = locationDraft.trim();
                      if (clean !== tracker.location) {
                        void onUpdateProperty('location', clean || null);
                      }
                    }}
                    placeholder="Other location…"
                    className="mt-2 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                  />
                </div>

                {/* Event */}
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 font-pixel text-[10px] uppercase text-muted-foreground">
                    <Sparkles className="h-3 w-3 text-terra-deep" />
                    <span>Event</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={eventDraft}
                      onChange={(e) => setEventDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void onUpdateProperty('event', eventDraft.trim() || null);
                        }
                      }}
                      placeholder="What's happening today?"
                      className="h-10 flex-1 rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void onUpdateProperty('event', eventDraft.trim() || null)}
                      className="press h-10 rounded-xl border-2 border-outline bg-paper px-3.5 text-xs font-bold text-foreground cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>

                {onSearchVaultImages && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-pixel text-[10px] uppercase text-muted-foreground">
                        <ImageIcon className="h-3 w-3 text-teal-deep" />
                        <span>Banner photo</span>
                      </span>
                      {tracker.image && (
                        <button
                          type="button"
                          onClick={() => void onUpdateProperty('image', null)}
                          className="text-xs font-semibold text-terra-deep cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setBannerPickerOpen((v) => !v)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-line bg-surface-card px-3 text-xs font-semibold text-foreground hover:border-outline cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-teal-deep" />
                      <span>{resolvedBannerUrl ? 'Replace banner' : 'Choose banner image'}</span>
                    </button>
                    {bannerPickerOpen && (
                      <div className="mt-2 rounded-2xl border-2 border-outline bg-paper p-3">
                        <div className="flex items-center gap-2">
                          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <input
                            type="text"
                            value={bannerSearch}
                            onChange={(e) => setBannerSearch(e.target.value)}
                            placeholder="Search images…"
                            className="h-9 flex-1 bg-transparent text-sm text-foreground focus:outline-none"
                          />
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {imageCandidates.map((img) => (
                            <button
                              key={img.path}
                              type="button"
                              onClick={() => {
                                void onUpdateProperty('image', `[[${img.path}]]`);
                                setBannerPickerOpen(false);
                              }}
                              className="overflow-hidden rounded-xl border-2 border-line bg-surface-card hover:border-outline cursor-pointer"
                            >
                              <div className="aspect-square w-full overflow-hidden">
                                <img
                                  src={img.previewUrl}
                                  alt={img.basename}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end border-t-2 border-line pt-3">
                <button
                  type="button"
                  onClick={() => setCheckInOpen(false)}
                  className="keycap min-h-[42px] rounded-xl border-2 border-outline bg-terra px-6 text-sm font-bold text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RECEIPT EDIT / ARMED DELETE MODAL */}
      <AnimatePresence>
        {editingEntry && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Edit receipt entry"
            onClick={() => setEditingEntry(null)}
          >
            <motion.form
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              onSubmit={handleSaveEdit}
              className="w-full max-w-md rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 shadow-[0_8px_0_0_var(--shadow-ink)] space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`font-pixel text-[10px] uppercase ${
                      editingEntry.kind === 'spend' ? 'text-terra-deep' : 'text-teal-deep'
                    }`}
                  >
                    {editingEntry.kind === 'spend' ? 'Spent' : 'Received'}
                  </span>
                  <h2 className="font-display text-xl font-bold text-foreground">Edit entry</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  aria-label="Close entry editor"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <label className="block">
                <span className="font-pixel text-[10px] uppercase text-muted-foreground">Item</span>
                <input
                  type="text"
                  value={editItem}
                  onChange={(e) => setEditItem(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-semibold text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-pixel text-[10px] uppercase text-muted-foreground">
                  Amount ({currency})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-bold text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>

              <div>
                <span className="font-pixel text-[10px] uppercase text-muted-foreground">
                  {editingEntry.kind === 'spend' ? 'Category' : 'Source'}
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(editingEntry.kind === 'spend' ? categories : incomeSources).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setEditTag(tag)}
                      className={`min-h-[34px] rounded-xl border-2 px-2.5 text-xs font-semibold cursor-pointer ${
                        editTag === tag
                          ? editingEntry.kind === 'spend'
                            ? 'border-outline bg-terra text-white'
                            : 'border-outline bg-teal text-white'
                          : 'border-line bg-paper text-muted-foreground'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t-2 border-line pt-3">
                {onDeleteBudgetEntry ? (
                  <button
                    type="button"
                    onClick={() => void handleDeleteEdit()}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-bold cursor-pointer ${
                      deleteArmed
                        ? 'border-outline bg-terra text-white'
                        : 'border-line bg-paper text-terra-deep hover:border-outline'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{deleteArmed ? 'Tap again to delete' : 'Delete'}</span>
                  </button>
                ) : (
                  <span />
                )}

                {onUpdateBudgetEntry && (
                  <button
                    type="submit"
                    className={`keycap min-h-[38px] rounded-xl border-2 border-outline px-5 text-xs font-bold text-white cursor-pointer ${
                      editingEntry.kind === 'spend' ? 'bg-terra' : 'bg-teal'
                    }`}
                  >
                    Save
                  </button>
                )}
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
