import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import {
  App,
  ItemView,
  MarkdownRenderChild,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  WorkspaceLeaf,
  setIcon,
} from 'obsidian';
import { PocketArcadeHost } from './PocketArcadeHost';
import { SubjectNoteHost } from './SubjectNoteHost';
import { LessonNoteHost } from './LessonNoteHost';
import { TasksHubHost } from './TasksHubHost';
import { HobbyHubHost } from './HobbyHubHost';
import { BudgetHubHost } from './BudgetHubHost';
import { DailyNoteUiEngine } from './daily-note-ui';
import {
  openOrCreateBudgetNoteInVault,
  openOrCreateHobbyNoteInVault,
  openOrCreateTasksNoteInVault,
} from './vault-actions';
import {
  DAILY_ICON_CATALOG,
  DEFAULT_DAILY_UI_SETTINGS,
  DEFAULT_QUICK_PROMPTS,
  DailyCustomField,
  DailyUiSettings,
  normalizeDailyUiSettings,
  toLucideIconName,
} from '@/src/lib/daily-note';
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

class SubjectBlockChild extends MarkdownRenderChild {
  private root: Root | null = null;
  private plugin: PocketArcadePlugin;
  private sourcePath: string;
  private blockSource: string;

  constructor(
    containerEl: HTMLElement,
    plugin: PocketArcadePlugin,
    sourcePath: string,
    blockSource: string,
  ) {
    super(containerEl);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
    this.blockSource = blockSource;
  }

  onload(): void {
    this.containerEl.empty();
    const hostEl = this.containerEl.createDiv({ cls: 'pa-embed-host' });
    this.root = createRoot(hostEl);
    this.root.render(
      React.createElement(SubjectNoteHost, {
        app: this.plugin.app,
        sourcePath: this.sourcePath,
        blockSource: this.blockSource,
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

class LessonBlockChild extends MarkdownRenderChild {
  private root: Root | null = null;
  private plugin: PocketArcadePlugin;
  private sourcePath: string;

  constructor(
    containerEl: HTMLElement,
    plugin: PocketArcadePlugin,
    sourcePath: string,
  ) {
    super(containerEl);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
  }

  onload(): void {
    this.containerEl.empty();
    const hostEl = this.containerEl.createDiv({ cls: 'pa-embed-host' });
    this.root = createRoot(hostEl);
    this.root.render(
      React.createElement(LessonNoteHost, {
        app: this.plugin.app,
        sourcePath: this.sourcePath,
        getSettings: () => this.plugin.settings,
        subscribeRefresh: (cb) => this.plugin.subscribeRefresh(cb),
      }),
    );
  }

  onunload(): void {
    this.root?.unmount();
    this.root = null;
  }
}

class TasksBlockChild extends MarkdownRenderChild {
  private root: Root | null = null;
  private plugin: PocketArcadePlugin;
  private sourcePath: string;

  constructor(
    containerEl: HTMLElement,
    plugin: PocketArcadePlugin,
    sourcePath: string,
  ) {
    super(containerEl);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
  }

  onload(): void {
    this.containerEl.empty();
    const hostEl = this.containerEl.createDiv({ cls: 'pa-embed-host' });
    this.root = createRoot(hostEl);
    this.root.render(
      React.createElement(TasksHubHost, {
        app: this.plugin.app,
        sourcePath: this.sourcePath,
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

class HobbyBlockChild extends MarkdownRenderChild {
  private root: Root | null = null;
  private plugin: PocketArcadePlugin;
  private sourcePath: string;

  constructor(
    containerEl: HTMLElement,
    plugin: PocketArcadePlugin,
    sourcePath: string,
  ) {
    super(containerEl);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
  }

  onload(): void {
    this.containerEl.empty();
    const hostEl = this.containerEl.createDiv({ cls: 'pa-embed-host' });
    this.root = createRoot(hostEl);
    this.root.render(
      React.createElement(HobbyHubHost, {
        app: this.plugin.app,
        sourcePath: this.sourcePath,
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

class BudgetBlockChild extends MarkdownRenderChild {
  private root: Root | null = null;
  private plugin: PocketArcadePlugin;
  private sourcePath: string;

  constructor(
    containerEl: HTMLElement,
    plugin: PocketArcadePlugin,
    sourcePath: string,
  ) {
    super(containerEl);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
  }

  onload(): void {
    this.containerEl.empty();
    const hostEl = this.containerEl.createDiv({ cls: 'pa-embed-host' });
    this.root = createRoot(hostEl);
    this.root.render(
      React.createElement(BudgetHubHost, {
        app: this.plugin.app,
        sourcePath: this.sourcePath,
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

    containerEl.createEl('h3', { text: 'Appearance & Motion' });

    new Setting(containerEl)
      .setName('Theme')
      .setDesc('Match Obsidian theme automatically or force Light / Dark mode on the Hub.')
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
      .setName('Animations')
      .setDesc('Control transitions and micro-interactions across Hub and Subject Notes.')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('full', 'Full (smooth arcade motion)')
          .addOption('lite', 'Lite (fast, subtle motion)')
          .addOption('none', 'None (instant, no animations)')
          .setValue(this.plugin.settings.animationMode ?? 'full')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              animationMode: val === 'none' || val === 'lite' ? val : 'full',
            });
          }),
      );

    new Setting(containerEl)
      .setName('Typography')
      .setDesc('Choose the retro arcade font pair (Fredoka + Silkscreen) or Obsidian’s system font.')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('arcade', 'Arcade (Fredoka + Silkscreen)')
          .addOption('system', 'System / Obsidian font')
          .setValue(this.plugin.settings.fontMode ?? 'arcade')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              fontMode: val === 'system' ? 'system' : 'arcade',
            });
          }),
      );

    new Setting(containerEl)
      .setName('Outlines')
      .setDesc('Keep bold arcade ink outlines, soften them, or disable decorative outlines.')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('full', 'Full (classic bold outlines)')
          .addOption('subtle', 'Subtle (soft muted borders)')
          .addOption('none', 'None (minimal flat edges)')
          .setValue(this.plugin.settings.outlineMode ?? 'full')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              outlineMode: val === 'subtle' || val === 'none' ? val : 'full',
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

    containerEl.createEl('h3', { text: 'Layout & Sync' });

    new Setting(containerEl)
      .setName('Subject note screen margins')
      .setDesc('Default whole-screen side margin width for embedded Subject Notes (also adjustable on the console LCD).')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('edge', 'Edge (minimal margins)')
          .addOption('wide', 'Wide')
          .addOption('balanced', 'Balanced')
          .addOption('cozy', 'Cozy')
          .addOption('focused', 'Focused (narrow column)')
          .setValue(this.plugin.settings.subjectPageMargin ?? 'balanced')
          .onChange(async (val) => {
            const next =
              val === 'edge' ||
              val === 'wide' ||
              val === 'balanced' ||
              val === 'cozy' ||
              val === 'focused'
                ? val
                : 'balanced';
            await this.plugin.updateSettings({ subjectPageMargin: next });
          }),
      );

    new Setting(containerEl)
      .setName('Sync Hub deck colors with Subject Notes')
      .setDesc('Hub subject deck cards inherit each Subject Note’s console shell / color frontmatter automatically.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.syncDeckColors !== false)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ syncDeckColors: val });
          }),
      );

    new Setting(containerEl)
      .setName('Show floating bottom dock')
      .setDesc('Display the quick-navigation dock at the bottom of the Hub.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showDock !== false)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ showDock: val });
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

    containerEl.createEl('h3', { text: 'Vault & Daily Notes' });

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
      .setDesc('Comma-separated folders scanned for Tasks / TaskForge checklist items.')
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
      .setName('Project folders')
      .setDesc('Comma-separated folders for standalone type: project dossiers.')
      .addText((text) =>
        text
          .setPlaceholder('04 - Projects, 01 - BS Nursing')
          .setValue((this.plugin.settings.projectFolders ?? ['04 - Projects', '01 - BS Nursing']).join(', '))
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              projectFolders: val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }),
      );

    new Setting(containerEl)
      .setName('Project template (optional)')
      .setDesc('Path to Templates/Project Template.md used when creating new Project Notes.')
      .addText((text) =>
        text
          .setPlaceholder('Templates/Project Template.md')
          .setValue(this.plugin.settings.projectTemplate ?? 'Templates/Project Template.md')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              projectTemplate: val.trim() || 'Templates/Project Template.md',
            });
          }),
      );

    new Setting(containerEl)
      .setName('Hobby folders')
      .setDesc('Comma-separated folders containing type: hobby media & hobby notes.')
      .addText((text) =>
        text
          .setPlaceholder('03 - Hobby')
          .setValue((this.plugin.settings.hobbyFolders ?? ['03 - Hobby']).join(', '))
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              hobbyFolders: val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }),
      );

    new Setting(containerEl)
      .setName('Hobby template (optional)')
      .setDesc('Path to Templates/Hobby Template.md used when creating new entries from Hobby Hub.')
      .addText((text) =>
        text
          .setPlaceholder('Templates/Hobby Template.md')
          .setValue(this.plugin.settings.hobbyTemplate ?? 'Templates/Hobby Template.md')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              hobbyTemplate: val.trim() || 'Templates/Hobby Template.md',
            });
          }),
      );

    new Setting(containerEl)
      .setName('Daily notes folder')
      .setDesc('Folder containing YYYY-MM-DD.md daily notes for the Hub hero button & week strip.')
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
      .setName('Daily note template (optional)')
      .setDesc('Path to a Templater / Obsidian template note. Leave blank to auto-detect from Periodic Notes or Daily Notes.')
      .addText((text) =>
        text
          .setPlaceholder('Templates/Daily Note Template.md')
          .setValue(this.plugin.settings.dailyNoteTemplate ?? '')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              dailyNoteTemplate: val.trim(),
            });
          }),
      );

    new Setting(containerEl)
      .setName('Base balance note')
      .setDesc('Note with starting_balance and starting_date frontmatter used by Budget Hub.')
      .addText((text) =>
        text
          .setPlaceholder('02 - Personal/Base Balance.md')
          .setValue(this.plugin.settings.baseBalancePath ?? '02 - Personal/Base Balance.md')
          .onChange(async (val) => {
            await this.plugin.updateSettings({
              baseBalancePath: val.trim() || '02 - Personal/Base Balance.md',
            });
          }),
      );

    const dailyUi = normalizeDailyUiSettings(this.plugin.settings.dailyUi);
    const patchDailyUi = async (patch: Partial<DailyUiSettings>, rerender = true) => {
      const merged = normalizeDailyUiSettings({
        ...this.plugin.settings.dailyUi,
        ...patch,
        headings: {
          ...normalizeDailyUiSettings(this.plugin.settings.dailyUi).headings,
          ...(patch.headings ?? {}),
        },
      });
      await this.plugin.updateSettings({ dailyUi: merged });
      this.plugin.dailyUi?.invalidateConfig();
      if (rerender) this.plugin.dailyUi?.rerenderPreviews();
    };

    containerEl.createEl('h3', { text: 'Daily Notes UI (Zero-Codeblock)' });
    containerEl.createEl('p', {
      cls: 'setting-item-description',
      text: 'All Daily Note options, headings, and custom fields live here inside the plugin—no DailyConfig.md or codeblock needed. Any note with cssclasses: [daily] renders automatically in Reading view.',
    });

    const dailyToggle = (
      key:
        | 'showHero'
        | 'showTracker'
        | 'showTasks'
        | 'showNewNotes'
        | 'showBudget'
        | 'showReceipts'
        | 'readingOnOpen'
        | 'showDock'
        | 'collapseSecondaryByDefault'
        | 'timeOfDayTint',
      name: string,
      desc: string,
      onAfter?: () => void,
    ) => {
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addToggle((toggle) =>
          toggle.setValue(dailyUi[key]).onChange(async (val) => {
            onAfter?.();
            await patchDailyUi({ [key]: val });
          }),
        );
    };

    dailyToggle('showHero', 'Header banner', 'Show the Soft Pocket Arcade hero banner and check-in triggers at the top of daily notes.');
    dailyToggle('timeOfDayTint', 'Time-of-day header tint', 'Shift the hero atmosphere gently for morning, afternoon, evening, and night.');
    dailyToggle(
      'collapseSecondaryByDefault',
      'Collapse secondary drawers by default',
      'Keep Tasks, New notes, and Budget folded below your writing entry until tapped.',
      () => this.plugin.dailyUi?.foldOverrides.clear(),
    );
    dailyToggle('showTracker', 'Tracker card under heading', 'Optional inline check-in summary card under the Tracker heading.');
    dailyToggle('showTasks', 'Completed tasks', 'Show tasks completed that day under the Tasks drawer.');
    dailyToggle('showNewNotes', 'New notes', 'Show notes created that day under the New notes drawer.');
    dailyToggle('showBudget', 'Budget wallet & quick-add', 'Show daily spent/received summary and add-entry drawer under Budget.');
    dailyToggle('showReceipts', 'Receipt rows', 'Turn Spent and Received list items into clickable edit/delete receipt rows.');
    dailyToggle('readingOnOpen', 'Open daily notes in Reading view', 'Switches newly opened daily notes to Reading view once per tab so editing stays unlocked.');
    dailyToggle('showDock', 'Show bottom Hub dock in Daily Notes', 'Display the quick-jump dock (Nursing, Tasks, Hobby, Budget) at the bottom of daily notes.');

    new Setting(containerEl)
      .setName('Quick write prompts')
      .setDesc('One-tap Gratitude and Highlight starters shown beneath the header (comma-separated).')
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_QUICK_PROMPTS.join(', '))
          .setValue(dailyUi.quickPrompts.join(', '))
          .onChange(async (val) => {
            await patchDailyUi({
              quickPrompts: val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }),
      );

    new Setting(containerEl)
      .setName('Currency & locale')
      .setDesc('Currency symbol (e.g. ₱) and number format locale (e.g. en-PH).')
      .addText((text) =>
        text
          .setPlaceholder('₱')
          .setValue(dailyUi.currency)
          .onChange(async (val) => {
            await patchDailyUi({ currency: val.trim() || '₱' });
          }),
      )
      .addText((text) =>
        text
          .setPlaceholder('en-PH')
          .setValue(dailyUi.locale)
          .onChange(async (val) => {
            await patchDailyUi({ locale: val.trim() || 'en-PH' });
          }),
      );

    new Setting(containerEl)
      .setName('Excluded folders for New notes')
      .setDesc('Comma-separated folders ignored by the New notes strip.')
      .addText((text) =>
        text
          .setPlaceholder('Templates, 02 - Personal/Daily, Scripts')
          .setValue(dailyUi.newNotesExclude.join(', '))
          .onChange(async (val) => {
            await patchDailyUi({
              newNotesExclude: val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }),
      );

    const headingField = (
      key: keyof DailyUiSettings['headings'],
      name: string,
      placeholder: string,
    ) => {
      new Setting(containerEl)
        .setName(`${name} heading`)
        .setDesc(`Heading text that attaches the ${name.toLowerCase()} widget (Iconize shortcodes ignored).`)
        .addText((text) =>
          text
            .setPlaceholder(placeholder)
            .setValue(dailyUi.headings[key])
            .onChange(async (val) => {
              await patchDailyUi({
                headings: {
                  ...normalizeDailyUiSettings(this.plugin.settings.dailyUi).headings,
                  [key]: val.trim() || DEFAULT_DAILY_UI_SETTINGS.headings[key],
                },
              });
            }),
        );
    };

    headingField('tracker', 'Tracker', 'Tracker');
    headingField('tasks', 'Tasks', 'Tasks');
    headingField('new_notes', 'New notes', 'New notes');
    headingField('budget', 'Budget', 'Budget');
    headingField('received', 'Received', 'Received');
    headingField('spent', 'Spent', 'Spent');

    const renderChoiceEditor = (
      key: 'dayType' | 'mood' | 'energy' | 'weather' | 'location' | 'categories',
      title: string,
      desc: string,
    ) => {
      const section = containerEl.createDiv({ cls: 'pa-set-choice-group' });
      const header = section.createDiv({ cls: 'pa-set-choice-head' });
      header.createEl('div', { cls: 'setting-item-name', text: title });
      header.createEl('div', { cls: 'setting-item-description', text: desc });

      const listEl = section.createDiv({ cls: 'pa-set-choice-list' });
      const saveEntries = async (entries: Array<[string, string]>) => {
        const nextMap: Record<string, string> = {};
        for (const [label, icon] of entries) {
          const clean = label.trim();
          if (clean) nextMap[clean] = icon || 'LiCircle';
        }
        await patchDailyUi({ [key]: nextMap });
        drawRows();
      };

      const drawRows = () => {
        listEl.empty();
        const currentMap = normalizeDailyUiSettings(this.plugin.settings.dailyUi)[key];
        const entries = Object.entries(currentMap);

        entries.forEach(([label, icon], idx) => {
          const row = listEl.createDiv({ cls: 'pa-set-choice-row' });

          const iconBtn = row.createEl('button', {
            cls: 'pa-set-icon-btn',
            attr: { type: 'button', 'aria-label': `Pick icon for ${label}` },
          });
          setIcon(iconBtn, toLucideIconName(icon));
          iconBtn.title = `Icon: ${icon} (click to change)`;
          iconBtn.onclick = () => {
            new DailyIconPickerModal(this.app, icon, async (picked) => {
              const next = [...entries];
              next[idx] = [label, picked];
              await saveEntries(next);
            }).open();
          };

          const inp = row.createEl('input', {
            cls: 'pa-set-label-inp',
            type: 'text',
            value: label,
            attr: { 'aria-label': `Choice label ${label}` },
          });
          const commitRename = async () => {
            const renamed = inp.value.trim();
            if (!renamed || renamed === label) {
              inp.value = label;
              return;
            }
            if (entries.some(([k], i) => i !== idx && k.toLowerCase() === renamed.toLowerCase())) {
              new Notice(`"${renamed}" already exists.`);
              inp.value = label;
              return;
            }
            const next = [...entries];
            next[idx] = [renamed, icon];
            await saveEntries(next);
          };
          inp.addEventListener('blur', () => void commitRename());
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              inp.blur();
            }
          });

          const actions = row.createDiv({ cls: 'pa-set-row-actions' });

          const upBtn = actions.createEl('button', {
            cls: 'pa-set-mini-btn',
            attr: { type: 'button', 'aria-label': `Move ${label} up` },
          });
          setIcon(upBtn, 'arrow-up');
          upBtn.disabled = idx === 0;
          upBtn.onclick = async () => {
            if (idx === 0) return;
            const next = [...entries];
            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
            await saveEntries(next);
          };

          const dnBtn = actions.createEl('button', {
            cls: 'pa-set-mini-btn',
            attr: { type: 'button', 'aria-label': `Move ${label} down` },
          });
          setIcon(dnBtn, 'arrow-down');
          dnBtn.disabled = idx === entries.length - 1;
          dnBtn.onclick = async () => {
            if (idx === entries.length - 1) return;
            const next = [...entries];
            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
            await saveEntries(next);
          };

          const delBtn = actions.createEl('button', {
            cls: 'pa-set-mini-btn is-del',
            attr: { type: 'button', 'aria-label': `Remove ${label}` },
          });
          setIcon(delBtn, 'trash-2');
          delBtn.disabled = entries.length <= 1;
          delBtn.onclick = async () => {
            if (entries.length <= 1) {
              new Notice('Keep at least one choice.');
              return;
            }
            const next = entries.filter((_, i) => i !== idx);
            await saveEntries(next);
          };
        });

        // Quick-add row
        const addRow = listEl.createDiv({ cls: 'pa-set-add-row' });
        const addInp = addRow.createEl('input', {
          cls: 'pa-set-label-inp',
          type: 'text',
          placeholder: `Add ${title.toLowerCase()} choice…`,
        });
        const addBtn = addRow.createEl('button', {
          cls: 'pa-set-add-btn',
          attr: { type: 'button' },
          text: '+ Add',
        });
        const commitAdd = async () => {
          const val = addInp.value.trim();
          if (!val) return;
          if (entries.some(([k]) => k.toLowerCase() === val.toLowerCase())) {
            new Notice(`"${val}" is already in ${title}.`);
            return;
          }
          addInp.value = '';
          await saveEntries([...entries, [val, 'LiSparkles']]);
        };
        addBtn.onclick = () => void commitAdd();
        addInp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void commitAdd();
          }
        });
      };

      drawRows();
    };

    renderChoiceEditor('dayType', 'Day types', 'Click an icon to change it, edit labels inline, or reorder.');
    renderChoiceEditor('mood', 'Mood slider choices', 'Top-to-bottom order controls the Mood slider left-to-right.');
    renderChoiceEditor('energy', 'Energy slider choices', 'Top-to-bottom order controls the Energy slider and charge bars.');
    renderChoiceEditor('weather', 'Weather options', 'Shown as icon tiles inside the Check-in modal.');
    renderChoiceEditor('location', 'Location presets', 'Quick location chips inside Check-in.');
    renderChoiceEditor('categories', 'Expense categories', 'Used by Budget quick-add and clickable receipt rows.');

    new Setting(containerEl)
      .setName('Custom check-in fields (JSON)')
      .setDesc('Optional array of extra check-in fields: [{"key":"water","label":"Water","type":"number","unit":"cups","chip":true}].')
      .addTextArea((area) => {
        area
          .setPlaceholder('[]')
          .setValue(JSON.stringify(dailyUi.customFields, null, 2));
        area.inputEl.rows = 4;
        area.inputEl.style.width = '100%';
        area.inputEl.addEventListener('blur', async () => {
          const raw = area.getValue().trim();
          if (!raw) {
            await patchDailyUi({ customFields: [] });
            return;
          }
          try {
            const parsed = JSON.parse(raw) as unknown;
            if (!Array.isArray(parsed)) throw new Error('Must be a JSON array');
            const valid = parsed.filter(
              (f): f is DailyCustomField =>
                Boolean(f && typeof f === 'object' && 'key' in f && 'type' in f),
            );
            await patchDailyUi({ customFields: valid });
            new Notice(`Saved ${valid.length} custom check-in field(s).`);
          } catch (e) {
            new Notice(`Invalid custom fields JSON: ${e instanceof Error ? e.message : 'parse error'}`);
          }
        });
      });

    new Setting(containerEl)
      .setName('Reset Daily Notes defaults')
      .setDesc('Restore built-in Daily Note headings, icons, and check-in options.')
      .addButton((btn) =>
        btn.setButtonText('Reset defaults').onClick(async () => {
          await patchDailyUi(normalizeDailyUiSettings(DEFAULT_DAILY_UI_SETTINGS));
          this.display();
          new Notice('Daily Notes UI defaults restored.');
        }),
      );

    containerEl.createEl('h3', { text: 'Integrations' });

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
      .setDesc('Use Obsidian Iconize assignments (Lucide slugs, emojis, rules, and custom SVG packs) across Hub decks, dock links, Subject Notes, Lesson Notes, and cartridges.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.readIconizeIcons)
          .onChange(async (val) => {
            await this.plugin.updateSettings({ readIconizeIcons: val });
          }),
      );
  }
}

export default class PocketArcadePlugin extends Plugin {
  settings: HubPluginSettings = { ...DEFAULT_HUB_SETTINGS };
  dailyUi: DailyNoteUiEngine | null = null;
  private listeners = new Set<() => void>();
  private refreshTimer: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.dailyUi = new DailyNoteUiEngine(this);
    await this.dailyUi.onload();

    this.registerView(
      VIEW_TYPE_POCKET_ARCADE,
      (leaf) => new PocketArcadeView(leaf, this),
    );

    this.registerMarkdownCodeBlockProcessor('hub', (_source, el, ctx) => {
      ctx.addChild(new HubBlockChild(el, this));
    });

    this.registerMarkdownCodeBlockProcessor('subject', (source, el, ctx) => {
      ctx.addChild(new SubjectBlockChild(el, this, ctx.sourcePath, source));
    });

    this.registerMarkdownCodeBlockProcessor('lesson', (_source, el, ctx) => {
      ctx.addChild(new LessonBlockChild(el, this, ctx.sourcePath));
    });

    this.registerMarkdownCodeBlockProcessor('tasks-hub', (_source, el, ctx) => {
      ctx.addChild(new TasksBlockChild(el, this, ctx.sourcePath));
    });

    this.registerMarkdownCodeBlockProcessor('hobby-hub', (_source, el, ctx) => {
      ctx.addChild(new HobbyBlockChild(el, this, ctx.sourcePath));
    });

    this.registerMarkdownCodeBlockProcessor('budget-hub', (_source, el, ctx) => {
      ctx.addChild(new BudgetBlockChild(el, this, ctx.sourcePath));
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

    this.addCommand({
      id: 'open-pocket-arcade-tasks',
      name: 'Open Pocket Arcade · Tasks',
      callback: () => {
        const target = this.settings.dockLinks?.tasks || '00 - Hub/Tasks.md';
        void openOrCreateTasksNoteInVault(this.app, target, false);
      },
    });

    this.addCommand({
      id: 'open-pocket-arcade-hobby',
      name: 'Open Pocket Arcade · Hobby',
      callback: () => {
        const target = this.settings.dockLinks?.hobby || '00 - Hub/Hobby.md';
        void openOrCreateHobbyNoteInVault(this.app, target, false);
      },
    });

    this.addCommand({
      id: 'open-pocket-arcade-budget',
      name: 'Open Pocket Arcade · Budget',
      callback: () => {
        const target = this.settings.dockLinks?.budget || '00 - Hub/Budget.md';
        void openOrCreateBudgetNoteInVault(this.app, target, false);
      },
    });

    this.addCommand({
      id: 'daily-open-today',
      name: "Daily Notes: Open today's daily note",
      callback: () => {
        void this.dailyUi?.goToday();
      },
    });

    this.addCommand({
      id: 'daily-diagnose',
      name: 'Daily Notes: Diagnose this note',
      callback: () => {
        this.dailyUi?.openDiagModal();
      },
    });

    this.addCommand({
      id: 'daily-show-log',
      name: 'Daily Notes: Show log',
      callback: () => {
        this.dailyUi?.openLogModal();
      },
    });

    this.addCommand({
      id: 'daily-cleanup-note',
      name: 'Daily Notes: Clean up old DailyUI blocks',
      callback: () => {
        void this.dailyUi?.cleanupActiveNote();
      },
    });

    this.addCommand({
      id: 'daily-pause',
      name: 'Daily Notes: Pause UI (safe mode)',
      callback: async () => {
        await this.updateSettings({ dailyPaused: true });
        this.dailyUi?.removeAllInjected();
        new Notice('Daily Notes UI paused.');
      },
    });

    this.addCommand({
      id: 'daily-resume',
      name: 'Daily Notes: Resume UI',
      callback: async () => {
        await this.updateSettings({ dailyPaused: false });
        this.dailyUi?.rerenderPreviews();
        new Notice('Daily Notes UI resumed.');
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
    this.dailyUi?.onunload();
    this.dailyUi = null;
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

  async saveRawSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<HubPluginSettings> | null;
    this.settings = {
      ...DEFAULT_HUB_SETTINGS,
      ...(saved ?? {}),
      dailyUi: normalizeDailyUiSettings(saved?.dailyUi),
      dailyBooting: Boolean(saved?.dailyBooting),
      dailyPaused: Boolean(saved?.dailyPaused),
      dockLinks: {
        ...DEFAULT_HUB_SETTINGS.dockLinks,
        ...(saved?.dockLinks ?? {}),
      },
    };
  }

  async updateSettings(next: Partial<HubPluginSettings>): Promise<void> {
    const prevDailyJson = JSON.stringify(this.settings.dailyUi);
    const prevTheme = `${this.settings.theme}|${this.settings.animationMode}|${this.settings.fontMode}|${this.settings.outlineMode}`;
    this.settings = {
      ...this.settings,
      ...next,
      heroConfig: next.heroConfig !== undefined ? next.heroConfig : this.settings.heroConfig,
      dailyUi: next.dailyUi
        ? normalizeDailyUiSettings({
            ...this.settings.dailyUi,
            ...next.dailyUi,
            headings: {
              ...normalizeDailyUiSettings(this.settings.dailyUi).headings,
              ...(next.dailyUi.headings ?? {}),
            },
          })
        : normalizeDailyUiSettings(this.settings.dailyUi),
      dockLinks: {
        ...this.settings.dockLinks,
        ...(next.dockLinks ?? {}),
      },
    };
    await this.saveData(this.settings);
    const nextTheme = `${this.settings.theme}|${this.settings.animationMode}|${this.settings.fontMode}|${this.settings.outlineMode}`;
    if (prevTheme !== nextTheme) {
      this.dailyUi?.refreshThemeClasses();
    }
    if (JSON.stringify(this.settings.dailyUi) !== prevDailyJson) {
      this.dailyUi?.invalidateConfig();
      this.dailyUi?.rerenderPreviews();
    }
    this.scheduleRefresh();
  }
}

class DailyIconPickerModal extends Modal {
  private currentIcon: string;
  private onPick: (icon: string) => void | Promise<void>;

  constructor(app: App, currentIcon: string, onPick: (icon: string) => void | Promise<void>) {
    super(app);
    this.currentIcon = currentIcon;
    this.onPick = onPick;
  }

  onOpen(): void {
    this.modalEl.addClass('pa-icon-picker-modal');
    this.titleEl.setText('Choose icon');

    const searchWrap = this.contentEl.createDiv({ cls: 'pa-ip-search-wrap' });
    const searchInp = searchWrap.createEl('input', {
      cls: 'pa-ip-search',
      type: 'text',
      placeholder: 'Search icons or type an Iconize name (e.g. LiSmile)…',
    });

    const customBtn = searchWrap.createEl('button', {
      cls: 'pa-set-add-btn',
      attr: { type: 'button' },
      text: 'Use typed',
    });
    customBtn.onclick = () => {
      const typed = searchInp.value.trim();
      if (!typed) return;
      void this.onPick(typed);
      this.close();
    };

    const grid = this.contentEl.createDiv({ cls: 'pa-ip-grid' });

    const renderGrid = (query: string) => {
      grid.empty();
      const q = query.trim().toLowerCase();
      const filtered = q
        ? DAILY_ICON_CATALOG.filter((name) => {
            const luc = toLucideIconName(name);
            return name.toLowerCase().includes(q) || luc.includes(q);
          })
        : DAILY_ICON_CATALOG;

      if (filtered.length === 0) {
        grid.createDiv({
          cls: 'pa-ip-empty',
          text: 'No built-in match — click "Use typed" to save this custom icon name.',
        });
        return;
      }

      for (const name of filtered) {
        const luc = toLucideIconName(name);
        const btn = grid.createEl('button', {
          cls: `pa-ip-item${name === this.currentIcon ? ' is-active' : ''}`,
          attr: { type: 'button', title: name, 'aria-label': luc },
        });
        const ico = btn.createSpan({ cls: 'pa-ip-ico' });
        setIcon(ico, luc);
        btn.createSpan({ cls: 'pa-ip-lbl', text: luc });
        btn.onclick = () => {
          void this.onPick(name);
          this.close();
        };
      }
    };

    searchInp.addEventListener('input', () => renderGrid(searchInp.value));
    renderGrid('');
    window.setTimeout(() => searchInp.focus(), 40);
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
