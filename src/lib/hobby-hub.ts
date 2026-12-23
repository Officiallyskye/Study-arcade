import { addDaysISO, iso } from './arcade';
import {
  GbaLcdTintId,
  GbaShellId,
  normalizeGbaLcd,
  normalizeGbaShell,
} from './subject-note';

export type HobbyCategory = 'games' | 'movies' | 'books' | 'manga' | 'music' | 'other';

export type HobbyStatus = 'planned' | 'ongoing' | 'completed' | 'on-hold' | 'dropped';

export type HobbyViewMode = 'showcase' | 'library' | 'wishlist';

export type HobbySortOption =
  | 'recent-updated'
  | 'recent-added'
  | 'rating-desc'
  | 'title-asc'
  | 'date-started'
  | 'date-finished';

export type HobbyMovieKind = 'movie' | 'series';
export type HobbyMusicFormat = 'album' | 'track' | 'playlist';

export interface HobbyEntry {
  id: string;
  notePath: string;
  title: string;
  category: HobbyCategory;
  status: HobbyStatus;
  rating: number; // 0 = unrated, 1..5 stars (supports 0.5 steps if present in YAML)
  cover?: string;
  coverUrl?: string;
  icon?: string;
  iconColor?: string;
  genres: string[];
  tags: string[];
  dateAdded: string;
  dateStarted?: string;
  dateFinished?: string;
  updatedISO: string;
  droppedReason?: string;
  notes?: string;
  pinned?: boolean;

  // Shared flexible progress
  progressCurrent?: number;
  progressTotal?: number;
  progressUnit?: string;

  // Category-specific properties
  platform?: string; // Games
  mediaKind?: HobbyMovieKind; // Movies / TV
  season?: number;
  runtime?: string;
  releaseYear?: number | string; // Movies / Music
  author?: string; // Books / Manga
  volume?: number; // Manga
  artist?: string; // Music
  album?: string; // Music
  musicFormat?: HobbyMusicFormat; // Music
  subCategory?: string; // Other
}

export interface HobbyHubNoteSettings {
  shell: GbaShellId;
  lcd: GbaLcdTintId;
  scanlines: boolean;
  defaultMode: HobbyViewMode;
  compactCards: boolean;
}

export const DEFAULT_HOBBY_HUB_SETTINGS: HobbyHubNoteSettings = {
  shell: 'cream',
  lcd: 'green',
  scanlines: true,
  defaultMode: 'showcase',
  compactCards: false,
};

export interface HobbyEntryPatch {
  title?: string;
  category?: HobbyCategory;
  status?: HobbyStatus;
  rating?: number;
  cover?: string;
  genres?: string[];
  dateStarted?: string;
  dateFinished?: string;
  droppedReason?: string;
  notes?: string;
  pinned?: boolean;
  progressCurrent?: number | null;
  progressTotal?: number | null;
  progressUnit?: string;
  platform?: string;
  mediaKind?: HobbyMovieKind;
  season?: number | null;
  runtime?: string;
  releaseYear?: string;
  author?: string;
  volume?: number | null;
  artist?: string;
  album?: string;
  musicFormat?: HobbyMusicFormat;
  subCategory?: string;
}

export interface NewHobbyEntryPayload {
  title: string;
  category: HobbyCategory;
  status: HobbyStatus;
  rating?: number;
  cover?: string;
  genres?: string[];
  notes?: string;
  progressCurrent?: number;
  progressTotal?: number;
  progressUnit?: string;
  platform?: string;
  mediaKind?: HobbyMovieKind;
  season?: number;
  runtime?: string;
  releaseYear?: string;
  author?: string;
  volume?: number;
  artist?: string;
  album?: string;
  musicFormat?: HobbyMusicFormat;
  subCategory?: string;
}

export interface HobbyCategoryMeta {
  id: HobbyCategory;
  label: string;
  shortLabel: string;
  defaultUnit: string;
  defaultIcon: string;
  accentBg: string;
  accentSoft: string;
  accentText: string;
  accentBorder: string;
  stampLabel: string;
}

export const HOBBY_CATEGORIES: HobbyCategoryMeta[] = [
  {
    id: 'games',
    label: 'Games',
    shortLabel: 'Games',
    defaultUnit: 'hrs',
    defaultIcon: 'gamepad-2',
    accentBg: '#3B63D6',
    accentSoft: '#DCE5FD',
    accentText: '#23429E',
    accentBorder: '#3B63D6',
    stampLabel: 'CLEARED',
  },
  {
    id: 'movies',
    label: 'Movies & TV',
    shortLabel: 'Movies',
    defaultUnit: 'ep',
    defaultIcon: 'clapperboard',
    accentBg: '#C84B5A',
    accentSoft: '#FCE1E4',
    accentText: '#8C2735',
    accentBorder: '#C84B5A',
    stampLabel: 'WATCHED',
  },
  {
    id: 'books',
    label: 'Books',
    shortLabel: 'Books',
    defaultUnit: 'pg',
    defaultIcon: 'book-open',
    accentBg: '#2E8B6E',
    accentSoft: '#D7F2E8',
    accentText: '#1A5E49',
    accentBorder: '#2E8B6E',
    stampLabel: 'READ',
  },
  {
    id: 'manga',
    label: 'Manga',
    shortLabel: 'Manga',
    defaultUnit: 'ch',
    defaultIcon: 'book-marked',
    accentBg: '#D9822B',
    accentSoft: '#FDECD8',
    accentText: '#944F11',
    accentBorder: '#D9822B',
    stampLabel: 'CAUGHT UP',
  },
  {
    id: 'music',
    label: 'Music',
    shortLabel: 'Music',
    defaultUnit: 'tracks',
    defaultIcon: 'disc-3',
    accentBg: '#6A4EC9',
    accentSoft: '#EAE3FC',
    accentText: '#472E96',
    accentBorder: '#6A4EC9',
    stampLabel: 'ROTATION',
  },
  {
    id: 'other',
    label: 'Other',
    shortLabel: 'Other',
    defaultUnit: 'sessions',
    defaultIcon: 'sparkles',
    accentBg: '#27848B',
    accentSoft: '#D5F0F2',
    accentText: '#175B60',
    accentBorder: '#27848B',
    stampLabel: 'MASTERED',
  },
];

export const HOBBY_CATEGORY_MAP: Record<HobbyCategory, HobbyCategoryMeta> =
  HOBBY_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<HobbyCategory, HobbyCategoryMeta>,
  );

export const HOBBY_STATUS_OPTIONS: Array<{
  id: HobbyStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
}> = [
  {
    id: 'planned',
    label: 'Planned',
    shortLabel: 'Planned',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
  },
  {
    id: 'ongoing',
    label: 'Ongoing',
    shortLabel: 'Ongoing',
    badgeClass: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-200',
  },
  {
    id: 'completed',
    label: 'Completed',
    shortLabel: 'Completed',
    badgeClass: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200',
  },
  {
    id: 'on-hold',
    label: 'On Hold',
    shortLabel: 'On Hold',
    badgeClass: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
  },
  {
    id: 'dropped',
    label: 'Dropped',
    shortLabel: 'Dropped',
    badgeClass: 'bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200',
  },
];

export const HOBBY_SORT_OPTIONS: Array<{ id: HobbySortOption; label: string }> = [
  { id: 'recent-updated', label: 'Recently updated' },
  { id: 'recent-added', label: 'Recently added' },
  { id: 'rating-desc', label: 'Highest rated' },
  { id: 'title-asc', label: 'Alphabetical (A–Z)' },
  { id: 'date-started', label: 'Date started' },
  { id: 'date-finished', label: 'Date finished' },
];

export function normalizeHobbyCategory(raw: unknown): HobbyCategory {
  const clean = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (clean === 'game' || clean === 'games' || clean === 'gaming') return 'games';
  if (
    clean === 'movie' ||
    clean === 'movies' ||
    clean === 'film' ||
    clean === 'films' ||
    clean === 'tv' ||
    clean === 'series' ||
    clean === 'anime' ||
    clean === 'show' ||
    clean === 'shows'
  ) {
    return 'movies';
  }
  if (clean === 'book' || clean === 'books' || clean === 'novel' || clean === 'reading') {
    return 'books';
  }
  if (clean === 'manga' || clean === 'manhwa' || clean === 'manhua' || clean === 'comic') {
    return 'manga';
  }
  if (clean === 'music' || clean === 'album' || clean === 'albums' || clean === 'audio') {
    return 'music';
  }
  return 'other';
}

export function normalizeHobbyStatus(raw: unknown): HobbyStatus {
  const clean = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (
    clean === 'wishlist' ||
    clean === 'planned' ||
    clean === 'plan' ||
    clean === 'backlog' ||
    clean === 'to-watch' ||
    clean === 'to-read' ||
    clean === 'to-play'
  ) {
    return 'planned';
  }
  if (
    clean === 'ongoing' ||
    clean === 'playing' ||
    clean === 'watching' ||
    clean === 'reading' ||
    clean === 'listening' ||
    clean === 'active' ||
    clean === 'in-progress'
  ) {
    return 'ongoing';
  }
  if (
    clean === 'completed' ||
    clean === 'done' ||
    clean === 'finished' ||
    clean === 'watched' ||
    clean === 'read' ||
    clean === 'cleared'
  ) {
    return 'completed';
  }
  if (clean === 'on-hold' || clean === 'hold' || clean === 'paused') {
    return 'on-hold';
  }
  if (clean === 'dropped' || clean === 'abandoned') {
    return 'dropped';
  }
  return 'planned';
}

export function normalizeHobbyRating(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') return 0;
  const parsed = Number(String(raw).replace(/\/.*$/, '').trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  // Support imported 10-point ratings automatically by clamping/scaling only if explicitly > 5
  const fiveScale = parsed > 5 ? parsed / 2 : parsed;
  const rounded = Math.round(fiveScale * 2) / 2;
  return Math.min(5, Math.max(0.5, rounded));
}

export function normalizeHobbyHubSettings(
  raw?: Partial<HobbyHubNoteSettings> | Partial<Record<string, unknown>> | null,
): HobbyHubNoteSettings {
  const r = (raw ?? {}) as Record<string, unknown>;
  const boolFrom = (val: unknown, fallback: boolean): boolean => {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const clean = val.trim().toLowerCase();
      if (clean === 'false' || clean === 'off' || clean === 'no') return false;
      if (clean === 'true' || clean === 'on' || clean === 'yes') return true;
    }
    return fallback;
  };
  const modeRaw = String(r.default_mode ?? r.defaultMode ?? DEFAULT_HOBBY_HUB_SETTINGS.defaultMode)
    .trim()
    .toLowerCase();
  const defaultMode: HobbyViewMode =
    modeRaw === 'library' || modeRaw === 'wishlist' ? modeRaw : 'showcase';

  return {
    shell: normalizeGbaShell(r.shell, DEFAULT_HOBBY_HUB_SETTINGS.shell),
    lcd: normalizeGbaLcd(r.lcd ?? DEFAULT_HOBBY_HUB_SETTINGS.lcd),
    scanlines: boolFrom(r.scanlines, DEFAULT_HOBBY_HUB_SETTINGS.scanlines),
    defaultMode,
    compactCards: boolFrom(
      r.compact_cards ?? r.compactCards,
      DEFAULT_HOBBY_HUB_SETTINGS.compactCards,
    ),
  };
}

export function getStatusLabel(status: HobbyStatus, category?: HobbyCategory): string {
  if (status === 'planned') return 'Planned';
  if (status === 'ongoing') {
    if (category === 'games') return 'Playing';
    if (category === 'movies') return 'Watching';
    if (category === 'books' || category === 'manga') return 'Reading';
    if (category === 'music') return 'Listening';
    return 'Active';
  }
  if (status === 'completed') return 'Completed';
  if (status === 'on-hold') return 'On Hold';
  return 'Dropped';
}

export function formatHobbyProgressLabel(entry: HobbyEntry): string | null {
  const cur = entry.progressCurrent;
  const tot = entry.progressTotal;
  const unit = entry.progressUnit ?? HOBBY_CATEGORY_MAP[entry.category].defaultUnit;
  if (cur === undefined && tot === undefined) {
    if (entry.category === 'movies' && entry.mediaKind !== 'series' && entry.runtime) {
      return entry.runtime;
    }
    return null;
  }
  if (entry.category === 'manga') {
    const chPart = `Ch. ${cur ?? 0}${tot ? `/${tot}` : ''}`;
    return entry.volume ? `Vol. ${entry.volume} · ${chPart}` : chPart;
  }
  if (entry.category === 'movies' && entry.mediaKind === 'series') {
    const epPart = `Ep ${cur ?? 0}${tot ? `/${tot}` : ''}`;
    return entry.season ? `S${String(entry.season).padStart(2, '0')} · ${epPart}` : epPart;
  }
  if (cur !== undefined && tot !== undefined && tot > 0) {
    return `${cur}/${tot} ${unit}`;
  }
  if (cur !== undefined) {
    return `${cur} ${unit}`;
  }
  return `${tot} ${unit}`;
}

export function getHobbyProgressPercent(entry: HobbyEntry): number | null {
  if (entry.progressCurrent === undefined || !entry.progressTotal || entry.progressTotal <= 0) {
    return entry.status === 'completed' ? 100 : null;
  }
  return Math.min(100, Math.max(0, Math.round((entry.progressCurrent / entry.progressTotal) * 100)));
}

export function sortHobbyEntries(entries: HobbyEntry[], sort: HobbySortOption): HobbyEntry[] {
  const copy = [...entries];
  copy.sort((a, b) => {
    switch (sort) {
      case 'recent-added':
        return (b.dateAdded || '').localeCompare(a.dateAdded || '') || a.title.localeCompare(b.title);
      case 'rating-desc':
        return (b.rating || 0) - (a.rating || 0) || (b.updatedISO || '').localeCompare(a.updatedISO || '');
      case 'title-asc':
        return a.title.localeCompare(b.title);
      case 'date-started':
        return (b.dateStarted || '').localeCompare(a.dateStarted || '') || (b.updatedISO || '').localeCompare(a.updatedISO || '');
      case 'date-finished':
        return (b.dateFinished || '').localeCompare(a.dateFinished || '') || (b.updatedISO || '').localeCompare(a.updatedISO || '');
      case 'recent-updated':
      default:
        return (b.updatedISO || '').localeCompare(a.updatedISO || '') || a.title.localeCompare(b.title);
    }
  });
  return copy;
}

export function applyHobbyEntryPatch(
  entry: HobbyEntry,
  patch: HobbyEntryPatch,
  todayISO: string,
): HobbyEntry {
  const next: HobbyEntry = {
    ...entry,
    ...patch,
    progressCurrent:
      patch.progressCurrent === null
        ? undefined
        : patch.progressCurrent !== undefined
          ? patch.progressCurrent
          : entry.progressCurrent,
    progressTotal:
      patch.progressTotal === null
        ? undefined
        : patch.progressTotal !== undefined
          ? patch.progressTotal
          : entry.progressTotal,
    season:
      patch.season === null
        ? undefined
        : patch.season !== undefined
          ? patch.season
          : entry.season,
    volume:
      patch.volume === null
        ? undefined
        : patch.volume !== undefined
          ? patch.volume
          : entry.volume,
    updatedISO: `${todayISO}T18:00:00`,
  };

  if (patch.status === 'ongoing' && entry.status !== 'ongoing' && !next.dateStarted) {
    next.dateStarted = todayISO;
  }
  if (patch.status === 'completed' && entry.status !== 'completed') {
    if (!next.dateStarted) next.dateStarted = todayISO;
    if (!next.dateFinished) next.dateFinished = todayISO;
    if (next.progressTotal && next.progressTotal > 0 && (next.progressCurrent ?? 0) < next.progressTotal) {
      next.progressCurrent = next.progressTotal;
    }
  }

  return next;
}

export function stepHobbyEntryProgress(
  entry: HobbyEntry,
  delta: number,
  todayISO: string,
): HobbyEntry {
  const base = entry.progressCurrent ?? 0;
  const rawNext = Math.max(0, base + delta);
  const clamped =
    entry.progressTotal && entry.progressTotal > 0 ? Math.min(entry.progressTotal, rawNext) : rawNext;

  const autoComplete =
    Boolean(entry.progressTotal && entry.progressTotal > 0 && clamped >= entry.progressTotal) &&
    entry.status === 'ongoing';

  return applyHobbyEntryPatch(
    entry,
    {
      progressCurrent: clamped,
      status: autoComplete
        ? 'completed'
        : entry.status === 'planned' && clamped > 0
          ? 'ongoing'
          : entry.status,
    },
    todayISO,
  );
}

export function buildHobbyHubNoteTemplateMarkdown(): string {
  return `---
type: hobby-hub
cssclasses:
  - pocket-arcade-hobby
shell: cream
lcd: green
scanlines: true
default_mode: showcase
compact_cards: false
---

\`\`\`hobby-hub
\`\`\`
`;
}

export function buildHobbyEntryStubMarkdown(
  payload: NewHobbyEntryPayload,
  todayISO: string,
): string {
  const genresYaml =
    payload.genres && payload.genres.length > 0
      ? payload.genres.map((g) => `  - "${g.replace(/"/g, '\\"')}"`).join('\n')
      : '  []';

  const startedLine =
    payload.status === 'ongoing' || payload.status === 'completed' ? todayISO : '';
  const finishedLine = payload.status === 'completed' ? todayISO : '';

  const categoryLines: string[] = [];
  if (payload.category === 'games') {
    categoryLines.push(`platform: "${(payload.platform ?? '').replace(/"/g, '\\"')}"`);
    categoryLines.push(`hours_played: ${payload.progressCurrent ?? 0}`);
    if (payload.progressTotal !== undefined) {
      categoryLines.push(`total_hours: ${payload.progressTotal}`);
    }
  } else if (payload.category === 'movies') {
    categoryLines.push(`media_kind: ${payload.mediaKind ?? 'movie'}`);
    categoryLines.push(`release_year: ${payload.releaseYear ?? ''}`);
    if (payload.mediaKind === 'series') {
      categoryLines.push(`season: ${payload.season ?? 1}`);
      categoryLines.push(`episode: ${payload.progressCurrent ?? 0}`);
      categoryLines.push(`total_episodes: ${payload.progressTotal ?? ''}`);
    } else {
      categoryLines.push(`runtime: "${(payload.runtime ?? '').replace(/"/g, '\\"')}"`);
    }
  } else if (payload.category === 'books') {
    categoryLines.push(`author: "${(payload.author ?? '').replace(/"/g, '\\"')}"`);
    categoryLines.push(`pages_read: ${payload.progressCurrent ?? 0}`);
    categoryLines.push(`total_pages: ${payload.progressTotal ?? ''}`);
  } else if (payload.category === 'manga') {
    categoryLines.push(`author: "${(payload.author ?? '').replace(/"/g, '\\"')}"`);
    categoryLines.push(`volume: ${payload.volume ?? ''}`);
    categoryLines.push(`chapter: ${payload.progressCurrent ?? 0}`);
    categoryLines.push(`total_chapters: ${payload.progressTotal ?? ''}`);
  } else if (payload.category === 'music') {
    categoryLines.push(`artist: "${(payload.artist ?? '').replace(/"/g, '\\"')}"`);
    categoryLines.push(`album: "${(payload.album ?? '').replace(/"/g, '\\"')}"`);
    categoryLines.push(`music_format: ${payload.musicFormat ?? 'album'}`);
    categoryLines.push(`release_year: ${payload.releaseYear ?? ''}`);
    if (payload.progressCurrent !== undefined || payload.progressTotal !== undefined) {
      categoryLines.push(`progress: ${payload.progressCurrent ?? 0}`);
      categoryLines.push(`total: ${payload.progressTotal ?? ''}`);
    }
  } else {
    categoryLines.push(`sub_category: "${(payload.subCategory ?? '').replace(/"/g, '\\"')}"`);
    categoryLines.push(`progress_unit: "${(payload.progressUnit ?? 'sessions').replace(/"/g, '\\"')}"`);
    categoryLines.push(`progress: ${payload.progressCurrent ?? 0}`);
    categoryLines.push(`total: ${payload.progressTotal ?? ''}`);
  }

  const notesYaml = payload.notes?.trim()
    ? `\nnotes: "${payload.notes.trim().replace(/\r?\n/g, ' ').replace(/"/g, '\\"')}"`
    : '';

  return `---
type: hobby
title: "${payload.title.trim().replace(/"/g, '\\"')}"
category: ${payload.category}
status: ${payload.status}
rating: ${payload.rating && payload.rating > 0 ? payload.rating : ''}
cover: "${(payload.cover ?? '').replace(/"/g, '\\"')}"
genres:
${genresYaml}
date_added: ${todayISO}
date_started: ${startedLine}
date_finished: ${finishedLine}
${categoryLines.join('\n')}${notesYaml}
tags:
  - hobby
  - ${payload.category}
---

${payload.notes?.trim() ? `## Notes\n\n${payload.notes.trim()}\n` : `## Notes\n\n`}
`;
}

export function buildHobbyEntryTemplateMarkdown(): string {
  return `---
type: hobby
title: ""
category: games
status: planned
rating: 
cover: ""
genres: []
date_added: ""
date_started: ""
date_finished: ""
notes: ""
tags:
  - hobby
---

## Notes

<%*
// Handed values when created from Hobby Hub's "+ New Entry" button via globalThis.__sjNewHobby,
// or prompts interactively when run directly via Templater.
const H = globalThis.__sjNewHobby;
let title = "";
let category = "games";
let status = "planned";
if (H) {
  title = String(H.title ?? "");
  category = String(H.category ?? "games");
  status = String(H.status ?? "planned");
} else {
  title = await tp.system.prompt("Entry title?");
  category = await tp.system.suggester(
    ["Games", "Movies & TV", "Books", "Manga", "Music", "Other"],
    ["games", "movies", "books", "manga", "music", "other"]
  ) || "games";
  status = await tp.system.suggester(
    ["Planned", "Ongoing", "Completed"],
    ["planned", "ongoing", "completed"]
  ) || "planned";
}
const todayStr = tp.date.now("YYYY-MM-DD");
const safeTitle = String(title || "Untitled Entry").replace(/[\\\\/:*?"<>|]/g, "-");
tp.hooks.on_all_templates_executed(async () => {
  const file = tp.config.target_file;
  if (!file) return;
  await app.fileManager.processFrontMatter(file, (fm) => {
    fm.type = "hobby";
    fm.title = String(title || file.basename);
    fm.category = category;
    fm.status = fm.status || status;
    if (!fm.date_added) fm.date_added = todayStr;
    if ((fm.status === "ongoing" || fm.status === "completed") && !fm.date_started) {
      fm.date_started = todayStr;
    }
    if (fm.status === "completed" && !fm.date_finished) {
      fm.date_finished = todayStr;
    }
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) {
      fm.tags = ["hobby", category];
    }
  });
  if (!H && safeTitle) {
    await tp.file.move("03 - Hobby/" + safeTitle);
  }
});
-%>
`;
}

const posterSvg = (
  bgTop: string,
  bgBottom: string,
  accent: string,
  emblem: string,
  titleTag: string,
) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgTop}"/>
          <stop offset="100%" stop-color="${bgBottom}"/>
        </linearGradient>
      </defs>
      <rect width="240" height="320" fill="url(#g)"/>
      <circle cx="195" cy="52" r="64" fill="${accent}" opacity="0.22"/>
      <circle cx="42" cy="272" r="78" fill="${accent}" opacity="0.16"/>
      <g fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.92">
        ${emblem}
      </g>
      <rect x="20" y="264" width="200" height="32" rx="8" fill="#171923" opacity="0.58"/>
      <text x="120" y="285" text-anchor="middle" font-family="monospace" font-size="13" font-weight="bold" fill="#FFFDF5" letter-spacing="2">${titleTag}</text>
    </svg>`,
  )}`;

export function createInitialHobbyEntries(todayInput?: string): HobbyEntry[] {
  const today = todayInput ?? iso(new Date());
  return [
    {
      id: 'h-game-hades2',
      notePath: '03 - Hobby/Hades II.md',
      title: 'Hades II',
      category: 'games',
      status: 'ongoing',
      rating: 5,
      platform: 'PC / Steam Deck',
      progressCurrent: 34,
      progressTotal: 50,
      progressUnit: 'hrs',
      genres: ['Roguelike', 'Action'],
      tags: ['hobby', 'games'],
      dateAdded: addDaysISO(today, -28),
      dateStarted: addDaysISO(today, -14),
      updatedISO: `${addDaysISO(today, -1)}T21:10:00`,
      coverUrl: posterSvg(
        '#243B6E',
        '#141B33',
        '#69E2B6',
        '<path d="M120 74l36 52-36 74-36-74z"/><circle cx="120" cy="126" r="10"/>',
        'ROGUE · DECK',
      ),
      notes: 'Surface runs with Sister Blades feel unreal on handheld.',
      pinned: true,
    },
    {
      id: 'h-game-metaphor',
      notePath: '03 - Hobby/Metaphor ReFantazio.md',
      title: 'Metaphor: ReFantazio',
      category: 'games',
      status: 'completed',
      rating: 4.5,
      platform: 'PS5',
      progressCurrent: 82,
      progressTotal: 82,
      progressUnit: 'hrs',
      genres: ['JRPG', 'Fantasy'],
      tags: ['hobby', 'games'],
      dateAdded: addDaysISO(today, -70),
      dateStarted: addDaysISO(today, -65),
      dateFinished: addDaysISO(today, -12),
      updatedISO: `${addDaysISO(today, -12)}T19:00:00`,
      coverUrl: posterSvg(
        '#3C2A6E',
        '#1D143B',
        '#F5C451',
        '<polygon points="120,76 156,144 120,198 84,144"/><path d="M90 120h60"/>',
        'ROYAL TOUR',
      ),
      notes: 'Archetype switching keeps every dungeon tense right up to the finale.',
    },
    {
      id: 'h-game-silksong',
      notePath: '03 - Hobby/Hollow Knight Silksong.md',
      title: 'Hollow Knight: Silksong',
      category: 'games',
      status: 'planned',
      rating: 0,
      platform: 'Switch 2 / PC',
      progressTotal: 40,
      progressUnit: 'hrs',
      genres: ['Metroidvania', 'Indie'],
      tags: ['hobby', 'games'],
      dateAdded: addDaysISO(today, -5),
      updatedISO: `${addDaysISO(today, -5)}T12:00:00`,
      coverUrl: posterSvg(
        '#632136',
        '#29101A',
        '#FF9AB2',
        '<path d="M92 92c6 30 28 38 28 74 0-36 22-44 28-74"/><circle cx="106" cy="138" r="6"/><circle cx="134" cy="138" r="6"/>',
        'PHARLOOM',
      ),
      notes: 'Saving a clear weekend once semester finals wrap.',
    },
    {
      id: 'h-movie-severance',
      notePath: '03 - Hobby/Severance.md',
      title: 'Severance',
      category: 'movies',
      mediaKind: 'series',
      status: 'ongoing',
      rating: 5,
      season: 2,
      progressCurrent: 6,
      progressTotal: 10,
      progressUnit: 'ep',
      releaseYear: 2025,
      genres: ['Sci-Fi', 'Thriller'],
      tags: ['hobby', 'movies'],
      dateAdded: addDaysISO(today, -20),
      dateStarted: addDaysISO(today, -16),
      updatedISO: `${addDaysISO(today, -2)}T22:00:00`,
      coverUrl: posterSvg(
        '#174A5A',
        '#0D2530',
        '#8FE3F5',
        '<rect x="78" y="88" width="84" height="96" rx="12"/><line x1="120" y1="88" x2="120" y2="184"/>',
        'LUMON · S02',
      ),
      notes: 'Cold-open framing and sound design are unmatched.',
      pinned: true,
    },
    {
      id: 'h-movie-spirited',
      notePath: '03 - Hobby/Spirited Away.md',
      title: 'Spirited Away',
      category: 'movies',
      mediaKind: 'movie',
      status: 'completed',
      rating: 5,
      runtime: '2h 05m',
      releaseYear: 2001,
      genres: ['Animation', 'Fantasy'],
      tags: ['hobby', 'movies'],
      dateAdded: addDaysISO(today, -45),
      dateStarted: addDaysISO(today, -45),
      dateFinished: addDaysISO(today, -45),
      updatedISO: `${addDaysISO(today, -45)}T23:10:00`,
      coverUrl: posterSvg(
        '#8F2F3C',
        '#3D141C',
        '#FFD79A',
        '<circle cx="120" cy="134" r="42"/><path d="M96 134h48M120 92v84"/>',
        'GHIBLI · 2001',
      ),
      notes: 'Annual comfort rewatch.',
    },
    {
      id: 'h-movie-anora',
      notePath: '03 - Hobby/Flow.md',
      title: 'Flow',
      category: 'movies',
      mediaKind: 'movie',
      status: 'planned',
      rating: 0,
      runtime: '1h 25m',
      releaseYear: 2024,
      genres: ['Animation', 'Adventure'],
      tags: ['hobby', 'movies'],
      dateAdded: addDaysISO(today, -3),
      updatedISO: `${addDaysISO(today, -3)}T14:20:00`,
      coverUrl: posterSvg(
        '#2B5876',
        '#1B2D45',
        '#A9E4D7',
        '<path d="M74 162q46-32 92 0"/><circle cx="120" cy="112" r="24"/>',
        'WATCHLIST',
      ),
    },
    {
      id: 'h-book-hailmary',
      notePath: '03 - Hobby/Project Hail Mary.md',
      title: 'Project Hail Mary',
      category: 'books',
      status: 'ongoing',
      rating: 4.5,
      author: 'Andy Weir',
      progressCurrent: 318,
      progressTotal: 496,
      progressUnit: 'pg',
      genres: ['Sci-Fi', 'Hard SF'],
      tags: ['hobby', 'books'],
      dateAdded: addDaysISO(today, -18),
      dateStarted: addDaysISO(today, -15),
      updatedISO: `${today}T09:15:00`,
      coverUrl: posterSvg(
        '#215E4D',
        '#102E26',
        '#F6D365',
        '<circle cx="120" cy="132" r="38"/><circle cx="154" cy="96" r="10"/>',
        'ANDY WEIR',
      ),
      notes: 'Reading two chapters before bed.',
    },
    {
      id: 'h-book-babel',
      notePath: '03 - Hobby/Babel.md',
      title: 'Babel',
      category: 'books',
      status: 'completed',
      rating: 4,
      author: 'R.F. Kuang',
      progressCurrent: 545,
      progressTotal: 545,
      progressUnit: 'pg',
      genres: ['Dark Academia', 'Fantasy'],
      tags: ['hobby', 'books'],
      dateAdded: addDaysISO(today, -58),
      dateStarted: addDaysISO(today, -55),
      dateFinished: addDaysISO(today, -24),
      updatedISO: `${addDaysISO(today, -24)}T18:00:00`,
      coverUrl: posterSvg(
        '#355245',
        '#1A2923',
        '#E2C68D',
        '<rect x="92" y="84" width="56" height="98" rx="4"/><line x1="108" y1="84" x2="108" y2="182"/>',
        'R.F. KUANG',
      ),
    },
    {
      id: 'h-manga-witchhat',
      notePath: '03 - Hobby/Witch Hat Atelier.md',
      title: 'Witch Hat Atelier',
      category: 'manga',
      status: 'ongoing',
      rating: 5,
      author: 'Kamome Shirahama',
      volume: 13,
      progressCurrent: 78,
      progressTotal: 84,
      progressUnit: 'ch',
      genres: ['Fantasy', 'Seinen'],
      tags: ['hobby', 'manga'],
      dateAdded: addDaysISO(today, -36),
      dateStarted: addDaysISO(today, -33),
      updatedISO: `${addDaysISO(today, -1)}T16:40:00`,
      coverUrl: posterSvg(
        '#8A4B1E',
        '#3E1F0C',
        '#FCE19B',
        '<path d="M120 78l24 58h-48z"/><circle cx="120" cy="154" r="24"/>',
        'VOL 13 · CH 78',
      ),
      notes: 'Best ink hatching & panel layout in modern manga.',
    },
    {
      id: 'h-manga-bluebox',
      notePath: '03 - Hobby/Blue Box.md',
      title: 'Blue Box',
      category: 'manga',
      status: 'planned',
      rating: 0,
      author: 'Kouji Miura',
      volume: 1,
      progressCurrent: 0,
      progressTotal: 180,
      progressUnit: 'ch',
      genres: ['Romance', 'Sports'],
      tags: ['hobby', 'manga'],
      dateAdded: addDaysISO(today, -4),
      updatedISO: `${addDaysISO(today, -4)}T11:30:00`,
      coverUrl: posterSvg(
        '#2B6CA3',
        '#143352',
        '#AEE1FF',
        '<rect x="86" y="88" width="68" height="88" rx="8"/><line x1="86" y1="126" x2="154" y2="126"/>',
        'WISHLIST',
      ),
    },
    {
      id: 'h-music-ram',
      notePath: '03 - Hobby/Random Access Memories.md',
      title: 'Random Access Memories',
      category: 'music',
      status: 'completed',
      rating: 5,
      artist: 'Daft Punk',
      album: 'Random Access Memories',
      musicFormat: 'album',
      releaseYear: 2013,
      progressCurrent: 13,
      progressTotal: 13,
      progressUnit: 'tracks',
      genres: ['Electronic', 'Nu-Disco'],
      tags: ['hobby', 'music'],
      dateAdded: addDaysISO(today, -40),
      dateStarted: addDaysISO(today, -40),
      dateFinished: addDaysISO(today, -39),
      updatedISO: `${addDaysISO(today, -7)}T20:10:00`,
      coverUrl: posterSvg(
        '#3D2B6E',
        '#191130',
        '#F8D26A',
        '<circle cx="120" cy="132" r="42"/><circle cx="120" cy="132" r="12"/>',
        'DAFT PUNK',
      ),
      notes: 'Touch + Instant Crush late-night study soundtrack.',
    },
    {
      id: 'h-music-imaginal',
      notePath: '03 - Hobby/Imaginal Disk.md',
      title: 'Imaginal Disk',
      category: 'music',
      status: 'ongoing',
      rating: 4.5,
      artist: 'Magdalena Bay',
      album: 'Imaginal Disk',
      musicFormat: 'album',
      releaseYear: 2024,
      progressCurrent: 9,
      progressTotal: 15,
      progressUnit: 'tracks',
      genres: ['Synthpop', 'Indie'],
      tags: ['hobby', 'music'],
      dateAdded: addDaysISO(today, -9),
      dateStarted: addDaysISO(today, -9),
      updatedISO: `${addDaysISO(today, -2)}T15:20:00`,
      coverUrl: posterSvg(
        '#273578',
        '#111738',
        '#8BE9FD',
        '<circle cx="120" cy="132" r="44"/><circle cx="120" cy="132" r="14"/>',
        'MAGDALENA BAY',
      ),
    },
    {
      id: 'h-other-gunpla',
      notePath: '03 - Hobby/RG Nu Gundam Build.md',
      title: 'RG Nu Gundam Build',
      category: 'other',
      subCategory: 'Model Kits',
      status: 'ongoing',
      rating: 4.5,
      progressCurrent: 4,
      progressTotal: 7,
      progressUnit: 'runners',
      genres: ['Craft', 'Mecha'],
      tags: ['hobby', 'other'],
      dateAdded: addDaysISO(today, -11),
      dateStarted: addDaysISO(today, -10),
      updatedISO: `${addDaysISO(today, -1)}T17:45:00`,
      coverUrl: posterSvg(
        '#1E5258',
        '#0F292C',
        '#9DF2E6',
        '<rect x="86" y="88" width="68" height="88" rx="10"/><path d="M104 114h32M104 134h32M104 154h18"/>',
        'WORKBENCH',
      ),
      notes: 'Panel-lining fin funnels next.',
    },
    {
      id: 'h-other-film',
      notePath: '03 - Hobby/35mm Film Walk.md',
      title: '35mm Kodak Gold Roll #04',
      category: 'other',
      subCategory: 'Photography',
      status: 'planned',
      rating: 0,
      progressCurrent: 0,
      progressTotal: 36,
      progressUnit: 'shots',
      genres: ['Analog', 'Outdoors'],
      tags: ['hobby', 'other'],
      dateAdded: addDaysISO(today, -2),
      updatedISO: `${addDaysISO(today, -2)}T10:00:00`,
      coverUrl: posterSvg(
        '#5E4A22',
        '#2C220F',
        '#FAD77B',
        '<rect x="78" y="102" width="84" height="58" rx="10"/><circle cx="120" cy="131" r="16"/>',
        '36 EXP',
      ),
    },
  ];
}


