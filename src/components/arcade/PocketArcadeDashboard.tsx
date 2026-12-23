import React, { useMemo, useState } from 'react';
import { Badge } from '@/src/components/arcade/badge';
import { Decks } from '@/src/components/arcade/decks';
import { PeriodFilterBar } from '@/src/components/arcade/PeriodFilterBar';
import { Continue, Dock, Queue } from '@/src/components/arcade/body';
import { ModuleInventory } from '@/src/components/arcade/ModuleInventory';
import { SettingsSheet } from '@/src/components/arcade/settings';
import { SubjectNoteView } from '@/src/components/arcade/SubjectNoteView';
import { LessonNoteView } from '@/src/components/arcade/LessonNoteView';
import { TasksNoteView } from '@/src/components/arcade/TasksNoteView';
import { HobbyNoteView } from '@/src/components/arcade/HobbyNoteView';
import { BudgetNoteView } from '@/src/components/arcade/BudgetNoteView';
import { DailyNoteView } from '@/src/components/arcade/DailyNoteView';
import {
  DEFAULT_TASKS_HUB_SETTINGS,
  normalizeTasksHubSettings,
} from '@/src/lib/tasks-hub';
import {
  DEFAULT_HOBBY_HUB_SETTINGS,
  createInitialHobbyEntries,
  normalizeHobbyHubSettings,
} from '@/src/lib/hobby-hub';
import {
  DEFAULT_BUDGET_HUB_SETTINGS,
  computeWalletBreakdown,
  createInitialBudgetEntries,
} from '@/src/lib/budget-hub';
import {
  DEFAULT_DAILY_CHECKIN,
  DailyContextData,
} from '@/src/lib/daily-note';
import {
  LessonConnectedNote,
  LessonNoteMetadata,
  LessonParentSubjectInfo,
  sortLessonsInSequence,
} from '@/src/lib/lesson-note';
import {
  ArcadeState,
  DEFAULT_HUB_PERIOD_FILTER,
  HubPeriodFilter,
  addDaysISO,
  buildQuizEvents,
  diffDays,
  filterArcadeStateByPeriod,
  getPeriodOptions,
  normalizeHubPeriodFilter,
} from '@/src/lib/arcade';
import { getPageMarginClass, normalizePageMargin, resolveHeroConfig } from '@/src/lib/hero-modules';
import {
  SubjectLessonRecord,
  SubjectNoteMetadata,
  SubjectProjectItem,
  VaultImageCandidate,
  VaultSearchCandidate,
  normalizeGbaLcd,
  normalizeGbaShell,
  normalizeGbaSticker,
  normalizeItemIcon,
  normalizeSubjectColor,
  parseProjectLink,
} from '@/src/lib/subject-note';
import { VaultBridgeActions, VaultHealthReport } from '@/src/lib/vault-bridge';

interface PocketArcadeDashboardProps {
  state: ArcadeState;
  today: string;
  actions: VaultBridgeActions;
  health?: VaultHealthReport;
}

const WEB_SAMPLE_NOTES: VaultSearchCandidate[] = [
  { path: '01 - BS Nursing/Lab Manual Exercises Checklist.md', basename: 'Lab Manual Exercises Checklist', folderLabel: '01 - BS Nursing' },
  { path: '01 - BS Nursing/Bio Lab Portfolio.md', basename: 'Bio Lab Portfolio', folderLabel: '01 - BS Nursing' },
  { path: '01 - BS Nursing/Titration Lab Report.md', basename: 'Titration Lab Report', folderLabel: '01 - BS Nursing' },
  { path: '01 - BS Nursing/Clinical Reflection Journal.md', basename: 'Clinical Reflection Journal', folderLabel: '01 - BS Nursing' },
  { path: '01 - BS Nursing/Pharmacology Cheat Sheet.md', basename: 'Pharmacology Cheat Sheet', folderLabel: '01 - BS Nursing' },
  { path: '01 - BS Nursing/Nursing Care Plan Template.md', basename: 'Nursing Care Plan Template', folderLabel: '01 - BS Nursing' },
];

const svgBadge = (bg: string, fg: string, shape: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><g fill="${fg}">${shape}</g></svg>`,
  )}`;

const WEB_SAMPLE_ICONS: VaultImageCandidate[] = [
  {
    path: 'Assets/Icons/potion-red.svg',
    basename: 'potion-red',
    extension: 'svg',
    folderLabel: 'Assets/Icons',
    previewUrl: svgBadge('#FCE2D8', '#D65D2E', '<rect x="26" y="12" width="12" height="8" rx="2"/><path d="M26 20l-10 18a10 10 0 0 0 9 14h14a10 10 0 0 0 9-14L38 20z"/>'),
  },
  {
    path: 'Assets/Icons/heart-pixel.svg',
    basename: 'heart-pixel',
    extension: 'svg',
    folderLabel: 'Assets/Icons',
    previewUrl: svgBadge('#FDE4EC', '#D64571', '<path d="M32 50S14 39 14 25a9 9 0 0 1 18-2 9 9 0 0 1 18 2c0 14-18 25-18 25z"/>'),
  },
  {
    path: 'Assets/Icons/star-badge.svg',
    basename: 'star-badge',
    extension: 'svg',
    folderLabel: 'Assets/Icons',
    previewUrl: svgBadge('#FFF2CC', '#D9922A', '<path d="M32 12l6 12 13 2-9.5 9.2L44 48l-12-6.3L20 48l2.5-12.8L13 26l13-2z"/>'),
  },
  {
    path: 'Assets/Icons/chip-teal.svg',
    basename: 'chip-teal',
    extension: 'svg',
    folderLabel: 'Assets/Icons',
    previewUrl: svgBadge('#D6F1EE', '#1E7D7A', '<rect x="18" y="18" width="28" height="28" rx="6"/><rect x="25" y="25" width="14" height="14" rx="2" fill="#FFFCF0"/>'),
  },
  {
    path: 'Assets/Icons/floppy-violet.svg',
    basename: 'floppy-violet',
    extension: 'svg',
    folderLabel: 'Assets/Icons',
    previewUrl: svgBadge('#E8E2FA', '#5B3FA8', '<path d="M16 14h26l8 8v28a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V16a2 2 0 0 1 2-2z"/><rect x="22" y="16" width="16" height="11" fill="#FFFCF0"/><rect x="21" y="34" width="22" height="12" rx="2" fill="#FFFCF0"/>'),
  },
  {
    path: 'Assets/Icons/leaf-mint.svg',
    basename: 'leaf-mint',
    extension: 'svg',
    folderLabel: 'Assets/Icons',
    previewUrl: svgBadge('#DCF2E3', '#2E7D4B', '<path d="M48 16C26 16 16 28 16 48c20 0 32-10 32-32z"/>'),
  },
];

export const PocketArcadeDashboard: React.FC<PocketArcadeDashboardProps> = ({
  state,
  today,
  actions,
  health,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(false);
  const [activeHubView, setActiveHubView] = useState<'home' | 'tasks' | 'hobby' | 'budget'>('home');
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [webLessonRelated, setWebLessonRelated] = useState<Record<string, LessonConnectedNote[]>>({});
  const [webDailyModalDay, setWebDailyModalDay] = useState<string | null>(null);

  const isObsidian = health?.mode === 'obsidian';

  const webBudgetSettings = useMemo(
    () => ({
      ...DEFAULT_BUDGET_HUB_SETTINGS,
      ...(state.settings.budgetHub ?? {}),
    }),
    [state.settings.budgetHub],
  );

  const resolvedBudgetEntries = useMemo(
    () =>
      state.budgetEntries && state.budgetEntries.length > 0
        ? state.budgetEntries
        : createInitialBudgetEntries(today),
    [state.budgetEntries, today],
  );

  const renderWebDailyModal = () => {
    if (isObsidian || !webDailyModalDay) return null;
    const dayISO = webDailyModalDay;
    const dayEntries = resolvedBudgetEntries.filter((e) => e.day === dayISO);
    const wallet = computeWalletBreakdown(resolvedBudgetEntries, webBudgetSettings);
    const tracker = state.dailyCheckIns?.[dayISO] ?? { ...DEFAULT_DAILY_CHECKIN };
    const dailyData: DailyContextData = {
      dayISO,
      notePath: `${webBudgetSettings.dailyFolder}/${dayISO}.md`,
      tracker,
      budgetEntries: dayEntries,
      walletBalance: wallet.walletBalance,
      dailyBudgetSpent: dayEntries
        .filter((e) => e.kind === 'spend')
        .reduce((s, e) => s + e.amount, 0),
      dailyBudgetReceived: dayEntries
        .filter((e) => e.kind === 'recv')
        .reduce((s, e) => s + e.amount, 0),
      tasksDueOrScheduledToday: filteredState.tasks.filter(
        (t) =>
          !t.done &&
          (t.due === dayISO ||
            t.scheduled === dayISO ||
            (dayISO === today && t.due && t.due < dayISO)),
      ),
      tasksCompletedToday: filteredState.tasks.filter(
        (t) => t.done && t.doneDate === dayISO,
      ),
      allTasksCount: filteredState.tasks.length,
      notesCreatedToday:
        dayISO === today
          ? WEB_SAMPLE_NOTES.slice(0, 3).map((n, i) => ({
              path: n.path,
              name: n.basename,
              folder: n.folderLabel,
              ctime: Date.now() - i * 3600_000,
              timeLabel: `${9 + i}:15 AM`,
            }))
          : [],
      decks: filteredState.decks,
      projects: state.projects,
    };

    return (
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label={`Daily Note ${dayISO}`}
        onClick={() => setWebDailyModalDay(null)}
      >
        <div
          className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-4 sm:p-5 pb-8 shadow-[0_8px_0_0_var(--shadow-ink)]"
          onClick={(e) => e.stopPropagation()}
        >
          <DailyNoteView
            data={dailyData}
            todayISO={today}
            inDrawer
            currency={webBudgetSettings.currency}
            locale={webBudgetSettings.locale}
            categories={webBudgetSettings.categories}
            incomeSources={webBudgetSettings.incomeSources}
            dailyUiSettings={state.settings.dailyUi}
            onClose={() => setWebDailyModalDay(null)}
            onNavigateDay={(delta) => {
              buzz();
              setWebDailyModalDay(delta === 0 ? today : addDaysISO(dayISO, delta));
            }}
            onUpdateProperty={(key, value) => {
              buzz();
              actions.onUpdateDailyCheckIn?.(dayISO, key, value);
            }}
            onAddBudgetEntry={(payload) => {
              buzz();
              actions.onCreateBudgetEntry?.(payload);
            }}
            onUpdateBudgetEntry={(entryId, patch) => {
              buzz();
              actions.onUpdateBudgetEntry?.(entryId, patch);
            }}
            onDeleteBudgetEntry={(entryId) => {
              buzz();
              actions.onDeleteBudgetEntry?.(entryId);
            }}
            onToggleTask={(taskId) => {
              buzz();
              actions.onToggleTask(taskId);
            }}
            onOpenBudgetHub={() => {
              buzz();
              setWebDailyModalDay(null);
              setActiveHubView('budget');
            }}
            onSearchVaultImages={(query) => {
              const q = query.trim().toLowerCase();
              if (!q) return WEB_SAMPLE_ICONS;
              return WEB_SAMPLE_ICONS.filter(
                (img) =>
                  img.basename.toLowerCase().includes(q) ||
                  img.path.toLowerCase().includes(q),
              );
            }}
            onResolveAssetUrl={(raw) => {
              const clean = raw.replace(/^\[\[|\]\]$/g, '').trim();
              return WEB_SAMPLE_ICONS.find((i) => i.path === clean)?.previewUrl;
            }}
          />
        </div>
      </div>
    );
  };

  const buzz = () => {
    if (state.settings.haptics && typeof navigator !== 'undefined') {
      navigator.vibrate?.(12);
    }
  };

  const handleDockNavigate = (appId: string, newLeaf?: boolean) => {
    buzz();
    if (!isObsidian) {
      if (appId === 'tasks' || appId === 'projects') {
        setActiveDeckId(null);
        setActiveLessonId(null);
        setActiveHubView('tasks');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      if (appId === 'hobby' || appId === 'movies' || appId === 'games') {
        setActiveDeckId(null);
        setActiveLessonId(null);
        setActiveHubView('hobby');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      if (appId === 'budget') {
        setActiveDeckId(null);
        setActiveLessonId(null);
        setActiveHubView('budget');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      if (appId === 'nursing') {
        setActiveDeckId(null);
        setActiveLessonId(null);
        setActiveHubView('home');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
    }
    actions.onDockNavigate?.(appId, newLeaf);
  };

  const openSubjectDeck = (subjectId: string, newLeaf?: boolean) => {
    const deck = state.decks.find((d) => d.id === subjectId);
    if (!deck) return;
    buzz();
    if (isObsidian && actions.onOpenNote && deck.notePath) {
      // Faithful note-first workflow: open the real Markdown Subject Note directly in Obsidian
      actions.onOpenNote(deck.notePath, newLeaf);
      return;
    }
    // Web preview: switch smoothly to the full-page interactive Subject Note view
    setActiveDeckId(subjectId);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activePeriod = useMemo(
    () => normalizeHubPeriodFilter(state.settings.hubPeriodFilter ?? DEFAULT_HUB_PERIOD_FILTER),
    [state.settings.hubPeriodFilter],
  );

  const periodOptions = useMemo(() => getPeriodOptions(state.decks), [state.decks]);

  const filteredState = useMemo(
    () => filterArcadeStateByPeriod(state, activePeriod),
    [state, activePeriod],
  );

  const handleChangePeriod = (next: HubPeriodFilter) => {
    buzz();
    actions.onUpdateSettings({
      ...state.settings,
      hubPeriodFilter: next,
    });
  };

  const quizzes = useMemo(
    () => buildQuizEvents(filteredState.decks, filteredState.lessons, today),
    [filteredState.decks, filteredState.lessons, today],
  );

  const nextTask =
    filteredState.tasks.find((t) => !t.done && t.due && diffDays(today, t.due) <= 0) ??
    filteredState.tasks.find((t) => !t.done);

  const heroConfig = resolveHeroConfig(state.settings.heroConfig);
  const pageMarginClass = getPageMarginClass(heroConfig.pageMargin);

  const activeWebDeck = !isObsidian && activeDeckId
    ? state.decks.find((d) => d.id === activeDeckId) ?? null
    : null;

  if (!isObsidian && activeHubView === 'hobby' && !activeWebDeck) {
    const webHobbySettings = normalizeHobbyHubSettings(
      state.settings.hobbyHub ?? DEFAULT_HOBBY_HUB_SETTINGS,
    );
    const hobbyEntries =
      state.hobbyEntries && state.hobbyEntries.length > 0
        ? state.hobbyEntries
        : createInitialHobbyEntries(today);
    return (
      <>
        <HobbyNoteView
          entries={hobbyEntries}
          today={today}
          noteSettings={webHobbySettings}
          isObsidian={false}
          pageMargin={normalizePageMargin(state.settings.subjectPageMargin)}
          onChangePageMargin={(preset) => {
            buzz();
            actions.onUpdateSettings({
              ...state.settings,
              subjectPageMargin: preset,
            });
          }}
          onUpdateNoteSettings={(patch) => {
            buzz();
            actions.onUpdateSettings({
              ...state.settings,
              hobbyHub: {
                ...webHobbySettings,
                ...patch,
              },
            });
          }}
          onPatchEntry={(entryId, patch) => {
            buzz();
            actions.onPatchHobbyEntry?.(entryId, patch);
          }}
          onStepProgress={(entryId, delta) => {
            buzz();
            actions.onStepHobbyProgress?.(entryId, delta);
          }}
          onCreateEntry={(payload) => {
            buzz();
            actions.onCreateHobbyEntry?.(payload);
          }}
          onSearchVaultImages={(query) => {
            const q = query.trim().toLowerCase();
            if (!q) return WEB_SAMPLE_ICONS;
            return WEB_SAMPLE_ICONS.filter(
              (img) =>
                img.basename.toLowerCase().includes(q) ||
                img.path.toLowerCase().includes(q),
            );
          }}
          onResolveAssetUrl={(raw) => {
            const clean = raw.replace(/^\[\[|\]\]$/g, '').trim();
            return WEB_SAMPLE_ICONS.find((i) => i.path === clean)?.previewUrl;
          }}
          onBackToHub={() => {
            buzz();
            setActiveHubView('home');
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        />
        {state.settings.showDock !== false && (
          <Dock
            onNavigate={handleDockNavigate}
            dockIcons={state.dockIcons}
            activeAppId="hobby"
          />
        )}
      </>
    );
  }

  if (!isObsidian && activeHubView === 'budget' && !activeWebDeck) {
    return (
      <>
        <BudgetNoteView
          entries={resolvedBudgetEntries}
          tasks={filteredState.tasks}
          today={today}
          noteSettings={webBudgetSettings}
          isObsidian={false}
          pageMargin={normalizePageMargin(state.settings.subjectPageMargin)}
          onChangePageMargin={(preset) => {
            buzz();
            actions.onUpdateSettings({
              ...state.settings,
              subjectPageMargin: preset,
            });
          }}
          onUpdateNoteSettings={(patch) => {
            buzz();
            actions.onUpdateSettings({
              ...state.settings,
              budgetHub: {
                ...webBudgetSettings,
                ...patch,
              },
            });
          }}
          onCreateEntry={(payload) => {
            buzz();
            actions.onCreateBudgetEntry?.(payload);
          }}
          onUpdateEntry={(entryId, patch) => {
            buzz();
            actions.onUpdateBudgetEntry?.(entryId, patch);
          }}
          onDeleteEntry={(entryId) => {
            buzz();
            actions.onDeleteBudgetEntry?.(entryId);
          }}
          onToggleTask={(taskId) => {
            buzz();
            actions.onToggleTask(taskId);
          }}
          onOpenDailyNoteModal={(dayISO) => {
            buzz();
            setWebDailyModalDay(dayISO);
          }}
          onBackToHub={() => {
            buzz();
            setActiveHubView('home');
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        />
        {state.settings.showDock !== false && (
          <Dock
            onNavigate={handleDockNavigate}
            dockIcons={state.dockIcons}
            activeAppId="budget"
          />
        )}
        {renderWebDailyModal()}
      </>
    );
  }

  if (!isObsidian && activeHubView === 'tasks' && !activeWebDeck) {
    const webTasksSettings = normalizeTasksHubSettings(
      state.settings.tasksHub ?? DEFAULT_TASKS_HUB_SETTINGS,
    );
    return (
      <>
        <TasksNoteView
          decks={filteredState.decks}
          tasks={filteredState.tasks}
          projects={state.projects}
          today={today}
          noteSettings={webTasksSettings}
          isObsidian={false}
          pageMargin={normalizePageMargin(state.settings.subjectPageMargin)}
          onChangePageMargin={(preset) => {
            buzz();
            actions.onUpdateSettings({
              ...state.settings,
              subjectPageMargin: preset,
            });
          }}
          onUpdateNoteSettings={(patch) => {
            buzz();
            actions.onUpdateSettings({
              ...state.settings,
              tasksHub: {
                ...webTasksSettings,
                ...patch,
              },
            });
          }}
          onToggleTask={(taskId) => {
            buzz();
            actions.onToggleTask(taskId);
          }}
          onUpdateTask={(taskId, patch) => {
            buzz();
            actions.onUpdateTask?.(taskId, patch);
          }}
          onBulkScheduleTasks={(taskIds, dateISO) => {
            buzz();
            actions.onBulkScheduleTasks?.(taskIds, dateISO);
          }}
          onCreateTask={(payload) => {
            buzz();
            actions.onCreateTask?.(payload);
          }}
          onCreateProject={(payload) => {
            buzz();
            actions.onCreateProject?.(payload);
          }}
          onUpdateProject={(projectId, patch) => {
            buzz();
            actions.onUpdateProject?.(projectId, patch);
          }}
          onAddProjectSubtask={(projectId, title) => {
            buzz();
            actions.onAddProjectSubtask?.(projectId, title);
          }}
          onOpenNote={actions.onOpenNote}
          onBackToHub={() => {
            buzz();
            setActiveHubView('home');
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        />
        {state.settings.showDock !== false && (
          <Dock
            onNavigate={handleDockNavigate}
            dockIcons={state.dockIcons}
            activeAppId="tasks"
          />
        )}
      </>
    );
  }

  if (activeWebDeck) {
    const fallbackColor =
      activeWebDeck.hue === 'terra' ? 'orange' : activeWebDeck.hue;
    const meta: SubjectNoteMetadata = {
      id: activeWebDeck.id,
      notePath: activeWebDeck.notePath,
      courseNumber: activeWebDeck.code,
      courseTitle: activeWebDeck.title,
      icon: activeWebDeck.icon,
      taskTag: activeWebDeck.taskTag,
      year: activeWebDeck.year ?? 1,
      semester: activeWebDeck.semester ?? 1,
      units: activeWebDeck.units,
      instructor: activeWebDeck.instructor,
      room: activeWebDeck.room,
      color: normalizeSubjectColor(activeWebDeck.color, fallbackColor),
      term: activeWebDeck.term ?? 'final',
      lessonFolder:
        activeWebDeck.lessonFolder ?? `01 - BS Nursing/Lessons/1/${activeWebDeck.code}`,
      lessonTemplate:
        activeWebDeck.lessonTemplate ?? 'Templates/Lesson Template (Unit).md',
      showScores: activeWebDeck.showScores ?? true,
      ankiDefault: activeWebDeck.anki ?? true,
      term1: activeWebDeck.term1,
      term2: activeWebDeck.term2,
      gbaShell: activeWebDeck.gbaShell
        ? normalizeGbaShell(
            activeWebDeck.gbaShell,
            normalizeSubjectColor(activeWebDeck.color, fallbackColor),
          )
        : undefined,
      gbaLcd: activeWebDeck.gbaLcd
        ? normalizeGbaLcd(activeWebDeck.gbaLcd)
        : undefined,
      gbaModel: activeWebDeck.gbaModel,
      gbaSticker: activeWebDeck.gbaSticker
        ? normalizeGbaSticker(activeWebDeck.gbaSticker)
        : undefined,
      gbaDetailed: activeWebDeck.gbaDetailed,
      gbaScanlines: activeWebDeck.gbaScanlines,
      examPlans: activeWebDeck.examPlans,
    };

    const subjectLessons: SubjectLessonRecord[] = state.lessons
      .filter((l) => l.subjectId === activeWebDeck.id)
      .map((l) => ({
        id: l.id,
        path: l.notePath ?? `${meta.lessonFolder}/Unit ${l.unit}.${l.subUnit ?? 1} - ${l.topic}.md`,
        topic: l.topic,
        unit: l.unit,
        subUnit: l.subUnit,
        status: l.status,
        confidence: l.confidence,
        confidenceFormat: l.confidenceFormat ?? 'number',
        icon: l.icon ? normalizeItemIcon(l.icon) : undefined,
        quizDate: l.quizDate,
        quizRaw: l.quizRaw,
        quizName: l.quizName,
        quizScore: l.quizScore,
        quizTotal: l.quizTotal,
        quizDone: l.quizDone,
        quizPointers: l.quizPointers,
        lastEditedISO: l.lastEditedISO,
      }));

    const itemMetaMap = activeWebDeck.itemMeta ?? {};
    const resolveWebItemMeta = (path: string, display: string) =>
      itemMetaMap[path] ??
      itemMetaMap[display] ??
      itemMetaMap[path.replace(/\.md$/i, '')];

    const projectItems: SubjectProjectItem[] = (activeWebDeck.projects ?? [])
      .map((raw) => parseProjectLink(raw))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .map((item) => {
        const extra = resolveWebItemMeta(item.path, item.display);
        return {
          key: item.path,
          path: item.path,
          display: item.display,
          rawLink: item.rawLink,
          exists: true,
          kind: 'project' as const,
          icon: extra?.icon ? normalizeItemIcon(extra.icon) : undefined,
          color: extra?.color ? normalizeSubjectColor(extra.color, 'blue') : undefined,
          due: extra?.due,
          done: extra?.done,
          lastEditedLabel: 'Edited 2d ago',
        };
      });

    const activityItems: SubjectProjectItem[] = (activeWebDeck.activities ?? [])
      .map((raw) => parseProjectLink(raw))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .map((item) => {
        const extra = resolveWebItemMeta(item.path, item.display);
        return {
          key: item.path,
          path: item.path,
          display: item.display,
          rawLink: item.rawLink,
          exists: true,
          kind: 'activity' as const,
          icon: extra?.icon ? normalizeItemIcon(extra.icon) : undefined,
          color: extra?.color ? normalizeSubjectColor(extra.color, 'teal') : undefined,
          due: extra?.due,
          done: extra?.done,
          lastEditedLabel: 'Edited 1d ago',
        };
      });

    const subjectTasks = state.tasks.filter((t) => t.subjectId === activeWebDeck.id);
    const subjectMargin = normalizePageMargin(
      state.settings.subjectPageMargin ?? heroConfig.pageMargin,
    );
    const subjectMarginClass = getPageMarginClass(subjectMargin);
    const syncColors = state.settings.syncDeckColors !== false;

    const orderedLessons = sortLessonsInSequence(subjectLessons);
    const activeLessonIdx = activeLessonId
      ? orderedLessons.findIndex((l) => l.id === activeLessonId || l.path === activeLessonId)
      : -1;
    const activeLesson = activeLessonIdx >= 0 ? orderedLessons[activeLessonIdx] : null;

    if (activeLesson) {
      const parentInfo: LessonParentSubjectInfo = {
        exists: true,
        notePath: meta.notePath,
        courseNumber: meta.courseNumber,
        courseTitle: meta.courseTitle,
        icon: meta.icon,
        iconColor: meta.iconColor,
        shell: meta.gbaShell ?? meta.color,
        lcd: meta.gbaLcd ?? 'green',
        scanlines: meta.gbaScanlines !== false,
        showScores: meta.showScores,
      };
      const lessonMeta: LessonNoteMetadata = {
        id: activeLesson.id,
        notePath: activeLesson.path,
        courseNumber: meta.courseNumber,
        topic: activeLesson.topic,
        unit: activeLesson.unit,
        subUnit: activeLesson.subUnit,
        date: activeLesson.lastEditedISO.slice(0, 10),
        status: activeLesson.status,
        confidence: activeLesson.confidence,
        confidenceFormat: activeLesson.confidenceFormat,
        term: meta.term,
        icon: activeLesson.icon,
        iconColor: activeLesson.iconColor,
        quizDate: activeLesson.quizDate,
        quizRaw: activeLesson.quizRaw,
        quizName: activeLesson.quizName,
        quizScore: activeLesson.quizScore,
        quizTotal: activeLesson.quizTotal,
        quizDone: activeLesson.quizDone,
        lastEditedISO: activeLesson.lastEditedISO,
      };
      const defaultSampleCarts: LessonConnectedNote[] =
        activeLessonIdx === 0
          ? [
              {
                path: '01 - BS Nursing/Pharmacology Cheat Sheet.md',
                title: 'Pharmacology Cheat Sheet',
                relation: 'outlink',
                removable: false,
                exists: true,
                icon: 'pill',
                lastEditedLabel: 'Edited 1d ago',
              },
              {
                path: '01 - BS Nursing/Clinical Reflection Journal.md',
                title: 'Clinical Reflection Journal',
                relation: 'backlink',
                removable: false,
                exists: true,
                icon: 'book-open',
                lastEditedLabel: 'Edited 3d ago',
              },
            ]
          : [];
      const customCarts = webLessonRelated[activeLesson.id] ?? [];
      const connectedNotes = [...customCarts, ...defaultSampleCarts];

      const prevTarget = activeLessonIdx > 0 ? orderedLessons[activeLessonIdx - 1] : null;
      const nextTarget =
        activeLessonIdx < orderedLessons.length - 1 ? orderedLessons[activeLessonIdx + 1] : null;

      return (
        <main className="mx-auto w-full min-w-0 overflow-x-clip pb-28 pt-3 md:pt-4 lg:pt-5">
          <LessonNoteView
            meta={lessonMeta}
            parent={parentInfo}
            today={today}
            prevLesson={prevTarget}
            nextLesson={nextTarget}
            sequenceIndex={activeLessonIdx + 1}
            sequenceTotal={orderedLessons.length}
            connectedNotes={connectedNotes}
            pageMargin={subjectMargin}
            onBackToSubject={() => setActiveLessonId(null)}
            onOpenNote={(notePath) => {
              const sib = orderedLessons.find((l) => l.path === notePath || l.id === notePath);
              if (sib) {
                buzz();
                setActiveLessonId(sib.id);
              }
            }}
            onChangeStatus={(next) => {
              buzz();
              actions.onToggleLesson(activeLesson.id, next);
            }}
            onChangeConfidence={(next) => {
              buzz();
              actions.onSetLessonConfidence?.(activeLesson.id, next);
            }}
            onSaveQuickQuiz={(patch) => {
              buzz();
              actions.onSaveQuiz?.({
                quizDate: patch.quizDate,
                quizName: activeLesson.quizName ?? null,
                quizScore: patch.quizScore,
                quizTotal: patch.quizTotal,
                quizDone: patch.quizDone,
                quizPointers: activeLesson.quizPointers ?? null,
                lessonIds: [activeLesson.id],
                previousLessonIds: [activeLesson.id],
              });
            }}
            onSearchVaultNotes={(query) => {
              const q = query.toLowerCase();
              return WEB_SAMPLE_NOTES.filter((n) => n.basename.toLowerCase().includes(q));
            }}
            onLinkRelatedNote={(cand) => {
              buzz();
              setWebLessonRelated((prev) => {
                const cur = prev[activeLesson.id] ?? [];
                if (cur.some((n) => n.path === cand.path)) return prev;
                return {
                  ...prev,
                  [activeLesson.id]: [
                    ...cur,
                    {
                      path: cand.path,
                      title: cand.basename,
                      relation: 'related',
                      rawLink: `[[${cand.basename}]]`,
                      removable: true,
                      exists: true,
                      icon: 'sparkles',
                      lastEditedLabel: 'Linked just now',
                    },
                  ],
                };
              });
            }}
            onUnlinkRelatedNote={(note) => {
              buzz();
              setWebLessonRelated((prev) => ({
                ...prev,
                [activeLesson.id]: (prev[activeLesson.id] ?? []).filter(
                  (n) => n.path !== note.path,
                ),
              }));
            }}
          />

          <article
            className={`mx-auto w-full ${subjectMarginClass} space-y-3 px-1 text-sm leading-relaxed text-foreground/85`}
          >
            <h2 className="font-display text-base font-bold text-foreground">
              Key Concepts &amp; Study Notes
            </h2>
            <p className="text-muted-foreground">
              In Obsidian, your regular Markdown lesson notes sit right below the{' '}
              <code className="rounded bg-paper px-1.5 py-0.5 text-xs border border-line">
                ```lesson
              </code>{' '}
              console. Its shell colorway, LCD tint, and scanlines automatically sync with{' '}
              <strong>{meta.courseNumber}</strong>, and any <code>[[wikilinks]]</code> or backlinks
              appear as connected cartridges above.
            </p>
          </article>
        </main>
      );
    }

    return (
      <main
        className={`mx-auto w-full min-w-0 overflow-x-clip pb-28 pt-3 md:pt-4 lg:pt-5 transition-[max-width,padding] duration-150 ${subjectMarginClass}`}
      >
        <SubjectNoteView
          meta={meta}
          lessons={subjectLessons}
          projects={projectItems}
          activities={activityItems}
          today={today}
          isWebPreview
          webTasks={subjectTasks}
          pageMargin={subjectMargin}
          onOpenNote={(notePath) => {
            const matched = orderedLessons.find((l) => l.path === notePath || l.id === notePath);
            if (matched) {
              buzz();
              setActiveLessonId(matched.id);
            }
          }}
          onChangePageMargin={(nextMargin) => {
            buzz();
            actions.onUpdateSettings({
              ...state.settings,
              subjectPageMargin: nextMargin,
            });
          }}
          onBackHome={() => {
            setActiveLessonId(null);
            setActiveDeckId(null);
          }}
          onToggleTask={(taskId) => {
            buzz();
            actions.onToggleTask(taskId);
          }}
          onChangeColor={(color) => {
            buzz();
            actions.onUpdateDeckMeta?.(activeWebDeck.id, { color });
          }}
          onToggleShowScores={(showScores) => {
            buzz();
            actions.onUpdateDeckMeta?.(activeWebDeck.id, { showScores });
          }}
          onChangeGbaConfig={(patch) => {
            buzz();
            actions.onUpdateDeckMeta?.(activeWebDeck.id, {
              ...patch,
              ...(patch.gbaShell !== undefined && syncColors
                ? { color: normalizeSubjectColor(patch.gbaShell, fallbackColor) }
                : {}),
            });
          }}
          onChangeLessonStatus={(lessonId, nextStatus) => {
            buzz();
            actions.onToggleLesson(lessonId, nextStatus);
          }}
          onChangeLessonConfidence={(lessonId, confidence) => {
            buzz();
            actions.onSetLessonConfidence?.(lessonId, confidence);
          }}
          onChangeLessonIcon={(lessonId, icon) => {
            buzz();
            actions.onChangeLessonIcon?.(lessonId, icon);
          }}
          onCreateLesson={async (payload) => {
            buzz();
            if (!actions.onCreateLesson) return null;
            return actions.onCreateLesson(activeWebDeck.id, payload);
          }}
          onSaveQuiz={(payload) => {
            buzz();
            actions.onSaveQuiz?.(payload);
          }}
          onSearchVaultNotes={(query) => {
            const q = query.toLowerCase();
            return WEB_SAMPLE_NOTES.filter((n) => n.basename.toLowerCase().includes(q));
          }}
          onSearchVaultImages={(query) => {
            const q = query.trim().toLowerCase();
            if (!q) return WEB_SAMPLE_ICONS;
            return WEB_SAMPLE_ICONS.filter(
              (img) =>
                img.basename.toLowerCase().includes(q) ||
                img.path.toLowerCase().includes(q),
            );
          }}
          onResolveAssetUrl={(raw) => {
            const clean = raw.replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
            const match = WEB_SAMPLE_ICONS.find(
              (img) =>
                img.path.toLowerCase() === clean.toLowerCase() ||
                `${img.basename}.${img.extension}`.toLowerCase() === clean.toLowerCase(),
            );
            return match?.previewUrl;
          }}
          onAddExistingProject={(cand) => {
            const cur = activeWebDeck.projects ?? [];
            const link = `[[${cand.basename}]]`;
            if (!cur.includes(link)) {
              actions.onUpdateDeckMeta?.(activeWebDeck.id, { projects: [...cur, link] });
            }
          }}
          onCreateProject={async (name) => {
            const cur = activeWebDeck.projects ?? [];
            const link = `[[${name}]]`;
            if (!cur.includes(link)) {
              actions.onUpdateDeckMeta?.(activeWebDeck.id, { projects: [...cur, link] });
            }
            return null;
          }}
          onRemoveProject={(projectKey) => {
            const cur = activeWebDeck.projects ?? [];
            actions.onUpdateDeckMeta?.(activeWebDeck.id, {
              projects: cur.filter((raw) => parseProjectLink(raw)?.path !== projectKey),
            });
          }}
          onAddExistingActivity={(cand) => {
            const cur = activeWebDeck.activities ?? [];
            const link = `[[${cand.basename}]]`;
            if (!cur.includes(link)) {
              actions.onUpdateDeckMeta?.(activeWebDeck.id, { activities: [...cur, link] });
            }
          }}
          onCreateActivity={async (name, opts) => {
            const cur = activeWebDeck.activities ?? [];
            const link = `[[${name}]]`;
            if (!cur.includes(link)) {
              actions.onUpdateDeckMeta?.(activeWebDeck.id, { activities: [...cur, link] });
            }
            if (opts?.asProject) {
              actions.onCreateProject?.({
                name,
                subjectId: activeWebDeck.id,
                category: activeWebDeck.code,
                status: 'not-started',
                priority: 'medium',
              });
            }
            return null;
          }}
          onRemoveActivity={(activityKey) => {
            const cur = activeWebDeck.activities ?? [];
            actions.onUpdateDeckMeta?.(activeWebDeck.id, {
              activities: cur.filter((raw) => parseProjectLink(raw)?.path !== activityKey),
            });
          }}
          onUpdateItemMeta={(itemPath, patch) => {
            buzz();
            const curMap = activeWebDeck.itemMeta ?? {};
            actions.onUpdateDeckMeta?.(activeWebDeck.id, {
              itemMeta: {
                ...curMap,
                [itemPath]: {
                  ...(curMap[itemPath] ?? {}),
                  ...patch,
                },
              },
            });
          }}
          onSaveExamPlan={(examPlans, termGrades) => {
            buzz();
            actions.onUpdateDeckMeta?.(activeWebDeck.id, {
              examPlans,
              ...(termGrades?.term1 !== undefined ? { term1: termGrades.term1 || undefined } : {}),
              ...(termGrades?.term2 !== undefined ? { term2: termGrades.term2 || undefined } : {}),
            });
          }}
        />
      </main>
    );
  }

  return (
    <main
      className={`mx-auto w-full min-w-0 overflow-x-clip pb-36 pt-3 md:pt-4 lg:pt-5 transition-[max-width,padding] duration-150 ${pageMarginClass}`}
    >
      <div className="grid w-full min-w-0 gap-4 md:grid-cols-8 md:gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="min-w-0 md:col-span-8 lg:col-span-7">
          <Badge
            state={filteredState}
            today={today}
            nextQuiz={quizzes[0]}
            quizzes={quizzes}
            onSettings={() => setSettingsOpen(true)}
            onOpenModules={() => setModulesOpen(true)}
            onStart={() => {
              if (!nextTask) return;
              buzz();
              actions.onToggleTask(nextTask.id);
            }}
            onStepContinue={(newLeaf) => {
              buzz();
              if (!isObsidian && filteredState.lesson.subjectId) {
                openSubjectDeck(filteredState.lesson.subjectId, newLeaf);
              }
              actions.onStepContinue(newLeaf);
            }}
            onReviewDeck={(subjectId) => openSubjectDeck(subjectId)}
            onOpenDeck={(subjectId) => openSubjectDeck(subjectId)}
            onOpenNote={actions.onOpenNote}
            onDockNavigate={handleDockNavigate}
            onWeekTap={(dateISO, newLeaf) => {
              buzz();
              if (!isObsidian) {
                setWebDailyModalDay(dateISO);
              }
              actions.onSelectWeekDay?.(dateISO, newLeaf);
            }}
          />
        </div>

        <div className="min-w-0 md:col-span-8 lg:col-span-5 lg:pt-4">
          <div className="min-w-0 md:hidden lg:block">
            <h2 className="font-pixel mb-2 hidden text-xs text-muted-foreground lg:block">
              Continue
            </h2>
            <Continue
              lesson={filteredState.lesson}
              today={today}
              onStep={(newLeaf) => {
                buzz();
                if (!isObsidian && filteredState.lesson.subjectId) {
                  openSubjectDeck(filteredState.lesson.subjectId, newLeaf);
                }
                actions.onStepContinue(newLeaf);
              }}
            />
          </div>

          <div className="hidden min-w-0 lg:mt-4 lg:block">
            <Queue
              state={filteredState}
              today={today}
              quizzes={quizzes}
              onToggle={(id) => {
                buzz();
                actions.onToggleTask(id);
              }}
              onSchedule={(id, dateISO) => {
                buzz();
                actions.onScheduleTask(id, dateISO);
              }}
              onOpenDeck={(subjectId) => openSubjectDeck(subjectId)}
              onOpenNote={actions.onOpenNote}
            />
          </div>
        </div>

        <div className="min-w-0 md:col-span-8 lg:col-span-12 space-y-3">
          <PeriodFilterBar
            value={activePeriod}
            years={periodOptions.years}
            semesters={periodOptions.semesters}
            onChange={handleChangePeriod}
          />
          <Decks
            decks={filteredState.decks}
            lessons={filteredState.lessons}
            tasks={filteredState.tasks}
            quizzes={quizzes}
            today={today}
            syncDeckColors={state.settings.syncDeckColors ?? true}
            onSelectDeck={(deckId, newLeaf) => openSubjectDeck(deckId, newLeaf)}
            onIcon={(id, icon) => {
              buzz();
              actions.onChangeIcon(id, icon);
            }}
            onResetFilter={() => handleChangePeriod(DEFAULT_HUB_PERIOD_FILTER)}
          />
        </div>

        <div className="min-w-0 md:col-span-5 lg:hidden">
          <Queue
            state={filteredState}
            today={today}
            quizzes={quizzes}
            onToggle={(id) => {
              buzz();
              actions.onToggleTask(id);
            }}
            onSchedule={(id, dateISO) => {
              buzz();
              actions.onScheduleTask(id, dateISO);
            }}
            onOpenDeck={(subjectId) => openSubjectDeck(subjectId)}
            onOpenNote={actions.onOpenNote}
          />
        </div>

        <div className="hidden min-w-0 md:col-span-3 md:block lg:hidden">
          <h2 className="font-pixel mb-2.5 text-xs text-muted-foreground">Continue</h2>
          <Continue
            lesson={filteredState.lesson}
            today={today}
            onStep={(newLeaf) => {
              buzz();
              if (!isObsidian && filteredState.lesson.subjectId) {
                openSubjectDeck(filteredState.lesson.subjectId, newLeaf);
              }
              actions.onStepContinue(newLeaf);
            }}
          />
        </div>
      </div>

      {state.settings.showDock !== false && (
        <Dock
          onNavigate={handleDockNavigate}
          dockIcons={state.dockIcons}
          sticky={isObsidian}
        />
      )}

      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        state={state}
        today={today}
        health={health}
        onChange={actions.onUpdateSettings}
        onResetOrReindex={actions.onResetOrReindex}
        onOpenExport={actions.onOpenExport}
      />

      <ModuleInventory
        open={modulesOpen}
        onOpenChange={setModulesOpen}
        state={state}
        today={today}
        quizzes={quizzes}
        isObsidian={isObsidian}
        onSave={(heroConfig, nextTheme) => {
          buzz();
          actions.onUpdateSettings({
            ...state.settings,
            heroConfig,
            ...(nextTheme ? { theme: nextTheme } : {}),
          });
        }}
      />
      {renderWebDailyModal()}
    </main>
  );
};
