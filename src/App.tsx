import { useEffect, useState } from 'react';
import { ObsidianExportSheet } from '@/src/components/arcade/ObsidianExportSheet';
import { PocketArcadeDashboard } from '@/src/components/arcade/PocketArcadeDashboard';
import {
  completeTask,
  iso,
  scheduleTask,
  setLessonConfidence,
  toggleLessonStatus,
} from '@/src/lib/arcade';
import { useArcade } from '@/src/lib/use-arcade';
import { VaultBridgeActions, VaultHealthReport } from '@/src/lib/vault-bridge';

export default function App() {
  const { state, update, reset } = useArcade();
  const [exportOpen, setExportOpen] = useState(false);

  const theme = state.settings.theme ?? 'light';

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
    onToggleLesson: (lessonId) => update((s) => toggleLessonStatus(s, lessonId, today)),
    onSetLessonConfidence: (lessonId, confidence) =>
      update((s) => setLessonConfidence(s, lessonId, confidence)),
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

  return (
    <>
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
    </>
  );
}
