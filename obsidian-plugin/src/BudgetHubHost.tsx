import React, { useCallback, useEffect, useRef, useState } from 'react';
import { App, TFile } from 'obsidian';
import { MotionConfig } from 'motion/react';
import { Dock } from '@/src/components/arcade/body';
import { BudgetNoteView } from '@/src/components/arcade/BudgetNoteView';
import { VaultTask, getAppearanceRootClasses, iso } from '@/src/lib/arcade';
import { PageMarginPreset, normalizePageMargin } from '@/src/lib/hero-modules';
import {
  BudgetEntry,
  BudgetEntryPatch,
  BudgetHubNoteSettings,
  DEFAULT_BUDGET_HUB_SETTINGS,
  NewBudgetEntryPayload,
  addBudgetEntryToList,
  deleteBudgetEntryFromList,
  normalizeBudgetHubSettings,
  updateBudgetEntryInList,
} from '@/src/lib/budget-hub';
import { HubPluginSettings } from './types';
import { indexBudgetVault, indexVault } from './vault-index';
import {
  deleteBudgetEntryInVault,
  logBudgetEntryToDailyNoteInVault,
  openDailyNoteInVault,
  openNoteInVault,
  openOrCreateBudgetNoteInVault,
  openOrCreateHobbyNoteInVault,
  openOrCreateTasksNoteInVault,
  toggleTaskInVault,
  updateBudgetEntryInVault,
  updateBudgetHubNotePropsInVault,
} from './vault-actions';

interface BudgetHubHostProps {
  app: App;
  sourcePath: string;
  getSettings: () => HubPluginSettings;
  saveSettings: (next: Partial<HubPluginSettings>) => Promise<void>;
  subscribeRefresh: (cb: () => void) => () => void;
}

export const BudgetHubHost: React.FC<BudgetHubHostProps> = ({
  app,
  sourcePath,
  getSettings,
  saveSettings,
  subscribeRefresh,
}) => {
  const today = iso(new Date());
  const [entries, setEntries] = useState<BudgetEntry[]>([]);
  const [tasks, setTasks] = useState<VaultTask[]>([]);
  const [dockIcons, setDockIcons] = useState<Record<string, string>>({});
  const [noteSettings, setNoteSettings] = useState<BudgetHubNoteSettings>(
    DEFAULT_BUDGET_HUB_SETTINGS,
  );
  const [obsidianDark, setObsidianDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.body.classList.contains('theme-dark') : false,
  );
  const baseBalanceFileRef = useRef<TFile | null>(null);
  const taskLineMapRef = useRef<Map<string, { path: string; line: number }>>(new Map());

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

  const loadBudgetVault = useCallback(async () => {
    const curSettings = getSettings();
    const nowISO = iso(new Date());
    const file = app.vault.getAbstractFileByPath(sourcePath);
    const fm =
      file instanceof TFile
        ? (app.metadataCache.getFileCache(file)?.frontmatter as Record<string, unknown> | undefined)
        : undefined;

    const baseNoteSettings = normalizeBudgetHubSettings({
      daily_folder: curSettings.dailyNotesFolder,
      base_balance_note: curSettings.baseBalancePath,
      ...(fm ?? {}),
    });

    const [indexed, vaultResult] = await Promise.all([
      indexBudgetVault(app, curSettings, baseNoteSettings, nowISO),
      indexVault(app, curSettings, nowISO),
    ]);
    baseBalanceFileRef.current = indexed.baseBalanceFile;
    taskLineMapRef.current = vaultResult.taskLineMap;

    const mergedSettings = normalizeBudgetHubSettings(
      {
        daily_folder: curSettings.dailyNotesFolder,
        base_balance_note: curSettings.baseBalancePath,
        ...(fm ?? {}),
      },
      indexed.baseBalanceFm,
    );

    setNoteSettings(mergedSettings);
    setEntries(indexed.entries);
    setTasks(vaultResult.state.tasks);
    setDockIcons(vaultResult.state.dockIcons ?? {});
  }, [app, getSettings, sourcePath]);

  useEffect(() => {
    void loadBudgetVault();
    return subscribeRefresh(() => {
      void loadBudgetVault();
    });
  }, [loadBudgetVault, subscribeRefresh]);

  const curSettings = getSettings();
  const activeTheme = curSettings.theme ?? 'auto';
  const isDark = activeTheme === 'dark' || (activeTheme === 'auto' && obsidianDark);
  const animationMode = curSettings.animationMode ?? 'full';
  const fontMode = curSettings.fontMode ?? 'arcade';
  const outlineMode = curSettings.outlineMode ?? 'full';
  const pageMargin = normalizePageMargin(curSettings.subjectPageMargin);

  const rootClasses = getAppearanceRootClasses({
    isDark,
    animationMode,
    fontMode,
    outlineMode,
  });

  const handleDockNavigate = (appId: string, newLeaf?: boolean) => {
    const links = curSettings.dockLinks as Record<string, string>;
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
    const target = links[appId] || curSettings.homeNotePath || '00 - Hub/Home.md';
    if (target) {
      void openNoteInVault(app, target, newLeaf);
    }
  };

  return (
    <MotionConfig reducedMotion={animationMode === 'none' ? 'always' : 'user'}>
      <div className={`pa-root ${rootClasses}`}>
        <BudgetNoteView
          entries={entries}
          tasks={tasks}
          today={today}
          noteSettings={noteSettings}
          isObsidian
          pageMargin={pageMargin}
          onChangePageMargin={(nextMargin: PageMarginPreset) => {
            void saveSettings({ subjectPageMargin: nextMargin });
          }}
          onUpdateNoteSettings={async (patch) => {
            setNoteSettings((prev) => ({ ...prev, ...patch }));
            await updateBudgetHubNotePropsInVault(
              app,
              sourcePath,
              {
                ...patch,
                baseBalancePath: patch.baseBalancePath ?? noteSettings.baseBalancePath,
              },
              baseBalanceFileRef.current,
            );
            await loadBudgetVault();
          }}
          onCreateEntry={async (payload: NewBudgetEntryPayload) => {
            setEntries((prev) =>
              addBudgetEntryToList(prev, payload, noteSettings.dailyFolder),
            );
            await logBudgetEntryToDailyNoteInVault(
              app,
              curSettings.dailyNotesFolder,
              curSettings.dailyNoteTemplate,
              noteSettings,
              payload,
            );
            await loadBudgetVault();
          }}
          onUpdateEntry={async (entryId: string, patch: BudgetEntryPatch) => {
            const target = entries.find((e) => e.id === entryId);
            if (!target) return;
            setEntries((prev) => updateBudgetEntryInList(prev, entryId, patch));
            await updateBudgetEntryInVault(
              app,
              target,
              patch,
              noteSettings,
              curSettings.dailyNoteTemplate,
            );
            await loadBudgetVault();
          }}
          onDeleteEntry={async (entryId: string) => {
            const target = entries.find((e) => e.id === entryId);
            if (!target) return;
            setEntries((prev) => deleteBudgetEntryFromList(prev, entryId));
            await deleteBudgetEntryInVault(app, target);
            await loadBudgetVault();
          }}
          onToggleTask={async (taskId) => {
            const loc = taskLineMapRef.current.get(taskId);
            if (loc) {
              await toggleTaskInVault(app, loc.path, loc.line, today);
              await loadBudgetVault();
            }
          }}
          onOpenNote={(notePath, newLeaf) => {
            void openNoteInVault(app, notePath, newLeaf);
          }}
          onOpenDailyNoteModal={(dayISO) => {
            void openDailyNoteInVault(
              app,
              noteSettings.dailyFolder || curSettings.dailyNotesFolder,
              dayISO,
              today,
              false,
              curSettings.dailyNoteTemplate,
            );
          }}
          onBackToHub={() => handleDockNavigate('nursing')}
        />
        {curSettings.showDock !== false && (
          <Dock
            sticky
            activeAppId="budget"
            dockIcons={dockIcons}
            onNavigate={handleDockNavigate}
          />
        )}
      </div>
    </MotionConfig>
  );
};
