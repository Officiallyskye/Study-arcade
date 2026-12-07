import React, { useMemo, useState } from 'react';
import { Badge } from '@/src/components/arcade/badge';
import { Decks } from '@/src/components/arcade/decks';
import { Continue, Dock, Queue } from '@/src/components/arcade/body';
import { ModuleInventory } from '@/src/components/arcade/ModuleInventory';
import { SettingsSheet } from '@/src/components/arcade/settings';
import { ArcadeState, buildQuizEvents, diffDays } from '@/src/lib/arcade';
import { getPageMarginClass, resolveHeroConfig } from '@/src/lib/hero-modules';
import { VaultBridgeActions, VaultHealthReport } from '@/src/lib/vault-bridge';

interface PocketArcadeDashboardProps {
  state: ArcadeState;
  today: string;
  actions: VaultBridgeActions;
  health?: VaultHealthReport;
}

export const PocketArcadeDashboard: React.FC<PocketArcadeDashboardProps> = ({
  state,
  today,
  actions,
  health,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(false);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);

  const buzz = () => {
    if (state.settings.haptics && typeof navigator !== 'undefined') {
      navigator.vibrate?.(12);
    }
  };

  const quizzes = useMemo(
    () => buildQuizEvents(state.decks, state.lessons, today),
    [state.decks, state.lessons, today],
  );

  const nextTask =
    state.tasks.find((t) => !t.done && t.due && diffDays(today, t.due) <= 0) ??
    state.tasks.find((t) => !t.done);

  const heroConfig = resolveHeroConfig(state.settings.heroConfig);
  const pageMarginClass = getPageMarginClass(heroConfig.pageMargin);

  return (
    <main
      className={`mx-auto w-full min-w-0 overflow-x-clip pb-36 pt-3 md:pt-4 lg:pt-5 transition-[max-width,padding] duration-150 ${pageMarginClass}`}
    >
      <div className="grid w-full min-w-0 gap-4 md:grid-cols-8 md:gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="min-w-0 md:col-span-8 lg:col-span-7">
          <Badge
            state={state}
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
              if (health?.mode !== 'obsidian' && state.lesson.subjectId) {
                setActiveDeckId(state.lesson.subjectId);
              }
              actions.onStepContinue(newLeaf);
            }}
            onReviewDeck={(subjectId) => setActiveDeckId(subjectId)}
            onOpenDeck={(subjectId) => setActiveDeckId(subjectId)}
            onOpenNote={actions.onOpenNote}
            onDockNavigate={actions.onDockNavigate}
            onWeekTap={(dateISO, newLeaf) => {
              buzz();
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
              lesson={state.lesson}
              today={today}
              onStep={(newLeaf) => {
                buzz();
                if (health?.mode !== 'obsidian' && state.lesson.subjectId) {
                  setActiveDeckId(state.lesson.subjectId);
                }
                actions.onStepContinue(newLeaf);
              }}
            />
          </div>

          <div className="hidden min-w-0 lg:mt-4 lg:block">
            <Queue
              state={state}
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
              onOpenDeck={(subjectId) => setActiveDeckId(subjectId)}
              onOpenNote={actions.onOpenNote}
            />
          </div>
        </div>

        <div className="min-w-0 md:col-span-8 lg:col-span-12">
          <Decks
            decks={state.decks}
            lessons={state.lessons}
            tasks={state.tasks}
            quizzes={quizzes}
            today={today}
            activeDeckId={activeDeckId}
            onSelectDeck={setActiveDeckId}
            onIcon={(id, icon) => {
              buzz();
              actions.onChangeIcon(id, icon);
            }}
            onToggleLesson={(lessonId) => {
              buzz();
              actions.onToggleLesson(lessonId);
            }}
            onSetConfidence={(lessonId, confidence) => {
              buzz();
              actions.onSetLessonConfidence?.(lessonId, confidence);
            }}
            onToggleTask={(taskId) => {
              buzz();
              actions.onToggleTask(taskId);
            }}
            onOpenNote={actions.onOpenNote}
          />
        </div>

        <div className="min-w-0 md:col-span-5 lg:hidden">
          <Queue
            state={state}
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
            onOpenDeck={(subjectId) => setActiveDeckId(subjectId)}
            onOpenNote={actions.onOpenNote}
          />
        </div>

        <div className="hidden min-w-0 md:col-span-3 md:block lg:hidden">
          <h2 className="font-pixel mb-2.5 text-xs text-muted-foreground">Continue</h2>
          <Continue
            lesson={state.lesson}
            today={today}
            onStep={(newLeaf) => {
              buzz();
              if (health?.mode !== 'obsidian' && state.lesson.subjectId) {
                setActiveDeckId(state.lesson.subjectId);
              }
              actions.onStepContinue(newLeaf);
            }}
          />
        </div>
      </div>

      <Dock onNavigate={actions.onDockNavigate} sticky={health?.mode === 'obsidian'} />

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
        isObsidian={health?.mode === 'obsidian'}
        onSave={(heroConfig, nextTheme) => {
          buzz();
          actions.onUpdateSettings({
            ...state.settings,
            heroConfig,
            ...(nextTheme ? { theme: nextTheme } : {}),
          });
        }}
      />
    </main>
  );
};
