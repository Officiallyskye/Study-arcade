import { useCallback, useSyncExternalStore } from 'react';
import { ArcadeState, createInitialState, iso } from './arcade';
import { resolveHeroConfig } from './hero-modules';
import { normalizeProjectStatus, normalizeTaskPriority } from './tasks-hub';

const STORAGE_KEY = 'pocket-arcade-obsidian-v1';
const listeners = new Set<() => void>();
let cachedState: ArcadeState | null = null;
const serverSnapshot = createInitialState(iso(new Date()));

function readState(): ArcadeState {
  if (cachedState) return cachedState;
  const today = iso(new Date());
  const fallback = createInitialState(today);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedState = fallback;
    } else {
      const parsed = JSON.parse(raw) as Partial<ArcadeState>;
      const mergedSettings = { ...fallback.settings, ...(parsed.settings ?? {}) };
      if (mergedSettings.heroConfig) {
        mergedSettings.heroConfig = resolveHeroConfig(mergedSettings.heroConfig);
      }
      const rawProjects =
        Array.isArray(parsed.projects) && parsed.projects.length > 0
          ? parsed.projects
          : fallback.projects ?? [];
      const normalizedProjects = rawProjects.map((p) => ({
        ...p,
        status: normalizeProjectStatus((p as { status?: unknown }).status),
        priority: normalizeTaskPriority((p as { priority?: unknown }).priority),
      }));
      const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks;
      const normalizedTasks = rawTasks.map((t) => ({
        ...t,
        priority: normalizeTaskPriority((t as { priority?: unknown }).priority),
      }));
      cachedState = {
        ...fallback,
        ...parsed,
        tasks: normalizedTasks,
        projects: normalizedProjects,
        hobbyEntries:
          Array.isArray(parsed.hobbyEntries) && parsed.hobbyEntries.length > 0
            ? parsed.hobbyEntries
            : fallback.hobbyEntries,
        budgetEntries:
          Array.isArray(parsed.budgetEntries) && parsed.budgetEntries.length > 0
            ? parsed.budgetEntries
            : fallback.budgetEntries,
        dailyCheckIns:
          parsed.dailyCheckIns && typeof parsed.dailyCheckIns === 'object'
            ? parsed.dailyCheckIns
            : fallback.dailyCheckIns,
        settings: mergedSettings,
      };
    }
  } catch {
    cachedState = fallback;
  }
  return cachedState;
}

export function useArcade() {
  const state = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readState,
    () => serverSnapshot,
  );

  const update = useCallback((updater: (prev: ArcadeState) => ArcadeState) => {
    cachedState = updater(readState());
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedState));
    } catch {
      // Ignore storage quota errors
    }
    listeners.forEach((l) => l());
  }, []);

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    cachedState = null;
    listeners.forEach((l) => l());
  }, []);

  return { state, update, reset };
}
