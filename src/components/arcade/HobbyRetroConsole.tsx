import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Filter,
  ListTodo,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HOBBY_CATEGORIES,
  HOBBY_CATEGORY_MAP,
  HOBBY_SORT_OPTIONS,
  HOBBY_STATUS_OPTIONS,
  HobbyCategory,
  HobbyEntry,
  HobbyHubNoteSettings,
  HobbySortOption,
  HobbyStatus,
  formatHobbyProgressLabel,
  getHobbyProgressPercent,
  getStatusLabel,
  sortHobbyEntries,
} from '@/src/lib/hobby-hub';
import { GbaLcdPalette, GbaShellPalette } from '@/src/lib/subject-note';
import { HobbyCategoryIcon } from './HobbyCards';

export type HobbyOsScreen = 'featured' | 'filters' | 'queue' | 'recent';

type CatMood = 'happy' | 'excited' | 'cozy' | 'search' | 'wink' | 'blink';

const OS_SCREENS: Array<{ id: HobbyOsScreen; label: string }> = [
  { id: 'featured', label: 'Featured' },
  { id: 'filters', label: 'Filters' },
  { id: 'queue', label: 'Queue' },
  { id: 'recent', label: 'Recent' },
];

const CAT_FACES: Record<CatMood, { eyes: string; tag: string }> = {
  happy: { eyes: '• ᴥ •', tag: 'READY' },
  excited: { eyes: '^ ᴥ ^', tag: 'NICE!' },
  cozy: { eyes: '˘ ᴥ ˘', tag: 'QUEUE' },
  search: { eyes: '⊙ ᴥ ⊙', tag: 'SCAN' },
  wink: { eyes: '^ ᴥ •', tag: 'MEOW' },
  blink: { eyes: '- ᴥ -', tag: 'IDLE' },
};

interface HobbyRetroConsoleProps {
  entries: HobbyEntry[];
  ongoingEntries: HobbyEntry[];
  queueEntries: HobbyEntry[];
  allGenres: string[];
  noteSettings: HobbyHubNoteSettings;
  shellPalette: GbaShellPalette;
  lcdPalette: GbaLcdPalette;
  categoryFilter: HobbyCategory | 'all';
  statusFilter: HobbyStatus | 'all';
  genreFilter: string;
  sortBy: HobbySortOption;
  searchQuery: string;
  activeFilterCount: number;
  onChangeCategoryFilter: (next: HobbyCategory | 'all') => void;
  onChangeStatusFilter: (next: HobbyStatus | 'all') => void;
  onChangeGenreFilter: (next: string) => void;
  onChangeSortBy: (next: HobbySortOption) => void;
  onChangeSearchQuery: (next: string) => void;
  onResetFilters: () => void;
  onSelectEntry: (entryId: string) => void;
  onStepProgress: (entryId: string, delta: number) => void | Promise<void>;
  onStartFromQueue: (entryId: string) => void | Promise<void>;
  onOpenCreate: () => void;
  onOpenShellSettings: () => void;
  onResolveCover: (entry: HobbyEntry | null | undefined) => string | undefined;
  totalEntries?: number;
  onBackToHub?: () => void;
  onViewAllQueue?: () => void;
}

export const HobbyRetroConsole: React.FC<HobbyRetroConsoleProps> = ({
  entries,
  ongoingEntries,
  queueEntries,
  allGenres,
  noteSettings,
  shellPalette,
  lcdPalette,
  categoryFilter,
  statusFilter,
  genreFilter,
  sortBy,
  searchQuery,
  activeFilterCount,
  onChangeCategoryFilter,
  onChangeStatusFilter,
  onChangeGenreFilter,
  onChangeSortBy,
  onChangeSearchQuery,
  onResetFilters,
  onSelectEntry,
  onStepProgress,
  onStartFromQueue,
  onOpenCreate,
  onOpenShellSettings,
  onResolveCover,
  totalEntries,
  onBackToHub,
  onViewAllQueue,
}) => {
  const [osScreen, setOsScreen] = useState<HobbyOsScreen>('featured');
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [queueIndex, setQueueIndex] = useState(0);
  const [burstMood, setBurstMood] = useState<CatMood | null>(null);
  const [isBlinking, setIsBlinking] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  const recentEntries = useMemo(
    () => sortHobbyEntries(entries, 'recent-updated').slice(0, 6),
    [entries],
  );

  const counts = useMemo(() => {
    const ongoing = entries.filter((e) => e.status === 'ongoing').length;
    const planned = entries.filter((e) => e.status === 'planned').length;
    const completed = entries.filter((e) => e.status === 'completed').length;
    return { total: entries.length, ongoing, planned, completed };
  }, [entries]);

  const featuredList = ongoingEntries.length > 0 ? ongoingEntries : recentEntries;
  const activeFeatured =
    featuredList.length > 0 ? featuredList[featuredIndex % featuredList.length] : null;
  const featuredCover = onResolveCover(activeFeatured);
  const featuredPct = activeFeatured ? getHobbyProgressPercent(activeFeatured) : null;

  const triggerMood = (mood: CatMood, durationMs = 1100) => {
    setBurstMood(mood);
    if (burstTimerRef.current) {
      window.clearTimeout(burstTimerRef.current);
    }
    burstTimerRef.current = window.setTimeout(() => {
      setBurstMood(null);
    }, durationMs);
  };

  // Gentle periodic ASCII cat blink
  useEffect(() => {
    let blinkTimeout: number | null = null;
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = window.setTimeout(() => setIsBlinking(false), 160);
    }, 4600);
    return () => {
      window.clearInterval(interval);
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  const currentMood: CatMood = useMemo(() => {
    if (burstMood) return burstMood;
    if (isBlinking) return 'blink';
    if (osScreen === 'filters' || searchQuery.trim().length > 0) return 'search';
    if (osScreen === 'queue') return 'cozy';
    if (osScreen === 'recent') return 'excited';
    return 'happy';
  }, [burstMood, isBlinking, osScreen, searchQuery]);

  const face = CAT_FACES[currentMood];

  const switchScreen = (next: HobbyOsScreen) => {
    setOsScreen(next);
    triggerMood(next === 'filters' ? 'search' : next === 'queue' ? 'cozy' : 'wink', 650);
  };

  const stepScreen = (delta: number) => {
    const idx = OS_SCREENS.findIndex((s) => s.id === osScreen);
    const nextIdx = (idx + delta + OS_SCREENS.length) % OS_SCREENS.length;
    switchScreen(OS_SCREENS[nextIdx].id);
  };

  const stepItemInScreen = (delta: number) => {
    if (osScreen === 'featured' && featuredList.length > 1) {
      setFeaturedIndex((i) => (i + delta + featuredList.length) % featuredList.length);
      triggerMood('wink', 500);
    } else if (osScreen === 'queue' && queueEntries.length > 1) {
      setQueueIndex((i) => (i + delta + queueEntries.length) % queueEntries.length);
    } else {
      stepScreen(delta);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepScreen(dx < 0 ? 1 : -1);
    }
  };

  const handleAButton = () => {
    if (osScreen === 'featured' && activeFeatured) {
      triggerMood('excited', 700);
      onSelectEntry(activeFeatured.id);
      return;
    }
    if (osScreen === 'queue' && queueEntries.length > 0) {
      const target = queueEntries[queueIndex % queueEntries.length];
      if (target) {
        triggerMood('excited', 900);
        void onStartFromQueue(target.id);
      }
      return;
    }
    if (osScreen === 'recent' && recentEntries[0]) {
      triggerMood('wink', 700);
      onSelectEntry(recentEntries[0].id);
      return;
    }
    triggerMood('happy', 600);
    onOpenCreate();
  };

  const handleBButton = () => {
    if (osScreen === 'filters' && activeFilterCount > 0) {
      onResetFilters();
      triggerMood('wink', 700);
      return;
    }
    if (osScreen !== 'featured') {
      switchScreen('featured');
      return;
    }
    triggerMood('cozy', 600);
  };

  const catBtnSurface = shellPalette.isLight
    ? 'border-outline bg-black/8 text-[#231F1C] hover:bg-black/14'
    : 'border-outline bg-white/15 text-white hover:bg-white/25';

  return (
    <section aria-label="Retro Hobby Archive Console" className="relative mx-auto w-full pt-5 sm:pt-6 pb-2.5">
      {/* Molded Top Cat Ears + Center Carry Handle Bar (Baketan-II silhouette) */}
      <div className="pointer-events-none absolute inset-x-4 top-0 z-10 flex items-end justify-between px-3 sm:px-6">
        {/* Left Cat Ear */}
        <div
          className="relative h-6 w-12 sm:h-7 sm:w-14 overflow-hidden rounded-t-[18px] border-[3px] border-b-0 border-outline shadow-xs"
          style={{ background: shellPalette.bodyGradient }}
          aria-hidden="true"
        >
          <span className="absolute inset-x-2.5 bottom-0 top-2 rounded-t-[10px] bg-black/15" />
        </div>

        {/* Center Grooved Carry Handle */}
        <div
          className="flex h-6 w-36 sm:w-48 items-center justify-center rounded-t-[14px] border-[3px] border-b-0 border-outline bg-[#8B8F96] shadow-xs"
          aria-hidden="true"
        >
          <span className="h-2 w-20 sm:w-28 rounded-full border border-black/25 bg-[#72767D]" />
        </div>

        {/* Right Cat Ear */}
        <div
          className="relative h-6 w-12 sm:h-7 sm:w-14 overflow-hidden rounded-t-[18px] border-[3px] border-b-0 border-outline shadow-xs"
          style={{ background: shellPalette.bodyGradient }}
          aria-hidden="true"
        >
          <span className="absolute inset-x-2.5 bottom-0 top-2 rounded-t-[10px] bg-black/15" />
        </div>
      </div>

      {/* Subtle Side Paws (visible on sm+ where horizontal margin accommodates them) */}
      <div
        className="pointer-events-none absolute -left-3 bottom-14 z-0 hidden h-14 w-5 -rotate-12 rounded-l-full border-[3px] border-r-0 border-outline sm:block"
        style={{ background: shellPalette.bodyGradient }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-3 bottom-14 z-0 hidden h-14 w-5 rotate-12 rounded-r-full border-[3px] border-l-0 border-outline sm:block"
        style={{ background: shellPalette.bodyGradient }}
        aria-hidden="true"
      />

      {/* Main Retro Computer Chassis */}
      <div
        className="pa-card-frame relative z-10 overflow-hidden rounded-[28px] border-[3px] border-outline p-3 sm:p-4.5 shadow-[0_7px_0_0_var(--shadow-ink)]"
        style={{
          background: shellPalette.bodyGradient,
          color: shellPalette.textColor,
        }}
      >
        {/* Top Moulded Bezel Lip */}
        <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            {onBackToHub && (
              <button
                type="button"
                onClick={onBackToHub}
                aria-label="Back to Hub"
                className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 px-2 text-[11px] font-bold transition-transform active:scale-95 cursor-pointer ${catBtnSurface}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Hub</span>
              </button>
            )}
            {/* Rainbow 5-stripe retro emblem */}
            <div
              className="flex h-4 w-5 shrink-0 flex-col overflow-hidden rounded-[4px] border border-outline/80"
              aria-hidden="true"
            >
              <span className="flex-1 bg-[#61BB46]" />
              <span className="flex-1 bg-[#FDB827]" />
              <span className="flex-1 bg-[#F5821F]" />
              <span className="flex-1 bg-[#E03A3E]" />
              <span className="flex-1 bg-[#009DDC]" />
            </div>
            <span className="font-display text-sm sm:text-base font-bold tracking-tight truncate">
              Pocket Archive II
            </span>
            {typeof totalEntries === 'number' && (
              <span className="inline-flex h-5 items-center rounded-md bg-black/10 px-1.5 font-pixel text-[9px] font-bold opacity-80 tabular-nums whitespace-nowrap">
                {totalEntries}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenShellSettings}
              aria-label="Customize shell & CRT tint"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 transition-transform active:scale-95 cursor-pointer ${catBtnSurface}`}
              title="Customize shell & CRT tint"
            >
              <Palette className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerMood('excited', 900);
                onOpenCreate();
              }}
              aria-label="New hobby entry"
              className="inline-flex h-8 items-center gap-1 rounded-xl border-2 border-outline px-2.5 text-xs font-bold text-[#1D1B19] shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
              style={{ backgroundColor: shellPalette.buttonAccent }}
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.7]" />
              <span>New</span>
            </button>
          </div>
        </div>

        {/* Recessed Dark CRT Monitor Bezel */}
        <div
          className="rounded-[22px] border-[3px] border-outline p-2 sm:p-2.5 shadow-[inset_0_3px_8px_rgba(0,0,0,0.55)]"
          style={{ backgroundColor: shellPalette.bezelBg }}
        >
          {/* Curved CRT Phosphor Screen */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative overflow-hidden rounded-[16px] border-2 border-black/45 p-2.5 sm:p-3.5 shadow-[inset_0_3px_12px_rgba(0,0,0,0.35)]"
            style={{
              background: lcdPalette.bg,
              color: lcdPalette.ink,
            }}
          >
            {noteSettings.scanlines && (
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.07]"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, currentColor 0px, currentColor 1px, transparent 1px, transparent 3px)',
                }}
              />
            )}

            {/* Baketan-II Flanking Vertical Phosphor Dot Columns (subtle framing on sm+) */}
            <div
              className="pointer-events-none absolute inset-y-3 left-1.5 hidden sm:flex flex-col justify-center gap-1.5 opacity-25"
              aria-hidden="true"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="h-1.5 w-1.5 rounded-full bg-current" />
              ))}
            </div>
            <div
              className="pointer-events-none absolute inset-y-3 right-1.5 hidden sm:flex flex-col justify-center gap-1.5 opacity-25"
              aria-hidden="true"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="h-1.5 w-1.5 rounded-full bg-current" />
              ))}
            </div>

            <div className="relative z-10 sm:px-3 space-y-2.5">
              {/* Mini-OS Top App Switcher + Interactive Kawaii ASCII Cat Face */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/20 pb-2">
                <nav
                  aria-label="Console Mini-OS Apps"
                  className="no-scrollbar flex items-center gap-1 overflow-x-auto"
                >
                  {OS_SCREENS.map((tab) => {
                    const active = osScreen === tab.id;
                    const badge =
                      tab.id === 'filters' && activeFilterCount > 0
                        ? activeFilterCount
                        : tab.id === 'queue'
                          ? queueEntries.length
                          : null;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => switchScreen(tab.id)}
                        className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-current bg-black/20 shadow-xs'
                            : 'border-transparent bg-black/5 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {badge !== null && badge > 0 && (
                          <span className="text-[9.5px] opacity-80 tabular-nums">
                            ({badge})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>

                {/* Kawaii ASCII Cat Display */}
                <button
                  type="button"
                  onClick={() => triggerMood('excited', 800)}
                  className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-current/25 bg-black/10 px-2.5 font-mono text-xs font-bold tracking-tight transition-transform active:scale-95 cursor-pointer"
                  title="Archive companion"
                >
                  <span aria-hidden="true">{face.eyes}</span>
                  <span className="font-pixel text-[7.5px] opacity-75">{face.tag}</span>
                </button>
              </div>

              {/* Active OS Screen Body */}
              <AnimatePresence mode="wait">
                {osScreen === 'featured' && (
                  <motion.div
                    key="os-featured"
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.14 }}
                    className="space-y-2.5"
                  >
                    {activeFeatured ? (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectEntry(activeFeatured.id)}
                          className="h-18 w-14 sm:h-20 sm:w-16 shrink-0 overflow-hidden rounded-xl border-2 border-current/40 bg-black/15 cursor-pointer"
                        >
                          {featuredCover ? (
                            <img
                              src={featuredCover}
                              alt={activeFeatured.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <HobbyCategoryIcon
                                category={activeFeatured.category}
                                className="h-6 w-6"
                              />
                            </div>
                          )}
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold opacity-80">
                              <HobbyCategoryIcon
                                category={activeFeatured.category}
                                className="h-3 w-3"
                              />
                              <span>{HOBBY_CATEGORY_MAP[activeFeatured.category].label}</span>
                              <span>· {getStatusLabel(activeFeatured.status, activeFeatured.category)}</span>
                            </span>

                            {featuredList.length > 1 && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => stepItemInScreen(-1)}
                                  aria-label="Previous featured item"
                                  className="flex h-6 w-6 items-center justify-center rounded border border-current/25 bg-black/10 hover:bg-black/20 cursor-pointer"
                                >
                                  <ChevronLeft className="h-3.5 w-3.5" />
                                </button>
                                <span className="font-pixel text-[8.5px] tabular-nums">
                                  {(featuredIndex % featuredList.length) + 1}/{featuredList.length}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => stepItemInScreen(1)}
                                  aria-label="Next featured item"
                                  className="flex h-6 w-6 items-center justify-center rounded border border-current/25 bg-black/10 hover:bg-black/20 cursor-pointer"
                                >
                                  <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onSelectEntry(activeFeatured.id)}
                            className="block w-full truncate text-left font-display text-base sm:text-lg font-bold leading-tight hover:underline cursor-pointer"
                          >
                            {activeFeatured.title}
                          </button>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] font-semibold opacity-85 truncate">
                              {formatHobbyProgressLabel(activeFeatured) ??
                                activeFeatured.author ??
                                activeFeatured.artist ??
                                activeFeatured.platform ??
                                activeFeatured.genres.slice(0, 2).join(' · ') ??
                                'In collection'}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  triggerMood('excited', 750);
                                  void onStepProgress(activeFeatured.id, 1);
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-current/40 bg-black/15 px-2 text-[10.5px] font-bold hover:bg-black/25 active:scale-95 cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                                +1
                              </button>
                              <button
                                type="button"
                                onClick={() => onSelectEntry(activeFeatured.id)}
                                className="inline-flex h-7 items-center rounded-lg border border-current/40 bg-black/10 px-2.5 text-[10.5px] font-bold hover:bg-black/20 cursor-pointer"
                              >
                                Open
                              </button>
                            </div>
                          </div>

                          {featuredPct !== null && (
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/20">
                              <div
                                className="h-full rounded-full bg-current transition-[width] duration-200"
                                style={{ width: `${featuredPct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
                        <Sparkles className="h-5 w-5 opacity-80" />
                        <p className="text-xs font-semibold opacity-85">
                          Your archive is empty — add a game, book, film, manga, or album to begin.
                        </p>
                      </div>
                    )}

                    {/* Minimal Main-Screen Footer Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/15 pt-2 text-[10.5px] font-semibold opacity-85">
                      <span className="tabular-nums">
                        {counts.ongoing} Active · {counts.planned} Planned · {counts.completed} Done
                      </span>
                      <span className="font-pixel text-[8px] opacity-75">
                        SWIPE SCREEN OR USE D-PAD
                      </span>
                    </div>
                  </motion.div>
                )}

                {osScreen === 'filters' && (
                  <motion.div
                    key="os-filters"
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.14 }}
                    className="space-y-2.5"
                  >
                    {/* Search + Reset Row */}
                    <div className="flex items-center gap-2">
                      <div className="flex flex-1 items-center gap-1.5 rounded-xl border border-current/35 bg-black/10 px-2.5 py-1.5">
                        <Search className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => onChangeSearchQuery(e.target.value)}
                          placeholder="Search title, creator, genre..."
                          className="w-full bg-transparent text-xs font-semibold placeholder:text-current/55 outline-none"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => onChangeSearchQuery('')}
                            aria-label="Clear search"
                            className="opacity-75 hover:opacity-100 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetFilters();
                            triggerMood('wink', 600);
                          }}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-current/35 bg-black/15 px-2.5 text-[11px] font-bold hover:bg-black/25 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reset
                        </button>
                      )}
                    </div>

                    {/* Category Filter Pills */}
                    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => onChangeCategoryFilter('all')}
                        className={`shrink-0 rounded-lg border px-2 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                          categoryFilter === 'all'
                            ? 'border-current bg-black/25'
                            : 'border-current/25 bg-black/8 opacity-80 hover:opacity-100'
                        }`}
                      >
                        All ({entries.length})
                      </button>
                      {HOBBY_CATEGORIES.map((cat) => {
                        const active = categoryFilter === cat.id;
                        const cCount = entries.filter((e) => e.category === cat.id).length;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => onChangeCategoryFilter(cat.id)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                              active
                                ? 'border-current bg-black/25'
                                : 'border-current/25 bg-black/8 opacity-80 hover:opacity-100'
                            }`}
                          >
                            <HobbyCategoryIcon category={cat.id} className="h-3 w-3" />
                            <span>{cat.shortLabel}</span>
                            <span className="opacity-75 tabular-nums">{cCount}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Status + Sort Row */}
                    <div className="grid gap-2 sm:grid-cols-12 sm:items-center">
                      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto sm:col-span-8">
                        <button
                          type="button"
                          onClick={() => onChangeStatusFilter('all')}
                          className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                            statusFilter === 'all'
                              ? 'border-current bg-black/25'
                              : 'border-current/25 bg-black/8 opacity-80'
                          }`}
                        >
                          Any Status
                        </button>
                        {HOBBY_STATUS_OPTIONS.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => onChangeStatusFilter(st.id)}
                            className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                              statusFilter === st.id
                                ? 'border-current bg-black/25'
                                : 'border-current/25 bg-black/8 opacity-80'
                            }`}
                          >
                            {st.shortLabel}
                          </button>
                        ))}
                      </div>

                      <div className="sm:col-span-4">
                        <select
                          aria-label="Sort entries"
                          value={sortBy}
                          onChange={(e) => onChangeSortBy(e.target.value as HobbySortOption)}
                          className="w-full rounded-lg border border-current/35 bg-black/15 px-2 py-1 text-[10.5px] font-bold outline-none cursor-pointer"
                        >
                          {HOBBY_SORT_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id} className="text-black">
                              Sort: {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Genre Filter Rail */}
                    {allGenres.length > 0 && (
                      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pt-0.5">
                        <Filter className="h-3 w-3 shrink-0 opacity-70 mr-0.5" />
                        <button
                          type="button"
                          onClick={() => onChangeGenreFilter('all')}
                          className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                            genreFilter === 'all'
                              ? 'border-current bg-black/25'
                              : 'border-current/20 bg-black/5 opacity-80'
                          }`}
                        >
                          All genres
                        </button>
                        {allGenres.map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => onChangeGenreFilter(g)}
                            className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                              genreFilter === g
                                ? 'border-current bg-black/25'
                                : 'border-current/20 bg-black/5 opacity-80'
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}

                {osScreen === 'queue' && (
                  <motion.div
                    key="os-queue"
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.14 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold">
                      <span className="inline-flex items-center gap-1.5 opacity-85">
                        <ListTodo className="h-3.5 w-3.5" />
                        Planned Queue ({queueEntries.length})
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="hidden sm:inline text-[10px] opacity-75">
                          Tap Start to stamp today
                        </span>
                        {onViewAllQueue && queueEntries.length > 0 && (
                          <button
                            type="button"
                            onClick={onViewAllQueue}
                            className="underline underline-offset-2 text-[10px] font-bold opacity-90 hover:opacity-100 cursor-pointer"
                          >
                            View all in Library →
                          </button>
                        )}
                      </div>
                    </div>

                    {queueEntries.length === 0 ? (
                      <div className="rounded-xl border border-current/20 bg-black/8 px-3 py-4 text-center text-xs font-semibold opacity-80">
                        Nothing queued right now. Add a planned title with New Entry.
                      </div>
                    ) : (
                      <div className="max-h-[144px] space-y-1.5 overflow-y-auto pr-0.5">
                        {queueEntries.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-current/25 bg-black/10 px-2.5 py-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectEntry(item.id)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                            >
                              <HobbyCategoryIcon
                                category={item.category}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold leading-tight">
                                  {item.title}
                                </p>
                                <p className="truncate text-[10px] opacity-75">
                                  {HOBBY_CATEGORY_MAP[item.category].shortLabel}
                                  {item.platform || item.author || item.artist
                                    ? ` · ${item.platform || item.author || item.artist}`
                                    : ''}
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                triggerMood('excited', 900);
                                void onStartFromQueue(item.id);
                              }}
                              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-current/45 bg-black/20 px-2.5 text-[10.5px] font-bold hover:bg-black/30 active:scale-95 cursor-pointer"
                            >
                              <Play className="h-2.5 w-2.5 fill-current" />
                              Start
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}

                {osScreen === 'recent' && (
                  <motion.div
                    key="os-recent"
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.14 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-bold">
                      <span className="inline-flex items-center gap-1.5 opacity-85">
                        <Clock className="h-3.5 w-3.5" />
                        Recently Updated
                      </span>
                      <span className="text-[10px] opacity-75">Tap to inspect</span>
                    </div>

                    {recentEntries.length === 0 ? (
                      <div className="rounded-xl border border-current/20 bg-black/8 px-3 py-4 text-center text-xs font-semibold opacity-80">
                        No recent activity yet.
                      </div>
                    ) : (
                      <div className="max-h-[144px] space-y-1.5 overflow-y-auto pr-0.5">
                        {recentEntries.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectEntry(item.id)}
                            className="flex w-full items-center justify-between gap-2 rounded-xl border border-current/25 bg-black/10 px-2.5 py-1.5 text-left hover:bg-black/20 cursor-pointer"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <HobbyCategoryIcon
                                category={item.category}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span className="truncate text-xs font-bold">{item.title}</span>
                            </div>
                            <span className="shrink-0 text-[10px] font-bold opacity-80">
                              {formatHobbyProgressLabel(item) ??
                                getStatusLabel(item.status, item.category)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Lower Baketan-II Hardware Deck (D-Pad, Select/Start pills, Floppy Disk Slot, A/B) */}
        <div className="mt-3 flex items-center justify-between gap-2 px-1">
          {/* Cross D-Pad */}
          <div className="grid grid-cols-3 gap-0.5 w-[78px] shrink-0" aria-label="Console D-Pad">
            <span />
            <button
              type="button"
              onClick={() => stepItemInScreen(-1)}
              aria-label="Previous item"
              className="flex h-6 items-center justify-center rounded-t-md border-2 border-outline bg-[#8B8F96] text-[#1D1B19] shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <span />

            <button
              type="button"
              onClick={() => stepScreen(-1)}
              aria-label="Previous OS screen"
              className="flex h-6 items-center justify-center rounded-l-md border-2 border-outline bg-[#8B8F96] text-[#1D1B19] shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <div className="flex h-6 items-center justify-center border-y-2 border-outline bg-[#777B82]">
              <span className="h-2 w-2 rounded-full bg-black/25" />
            </div>
            <button
              type="button"
              onClick={() => stepScreen(1)}
              aria-label="Next OS screen"
              className="flex h-6 items-center justify-center rounded-r-md border-2 border-outline bg-[#8B8F96] text-[#1D1B19] shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <span />
            <button
              type="button"
              onClick={() => stepItemInScreen(1)}
              aria-label="Next item"
              className="flex h-6 items-center justify-center rounded-b-md border-2 border-outline bg-[#8B8F96] text-[#1D1B19] shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <span />
          </div>

          {/* Center Floppy Disk Slot + Select / Start Hardware Pills */}
          <div className="flex flex-1 flex-col items-center justify-center gap-2 max-w-[200px]">
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => switchScreen('filters')}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
                title="Open Filters screen"
              >
                <span className="h-2.5 w-10 rounded-full border-2 border-outline bg-[#8B8F96] shadow-[0_1.5px_0_0_var(--shadow-ink)] group-active:translate-y-0.5" />
                <span className="font-pixel text-[7px] opacity-80">FILTER</span>
              </button>
              <button
                type="button"
                onClick={() => switchScreen('queue')}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
                title="Open Queue screen"
              >
                <span className="h-2.5 w-10 rounded-full border-2 border-outline bg-[#8B8F96] shadow-[0_1.5px_0_0_var(--shadow-ink)] group-active:translate-y-0.5" />
                <span className="font-pixel text-[7px] opacity-80">QUEUE</span>
              </button>
            </div>

            {/* Iconic Baketan-II Horizontal Floppy Disk Slot */}
            <div
              className="h-2 w-full max-w-[164px] rounded-full border border-black/40 bg-[#1B1917] shadow-inner"
              aria-hidden="true"
            />
          </div>

          {/* Square Retro B & A Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleBButton}
              title={osScreen === 'filters' && activeFilterCount > 0 ? 'Reset filters' : 'Return to Featured'}
              className="flex h-9 w-9 flex-col items-center justify-center rounded-lg border-2 border-outline bg-[#8B8F96] text-[#1D1B19] font-pixel text-[10px] font-bold shadow-[0_3px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
            >
              B
            </button>
            <button
              type="button"
              onClick={handleAButton}
              title="Open selected entry"
              className="flex h-9 w-9 flex-col items-center justify-center rounded-lg border-2 border-outline text-[#1D1B19] font-pixel text-[10px] font-bold shadow-[0_3px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
              style={{ backgroundColor: shellPalette.buttonAccent }}
            >
              A
            </button>
          </div>
        </div>
      </div>

      {/* Console Feet */}
      <div
        className="pointer-events-none relative z-0 mx-auto flex w-[78%] justify-between px-4"
        aria-hidden="true"
      >
        <span
          className="h-2.5 w-12 rounded-b-lg border-[3px] border-t-0 border-outline shadow-xs"
          style={{ background: shellPalette.bodyGradient }}
        />
        <span
          className="h-2.5 w-12 rounded-b-lg border-[3px] border-t-0 border-outline shadow-xs"
          style={{ background: shellPalette.bodyGradient }}
        />
      </div>
    </section>
  );
};
