import { ArcadeTheme } from '@/src/lib/arcade';
import type { HeroConfig } from '@/src/lib/hero-modules';

export interface HubPluginSettings {
  player: string;
  haptics: boolean;
  theme: ArcadeTheme;
  heroConfig?: HeroConfig;
  subjectFolders: string[];
  lessonFolders: string[];
  taskFolders: string[];
  dailyNotesFolder: string;
  useDataviewFallback: boolean;
  readNotebookNavigatorIcons: boolean;
  readIconizeIcons: boolean;
  replaceNewTab: boolean;
  homeNotePath: string;
  dockLinks: {
    nursing: string;
    tasks: string;
    movies: string;
    games: string;
    budget: string;
    projects: string;
  };
  continueLessonTitle: string;
  continueStep: number;
  continueTotal: number;
}

export const DEFAULT_HUB_SETTINGS: HubPluginSettings = {
  player: '01',
  haptics: true,
  theme: 'auto',
  subjectFolders: ['01 - BS Nursing'],
  lessonFolders: ['01 - BS Nursing'],
  taskFolders: ['06 - Inbox/TaskForge', '01 - BS Nursing'],
  dailyNotesFolder: '02 - Personal/Daily',
  useDataviewFallback: true,
  readNotebookNavigatorIcons: true,
  readIconizeIcons: true,
  replaceNewTab: false,
  homeNotePath: '00 - Hub/Home.md',
  dockLinks: {
    nursing: '00 - Hub/Home.md',
    tasks: '00 - Hub/Tasks.md',
    movies: '00 - Hub/Movies.md',
    games: '00 - Hub/Games.md',
    budget: '00 - Hub/Budget.md',
    projects: '00 - Hub/Projects.md',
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
