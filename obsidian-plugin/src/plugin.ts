import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import {
  App,
  ItemView,
  MarkdownRenderChild,
  Plugin,
  PluginSettingTab,
  Setting,
  WorkspaceLeaf,
} from 'obsidian';
import { PocketArcadeHost } from './PocketArcadeHost';
import { DEFAULT_HUB_SETTINGS, HubPluginSettings } from './types';

export const VIEW_TYPE_POCKET_ARCADE = 'pocket-arcade-home';

class HubBlockChild extends MarkdownRenderChild {
  private root: Root | null = null;
  private plugin: PocketArcadePlugin;

  constructor(containerEl: HTMLElement, plugin: PocketArcadePlugin) {
    super(containerEl);
    this.plugin = plugin;
  }

  onload(): void {
    this.containerEl.empty();
    const hostEl = this.containerEl.createDiv({ cls: 'pa-embed-host' });
    this.root = createRoot(hostEl);
    this.root.render(
      React.createElement(PocketArcadeHost, {
        app: this.plugin.app,
        getSettings: () => this.plugin.settings,
        saveSettings: (next) => this.plugin.updateSettings(next),
        subscribeRefresh: (cb) => this.plugin.subscribeRefresh(cb),
      }),
    );
  }

  onunload(): void {
    this.root?.unmount();
    this.root = null;
  }
}

class PocketArcadeView extends ItemView {
  private root: Root | null = null;
  private plugin: PocketArcadePlugin;

  constructor(leaf: WorkspaceLeaf, plugin: PocketArcadePlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_POCKET_ARCADE;
  }

  getDisplayText(): string {
    return 'Pocket Arcade · Home';
  }

  getIcon(): string {
    return 'gamepad-2';
  }

  async onOpen(): Promise<void> {
    const container = this.contentEl;
    container.empty();
    container.addClass('pa-view-content');
    const hostEl = container.createDiv({ cls: 'pa-view-host' });
    this.root = createRoot(hostEl);
    this.root.render(
      React.createElement(PocketArcadeHost, {
        app: this.plugin.app,
        getSettings: () => this.plugin.settings,
        saveSettings: (next) => this.plugin.updateSettings(next),
        subscribeRefresh: (cb) => this.plugin.subscribeRefresh(cb),
      }),
    );
  }

  async onClose(): Promise<void> {
    this.root?.unmount();
    this.root = null;
  }
}

class PocketArcadeSettingTab extends PluginSettingTab {
  plugin: PocketArcadePlugin;

  constructor(app: App, plugin: PocketArcadePlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Pocket Arcade · Hub Settings' });

    new Setting(containerEl)
      .setName('Appearance')
      .setDesc('Match Obsidian theme automatically or force Light / Dark mode.')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('auto', 'Auto (match Obsidian)')
          .addOption('light', 'Light')
          .addOption('dark', 'Dark')
          .setValue(this.plugin.settings.theme ?? 'auto')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              theme: val === 'light' || val === 'dark' ? val : 'auto',
            });
          }),
      );

    new Setting(containerEl)
      .setName('Player number')
      .setDesc('Badge ID shown on the player lanyard card.')
      .addText((text) =>
        text
          .setValue(this.plugin.settings.player)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ player: val.replace(/\D/g, '').slice(0, 3) || '01' });
          }),
      );

    new Setting(containerEl)
      .setName('Subject folders')
      .setDesc('Comma-separated folders containing type: subject notes.')
      .addText((text) =>
        text
          .setValue(this.plugin.settings.subjectFolders.join(', '))
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              subjectFolders: val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }),
      );

    new Setting(containerEl)
      .setName('Lesson folders')
      .setDesc('Comma-separated folders containing type: lesson notes.')
      .addText((text) =>
        text
          .setValue(this.plugin.settings.lessonFolders.join(', '))
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              lessonFolders: val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }),
      );

    new Setting(containerEl)
      .setName('Task folders')
      .setDesc('Comma-separated folders scanned for Tasks emoji items.')
      .addText((text) =>
        text
          .setValue(this.plugin.settings.taskFolders.join(', '))
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              taskFolders: val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }),
      );

    new Setting(containerEl)
      .setName('Daily notes folder')
      .setDesc('Folder containing YYYY-MM-DD.md daily notes for the hero week strip.')
      .addText((text) =>
        text
          .setPlaceholder('02 - Personal/Daily')
          .setValue(this.plugin.settings.dailyNotesFolder ?? '02 - Personal/Daily')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              dailyNotesFolder: val.trim() || '02 - Personal/Daily',
            });
          }),
      );

    new Setting(containerEl)
      .setName('Dataview plugin enrichment')
      .setDesc('Also query Dataview when installed to catch custom task sources.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.useDataviewFallback)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ useDataviewFallback: val });
          }),
      );

    new Setting(containerEl)
      .setName('Read Notebook Navigator icons')
      .setDesc('Use Notebook Navigator note/folder icons on deck cards when present.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.readNotebookNavigatorIcons)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ readNotebookNavigatorIcons: val });
          }),
      );

    new Setting(containerEl)
      .setName('Read Iconize icons')
      .setDesc('Normalize Iconize folder/note icons onto matching Lucide icons.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.readIconizeIcons)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ readIconizeIcons: val });
          }),
      );

    new Setting(containerEl)
      .setName('Replace empty New Tab')
      .setDesc('Automatically open Pocket Arcade · Home in newly opened empty tabs.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.replaceNewTab)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ replaceNewTab: val });
          }),
      );
  }
}

export default class PocketArcadePlugin extends Plugin {
  settings: HubPluginSettings = { ...DEFAULT_HUB_SETTINGS };
  private listeners = new Set<() => void>();
  private refreshTimer: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(
      VIEW_TYPE_POCKET_ARCADE,
      (leaf) => new PocketArcadeView(leaf, this),
    );

    this.registerMarkdownCodeBlockProcessor('hub', (_source, el, ctx) => {
      ctx.addChild(new HubBlockChild(el, this));
    });

    this.addRibbonIcon('gamepad-2', 'Open Pocket Arcade · Home', () => {
      void this.activateView();
    });

    this.addCommand({
      id: 'open-pocket-arcade-home',
      name: 'Open Pocket Arcade · Home',
      callback: () => {
        void this.activateView();
      },
    });

    this.addSettingTab(new PocketArcadeSettingTab(this.app, this));

    this.registerEvent(
      this.app.metadataCache.on('resolved', () => {
        this.scheduleRefresh();
      }),
    );

    this.registerEvent(
      this.app.vault.on('modify', () => {
        this.scheduleRefresh();
      }),
    );

    this.registerEvent(
      this.app.vault.on('create', () => {
        this.scheduleRefresh();
      }),
    );

    this.registerEvent(
      this.app.vault.on('delete', () => {
        this.scheduleRefresh();
      }),
    );

    this.registerEvent(
      this.app.workspace.on('active-leaf-change', (leaf) => {
        if (!this.settings.replaceNewTab || !leaf) return;
        if (leaf.view.getViewType() === 'empty') {
          void leaf.setViewState({ type: VIEW_TYPE_POCKET_ARCADE, active: true });
        }
      }),
    );
  }

  onunload(): void {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.listeners.clear();
  }

  async activateView(): Promise<void> {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE_POCKET_ARCADE)[0];
    if (!leaf) {
      leaf = workspace.getLeaf(false);
      await leaf.setViewState({ type: VIEW_TYPE_POCKET_ARCADE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  subscribeRefresh(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      this.listeners.forEach((cb) => cb());
    }, 350);
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<HubPluginSettings> | null;
    this.settings = {
      ...DEFAULT_HUB_SETTINGS,
      ...(saved ?? {}),
      dockLinks: {
        ...DEFAULT_HUB_SETTINGS.dockLinks,
        ...(saved?.dockLinks ?? {}),
      },
    };
  }

  async updateSettings(next: Partial<HubPluginSettings>): Promise<void> {
    this.settings = {
      ...this.settings,
      ...next,
      heroConfig: next.heroConfig !== undefined ? next.heroConfig : this.settings.heroConfig,
      dockLinks: {
        ...this.settings.dockLinks,
        ...(next.dockLinks ?? {}),
      },
    };
    await this.saveData(this.settings);
    this.scheduleRefresh();
  }
}
