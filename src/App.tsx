import { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ObsidianExportSheet } from '@/src/components/arcade/ObsidianExportSheet';
import { PocketArcadeDashboard } from '@/src/components/arcade/PocketArcadeDashboard';
import {
  addProjectItem,
  addTaskItem,
  bulkScheduleTasks,
  completeTask,
  getAppearanceRootClasses,
  iso,
  scheduleTask,
  setLessonConfidence,
  toggleLessonStatus,
  updateProjectItem,
  updateTaskItemMeta,
} from '@/src/lib/arcade';
import { useArcade } from '@/src/lib/use-arcade';
import { VaultBridgeActions, VaultHealthReport } from '@/src/lib/vault-bridge';
import {
  applyHobbyEntryPatch,
  createInitialHobbyEntries,
  stepHobbyEntryProgress,
} from '@/src/lib/hobby-hub';
import {
  addBudgetEntryToList,
  createInitialBudgetEntries,
  deleteBudgetEntryFromList,
  updateBudgetEntryInList,
} from '@/src/lib/budget-hub';
import {
  DEFAULT_DAILY_CHECKIN,
  DailyCheckIn,
  createInitialWebDailyCheckIns,
} from '@/src/lib/daily-note';

export default function App() {
  const { state, update, reset } = useArcade();
  const [exportOpen, setExportOpen] = useState(false);

  const theme = state.settings.theme ?? 'light';
  const animationMode = state.settings.animationMode ?? 'full';
  const fontMode = state.settings.fontMode ?? 'arcade';
  const outlineMode = state.settings.outlineMode ?? 'full';

  useEffect(() => {
    const apply = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const isDark = theme === 'dark' || (theme === 'auto' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
    };

    apply();

    if (theme === 'auto' && typeof window !== 'undefined' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', apply);
      return () => mql.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('pa-anim-none', animationMode === 'none');
    root.classList.toggle('pa-anim-lite', animationMode === 'lite');
    root.classList.toggle('pa-font-system', fontMode === 'system');
    root.classList.toggle('pa-outline-subtle', outlineMode === 'subtle');
    root.classList.toggle('pa-outline-none', outlineMode === 'none');
  }, [animationMode, fontMode, outlineMode]);

  const today = iso(new Date());

  const webHealth: VaultHealthReport = {
    mode: 'web',
    indexDurationMs: 1,
    subjectCount: state.decks.length,
    lessonCount: state.lessons.length,
    taskCount: state.tasks.length,
    unmappedTaskCount: state.tasks.filter((t) => !t.subjectId).length,
    missingProperties: [],
    errors: [],
    integrations: {
      tasksPlugin: true,
      dataviewPlugin: true,
      notebookNavigator: true,
      iconize: true,
    },
  };

  const actions: VaultBridgeActions = {
    onToggleTask: (id) => update((s) => completeTask(s, id, today)),
    onScheduleTask: (id, dateISO) => update((s) => scheduleTask(s, id, dateISO)),
    onCreateTask: (payload) => update((s) => addTaskItem(s, payload)),
    onUpdateTask: (taskId, patch) => update((s) => updateTaskItemMeta(s, taskId, patch, today)),
    onBulkScheduleTasks: (taskIds, dateISO) =>
      update((s) => bulkScheduleTasks(s, taskIds, dateISO)),
    onCreateProject: (payload) => update((s) => addProjectItem(s, payload, today)),
    onUpdateProject: (projectId, patch) =>
      update((s) => {
        const proj = s.projects?.find((p) => p.id === projectId || p.path === projectId);
        return updateProjectItem(
          s,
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
        );
      }),
    onAddProjectSubtask: (projectId, title) =>
      update((s) => {
        const proj = s.projects?.find((p) => p.id === projectId || p.path === projectId);
        if (!proj) return s;
        const next = addTaskItem(s, {
          title,
          subjectId: proj.subjectId,
          project: proj.name,
          path: proj.path,
        });
        return updateProjectItem(next, projectId, {}, today);
      }),
    onCreateHobbyEntry: (payload) =>
      update((s) => {
        const list =
          s.hobbyEntries && s.hobbyEntries.length > 0
            ? s.hobbyEntries
            : createInitialHobbyEntries(today);
        const id = `hobby-${Date.now()}`;
        const safeTitle = payload.title.trim().replace(/[\\/:*?"<>|]/g, '-');
        const nextEntry = {
          id,
          notePath: `03 - Hobby/${safeTitle}.md`,
          title: payload.title.trim(),
          category: payload.category,
          status: payload.status,
          rating: payload.rating ?? 0,
          cover: payload.cover,
          genres: payload.genres ?? [],
          tags: ['hobby', payload.category],
          dateAdded: today,
          dateStarted:
            payload.status === 'ongoing' || payload.status === 'completed' ? today : undefined,
          dateFinished: payload.status === 'completed' ? today : undefined,
          updatedISO: `${today}T18:00:00`,
          notes: payload.notes,
          progressCurrent: payload.progressCurrent,
          progressTotal: payload.progressTotal,
          progressUnit: payload.progressUnit,
          platform: payload.platform,
          mediaKind: payload.mediaKind,
          season: payload.season,
          runtime: payload.runtime,
          releaseYear: payload.releaseYear,
          author: payload.author,
          volume: payload.volume,
          artist: payload.artist,
          album: payload.album,
          musicFormat: payload.musicFormat,
          subCategory: payload.subCategory,
        };
        return { ...s, hobbyEntries: [nextEntry, ...list] };
      }),
    onPatchHobbyEntry: (entryId, patch) =>
      update((s) => {
        const list =
          s.hobbyEntries && s.hobbyEntries.length > 0
            ? s.hobbyEntries
            : createInitialHobbyEntries(today);
        return {
          ...s,
          hobbyEntries: list.map((e) =>
            e.id === entryId ? applyHobbyEntryPatch(e, patch, today) : e,
          ),
        };
      }),
    onStepHobbyProgress: (entryId, delta) =>
      update((s) => {
        const list =
          s.hobbyEntries && s.hobbyEntries.length > 0
            ? s.hobbyEntries
            : createInitialHobbyEntries(today);
        return {
          ...s,
          hobbyEntries: list.map((e) =>
            e.id === entryId ? stepHobbyEntryProgress(e, delta, today) : e,
          ),
        };
      }),
    onCreateBudgetEntry: (payload) =>
      update((s) => {
        const list =
          s.budgetEntries && s.budgetEntries.length > 0
            ? s.budgetEntries
            : createInitialBudgetEntries(today);
        const folder = s.settings.budgetHub?.dailyFolder ?? '02 - Personal/Daily';
        return {
          ...s,
          budgetEntries: addBudgetEntryToList(list, payload, folder),
        };
      }),
    onUpdateBudgetEntry: (entryId, patch) =>
      update((s) => {
        const list =
          s.budgetEntries && s.budgetEntries.length > 0
            ? s.budgetEntries
            : createInitialBudgetEntries(today);
        return {
          ...s,
          budgetEntries: updateBudgetEntryInList(list, entryId, patch),
        };
      }),
    onDeleteBudgetEntry: (entryId) =>
      update((s) => {
        const list =
          s.budgetEntries && s.budgetEntries.length > 0
            ? s.budgetEntries
            : createInitialBudgetEntries(today);
        return {
          ...s,
          budgetEntries: deleteBudgetEntryFromList(list, entryId),
        };
      }),
    onUpdateDailyCheckIn: (dayISO, key, value) =>
      update((s) => {
        const existingMap =
          s.dailyCheckIns && Object.keys(s.dailyCheckIns).length > 0
            ? s.dailyCheckIns
            : createInitialWebDailyCheckIns(today);
        const cur: DailyCheckIn = existingMap[dayISO] ?? { ...DEFAULT_DAILY_CHECKIN };
        const next: DailyCheckIn = { ...cur, custom: { ...(cur.custom ?? {}) } };
        if (key === 'day_type') next.dayType = value ? String(value) : '';
        else if (key === 'mood') next.mood = value ? String(value) : '';
        else if (key === 'energy') next.energy = value ? String(value) : '';
        else if (key === 'weather') next.weather = value ? String(value) : '';
        else if (key === 'location') next.location = value ? String(value) : '';
        else if (key === 'event') next.event = value ? String(value) : '';
        else if (key === 'sleep_hours') {
          next.sleepHours =
            value === null || value === '' ? null : Number.isFinite(Number(value)) ? Number(value) : null;
        } else if (key === 'image') next.image = value ? String(value) : undefined;
        else if (key === 'highlight') next.highlight = value ? String(value) : '';
        else if (key === 'journal') next.journal = value ? String(value) : '';
        else next.custom![key] = value;

        const weekDaysActive = s.weekDaysActive.includes(dayISO)
          ? s.weekDaysActive
          : [...s.weekDaysActive, dayISO];
        return {
          ...s,
          weekDaysActive,
          dailyCheckIns: {
            ...existingMap,
            [dayISO]: next,
          },
        };
      }),
    onToggleLesson: (lessonId, nextStatus) =>
      update((s) => toggleLessonStatus(s, lessonId, today, nextStatus)),
    onSetLessonConfidence: (lessonId, confidence) =>
      update((s) => setLessonConfidence(s, lessonId, confidence)),
    onChangeLessonIcon: (lessonId, icon) =>
      update((s) => ({
        ...s,
        lessons: s.lessons.map((l) => (l.id === lessonId ? { ...l, icon } : l)),
      })),
    onCreateLesson: async (subjectId, payload) => {
      const id = `${subjectId}-l-${Date.now()}`;
      update((s) => {
        const deck = s.decks.find((d) => d.id === subjectId);
        const folder = deck?.lessonFolder ?? `01 - BS Nursing/Lessons/1/${deck?.code ?? subjectId}`;
        const safeTopic = payload.topic.replace(/[\\/:*?"<>|]/g, '-');
        return {
          ...s,
          lessons: [
            ...s.lessons,
            {
              id,
              subjectId,
              unit: payload.unit,
              subUnit: payload.subUnit,
              topic: payload.topic,
              status: 'not-started',
              confidenceFormat: 'number',
              lastEditedISO: `${today}T12:00:00`,
              notePath: `${folder}/Unit ${payload.unit}.${payload.subUnit} - ${safeTopic}.md`,
            },
          ],
        };
      });
      return null;
    },
    onSaveQuiz: (payload) => {
      const nextSet = new Set(payload.lessonIds);
      const prevSet = new Set(payload.previousLessonIds);
      update((s) => ({
        ...s,
        lessons: s.lessons.map((l) => {
          if (nextSet.has(l.id)) {
            return {
              ...l,
              quizDate: payload.quizDate ?? undefined,
              quizRaw: undefined,
              quizName: payload.quizName ?? undefined,
              quizScore: payload.quizScore ?? undefined,
              quizTotal: payload.quizTotal ?? undefined,
              quizDone: payload.quizDone,
              quizPointers: payload.quizPointers ?? undefined,
            };
          }
          if (prevSet.has(l.id)) {
            return {
              ...l,
              quizDate: undefined,
              quizRaw: undefined,
              quizName: undefined,
              quizScore: undefined,
              quizTotal: undefined,
              quizDone: null,
              quizPointers: undefined,
            };
          }
          return l;
        }),
      }));
    },
    onUpdateDeckMeta: (deckId, patch) =>
      update((s) => ({
        ...s,
        decks: s.decks.map((d) => (d.id === deckId ? { ...d, ...patch } : d)),
      })),
    onChangeIcon: (id, icon) =>
      update((s) => ({
        ...s,
        decks: s.decks.map((d) => (d.id === id ? { ...d, icon } : d)),
      })),
    onStepContinue: () =>
      update((s) => ({
        ...s,
        lesson: {
          ...s.lesson,
          step: s.lesson.step >= s.lesson.total ? 1 : s.lesson.step + 1,
        },
      })),
    onSelectWeekDay: (dateISO) => {
      if (dateISO > today) return;
      update((s) => {
        const existing = s.dailyNotesExisting ?? [];
        const active = s.weekDaysActive ?? [];
        return {
          ...s,
          dailyNotesExisting: existing.includes(dateISO) ? existing : [...existing, dateISO],
          weekDaysActive: active.includes(dateISO) ? active : [...active, dateISO],
        };
      });
    },
    onUpdateSettings: (st) => update((s) => ({ ...s, settings: st })),
    onResetOrReindex: reset,
    onOpenExport: () => setExportOpen(true),
  };

  const appearanceClasses = getAppearanceRootClasses({
    animationMode,
    fontMode,
    outlineMode,
  });

  return (
    <MotionConfig reducedMotion={animationMode === 'none' ? 'always' : 'user'}>
      <div className={appearanceClasses}>
        <PocketArcadeDashboard
          state={state}
          today={today}
          actions={actions}
          health={webHealth}
        />

        <ObsidianExportSheet
          open={exportOpen}
          onOpenChange={setExportOpen}
          state={state}
        />
      </div>
    </MotionConfig>
  );
}
