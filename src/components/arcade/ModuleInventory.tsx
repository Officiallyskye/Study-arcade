import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Monitor,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { ArcadeState, ArcadeTheme, QuizEvent, diffDays } from '@/src/lib/arcade';
import {
  AVATAR_FACE_OPTIONS,
  AVATAR_TINT_OPTIONS,
  CRT_COLOR_OPTIONS,
  DEFAULT_HERO_CONFIG,
  HERO_MODULE_CATALOG,
  HERO_PRESETS,
  HERO_SLOT_META,
  HERO_SLOT_ORDER,
  HeroConfig,
  HeroModuleCatalogItem,
  HeroModuleId,
  HeroModuleSize,
  HeroSlotId,
  PAGE_MARGIN_OPTIONS,
  SHELL_ACCENT_OPTIONS,
  STICKER_TAG_OPTIONS,
  canPlaceInSlot,
  detectMatchingPreset,
  getCrtColor,
  getDefaultSlotForModule,
  getModuleMeta,
  getShellAccent,
  getStickerTag,
  resolveHeroConfig,
} from '@/src/lib/hero-modules';
import {
  AvatarFaceGlyph,
  AvatarFaceScreen,
  resolveAvatarExpression,
} from '@/src/components/arcade/AvatarFaceScreen';

interface ModuleInventoryProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: ArcadeState;
  today: string;
  quizzes: QuizEvent[];
  isObsidian?: boolean;
  onSave: (heroConfig: HeroConfig, theme?: ArcadeTheme) => void;
}

type DrawerTab = 'parts' | 'style' | 'screen';

const SIZE_SHORT: Record<HeroModuleSize, string> = {
  small: 'S',
  standard: 'M',
  wide: 'W',
};

const CARTRIDGE_STYLES: Record<
  HeroModuleCatalogItem['accent'],
  { bg: string; cap: string; text: string; badge: string }
> = {
  terra: {
    bg: '#C84F27',
    cap: '#E56D43',
    text: '#FFFDF7',
    badge: '#7F2B11',
  },
  teal: {
    bg: '#238682',
    cap: '#38ABA6',
    text: '#F4FFFE',
    badge: '#124D4A',
  },
  violet: {
    bg: '#5848C2',
    cap: '#7667DE',
    text: '#F8F7FF',
    badge: '#33287A',
  },
  green: {
    bg: '#3D8252',
    cap: '#55A06C',
    text: '#F5FFF8',
    badge: '#214D2F',
  },
};

const THEME_OPTIONS: Array<{
  id: ArcadeTheme;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'auto', label: 'Auto', icon: Monitor },
];

const WAREHOUSE_PAGE_SIZE = 9;

export const ModuleInventory: React.FC<ModuleInventoryProps> = ({
  open,
  onOpenChange,
  state,
  today,
  isObsidian = false,
  onSave,
}) => {
  const [draft, setDraft] = useState<HeroConfig>(() =>
    resolveHeroConfig(state.settings.heroConfig),
  );
  const [draftTheme, setDraftTheme] = useState<ArcadeTheme>(
    state.settings.theme ?? (isObsidian ? 'auto' : 'light'),
  );
  const [activeTab, setActiveTab] = useState<DrawerTab>('parts');
  const [selectedSlot, setSelectedSlot] = useState<HeroSlotId>('upperRight');
  const [showAllParts, setShowAllParts] = useState(false);
  const [warehousePage, setWarehousePage] = useState(0);
  const [draggingModuleId, setDraggingModuleId] = useState<HeroModuleId | null>(null);
  const [hoverSlot, setHoverSlot] = useState<HeroSlotId | null>(null);
  const [inspectedModuleId, setInspectedModuleId] = useState<HeroModuleId | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(resolveHeroConfig(state.settings.heroConfig));
    setDraftTheme(state.settings.theme ?? (isObsidian ? 'auto' : 'light'));
    setActiveTab('parts');
    setSelectedSlot('upperRight');
    setShowAllParts(false);
    setWarehousePage(0);
    setDraggingModuleId(null);
    setHoverSlot(null);
    setInspectedModuleId(null);
  }, [open, state.settings.heroConfig, state.settings.theme, isObsidian]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  const openTasks = state.tasks.filter((t) => !t.done);
  const overdueCount = openTasks.filter((t) => t.due && diffDays(today, t.due) < 0).length;
  const currentHour = new Date().getHours();
  const autoMood = {
    overdueCount,
    openTaskCount: openTasks.length,
    streak: state.streak,
    hour: currentHour,
  };
  const autoGreeting =
    currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening';

  const updateDraft = (updater: (prev: HeroConfig) => HeroConfig) => {
    setDraft((prev) => {
      const next = updater(prev);
      return {
        ...next,
        preset: detectMatchingPreset(next),
      };
    });
  };

  const handleApplyPreset = (presetConfig: HeroConfig) => {
    setDraft((prev) => ({
      ...resolveHeroConfig(presetConfig),
      // Keep user's personal face, tints, greeting, sticker, and shell when switching layout preset
      avatarFace: prev.avatarFace,
      avatarTint: prev.avatarTint,
      crtColor: prev.crtColor,
      shellAccent: prev.shellAccent,
      customGreeting: prev.customGreeting,
      stickerTag: prev.stickerTag,
      pageMargin: prev.pageMargin,
    }));
  };

  const handleFullReset = () => {
    setDraft(resolveHeroConfig(DEFAULT_HERO_CONFIG));
  };

  const handleInstallInSlot = (targetSlot: HeroSlotId, moduleId: HeroModuleId) => {
    const meta = getModuleMeta(moduleId);
    if (!meta || !canPlaceInSlot(moduleId, targetSlot)) return;

    updateDraft((prev) => {
      const existing = prev.slots[targetSlot];
      const nextSize =
        existing && meta.supportedSizes.includes(existing.size)
          ? existing.size
          : meta.defaultSize;

      return {
        ...prev,
        slots: {
          ...prev.slots,
          [targetSlot]: {
            moduleId,
            size: nextSize,
          },
        },
      };
    });
    setSelectedSlot(targetSlot);
    setInspectedModuleId(moduleId);
  };

  const handleClearSlot = (slotId: HeroSlotId) => {
    if (slotId === 'screenPrimary') return;
    updateDraft((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [slotId]: null,
      },
    }));
  };

  const handleChangeSlotSize = (slotId: HeroSlotId, size: HeroModuleSize) => {
    updateDraft((prev) => {
      const current = prev.slots[slotId];
      if (!current) return prev;
      return {
        ...prev,
        slots: {
          ...prev.slots,
          [slotId]: {
            ...current,
            size,
          },
        },
      };
    });
  };

  const cycleAvatarFace = () => {
    const idx = AVATAR_FACE_OPTIONS.findIndex((f) => f.id === draft.avatarFace);
    const next = AVATAR_FACE_OPTIONS[(idx + 1) % AVATAR_FACE_OPTIONS.length];
    updateDraft((prev) => ({ ...prev, avatarFace: next.id }));
  };

  // Calculate visual 4x4 cell occupancy for reference-style readout (e.g., 14/16)
  const upperAssignment = draft.slots.upperRight;
  const primaryAssignment = draft.slots.screenPrimary;
  const companionAssignment = draft.slots.screenCompanion;
  const railAssignment = draft.slots.lowerRail;

  const isPrimaryWide = primaryAssignment?.size === 'wide';
  const upperCells = upperAssignment ? (upperAssignment.size === 'small' ? 1 : 2) : 0;
  const primaryCells = primaryAssignment ? (isPrimaryWide ? 8 : 4) : 0;
  const companionCells = !isPrimaryWide && companionAssignment ? 4 : 0;
  const railCells = railAssignment ? (railAssignment.size === 'small' ? 3 : 4) : 0;
  const usedCells = 2 + upperCells + primaryCells + companionCells + railCells; // 2 = locked ID/Face block

  const activeSlotAssignment = draft.slots[selectedSlot];
  const activeSlotMeta = HERO_SLOT_META[selectedSlot];
  const activeSlotModule = activeSlotAssignment
    ? getModuleMeta(activeSlotAssignment.moduleId)
    : undefined;

  const shellPalette = getShellAccent(draft.shellAccent);
  const crtPalette = getCrtColor(draft.crtColor);
  const sticker = getStickerTag(draft.stickerTag);

  const filteredCatalog = showAllParts
    ? HERO_MODULE_CATALOG
    : HERO_MODULE_CATALOG.filter((m) => m.allowedSlots.includes(selectedSlot));

  const totalPages = Math.max(1, Math.ceil(filteredCatalog.length / WAREHOUSE_PAGE_SIZE));
  const safePage = Math.min(warehousePage, totalPages - 1);
  const pageItems = filteredCatalog.slice(
    safePage * WAREHOUSE_PAGE_SIZE,
    safePage * WAREHOUSE_PAGE_SIZE + WAREHOUSE_PAGE_SIZE,
  );
  const emptyWarehouseSlots = Math.max(0, WAREHOUSE_PAGE_SIZE - pageItems.length);

  const inspectedMeta =
    (inspectedModuleId ? getModuleMeta(inspectedModuleId) : undefined) ??
    activeSlotModule ??
    pageItems[0];

  const activeMarginOption =
    PAGE_MARGIN_OPTIONS.find((m) => m.id === draft.pageMargin) ?? PAGE_MARGIN_OPTIONS[1];

  const handleSelectGridSlot = (slotId: HeroSlotId) => {
    setSelectedSlot(slotId);
    setWarehousePage(0);
    setActiveTab('parts');
    setInspectedModuleId(draft.slots[slotId]?.moduleId ?? null);
  };

  const makeDropHandlers = (slotId: HeroSlotId) => ({
    onDragOver: (e: React.DragEvent) => {
      const modId = (e.dataTransfer.getData('text/plain') as HeroModuleId) || draggingModuleId;
      if (modId && canPlaceInSlot(modId, slotId)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (hoverSlot !== slotId) setHoverSlot(slotId);
      }
    },
    onDragLeave: () => {
      if (hoverSlot === slotId) setHoverSlot(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setHoverSlot(null);
      const modId = (e.dataTransfer.getData('text/plain') as HeroModuleId) || draggingModuleId;
      if (modId && canPlaceInSlot(modId, slotId)) {
        handleInstallInSlot(slotId, modId);
      }
    },
  });

  const renderGridCartridge = (
    slotId: HeroSlotId,
    spanClass: string,
    compactLabel?: boolean,
  ) => {
    const assignment = draft.slots[slotId];
    const meta = assignment ? getModuleMeta(assignment.moduleId) : undefined;
    const isSelected = selectedSlot === slotId && activeTab === 'parts';
    const isDropValid = Boolean(draggingModuleId && canPlaceInSlot(draggingModuleId, slotId));
    const isDropActive = hoverSlot === slotId && isDropValid;
    const colors = meta ? CARTRIDGE_STYLES[meta.accent] : null;

    if (!assignment || !meta || !colors) {
      return (
        <button
          type="button"
          onClick={() => handleSelectGridSlot(slotId)}
          {...makeDropHandlers(slotId)}
          className={`${spanClass} group relative flex flex-col items-center justify-center rounded-[10px] border-2 border-dashed p-1.5 text-center transition-colors cursor-pointer ${
            isDropActive
              ? 'border-[#64F5A3] bg-[#64F5A3]/15 text-[#64F5A3]'
              : isDropValid
                ? 'border-[#64F5A3]/65 bg-[#262C33] text-white/80'
                : isSelected
                  ? 'border-[#FFFCF0] bg-[#2C333B] text-[#FFFCF0]'
                  : 'border-[#3A414A] bg-[#242930] text-[#5B6470] hover:border-[#6B7480]'
          }`}
          aria-label={`Empty ${HERO_SLOT_META[slotId].label} bay`}
        >
          <Ban className="h-4 w-4 opacity-60" strokeWidth={2} />
          <span className="mt-1 font-pixel text-[8px] leading-tight whitespace-nowrap truncate max-w-full">
            {HERO_SLOT_META[slotId].shortLabel}
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => handleSelectGridSlot(slotId)}
        {...makeDropHandlers(slotId)}
        className={`${spanClass} relative flex flex-col justify-between overflow-hidden rounded-[10px] border-2 p-2 text-left transition-transform duration-100 active:scale-[0.98] cursor-pointer ${
          isDropActive
            ? 'border-[#64F5A3] ring-2 ring-[#64F5A3]/60'
            : isSelected
              ? 'border-[#FFFCF0] ring-2 ring-[#FFFCF0]/50'
              : 'border-[#121417] hover:border-white/55'
        }`}
        style={{ backgroundColor: colors.bg, color: colors.text }}
        aria-label={`${HERO_SLOT_META[slotId].label}: ${meta.title}`}
      >
        {/* Top cartridge cap strip echoing reference ZZZ blocks */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
          style={{ backgroundColor: colors.cap }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between gap-1 pt-0.5">
          <span className="font-pixel text-[9px] font-bold tracking-wider opacity-95 truncate">
            {meta.code}
          </span>
          <span
            className="shrink-0 rounded px-1 py-0.5 font-pixel text-[7px] font-bold leading-none"
            style={{ backgroundColor: colors.badge }}
          >
            {SIZE_SHORT[assignment.size]}
          </span>
        </div>

        <div className="relative z-10 mt-auto min-w-0">
          {!compactLabel && (
            <span className="block font-pixel text-[7px] opacity-70 truncate">
              {HERO_SLOT_META[slotId].shortLabel}
            </span>
          )}
          <span className="block font-display text-[12px] font-bold leading-tight truncate">
            {meta.shortTitle}
          </span>
        </div>

        {/* Tiny CRT phosphor preview bar inside crt-telemetry block */}
        {meta.id === 'crt-telemetry' && (
          <div
            className="pointer-events-none absolute right-2 bottom-2 h-1.5 w-6 rounded-[2px] opacity-90"
            style={{ backgroundColor: crtPalette.glow }}
            aria-hidden="true"
          />
        )}
      </button>
    );
  };

  const renderBlockedCell = (key: string) => (
    <div
      key={key}
      className="flex items-center justify-center rounded-[10px] bg-[#252A31] text-[#3F4752]"
      aria-hidden="true"
    >
      <Ban className="h-4 w-4" strokeWidth={2} />
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Console Module Organizer"
      onClick={() => onOpenChange(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pa-pop-in relative flex max-h-[90vh] w-full max-w-[780px] flex-col"
      >
        {/* Main Floating Assembly: Cream Arcade Console (Left/Top) + Attached Charcoal Warehouse Drawer (Right/Bottom) */}
        <div className="no-scrollbar flex min-h-0 flex-1 flex-col items-stretch overflow-y-auto md:flex-row md:overflow-visible">
          {/* LEFT: Hardware Spine + Cream Console Bezel */}
          <div className="flex min-w-0 shrink-0 md:w-[376px]">
            {/* Thin Hardware Indicator Spine (visible in both vertical & horizontal layouts) */}
            <div className="flex w-[48px] sm:w-[64px] shrink-0 flex-col items-center justify-between self-start rounded-l-[16px] sm:rounded-l-[18px] border-[3px] border-r-0 border-outline bg-[#E9E3D1] dark:bg-[#2E2C28] px-1 sm:px-1.5 py-2 sm:py-2.5 shadow-[0_6px_0_0_var(--shadow-ink)] mt-3">
              <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                <AvatarFaceScreen
                  face={draft.avatarFace}
                  tint={draft.avatarTint}
                  mood={autoMood}
                  animateBlink={false}
                  className="h-9 w-9 sm:h-11 sm:w-11 !border-2"
                  iconClassName="h-5 w-5 sm:h-6 sm:w-6"
                  onClick={cycleAvatarFace}
                  title="Tap to cycle avatar face"
                  ariaLabel="Cycle avatar face expression"
                />
                <div className="w-full rounded-md bg-[#1D2126] px-0.5 sm:px-1 py-0.5 text-center">
                  <span className="block font-pixel text-[7px] sm:text-[8px] font-bold text-[#FBC052] tabular-nums leading-tight">
                    {String(usedCells).padStart(2, '0')}/16
                  </span>
                </div>
              </div>

              <div className="my-2.5 sm:my-3 flex flex-col items-center gap-1">
                <span
                  className="h-3.5 w-3.5 rounded-full border-2 border-outline"
                  style={{ background: shellPalette.swatch }}
                  title={`Shell: ${shellPalette.label}`}
                />
                <span className="font-pixel text-[6.5px] sm:text-[7px] text-[#5D584F] dark:text-[#B5AFA4] text-center leading-tight">
                  BAY
                </span>
              </div>

              {/* Hardware speaker grille lines */}
              <div className="flex w-full flex-col gap-1 px-0.5 sm:px-1" aria-hidden="true">
                <span className="h-0.5 w-full rounded-full bg-outline/45" />
                <span className="h-0.5 w-full rounded-full bg-outline/45" />
                <span className="h-0.5 w-full rounded-full bg-outline/45" />
                <span className="h-0.5 w-full rounded-full bg-outline/45" />
              </div>
            </div>

            {/* Cream Arcade Outer Bezel */}
            <div className="surface-white relative z-10 flex min-w-0 flex-1 flex-col rounded-[22px] border-[3px] border-outline bg-[#FFFCF0] p-2.5 sm:p-3 shadow-[0_7px_0_0_var(--shadow-ink)]">
              {/* Top Console Bar: Title + Presets */}
              <div className="flex items-center justify-between gap-2 pb-2">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-sm sm:text-base font-bold leading-tight text-[#231F1C] truncate">
                      Console Modules
                    </h2>
                    <p className="font-pixel text-[7.5px] sm:text-[8px] text-[#6B665F] tabular-nums truncate">
                      {usedCells}/16 cells · {activeMarginOption.label} width
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close module organizer"
                  className="pa-btn-hw flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#231F1C] bg-[#F4EFE0] text-[#231F1C] hover:bg-[#FBD9C9] cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>

              {/* Single-Line Preset Strip (never wraps or collides) */}
              <div className="mb-2 sm:mb-2.5 grid grid-cols-3 gap-1 rounded-xl border-2 border-[#231F1C]/15 bg-[#EFE9D8] p-1">
                {HERO_PRESETS.map((preset) => {
                  const active = draft.preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset.config)}
                      className={`min-h-[28px] sm:min-h-[30px] rounded-lg px-2 py-1 font-pixel text-[8px] font-bold transition-colors whitespace-nowrap truncate cursor-pointer ${
                        active
                          ? 'bg-[#231F1C] text-[#FFFCF0]'
                          : 'text-[#5A554E] hover:bg-[#FFFCF0]/70 hover:text-[#231F1C]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* 4x4 Recessed Dark Tactile Bay Matrix (identical proportions in vertical & horizontal) */}
              <div className="grid aspect-[4/3.45] md:aspect-[4/3.6] w-full grid-cols-4 grid-rows-4 gap-1.5 rounded-[14px] border-[2.5px] border-[#231F1C] bg-[#1A1E23] p-1.5 sm:p-2 shadow-[inset_0_3px_8px_rgba(0,0,0,0.55)]">
                {/* Row 1, Cols 1-2: ID / Face / Greeting Preview Block */}
                <button
                  type="button"
                  onClick={() => setActiveTab('style')}
                  className={`col-span-2 row-span-1 relative flex items-center gap-2 overflow-hidden rounded-[10px] border-2 px-2 py-1 text-left transition-colors cursor-pointer ${
                    activeTab === 'style'
                      ? 'border-[#FFFCF0] ring-2 ring-[#FFFCF0]/50'
                      : 'border-[#121417] hover:border-white/55'
                  }`}
                  style={{ background: shellPalette.gradient }}
                  title="Customize face, greeting & shell color"
                >
                  <AvatarFaceGlyph
                    expression={resolveAvatarExpression(draft.avatarFace, autoMood)}
                    animateBlink={false}
                    className={`h-5 w-5 sm:h-6 sm:w-6 shrink-0 ${
                      shellPalette.isLight ? 'text-[#231F1C]' : 'text-white'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block font-display text-[10.5px] sm:text-[11px] font-bold leading-tight truncate ${
                        shellPalette.isLight ? 'text-[#231F1C]' : 'text-white'
                      }`}
                    >
                      {draft.customGreeting.trim() || autoGreeting}
                    </span>
                    <span
                      className={`block font-pixel text-[6.5px] sm:text-[7px] truncate ${
                        shellPalette.isLight ? 'text-[#231F1C]/75' : 'text-white/80'
                      }`}
                    >
                      {sticker.id !== 'none' ? sticker.badgeText : 'TAP TO STYLE'}
                    </span>
                  </div>
                </button>

                {/* Row 1, Cols 3-4: Upper Right Bay */}
                {upperAssignment?.size === 'small' ? (
                  <>
                    {renderBlockedCell('ur-pad')}
                    {renderGridCartridge('upperRight', 'col-span-1 row-span-1', true)}
                  </>
                ) : (
                  renderGridCartridge('upperRight', 'col-span-2 row-span-1', true)
                )}

                {/* Rows 2-3: Main Screen + Side Bay */}
                {isPrimaryWide ? (
                  renderGridCartridge('screenPrimary', 'col-span-4 row-span-2')
                ) : (
                  <>
                    {renderGridCartridge('screenPrimary', 'col-span-2 row-span-2')}
                    {renderGridCartridge('screenCompanion', 'col-span-2 row-span-2')}
                  </>
                )}

                {/* Row 4: Lower Console Rail */}
                {railAssignment?.size === 'small' ? (
                  <>
                    {renderGridCartridge('lowerRail', 'col-span-3 row-span-1', true)}
                    {renderBlockedCell('lr-pad')}
                  </>
                ) : (
                  renderGridCartridge('lowerRail', 'col-span-4 row-span-1', true)
                )}
              </div>

              {/* Compact Selected Bay Inspector Strip */}
              <div className="mt-2.5 flex min-h-[42px] items-center justify-between gap-2 rounded-xl border-2 border-[#E5DFD0] bg-[#F4EFE0] px-2.5 py-1.5">
                <div className="min-w-0 flex-1">
                  <span className="block font-pixel text-[7px] font-bold text-[#A63E1A] truncate">
                    {activeSlotMeta.label} · {activeSlotMeta.cellBadge}
                  </span>
                  <span className="block text-xs font-bold text-[#231F1C] truncate">
                    {activeSlotModule ? activeSlotModule.title : 'Empty slot'}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {activeSlotAssignment &&
                    activeSlotModule &&
                    activeSlotModule.supportedSizes.length > 1 && (
                      <div className="flex items-center gap-0.5 rounded-lg bg-[#E5DFD0] p-0.5">
                        {activeSlotModule.supportedSizes.map((sz) => {
                          const isSize = activeSlotAssignment.size === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => handleChangeSlotSize(selectedSlot, sz)}
                              title={`Set size to ${sz}`}
                              className={`h-7 min-w-[26px] rounded-md px-1.5 font-pixel text-[8px] font-bold cursor-pointer ${
                                isSize
                                  ? 'bg-[#231F1C] text-[#FFFCF0]'
                                  : 'text-[#5A554E] hover:text-[#231F1C]'
                              }`}
                            >
                              {SIZE_SHORT[sz]}
                            </button>
                          );
                        })}
                      </div>
                    )}

                  {activeSlotAssignment && selectedSlot !== 'screenPrimary' && (
                    <button
                      type="button"
                      onClick={() => handleClearSlot(selectedSlot)}
                      aria-label={`Remove from ${activeSlotMeta.label}`}
                      title="Remove module"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#231F1C]/25 bg-[#FFFCF0] text-[#A63E1A] hover:border-[#231F1C] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT / BOTTOM: Attached Metallic Charcoal Warehouse Drawer (aligned flush with cream bezel in vertical & horizontal) */}
          <div className="pl-[48px] sm:pl-[64px] md:pl-0 -mt-1 flex min-w-0 flex-1 flex-col md:mt-5 md:-ml-1.5">
            {/* Folder Tab Ears (identical attached drawer silhouette on portrait & landscape) */}
            <div className="flex items-end gap-1 pl-3 pr-2 pt-2.5 md:pt-0" role="tablist" aria-label="Organizer sections">
              {(
                [
                  { id: 'parts', label: 'Parts', icon: Layers },
                  { id: 'style', label: 'Style', icon: Sparkles },
                  { id: 'screen', label: 'Screen', icon: Monitor },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex min-h-[30px] sm:min-h-[32px] items-center gap-1.5 rounded-t-xl border-[2.5px] border-b-0 border-outline px-2.5 sm:px-3 py-1 font-pixel text-[8px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'relative z-20 -mb-[3px] bg-[#2D323A] text-[#FFFCF0] pb-1.5'
                        : 'bg-[#464D57] text-[#C8CFD8] hover:bg-[#3A4049]'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Drawer Body */}
            <div className="flex min-h-[260px] md:min-h-[305px] flex-1 flex-col justify-between rounded-[18px] md:rounded-l-none md:rounded-r-[20px] border-[3px] border-outline bg-[#2D323A] p-2.5 sm:p-3 text-[#F3EFE6] shadow-[0_6px_0_0_var(--shadow-ink)] md:shadow-[0_7px_0_0_var(--shadow-ink)]">
              {activeTab === 'parts' && (
                <div key="parts" className="pa-screen-in flex flex-1 flex-col justify-between gap-2.5">
                  {/* Top filter header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="font-pixel text-[8px] font-bold text-[#FBC052] truncate">
                        {showAllParts ? 'ALL PARTS' : activeSlotMeta.label.toUpperCase()}
                      </span>
                      <span className="font-pixel text-[8px] text-[#9BA3AE] tabular-nums">
                        ({filteredCatalog.length})
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAllParts((v) => !v);
                          setWarehousePage(0);
                        }}
                        className={`rounded-md border px-2 py-0.5 font-pixel text-[7px] font-bold whitespace-nowrap cursor-pointer ${
                          showAllParts
                            ? 'border-[#64F5A3] bg-[#64F5A3]/15 text-[#64F5A3]'
                            : 'border-[#505864] bg-[#23282F] text-[#C8CFD8] hover:border-white/50'
                        }`}
                      >
                        {showAllParts ? 'Bay Only' : 'Show All'}
                      </button>

                      {totalPages > 1 && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => setWarehousePage((p) => (p > 0 ? p - 1 : totalPages - 1))}
                            aria-label="Previous parts page"
                            className="flex h-6 w-6 items-center justify-center rounded border border-[#505864] bg-[#23282F] text-[#E2E6EC] hover:border-white/60 cursor-pointer"
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setWarehousePage((p) => (p + 1) % totalPages)}
                            aria-label="Next parts page"
                            className="flex h-6 w-6 items-center justify-center rounded border border-[#505864] bg-[#23282F] text-[#E2E6EC] hover:border-white/60 cursor-pointer"
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick slot jump pills for narrow screens */}
                  <div className="grid grid-cols-4 gap-1">
                    {HERO_SLOT_ORDER.map((slotId) => {
                      const active = selectedSlot === slotId && !showAllParts;
                      return (
                        <button
                          key={slotId}
                          type="button"
                          onClick={() => {
                            setSelectedSlot(slotId);
                            setShowAllParts(false);
                            setWarehousePage(0);
                          }}
                          className={`rounded-md px-1 py-1 font-pixel text-[7px] font-bold whitespace-nowrap truncate cursor-pointer ${
                            active
                              ? 'bg-[#FFFCF0] text-[#231F1C]'
                              : 'bg-[#22262C] text-[#9BA3AE] hover:text-white'
                          }`}
                        >
                          {HERO_SLOT_META[slotId].shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {/* 3x3 Warehouse Grid with recessed X empty slots (matching reference!) */}
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#21252B] p-1.5">
                    {pageItems.map((item) => {
                      const targetSlot = item.allowedSlots.includes(selectedSlot)
                        ? selectedSlot
                        : getDefaultSlotForModule(item.id);
                      const isEquipped = draft.slots[targetSlot]?.moduleId === item.id;
                      const colors = CARTRIDGE_STYLES[item.accent];

                      return (
                        <button
                          key={item.id}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', item.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggingModuleId(item.id);
                            setInspectedModuleId(item.id);
                          }}
                          onDragEnd={() => {
                            setDraggingModuleId(null);
                            setHoverSlot(null);
                          }}
                          onMouseEnter={() => setInspectedModuleId(item.id)}
                          onClick={() => handleInstallInSlot(targetSlot, item.id)}
                          className={`group relative flex min-h-[64px] flex-col justify-between overflow-hidden rounded-[9px] border-2 p-1.5 text-left transition-transform duration-100 active:scale-[0.96] cursor-pointer ${
                            isEquipped
                              ? 'border-[#64F5A3] bg-[#303842]'
                              : 'border-[#3A424D] bg-[#2A3038] hover:border-[#FFFCF0]/75'
                          }`}
                          title={`${item.title} — Tap to ${isEquipped ? 'active' : 'equip'} or drag onto grid`}
                        >
                          <div
                            className="flex items-center justify-between gap-1 rounded-[5px] px-1.5 py-0.5"
                            style={{ backgroundColor: colors.bg, color: colors.text }}
                          >
                            <span className="font-pixel text-[8px] font-bold leading-none">
                              {item.code}
                            </span>
                            {isEquipped && <Check className="h-2.5 w-2.5 shrink-0" strokeWidth={3} />}
                          </div>

                          <span className="mt-1 block font-display text-[11px] font-semibold leading-tight text-[#F3EFE6] truncate">
                            {item.shortTitle}
                          </span>
                        </button>
                      );
                    })}

                    {Array.from({ length: emptyWarehouseSlots }).map((_, idx) => (
                      <div
                        key={`empty-${idx}`}
                        className="flex min-h-[64px] items-center justify-center rounded-[9px] bg-[#262B32] text-[#3C444F]"
                        aria-hidden="true"
                      >
                        <X className="h-5 w-5" strokeWidth={2.2} />
                      </div>
                    ))}
                  </div>

                  {/* Quiet 1-line module description footer */}
                  <div className="rounded-lg bg-[#21252B] px-2.5 py-1.5">
                    <p className="font-pixel text-[7px] text-[#64F5A3] truncate">
                      {inspectedMeta ? `${inspectedMeta.title} · Tap or drag` : 'Tap any cartridge to install'}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#B9C0CA] line-clamp-2">
                      {selectedSlot === 'screenCompanion' && isPrimaryWide
                        ? 'Side Bay is hidden while Main Screen is Wide (W). Switch Main Screen to M to show both.'
                        : inspectedMeta?.description ?? 'Select a slot on the grid to customize.'}
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'style' && (
                <div key="style" className="pa-screen-in flex max-h-[290px] md:max-h-[300px] flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
                  {/* Face Expression Picker */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-pixel text-[8px] font-bold text-[#FBC052]">
                        SCREEN FACE
                      </span>
                      <span className="text-[10px] text-[#9BA3AE]">
                        {AVATAR_FACE_OPTIONS.find((f) => f.id === draft.avatarFace)?.hint}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {AVATAR_FACE_OPTIONS.map((opt) => {
                        const active = draft.avatarFace === opt.id;
                        const glyphExpr =
                          opt.id === 'auto'
                            ? resolveAvatarExpression('auto', autoMood)
                            : opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft((prev) => ({ ...prev, avatarFace: opt.id }))}
                            className={`flex flex-col items-center justify-center rounded-lg border-2 py-1.5 px-1 cursor-pointer transition-colors ${
                              active
                                ? 'border-[#FFFCF0] bg-[#1D2126] text-[#64F5A3]'
                                : 'border-[#3D444E] bg-[#22262C] text-[#D7DCE3] hover:border-white/50'
                            }`}
                          >
                            <AvatarFaceGlyph
                              expression={glyphExpr}
                              animateBlink={false}
                              className="h-5 w-5"
                            />
                            <span className="mt-0.5 font-pixel text-[7px] whitespace-nowrap">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Avatar Screen Tint & CRT Phosphor */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="mb-1.5 block font-pixel text-[8px] font-bold text-[#C8CFD8]">
                        FACE TINT
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {AVATAR_TINT_OPTIONS.map((t) => {
                          const active = draft.avatarTint === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => updateDraft((prev) => ({ ...prev, avatarTint: t.id }))}
                              title={t.label}
                              aria-label={`Avatar tint ${t.label}`}
                              className={`h-6 w-6 rounded-md border-2 cursor-pointer ${
                                active ? 'border-[#FFFCF0] scale-110' : 'border-[#16191D]'
                              }`}
                              style={{ backgroundColor: t.swatch }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-1">
                        <span className="font-pixel text-[8px] font-bold text-[#C8CFD8]">
                          SCREEN ({CRT_COLOR_OPTIONS.length})
                        </span>
                        <span className="text-[9.5px] text-[#9BA3AE] truncate">
                          {crtPalette.label}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {CRT_COLOR_OPTIONS.map((c) => {
                          const active = draft.crtColor === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => updateDraft((prev) => ({ ...prev, crtColor: c.id }))}
                              title={c.label}
                              aria-label={`CRT screen color ${c.label}`}
                              className={`flex h-6 items-center justify-center rounded-md border-2 bg-[#161A1E] cursor-pointer ${
                                active ? 'border-[#FFFCF0] scale-105' : 'border-[#3D444E] hover:border-white/60'
                              }`}
                              style={{ color: c.glow }}
                            >
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: c.glow }}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Console Shell Accent (32 unified presets, identical 8-column grid in vertical & horizontal) */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="font-pixel text-[8px] font-bold text-[#C8CFD8]">
                        CONSOLE SHELL ({SHELL_ACCENT_OPTIONS.length})
                      </span>
                      <span className="text-[10px] text-[#9BA3AE] truncate">
                        {shellPalette.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {SHELL_ACCENT_OPTIONS.map((s) => {
                        const active = draft.shellAccent === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => updateDraft((prev) => ({ ...prev, shellAccent: s.id }))}
                            title={s.label}
                            aria-label={`Shell color ${s.label}`}
                            className={`pa-btn-hw flex h-7 items-center justify-center rounded-lg border-2 cursor-pointer ${
                              active ? 'border-[#FFFCF0] ring-1 ring-[#FFFCF0]' : 'border-[#16191D]'
                            }`}
                            style={{ backgroundColor: s.swatch }}
                          >
                            {active && (
                              <Check
                                className={`h-3.5 w-3.5 ${
                                  s.isLight ? 'text-[#231F1C]' : 'text-white'
                                }`}
                                strokeWidth={3}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Greeting Input */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-pixel text-[8px] font-bold text-[#C8CFD8]">
                        GREETING
                      </span>
                      <span className="text-[10px] text-[#9BA3AE]">Blank = auto time</span>
                    </div>
                    <input
                      type="text"
                      maxLength={28}
                      value={draft.customGreeting}
                      placeholder={autoGreeting}
                      onChange={(e) =>
                        updateDraft((prev) => ({ ...prev, customGreeting: e.target.value }))
                      }
                      className="h-8 w-full rounded-lg border-2 border-[#464E59] bg-[#1E2228] px-2.5 text-xs font-medium text-[#FFFCF0] placeholder:text-[#76808D] focus:border-[#FFFCF0] focus:outline-none"
                    />
                  </div>

                  {/* Badge Sticker Tag */}
                  <div>
                    <span className="mb-1.5 block font-pixel text-[8px] font-bold text-[#C8CFD8]">
                      STICKER STAMP
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {STICKER_TAG_OPTIONS.map((st) => {
                        const active = draft.stickerTag === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => updateDraft((prev) => ({ ...prev, stickerTag: st.id }))}
                            className={`rounded-md border px-2 py-1 font-pixel text-[7px] font-bold whitespace-nowrap cursor-pointer ${
                              active
                                ? 'border-[#FFFCF0] bg-[#FFFCF0] text-[#231F1C]'
                                : 'border-[#464E59] bg-[#22262C] text-[#C8CFD8] hover:border-white/50'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'screen' && (
                <div key="screen" className="pa-screen-in flex flex-1 flex-col justify-between gap-3">
                  {/* Whole-Screen Side Margin Selector + Visual Preview */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="font-pixel text-[8px] font-bold text-[#FBC052]">
                        WHOLE-SCREEN MARGINS
                      </span>
                      <span className="text-[10px] text-[#9BA3AE]">
                        {activeMarginOption.hint}
                      </span>
                    </div>

                    {/* Mini live screen width diagram */}
                    <div
                      className="mb-2 flex h-11 w-full items-center justify-center rounded-xl border-2 border-[#454D58] bg-[#1A1E23] px-2"
                      aria-hidden="true"
                    >
                      <div
                        className="flex h-6 items-center justify-center rounded-md border border-[#64F5A3]/70 bg-[#64F5A3]/18 transition-all duration-150"
                        style={{ width: `${activeMarginOption.widthPct}%` }}
                      >
                        <span className="font-pixel text-[7px] font-bold text-[#64F5A3] tabular-nums">
                          {activeMarginOption.label}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-1">
                      {PAGE_MARGIN_OPTIONS.map((opt) => {
                        const active = draft.pageMargin === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              updateDraft((prev) => ({
                                ...prev,
                                pageMargin: opt.id,
                                margins: opt.innerMargin,
                              }))
                            }
                            className={`min-h-[34px] rounded-lg border-2 px-0.5 py-1 font-pixel text-[6.5px] sm:text-[7px] font-bold whitespace-nowrap truncate cursor-pointer ${
                              active
                                ? 'border-[#FFFCF0] bg-[#FFFCF0] text-[#231F1C]'
                                : 'border-[#444C56] bg-[#22262C] text-[#C8CFD8] hover:border-white/50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Theme Switcher */}
                  <div>
                    <span className="mb-1.5 block font-pixel text-[8px] font-bold text-[#C8CFD8]">
                      COLOR THEME
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {THEME_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = draftTheme === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDraftTheme(opt.id)}
                            className={`flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                              active
                                ? 'border-[#FFFCF0] bg-[#FFFCF0] text-[#231F1C]'
                                : 'border-[#444C56] bg-[#22262C] text-[#C8CFD8] hover:border-white/50'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Hardware Decor & Scanlines Toggles */}
                  <div className="space-y-1.5">
                    <div className="flex min-h-[42px] items-center justify-between gap-2 rounded-xl bg-[#22262C] px-3 py-1.5">
                      <span className="text-xs font-semibold text-[#F3EFE6]">Hardware decor</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={draft.hardwareDecor}
                        onClick={() =>
                          updateDraft((prev) => ({ ...prev, hardwareDecor: !prev.hardwareDecor }))
                        }
                        className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border-2 border-[#121417] transition-colors cursor-pointer ${
                          draft.hardwareDecor ? 'bg-terra' : 'bg-[#464E59]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-[#FFFCF0] transition-transform ${
                            draft.hardwareDecor ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex min-h-[42px] items-center justify-between gap-2 rounded-xl bg-[#22262C] px-3 py-1.5">
                      <span className="text-xs font-semibold text-[#F3EFE6]">CRT scanlines</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={draft.scanlines}
                        onClick={() =>
                          updateDraft((prev) => ({ ...prev, scanlines: !prev.scanlines }))
                        }
                        className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border-2 border-[#121417] transition-colors cursor-pointer ${
                          draft.scanlines ? 'bg-teal' : 'bg-[#464E59]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-[#FFFCF0] transition-transform ${
                            draft.scanlines ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Bottom Action Strip inside Drawer */}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#434B56] pt-2.5">
                <button
                  type="button"
                  onClick={handleFullReset}
                  title="Restore all default modules and styles"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#505864] bg-[#22262C] px-2.5 text-[11px] font-bold text-[#D7DCE3] hover:border-white/60 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="min-h-[36px] rounded-lg border border-[#505864] bg-[#22262C] px-3 text-[11px] font-bold text-[#D7DCE3] hover:border-white/60 whitespace-nowrap cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSave(draft, draftTheme);
                      onOpenChange(false);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border-2 border-[#141619] bg-[#D65D2E] px-3.5 text-xs font-bold text-white shadow-[0_3px_0_0_#141619] active:translate-y-0.5 active:shadow-[0_1px_0_0_#141619] whitespace-nowrap cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
