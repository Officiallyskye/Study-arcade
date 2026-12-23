import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  LayoutGrid,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PAGE_MARGIN_OPTIONS,
  PageMarginPreset,
  getPageMarginClass,
} from '@/src/lib/hero-modules';
import {
  GBA_LCD_PRESETS,
  GBA_SHELL_PRESETS,
  GbaLcdTintId,
  GbaShellId,
  VaultImageCandidate,
  getGbaLcdPalette,
  getGbaShellPalette,
} from '@/src/lib/subject-note';
import {
  HOBBY_CATEGORY_MAP,
  HobbyCategory,
  HobbyEntry,
  HobbyEntryPatch,
  HobbyHubNoteSettings,
  HobbySortOption,
  HobbyStatus,
  HobbyViewMode,
  NewHobbyEntryPayload,
  sortHobbyEntries,
} from '@/src/lib/hobby-hub';
import { HobbyCategoryIcon, HobbyEntryCard } from './HobbyCards';
import { HobbyCreateModal, HobbyEntryInspectorModal } from './HobbyModals';
import { HobbyRetroConsole } from './HobbyRetroConsole';

export interface HobbyNoteViewProps {
  entries: HobbyEntry[];
  today: string;
  noteSettings: HobbyHubNoteSettings;
  isObsidian?: boolean;
  pageMargin?: PageMarginPreset;
  onChangePageMargin?: (preset: PageMarginPreset) => void;
  onUpdateNoteSettings: (patch: Partial<HobbyHubNoteSettings>) => void | Promise<void>;
  onPatchEntry: (entryId: string, patch: HobbyEntryPatch) => void | Promise<void>;
  onStepProgress: (entryId: string, delta: number) => void | Promise<void>;
  onCreateEntry: (payload: NewHobbyEntryPayload) => Promise<void> | void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onResolveAssetUrl?: (raw: string) => string | undefined;
  onBackToHub?: () => void;
}

const QUICK_HOBBY_SHELLS: GbaShellId[] = [
  'cream',
  'butter',
  'sakura',
  'peach',
  'glacier',
  'jade',
  'teal',
  'indigo',
  'lavender',
  'orange',
  'midnight',
  'charcoal',
];

function resolveCover(
  entry: HobbyEntry | null | undefined,
  onResolveAssetUrl?: (raw: string) => string | undefined,
): string | undefined {
  if (!entry) return undefined;
  return (
    entry.coverUrl ||
    (entry.cover && onResolveAssetUrl ? onResolveAssetUrl(entry.cover) : undefined) ||
    (entry.cover && /^https?:|^data:/i.test(entry.cover) ? entry.cover : undefined)
  );
}

export const HobbyNoteView: React.FC<HobbyNoteViewProps> = ({
  entries,
  today,
  noteSettings,
  isObsidian = false,
  pageMargin = 'balanced',
  onChangePageMargin,
  onUpdateNoteSettings,
  onPatchEntry,
  onStepProgress,
  onCreateEntry,
  onOpenNote,
  onSearchVaultImages,
  onResolveAssetUrl,
  onBackToHub,
}) => {
  const [viewMode, setViewMode] = useState<'showcase' | 'library'>(
    noteSettings.defaultMode === 'showcase' ? 'showcase' : 'library',
  );
  const [categoryFilter, setCategoryFilter] = useState<HobbyCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<HobbyStatus | 'all'>(
    noteSettings.defaultMode === 'wishlist' ? 'planned' : 'all',
  );
  const [genreFilter, setGenreFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<HobbySortOption>('recent-updated');
  const [searchQuery, setSearchQuery] = useState('');
  const [shellModalOpen, setShellModalOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  const shelfRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (noteSettings.defaultMode === 'wishlist') {
      setViewMode('library');
      setStatusFilter('planned');
    } else {
      setViewMode(noteSettings.defaultMode === 'showcase' ? 'showcase' : 'library');
    }
  }, [noteSettings.defaultMode]);

  const shellPalette = getGbaShellPalette(noteSettings.shell);
  const lcdPalette = getGbaLcdPalette(noteSettings.lcd);
  const marginClass = getPageMarginClass(pageMargin);

  const ongoingEntries = useMemo(
    () =>
      sortHobbyEntries(
        entries.filter((e) => e.status === 'ongoing'),
        'recent-updated',
      ),
    [entries],
  );

  const queueEntries = useMemo(
    () =>
      sortHobbyEntries(
        entries.filter((e) => e.status === 'planned'),
        'recent-added',
      ),
    [entries],
  );

  const allGenres = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      for (const g of e.genres) {
        const clean = g.trim();
        if (!clean) continue;
        map.set(clean, (map.get(clean) ?? 0) + 1);
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([g]) => g);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) {
        return false;
      }
      if (
        genreFilter !== 'all' &&
        !e.genres.some((g) => g.toLowerCase() === genreFilter.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          e.title,
          e.author,
          e.artist,
          e.album,
          e.platform,
          e.subCategory,
          ...e.genres,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    return sortHobbyEntries(list, sortBy);
  }, [entries, viewMode, categoryFilter, statusFilter, genreFilter, searchQuery, sortBy]);

  const activeFilterCount =
    (categoryFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (genreFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'recent-updated' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const handleResetFilters = () => {
    setCategoryFilter('all');
    setStatusFilter('all');
    setGenreFilter('all');
    setSortBy('recent-updated');
    setSearchQuery('');
  };

  const selectedEntry = useMemo(
    () => (selectedEntryId ? entries.find((e) => e.id === selectedEntryId) ?? null : null),
    [entries, selectedEntryId],
  );

  const handleStartFromQueue = (entryId: string) => {
    void onPatchEntry(entryId, {
      status: 'ongoing',
      dateStarted: today,
    });
  };

  const scrollShelfBy = (key: string, delta: number) => {
    shelfRefs.current[key]?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const gamesEntries = useMemo(
    () => filteredEntries.filter((e) => e.category === 'games'),
    [filteredEntries],
  );
  const moviesEntries = useMemo(
    () => filteredEntries.filter((e) => e.category === 'movies'),
    [filteredEntries],
  );
  const booksEntries = useMemo(
    () => filteredEntries.filter((e) => e.category === 'books'),
    [filteredEntries],
  );
  const mangaEntries = useMemo(
    () => filteredEntries.filter((e) => e.category === 'manga'),
    [filteredEntries],
  );
  const musicEntries = useMemo(
    () => filteredEntries.filter((e) => e.category === 'music'),
    [filteredEntries],
  );
  const otherEntries = useMemo(
    () => filteredEntries.filter((e) => e.category === 'other'),
    [filteredEntries],
  );

  return (
    <main
      className={`mx-auto w-full min-w-0 overflow-x-clip pb-32 pt-3 md:pt-4 lg:pt-5 transition-[max-width,padding] duration-150 ${marginClass}`}
    >
      <div className="space-y-4">
        {/* Signature Baketan-II Retro Computer Mini-OS Console */}
        <HobbyRetroConsole
          entries={entries}
          ongoingEntries={ongoingEntries}
          queueEntries={queueEntries}
          allGenres={allGenres}
          noteSettings={noteSettings}
          shellPalette={shellPalette}
          lcdPalette={lcdPalette}
          categoryFilter={categoryFilter}
          statusFilter={statusFilter}
          genreFilter={genreFilter}
          sortBy={sortBy}
          searchQuery={searchQuery}
          activeFilterCount={activeFilterCount}
          onChangeCategoryFilter={setCategoryFilter}
          onChangeStatusFilter={setStatusFilter}
          onChangeGenreFilter={setGenreFilter}
          onChangeSortBy={setSortBy}
          onChangeSearchQuery={setSearchQuery}
          onResetFilters={handleResetFilters}
          onSelectEntry={(id) => setSelectedEntryId(id)}
          onStepProgress={onStepProgress}
          onStartFromQueue={handleStartFromQueue}
          onOpenCreate={() => setCreateOpen(true)}
          onOpenShellSettings={() => setShellModalOpen(true)}
          onResolveCover={(entry) => resolveCover(entry, onResolveAssetUrl)}
          totalEntries={entries.length}
          onBackToHub={onBackToHub}
          onViewAllQueue={() => {
            setStatusFilter('planned');
            setViewMode('library');
          }}
        />

        {/* Slim Collection View Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid grid-cols-2 gap-1 rounded-2xl border-2 border-outline bg-paper p-1 shadow-[0_3px_0_0_var(--shadow-ink)]">
            {(
              [
                { id: 'showcase', label: 'Showcase', icon: Layers },
                { id: 'library', label: 'Library', icon: LayoutGrid },
              ] as const
            ).map((tab) => {
              const active = viewMode === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 sm:px-4 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="hobby-view-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl border-2 border-outline bg-surface-card shadow-[0_2px_0_0_var(--shadow-ink)]"
                    />
                  )}
                  <TabIcon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border-2 border-outline bg-amber-100/90 px-3 text-xs font-bold text-amber-950 dark:bg-amber-950/60 dark:text-amber-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                Filtered ({filteredEntries.length}) · Reset
              </span>
            </button>
          )}
        </div>

        {/* Main Collection Content */}
        {viewMode === 'showcase' ? (
          <div className="space-y-5">
            {/* GAMES — Dark Felt Cartridge Tray */}
            {(gamesEntries.length > 0 || categoryFilter === 'games') && (
              <section className="pa-card-frame relative overflow-hidden rounded-[24px] border-[2.5px] border-outline bg-[#1F242B] p-3.5 sm:p-4 text-[#F3EFE6] shadow-[0_6px_0_0_var(--shadow-ink)]">
                <div
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)',
                    backgroundSize: '12px 12px',
                  }}
                  aria-hidden="true"
                />

                <div className="relative z-10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/25 text-white"
                        style={{ backgroundColor: HOBBY_CATEGORY_MAP.games.accentBg }}
                      >
                        <HobbyCategoryIcon category="games" className="h-4 w-4" />
                      </span>
                      <div>
                        <span className="font-pixel text-[8.5px] text-indigo-300">
                          CARTRIDGE TRAY
                        </span>
                        <h2 className="font-display text-base font-bold leading-tight text-white">
                          Games · {gamesEntries.length}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCategoryFilter('games');
                          setViewMode('library');
                        }}
                        className="text-xs font-bold text-indigo-300 hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollShelfBy('games', -220)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                        aria-label="Scroll games left"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollShelfBy('games', 220)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                        aria-label="Scroll games right"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {gamesEntries.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-white/20 p-5 text-center text-xs text-white/70">
                      No game cartridges match active filters.
                    </p>
                  ) : (
                    <div
                      ref={(el) => {
                        shelfRefs.current.games = el;
                      }}
                      className="pa-scroll-shelf no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1.5 pt-0.5"
                    >
                      {gamesEntries.map((entry) => (
                        <HobbyEntryCard
                          key={entry.id}
                          entry={entry}
                          variant="shelf"
                          compact={noteSettings.compactCards}
                          onSelect={(e) => setSelectedEntryId(e.id)}
                          onStepProgress={(id, delta) => void onStepProgress(id, delta)}
                          onStartFromWishlist={handleStartFromQueue}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* DUAL READING BOOKSHELF — Books (Hardcovers) & Manga (Tankōbon) */}
            {(booksEntries.length > 0 ||
              mangaEntries.length > 0 ||
              categoryFilter === 'books' ||
              categoryFilter === 'manga') && (
              <section
                className={`grid gap-4 ${
                  categoryFilter === 'all' &&
                  booksEntries.length > 0 &&
                  mangaEntries.length > 0
                    ? 'lg:grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {(booksEntries.length > 0 || categoryFilter === 'books') && (
                  <div className="pa-card-frame flex flex-col justify-between overflow-hidden rounded-[22px] border-[2.5px] border-outline bg-paper shadow-[0_5px_0_0_var(--shadow-ink)]">
                    <div className="p-3.5 pb-2 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: HOBBY_CATEGORY_MAP.books.accentBg }}
                          >
                            <HobbyCategoryIcon category="books" className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <span className="font-pixel text-[8px] text-emerald-700 dark:text-emerald-300">
                              HARDBACK FOLIOS
                            </span>
                            <h2 className="font-display text-base font-bold leading-tight text-foreground">
                              Books · {booksEntries.length}
                            </h2>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryFilter('books');
                              setViewMode('library');
                            }}
                            className="mr-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelfBy('books', -190)}
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface-card cursor-pointer"
                            aria-label="Scroll books left"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelfBy('books', 190)}
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface-card cursor-pointer"
                            aria-label="Scroll books right"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div
                        ref={(el) => {
                          shelfRefs.current.books = el;
                        }}
                        className="pa-scroll-shelf no-scrollbar flex snap-x snap-mandatory items-end gap-3.5 overflow-x-auto pb-2 pt-1"
                      >
                        {booksEntries.map((entry) => (
                          <HobbyEntryCard
                            key={entry.id}
                            entry={entry}
                            variant="shelf"
                            compact={noteSettings.compactCards}
                            onSelect={(e) => setSelectedEntryId(e.id)}
                            onStepProgress={(id, delta) => void onStepProgress(id, delta)}
                            onStartFromWishlist={handleStartFromQueue}
                          />
                        ))}
                      </div>
                    </div>
                    <div
                      className="h-3 border-t-2 border-outline bg-[#DFD3BF] dark:bg-[#2F2821]"
                      aria-hidden="true"
                    />
                  </div>
                )}

                {(mangaEntries.length > 0 || categoryFilter === 'manga') && (
                  <div className="pa-card-frame flex flex-col justify-between overflow-hidden rounded-[22px] border-[2.5px] border-outline bg-paper shadow-[0_5px_0_0_var(--shadow-ink)]">
                    <div className="p-3.5 pb-2 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: HOBBY_CATEGORY_MAP.manga.accentBg }}
                          >
                            <HobbyCategoryIcon category="manga" className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <span className="font-pixel text-[8px] text-amber-700 dark:text-amber-300">
                              TANKŌBON RACK
                            </span>
                            <h2 className="font-display text-base font-bold leading-tight text-foreground">
                              Manga · {mangaEntries.length}
                            </h2>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryFilter('manga');
                              setViewMode('library');
                            }}
                            className="mr-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelfBy('manga', -190)}
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface-card cursor-pointer"
                            aria-label="Scroll manga left"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => scrollShelfBy('manga', 190)}
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface-card cursor-pointer"
                            aria-label="Scroll manga right"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div
                        ref={(el) => {
                          shelfRefs.current.manga = el;
                        }}
                        className="pa-scroll-shelf no-scrollbar flex snap-x snap-mandatory items-end gap-3.5 overflow-x-auto pb-2 pt-1"
                      >
                        {mangaEntries.map((entry) => (
                          <HobbyEntryCard
                            key={entry.id}
                            entry={entry}
                            variant="shelf"
                            compact={noteSettings.compactCards}
                            onSelect={(e) => setSelectedEntryId(e.id)}
                            onStepProgress={(id, delta) => void onStepProgress(id, delta)}
                            onStartFromWishlist={handleStartFromQueue}
                          />
                        ))}
                      </div>
                    </div>
                    <div
                      className="h-3 border-t-2 border-outline bg-[#E6D6B8] dark:bg-[#2F2519]"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </section>
            )}

            {/* MOVIES & TV — Screening Room Ticket Strip */}
            {(moviesEntries.length > 0 || categoryFilter === 'movies') && (
              <section className="pa-card-frame overflow-hidden rounded-[22px] border-[2.5px] border-outline bg-[#231E21] text-[#FFFDF7] shadow-[0_5px_0_0_var(--shadow-ink)]">
                <div className="flex items-center justify-between border-b border-white/15 bg-black/25 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-md text-white"
                      style={{ backgroundColor: HOBBY_CATEGORY_MAP.movies.accentBg }}
                    >
                      <HobbyCategoryIcon category="movies" className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-pixel text-[9px] tracking-wider text-rose-200">
                      SCREENING ROOM · {moviesEntries.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('movies');
                        setViewMode('library');
                      }}
                      className="text-xs font-bold text-rose-300 hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollShelfBy('movies', -290)}
                      className="flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white cursor-pointer"
                      aria-label="Scroll movies left"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollShelfBy('movies', 290)}
                      className="flex h-6 w-6 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white cursor-pointer"
                      aria-label="Scroll movies right"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3.5">
                  {moviesEntries.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-white/20 p-5 text-center text-xs text-white/70">
                      No films or series match active filters.
                    </p>
                  ) : (
                    <div
                      ref={(el) => {
                        shelfRefs.current.movies = el;
                      }}
                      className="pa-scroll-shelf no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1.5 pt-0.5"
                    >
                      {moviesEntries.map((entry) => (
                        <HobbyEntryCard
                          key={entry.id}
                          entry={entry}
                          variant="shelf"
                          compact={noteSettings.compactCards}
                          onSelect={(e) => setSelectedEntryId(e.id)}
                          onStepProgress={(id, delta) => void onStepProgress(id, delta)}
                          onStartFromWishlist={handleStartFromQueue}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* MUSIC CASSETTE SHELF & OTHER HOBBIES */}
            {(musicEntries.length > 0 ||
              otherEntries.length > 0 ||
              categoryFilter === 'music' ||
              categoryFilter === 'other') && (
              <section
                className={`grid gap-4 ${
                  categoryFilter === 'all' &&
                  musicEntries.length > 0 &&
                  otherEntries.length > 0
                    ? 'lg:grid-cols-12'
                    : 'grid-cols-1'
                }`}
              >
                {(musicEntries.length > 0 || categoryFilter === 'music') && (
                  <div
                    className={`pa-card-frame rounded-[22px] border-[2.5px] border-outline bg-paper p-3.5 shadow-[0_5px_0_0_var(--shadow-ink)] space-y-2.5 ${
                      categoryFilter === 'all' && otherEntries.length > 0
                        ? 'lg:col-span-7'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: HOBBY_CATEGORY_MAP.music.accentBg }}
                        >
                          <HobbyCategoryIcon category="music" className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <span className="font-pixel text-[8px] text-violet-700 dark:text-violet-300">
                            CASSETTE DECK
                          </span>
                          <h2 className="font-display text-base font-bold leading-tight text-foreground">
                            Music · {musicEntries.length}
                          </h2>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setCategoryFilter('music');
                            setViewMode('library');
                          }}
                          className="mr-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollShelfBy('music', -270)}
                          className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface-card cursor-pointer"
                          aria-label="Scroll music left"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollShelfBy('music', 270)}
                          className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface-card cursor-pointer"
                          aria-label="Scroll music right"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div
                      ref={(el) => {
                        shelfRefs.current.music = el;
                      }}
                      className="pa-scroll-shelf no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 pt-0.5"
                    >
                      {musicEntries.map((entry) => (
                        <HobbyEntryCard
                          key={entry.id}
                          entry={entry}
                          variant="shelf"
                          compact={noteSettings.compactCards}
                          onSelect={(e) => setSelectedEntryId(e.id)}
                          onStepProgress={(id, delta) => void onStepProgress(id, delta)}
                          onStartFromWishlist={handleStartFromQueue}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {(otherEntries.length > 0 || categoryFilter === 'other') && (
                  <div
                    className={`pa-card-frame rounded-[22px] border-[2.5px] border-outline bg-paper p-3.5 shadow-[0_5px_0_0_var(--shadow-ink)] space-y-2.5 ${
                      categoryFilter === 'all' && musicEntries.length > 0
                        ? 'lg:col-span-5'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: HOBBY_CATEGORY_MAP.other.accentBg }}
                        >
                          <HobbyCategoryIcon category="other" className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <span className="font-pixel text-[8px] text-teal-700 dark:text-teal-300">
                            PERSONAL PROJECTS
                          </span>
                          <h2 className="font-display text-base font-bold leading-tight text-foreground">
                            Other · {otherEntries.length}
                          </h2>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCategoryFilter('other');
                          setViewMode('library');
                        }}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                    </div>

                    <div
                      className={`grid gap-2.5 ${
                        categoryFilter === 'other'
                          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
                          : 'grid-cols-2'
                      }`}
                    >
                      {otherEntries.map((entry) => (
                        <HobbyEntryCard
                          key={entry.id}
                          entry={entry}
                          variant="grid"
                          compact={noteSettings.compactCards}
                          onSelect={(e) => setSelectedEntryId(e.id)}
                          onStepProgress={(id, delta) => void onStepProgress(id, delta)}
                          onStartFromWishlist={handleStartFromQueue}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {filteredEntries.length === 0 && (
              <div className="pa-card-frame rounded-[22px] border-2 border-line bg-paper p-8 text-center space-y-2">
                <Sparkles className="mx-auto h-6 w-6 text-muted-foreground" />
                <p className="font-display text-base font-bold text-foreground">
                  No matching entries in archive
                </p>
                <p className="text-xs text-muted-foreground">
                  Clear search or reset active filters to restore your collection view.
                </p>
              </div>
            )}
          </div>
        ) : (
          /* Unified Library Grid or Planned Queue */
          <section className="space-y-3">
            {statusFilter === 'planned' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400/55 bg-amber-50/90 px-4 py-2.5 dark:bg-amber-950/30">
                <div className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                  <p className="text-xs font-semibold text-amber-950 dark:text-amber-100">
                    Planned Queue · Tap <span className="font-bold">Start</span> on any entry to
                    begin tracking and stamp today&apos;s start date.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-outline bg-surface-card px-2.5 py-1 text-xs font-bold text-foreground cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Planned
                </button>
              </div>
            )}

            {filteredEntries.length === 0 ? (
              <div className="pa-card-frame rounded-[22px] border-2 border-line bg-paper p-8 text-center space-y-2">
                <p className="font-display text-base font-bold text-foreground">
                  {statusFilter === 'planned'
                    ? 'Your Planned Queue is empty'
                    : 'No matching hobby entries'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Adjust active filters or create a new entry to populate your archive.
                </p>
              </div>
            ) : (
              <div className="grid grid-flow-dense grid-cols-2 gap-3 sm:grid-cols-4">
                {filteredEntries.map((entry) => {
                  const isWide = entry.category === 'movies' || entry.category === 'music';
                  return (
                    <div key={entry.id} className={isWide ? 'col-span-2' : 'col-span-1'}>
                      <HobbyEntryCard
                        entry={entry}
                        variant={statusFilter === 'planned' ? 'wishlist' : 'grid'}
                        compact={noteSettings.compactCards}
                        onSelect={(e) => setSelectedEntryId(e.id)}
                        onStepProgress={(id, delta) => void onStepProgress(id, delta)}
                        onStartFromWishlist={
                          statusFilter === 'planned' ? handleStartFromQueue : undefined
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Category-Specific Entry Inspector Pop-up */}
      <HobbyEntryInspectorModal
        entry={selectedEntry}
        today={today}
        isObsidian={isObsidian}
        onClose={() => setSelectedEntryId(null)}
        onPatch={onPatchEntry}
        onStepProgress={onStepProgress}
        onOpenNote={onOpenNote}
        onSearchVaultImages={onSearchVaultImages}
        onResolveAssetUrl={onResolveAssetUrl}
      />

      {/* New Entry Creation Modal */}
      <HobbyCreateModal
        open={createOpen}
        defaultCategory={categoryFilter === 'all' ? 'games' : categoryFilter}
        defaultStatus={statusFilter === 'planned' ? 'planned' : 'ongoing'}
        onClose={() => setCreateOpen(false)}
        onCreate={onCreateEntry}
        onSearchVaultImages={onSearchVaultImages}
      />

      {/* Shell & CRT Settings Modal */}
      <AnimatePresence>
        {shellModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
            onClick={() => setShellModalOpen(false)}
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-[26px] border-[3px] border-outline bg-paper p-4 shadow-[0_8px_0_0_var(--shadow-ink)] sm:rounded-[26px] space-y-4 max-h-[88vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Console Shell &amp; Display
                </h2>
                <button
                  type="button"
                  onClick={() => setShellModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-line bg-surface-card cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Computer Shell
                </span>
                <div className="mt-1.5 grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {GBA_SHELL_PRESETS.filter(
                    (s) => QUICK_HOBBY_SHELLS.includes(s.id) || s.id === noteSettings.shell,
                  )
                    .slice(0, 12)
                    .map((s) => {
                      const active = noteSettings.shell === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => void onUpdateNoteSettings({ shell: s.id })}
                          className={`flex items-center gap-1.5 rounded-xl border-2 px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                            active
                              ? 'border-outline bg-surface-card shadow-[0_2px_0_0_var(--shadow-ink)]'
                              : 'border-line bg-background'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/25"
                            style={{ background: s.bodyGradient }}
                          />
                          <span className="truncate">{s.label}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">CRT Tint</span>
                <div className="mt-1.5 grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {GBA_LCD_PRESETS.slice(0, 12).map((l) => {
                    const active = noteSettings.lcd === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() =>
                          void onUpdateNoteSettings({ lcd: l.id as GbaLcdTintId })
                        }
                        className={`flex items-center gap-1.5 rounded-xl border-2 px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'border-outline bg-surface-card shadow-[0_2px_0_0_var(--shadow-ink)]'
                            : 'border-line bg-background'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/25"
                          style={{ background: l.swatch }}
                        />
                        <span className="truncate">{l.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateNoteSettings({ scanlines: !noteSettings.scanlines })
                  }
                  className={`flex items-center justify-between rounded-xl border-2 px-3 py-2 text-xs font-bold cursor-pointer ${
                    noteSettings.scanlines
                      ? 'border-outline bg-indigo-100 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-100'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>CRT Scanlines</span>
                  {noteSettings.scanlines && <Check className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateNoteSettings({ compactCards: !noteSettings.compactCards })
                  }
                  className={`flex items-center justify-between rounded-xl border-2 px-3 py-2 text-xs font-bold cursor-pointer ${
                    noteSettings.compactCards
                      ? 'border-outline bg-indigo-100 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-100'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>Compact Cards</span>
                  {noteSettings.compactCards && <Check className="h-3.5 w-3.5" />}
                </button>
              </div>

              {onChangePageMargin && (
                <div>
                  <span className="font-pixel text-[10px] text-muted-foreground">
                    Screen Width
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {PAGE_MARGIN_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangePageMargin(opt.id)}
                        className={`rounded-xl border-2 px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          pageMargin === opt.id
                            ? 'border-outline bg-foreground text-background'
                            : 'border-line bg-surface-card text-muted-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};
