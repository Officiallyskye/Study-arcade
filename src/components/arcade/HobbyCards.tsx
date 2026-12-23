import React from 'react';
import { motion } from 'motion/react';
import {
  BookMarked,
  BookOpen,
  Check,
  Clapperboard,
  Disc3,
  Film,
  Gamepad2,
  Minus,
  Play,
  Plus,
  Sparkles,
  Star,
  Tv,
} from 'lucide-react';
import {
  HOBBY_CATEGORY_MAP,
  HOBBY_STATUS_OPTIONS,
  HobbyCategory,
  HobbyEntry,
  formatHobbyProgressLabel,
  getHobbyProgressPercent,
  getStatusLabel,
} from '@/src/lib/hobby-hub';
import { SubjectItemIcon } from './SubjectItemIcon';

export const HobbyCategoryIcon: React.FC<{
  category: HobbyCategory;
  className?: string;
}> = ({ category, className = 'h-4 w-4' }) => {
  switch (category) {
    case 'games':
      return <Gamepad2 className={className} />;
    case 'movies':
      return <Clapperboard className={className} />;
    case 'books':
      return <BookOpen className={className} />;
    case 'manga':
      return <BookMarked className={className} />;
    case 'music':
      return <Disc3 className={className} />;
    case 'other':
    default:
      return <Sparkles className={className} />;
  }
};

export const StarRatingDisplay: React.FC<{
  rating: number;
  size?: 'xs' | 'sm' | 'md';
  showNumeric?: boolean;
}> = ({ rating, size = 'xs', showNumeric = false }) => {
  const starSize =
    size === 'md' ? 'h-4 w-4' : size === 'sm' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((idx) => {
        const filled = rating >= idx;
        const half = !filled && rating >= idx - 0.5;
        return (
          <span key={idx} className="relative inline-flex">
            <Star
              className={`${starSize} ${
                filled
                  ? 'fill-amber-400 text-amber-500'
                  : half
                    ? 'fill-amber-300/70 text-amber-500'
                    : 'fill-transparent text-muted-foreground/35'
              }`}
            />
          </span>
        );
      })}
      {showNumeric && rating > 0 && (
        <span className="ml-1 text-[10px] font-bold text-foreground/80 tabular-nums">
          {rating.toFixed(rating % 1 === 0 ? 0 : 1)}
        </span>
      )}
    </div>
  );
};

export const StarRatingInput: React.FC<{
  value: number;
  onChange: (next: number) => void;
}> = ({ value, onChange }) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = value >= star;
        const isHalf = !active && value >= star - 0.5;
        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange(value === star ? 0 : star)}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 transition-transform active:scale-90 cursor-pointer ${
              active || isHalf
                ? 'border-amber-500/80 bg-amber-100/80 dark:bg-amber-950/50'
                : 'border-line bg-background hover:border-outline/50'
            }`}
            title={`Rate ${star} star${star > 1 ? 's' : ''}`}
          >
            <Star
              className={`h-4.5 w-4.5 ${
                active
                  ? 'fill-amber-400 text-amber-600'
                  : isHalf
                    ? 'fill-amber-300 text-amber-500'
                    : 'text-muted-foreground/50'
              }`}
            />
          </button>
        );
      })}
      {value > 0 && (
        <button
          type="button"
          onClick={() => onChange(0)}
          className="ml-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
        >
          Clear
        </button>
      )}
    </div>
  );
};

export interface HobbyEntryCardProps {
  entry: HobbyEntry;
  variant?: 'shelf' | 'grid' | 'wishlist';
  compact?: boolean;
  onSelect: (entry: HobbyEntry) => void;
  onStepProgress: (entryId: string, delta: number) => void;
  onStartFromWishlist?: (entryId: string) => void;
}

function getCoverSrc(entry: HobbyEntry): string | undefined {
  return (
    entry.coverUrl ||
    (entry.cover && /^https?:|^data:/i.test(entry.cover) ? entry.cover : undefined)
  );
}

const QuickFooterAction: React.FC<{
  entry: HobbyEntry;
  variant: 'shelf' | 'grid' | 'wishlist';
  onStepProgress: (entryId: string, delta: number) => void;
  onStartFromWishlist?: (entryId: string) => void;
}> = ({ entry, variant, onStepProgress, onStartFromWishlist }) => {
  const progressLabel = formatHobbyProgressLabel(entry);
  const canStep =
    entry.status !== 'dropped' &&
    (entry.progressCurrent !== undefined ||
      entry.progressTotal !== undefined ||
      entry.category === 'games' ||
      entry.category === 'books' ||
      entry.category === 'manga' ||
      (entry.category === 'movies' && entry.mediaKind === 'series') ||
      entry.category === 'other');

  if (variant === 'wishlist' && onStartFromWishlist) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onStartFromWishlist(entry.id);
        }}
        className="inline-flex h-6 items-center gap-1 rounded-md border border-outline bg-indigo-600 px-2 text-[10px] font-bold text-white shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
      >
        <Play className="h-2.5 w-2.5 fill-current" />
        Start
      </button>
    );
  }

  if (!canStep) {
    return progressLabel ? (
      <span className="text-[10px] font-bold text-muted-foreground tabular-nums truncate">
        {progressLabel}
      </span>
    ) : null;
  }

  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      {progressLabel && (
        <span className="text-[10px] font-bold text-foreground/85 tabular-nums max-w-[66px] truncate">
          {progressLabel}
        </span>
      )}
      {(entry.progressCurrent ?? 0) > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStepProgress(entry.id, -1);
          }}
          aria-label={`Decrease progress for ${entry.title}`}
          className="flex h-5 w-5 items-center justify-center rounded border border-line bg-paper text-muted-foreground hover:border-outline hover:text-foreground active:scale-90 cursor-pointer"
        >
          <Minus className="h-2.5 w-2.5" />
        </button>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onStepProgress(entry.id, 1);
        }}
        aria-label={`Increment progress for ${entry.title}`}
        className="flex h-5 w-5 items-center justify-center rounded border border-outline/45 bg-paper text-foreground hover:bg-indigo-100 dark:hover:bg-indigo-950/60 active:scale-90 cursor-pointer"
        title="+1 progress"
      >
        <Plus className="h-2.5 w-2.5" />
      </button>
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 1. GAMES — Retro Cartridge Silhouette (stepped shell, grip ribs, top ribbon, gold pins)
 * -------------------------------------------------------------------------- */
const GameCartridgeCard: React.FC<HobbyEntryCardProps> = ({
  entry,
  variant = 'grid',
  compact = false,
  onSelect,
  onStepProgress,
  onStartFromWishlist,
}) => {
  const cat = HOBBY_CATEGORY_MAP.games;
  const pct = getHobbyProgressPercent(entry);
  const cover = getCoverSrc(entry);
  const isShelf = variant === 'shelf';

  return (
    <motion.article
      layout="position"
      whileHover={{ y: -4, rotate: -0.5 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`group relative flex flex-col ${
        isShelf ? 'w-[184px] sm:w-[198px] shrink-0 snap-start' : 'w-full min-w-0'
      }`}
    >
      {/* Main Stepped Cartridge Housing */}
      <div className="pa-card-frame relative flex flex-1 flex-col overflow-hidden rounded-t-[18px] rounded-b-[10px] border-[2.5px] border-outline bg-[#DCE4FA] dark:bg-[#232B45] shadow-[0_5px_0_0_var(--shadow-ink)]">
        {/* Top Shoulder Grip Bar */}
        <div className="flex items-center justify-between border-b-2 border-outline/30 bg-black/5 px-2.5 py-1.5 dark:bg-white/5">
          <div className="flex flex-col gap-0.5" aria-hidden="true">
            <span className="h-[2px] w-7 rounded-full bg-outline/35" />
            <span className="h-[2px] w-5 rounded-full bg-outline/35" />
          </div>
          <span className="font-pixel text-[8px] font-bold tracking-wider text-foreground/75 truncate max-w-[92px]">
            {entry.platform ? entry.platform.split('/')[0].trim() : 'GAME CART'}
          </span>
          <div className="flex flex-col items-end gap-0.5" aria-hidden="true">
            <span className="h-[2px] w-7 rounded-full bg-outline/35" />
            <span className="h-[2px] w-5 rounded-full bg-outline/35" />
          </div>
        </div>

        {/* Recessed Sticker Art Window */}
        <button
          type="button"
          onClick={() => onSelect(entry)}
          className="m-2 mb-1.5 flex flex-col overflow-hidden rounded-[11px] border-2 border-outline bg-surface-card text-left cursor-pointer"
        >
          <div
            className={`relative w-full overflow-hidden ${
              compact ? 'h-[98px]' : 'h-[116px] sm:h-[124px]'
            }`}
            style={{ backgroundColor: cat.accentSoft }}
          >
            {cover ? (
              <img
                src={cover}
                alt={entry.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2">
                <Gamepad2 className="h-7 w-7 text-indigo-700" />
                <span className="text-center font-display text-xs font-bold text-indigo-950 line-clamp-2">
                  {entry.title}
                </span>
              </div>
            )}
          </div>

          <div className="px-2 py-1.5 bg-surface-card">
            <p className="truncate font-display text-[13px] font-bold text-foreground leading-tight">
              {entry.title}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-semibold text-muted-foreground">
              {getStatusLabel(entry.status, 'games')}
              {entry.platform ? ` · ${entry.platform}` : ''}
            </p>
            {pct !== null && (
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{ width: `${pct}%`, backgroundColor: cat.accentBg }}
                />
              </div>
            )}
          </div>
        </button>

        {/* Bottom Cartridge Pin Foot + Quick Controls */}
        <div className="mt-auto px-2.5 pb-1.5 pt-0.5 flex items-center justify-between gap-1">
          {entry.rating > 0 ? (
            <StarRatingDisplay rating={entry.rating} size="xs" />
          ) : (
            <span className="text-[9.5px] font-semibold text-muted-foreground truncate">
              {entry.genres[0] ?? 'Game'}
            </span>
          )}
          <QuickFooterAction
            entry={entry}
            variant={variant}
            onStepProgress={onStepProgress}
            onStartFromWishlist={onStartFromWishlist}
          />
        </div>

        {/* Gold PCB Connector Pins Strip */}
        <div
          className="mx-3 flex items-end justify-center gap-1 rounded-t-md border-x-2 border-t-2 border-outline/45 bg-[#1B1D24] px-2 pt-1 pb-0.5"
          aria-hidden="true"
        >
          {Array.from({ length: 7 }).map((_, i) => (
            <span
              key={i}
              className="h-1.5 flex-1 rounded-t-[2px] bg-gradient-to-b from-amber-300 to-amber-500"
            />
          ))}
        </div>
      </div>
    </motion.article>
  );
};

/* --------------------------------------------------------------------------
 * 2. MOVIES & TV — Landscape Perforated Cinema Ticket & Film Strip Stub
 * -------------------------------------------------------------------------- */
const MovieTicketCard: React.FC<HobbyEntryCardProps> = ({
  entry,
  variant = 'grid',
  onSelect,
  onStepProgress,
  onStartFromWishlist,
}) => {
  const cat = HOBBY_CATEGORY_MAP.movies;
  const cover = getCoverSrc(entry);
  const pct = getHobbyProgressPercent(entry);
  const isShelf = variant === 'shelf';

  return (
    <motion.article
      layout="position"
      whileHover={{ y: -3, rotate: 0.4 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`pa-card-frame group relative flex overflow-hidden rounded-[14px] border-[2.5px] border-outline bg-surface-card shadow-[0_5px_0_0_var(--shadow-ink)] ${
        isShelf ? 'w-[272px] sm:w-[292px] h-[148px] shrink-0 snap-start' : 'w-full min-h-[144px]'
      }`}
    >
      {/* Left Film-Reel Sprocket Margin */}
      <div
        className="flex w-3.5 shrink-0 flex-col items-center justify-around border-r border-outline/40 bg-[#211E20] py-1.5"
        aria-hidden="true"
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="h-2 w-1.5 rounded-[2px] bg-[#FAF6EB]/85" />
        ))}
      </div>

      {/* Main Screening Zone */}
      <button
        type="button"
        onClick={() => onSelect(entry)}
        className="flex min-w-0 flex-1 items-stretch text-left cursor-pointer"
      >
        <div
          className="relative w-[86px] sm:w-[96px] shrink-0 overflow-hidden border-r border-line"
          style={{ backgroundColor: cat.accentSoft }}
        >
          {cover ? (
            <img
              src={cover}
              alt={entry.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-rose-700">
              {entry.mediaKind === 'series' ? <Tv className="h-6 w-6" /> : <Film className="h-6 w-6" />}
            </div>
          )}

          {entry.status === 'completed' && (
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 -rotate-6 rounded border-2 border-rose-600 bg-white/95 px-1 py-0.5 font-pixel text-[7px] font-bold text-rose-700 shadow-xs">
              WATCHED
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between p-2.5">
          <div>
            <div className="flex items-center justify-between gap-1">
              <span className="font-pixel text-[8px] text-rose-700 dark:text-rose-300">
                {entry.mediaKind === 'series' ? 'TV SERIES' : 'CINEMA'}
                {entry.releaseYear ? ` · ${entry.releaseYear}` : ''}
              </span>
            </div>
            <p className="mt-1 line-clamp-2 font-display text-[13.5px] font-bold leading-tight text-foreground">
              {entry.title}
            </p>
            <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
              {entry.genres.slice(0, 2).join(' · ') || 'Feature'}
            </p>
          </div>

          <div className="space-y-1">
            {pct !== null && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: cat.accentBg }}
                />
              </div>
            )}
            <div className="flex items-center justify-between gap-1">
              {entry.rating > 0 ? (
                <StarRatingDisplay rating={entry.rating} size="xs" />
              ) : (
                <span className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                  {getStatusLabel(entry.status, 'movies')}
                </span>
              )}
            </div>
          </div>
        </div>
      </button>

      {/* Perforated Vertical Tear-Off Seam + Cutout Notches */}
      <div className="relative flex flex-col items-center justify-between" aria-hidden="true">
        <span className="-mt-2 h-3.5 w-3.5 rounded-full border-b-2 border-outline/60 bg-background" />
        <span className="my-1 flex-1 border-l-2 border-dashed border-outline/30" />
        <span className="-mb-2 h-3.5 w-3.5 rounded-full border-t-2 border-outline/60 bg-background" />
      </div>

      {/* Right Ticket Stub Column */}
      <div className="flex w-[72px] shrink-0 flex-col items-center justify-between bg-paper/90 px-1.5 py-2.5 text-center">
        <span className="font-pixel text-[7.5px] tracking-wider text-muted-foreground">
          ADMIT 01
        </span>
        <div className="flex flex-col items-center gap-0.5">
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-outline/30"
            style={{ backgroundColor: cat.accentSoft, color: cat.accentText }}
          >
            {entry.mediaKind === 'series' ? <Tv className="h-3 w-3" /> : <Film className="h-3 w-3" />}
          </span>
          <span className="text-[9.5px] font-bold text-foreground tabular-nums leading-tight">
            {entry.mediaKind === 'series'
              ? `S${String(entry.season ?? 1).padStart(2, '0')}E${entry.progressCurrent ?? 0}`
              : entry.runtime || 'FILM'}
          </span>
        </div>
        <QuickFooterAction
          entry={entry}
          variant={variant}
          onStepProgress={onStepProgress}
          onStartFromWishlist={onStartFromWishlist}
        />
      </div>
    </motion.article>
  );
};

/* --------------------------------------------------------------------------
 * 3. BOOKS — Hardbound Volume (spine bands, cream page block edge, satin bookmark)
 * -------------------------------------------------------------------------- */
const BookVolumeCard: React.FC<HobbyEntryCardProps> = ({
  entry,
  variant = 'grid',
  compact = false,
  onSelect,
  onStepProgress,
  onStartFromWishlist,
}) => {
  const cat = HOBBY_CATEGORY_MAP.books;
  const cover = getCoverSrc(entry);
  const pct = getHobbyProgressPercent(entry);
  const isShelf = variant === 'shelf';

  return (
    <motion.article
      layout="position"
      whileHover={{ y: -4, rotate: -0.6 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`group relative flex flex-col ${
        isShelf ? 'w-[162px] sm:w-[174px] shrink-0 snap-start' : 'w-full min-w-0'
      }`}
    >
      {/* Cream Page-Block Thickness Shadow (Bottom + Right Edge) */}
      <div className="pa-card-frame relative flex flex-1 flex-col overflow-hidden rounded-l-[6px] rounded-r-[15px] border-[2.5px] border-outline bg-surface-card shadow-[4px_5px_0_0_#E6DEC8,4px_5px_0_2px_var(--shadow-ink)]">
        {/* Bound Hardcover Spine with Headband Ribs */}
        <div
          className="absolute inset-y-0 left-0 z-20 flex w-[12px] flex-col justify-between border-r-2 border-black/25 py-3"
          style={{ backgroundColor: cat.accentBg }}
          aria-hidden="true"
        >
          <span className="h-[2px] w-full bg-white/45" />
          <span className="-rotate-90 whitespace-nowrap font-pixel text-[6.5px] tracking-widest text-white/80">
            VOL
          </span>
          <span className="h-[2px] w-full bg-white/45" />
        </div>

        {/* Satin Bookmark Ribbon */}
        <div
          className="pointer-events-none absolute right-3 top-0 z-20 h-7 w-3 border-x border-b border-black/30 shadow-xs"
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

        {/* Cover Jacket */}
        <button
          type="button"
          onClick={() => onSelect(entry)}
          className={`relative ml-[12px] overflow-hidden text-left cursor-pointer ${
            compact ? 'h-[132px]' : 'h-[154px] sm:h-[166px]'
          }`}
          style={{ backgroundColor: cat.accentSoft }}
        >
          {cover ? (
            <img
              src={cover}
              alt={entry.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-emerald-900">
              <BookOpen className="h-7 w-7" />
              <span className="text-center font-display text-xs font-bold leading-tight line-clamp-3">
                {entry.title}
              </span>
            </div>
          )}
        </button>

        {/* Hardcover Spine + Author Footer */}
        <div className="ml-[12px] flex flex-1 flex-col justify-between gap-1.5 border-t border-line bg-surface-card p-2.5">
          <button
            type="button"
            onClick={() => onSelect(entry)}
            className="min-w-0 text-left cursor-pointer"
          >
            <p className="truncate font-display text-[13px] font-bold text-foreground leading-tight">
              {entry.title}
            </p>
            <p className="truncate text-[10.5px] font-medium text-muted-foreground">
              {entry.author || entry.genres[0] || 'Hardcover'}
            </p>
          </button>

          {pct !== null && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{ width: `${pct}%`, backgroundColor: cat.accentBg }}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-1">
            {entry.rating > 0 ? (
              <StarRatingDisplay rating={entry.rating} size="xs" />
            ) : (
              <span className="text-[9.5px] font-bold text-muted-foreground">
                {getStatusLabel(entry.status, 'books')}
              </span>
            )}
            <QuickFooterAction
              entry={entry}
              variant={variant}
              onStepProgress={onStepProgress}
              onStartFromWishlist={onStartFromWishlist}
            />
          </div>
        </div>
      </div>
    </motion.article>
  );
};

/* --------------------------------------------------------------------------
 * 4. MANGA — Slim Tankōbon Paperback with Japanese Obi Paper Belt
 * -------------------------------------------------------------------------- */
const MangaPaperbackCard: React.FC<HobbyEntryCardProps> = ({
  entry,
  variant = 'grid',
  compact = false,
  onSelect,
  onStepProgress,
  onStartFromWishlist,
}) => {
  const cat = HOBBY_CATEGORY_MAP.manga;
  const cover = getCoverSrc(entry);
  const pct = getHobbyProgressPercent(entry);
  const isShelf = variant === 'shelf';

  return (
    <motion.article
      layout="position"
      whileHover={{ y: -4, rotate: 0.6 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`pa-card-frame group relative flex flex-col overflow-hidden rounded-[10px] border-[2.5px] border-outline bg-surface-card shadow-[0_5px_0_0_var(--shadow-ink)] ${
        isShelf ? 'w-[154px] sm:w-[164px] shrink-0 snap-start' : 'w-full min-w-0'
      }`}
    >
      {/* Paperback Spine Fold Crease */}
      <div
        className="pointer-events-none absolute inset-y-0 left-[5px] z-20 w-[1.5px] bg-black/20"
        aria-hidden="true"
      />

      {/* Full-bleed Comic Cover + Top Volume Number */}
      <button
        type="button"
        onClick={() => onSelect(entry)}
        className={`relative w-full overflow-hidden text-left cursor-pointer ${
          compact ? 'h-[136px]' : 'h-[152px] sm:h-[164px]'
        }`}
        style={{ backgroundColor: cat.accentSoft }}
      >
        {cover ? (
          <img
            src={cover}
            alt={entry.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-amber-900">
            <BookMarked className="h-7 w-7" />
            <span className="text-center font-display text-xs font-bold leading-tight">
              {entry.title}
            </span>
          </div>
        )}

        {/* Corner Volume Number Bubble */}
        <span className="absolute right-1.5 top-1.5 rounded-md border-2 border-outline bg-amber-300 px-1.5 py-0.5 font-pixel text-[8px] font-bold text-[#1E1915] shadow-xs">
          {entry.volume ? `VOL.${entry.volume}` : 'MANGA'}
        </span>

        {entry.status === 'completed' && (
          <span className="absolute left-2.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[8.5px] font-bold text-white">
            <Check className="h-2.5 w-2.5" />
            DONE
          </span>
        )}
      </button>

      {/* Iconic Tankōbon "Obi" Paper Wrap Belt */}
      <div className="relative border-t-2 border-outline bg-[#FFF7DF] dark:bg-[#2E2618] p-2.5 space-y-1.5">
        <button
          type="button"
          onClick={() => onSelect(entry)}
          className="min-w-0 w-full text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-pixel text-[8px] text-amber-800 dark:text-amber-300 uppercase">
              {entry.genres[0] ?? 'TANKŌBON'}
            </span>
            {entry.rating > 0 && <StarRatingDisplay rating={entry.rating} size="xs" />}
          </div>
          <p className="mt-0.5 truncate font-display text-[13px] font-bold text-foreground leading-tight">
            {entry.title}
          </p>
        </button>

        {pct !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-900/15 dark:bg-amber-200/15">
            <div
              className="h-full rounded-full transition-[width] duration-200"
              style={{ width: `${pct}%`, backgroundColor: cat.accentBg }}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-1 pt-0.5">
          <span className="truncate text-[10px] font-semibold text-muted-foreground">
            {entry.author || getStatusLabel(entry.status, 'manga')}
          </span>
          <QuickFooterAction
            entry={entry}
            variant={variant}
            onStepProgress={onStepProgress}
            onStartFromWishlist={onStartFromWishlist}
          />
        </div>
      </div>
    </motion.article>
  );
};

/* --------------------------------------------------------------------------
 * 5. MUSIC — Audio Cassette Tape (twin spinning spools, tape window, bottom trapezoid)
 * -------------------------------------------------------------------------- */
const MusicCassetteCard: React.FC<HobbyEntryCardProps> = ({
  entry,
  variant = 'grid',
  onSelect,
  onStepProgress,
  onStartFromWishlist,
}) => {
  const cat = HOBBY_CATEGORY_MAP.music;
  const cover = getCoverSrc(entry);
  const isShelf = variant === 'shelf';
  const spinning = entry.status === 'ongoing';

  return (
    <motion.article
      layout="position"
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`pa-card-frame group relative flex flex-col overflow-hidden rounded-[14px] border-[2.5px] border-outline bg-[#2B2938] text-[#FFFDF7] shadow-[0_5px_0_0_var(--shadow-ink)] ${
        isShelf ? 'w-[254px] sm:w-[270px] shrink-0 snap-start' : 'w-full min-w-0'
      }`}
    >
      {/* Top Screw Corners */}
      <div className="flex items-center justify-between px-2.5 pt-1.5 pb-1 text-[8px] font-pixel text-white/60">
        <span>● SIDE A · {(entry.musicFormat ?? 'ALBUM').toUpperCase()}</span>
        <span>{entry.releaseYear ?? 'HI-FI'} ●</span>
      </div>

      {/* Inner Printed Cassette Label */}
      <button
        type="button"
        onClick={() => onSelect(entry)}
        className="mx-2 flex flex-col gap-2 rounded-[10px] border-2 border-outline bg-[#F6F1FE] dark:bg-[#1E1A2E] p-2 text-left text-foreground cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div
            className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-outline/40"
            style={{ backgroundColor: cat.accentSoft }}
          >
            {cover ? (
              <img
                src={cover}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-violet-700">
                <Disc3 className="h-5 w-5" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[13px] font-bold text-foreground leading-tight">
              {entry.title}
            </p>
            <p className="truncate text-[10.5px] font-semibold text-muted-foreground">
              {entry.artist || entry.album || 'Music'}
            </p>
          </div>
        </div>

        {/* Central Dark Tape Window with Twin Spools */}
        <div className="relative flex h-8 items-center justify-between rounded-full border-2 border-outline/60 bg-[#1B1826] px-4">
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-full border-2 border-dashed border-amber-200/80 bg-[#322C47] ${
              spinning ? 'pa-tape-spin' : ''
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          </span>

          {/* Visible Magnetic Tape Ribbon */}
          <div className="mx-2 flex h-3.5 flex-1 items-center justify-center rounded-sm bg-[#29223B] px-1">
            <div className="h-1 w-full rounded-full bg-amber-500/45" />
          </div>

          <span
            className={`flex h-5 w-5 items-center justify-center rounded-full border-2 border-dashed border-amber-200/80 bg-[#322C47] ${
              spinning ? 'pa-tape-spin' : ''
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          </span>
        </div>
      </button>

      {/* Bottom Trapezoid Guide Lip & Controls */}
      <div className="mt-1.5 flex items-center justify-between gap-2 bg-[#201E2B] px-3 py-1.5 text-white">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full border border-white/40 bg-black/50" />
          {entry.rating > 0 ? (
            <StarRatingDisplay rating={entry.rating} size="xs" />
          ) : (
            <span className="text-[9.5px] font-semibold text-white/70">
              {getStatusLabel(entry.status, 'music')}
            </span>
          )}
        </div>
        <div className="text-foreground">
          <QuickFooterAction
            entry={entry}
            variant={variant}
            onStepProgress={onStepProgress}
            onStartFromWishlist={onStartFromWishlist}
          />
        </div>
      </div>
    </motion.article>
  );
};

/* --------------------------------------------------------------------------
 * 6. OTHER HOBBIES — Modular Pocket Utility Card
 * -------------------------------------------------------------------------- */
const OtherGearTile: React.FC<HobbyEntryCardProps> = ({
  entry,
  variant = 'grid',
  onSelect,
  onStepProgress,
  onStartFromWishlist,
}) => {
  const cat = HOBBY_CATEGORY_MAP.other;
  const cover = getCoverSrc(entry);
  const pct = getHobbyProgressPercent(entry);
  const isShelf = variant === 'shelf';

  return (
    <motion.article
      layout="position"
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={`pa-card-frame group relative flex flex-col justify-between overflow-hidden rounded-[16px] border-[2.5px] border-outline bg-paper p-2.5 shadow-[0_5px_0_0_var(--shadow-ink)] ${
        isShelf ? 'w-[176px] sm:w-[190px] shrink-0 snap-start' : 'w-full min-w-0'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(entry)}
        className="flex flex-col gap-2 text-left cursor-pointer"
      >
        <div className="flex items-start justify-between gap-2">
          <div
            className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-outline bg-surface-card shadow-[0_2px_0_0_var(--shadow-ink)]"
            style={{ backgroundColor: cat.accentSoft }}
          >
            {cover ? (
              <img
                src={cover}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-teal-800">
                {entry.icon ? (
                  <SubjectItemIcon name={entry.icon} className="h-5 w-5" />
                ) : (
                  <Sparkles className="h-5 w-5" />
                )}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <p className="font-pixel text-[8px] text-teal-700 dark:text-teal-300 truncate">
            {entry.subCategory || 'HOBBY'} · {getStatusLabel(entry.status, 'other')}
          </p>
          <p className="mt-0.5 truncate font-display text-[13.5px] font-bold text-foreground leading-tight">
            {entry.title}
          </p>
        </div>

        {pct !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full transition-[width] duration-200"
              style={{ width: `${pct}%`, backgroundColor: cat.accentBg }}
            />
          </div>
        )}
      </button>

      <div className="mt-2 flex items-center justify-between gap-1 border-t border-line pt-1.5">
        {entry.rating > 0 ? (
          <StarRatingDisplay rating={entry.rating} size="xs" />
        ) : (
          <span className="text-[10px] font-semibold text-muted-foreground">
            {getStatusLabel(entry.status, 'other')}
          </span>
        )}
        <QuickFooterAction
          entry={entry}
          variant={variant}
          onStepProgress={onStepProgress}
          onStartFromWishlist={onStartFromWishlist}
        />
      </div>
    </motion.article>
  );
};

/* --------------------------------------------------------------------------
 * Dispatcher Component — Selects category-specific physical card architecture
 * -------------------------------------------------------------------------- */
export const HobbyEntryCard: React.FC<HobbyEntryCardProps> = (props) => {
  switch (props.entry.category) {
    case 'games':
      return <GameCartridgeCard {...props} />;
    case 'movies':
      return <MovieTicketCard {...props} />;
    case 'books':
      return <BookVolumeCard {...props} />;
    case 'manga':
      return <MangaPaperbackCard {...props} />;
    case 'music':
      return <MusicCassetteCard {...props} />;
    case 'other':
    default:
      return <OtherGearTile {...props} />;
  }
};
