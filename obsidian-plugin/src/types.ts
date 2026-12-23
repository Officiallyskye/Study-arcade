import {
  ArcadeAnimationMode,
  ArcadeFontMode,
  ArcadeOutlineMode,
  ArcadeTheme,
  HubPeriodFilter,
} from '@/src/lib/arcade';
import type { HeroConfig, PageMarginPreset } from '@/src/lib/hero-modules';
import { DEFAULT_DAILY_UI_SETTINGS, DailyUiSettings } from '@/src/lib/daily-note';

export interface HubPluginSettings {
  player: string;
  haptics: boolean;
  theme: ArcadeTheme;
  animationMode: ArcadeAnimationMode;
  fontMode: ArcadeFontMode;
  outlineMode: ArcadeOutlineMode;
  subjectPageMargin: PageMarginPreset;
  syncDeckColors: boolean;
  showDock: boolean;
  heroConfig?: HeroConfig;
  hubPeriodFilter?: HubPeriodFilter;
  subjectFolders: string[];
  lessonFolders: string[];
  taskFolders: string[];
  projectFolders: string[];
  projectTemplate: string;
  hobbyFolders: string[];
  hobbyTemplate: string;
  dailyNotesFolder: string;
  dailyNoteTemplate: string;
  dailyUi: DailyUiSettings;
  dailyBooting: boolean;
  dailyPaused: boolean;
  baseBalancePath: string;
  useDataviewFallback: boolean;
  readNotebookNavigatorIcons: boolean;
  readIconizeIcons: boolean;
  replaceNewTab: boolean;
  homeNotePath: string;
  dockLinks: {
    nursing: string;
    tasks: string;
    hobby: string;
    movies?: string;
    games?: string;
    budget: string;
    projects?: string;
  };
  continueLessonTitle: string;
  continueStep: number;
  continueTotal: number;
}

export const DEFAULT_HUB_SETTINGS: HubPluginSettings = {
  player: '01',
  haptics: true,
  theme: 'auto',
  animationMode: 'full',
  fontMode: 'arcade',
  outlineMode: 'full',
  subjectPageMargin: 'balanced',
  syncDeckColors: true,
  showDock: true,
  subjectFolders: ['01 - BS Nursing'],
  lessonFolders: ['01 - BS Nursing'],
  taskFolders: ['06 - Inbox/TaskForge', '01 - BS Nursing'],
  projectFolders: ['04 - Projects', '01 - BS Nursing', '00 - Hub/Projects'],
  projectTemplate: 'Templates/Project Template.md',
  hobbyFolders: ['03 - Hobby'],
  hobbyTemplate: 'Templates/Hobby Template.md',
  dailyNotesFolder: '02 - Personal/Daily',
  dailyNoteTemplate: '',
  dailyUi: DEFAULT_DAILY_UI_SETTINGS,
  dailyBooting: false,
  dailyPaused: false,
  baseBalancePath: '02 - Personal/Base Balance.md',
  useDataviewFallback: true,
  readNotebookNavigatorIcons: true,
  readIconizeIcons: true,
  replaceNewTab: false,
  homeNotePath: '00 - Hub/Home.md',
  dockLinks: {
    nursing: '00 - Hub/Home.md',
    tasks: '00 - Hub/Tasks.md',
    hobby: '00 - Hub/Hobby.md',
    budget: '00 - Hub/Budget.md',
  },
  continueLessonTitle: 'Nucleic Acid · Lesson 3',
  continueStep: 2,
  continueTotal: 5,
};

export interface IndexedTask extends Record<string, unknown> {
  id: string;
  title: string;
  due?: string;
  scheduled?: string;
  done: boolean;
  doneDate?: string;
  subjectId?: string;
  tags: string[];
  path: string;
  line: number;
}
