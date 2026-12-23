import React, { useCallback, useEffect, useState } from 'react';
import { App, TFile } from 'obsidian';
import { MotionConfig } from 'motion/react';
import { Dock } from '@/src/components/arcade/body';
import { HobbyNoteView } from '@/src/components/arcade/HobbyNoteView';
import { getAppearanceRootClasses, iso } from '@/src/lib/arcade';
import { PageMarginPreset, normalizePageMargin } from '@/src/lib/hero-modules';
import { VaultImageCandidate } from '@/src/lib/subject-note';
import {
  DEFAULT_HOBBY_HUB_SETTINGS,
  HobbyEntry,
  HobbyEntryPatch,
  HobbyHubNoteSettings,
  NewHobbyEntryPayload,
  applyHobbyEntryPatch,
  normalizeHobbyHubSettings,
  stepHobbyEntryProgress,
} from '@/src/lib/hobby-hub';
import { HubPluginSettings } from './types';
import { indexHobbyEntries, resolveDockIconsForSettings } from './vault-index';
import {
  createHobbyEntryInVault,
  openNoteInVault,
  openOrCreateBudgetNoteInVault,
  openOrCreateHobbyNoteInVault,
  openOrCreateTasksNoteInVault,
  patchHobbyEntryInVault,
  updateHobbyHubNotePropsInVault,
} from './vault-actions';

interface HobbyHubHostProps {
  app: App;
  sourcePath: string;
  getSettings: () => HubPluginSettings;
  saveSettings: (next: Partial<HubPluginSettings>) => Promise<void>;
  subscribeRefresh: (cb: () => void) => () => void;
}

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif', 'bmp']);

export const HobbyHubHost: React.FC<HobbyHubHostProps> = ({
  app,
  sourcePath,
  getSettings,
  saveSettings,
  subscribeRefresh,
}) => {
  const today = iso(new Date());
  const [entries, setEntries] = useState<HobbyEntry[]>([]);
  const [dockIcons, setDockIcons] = useState<Record<string, string>>({});
  const [noteSettings, setNoteSettings] = useState<HobbyHubNoteSettings>(
    DEFAULT_HOBBY_HUB_SETTINGS,
  );
  const [obsidianDark, setObsidianDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.body.classList.contains('theme-dark') : false,
  );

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

  const loadHobbyVault = useCallback(async () => {
    const curSettings = getSettings();
    const [indexed, resolvedDock] = await Promise.all([
      indexHobbyEntries(app, curSettings),
      resolveDockIconsForSettings(app, curSettings),
    ]);
    setEntries(indexed);
    setDockIcons(resolvedDock);

    const file = app.vault.getAbstractFileByPath(sourcePath);
    if (file instanceof TFile) {
      const fm = app.metadataCache.getFileCache(file)?.frontmatter;
      setNoteSettings(normalizeHobbyHubSettings(fm));
    }
  }, [app, getSettings, sourcePath]);

  useEffect(() => {
    void loadHobbyVault();
    return subscribeRefresh(() => {
      void loadHobbyVault();
    });
  }, [loadHobbyVault, subscribeRefresh]);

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

  const handleSearchVaultImages = useCallback(
    (query: string): VaultImageCandidate[] => {
      const q = query.trim().toLowerCase();
      return app.vault
        .getFiles()
        .filter((f) => IMAGE_EXTENSIONS.has(f.extension.toLowerCase()))
        .filter((f) => !q || f.path.toLowerCase().includes(q) || f.basename.toLowerCase().includes(q))
        .slice(0, 32)
        .map((f) => ({
          path: f.path,
          basename: f.basename,
          extension: f.extension,
          folderLabel: f.parent?.path ?? '',
          previewUrl: app.vault.getResourcePath(f),
        }));
    },
    [app],
  );

  const handleResolveAssetUrl = useCallback(
    (raw: string): string | undefined => {
      const trimmed = raw.trim();
      if (!trimmed) return undefined;
      if (/^https?:\/\//i.test(trimmed)) return trimmed;
      const linkMatch = trimmed.match(/\[\[([^\]|]+)/);
      const linkTarget = (linkMatch ? linkMatch[1] : trimmed).trim();
      const dest = app.metadataCache.getFirstLinkpathDest(linkTarget, sourcePath);
      return dest instanceof TFile ? app.vault.getResourcePath(dest) : undefined;
    },
    [app, sourcePath],
  );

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
        <HobbyNoteView
          entries={entries}
          today={today}
          noteSettings={noteSettings}
          isObsidian
          pageMargin={pageMargin}
          onChangePageMargin={(nextMargin: PageMarginPreset) => {
            void saveSettings({ subjectPageMargin: nextMargin });
          }}
          onUpdateNoteSettings={(patch) => {
            setNoteSettings((prev) => ({ ...prev, ...patch }));
            void updateHobbyHubNotePropsInVault(app, sourcePath, patch);
          }}
          onPatchEntry={async (entryId, patch: HobbyEntryPatch) => {
            const target = entries.find((e) => e.id === entryId);
            if (!target) return;
            setEntries((prev) =>
              prev.map((e) =>
                e.id === entryId
                  ? {
                      ...applyHobbyEntryPatch(e, patch, today),
                      coverUrl:
                        patch.cover !== undefined
                          ? handleResolveAssetUrl(patch.cover)
                          : e.coverUrl,
                    }
                  : e,
              ),
            );
            await patchHobbyEntryInVault(app, target, patch, today);
          }}
          onStepProgress={async (entryId, delta) => {
            const target = entries.find((e) => e.id === entryId);
            if (!target) return;
            const next = stepHobbyEntryProgress(target, delta, today);
            setEntries((prev) => prev.map((e) => (e.id === entryId ? next : e)));
            await patchHobbyEntryInVault(
              app,
              target,
              {
                progressCurrent: next.progressCurrent ?? null,
                status: next.status,
                dateStarted: next.dateStarted,
                dateFinished: next.dateFinished,
              },
              today,
            );
          }}
          onCreateEntry={async (payload: NewHobbyEntryPayload) => {
            const targetFolder = curSettings.hobbyFolders?.[0] || '03 - Hobby';
            const tplPath = curSettings.hobbyTemplate || 'Templates/Hobby Template.md';
            await createHobbyEntryInVault(app, targetFolder, tplPath, payload, today);
            await loadHobbyVault();
          }}
          onOpenNote={(notePath, newLeaf) => {
            void openNoteInVault(app, notePath, newLeaf);
          }}
          onSearchVaultImages={handleSearchVaultImages}
          onResolveAssetUrl={handleResolveAssetUrl}
          onBackToHub={() => handleDockNavigate('nursing')}
        />
        {curSettings.showDock !== false && (
          <Dock
            sticky
            activeAppId="hobby"
            dockIcons={dockIcons}
            onNavigate={handleDockNavigate}
          />
        )}
      </div>
    </MotionConfig>
  );
};
