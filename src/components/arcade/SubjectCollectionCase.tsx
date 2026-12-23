import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { formatShortDate } from '@/src/lib/arcade';
import {
  SUBJECT_COLOR_PRESETS,
  SubjectCollectionItemMeta,
  SubjectColorPreset,
  SubjectItemIconId,
  SubjectProjectItem,
  VaultImageCandidate,
  getSubjectColorPalette,
  isCustomImageIcon,
  normalizeItemIcon,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import { IconPickerControl, SubjectItemIcon } from './SubjectItemIcon';
import { CollectionFilter } from './SubjectGbaHeader';

interface SubjectCollectionCaseProps {
  courseNumber: string;
  projects: SubjectProjectItem[];
  activities: SubjectProjectItem[];
  filter: CollectionFilter;
  editMode: boolean;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onRemoveProject: (projectKey: string) => void | Promise<void>;
  onRemoveActivity: (activityKey: string) => void | Promise<void>;
  onUpdateItemMeta: (
    itemPath: string,
    patch: SubjectCollectionItemMeta,
  ) => void | Promise<void>;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onResolveAssetUrl?: (raw: string) => string | undefined;
}

/**
 * Pure physical slide-down storage case docked directly beneath the console.
 * All management tools (+ SD, + Cart, search, filter, edit mode) live inside the console screen.
 */
export const SubjectCollectionCase: React.FC<SubjectCollectionCaseProps> = ({
  courseNumber,
  projects,
  activities,
  filter,
  editMode,
  onOpenNote,
  onRemoveProject,
  onRemoveActivity,
  onUpdateItemMeta,
  onSearchVaultImages,
  onResolveAssetUrl,
}) => {
  const shelfRef = useRef<HTMLDivElement | null>(null);

  // Customize card popup modal state
  const [customizing, setCustomizing] = useState<SubjectProjectItem | null>(null);
  const [draftIcon, setDraftIcon] = useState<SubjectItemIconId>('clipboard-list');
  const [draftColor, setDraftColor] = useState<SubjectColorPreset>('blue');
  const [draftDue, setDraftDue] = useState('');
  const [draftDone, setDraftDone] = useState(false);

  const items = useMemo(() => {
    const pList = projects.map((p) => ({ ...p, kind: 'project' as const }));
    const aList = activities.map((a) => ({ ...a, kind: 'activity' as const }));
    if (filter === 'project') return pList;
    if (filter === 'activity') return aList;
    return [...pList, ...aList];
  }, [projects, activities, filter]);

  const scrollShelf = (delta: number) => {
    shelfRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const openCustomizer = (item: SubjectProjectItem) => {
    setCustomizing(item);
    setDraftIcon(
      normalizeItemIcon(
        item.icon,
        item.kind === 'activity' ? 'zap' : 'clipboard-list',
      ),
    );
    setDraftColor(
      normalizeSubjectColor(
        item.color,
        item.kind === 'activity' ? 'violet' : 'blue',
      ),
    );
    setDraftDue(item.due ?? '');
    setDraftDone(Boolean(item.done));
  };

  const handleSaveCustom = () => {
    if (!customizing) return;
    void onUpdateItemMeta(customizing.path, {
      icon: draftIcon,
      color: draftColor,
      due: draftDue.trim() || undefined,
      done: draftDone,
    });
    setCustomizing(null);
  };

  return (
    <>
      <div
        className="relative z-0 -mt-5 mx-auto w-[96%] sm:w-[92%] overflow-hidden rounded-b-[22px] border-[3px] border-t-0 border-[#231F1C] bg-[#1F242B] px-3 pt-9 pb-4 sm:px-5 sm:pt-10 shadow-[0_7px_0_0_#231F1C]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1.2px)',
          backgroundSize: '11px 11px',
        }}
        aria-label="Slide-down game collection case"
      >
        {/* Subtle horizontal scroll arrows */}
        {items.length > 2 && (
          <>
            <button
              type="button"
              onClick={() => scrollShelf(-240)}
              aria-label="Scroll collection left"
              className="hidden sm:flex absolute left-1.5 top-1/2 z-20 h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#0E1013] bg-[#2D333D]/95 text-[#FFFCF0] shadow-[0_2px_0_0_#0E1013] hover:bg-[#3A414E] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollShelf(240)}
              aria-label="Scroll collection right"
              className="hidden sm:flex absolute right-1.5 top-1/2 z-20 h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#0E1013] bg-[#2D333D]/95 text-[#FFFCF0] shadow-[0_2px_0_0_#0E1013] hover:bg-[#3A414E] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {items.length === 0 ? (
          <div className="flex h-[154px] items-center justify-center rounded-2xl border-2 border-dashed border-white/15 bg-black/20 px-4 text-center">
            <span className="font-pixel text-[8px] text-white/45">
              EMPTY SLOT — USE CONSOLE SCREEN TO LINK + SD OR + CART
            </span>
          </div>
        ) : (
          /* Single horizontal row with smooth horizontal scrolling */
          <div
            ref={shelfRef}
            className="no-scrollbar pa-scroll-shelf flex flex-nowrap items-end gap-4 overflow-x-auto snap-x snap-mandatory px-1 py-1 sm:px-6"
          >
            {items.map((item) => {
              const isActivity = item.kind === 'activity';
              const itemColor = normalizeSubjectColor(
                item.color,
                isActivity ? 'violet' : 'blue',
              );
              const pal = getSubjectColorPalette(itemColor);
              const iconVal = normalizeItemIcon(
                item.icon,
                isActivity ? 'zap' : 'clipboard-list',
              );
              const hasImg = isCustomImageIcon(iconVal);

              if (!isActivity) {
                /* SD CARD — PROJECT */
                return (
                  <div
                    key={item.key}
                    className="group relative w-[166px] shrink-0 snap-start"
                  >
                    {/* Floating edit/unlink controls */}
                    <div
                      className={`absolute -top-2 right-1.5 z-20 flex items-center gap-1 transition-opacity ${
                        editMode
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCustomizer(item);
                        }}
                        aria-label={`Customize ${item.display}`}
                        title="Customize SD card"
                        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#231F1C] bg-[#FFFCF0] text-[#231F1C] shadow-[0_2px_0_0_#231F1C] cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                      </button>
                      {editMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onRemoveProject(item.key);
                          }}
                          aria-label={`Unlink ${item.display}`}
                          title="Unlink project (keeps note)"
                          className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#231F1C] bg-[#E2693B] text-white shadow-[0_2px_0_0_#231F1C] cursor-pointer"
                        >
                          <X className="h-3 w-3" strokeWidth={3} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        if (editMode) {
                          openCustomizer(item);
                          return;
                        }
                        onOpenNote?.(item.path, e.metaKey || e.ctrlKey);
                      }}
                      className="pa-cart-pop relative flex h-[176px] w-full flex-col justify-between overflow-hidden rounded-[12px] border-[2.5px] border-[#0E1013] p-2 text-left shadow-[0_5px_0_0_#0E1013] cursor-pointer"
                      style={{
                        background: pal.gradient,
                        clipPath:
                          'polygon(0 0, 100% 0, 100% 100%, 16px 100%, 0 calc(100% - 16px))',
                      }}
                    >
                      {/* Side grip ribs */}
                      <div
                        className="pointer-events-none absolute left-0.5 top-4 h-10 w-1.5 cartridge-grip opacity-45"
                        aria-hidden="true"
                      />
                      <div
                        className="pointer-events-none absolute right-0.5 top-4 h-10 w-1.5 cartridge-grip opacity-45"
                        aria-hidden="true"
                      />

                      {/* Cream ruled SD card sticker label */}
                      <div
                        className="relative mx-1 flex flex-1 flex-col justify-between overflow-hidden rounded-[7px] border-2 border-[#231F1C] bg-[#FFFCF0] p-2 text-[#231F1C]"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(180deg, transparent 0 18px, rgba(196,174,136,0.35) 18px 19px)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#231F1C] bg-[#FAF1DC]"
                            style={{ color: pal.softText }}
                          >
                            <SubjectItemIcon
                              name={iconVal}
                              resolveAssetUrl={onResolveAssetUrl}
                              className="h-5 w-5"
                              imageClassName={hasImg ? 'h-full w-full object-cover' : undefined}
                            />
                          </div>
                          {item.done ? (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#231F1C] bg-[#2FA4A0] text-white">
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </span>
                          ) : (
                            <span className="font-pixel text-[6.5px] font-bold text-[#7C7163]">
                              SD
                            </span>
                          )}
                        </div>

                        <div className="mt-1">
                          <div className="line-clamp-2 font-display text-[12px] font-bold leading-tight text-[#231F1C]">
                            {item.display}
                          </div>
                          <div className="mt-0.5 truncate font-pixel text-[6px] text-[#7A6F61] tabular-nums">
                            {item.due
                              ? formatShortDate(item.due)
                              : courseNumber}
                          </div>
                        </div>
                      </div>

                      {/* Gold-green contact pins + orange lock switch */}
                      <div className="mt-1.5 flex items-center justify-between gap-1.5 px-1.5">
                        <div className="flex h-5 flex-1 items-stretch gap-[3px] overflow-hidden rounded-sm border border-[#14171A] bg-[#2B6E47] px-1 pt-0.5">
                          {Array.from({ length: 7 }).map((_, i) => (
                            <span
                              key={i}
                              className="flex-1 rounded-t-[1px] bg-[#E8C55A]"
                            />
                          ))}
                        </div>
                        <span
                          className="h-4 w-2.5 rounded-[2px] border border-[#14171A] bg-[#E87A35]"
                          title="Write-lock tab"
                        />
                      </div>
                    </button>
                  </div>
                );
              }

              /* GAME CARTRIDGE — ACTIVITY */
              return (
                <div
                  key={item.key}
                  className="group relative w-[166px] shrink-0 snap-start"
                >
                  {/* Floating edit/unlink controls */}
                  <div
                    className={`absolute -top-2 right-1.5 z-20 flex items-center gap-1 transition-opacity ${
                      editMode
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openCustomizer(item);
                      }}
                      aria-label={`Customize ${item.display}`}
                      title="Customize cartridge"
                      className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#231F1C] bg-[#FFFCF0] text-[#231F1C] shadow-[0_2px_0_0_#231F1C] cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                    </button>
                    {editMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onRemoveActivity(item.key);
                        }}
                        aria-label={`Unlink ${item.display}`}
                        title="Unlink activity (keeps note)"
                        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#231F1C] bg-[#E2693B] text-white shadow-[0_2px_0_0_#231F1C] cursor-pointer"
                      >
                        <X className="h-3 w-3" strokeWidth={3} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      if (editMode) {
                        openCustomizer(item);
                        return;
                      }
                      onOpenNote?.(item.path, e.metaKey || e.ctrlKey);
                    }}
                    className="pa-cart-pop relative flex h-[176px] w-full flex-col justify-between overflow-hidden rounded-t-[14px] rounded-b-[8px] border-[2.5px] border-[#0E1013] p-2 text-left shadow-[0_5px_0_0_#0E1013] cursor-pointer"
                    style={{ backgroundColor: pal.swatch }}
                  >
                    {/* Raised cartridge top grip lip */}
                    <div className="mb-1.5 flex items-center justify-between gap-1 rounded-md bg-black/22 px-2 py-1">
                      <span className="h-1 flex-1 rounded-full bg-white/30" />
                      <span className="font-pixel text-[6px] font-bold text-white/85">
                        CART
                      </span>
                      <span className="h-1 flex-1 rounded-full bg-white/30" />
                    </div>

                    {/* Recessed art sticker */}
                    <div className="flex flex-1 flex-col justify-between overflow-hidden rounded-[8px] border-2 border-[#231F1C] bg-[#FFFCF0] p-2 text-[#231F1C]">
                      <div className="flex items-start justify-between gap-1.5">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#231F1C]"
                          style={{
                            backgroundColor: hasImg ? '#FAF1DC' : pal.accentBg,
                            color: pal.accentText,
                          }}
                        >
                          <SubjectItemIcon
                            name={iconVal}
                            resolveAssetUrl={onResolveAssetUrl}
                            className="h-5 w-5"
                          />
                        </div>
                        {item.done && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#231F1C] bg-[#2FA4A0] text-white">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        )}
                      </div>

                      <div className="mt-1">
                        <div className="line-clamp-2 font-display text-[12px] font-bold leading-tight text-[#231F1C]">
                          {item.display}
                        </div>
                        <div className="mt-0.5 truncate font-pixel text-[6px] text-[#7A6F61] tabular-nums">
                          {item.due ? formatShortDate(item.due) : 'ACTIVITY'}
                        </div>
                      </div>
                    </div>

                    {/* Bottom insert arrow */}
                    <div className="mt-1 flex items-center justify-center">
                      <span
                        className="inline-block h-0 w-0 border-x-[6px] border-t-[6px] border-x-transparent border-t-black/35"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CUSTOMIZE SD CARD / CARTRIDGE POPUP MODAL */}
      {customizing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setCustomizing(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Customize ${customizing.display}`}
        >
          <div
            className="pa-tray-in w-full max-w-md overflow-hidden rounded-[20px] border-[3px] border-[#231F1C] bg-[#FFFCF0] shadow-[6px_6px_0_0_#231F1C]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b-[2.5px] border-[#231F1C] bg-[#F3EAD5] px-4 py-3">
              <div className="min-w-0">
                <span className="block font-pixel text-[7.5px] font-bold text-[#6E645A]">
                  {customizing.kind === 'activity'
                    ? 'CARTRIDGE STYLE'
                    : 'SD CARD STYLE'}
                </span>
                <h3 className="truncate font-display text-sm font-bold text-[#231F1C]">
                  {customizing.display}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomizing(null)}
                aria-label="Close"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#5B5248] hover:bg-[#E7DCC2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4">
              <div>
                <span className="mb-1.5 block font-pixel text-[8px] font-bold text-[#6E645A]">
                  ICON
                </span>
                <IconPickerControl
                  value={draftIcon}
                  onChange={setDraftIcon}
                  onSearchVaultImages={onSearchVaultImages}
                  onResolveAssetUrl={onResolveAssetUrl}
                  accentBg={getSubjectColorPalette(draftColor).accentBg}
                  accentText={getSubjectColorPalette(draftColor).accentText}
                />
              </div>

              <div>
                <span className="mb-1.5 block font-pixel text-[8px] font-bold text-[#6E645A]">
                  COLOR
                </span>
                <div className="flex flex-wrap gap-2">
                  {SUBJECT_COLOR_PRESETS.map((preset) => {
                    const active = draftColor === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setDraftColor(preset.id)}
                        title={preset.label}
                        className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 cursor-pointer ${
                          active
                            ? 'border-[#231F1C] scale-105 shadow-[0_2px_0_0_#231F1C]'
                            : 'border-black/20'
                        }`}
                        style={{ backgroundColor: preset.swatch }}
                      >
                        {active && (
                          <Check className="h-4 w-4 text-white" strokeWidth={3} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block font-pixel text-[8px] font-bold text-[#6E645A]">
                    DUE DATE
                  </span>
                  <input
                    type="date"
                    value={draftDue}
                    onChange={(e) => setDraftDue(e.target.value)}
                    className="h-9 w-full rounded-xl border-2 border-[#D4C7B0] bg-white px-2.5 text-xs font-semibold text-[#231F1C] focus:border-[#231F1C] focus:outline-none"
                  />
                </label>

                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={() => setDraftDone((v) => !v)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border-2 font-pixel text-[8px] font-bold cursor-pointer ${
                      draftDone
                        ? 'border-[#231F1C] bg-[#2FA4A0] text-white'
                        : 'border-[#D4C7B0] bg-white text-[#5B5248]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                    <span>{draftDone ? 'CLEARED' : 'MARK DONE'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E3D6BE] bg-[#F7F0DE] px-4 py-3">
              <button
                type="button"
                onClick={() => setCustomizing(null)}
                className="rounded-xl border border-[#CBBFA8] bg-white px-3 py-1.5 text-xs font-semibold text-[#231F1C] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCustom}
                className="rounded-xl border-2 border-[#231F1C] bg-[#231F1C] px-4 py-1.5 text-xs font-bold text-[#FFFCF0] shadow-[0_2px_0_0_#0E1013] active:translate-y-0.5 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
