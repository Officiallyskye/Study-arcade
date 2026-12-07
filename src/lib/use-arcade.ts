import { useCallback, useSyncExternalStore } from 'react';
import { ArcadeState, createInitialState, iso } from './arcade';
import { resolveHeroConfig } from './hero-modules';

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
      cachedState = {
        ...fallback,
        ...parsed,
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
