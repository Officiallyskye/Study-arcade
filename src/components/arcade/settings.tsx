import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, Monitor, Moon, RefreshCw, Sun, X } from 'lucide-react';
import {
  ArcadeAnimationMode,
  ArcadeFontMode,
  ArcadeOutlineMode,
  ArcadeSettings,
  ArcadeState,
  ArcadeTheme,
  getUnplannedDeadlines,
} from '@/src/lib/arcade';
import { VaultHealthReport } from '@/src/lib/vault-bridge';

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: ArcadeState;
  today: string;
  health?: VaultHealthReport;
  onChange: (settings: ArcadeSettings) => void;
  onResetOrReindex: () => void;
  onOpenExport?: () => void;
}

const THEME_OPTIONS: Array<{ id: ArcadeTheme; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'auto', label: 'Auto', icon: Monitor },
];

const ANIMATION_OPTIONS: Array<{ id: ArcadeAnimationMode; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'lite', label: 'Lite' },
  { id: 'full', label: 'Full' },
];

const FONT_OPTIONS: Array<{ id: ArcadeFontMode; label: string }> = [
  { id: 'arcade', label: 'Arcade' },
  { id: 'system', label: 'System' },
];

const OUTLINE_OPTIONS: Array<{ id: ArcadeOutlineMode; label: string }> = [
  { id: 'full', label: 'Full' },
  { id: 'subtle', label: 'Subtle' },
  { id: 'none', label: 'None' },
];

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  onOpenChange,
  state,
  today,
  health,
  onChange,
  onResetOrReindex,
  onOpenExport,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const openTasks = state.tasks.filter((t) => !t.done).length;
  const unplannedCount = getUnplannedDeadlines(state.tasks, today, 5).length;
  const isObsidian = health?.mode === 'obsidian';
  const currentTheme: ArcadeTheme = state.settings.theme ?? (isObsidian ? 'auto' : 'light');
  const currentAnim: ArcadeAnimationMode = state.settings.animationMode ?? 'full';
  const currentFont: ArcadeFontMode = state.settings.fontMode ?? 'arcade';
  const currentOutline: ArcadeOutlineMode = state.settings.outlineMode ?? 'full';
  const syncDeckColors = state.settings.syncDeckColors !== false;
  const showDock = state.settings.showDock !== false;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          onClick={() => {
            setConfirmingReset(false);
            onOpenChange(false);
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 pb-8 shadow-[0_8px_0_0_var(--shadow-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-foreground">Settings</h2>
              <button
                type="button"
                onClick={() => {
                  setConfirmingReset(false);
                  onOpenChange(false);
                }}
                aria-label="Close settings"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-4">
              <span className="font-pixel text-[10px] text-muted-foreground">Appearance</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2 rounded-2xl border-2 border-line bg-paper p-1.5">
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = currentTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ ...state.settings, theme: opt.id })}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3.5">
              <span className="font-pixel text-[10px] text-muted-foreground">Animations</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2 rounded-2xl border-2 border-line bg-paper p-1.5">
                {ANIMATION_OPTIONS.map((opt) => {
                  const active = currentAnim === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ ...state.settings, animationMode: opt.id })}
                      className={`flex min-h-[38px] items-center justify-center rounded-xl border-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                          : 'border-transparent text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-3">
              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">Typography</span>
                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-2xl border-2 border-line bg-paper p-1">
                  {FONT_OPTIONS.map((opt) => {
                    const active = currentFont === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ ...state.settings, fontMode: opt.id })}
                        className={`flex min-h-[36px] items-center justify-center rounded-xl border-2 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="font-pixel text-[10px] text-muted-foreground">Outlines</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-2xl border-2 border-line bg-paper p-1">
                  {OUTLINE_OPTIONS.map((opt) => {
                    const active = currentOutline === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange({ ...state.settings, outlineMode: opt.id })}
                        className={`flex min-h-[36px] items-center justify-center rounded-xl border-2 px-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-outline bg-surface-card text-foreground shadow-[0_2px_0_0_var(--shadow-ink)]'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <label className="mt-3.5 block">
              <span className="font-pixel text-[10px] text-muted-foreground">Player number</span>
              <input
                value={state.settings.player}
                maxLength={3}
                inputMode="numeric"
                onChange={(e) =>
                  onChange({
                    ...state.settings,
                    player: e.target.value.replace(/\D/g, ''),
                  })
                }
                className="mt-1.5 h-11 w-full rounded-2xl border-2 border-line bg-paper px-4 font-display text-lg font-semibold text-foreground focus:border-outline focus:outline-none"
              />
            </label>

            <div className="mt-3.5 space-y-2">
              <div className="flex min-h-12 items-center justify-between rounded-2xl border-2 border-line bg-paper px-4">
                <span className="text-sm font-medium text-foreground">Sync deck colors</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={syncDeckColors}
                  onClick={() =>
                    onChange({ ...state.settings, syncDeckColors: !syncDeckColors })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-outline transition-colors cursor-pointer ${
                    syncDeckColors ? 'bg-teal' : 'bg-line'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-surface-card border border-outline transition-transform ${
                      syncDeckColors ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="flex min-h-12 items-center justify-between rounded-2xl border-2 border-line bg-paper px-4">
                <span className="text-sm font-medium text-foreground">Show bottom dock</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showDock}
                  onClick={() => onChange({ ...state.settings, showDock: !showDock })}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-outline transition-colors cursor-pointer ${
                    showDock ? 'bg-teal' : 'bg-line'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-surface-card border border-outline transition-transform ${
                      showDock ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="flex min-h-12 items-center justify-between rounded-2xl border-2 border-line bg-paper px-4">
                <span className="text-sm font-medium text-foreground">Vibrate on tap</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.settings.haptics}
                  onClick={() =>
                    onChange({ ...state.settings, haptics: !state.settings.haptics })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-outline transition-colors cursor-pointer ${
                    state.settings.haptics ? 'bg-terra' : 'bg-line'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-surface-card border border-outline transition-transform ${
                      state.settings.haptics ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border-2 border-line bg-paper p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[10px] text-muted-foreground">Vault Index</span>
                {health && (
                  <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                    {health.indexDurationMs} ms
                  </span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-surface-card p-2 border border-line">
                  <p className="font-display text-lg font-bold text-foreground tabular-nums">
                    {health?.subjectCount ?? state.decks.length}
                  </p>
                  <span className="text-[11px] text-muted-foreground">Decks</span>
                </div>
                <div className="rounded-xl bg-surface-card p-2 border border-line">
                  <p className="font-display text-lg font-bold text-foreground tabular-nums">
                    {openTasks}
                  </p>
                  <span className="text-[11px] text-muted-foreground">Open tasks</span>
                </div>
                <div className="rounded-xl bg-surface-card p-2 border border-line">
                  <p className="font-display text-lg font-bold text-terra-deep tabular-nums">
                    {unplannedCount}
                  </p>
                  <span className="text-[11px] text-muted-foreground">Unplanned</span>
                </div>
              </div>

              {health && isObsidian && (
                <div className="mt-2.5 space-y-1 text-xs text-muted-foreground">
                  <p>
                    Plugins:{' '}
                    {[
                      health.integrations.tasksPlugin ? 'Tasks API' : null,
                      health.integrations.dataviewPlugin ? 'Dataview' : null,
                      health.integrations.notebookNavigator ? 'Notebook Navigator' : null,
                      health.integrations.iconize ? 'Iconize' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Core Metadata Cache'}
                  </p>
                  {health.unmappedTaskCount > 0 && (
                    <p className="text-terra-deep font-medium">
                      {health.unmappedTaskCount} tasks without matching #task_tag
                    </p>
                  )}
                  {health.missingProperties.length > 0 && (
                    <p className="text-terra-deep font-medium">
                      Missing properties: {health.missingProperties.slice(0, 3).join(', ')}
                    </p>
                  )}
                </div>
              )}
            </div>

            {onOpenExport && (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onOpenExport();
                }}
                className="keycap mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-outline bg-teal font-display text-base font-semibold text-white cursor-pointer"
              >
                <Download className="h-4.5 w-4.5" />
                <span>Export for Obsidian</span>
              </button>
            )}

            {isObsidian ? (
              <button
                type="button"
                onClick={() => {
                  onResetOrReindex();
                  onOpenChange(false);
                }}
                className="press mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-outline bg-paper font-display text-base font-semibold text-foreground cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Refresh vault index</span>
              </button>
            ) : !confirmingReset ? (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="press mt-3 h-12 w-full rounded-full border-2 border-terra font-display text-lg font-semibold text-terra-deep cursor-pointer"
              >
                Reset progress
              </button>
            ) : (
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="press h-12 flex-1 rounded-full border-2 border-line bg-paper font-display text-base font-semibold text-foreground cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetOrReindex();
                    setConfirmingReset(false);
                    onOpenChange(false);
                  }}
                  className="press h-12 flex-1 rounded-full border-2 border-outline bg-terra font-display text-base font-semibold text-white cursor-pointer"
                >
                  Confirm reset
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
