import React, { useCallback, useEffect, useRef, useState } from 'react';
import { App, TFile } from 'obsidian';
import { MotionConfig } from 'motion/react';
import { Dock } from '@/src/components/arcade/body';
import { TasksNoteView } from '@/src/components/arcade/TasksNoteView';
import {
  ArcadeState,
  addProjectItem,
  addTaskItem,
  bulkScheduleTasks,
  completeTask,
  createInitialState,
  getAppearanceRootClasses,
  iso,
  updateProjectItem,
  updateTaskItemMeta,
} from '@/src/lib/arcade';
import { PageMarginPreset, normalizePageMargin } from '@/src/lib/hero-modules';
import {
  DEFAULT_TASKS_HUB_SETTINGS,
  NewProjectPayload,
  NewTaskPayload,
  ProjectPatch,
  TaskMetaPatch,
  TasksHubNoteSettings,
  normalizeTasksHubSettings,
} from '@/src/lib/tasks-hub';
import { HubPluginSettings } from './types';
import { indexVault } from './vault-index';
import {
  addSubtaskToProjectInVault,
  bulkScheduleTasksInVault,
  createStandaloneProjectNoteInVault,
  createTaskInVault,
  openNoteInVault,
  openOrCreateBudgetNoteInVault,
  openOrCreateHobbyNoteInVault,
  openOrCreateTasksNoteInVault,
  toggleTaskInVault,
  updateProjectNoteInVault,
  updateTaskInVault,
  updateTasksNotePropsInVault,
} from './vault-actions';

interface TasksHubHostProps {
  app: App;
  sourcePath: string;
  getSettings: () => HubPluginSettings;
  saveSettings: (next: Partial<HubPluginSettings>) => Promise<void>;
  subscribeRefresh: (cb: () => void) => () => void;
}

export const TasksHubHost: React.FC<TasksHubHostProps> = ({
  app,
  sourcePath,
  getSettings,
  saveSettings,
  subscribeRefresh,
}) => {
  const today = iso(new Date());
  const [state, setState] = useState<ArcadeState>(() => createInitialState(today));
  const [noteSettings, setNoteSettings] = useState<TasksHubNoteSettings>(
    DEFAULT_TASKS_HUB_SETTINGS,
  );
  const [obsidianDark, setObsidianDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.body.classList.contains('theme-dark') : false,
  );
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

  const loadNoteAndVault = useCallback(async () => {
    const result = await indexVault(app, getSettings(), iso(new Date()));
    taskLineMapRef.current = result.taskLineMap;
    setState(result.state);

    const file = app.vault.getAbstractFileByPath(sourcePath);
    if (file instanceof TFile) {
      const fm = app.metadataCache.getFileCache(file)?.frontmatter;
      setNoteSettings(normalizeTasksHubSettings(fm));
    }
  }, [app, getSettings, sourcePath]);

  useEffect(() => {
    void loadNoteAndVault();
    return subscribeRefresh(() => {
      void loadNoteAndVault();
    });
  }, [loadNoteAndVault, subscribeRefresh]);

  const curSettings = getSettings();
  const activeTheme = state.settings.theme ?? curSettings.theme ?? 'auto';
  const isDark = activeTheme === 'dark' || (activeTheme === 'auto' && obsidianDark);
  const animationMode = state.settings.animationMode ?? curSettings.animationMode ?? 'full';
  const fontMode = state.settings.fontMode ?? curSettings.fontMode ?? 'arcade';
  const outlineMode = state.settings.outlineMode ?? curSettings.outlineMode ?? 'full';
  const pageMargin = normalizePageMargin(
    state.settings.subjectPageMargin ?? curSettings.subjectPageMargin,
  );

  const rootClasses = getAppearanceRootClasses({
    isDark,
    animationMode,
    fontMode,
    outlineMode,
  });

  const resolveTaskInboxPath = (): string => {
    const firstFolder = (curSettings.taskFolders?.[0] ?? '06 - Inbox/TaskForge')
      .trim()
      .replace(/^\/+|\/+$/g, '');
    return firstFolder ? `${firstFolder}/Tasks Inbox.md` : 'Tasks Inbox.md';
  };

  const resolveProjectFolder = (): string => {
    const firstFolder = (curSettings.projectFolders?.[0] ?? '04 - Projects')
      .trim()
      .replace(/^\/+|\/+$/g, '');
    return firstFolder || '04 - Projects';
  };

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
        <TasksNoteView
          decks={state.decks}
          tasks={state.tasks}
          projects={state.projects}
          today={today}
          noteSettings={noteSettings}
          isObsidian
          pageMargin={pageMargin}
          onChangePageMargin={(nextMargin: PageMarginPreset) => {
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, subjectPageMargin: nextMargin },
            }));
            void saveSettings({ subjectPageMargin: nextMargin });
          }}
          onUpdateNoteSettings={(patch) => {
            setNoteSettings((prev) => ({ ...prev, ...patch }));
            void updateTasksNotePropsInVault(app, sourcePath, patch);
          }}
          onToggleTask={async (taskId) => {
            setState((prev) => completeTask(prev, taskId, today));
            const loc = taskLineMapRef.current.get(taskId);
            if (loc) {
              await toggleTaskInVault(app, loc.path, loc.line, today);
            }
          }}
          onUpdateTask={async (taskId, patch: TaskMetaPatch) => {
            setState((prev) => updateTaskItemMeta(prev, taskId, patch, today));
            const loc = taskLineMapRef.current.get(taskId);
            if (loc) {
              await updateTaskInVault(app, loc.path, loc.line, patch, today);
            }
          }}
          onBulkScheduleTasks={async (taskIds, dateISO) => {
            setState((prev) => bulkScheduleTasks(prev, taskIds, dateISO));
            const targets = taskIds
              .map((id) => taskLineMapRef.current.get(id))
              .filter((loc): loc is { path: string; line: number } => Boolean(loc));
            if (targets.length > 0) {
              await bulkScheduleTasksInVault(app, targets, dateISO);
            }
          }}
          onCreateTask={async (payload: NewTaskPayload) => {
            setState((prev) => addTaskItem(prev, payload));
            await createTaskInVault(app, resolveTaskInboxPath(), payload, state.decks);
          }}
          onCreateProject={async (payload: NewProjectPayload) => {
            const created = await createStandaloneProjectNoteInVault(
              app,
              resolveProjectFolder(),
              curSettings.projectTemplate || 'Templates/Project Template.md',
              payload,
              state.decks,
              today,
            );
            setState((prev) => addProjectItem(prev, { ...payload, path: created.path }, today));
            void loadNoteAndVault();
          }}
          onUpdateProject={async (projectId, patch: ProjectPatch) => {
            const proj = state.projects?.find((p) => p.id === projectId || p.path === projectId);
            setState((prev) =>
              updateProjectItem(
                prev,
                projectId,
                {
                  name: patch.name ?? proj?.name,
                  subjectId:
                    patch.subjectId === null
                      ? undefined
                      : patch.subjectId !== undefined
                        ? patch.subjectId
                        : proj?.subjectId,
                  category:
                    patch.category === null
                      ? undefined
                      : patch.category !== undefined
                        ? patch.category
                        : proj?.category,
                  status: patch.status ?? proj?.status,
                  start:
                    patch.start === null
                      ? undefined
                      : patch.start !== undefined
                        ? patch.start
                        : proj?.start,
                  due:
                    patch.due === null
                      ? undefined
                      : patch.due !== undefined
                        ? patch.due
                        : proj?.due,
                  priority:
                    patch.priority === null
                      ? undefined
                      : patch.priority !== undefined
                        ? patch.priority
                        : proj?.priority,
                  overview:
                    patch.overview === null
                      ? undefined
                      : patch.overview !== undefined
                        ? patch.overview
                        : proj?.overview,
                },
                today,
              ),
            );
            if (proj?.path) {
              await updateProjectNoteInVault(app, proj.path, patch, state.decks);
            }
          }}
          onAddProjectSubtask={async (projectId, title) => {
            const proj = state.projects?.find((p) => p.id === projectId || p.path === projectId);
            if (!proj) return;
            setState((prev) =>
              addTaskItem(prev, {
                title,
                subjectId: proj.subjectId,
                project: proj.name,
                path: proj.path,
              }),
            );
            await addSubtaskToProjectInVault(app, proj.path, title);
            void loadNoteAndVault();
          }}
          onOpenNote={(notePath, newLeaf) => {
            void openNoteInVault(app, notePath, newLeaf);
          }}
          onBackToHub={() => handleDockNavigate('nursing')}
        />
        {curSettings.showDock !== false && (
          <Dock
            sticky
            activeAppId="tasks"
            dockIcons={state.dockIcons}
            onNavigate={handleDockNavigate}
          />
        )}
      </div>
    </MotionConfig>
  );
};
