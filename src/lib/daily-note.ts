import { ArcadeProject, SubjectDeck, VaultTask, iso } from './arcade';
import type { BudgetEntry } from './budget-hub';

export type DailyPropertyKey =
  | 'day_type'
  | 'mood'
  | 'energy'
  | 'weather'
  | 'location'
  | 'sleep_hours'
  | 'event'
  | 'image'
  | 'highlight'
  | 'journal';

export interface DailyCustomField {
  key: string;
  label?: string;
  type: 'choice' | 'number' | 'toggle' | 'text';
  icon?: string;
  options?: Record<string, string>;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  start?: number;
  placeholder?: string;
  chip?: boolean;
}

export interface DailyHeadingsConfig {
  tracker: string;
  gratitude: string;
  tasks: string;
  new_notes: string;
  budget: string;
  received: string;
  spent: string;
}

export type TimeOfDayBand = 'morning' | 'afternoon' | 'evening' | 'night';

export function getTimeOfDayBand(hour = new Date().getHours()): TimeOfDayBand {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function getTimeOfDayLabel(band: TimeOfDayBand): string {
  switch (band) {
    case 'morning':
      return 'Good morning';
    case 'afternoon':
      return 'Good afternoon';
    case 'evening':
      return 'Good evening';
    case 'night':
      return 'Late night';
  }
}

export function getSliderTone(
  index: number,
  total: number,
): 'terra' | 'neutral' | 'teal' | 'green' {
  if (total <= 1) return 'teal';
  const ratio = index / (total - 1);
  if (ratio <= 0.2) return 'green';
  if (ratio <= 0.45) return 'teal';
  if (ratio <= 0.65) return 'neutral';
  return 'terra';
}

export function toLucideIconName(raw?: string): string {
  if (!raw) return 'circle';
  const stripped = raw.startsWith('Li') && raw.length > 2 ? raw.slice(2) : raw;
  return stripped
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Za-z])([0-9])/g, '$1-$2')
    .toLowerCase();
}

export const DEFAULT_QUICK_PROMPTS: string[] = [
  'Grateful for…',
  'Highlight of the day',
  'One small win',
  'On my mind',
];

export const DAILY_ICON_CATALOG: string[] = [
  // Mood & feelings
  'LiLaugh', 'LiSmile', 'LiMeh', 'LiFrown', 'LiAnnoyed', 'LiHeart', 'LiHeartHandshake',
  'LiSparkles', 'LiFlame', 'LiZap', 'LiThumbsUp', 'LiThumbsDown', 'LiPartyPopper', 'LiStar',
  // Energy & sleep
  'LiBatteryFull', 'LiBatteryMedium', 'LiBatteryLow', 'LiBatteryCharging', 'LiMoon', 'LiMoonStar',
  'LiSunrise', 'LiSunset', 'LiSun', 'LiCoffee', 'LiBed', 'LiAlarmClock', 'LiTimer',
  // Weather & nature
  'LiCloudSun', 'LiCloud', 'LiCloudRain', 'LiCloudLightning', 'LiCloudDrizzle', 'LiSnowflake',
  'LiWind', 'LiTornado', 'LiThermometerSun', 'LiUmbrella', 'LiRainbow', 'LiLeaf', 'LiFlower2',
  // Day types & study
  'LiSchool', 'LiStethoscope', 'LiBookOpen', 'LiNotebookPen', 'LiGraduationCap', 'LiLaptop',
  'LiBriefcase', 'LiCalendarCheck', 'LiClipboardList', 'LiTarget', 'LiTrophy', 'LiAward',
  'LiBrain', 'LiMicroscope', 'LiPill', 'LiActivity', 'LiDumbbell', 'LiMusic', 'LiGamepad2',
  // Places
  'LiHouse', 'LiBuilding', 'LiBuilding2', 'LiHospital', 'LiMapPin', 'LiCompass', 'LiFootprints',
  'LiTrees', 'LiLibrary', 'LiStore', 'LiPlane', 'LiTrainFront',
  // Budget & categories
  'LiUtensils', 'LiBus', 'LiCar', 'LiBike', 'LiSmartphone', 'LiShoppingBag', 'LiShoppingCart',
  'LiReceipt', 'LiWallet', 'LiCoins', 'LiCreditCard', 'LiGift', 'LiPiggyBank', 'LiTag',
  'LiBookmark', 'LiCheck', 'LiPlus', 'LiCircle', 'LiDroplets', 'LiEye', 'LiFeather', 'LiPenLine',
];

export interface DailyUiSettings {
  showHero: boolean;
  showTracker: boolean;
  showTasks: boolean;
  showNewNotes: boolean;
  showBudget: boolean;
  showReceipts: boolean;
  readingOnOpen: boolean;
  showDock: boolean;
  collapseSecondaryByDefault: boolean;
  timeOfDayTint: boolean;
  quickPrompts: string[];
  headings: DailyHeadingsConfig;
  currency: string;
  locale: string;
  newNotesExclude: string[];
  dayType: Record<string, string>;
  mood: Record<string, string>;
  energy: Record<string, string>;
  weather: Record<string, string>;
  location: Record<string, string>;
  categories: Record<string, string>;
  customFields: DailyCustomField[];
}

export const DEFAULT_DAILY_UI_SETTINGS: DailyUiSettings = {
  showHero: true,
  showTracker: false,
  showTasks: true,
  showNewNotes: true,
  showBudget: true,
  showReceipts: true,
  readingOnOpen: true,
  showDock: false,
  collapseSecondaryByDefault: true,
  timeOfDayTint: true,
  quickPrompts: [...DEFAULT_QUICK_PROMPTS],
  headings: {
    tracker: 'Tracker',
    gratitude: 'Gratitude',
    tasks: 'Tasks',
    new_notes: 'New notes',
    budget: 'Budget',
    received: 'Received',
    spent: 'Spent',
  },
  currency: '₱',
  locale: 'en-PH',
  newNotesExclude: ['Templates', '02 - Personal/Daily', 'Scripts'],
  dayType: {
    Class: 'LiSchool',
    Duty: 'LiStethoscope',
    Study: 'LiBookOpen',
    Rest: 'LiBed',
    Free: 'LiPartyPopper',
    Holiday: 'LiStar',
  },
  mood: {
    Great: 'LiLaugh',
    Good: 'LiSmile',
    Okay: 'LiMeh',
    Rough: 'LiFrown',
    Bad: 'LiAnnoyed',
  },
  energy: {
    High: 'LiBatteryFull',
    Medium: 'LiBatteryMedium',
    Low: 'LiBatteryLow',
  },
  weather: {
    Sunny: 'LiSun',
    Cloudy: 'LiCloudSun',
    Rainy: 'LiCloudRain',
    Stormy: 'LiCloudLightning',
    Cold: 'LiSnowflake',
    Typhoon: 'LiTornado',
    Blazing: 'LiThermometerSun',
    Windy: 'LiWind',
  },
  location: {
    Home: 'LiHouse',
    Apartment: 'LiBuilding',
    School: 'LiGraduationCap',
    Hospital: 'LiHospital',
    Café: 'LiCoffee',
    Out: 'LiFootprints',
  },
  categories: {
    food: 'LiUtensils',
    transport: 'LiBus',
    school: 'LiGraduationCap',
    load: 'LiSmartphone',
    wants: 'LiShoppingBag',
    bills: 'LiReceipt',
    other: 'LiSparkles',
  },
  customFields: [],
};

export interface DailyCheckIn {
  dayType: string;
  mood: string;
  energy: string;
  weather: string;
  location: string;
  sleepHours: number | null;
  event: string;
  image?: string;
  highlight?: string;
  journal?: string;
  custom?: Record<string, string | number | boolean | null>;
}

export interface DailyNoteItem {
  path: string;
  name: string;
  folder: string;
  ctime: number;
  timeLabel: string;
  previewImageUrl?: string;
}

export interface DailyContextData {
  dayISO: string;
  notePath: string;
  tracker: DailyCheckIn;
  bannerUrl?: string;
  availableBannerPaths?: string[];
  budgetEntries: BudgetEntry[];
  walletBalance: number | null;
  dailyBudgetSpent: number;
  dailyBudgetReceived: number;
  tasksCompletedToday: VaultTask[];
  tasksDueOrScheduledToday: VaultTask[];
  allTasksCount: number;
  notesCreatedToday: DailyNoteItem[];
  decks: SubjectDeck[];
  projects?: ArcadeProject[];
}

export interface DailyTrackerOption {
  value: string;
  label: string;
  tone?: 'terra' | 'teal' | 'green' | 'violet' | 'neutral';
}

export const DAY_TYPE_OPTIONS: DailyTrackerOption[] = [
  { value: 'Class', label: 'Class', tone: 'teal' },
  { value: 'Duty', label: 'Duty', tone: 'terra' },
  { value: 'Study', label: 'Study', tone: 'violet' },
  { value: 'Rest', label: 'Rest', tone: 'green' },
  { value: 'Free', label: 'Free', tone: 'neutral' },
  { value: 'Holiday', label: 'Holiday', tone: 'terra' },
];

export const MOOD_OPTIONS: DailyTrackerOption[] = [
  { value: 'Great', label: 'Great', tone: 'green' },
  { value: 'Good', label: 'Good', tone: 'teal' },
  { value: 'Okay', label: 'Okay', tone: 'neutral' },
  { value: 'Rough', label: 'Rough', tone: 'terra' },
  { value: 'Bad', label: 'Bad', tone: 'terra' },
];

export const ENERGY_OPTIONS: DailyTrackerOption[] = [
  { value: 'High', label: 'High', tone: 'green' },
  { value: 'Medium', label: 'Medium', tone: 'teal' },
  { value: 'Low', label: 'Low', tone: 'terra' },
];

export const WEATHER_OPTIONS: DailyTrackerOption[] = [
  { value: 'Sunny', label: 'Sunny', tone: 'terra' },
  { value: 'Cloudy', label: 'Cloudy', tone: 'neutral' },
  { value: 'Rainy', label: 'Rainy', tone: 'teal' },
  { value: 'Stormy', label: 'Stormy', tone: 'violet' },
  { value: 'Cold', label: 'Cold', tone: 'teal' },
  { value: 'Windy', label: 'Windy', tone: 'neutral' },
  { value: 'Blazing', label: 'Blazing', tone: 'terra' },
  { value: 'Typhoon', label: 'Typhoon', tone: 'violet' },
];

export const LOCATION_PRESETS = ['Home', 'Apartment', 'School', 'Hospital', 'Café', 'Out'];

export const DEFAULT_DAILY_CHECKIN: DailyCheckIn = {
  dayType: '',
  mood: '',
  energy: '',
  weather: '',
  location: '',
  sleepHours: null,
  event: '',
  image: '',
};

export function normalizeDailyUiSettings(raw?: Partial<DailyUiSettings> | null): DailyUiSettings {
  if (!raw) {
    return {
      ...DEFAULT_DAILY_UI_SETTINGS,
      headings: { ...DEFAULT_DAILY_UI_SETTINGS.headings },
      newNotesExclude: [...DEFAULT_DAILY_UI_SETTINGS.newNotesExclude],
      quickPrompts: [...DEFAULT_DAILY_UI_SETTINGS.quickPrompts],
      dayType: { ...DEFAULT_DAILY_UI_SETTINGS.dayType },
      mood: { ...DEFAULT_DAILY_UI_SETTINGS.mood },
      energy: { ...DEFAULT_DAILY_UI_SETTINGS.energy },
      weather: { ...DEFAULT_DAILY_UI_SETTINGS.weather },
      location: { ...DEFAULT_DAILY_UI_SETTINGS.location },
      categories: { ...DEFAULT_DAILY_UI_SETTINGS.categories },
      customFields: [],
    };
  }
  return {
    showHero: raw.showHero ?? DEFAULT_DAILY_UI_SETTINGS.showHero,
    showTracker: raw.showTracker ?? DEFAULT_DAILY_UI_SETTINGS.showTracker,
    showTasks: raw.showTasks ?? DEFAULT_DAILY_UI_SETTINGS.showTasks,
    showNewNotes: raw.showNewNotes ?? DEFAULT_DAILY_UI_SETTINGS.showNewNotes,
    showBudget: raw.showBudget ?? DEFAULT_DAILY_UI_SETTINGS.showBudget,
    showReceipts: raw.showReceipts ?? DEFAULT_DAILY_UI_SETTINGS.showReceipts,
    readingOnOpen: raw.readingOnOpen ?? DEFAULT_DAILY_UI_SETTINGS.readingOnOpen,
    showDock: raw.showDock ?? DEFAULT_DAILY_UI_SETTINGS.showDock,
    collapseSecondaryByDefault:
      raw.collapseSecondaryByDefault ?? DEFAULT_DAILY_UI_SETTINGS.collapseSecondaryByDefault,
    timeOfDayTint: raw.timeOfDayTint ?? DEFAULT_DAILY_UI_SETTINGS.timeOfDayTint,
    quickPrompts: Array.isArray(raw.quickPrompts)
      ? raw.quickPrompts.map((s) => String(s).trim()).filter(Boolean)
      : [...DEFAULT_DAILY_UI_SETTINGS.quickPrompts],
    headings: {
      ...DEFAULT_DAILY_UI_SETTINGS.headings,
      ...(raw.headings ?? {}),
    },
    currency: (raw.currency ?? DEFAULT_DAILY_UI_SETTINGS.currency).trim() || '₱',
    locale: (raw.locale ?? DEFAULT_DAILY_UI_SETTINGS.locale).trim() || 'en-PH',
    newNotesExclude: Array.isArray(raw.newNotesExclude)
      ? raw.newNotesExclude.map((s) => String(s).trim()).filter(Boolean)
      : [...DEFAULT_DAILY_UI_SETTINGS.newNotesExclude],
    dayType:
      raw.dayType && Object.keys(raw.dayType).length > 0
        ? { ...raw.dayType }
        : { ...DEFAULT_DAILY_UI_SETTINGS.dayType },
    mood:
      raw.mood && Object.keys(raw.mood).length > 0
        ? { ...raw.mood }
        : { ...DEFAULT_DAILY_UI_SETTINGS.mood },
    energy:
      raw.energy && Object.keys(raw.energy).length > 0
        ? { ...raw.energy }
        : { ...DEFAULT_DAILY_UI_SETTINGS.energy },
    weather:
      raw.weather && Object.keys(raw.weather).length > 0
        ? { ...raw.weather }
        : { ...DEFAULT_DAILY_UI_SETTINGS.weather },
    location:
      raw.location && Object.keys(raw.location).length > 0
        ? { ...raw.location }
        : { ...DEFAULT_DAILY_UI_SETTINGS.location },
    categories:
      raw.categories && Object.keys(raw.categories).length > 0
        ? { ...raw.categories }
        : { ...DEFAULT_DAILY_UI_SETTINGS.categories },
    customFields: Array.isArray(raw.customFields)
      ? raw.customFields.filter((f) => f && typeof f === 'object' && f.key)
      : [],
  };
}

export function getIsoWeekNumber(dayISO: string): number {
  const d = new Date(`${dayISO}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 1;
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function formatDailyHeaderDates(dayISO: string): {
  weekday: string;
  fullDate: string;
  weekLabel: string;
} {
  const d = new Date(`${dayISO}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return { weekday: 'Today', fullDate: dayISO, weekLabel: 'Week 1' };
  }
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'long' }),
    fullDate: d.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    weekLabel: `Week ${getIsoWeekNumber(dayISO)}`,
  };
}

export function buildDailyNoteTemplateMarkdown(): string {
  return `---
date: <% tp.date.now("YYYY-MM-DD", 0, tp.file.title, "YYYY-MM-DD") %>
day_type:
event:
sleep_hours:
mood:
energy:
weather:
location:
image:
cssclasses: [daily]
tags: [daily]
---

> [!tip] Highlight
> What mattered most today?

## Log
- 

## Tasks

## New notes

## Budget

###### Received

###### Spent
`;
}

export function createInitialWebDailyCheckIns(todayISO: string): Record<string, DailyCheckIn> {
  const dToday = todayISO || iso(new Date());
  return {
    [dToday]: {
      dayType: 'Study',
      mood: 'Good',
      energy: 'Medium',
      weather: 'Sunny',
      location: 'Apartment',
      sleepHours: 7.5,
      event: 'Pharmacology review & skills lab prep',
      image: '',
    },
  };
}
