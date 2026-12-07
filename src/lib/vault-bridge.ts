import { ArcadeSettings, ConfidenceLevel, DeckIconName } from './arcade';

export interface VaultHealthReport {
  mode: 'web' | 'obsidian';
  indexDurationMs: number;
  subjectCount: number;
  lessonCount: number;
  taskCount: number;
  unmappedTaskCount: number;
  missingProperties: string[];
  errors: string[];
  integrations: {
    tasksPlugin: boolean;
    dataviewPlugin: boolean;
    notebookNavigator: boolean;
    iconize: boolean;
  };
}

export interface VaultBridgeActions {
  onToggleTask: (taskId: string) => void;
  onScheduleTask: (taskId: string, dateISO: string) => void;
  onToggleLesson: (lessonId: string) => void;
  onSetLessonConfidence?: (lessonId: string, confidence: ConfidenceLevel | undefined) => void;
  onChangeIcon: (deckId: string, icon: DeckIconName) => void;
  onStepContinue: (newLeaf?: boolean) => void;
  onSelectWeekDay?: (dateISO: string, newLeaf?: boolean) => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onDockNavigate?: (appId: string, newLeaf?: boolean) => void;
  onUpdateSettings: (settings: ArcadeSettings) => void;
  onResetOrReindex: () => void;
  onOpenExport?: () => void;
}
