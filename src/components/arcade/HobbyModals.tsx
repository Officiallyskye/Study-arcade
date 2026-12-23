import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Disc3,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Minus,
  Play,
  Plus,
  Search,
  Sparkles,
  Tag,
  Tv,
  X,
} from 'lucide-react';
import { formatShortDate } from '@/src/lib/arcade';
import {
  HOBBY_CATEGORIES,
  HOBBY_CATEGORY_MAP,
  HOBBY_STATUS_OPTIONS,
  HobbyCategory,
  HobbyEntry,
  HobbyEntryPatch,
  HobbyMovieKind,
  HobbyMusicFormat,
  HobbyStatus,
  NewHobbyEntryPayload,
  getHobbyProgressPercent,
  getStatusLabel,
} from '@/src/lib/hobby-hub';
import { VaultImageCandidate } from '@/src/lib/subject-note';
import { HobbyCategoryIcon, StarRatingInput } from './HobbyCards';

interface InspectorModalProps {
  entry: HobbyEntry | null;
  today: string;
  isObsidian?: boolean;
  onClose: () => void;
  onPatch: (entryId: string, patch: HobbyEntryPatch) => void | Promise<void>;
  onStepProgress: (entryId: string, delta: number) => void | Promise<void>;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onResolveAssetUrl?: (raw: string) => string | undefined;
}

interface BufferedDraftFields {
  title: string;
  notes: string;
  droppedReason: string;
  cover: string;
  platform: string;
  author: string;
  artist: string;
  album: string;
  subCategory: string;
  runtime: string;
  releaseYear: string;
  progressUnit: string;
  progressCurrent: string;
  progressTotal: string;
  season: string;
  volume: string;
}

function entryToDraft(entry: HobbyEntry): BufferedDraftFields {
  return {
    title: entry.title ?? '',
    notes: entry.notes ?? '',
    droppedReason: entry.droppedReason ?? '',
    cover: entry.cover ?? '',
    platform: entry.platform ?? '',
    author: entry.author ?? '',
    artist: entry.artist ?? '',
    album: entry.album ?? '',
    subCategory: entry.subCategory ?? '',
    runtime: entry.runtime ?? '',
    releaseYear: entry.releaseYear !== undefined ? String(entry.releaseYear) : '',
    progressUnit: entry.progressUnit ?? HOBBY_CATEGORY_MAP[entry.category].defaultUnit,
    progressCurrent: entry.progressCurrent !== undefined ? String(entry.progressCurrent) : '',
    progressTotal: entry.progressTotal !== undefined ? String(entry.progressTotal) : '',
    season: entry.season !== undefined ? String(entry.season) : '',
    volume: entry.volume !== undefined ? String(entry.volume) : '',
  };
}

function useBufferedHobbyEdits(
  entry: HobbyEntry | null,
  onPatch: (entryId: string, patch: HobbyEntryPatch) => void | Promise<void>,
) {
  const [draft, setDraft] = useState<BufferedDraftFields>(() =>
    entry
      ? entryToDraft(entry)
      : {
          title: '',
          notes: '',
          droppedReason: '',
          cover: '',
          platform: '',
          author: '',
          artist: '',
          album: '',
          subCategory: '',
          runtime: '',
          releaseYear: '',
          progressUnit: 'hrs',
          progressCurrent: '',
          progressTotal: '',
          season: '',
          volume: '',
        },
  );

  const entryIdRef = useRef<string | null>(entry?.id ?? null);
  const dirtyPatchRef = useRef<HobbyEntryPatch>({});
  const timerRef = useRef<number | null>(null);
  const onPatchRef = useRef(onPatch);
  onPatchRef.current = onPatch;

  const flushNow = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const targetId = entryIdRef.current;
    const pending = dirtyPatchRef.current;
    if (targetId && Object.keys(pending).length > 0) {
      dirtyPatchRef.current = {};
      void onPatchRef.current(targetId, pending);
    }
  }, []);

  // Reset draft whenever opening a different entry, flushing any prior unsaved draft first
  useEffect(() => {
    if (entryIdRef.current && entryIdRef.current !== (entry?.id ?? null)) {
      flushNow();
    }
    entryIdRef.current = entry?.id ?? null;
    if (entry) {
      setDraft(entryToDraft(entry));
    }
  }, [entry?.id, flushNow]);

  // Keep numeric progress & cover synced if stepped externally while not dirty
  useEffect(() => {
    if (!entry) return;
    setDraft((prev) => ({
      ...prev,
      progressCurrent:
        dirtyPatchRef.current.progressCurrent !== undefined
          ? prev.progressCurrent
          : entry.progressCurrent !== undefined
            ? String(entry.progressCurrent)
            : '',
      progressTotal:
        dirtyPatchRef.current.progressTotal !== undefined
          ? prev.progressTotal
          : entry.progressTotal !== undefined
            ? String(entry.progressTotal)
            : '',
      cover:
        dirtyPatchRef.current.cover !== undefined ? prev.cover : entry.cover ?? '',
    }));
  }, [entry?.progressCurrent, entry?.progressTotal, entry?.cover]);

  // Flush remaining edits on unmount
  useEffect(() => {
    return () => {
      flushNow();
    };
  }, [flushNow]);

  const updateField = useCallback(
    <K extends keyof BufferedDraftFields>(
      field: K,
      value: string,
      toPatch: (val: string) => HobbyEntryPatch,
    ) => {
      setDraft((prev) => ({ ...prev, [field]: value }));
      dirtyPatchRef.current = {
        ...dirtyPatchRef.current,
        ...toPatch(value),
      };
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        flushNow();
      }, 260);
    },
    [flushNow],
  );

  return { draft, updateField, flushNow };
}

/* --------------------------------------------------------------------------
 * Shared Compact Inspector Sub-sections
 * -------------------------------------------------------------------------- */
interface SharedInspectorCtx {
  entry: HobbyEntry;
  today: string;
  isObsidian: boolean;
  resolvedCover?: string;
  draft: BufferedDraftFields;
  updateField: <K extends keyof BufferedDraftFields>(
    field: K,
    value: string,
    toPatch: (val: string) => HobbyEntryPatch,
  ) => void;
  flushNow: () => void;
  onPatch: (entryId: string, patch: HobbyEntryPatch) => void | Promise<void>;
  onStepProgress: (entryId: string, delta: number) => void | Promise<void>;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onClose: () => void;
}

const InspectorActionTopButtons: React.FC<{
  ctx: SharedInspectorCtx;
  tone?: 'dark' | 'light';
}> = ({ ctx, tone = 'light' }) => {
  const { entry, isObsidian, onOpenNote, onClose } = ctx;
  const btnCls =
    tone === 'dark'
      ? 'border-white/30 bg-white/15 text-white hover:bg-white/25'
      : 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]';

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      {isObsidian && onOpenNote && entry.notePath && (
        <button
          type="button"
          onClick={(e) => onOpenNote(entry.notePath, e.metaKey || e.ctrlKey)}
          className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 px-2.5 text-[11px] font-bold active:translate-y-0.5 cursor-pointer ${btnCls}`}
          title="Open Markdown Note"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Note</span>
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close inspector"
        className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 cursor-pointer ${btnCls}`}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

const InspectorStatusAndRating: React.FC<{
  ctx: SharedInspectorCtx;
  compact?: boolean;
}> = ({ ctx, compact = false }) => {
  const { entry, today, draft, updateField, flushNow, onPatch } = ctx;

  return (
    <div className="space-y-2.5">
      {entry.status === 'planned' && (
        <div className="flex items-center justify-between gap-2.5 rounded-xl border-2 border-indigo-500/45 bg-indigo-50/90 px-3 py-2 dark:bg-indigo-950/40">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-indigo-950 dark:text-indigo-100">
              Planned · Ready to start
            </p>
            <p className="text-[10px] text-indigo-800/80 dark:text-indigo-200/80">
              Stamps {today} as start date.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              flushNow();
              void onPatch(entry.id, {
                status: 'ongoing',
                dateStarted: entry.dateStarted || today,
              });
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border-2 border-outline bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" />
            Start
          </button>
        </div>
      )}

      <div>
        <div className="flex flex-wrap gap-1">
          {HOBBY_STATUS_OPTIONS.map((opt) => {
            const active = entry.status === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  flushNow();
                  void onPatch(entry.id, { status: opt.id });
                }}
                className={`rounded-lg border-2 px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-outline bg-foreground text-background shadow-[0_2px_0_0_var(--shadow-ink)]'
                    : 'border-line bg-surface-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>
        {entry.status === 'dropped' && (
          <input
            type="text"
            value={draft.droppedReason}
            onChange={(e) =>
              updateField('droppedReason', e.target.value, (v) => ({ droppedReason: v }))
            }
            placeholder="Reason dropped (optional)..."
            className="mt-1.5 w-full rounded-lg border-2 border-line bg-surface-card px-2.5 py-1 text-xs outline-none focus:border-outline"
          />
        )}
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StarRatingInput
            value={entry.rating}
            onChange={(next) => {
              flushNow();
              void onPatch(entry.id, { rating: next });
            }}
          />
          {entry.rating > 0 && (
            <span className="text-xs font-bold text-amber-600 tabular-nums">
              {entry.rating}/5
            </span>
          )}
        </div>
      )}
    </div>
  );
};

const InspectorProgressControls: React.FC<{
  ctx: SharedInspectorCtx;
  accentBg: string;
}> = ({ ctx, accentBg }) => {
  const { entry, draft, updateField, flushNow, onStepProgress } = ctx;
  const pct = getHobbyProgressPercent(entry);

  return (
    <div className="rounded-xl border-2 border-line bg-surface-card p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-pixel text-[9px] text-muted-foreground">
          Progress {pct !== null ? `· ${pct}%` : ''}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              flushNow();
              void onStepProgress(entry.id, -1);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-line bg-paper text-foreground hover:border-outline cursor-pointer"
            aria-label="Decrease progress"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              flushNow();
              void onStepProgress(entry.id, 1);
            }}
            className="flex h-7 items-center gap-1 rounded-lg border-2 border-outline px-2.5 text-xs font-bold text-white shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
            style={{ backgroundColor: accentBg }}
          >
            <Plus className="h-3.5 w-3.5" />
            1 {draft.progressUnit || 'unit'}
          </button>
        </div>
      </div>

      {pct !== null && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full transition-[width] duration-200"
            style={{ width: `${pct}%`, backgroundColor: accentBg }}
          />
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <div>
          <span className="block text-[9.5px] font-semibold text-muted-foreground">Current</span>
          <input
            type="number"
            min={0}
            value={draft.progressCurrent}
            onChange={(e) =>
              updateField('progressCurrent', e.target.value, (v) => ({
                progressCurrent: v === '' ? null : Math.max(0, Number(v)),
              }))
            }
            placeholder="0"
            className="mt-0.5 w-full rounded-lg border-2 border-line bg-background px-2 py-1 text-xs font-bold tabular-nums outline-none focus:border-outline"
          />
        </div>
        <div>
          <span className="block text-[9.5px] font-semibold text-muted-foreground">Total</span>
          <input
            type="number"
            min={0}
            value={draft.progressTotal}
            onChange={(e) =>
              updateField('progressTotal', e.target.value, (v) => ({
                progressTotal: v === '' ? null : Math.max(0, Number(v)),
              }))
            }
            placeholder="—"
            className="mt-0.5 w-full rounded-lg border-2 border-line bg-background px-2 py-1 text-xs font-bold tabular-nums outline-none focus:border-outline"
          />
        </div>
        <div>
          <span className="block text-[9.5px] font-semibold text-muted-foreground">Unit</span>
          <input
            type="text"
            value={draft.progressUnit}
            onChange={(e) =>
              updateField('progressUnit', e.target.value, (v) => ({ progressUnit: v }))
            }
            className="mt-0.5 w-full rounded-lg border-2 border-line bg-background px-2 py-1 text-xs font-semibold outline-none focus:border-outline"
          />
        </div>
      </div>
    </div>
  );
};

const InspectorDetailsAndNotes: React.FC<{
  ctx: SharedInspectorCtx;
  notesLabel?: string;
}> = ({ ctx, notesLabel = 'Notes' }) => {
  const { entry, draft, updateField, flushNow, onPatch, onSearchVaultImages } = ctx;
  const [genreDraft, setGenreDraft] = useState('');
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [imageQuery, setImageQuery] = useState('');

  const vaultImages =
    showCoverPicker && onSearchVaultImages ? onSearchVaultImages(imageQuery) : [];

  const handleAddGenre = () => {
    const clean = genreDraft.trim();
    if (!clean) return;
    if (!entry.genres.some((g) => g.toLowerCase() === clean.toLowerCase())) {
      flushNow();
      void onPatch(entry.id, { genres: [...entry.genres, clean] });
    }
    setGenreDraft('');
  };

  return (
    <div className="space-y-2.5">
      {/* Notes */}
      <div className="rounded-xl border-2 border-line bg-surface-card p-2.5 space-y-1">
        <span className="font-pixel text-[9px] text-muted-foreground">{notesLabel}</span>
        <textarea
          rows={2}
          value={draft.notes}
          onChange={(e) => updateField('notes', e.target.value, (v) => ({ notes: v }))}
          placeholder="Quick thoughts, impressions, or review notes..."
          className="w-full resize-none rounded-lg border border-line bg-background px-2.5 py-1.5 text-xs leading-relaxed outline-none focus:border-outline"
        />
      </div>

      {/* Genres & Dates */}
      <div className="rounded-xl border-2 border-line bg-surface-card p-2.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1">
          <Tag className="h-3 w-3 text-muted-foreground mr-0.5" />
          {entry.genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                flushNow();
                void onPatch(entry.id, { genres: entry.genres.filter((x) => x !== g) });
              }}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2 py-0.5 text-[10.5px] font-semibold hover:border-rose-400 cursor-pointer"
              title="Remove genre"
            >
              {g}
              <X className="h-2.5 w-2.5 text-muted-foreground" />
            </button>
          ))}
          <div className="flex items-center gap-1 ml-auto">
            <input
              type="text"
              value={genreDraft}
              onChange={(e) => setGenreDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddGenre();
                }
              }}
              placeholder="Add genre..."
              className="w-24 rounded-lg border border-line bg-background px-2 py-0.5 text-[11px] outline-none focus:border-outline"
            />
            <button
              type="button"
              onClick={handleAddGenre}
              className="rounded-lg border border-line bg-paper px-2 py-0.5 text-[10.5px] font-bold hover:border-outline cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <label className="block">
            <span className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-muted-foreground">
              <Calendar className="h-2.5 w-2.5" /> Started
            </span>
            <input
              type="date"
              value={entry.dateStarted ?? ''}
              onChange={(e) => {
                flushNow();
                void onPatch(entry.id, { dateStarted: e.target.value });
              }}
              className="mt-0.5 w-full rounded-lg border border-line bg-background px-2 py-1 text-[11px] font-medium outline-none focus:border-outline"
            />
          </label>
          <label className="block">
            <span className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-muted-foreground">
              <Calendar className="h-2.5 w-2.5" /> Finished
            </span>
            <input
              type="date"
              value={entry.dateFinished ?? ''}
              onChange={(e) => {
                flushNow();
                void onPatch(entry.id, { dateFinished: e.target.value });
              }}
              className="mt-0.5 w-full rounded-lg border border-line bg-background px-2 py-1 text-[11px] font-medium outline-none focus:border-outline"
            />
          </label>
        </div>

        {/* Cover Editor */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-muted-foreground">
              <ImageIcon className="h-2.5 w-2.5" /> Cover
              {entry.dateAdded ? ` · Added ${formatShortDate(entry.dateAdded)}` : ''}
            </span>
            {onSearchVaultImages && (
              <button
                type="button"
                onClick={() => setShowCoverPicker((v) => !v)}
                className="text-[10.5px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {showCoverPicker ? 'Hide Picker' : 'Vault Images'}
              </button>
            )}
          </div>
          <input
            type="text"
            value={draft.cover}
            onChange={(e) => updateField('cover', e.target.value, (v) => ({ cover: v }))}
            placeholder="https://... or [[Attachments/cover.jpg]]"
            className="w-full rounded-lg border border-line bg-background px-2.5 py-1 text-[11px] outline-none focus:border-outline"
          />
          {showCoverPicker && onSearchVaultImages && (
            <div className="space-y-1.5 rounded-lg border border-line bg-paper p-2">
              <div className="flex items-center gap-1.5 rounded border border-line bg-background px-2 py-1">
                <Search className="h-3 w-3 text-muted-foreground" />
                <input
                  type="text"
                  value={imageQuery}
                  onChange={(e) => setImageQuery(e.target.value)}
                  placeholder="Filter vault images..."
                  className="w-full bg-transparent text-xs outline-none"
                />
              </div>
              <div className="grid max-h-28 grid-cols-4 gap-1.5 overflow-y-auto">
                {vaultImages.slice(0, 12).map((img) => (
                  <button
                    key={img.path}
                    type="button"
                    onClick={() => {
                      flushNow();
                      void onPatch(entry.id, { cover: `[[${img.path}]]` });
                      setShowCoverPicker(false);
                    }}
                    className="overflow-hidden rounded border border-line bg-background p-0.5 hover:border-outline cursor-pointer"
                    title={img.path}
                  >
                    <img
                      src={img.previewUrl}
                      alt={img.basename}
                      className="h-10 w-full rounded object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 1. GAMES — Compact Stepped ROM Cartridge Window
 * -------------------------------------------------------------------------- */
const GameCartridgeInspector: React.FC<{ ctx: SharedInspectorCtx }> = ({ ctx }) => {
  const { entry, resolvedCover, draft, updateField } = ctx;
  const cat = HOBBY_CATEGORY_MAP.games;

  return (
    <motion.div
      initial={{ y: -24, scale: 0.96, opacity: 0 }}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      exit={{ y: -16, scale: 0.96, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 390, damping: 28 }}
      onClick={(e) => e.stopPropagation()}
      className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] rounded-b-[14px] border-[3px] border-outline bg-[#DCE4FA] dark:bg-[#232B45] shadow-[0_8px_0_0_var(--shadow-ink)]"
    >
      {/* Top Grip Ribs Shoulder */}
      <div className="flex items-center justify-between border-b-2 border-outline/30 bg-black/5 px-4 py-2 dark:bg-white/5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex flex-col gap-0.5" aria-hidden="true">
            <span className="h-[2px] w-7 rounded-full bg-outline/40" />
            <span className="h-[2px] w-5 rounded-full bg-outline/40" />
          </div>
          <span className="font-pixel text-[9px] font-bold text-foreground/80 truncate">
            {draft.platform || 'GAME CARTRIDGE'}
          </span>
        </div>
        <InspectorActionTopButtons ctx={ctx} />
      </div>

      {/* Recessed Cartridge Sticker + Controls */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        <div
          className="flex items-center gap-3 rounded-[16px] border-2 border-outline bg-surface-card p-2.5 shadow-[0_3px_0_0_var(--shadow-ink)]"
        >
          <div
            className="h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-outline"
            style={{ backgroundColor: cat.accentSoft }}
          >
            {resolvedCover ? (
              <img
                src={resolvedCover}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-indigo-700">
                <HobbyCategoryIcon category="games" className="h-6 w-6" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <span className="inline-block rounded-md border border-outline/30 bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200">
              {getStatusLabel(entry.status, 'games')}
            </span>
            <h2 className="font-display text-lg font-bold leading-tight text-foreground line-clamp-2">
              {entry.title}
            </h2>
            <input
              type="text"
              value={draft.platform}
              onChange={(e) =>
                updateField('platform', e.target.value, (v) => ({ platform: v }))
              }
              placeholder="Platform (PC, Switch, PS5...)"
              className="w-full rounded-lg border border-line bg-background px-2 py-0.5 text-[11px] font-medium outline-none focus:border-outline"
            />
          </div>
        </div>

        <div className="rounded-2xl border-2 border-outline bg-paper p-3 space-y-3">
          <InspectorStatusAndRating ctx={ctx} />
          <InspectorProgressControls ctx={ctx} accentBg={cat.accentBg} />
          <InspectorDetailsAndNotes ctx={ctx} notesLabel="Play Notes" />
        </div>
      </div>

      {/* Gold PCB Connector Pins Strip */}
      <div
        className="mx-6 flex items-end justify-center gap-1.5 rounded-t-lg border-x-2 border-t-2 border-outline bg-[#1B1D24] px-3 pt-1.5 pb-1"
        aria-hidden="true"
      >
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className="h-2 flex-1 rounded-t-[2px] bg-gradient-to-b from-amber-300 to-amber-500"
          />
        ))}
      </div>
    </motion.div>
  );
};

/* --------------------------------------------------------------------------
 * 2. BOOKS — Hardbound Volume Folio with Left Spine & Page-Block Depth
 * -------------------------------------------------------------------------- */
const BookFolioInspector: React.FC<{ ctx: SharedInspectorCtx }> = ({ ctx }) => {
  const { entry, resolvedCover, draft, updateField } = ctx;
  const cat = HOBBY_CATEGORY_MAP.books;

  return (
    <motion.div
      initial={{ scale: 0.93, rotate: -1, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      exit={{ scale: 0.95, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      onClick={(e) => e.stopPropagation()}
      className="relative flex max-h-[90vh] w-full max-w-md overflow-hidden rounded-l-[10px] rounded-r-[24px] border-[3px] border-outline bg-paper shadow-[5px_7px_0_0_#E6DEC8,5px_7px_0_2px_var(--shadow-ink)]"
    >
      {/* Left Bound Spine with Headband Ribs */}
      <div
        className="flex w-4 shrink-0 flex-col justify-between border-r-2 border-outline py-5"
        style={{ backgroundColor: cat.accentBg }}
        aria-hidden="true"
      >
        <span className="h-[2px] w-full bg-white/45" />
        <span className="-rotate-90 whitespace-nowrap font-pixel text-[7px] tracking-widest text-white/85">
          FOLIO
        </span>
        <span className="h-[2px] w-full bg-white/45" />
      </div>

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Satin Ribbon Bookmark */}
        <div
          className="pointer-events-none absolute right-14 top-0 z-10 h-7 w-3.5 border-x border-b border-black/30"
          style={{
            backgroundColor:
              entry.status === 'completed'
                ? '#10B981'
                : entry.status === 'planned'
                  ? '#F59E0B'
                  : '#E11D48',
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)',
          }}
          aria-hidden="true"
        />

        {/* Book Header */}
        <div
          className="flex items-start justify-between gap-3 border-b-2 border-outline/20 p-3.5"
          style={{ backgroundColor: cat.accentSoft }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-22 w-15 shrink-0 overflow-hidden rounded-lg border-2 border-outline bg-surface-card shadow-[2px_3px_0_0_var(--shadow-ink)]">
              {resolvedCover ? (
                <img
                  src={resolvedCover}
                  alt={entry.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-800">
                  <HobbyCategoryIcon category="books" className="h-6 w-6" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <span className="font-pixel text-[8.5px] text-emerald-900">
                {getStatusLabel(entry.status, 'books')} · HARDCOVER
              </span>
              <h2 className="mt-0.5 font-display text-lg font-bold leading-tight text-[#1E1B18] line-clamp-2">
                {entry.title}
              </h2>
              <input
                type="text"
                value={draft.author}
                onChange={(e) =>
                  updateField('author', e.target.value, (v) => ({ author: v }))
                }
                placeholder="Author name..."
                className="mt-1 w-full rounded-lg border border-black/20 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#231F1C] outline-none"
              />
            </div>
          </div>
          <InspectorActionTopButtons ctx={ctx} />
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
          <InspectorStatusAndRating ctx={ctx} />
          <InspectorProgressControls ctx={ctx} accentBg={cat.accentBg} />
          <InspectorDetailsAndNotes ctx={ctx} notesLabel="Margin Notes" />
        </div>
      </div>
    </motion.div>
  );
};

/* --------------------------------------------------------------------------
 * 3. MANGA — Slim Tankōbon Paperback with Bottom Obi Wrap Strip
 * -------------------------------------------------------------------------- */
const MangaTankobonInspector: React.FC<{ ctx: SharedInspectorCtx }> = ({ ctx }) => {
  const { entry, resolvedCover, draft, updateField } = ctx;
  const cat = HOBBY_CATEGORY_MAP.manga;

  return (
    <motion.div
      initial={{ x: 24, scale: 0.97, opacity: 0 }}
      animate={{ x: 0, scale: 1, opacity: 1 }}
      exit={{ x: 18, scale: 0.97, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      onClick={(e) => e.stopPropagation()}
      className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-[18px] border-[3px] border-outline bg-paper shadow-[0_8px_0_0_var(--shadow-ink)]"
    >
      {/* Spine Fold Crease */}
      <div
        className="pointer-events-none absolute inset-y-0 left-2 z-20 w-[2px] bg-black/15"
        aria-hidden="true"
      />

      {/* Comic Jacket Header */}
      <div
        className="flex items-start justify-between gap-3 border-b-2 border-outline/25 p-3.5 pl-5"
        style={{ backgroundColor: cat.accentSoft }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative h-22 w-15 shrink-0 overflow-hidden rounded-lg border-2 border-outline bg-surface-card">
            {resolvedCover ? (
              <img
                src={resolvedCover}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-amber-800">
                <HobbyCategoryIcon category="manga" className="h-6 w-6" />
              </div>
            )}
            <span className="absolute right-1 top-1 rounded border border-outline bg-amber-300 px-1 py-0 font-pixel text-[7.5px] font-bold text-[#1E1915]">
              {draft.volume ? `V.${draft.volume}` : 'VOL'}
            </span>
          </div>

          <div className="min-w-0 space-y-1">
            <h2 className="font-display text-lg font-bold leading-tight text-[#1E1B18] line-clamp-2">
              {entry.title}
            </h2>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={draft.author}
                onChange={(e) =>
                  updateField('author', e.target.value, (v) => ({ author: v }))
                }
                placeholder="Mangaka..."
                className="min-w-0 flex-1 rounded-lg border border-black/20 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#231F1C] outline-none"
              />
              <input
                type="number"
                min={1}
                value={draft.volume}
                onChange={(e) =>
                  updateField('volume', e.target.value, (v) => ({
                    volume: v ? Number(v) : null,
                  }))
                }
                placeholder="Vol"
                className="w-14 rounded-lg border border-black/20 bg-white/80 px-1.5 py-0.5 text-center text-[11px] font-bold text-[#231F1C] outline-none"
              />
            </div>
          </div>
        </div>
        <InspectorActionTopButtons ctx={ctx} />
      </div>

      {/* Paperback Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5 pl-5">
        <InspectorProgressControls ctx={ctx} accentBg={cat.accentBg} />
        <InspectorDetailsAndNotes ctx={ctx} notesLabel="Volume Notes" />
      </div>

      {/* Iconic Tankōbon Bottom "Obi" Paper Wrap Strip */}
      <div className="border-t-[2.5px] border-outline bg-[#FFF7DF] dark:bg-[#2E2618] px-4 py-3 pl-5">
        <InspectorStatusAndRating ctx={ctx} />
      </div>
    </motion.div>
  );
};

/* --------------------------------------------------------------------------
 * 4. MOVIES & TV — Perforated Landscape Screening Ticket & Stub
 * -------------------------------------------------------------------------- */
const MovieTicketInspector: React.FC<{ ctx: SharedInspectorCtx }> = ({ ctx }) => {
  const { entry, resolvedCover, draft, updateField, flushNow, onPatch } = ctx;
  const cat = HOBBY_CATEGORY_MAP.movies;

  return (
    <motion.div
      initial={{ x: -24, scale: 0.97, opacity: 0 }}
      animate={{ x: 0, scale: 1, opacity: 1 }}
      exit={{ x: -18, scale: 0.97, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      onClick={(e) => e.stopPropagation()}
      className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[20px] border-[3px] border-outline bg-paper shadow-[0_8px_0_0_var(--shadow-ink)] sm:flex-row"
    >
      {/* Left Film-Sprocket Strip */}
      <div
        className="flex h-5 sm:h-auto sm:w-5 shrink-0 flex-row sm:flex-col items-center justify-around bg-[#211E20] px-3 sm:px-0 sm:py-3"
        aria-hidden="true"
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <span key={i} className="h-2 w-2 rounded-[2px] bg-[#FAF6EB]/85" />
        ))}
      </div>

      {/* Main Screening Body */}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="h-20 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-outline"
              style={{ backgroundColor: cat.accentSoft }}
            >
              {resolvedCover ? (
                <img
                  src={resolvedCover}
                  alt={entry.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-rose-700">
                  {entry.mediaKind === 'series' ? (
                    <Tv className="h-5 w-5" />
                  ) : (
                    <Film className="h-5 w-5" />
                  )}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <span className="font-pixel text-[8.5px] text-rose-700 dark:text-rose-300">
                {entry.mediaKind === 'series' ? 'TV SERIES' : 'CINEMA TICKET'}
                {draft.releaseYear ? ` · ${draft.releaseYear}` : ''}
              </span>
              <h2 className="mt-0.5 font-display text-lg font-bold leading-tight text-foreground line-clamp-2">
                {entry.title}
              </h2>
            </div>
          </div>

          <div className="sm:hidden">
            <InspectorActionTopButtons ctx={ctx} />
          </div>
        </div>

        <InspectorStatusAndRating ctx={ctx} />
        <InspectorDetailsAndNotes ctx={ctx} notesLabel="Screening Notes" />
      </div>

      {/* Vertical Perforated Tear-Off Seam */}
      <div
        className="relative hidden sm:flex flex-col items-center justify-between"
        aria-hidden="true"
      >
        <span className="-mt-2.5 h-5 w-5 rounded-full border-b-2 border-outline bg-black/60" />
        <span className="my-1.5 flex-1 border-l-2 border-dashed border-outline/40" />
        <span className="-mb-2.5 h-5 w-5 rounded-full border-t-2 border-outline bg-black/60" />
      </div>

      {/* Right ADMIT 01 Ticket Stub Column */}
      <div className="flex shrink-0 flex-col justify-between gap-3 border-t-2 border-dashed border-outline/40 bg-surface-card p-3.5 sm:w-[228px] sm:border-t-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-pixel text-[9px] text-muted-foreground">ADMIT 01</span>
          <div className="hidden sm:block">
            <InspectorActionTopButtons ctx={ctx} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            {(['movie', 'series'] as HobbyMovieKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  flushNow();
                  void onPatch(entry.id, { mediaKind: kind });
                }}
                className={`rounded-lg border-2 py-1 text-[11px] font-bold cursor-pointer ${
                  (entry.mediaKind ?? 'movie') === kind
                    ? 'border-outline bg-rose-600 text-white'
                    : 'border-line bg-paper text-muted-foreground'
                }`}
              >
                {kind === 'movie' ? 'Movie' : 'Series'}
              </button>
            ))}
          </div>

          {entry.mediaKind === 'series' ? (
            <div className="grid grid-cols-2 gap-1.5">
              <label className="block">
                <span className="text-[9.5px] font-semibold text-muted-foreground">Season</span>
                <input
                  type="number"
                  min={1}
                  value={draft.season}
                  onChange={(e) =>
                    updateField('season', e.target.value, (v) => ({
                      season: v ? Number(v) : null,
                    }))
                  }
                  placeholder="1"
                  className="mt-0.5 w-full rounded-lg border border-line bg-background px-2 py-1 text-xs font-bold outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[9.5px] font-semibold text-muted-foreground">Year</span>
                <input
                  type="text"
                  value={draft.releaseYear}
                  onChange={(e) =>
                    updateField('releaseYear', e.target.value, (v) => ({ releaseYear: v }))
                  }
                  placeholder="2025"
                  className="mt-0.5 w-full rounded-lg border border-line bg-background px-2 py-1 text-xs font-bold outline-none"
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              <label className="block">
                <span className="text-[9.5px] font-semibold text-muted-foreground">Runtime</span>
                <input
                  type="text"
                  value={draft.runtime}
                  onChange={(e) =>
                    updateField('runtime', e.target.value, (v) => ({ runtime: v }))
                  }
                  placeholder="2h 05m"
                  className="mt-0.5 w-full rounded-lg border border-line bg-background px-2 py-1 text-xs font-bold outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[9.5px] font-semibold text-muted-foreground">Year</span>
                <input
                  type="text"
                  value={draft.releaseYear}
                  onChange={(e) =>
                    updateField('releaseYear', e.target.value, (v) => ({ releaseYear: v }))
                  }
                  placeholder="2024"
                  className="mt-0.5 w-full rounded-lg border border-line bg-background px-2 py-1 text-xs font-bold outline-none"
                />
              </label>
            </div>
          )}
        </div>

        <InspectorProgressControls ctx={ctx} accentBg={cat.accentBg} />
      </div>
    </motion.div>
  );
};

/* --------------------------------------------------------------------------
 * 5. MUSIC — Dark Cassette Shell + Printed J-Card Liner
 * -------------------------------------------------------------------------- */
const MusicCassetteInspector: React.FC<{ ctx: SharedInspectorCtx }> = ({ ctx }) => {
  const { entry, resolvedCover, draft, updateField, flushNow, onPatch } = ctx;
  const cat = HOBBY_CATEGORY_MAP.music;
  const spinning = entry.status === 'ongoing';

  return (
    <motion.div
      initial={{ scale: 0.92, y: 18, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      exit={{ scale: 0.94, y: 12, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 370, damping: 28 }}
      onClick={(e) => e.stopPropagation()}
      className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-[20px] border-[3px] border-outline bg-[#2B2938] text-[#FFFDF7] shadow-[0_8px_0_0_var(--shadow-ink)]"
    >
      {/* Cassette Upper Shell with Twin Tape Spools */}
      <div className="p-3.5 pb-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-pixel text-[8.5px] text-amber-200/90">
            SIDE A · {(entry.musicFormat ?? 'ALBUM').toUpperCase()}
            {draft.releaseYear ? ` · ${draft.releaseYear}` : ''}
          </span>
          <InspectorActionTopButtons ctx={ctx} tone="dark" />
        </div>

        {/* Dark Tape Reel Window */}
        <div className="flex h-10 items-center justify-between rounded-full border-2 border-white/25 bg-[#191624] px-5">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-dashed border-amber-200/85 bg-[#322C47] ${
              spinning ? 'pa-tape-spin' : ''
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-white" />
          </span>
          <div className="mx-3 flex h-4 flex-1 items-center justify-center rounded bg-[#29223B] px-2">
            <div className="h-1 w-full rounded-full bg-amber-400/50" />
          </div>
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-dashed border-amber-200/85 bg-[#322C47] ${
              spinning ? 'pa-tape-spin' : ''
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-white" />
          </span>
        </div>
      </div>

      {/* Cream J-Card Liner Card Body */}
      <div className="mx-2 mb-2 flex-1 space-y-3 overflow-y-auto rounded-[14px] border-2 border-outline bg-paper p-3.5 text-foreground">
        <div className="flex items-center gap-3">
          <div
            className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-outline"
            style={{ backgroundColor: cat.accentSoft }}
          >
            {resolvedCover ? (
              <img
                src={resolvedCover}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-violet-700">
                <Disc3 className="h-6 w-6" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="font-display text-base font-bold leading-tight text-foreground truncate">
              {entry.title}
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={draft.artist}
                onChange={(e) =>
                  updateField('artist', e.target.value, (v) => ({ artist: v }))
                }
                placeholder="Artist..."
                className="rounded-lg border border-line bg-background px-2 py-0.5 text-[11px] font-semibold outline-none focus:border-outline"
              />
              <select
                value={entry.musicFormat ?? 'album'}
                onChange={(e) => {
                  flushNow();
                  void onPatch(entry.id, {
                    musicFormat: e.target.value as HobbyMusicFormat,
                  });
                }}
                className="rounded-lg border border-line bg-background px-2 py-0.5 text-[11px] font-semibold outline-none focus:border-outline"
              >
                <option value="album">Album</option>
                <option value="track">Track</option>
                <option value="playlist">Playlist</option>
              </select>
            </div>
          </div>
        </div>

        <InspectorStatusAndRating ctx={ctx} />
        <InspectorProgressControls ctx={ctx} accentBg={cat.accentBg} />
        <InspectorDetailsAndNotes ctx={ctx} notesLabel="Liner Notes" />
      </div>
    </motion.div>
  );
};

/* --------------------------------------------------------------------------
 * 6. OTHER — Modular Pocket Utility Card
 * -------------------------------------------------------------------------- */
const OtherUtilityInspector: React.FC<{ ctx: SharedInspectorCtx }> = ({ ctx }) => {
  const { entry, resolvedCover, draft, updateField } = ctx;
  const cat = HOBBY_CATEGORY_MAP.other;

  return (
    <motion.div
      initial={{ y: 18, scale: 0.95, opacity: 0 }}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      exit={{ y: 12, scale: 0.96, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 370, damping: 28 }}
      onClick={(e) => e.stopPropagation()}
      className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-[22px] border-[3px] border-outline bg-paper shadow-[0_8px_0_0_var(--shadow-ink)]"
    >
      <div
        className="flex items-center justify-between border-b-2 border-outline/25 px-4 py-2.5"
        style={{ backgroundColor: cat.accentSoft }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border-2 border-outline bg-surface-card">
            {resolvedCover ? (
              <img
                src={resolvedCover}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-teal-800">
                <HobbyCategoryIcon category="other" className="h-5 w-5" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <span className="font-pixel text-[8px] text-teal-900">
              {draft.subCategory || 'OTHER HOBBY'}
            </span>
            <h2 className="truncate font-display text-base font-bold text-[#1E1B18]">
              {entry.title}
            </h2>
          </div>
        </div>
        <InspectorActionTopButtons ctx={ctx} />
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        <input
          type="text"
          value={draft.subCategory}
          onChange={(e) =>
            updateField('subCategory', e.target.value, (v) => ({ subCategory: v }))
          }
          placeholder="Sub-category (Model Kits, Photography, Cooking...)"
          className="w-full rounded-xl border-2 border-line bg-surface-card px-3 py-1.5 text-xs font-medium outline-none focus:border-outline"
        />
        <InspectorStatusAndRating ctx={ctx} />
        <InspectorProgressControls ctx={ctx} accentBg={cat.accentBg} />
        <InspectorDetailsAndNotes ctx={ctx} notesLabel="Log Notes" />
      </div>
    </motion.div>
  );
};

/* --------------------------------------------------------------------------
 * Category-Specific Inspector Dispatcher Modal
 * -------------------------------------------------------------------------- */
export const HobbyEntryInspectorModal: React.FC<InspectorModalProps> = ({
  entry,
  today,
  isObsidian = false,
  onClose,
  onPatch,
  onStepProgress,
  onOpenNote,
  onSearchVaultImages,
  onResolveAssetUrl,
}) => {
  const { draft, updateField, flushNow } = useBufferedHobbyEdits(entry, onPatch);

  const handleClose = useCallback(() => {
    flushNow();
    onClose();
  }, [flushNow, onClose]);

  if (!entry) return null;

  const resolvedCover =
    entry.coverUrl ||
    (entry.cover && onResolveAssetUrl ? onResolveAssetUrl(entry.cover) : undefined) ||
    (entry.cover && /^https?:|^data:/i.test(entry.cover) ? entry.cover : undefined);

  const ctx: SharedInspectorCtx = {
    entry,
    today,
    isObsidian,
    resolvedCover,
    draft,
    updateField,
    flushNow,
    onPatch,
    onStepProgress,
    onOpenNote,
    onSearchVaultImages,
    onClose: handleClose,
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-4"
        onClick={handleClose}
      >
        {entry.category === 'games' && <GameCartridgeInspector ctx={ctx} />}
        {entry.category === 'books' && <BookFolioInspector ctx={ctx} />}
        {entry.category === 'manga' && <MangaTankobonInspector ctx={ctx} />}
        {entry.category === 'movies' && <MovieTicketInspector ctx={ctx} />}
        {entry.category === 'music' && <MusicCassetteInspector ctx={ctx} />}
        {entry.category === 'other' && <OtherUtilityInspector ctx={ctx} />}
      </motion.div>
    </AnimatePresence>
  );
};

/* --------------------------------------------------------------------------
 * New Entry Creation Modal
 * -------------------------------------------------------------------------- */
interface CreateModalProps {
  open: boolean;
  defaultCategory?: HobbyCategory;
  defaultStatus?: HobbyStatus;
  onClose: () => void;
  onCreate: (payload: NewHobbyEntryPayload) => Promise<void> | void;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
}

const FORMAT_PREVIEW_COPY: Record<HobbyCategory, string> = {
  games: 'Adds as a Game Cartridge',
  movies: 'Adds as a Cinema Ticket',
  books: 'Adds as a Hardcover Book',
  manga: 'Adds as a Paperback Manga',
  music: 'Adds as an Audio Cassette',
  other: 'Adds as a Hobby Card',
};

export const HobbyCreateModal: React.FC<CreateModalProps> = ({
  open,
  defaultCategory = 'games',
  defaultStatus = 'planned',
  onClose,
  onCreate,
  onSearchVaultImages,
}) => {
  const [category, setCategory] = useState<HobbyCategory>(defaultCategory);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<HobbyStatus>(defaultStatus);
  const [rating, setRating] = useState(0);
  const [cover, setCover] = useState('');
  const [genresText, setGenresText] = useState('');
  const [creatorField, setCreatorField] = useState('');
  const [mediaKind, setMediaKind] = useState<HobbyMovieKind>('movie');
  const [musicFormat, setMusicFormat] = useState<HobbyMusicFormat>('album');
  const [progressTotal, setProgressTotal] = useState('');
  const [notes, setNotes] = useState('');
  const [showVaultImages, setShowVaultImages] = useState(false);
  const [imgQuery, setImgQuery] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCategory(defaultCategory);
      setStatus(defaultStatus);
      setTitle('');
      setRating(0);
      setCover('');
      setGenresText('');
      setCreatorField('');
      setProgressTotal('');
      setNotes('');
      setShowVaultImages(false);
      setSaving(false);
    }
  }, [open, defaultCategory, defaultStatus]);

  if (!open) return null;

  const cat = HOBBY_CATEGORY_MAP[category];
  const vaultImgs =
    showVaultImages && onSearchVaultImages ? onSearchVaultImages(imgQuery) : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);

    const genres = genresText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const totalNum = progressTotal ? Math.max(0, Number(progressTotal)) : undefined;

    const payload: NewHobbyEntryPayload = {
      title: title.trim(),
      category,
      status,
      rating: rating > 0 ? rating : undefined,
      cover: cover.trim() || undefined,
      genres,
      notes: notes.trim() || undefined,
      progressCurrent: status === 'completed' && totalNum ? totalNum : 0,
      progressTotal: totalNum,
      progressUnit: cat.defaultUnit,
      platform: category === 'games' ? creatorField.trim() || undefined : undefined,
      author:
        category === 'books' || category === 'manga'
          ? creatorField.trim() || undefined
          : undefined,
      artist: category === 'music' ? creatorField.trim() || undefined : undefined,
      subCategory: category === 'other' ? creatorField.trim() || undefined : undefined,
      mediaKind: category === 'movies' ? mediaKind : undefined,
      musicFormat: category === 'music' ? musicFormat : undefined,
    };

    try {
      await onCreate(payload);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
        onClick={onClose}
      >
        <motion.form
          onSubmit={handleSubmit}
          initial={{ y: 36, scale: 0.96, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ y: 24, scale: 0.96, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[26px] border-[3px] border-outline bg-paper shadow-[0_8px_0_0_var(--shadow-ink)] sm:rounded-[26px]"
        >
          {/* Category-Reactive Header */}
          <div
            className="flex items-center justify-between border-b-2 border-outline/25 px-4 py-3 transition-colors"
            style={{ backgroundColor: cat.accentSoft }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-outline text-white shadow-[0_2px_0_0_var(--shadow-ink)]"
                style={{ backgroundColor: cat.accentBg }}
              >
                <HobbyCategoryIcon category={category} className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#1E1B18]">
                  New {cat.shortLabel} Entry
                </h2>
                <p className="text-[11px] font-semibold text-[#4A433C]">
                  {FORMAT_PREVIEW_COPY[category]}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-outline bg-surface-card text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
            {/* Category Picker */}
            <div>
              <span className="font-pixel text-[10px] text-muted-foreground">Medium</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {HOBBY_CATEGORIES.map((item) => {
                  const active = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      className={`flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-line bg-background/70 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <HobbyCategoryIcon category={item.id} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="font-pixel text-[10px] text-muted-foreground">Title</label>
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Enter ${cat.shortLabel.toLowerCase()} title...`}
                className="mt-1 w-full rounded-xl border-2 border-line bg-surface-card px-3 py-2 text-sm font-semibold outline-none focus:border-outline"
              />
            </div>

            {/* Status & Total */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">Status</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as HobbyStatus)}
                  className="mt-1 w-full rounded-xl border-2 border-line bg-surface-card px-3 py-2 text-xs font-semibold outline-none focus:border-outline"
                >
                  {HOBBY_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Total ({cat.defaultUnit})
                </span>
                <input
                  type="number"
                  min={0}
                  value={progressTotal}
                  onChange={(e) => setProgressTotal(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border-2 border-line bg-surface-card px-3 py-2 text-xs font-semibold outline-none focus:border-outline"
                />
              </div>
            </div>

            {/* Adaptive Primary Metadata Field */}
            {category === 'movies' ? (
              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">Type</span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(['movie', 'series'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setMediaKind(k)}
                      className={`rounded-xl border-2 py-1.5 text-xs font-semibold cursor-pointer ${
                        mediaKind === k
                          ? 'border-outline bg-surface-card text-foreground'
                          : 'border-line bg-background text-muted-foreground'
                      }`}
                    >
                      {k === 'movie' ? 'Film / Movie' : 'TV / Series'}
                    </button>
                  ))}
                </div>
              </div>
            ) : category === 'music' ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="font-pixel text-[10px] text-muted-foreground">Artist</span>
                  <input
                    type="text"
                    value={creatorField}
                    onChange={(e) => setCreatorField(e.target.value)}
                    placeholder="Artist name"
                    className="mt-1 w-full rounded-xl border-2 border-line bg-surface-card px-3 py-1.5 text-xs outline-none focus:border-outline"
                  />
                </div>
                <div>
                  <span className="font-pixel text-[10px] text-muted-foreground">Format</span>
                  <select
                    value={musicFormat}
                    onChange={(e) => setMusicFormat(e.target.value as HobbyMusicFormat)}
                    className="mt-1 w-full rounded-xl border-2 border-line bg-surface-card px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-outline"
                  >
                    <option value="album">Album</option>
                    <option value="track">Track</option>
                    <option value="playlist">Playlist</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">
                  {category === 'games'
                    ? 'Platform'
                    : category === 'other'
                      ? 'Sub-category'
                      : 'Author / Creator'}
                </span>
                <input
                  type="text"
                  value={creatorField}
                  onChange={(e) => setCreatorField(e.target.value)}
                  placeholder={
                    category === 'games'
                      ? 'PC, Switch, PS5...'
                      : category === 'other'
                        ? 'Model Kits, Photography...'
                        : 'Author or Mangaka'
                  }
                  className="mt-1 w-full rounded-xl border-2 border-line bg-surface-card px-3 py-1.5 text-xs outline-none focus:border-outline"
                />
              </div>
            )}

            {/* 5-Star Rating */}
            <div>
              <span className="font-pixel text-[10px] text-muted-foreground">
                Rating (Optional)
              </span>
              <div className="mt-1">
                <StarRatingInput value={rating} onChange={setRating} />
              </div>
            </div>

            {/* Cover & Genres */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-pixel text-[10px] text-muted-foreground">Cover Image</span>
                {onSearchVaultImages && (
                  <button
                    type="button"
                    onClick={() => setShowVaultImages((v) => !v)}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {showVaultImages ? 'Hide Vault Picker' : 'Pick Vault Image'}
                  </button>
                )}
              </div>
              <input
                type="text"
                value={cover}
                onChange={(e) => setCover(e.target.value)}
                placeholder="https://... or [[Attachments/cover.jpg]]"
                className="w-full rounded-xl border-2 border-line bg-surface-card px-3 py-1.5 text-xs outline-none focus:border-outline"
              />
              {showVaultImages && onSearchVaultImages && (
                <div className="space-y-1.5 rounded-xl border border-line bg-surface-card p-2">
                  <input
                    type="text"
                    value={imgQuery}
                    onChange={(e) => setImgQuery(e.target.value)}
                    placeholder="Filter vault images..."
                    className="w-full rounded-lg border border-line bg-background px-2 py-1 text-xs outline-none"
                  />
                  <div className="grid max-h-28 grid-cols-4 gap-1.5 overflow-y-auto">
                    {vaultImgs.slice(0, 12).map((img) => (
                      <button
                        key={img.path}
                        type="button"
                        onClick={() => {
                          setCover(`[[${img.path}]]`);
                          setShowVaultImages(false);
                        }}
                        className="overflow-hidden rounded-lg border border-line bg-background p-0.5 hover:border-outline cursor-pointer"
                      >
                        <img
                          src={img.previewUrl}
                          alt={img.basename}
                          className="h-10 w-full rounded object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <span className="font-pixel text-[10px] text-muted-foreground">
                Genres (comma-separated)
              </span>
              <input
                type="text"
                value={genresText}
                onChange={(e) => setGenresText(e.target.value)}
                placeholder="Sci-Fi, Fantasy, Indie..."
                className="mt-1 w-full rounded-xl border-2 border-line bg-surface-card px-3 py-1.5 text-xs outline-none focus:border-outline"
              />
            </div>

            <div>
              <span className="font-pixel text-[10px] text-muted-foreground">Notes</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Initial thoughts or notes..."
                className="mt-1 w-full resize-none rounded-xl border-2 border-line bg-surface-card px-3 py-1.5 text-xs outline-none focus:border-outline"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t-2 border-line bg-surface-card px-4 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border-2 border-line bg-paper px-4 py-2 text-xs font-bold text-foreground cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || saving}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-outline px-4 py-2 text-xs font-bold text-white shadow-[0_3px_0_0_var(--shadow-ink)] disabled:opacity-50 active:translate-y-0.5 cursor-pointer"
              style={{ backgroundColor: cat.accentBg }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : `Add ${cat.shortLabel}`}
            </button>
          </div>
        </motion.form>
      </motion.div>
    </AnimatePresence>
  );
};
