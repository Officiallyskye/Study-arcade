import React, { useCallback, useEffect, useRef, useState } from 'react';
import { App } from 'obsidian';
import { MotionConfig } from 'motion/react';
import { PocketArcadeDashboard } from '@/src/components/arcade/PocketArcadeDashboard';
import {
  ArcadeSettings,
  ArcadeState,
  ConfidenceLevel,
  DeckIconName,
  LessonStatus,
  completeTask,
  createInitialState,
  getAppearanceRootClasses,
  iso,
  scheduleTask,
  setLessonConfidence,
  toggleLessonStatus,
} from '@/src/lib/arcade';
import { VaultBridgeActions, VaultHealthReport } from '@/src/lib/vault-bridge';
import { HubPluginSettings } from './types';
import {
  openDailyNoteInVault,
  openNoteInVault,
  openOrCreateBudgetNoteInVault,
  openOrCreateHobbyNoteInVault,
  openOrCreateTasksNoteInVault,
  scheduleTaskInVault,
  setLessonConfidenceInVault,
  toggleLessonStatusInVault,
  toggleTaskInVault,
  updateDeckIconInVault,
} from './vault-actions';
import { indexVault } from './vault-index';

interface PocketArcadeHostProps {
  app: App;
  getSettings: () => HubPluginSettings;
  saveSettings: (next: Partial<HubPluginSettings>) => Promise<void>;
  subscribeRefresh: (cb: () => void) => () => void;
}

export const PocketArcadeHost: React.FC<PocketArcadeHostProps> = ({
  app,
  getSettings,
  saveSettings,
  subscribeRefresh,
}) => {
  const today = iso(new Date());
  const [state, setState] = useState<ArcadeState>(() => createInitialState(today));
  const [health, setHealth] = useState<VaultHealthReport | undefined>(undefined);
  const [obsidianDark, setObsidianDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.body.classList.contains('theme-dark') : false,
  );
  const taskLineMapRef = useRef<Map<string, { path: string; line: number }>>(new Map());
  const lessonPathMapRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return undefined;
    }
    const syncObsidianTheme = () => {
      setObsidianDark(document.body.classList.contains('theme-dark'));
    };
    syncObsidianTheme();
    const obs = new MutationObserver(syncObsidianTheme);
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const runIndex = useCallback(async () => {
    const result = await indexVault(app, getSettings(), iso(new Date()));
    taskLineMapRef.current = result.taskLineMap;
    lessonPathMapRef.current = result.lessonPathMap;
    setState(result.state);
    setHealth(result.health);
  }, [app, getSettings]);

  useEffect(() => {
    void runIndex();
    return subscribeRefresh(() => {
      void runIndex();
    });
  }, [runIndex, subscribeRefresh]);

  const activeTheme = state.settings.theme ?? getSettings().theme ?? 'auto';
  const isDark = activeTheme === 'dark' || (activeTheme === 'auto' && obsidianDark);

  const actions: VaultBridgeActions = {
    onToggleTask: (taskId: string) => {
      setState((prev) => completeTask(prev, taskId, today));
      const loc = taskLineMapRef.current.get(taskId);
      if (loc) {
        void toggleTaskInVault(app, loc.path, loc.line, today);
      }
    },
    onScheduleTask: (taskId: string, dateISO: string) => {
      setState((prev) => scheduleTask(prev, taskId, dateISO));
      const loc = taskLineMapRef.current.get(taskId);
      if (loc) {
        void scheduleTaskInVault(app, loc.path, loc.line, dateISO);
      }
    },
    onToggleLesson: (lessonId: string, nextStatus?: LessonStatus) => {
      setState((prev) => toggleLessonStatus(prev, lessonId, today, nextStatus));
      const path = lessonPathMapRef.current.get(lessonId);
      if (path) {
        void toggleLessonStatusInVault(app, path, nextStatus);
      }
    },
    onSetLessonConfidence: (lessonId: string, confidence: ConfidenceLevel | undefined) => {
      setState((prev) => setLessonConfidence(prev, lessonId, confidence));
      const path = lessonPathMapRef.current.get(lessonId);
      if (path) {
        void setLessonConfidenceInVault(app, path, confidence);
      }
    },
    onChangeIcon: (deckId: string, icon: DeckIconName) => {
      const targetDeck = state.decks.find((d) => d.id === deckId);
      setState((prev) => ({
        ...prev,
        decks: prev.decks.map((d) => (d.id === deckId ? { ...d, icon } : d)),
      }));
      if (targetDeck?.notePath) {
        void updateDeckIconInVault(app, targetDeck.notePath, icon);
      }
    },
    onStepContinue: (newLeaf?: boolean) => {
      const targetPath =
        state.lesson.notePath ??
        state.decks.find((d) => d.id === state.lesson.subjectId)?.notePath;
      if (targetPath) {
        void openNoteInVault(app, targetPath, newLeaf);
      }
    },
    onSelectWeekDay: (dateISO: string, newLeaf?: boolean) => {
      const curSettings = getSettings();
      void openDailyNoteInVault(
        app,
        curSettings.dailyNotesFolder || '02 - Personal/Daily',
        dateISO,
        today,
        newLeaf,
        curSettings.dailyNoteTemplate,
      ).then((created) => {
        if (created) {
          setState((prev) => ({
            ...prev,
            dailyNotesExisting: prev.dailyNotesExisting?.includes(dateISO)
              ? prev.dailyNotesExisting
              : [...(prev.dailyNotesExisting ?? []), dateISO],
            weekDaysActive: prev.weekDaysActive.includes(dateISO)
              ? prev.weekDaysActive
              : [...prev.weekDaysActive, dateISO],
          }));
        }
      });
    },
    onOpenNote: (notePath: string, newLeaf?: boolean) => {
      void openNoteInVault(app, notePath, newLeaf);
    },
    onDockNavigate: (appId: string, newLeaf?: boolean) => {
      const links = getSettings().dockLinks as Record<string, string>;
      if (appId === 'tasks' || appId === 'projects') {
        void openOrCreateTasksNoteInVault(app, links.tasks || '00 - Hub/Tasks.md', newLeaf);
        return;
      }
      if (appId === 'hobby' || appId === 'movies' || appId === 'games') {
        void openOrCreateHobbyNoteInVault(app, links.hobby || '00 - Hub/Hobby.md', newLeaf);
        return;
      }
      if (appId === 'budget') {
        void openOrCreateBudgetNoteInVault(app, links.budget || '00 - Hub/Budget.md', newLeaf);
        return;
      }
      const target = links[appId];
      if (!target) return;
      void openNoteInVault(app, target, newLeaf);
    },
    onUpdateSettings: (next: ArcadeSettings) => {
      setState((prev) => ({ ...prev, settings: next }));
      void saveSettings({
        player: next.player,
        haptics: next.haptics,
        theme: next.theme ?? 'auto',
        animationMode: next.animationMode ?? 'full',
        fontMode: next.fontMode ?? 'arcade',
        outlineMode: next.outlineMode ?? 'full',
        subjectPageMargin: next.subjectPageMargin ?? 'balanced',
        syncDeckColors: next.syncDeckColors ?? true,
        showDock: next.showDock ?? true,
        heroConfig: next.heroConfig,
        hubPeriodFilter: next.hubPeriodFilter,
      });
    },
    onResetOrReindex: () => {
      void runIndex();
    },
  };

  const curSettings = getSettings();
  const animationMode = state.settings.animationMode ?? curSettings.animationMode ?? 'full';
  const fontMode = state.settings.fontMode ?? curSettings.fontMode ?? 'arcade';
  const outlineMode = state.settings.outlineMode ?? curSettings.outlineMode ?? 'full';
  const rootClasses = getAppearanceRootClasses({
    isDark,
    animationMode,
    fontMode,
    outlineMode,
  });

  return (
    <MotionConfig reducedMotion={animationMode === 'none' ? 'always' : 'user'}>
      <div className={`pa-root ${rootClasses}`}>
        <PocketArcadeDashboard
          state={state}
          today={today}
          actions={actions}
          health={health}
        />
      </div>
    </MotionConfig>
  );
};
