import { ArcadeSettings, ConfidenceLevel, DeckIconName, LessonStatus, SubjectDeck } from './arcade';
import { NewLessonPayload, QuizUpdatePayload, SubjectItemIconId } from './subject-note';
import {
  NewProjectPayload,
  NewTaskPayload,
  ProjectPatch,
  TaskMetaPatch,
} from './tasks-hub';
import { HobbyEntryPatch, NewHobbyEntryPayload } from './hobby-hub';
import { BudgetEntryPatch, NewBudgetEntryPayload } from './budget-hub';
import { DailyPropertyKey } from './daily-note';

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
  onCreateTask?: (payload: NewTaskPayload) => Promise<void> | void;
  onUpdateTask?: (taskId: string, patch: TaskMetaPatch) => Promise<void> | void;
  onBulkScheduleTasks?: (taskIds: string[], dateISO: string) => Promise<void> | void;
  onCreateProject?: (payload: NewProjectPayload) => Promise<void> | void;
  onUpdateProject?: (projectId: string, patch: ProjectPatch) => Promise<void> | void;
  onAddProjectSubtask?: (projectId: string, title: string) => Promise<void> | void;
  onCreateHobbyEntry?: (payload: NewHobbyEntryPayload) => Promise<void> | void;
  onPatchHobbyEntry?: (entryId: string, patch: HobbyEntryPatch) => Promise<void> | void;
  onStepHobbyProgress?: (entryId: string, delta: number) => Promise<void> | void;
  onCreateBudgetEntry?: (payload: NewBudgetEntryPayload) => Promise<void> | void;
  onUpdateBudgetEntry?: (entryId: string, patch: BudgetEntryPatch) => Promise<void> | void;
  onDeleteBudgetEntry?: (entryId: string) => Promise<void> | void;
  onUpdateDailyCheckIn?: (
    dayISO: string,
    key: DailyPropertyKey | string,
    value: string | number | boolean | null,
  ) => void;
  onToggleLesson: (lessonId: string, nextStatus?: LessonStatus) => void;
  onSetLessonConfidence?: (lessonId: string, confidence: ConfidenceLevel | undefined) => void;
  onChangeLessonIcon?: (lessonId: string, icon: SubjectItemIconId) => void;
  onCreateLesson?: (subjectId: string, payload: NewLessonPayload) => Promise<string | null>;
  onSaveQuiz?: (payload: QuizUpdatePayload) => void;
  onUpdateDeckMeta?: (deckId: string, patch: Partial<SubjectDeck>) => void;
  onChangeIcon: (deckId: string, icon: DeckIconName) => void;
  onStepContinue: (newLeaf?: boolean) => void;
  onSelectWeekDay?: (dateISO: string, newLeaf?: boolean) => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onDockNavigate?: (appId: string, newLeaf?: boolean) => void;
  onUpdateSettings: (settings: ArcadeSettings) => void;
  onResetOrReindex: () => void;
  onOpenExport?: () => void;
}
