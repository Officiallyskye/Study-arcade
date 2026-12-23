import {
  SUBJECT_COLOR_PRESETS,
  SubjectColorPreset,
  normalizeSubjectColor,
} from './subject-note';

export type HeroSlotId = 'upperRight' | 'screenPrimary' | 'screenCompanion' | 'lowerRail';

export type HeroModuleId =
  | 'crt-telemetry'
  | 'compact-stats'
  | 'continue-chip'
  | 'mission-tabs'
  | 'today-mission'
  | 'quiz-focus'
  | 'daily-brief'
  | 'auto-companion'
  | 'focus-queue'
  | 'confidence-radar'
  | 'priority-review'
  | 'week-selector'
  | 'dock-shortcuts';

export type HeroModuleSize = 'small' | 'standard' | 'wide';
export type HeroPresetId = 'default' | 'minimal' | 'cockpit' | 'custom';
export type HeroMargins = 'compact' | 'regular' | 'spacious';
export type PageMarginPreset = 'edge' | 'wide' | 'balanced' | 'cozy' | 'focused';

export type AvatarFaceId =
  | 'auto'
  | 'happy'
  | 'focused'
  | 'wink'
  | 'starry'
  | 'sleepy'
  | 'cat'
  | 'bot';

export type AvatarTintId = 'teal' | 'mint' | 'amber' | 'berry' | 'violet' | 'slate';
export type CrtColorId =
  | 'green'
  | 'lime'
  | 'jade'
  | 'cyan'
  | 'ice'
  | 'violet'
  | 'rose'
  | 'peach'
  | 'amber'
  | 'paper';
export type ShellAccentId = SubjectColorPreset | 'terra';
export type StickerTagId = 'none' | 'study' | 'locked' | 'exam' | 'levelup' | 'cozy';

export interface HeroSlotAssignment {
  moduleId: HeroModuleId;
  size: HeroModuleSize;
}

export interface HeroConfig {
  preset: HeroPresetId;
  slots: Record<HeroSlotId, HeroSlotAssignment | null>;
  margins: HeroMargins;
  pageMargin: PageMarginPreset;
  hardwareDecor: boolean;
  scanlines: boolean;
  avatarFace: AvatarFaceId;
  avatarTint: AvatarTintId;
  crtColor: CrtColorId;
  shellAccent: ShellAccentId;
  customGreeting: string;
  stickerTag: StickerTagId;
}

export interface HeroModuleCatalogItem {
  id: HeroModuleId;
  code: string;
  title: string;
  shortTitle: string;
  description: string;
  category: 'Telemetry' | 'Screen' | 'Companion' | 'Navigation';
  allowedSlots: HeroSlotId[];
  defaultSize: HeroModuleSize;
  supportedSizes: HeroModuleSize[];
  accent: 'teal' | 'terra' | 'violet' | 'green';
}

export interface HeroSlotMeta {
  id: HeroSlotId;
  label: string;
  shortLabel: string;
  hint: string;
  cellBadge: string;
}

export const HERO_SLOT_ORDER: HeroSlotId[] = [
  'upperRight',
  'screenPrimary',
  'screenCompanion',
  'lowerRail',
];

export const HERO_SLOT_META: Record<HeroSlotId, HeroSlotMeta> = {
  upperRight: {
    id: 'upperRight',
    label: 'Upper Right',
    shortLabel: 'Header',
    hint: 'Compact monitor or quick-launch beside greeting',
    cellBadge: '2×1',
  },
  screenPrimary: {
    id: 'screenPrimary',
    label: 'Main Screen',
    shortLabel: 'Screen',
    hint: 'Core interactive study card inside the console',
    cellBadge: '2×2',
  },
  screenCompanion: {
    id: 'screenCompanion',
    label: 'Side Bay',
    shortLabel: 'Side',
    hint: 'Secondary panel beside Main Screen (hides on Wide)',
    cellBadge: '2×2',
  },
  lowerRail: {
    id: 'lowerRail',
    label: 'Console Rail',
    shortLabel: 'Rail',
    hint: 'Weekly level strip or quick vault navigation bar',
    cellBadge: '4×1',
  },
};

export const HERO_MODULE_CATALOG: HeroModuleCatalogItem[] = [
  {
    id: 'crt-telemetry',
    code: 'CRT',
    title: 'Status CRT Monitor',
    shortTitle: 'CRT Screen',
    description: 'Phosphor display with stepper for Readiness, Quiz, and Week.',
    category: 'Telemetry',
    allowedSlots: ['upperRight'],
    defaultSize: 'standard',
    supportedSizes: ['small', 'standard'],
    accent: 'teal',
  },
  {
    id: 'compact-stats',
    code: 'STAT',
    title: 'Compact Readiness',
    shortTitle: 'Stats Chip',
    description: 'Lightweight header counter for mastery and quiz countdown.',
    category: 'Telemetry',
    allowedSlots: ['upperRight'],
    defaultSize: 'standard',
    supportedSizes: ['small', 'standard'],
    accent: 'green',
  },
  {
    id: 'continue-chip',
    code: 'NOTE',
    title: 'Last Note Launch',
    shortTitle: 'Last Note',
    description: 'One-tap shortcut back into your recently edited study note.',
    category: 'Telemetry',
    allowedSlots: ['upperRight'],
    defaultSize: 'standard',
    supportedSizes: ['small', 'standard'],
    accent: 'terra',
  },
  {
    id: 'mission-tabs',
    code: 'DECK',
    title: 'Mission / Quiz / Brief',
    shortTitle: '3-Tab Deck',
    description: 'Default 3-tab swipeable cartridge with Mission, Quiz, and Brief.',
    category: 'Screen',
    allowedSlots: ['screenPrimary'],
    defaultSize: 'standard',
    supportedSizes: ['standard', 'wide'],
    accent: 'terra',
  },
  {
    id: 'today-mission',
    code: 'TASK',
    title: 'Today Mission Focus',
    shortTitle: 'Mission',
    description: 'Single-purpose Do This Now card without tab switching.',
    category: 'Screen',
    allowedSlots: ['screenPrimary'],
    defaultSize: 'standard',
    supportedSizes: ['standard', 'wide'],
    accent: 'terra',
  },
  {
    id: 'quiz-focus',
    code: 'QUIZ',
    title: 'Upcoming Quiz Card',
    shortTitle: 'Quiz Card',
    description: 'Dedicated next-quiz countdown and instant Review Deck button.',
    category: 'Screen',
    allowedSlots: ['screenPrimary'],
    defaultSize: 'standard',
    supportedSizes: ['standard', 'wide'],
    accent: 'teal',
  },
  {
    id: 'daily-brief',
    code: 'LOG',
    title: 'Daily Brief Card',
    shortTitle: 'Daily Brief',
    description: 'Daily workload summary with one-tap daily note launch.',
    category: 'Screen',
    allowedSlots: ['screenPrimary'],
    defaultSize: 'standard',
    supportedSizes: ['standard', 'wide'],
    accent: 'violet',
  },
  {
    id: 'auto-companion',
    code: 'AUTO',
    title: 'Adaptive Context Bay',
    shortTitle: 'Auto Side',
    description: 'Matches active tab: Focus queue, Confidence, or Review.',
    category: 'Companion',
    allowedSlots: ['screenCompanion'],
    defaultSize: 'standard',
    supportedSizes: ['standard'],
    accent: 'terra',
  },
  {
    id: 'focus-queue',
    code: 'NEXT',
    title: 'Today Focus & Up Next',
    shortTitle: 'Up Next',
    description: 'Always shows today progress bar and next two queued items.',
    category: 'Companion',
    allowedSlots: ['screenCompanion'],
    defaultSize: 'standard',
    supportedSizes: ['standard'],
    accent: 'terra',
  },
  {
    id: 'confidence-radar',
    code: 'CONF',
    title: 'Confidence Breakdown',
    shortTitle: 'Confidence',
    description: 'Quiz readiness bar with Shaky, Okay, and Solid counts.',
    category: 'Companion',
    allowedSlots: ['screenCompanion'],
    defaultSize: 'standard',
    supportedSizes: ['standard'],
    accent: 'teal',
  },
  {
    id: 'priority-review',
    code: 'REV',
    title: 'Priority Review',
    shortTitle: 'Surprise Me',
    description: 'Highest-priority stale lesson with weighted shuffle button.',
    category: 'Companion',
    allowedSlots: ['screenCompanion'],
    defaultSize: 'standard',
    supportedSizes: ['standard'],
    accent: 'violet',
  },
  {
    id: 'week-selector',
    code: 'WEEK',
    title: 'Weekly Level Strip',
    shortTitle: 'M–S Rail',
    description: 'Connects Mon–Sun tiles to your daily notes and deadlines.',
    category: 'Navigation',
    allowedSlots: ['lowerRail'],
    defaultSize: 'standard',
    supportedSizes: ['small', 'standard', 'wide'],
    accent: 'teal',
  },
  {
    id: 'dock-shortcuts',
    code: 'JUMP',
    title: 'Vault Shortcuts',
    shortTitle: 'Shortcuts',
    description: 'Quick-jump rail to Nursing, Tasks, Movies, Games, Budget.',
    category: 'Navigation',
    allowedSlots: ['lowerRail'],
    defaultSize: 'standard',
    supportedSizes: ['small', 'standard', 'wide'],
    accent: 'violet',
  },
];

export const PAGE_MARGIN_OPTIONS: Array<{
  id: PageMarginPreset;
  label: string;
  hint: string;
  widthPct: number;
  containerClass: string;
  innerMargin: HeroMargins;
}> = [
  {
    id: 'edge',
    label: 'Edge',
    hint: 'Minimal side margins',
    widthPct: 98,
    containerClass: 'max-w-none px-1.5 sm:px-2.5 md:px-3 lg:px-4',
    innerMargin: 'compact',
  },
  {
    id: 'wide',
    label: 'Wide',
    hint: 'Tight workspace margins',
    widthPct: 88,
    containerClass:
      'max-w-none px-3 sm:px-5 md:max-w-[1040px] md:px-5 lg:max-w-[1480px] lg:px-7 2xl:max-w-[1620px]',
    innerMargin: 'compact',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    hint: 'Comfortable side space',
    widthPct: 74,
    containerClass:
      'max-w-none px-4 sm:px-7 md:max-w-[880px] md:px-9 lg:max-w-[1220px] lg:px-12 2xl:max-w-[1320px]',
    innerMargin: 'regular',
  },
  {
    id: 'cozy',
    label: 'Cozy',
    hint: 'Generous side margins',
    widthPct: 60,
    containerClass:
      'max-w-none px-5 sm:px-10 md:max-w-[760px] md:px-12 lg:max-w-[1020px] lg:px-16',
    innerMargin: 'regular',
  },
  {
    id: 'focused',
    label: 'Focused',
    hint: 'Centered study column',
    widthPct: 46,
    containerClass:
      'max-w-none px-6 sm:px-12 md:max-w-[660px] md:px-14 lg:max-w-[840px] lg:px-16',
    innerMargin: 'spacious',
  },
];

export function normalizePageMargin(
  raw: unknown,
  fallback: PageMarginPreset = 'balanced',
): PageMarginPreset {
  if (
    raw === 'edge' ||
    raw === 'wide' ||
    raw === 'balanced' ||
    raw === 'cozy' ||
    raw === 'focused'
  ) {
    return raw;
  }
  return fallback;
}

export function getPageMarginClass(preset: PageMarginPreset): string {
  return (
    PAGE_MARGIN_OPTIONS.find((opt) => opt.id === preset)?.containerClass ??
    PAGE_MARGIN_OPTIONS[2].containerClass
  );
}

export const AVATAR_FACE_OPTIONS: Array<{
  id: AvatarFaceId;
  label: string;
  hint: string;
}> = [
  { id: 'auto', label: 'Auto', hint: 'Matches tasks & streak' },
  { id: 'happy', label: 'Happy', hint: 'Classic arcade smile' },
  { id: 'focused', label: 'Focused', hint: 'Locked-in study eyes' },
  { id: 'wink', label: 'Wink', hint: 'Playful spark' },
  { id: 'starry', label: 'Starry', hint: 'Streak hype mode' },
  { id: 'sleepy', label: 'Sleepy', hint: 'Late-night chill' },
  { id: 'cat', label: 'Cat', hint: 'Cozy :3 mascot' },
  { id: 'bot', label: 'Bot', hint: 'Pixel visor screen' },
];

export const AVATAR_TINT_OPTIONS: Array<{
  id: AvatarTintId;
  label: string;
  bg: string;
  fg: string;
  swatch: string;
}> = [
  { id: 'teal', label: 'Teal', bg: '#2FA4A0', fg: '#FFFFFF', swatch: '#2FA4A0' },
  { id: 'mint', label: 'Mint', bg: '#3E9B6E', fg: '#F7FFF9', swatch: '#3E9B6E' },
  { id: 'amber', label: 'Amber', bg: '#D9822B', fg: '#FFFDF7', swatch: '#D9822B' },
  { id: 'berry', label: 'Berry', bg: '#C64E6B', fg: '#FFFFFF', swatch: '#C64E6B' },
  { id: 'violet', label: 'Violet', bg: '#6859D9', fg: '#FFFFFF', swatch: '#6859D9' },
  { id: 'slate', label: 'Slate', bg: '#27303A', fg: '#64F5A3', swatch: '#27303A' },
];

export const CRT_COLOR_OPTIONS: Array<{
  id: CrtColorId;
  label: string;
  glow: string;
  dim: string;
  bg: string;
  pillText: string;
}> = [
  {
    id: 'green',
    label: 'Green',
    glow: '#64F5A3',
    dim: 'rgba(100, 245, 163, 0.22)',
    bg: 'radial-gradient(circle at 30% 25%, #1d3a2c 0%, #112219 72%, #0c1912 100%)',
    pillText: '#0D2117',
  },
  {
    id: 'lime',
    label: 'Bricky Lime',
    glow: '#D2F24F',
    dim: 'rgba(210, 242, 79, 0.24)',
    bg: 'radial-gradient(circle at 30% 25%, #2e3814 0%, #1b220b 72%, #111606 100%)',
    pillText: '#1A2107',
  },
  {
    id: 'jade',
    label: 'OS-X1 Jade',
    glow: '#97DBA4',
    dim: 'rgba(151, 219, 164, 0.22)',
    bg: 'radial-gradient(circle at 30% 25%, #1d3323 0%, #122116 72%, #0b150e 100%)',
    pillText: '#0E2013',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    glow: '#6CE8F7',
    dim: 'rgba(108, 232, 247, 0.22)',
    bg: 'radial-gradient(circle at 30% 25%, #133540 0%, #0b2028 72%, #07151b 100%)',
    pillText: '#081D24',
  },
  {
    id: 'ice',
    label: 'Glacier Ice',
    glow: '#B5E4FA',
    dim: 'rgba(181, 228, 250, 0.22)',
    bg: 'radial-gradient(circle at 30% 25%, #192d3d 0%, #101d28 72%, #0a121a 100%)',
    pillText: '#0C1E2B',
  },
  {
    id: 'violet',
    label: 'Lavender',
    glow: '#C7B8FF',
    dim: 'rgba(199, 184, 255, 0.22)',
    bg: 'radial-gradient(circle at 30% 25%, #2b2147 0%, #19122c 72%, #100b1d 100%)',
    pillText: '#1A1133',
  },
  {
    id: 'rose',
    label: 'Sakura Rose',
    glow: '#FF9BB3',
    dim: 'rgba(255, 155, 179, 0.24)',
    bg: 'radial-gradient(circle at 30% 25%, #3d1d29 0%, #241018 72%, #180a10 100%)',
    pillText: '#280A14',
  },
  {
    id: 'peach',
    label: 'Peach',
    glow: '#FFC19E',
    dim: 'rgba(255, 193, 158, 0.24)',
    bg: 'radial-gradient(circle at 30% 25%, #3d2419 0%, #25150e 72%, #180d08 100%)',
    pillText: '#28130A',
  },
  {
    id: 'amber',
    label: 'Amber',
    glow: '#FBC052',
    dim: 'rgba(251, 192, 82, 0.24)',
    bg: 'radial-gradient(circle at 30% 25%, #3b2d14 0%, #22190b 72%, #171007 100%)',
    pillText: '#231604',
  },
  {
    id: 'paper',
    label: 'Warm Ivory',
    glow: '#F7EFE0',
    dim: 'rgba(247, 239, 224, 0.22)',
    bg: 'radial-gradient(circle at 30% 25%, #2f2c27 0%, #1c1a17 72%, #12110f 100%)',
    pillText: '#1E1B18',
  },
];

export const SHELL_ACCENT_OPTIONS: Array<{
  id: SubjectColorPreset;
  label: string;
  gradient: string;
  tabBg: string;
  swatch: string;
  isLight?: boolean;
}> = SUBJECT_COLOR_PRESETS.map((p) => ({
  id: p.id,
  label: p.label,
  gradient: p.id === 'orange' ? 'var(--hero-gradient)' : p.gradient,
  tabBg: p.id === 'orange' ? 'var(--hero-tab)' : p.tabBg,
  swatch: p.swatch,
  isLight: p.isLightSwatch,
}));

export const STICKER_TAG_OPTIONS: Array<{
  id: StickerTagId;
  label: string;
  badgeText: string;
  bg: string;
  text: string;
}> = [
  { id: 'none', label: 'None', badgeText: '', bg: 'transparent', text: 'inherit' },
  { id: 'study', label: 'Study Mode', badgeText: 'STUDY MODE', bg: '#FFFCF0', text: '#A63E1A' },
  { id: 'locked', label: 'Locked In', badgeText: 'LOCKED IN', bg: '#1D2126', text: '#64F5A3' },
  { id: 'exam', label: 'Exam Week', badgeText: 'EXAM WEEK', bg: '#FEF08A', text: '#231F1C' },
  { id: 'levelup', label: 'Level Up', badgeText: 'LEVEL UP', bg: '#D3EEEC', text: '#17706E' },
  { id: 'cozy', label: 'Cozy', badgeText: 'COZY RUN', bg: '#E5E0FA', text: '#4B3FB0' },
];

export function getAvatarTint(id: AvatarTintId) {
  return AVATAR_TINT_OPTIONS.find((t) => t.id === id) ?? AVATAR_TINT_OPTIONS[0];
}

export function getCrtColor(id: CrtColorId) {
  return CRT_COLOR_OPTIONS.find((c) => c.id === id) ?? CRT_COLOR_OPTIONS[0];
}

export function getShellAccent(id: ShellAccentId) {
  const normalized = normalizeSubjectColor(id, 'orange');
  return SHELL_ACCENT_OPTIONS.find((s) => s.id === normalized) ?? SHELL_ACCENT_OPTIONS[0];
}

export function getStickerTag(id: StickerTagId) {
  return STICKER_TAG_OPTIONS.find((s) => s.id === id) ?? STICKER_TAG_OPTIONS[0];
}

export const DEFAULT_HERO_CONFIG: HeroConfig = {
  preset: 'default',
  slots: {
    upperRight: { moduleId: 'crt-telemetry', size: 'standard' },
    screenPrimary: { moduleId: 'mission-tabs', size: 'standard' },
    screenCompanion: { moduleId: 'auto-companion', size: 'standard' },
    lowerRail: { moduleId: 'week-selector', size: 'standard' },
  },
  margins: 'regular',
  pageMargin: 'balanced',
  hardwareDecor: true,
  scanlines: true,
  avatarFace: 'happy',
  avatarTint: 'teal',
  crtColor: 'green',
  shellAccent: 'orange',
  customGreeting: '',
  stickerTag: 'none',
};

export const MINIMAL_HERO_CONFIG: HeroConfig = {
  ...DEFAULT_HERO_CONFIG,
  preset: 'minimal',
  slots: {
    upperRight: null,
    screenPrimary: { moduleId: 'today-mission', size: 'wide' },
    screenCompanion: null,
    lowerRail: { moduleId: 'week-selector', size: 'wide' },
  },
  margins: 'spacious',
  pageMargin: 'cozy',
  hardwareDecor: false,
  scanlines: false,
};

export const COCKPIT_HERO_CONFIG: HeroConfig = {
  ...DEFAULT_HERO_CONFIG,
  preset: 'cockpit',
  slots: {
    upperRight: { moduleId: 'crt-telemetry', size: 'standard' },
    screenPrimary: { moduleId: 'mission-tabs', size: 'standard' },
    screenCompanion: { moduleId: 'priority-review', size: 'standard' },
    lowerRail: { moduleId: 'week-selector', size: 'standard' },
  },
  margins: 'compact',
  pageMargin: 'wide',
  hardwareDecor: true,
  scanlines: true,
};

export const HERO_PRESETS: Array<{
  id: Exclude<HeroPresetId, 'custom'>;
  label: string;
  tagline: string;
  config: HeroConfig;
}> = [
  {
    id: 'default',
    label: 'Default',
    tagline: 'CRT + 3-tab bay + M–S rail',
    config: DEFAULT_HERO_CONFIG,
  },
  {
    id: 'minimal',
    label: 'Minimal',
    tagline: 'Wide mission card + calm frame',
    config: MINIMAL_HERO_CONFIG,
  },
  {
    id: 'cockpit',
    label: 'Cockpit',
    tagline: 'Dense CRT + priority review',
    config: COCKPIT_HERO_CONFIG,
  },
];

export function getModuleMeta(moduleId: HeroModuleId): HeroModuleCatalogItem | undefined {
  return HERO_MODULE_CATALOG.find((m) => m.id === moduleId);
}

export function canPlaceInSlot(moduleId: HeroModuleId, slotId: HeroSlotId): boolean {
  const item = getModuleMeta(moduleId);
  return Boolean(item?.allowedSlots.includes(slotId));
}

export function getDefaultSlotForModule(moduleId: HeroModuleId): HeroSlotId {
  return getModuleMeta(moduleId)?.allowedSlots[0] ?? 'screenPrimary';
}

function cloneAssignment(a: HeroSlotAssignment | null | undefined): HeroSlotAssignment | null {
  if (!a) return null;
  return { moduleId: a.moduleId, size: a.size };
}

function sanitizeSlotAssignment(
  slotId: HeroSlotId,
  candidate: HeroSlotAssignment | null | undefined,
  fallback: HeroSlotAssignment | null,
): HeroSlotAssignment | null {
  if (candidate === null) return null;
  if (!candidate) return cloneAssignment(fallback);
  const meta = getModuleMeta(candidate.moduleId);
  if (!meta || !meta.allowedSlots.includes(slotId)) {
    return cloneAssignment(fallback);
  }
  const size = meta.supportedSizes.includes(candidate.size) ? candidate.size : meta.defaultSize;
  return { moduleId: candidate.moduleId, size };
}

function assignmentsEqual(a: HeroSlotAssignment | null, b: HeroSlotAssignment | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.moduleId === b.moduleId && a.size === b.size;
}

export function configsEqual(a: HeroConfig, b: HeroConfig): boolean {
  return (
    a.hardwareDecor === b.hardwareDecor &&
    a.scanlines === b.scanlines &&
    HERO_SLOT_ORDER.every((slot) => assignmentsEqual(a.slots[slot], b.slots[slot]))
  );
}

export function detectMatchingPreset(config: HeroConfig): HeroPresetId {
  for (const preset of HERO_PRESETS) {
    if (configsEqual(config, preset.config)) {
      return preset.id;
    }
  }
  return 'custom';
}

function mapLegacyMargin(margins?: HeroMargins): PageMarginPreset {
  if (margins === 'compact') return 'wide';
  if (margins === 'spacious') return 'cozy';
  return 'balanced';
}

export function resolveHeroConfig(raw?: Partial<HeroConfig> | null): HeroConfig {
  if (!raw) {
    return {
      ...DEFAULT_HERO_CONFIG,
      slots: {
        upperRight: cloneAssignment(DEFAULT_HERO_CONFIG.slots.upperRight),
        screenPrimary: cloneAssignment(DEFAULT_HERO_CONFIG.slots.screenPrimary),
        screenCompanion: cloneAssignment(DEFAULT_HERO_CONFIG.slots.screenCompanion),
        lowerRail: cloneAssignment(DEFAULT_HERO_CONFIG.slots.lowerRail),
      },
    };
  }

  const rawSlots = raw.slots ?? ({} as Partial<HeroConfig['slots']>);
  const slots: HeroConfig['slots'] = {
    upperRight:
      'upperRight' in rawSlots
        ? sanitizeSlotAssignment('upperRight', rawSlots.upperRight, DEFAULT_HERO_CONFIG.slots.upperRight)
        : cloneAssignment(DEFAULT_HERO_CONFIG.slots.upperRight),
    screenPrimary:
      'screenPrimary' in rawSlots
        ? sanitizeSlotAssignment('screenPrimary', rawSlots.screenPrimary, DEFAULT_HERO_CONFIG.slots.screenPrimary)
        : cloneAssignment(DEFAULT_HERO_CONFIG.slots.screenPrimary),
    screenCompanion:
      'screenCompanion' in rawSlots
        ? sanitizeSlotAssignment('screenCompanion', rawSlots.screenCompanion, DEFAULT_HERO_CONFIG.slots.screenCompanion)
        : cloneAssignment(DEFAULT_HERO_CONFIG.slots.screenCompanion),
    lowerRail:
      'lowerRail' in rawSlots
        ? sanitizeSlotAssignment('lowerRail', rawSlots.lowerRail, DEFAULT_HERO_CONFIG.slots.lowerRail)
        : cloneAssignment(DEFAULT_HERO_CONFIG.slots.lowerRail),
  };

  const margins: HeroMargins =
    raw.margins === 'compact' || raw.margins === 'regular' || raw.margins === 'spacious'
      ? raw.margins
      : DEFAULT_HERO_CONFIG.margins;

  const pageMargin: PageMarginPreset =
    raw.pageMargin === 'edge' ||
    raw.pageMargin === 'wide' ||
    raw.pageMargin === 'balanced' ||
    raw.pageMargin === 'cozy' ||
    raw.pageMargin === 'focused'
      ? raw.pageMargin
      : mapLegacyMargin(raw.margins);

  const avatarFace: AvatarFaceId = AVATAR_FACE_OPTIONS.some((o) => o.id === raw.avatarFace)
    ? (raw.avatarFace as AvatarFaceId)
    : DEFAULT_HERO_CONFIG.avatarFace;

  const avatarTint: AvatarTintId = AVATAR_TINT_OPTIONS.some((o) => o.id === raw.avatarTint)
    ? (raw.avatarTint as AvatarTintId)
    : DEFAULT_HERO_CONFIG.avatarTint;

  const crtColor: CrtColorId = CRT_COLOR_OPTIONS.some((o) => o.id === raw.crtColor)
    ? (raw.crtColor as CrtColorId)
    : DEFAULT_HERO_CONFIG.crtColor;

  const shellAccent: SubjectColorPreset = normalizeSubjectColor(raw.shellAccent, 'orange');

  const stickerTag: StickerTagId = STICKER_TAG_OPTIONS.some((o) => o.id === raw.stickerTag)
    ? (raw.stickerTag as StickerTagId)
    : DEFAULT_HERO_CONFIG.stickerTag;

  const customGreeting =
    typeof raw.customGreeting === 'string' ? raw.customGreeting.slice(0, 28) : '';

  const normalized: HeroConfig = {
    preset: 'custom',
    slots,
    margins,
    pageMargin,
    hardwareDecor:
      typeof raw.hardwareDecor === 'boolean' ? raw.hardwareDecor : DEFAULT_HERO_CONFIG.hardwareDecor,
    scanlines: typeof raw.scanlines === 'boolean' ? raw.scanlines : DEFAULT_HERO_CONFIG.scanlines,
    avatarFace,
    avatarTint,
    crtColor,
    shellAccent,
    customGreeting,
    stickerTag,
  };

  normalized.preset = detectMatchingPreset(normalized);
  return normalized;
}
