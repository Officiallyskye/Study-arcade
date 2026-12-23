import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import JSZip from 'jszip';
import { Check, Download, FileCode2, FolderOpen, PackageCheck, X } from 'lucide-react';
import { ArcadeState } from '@/src/lib/arcade';

interface ObsidianExportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: ArcadeState;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const ObsidianExportSheet: React.FC<ObsidianExportSheetProps> = ({
  open,
  onOpenChange,
  state,
}) => {
  const [subjectFolders, setSubjectFolders] = useState('01 - BS Nursing');
  const [lessonFolders, setLessonFolders] = useState('01 - BS Nursing');
  const [taskFolders, setTaskFolders] = useState('06 - Inbox/TaskForge, 01 - BS Nursing');
  const [projectFolders, setProjectFolders] = useState('04 - Projects, 01 - BS Nursing, 00 - Hub/Projects');
  const [hobbyFolders, setHobbyFolders] = useState('03 - Hobby');
  const [dailyNotesFolder, setDailyNotesFolder] = useState('02 - Personal/Daily');
  const [useDataviewFallback, setUseDataviewFallback] = useState(true);
  const [syncIcons, setSyncIcons] = useState(true);
  const [replaceNewTab, setReplaceNewTab] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const buildCustomDataJson = () => {
    const parseList = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    return JSON.stringify(
      {
        player: state.settings.player || '01',
        haptics: state.settings.haptics,
        theme: state.settings.theme ?? 'auto',
        heroConfig: state.settings.heroConfig,
        subjectFolders: parseList(subjectFolders),
        lessonFolders: parseList(lessonFolders),
        taskFolders: parseList(taskFolders),
        projectFolders: parseList(projectFolders),
        projectTemplate: 'Templates/Project Template.md',
        hobbyFolders: parseList(hobbyFolders),
        hobbyTemplate: 'Templates/Hobby Template.md',
        dailyNotesFolder: dailyNotesFolder.trim() || '02 - Personal/Daily',
        baseBalancePath: '02 - Personal/Base Balance.md',
        useDataviewFallback,
        readNotebookNavigatorIcons: syncIcons,
        readIconizeIcons: syncIcons,
        replaceNewTab,
        homeNotePath: '00 - Hub/Home.md',
        dockLinks: {
          nursing: '00 - Hub/Home.md',
          tasks: '00 - Hub/Tasks.md',
          hobby: '00 - Hub/Hobby.md',
          budget: '00 - Hub/Budget.md',
        },
        continueLessonTitle: state.lesson.title,
        continueStep: state.lesson.step,
        continueTotal: state.lesson.total,
      },
      null,
      2,
    );
  };

  const fetchExportAsset = async (name: string): Promise<string> => {
    const res = await fetch(`/obsidian-export/${encodeURIComponent(name)}`);
    if (!res.ok) {
      throw new Error(`Could not load ${name} (${res.status})`);
    }
    return res.text();
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const [
        manifest,
        mainJs,
        stylesCss,
        homeMd,
        tasksMd,
        hobbyMd,
        budgetMd,
        subjectTemplateMd,
        lessonTemplateMd,
        projectTemplateMd,
        hobbyTemplateMd,
        dailyNoteTemplateMd,
      ] = await Promise.all([
        fetchExportAsset('manifest.json'),
        fetchExportAsset('main.js'),
        fetchExportAsset('styles.css'),
        fetchExportAsset('Home.md'),
        fetchExportAsset('Tasks.md'),
        fetchExportAsset('Hobby.md'),
        fetchExportAsset('Budget.md'),
        fetchExportAsset('Subject Template (Unit).md'),
        fetchExportAsset('Lesson Template (Unit).md'),
        fetchExportAsset('Project Template.md'),
        fetchExportAsset('Hobby Template.md'),
        fetchExportAsset('Daily Note Template.md'),
      ]);

      const dataJson = buildCustomDataJson();
      const installGuide = `# Pocket Arcade · Hub for Obsidian

1. Copy the \`hub/\` folder into \`<YourVault>/.obsidian/plugins/hub/\`.
2. Open Obsidian Settings -> Community Plugins -> enable **Pocket Arcade · Hub**.
3. Open Home from the gamepad ribbon icon, Command Palette ("Open Pocket Arcade · Home"), or paste \`Home.md\` into \`00 - Hub/Home.md\`.
4. Drop \`Tasks.md\` into \`00 - Hub/Tasks.md\` and \`Templates/Project Template.md\` into your Templates folder (or tap the Tasks icon in the Hub dock to auto-create it with \`\`\`tasks-hub\`\`\`).
5. Drop \`Hobby.md\` into \`00 - Hub/Hobby.md\` and \`Templates/Hobby Template.md\` into your Templates folder (or tap Hobby in the Hub dock to auto-create it with \`\`\`hobby-hub\`\`\`).
6. Drop \`Budget.md\` into \`00 - Hub/Budget.md\` (or tap Budget in the Hub dock to auto-create it with \`\`\`budget-hub\`\`\`, syncing with \`\`\`02 - Personal/Daily/YYYY-MM-DD.md\`\`\` and \`\`\`Base Balance.md\`\`\`).
7. Daily Notes are now **zero-codeblock and built into Pocket Arcade · Hub** — no \`DailyConfig.md\`, no vault script, and no separate \`daily-ui\` plugin needed. Use \`Templates/Daily Note Template.md\` (with \`cssclasses: [daily]\`), customize options inside **Settings → Pocket Arcade · Hub → Daily Notes UI**, and **disable the old standalone \`daily-ui\` plugin** to avoid duplicate banners.
8. For Subject Notes, drop \`Templates/Subject Template (Unit).md\` into your Templates folder — or replace the old \`dataviewjs\` block inside existing subject notes with \`\`\`subject\`\`\`.
9. For Lesson Notes, drop \`Templates/Lesson Template (Unit).md\` into your Templates folder — or replace the old \`dataviewjs\` header inside existing lesson notes with \`\`\`lesson\`\`\`.
`;

      const zip = new JSZip();
      const pluginFolder = zip.folder('hub');
      pluginFolder?.file('manifest.json', manifest);
      pluginFolder?.file('main.js', mainJs);
      pluginFolder?.file('styles.css', stylesCss);
      pluginFolder?.file('data.json', dataJson);

      zip.file('00 - Hub/Home.md', homeMd);
      zip.file('00 - Hub/Tasks.md', tasksMd);
      zip.file('00 - Hub/Hobby.md', hobbyMd);
      zip.file('00 - Hub/Budget.md', budgetMd);
      zip.file('Templates/Subject Template (Unit).md', subjectTemplateMd);
      zip.file('Templates/Lesson Template (Unit).md', lessonTemplateMd);
      zip.file('Templates/Project Template.md', projectTemplateMd);
      zip.file('Templates/Hobby Template.md', hobbyTemplateMd);
      zip.file('Templates/Daily Note Template.md', dailyNoteTemplateMd);
      zip.file('INSTALL.md', installGuide);

      const blob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(blob, 'pocket-arcade-hub-plugin.zip');
      setStatusMessage('Downloaded pocket-arcade-hub-plugin.zip');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to package Obsidian plugin.',
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSingle = async (
    filename:
      | 'manifest.json'
      | 'main.js'
      | 'styles.css'
      | 'Home.md'
      | 'Tasks.md'
      | 'Hobby.md'
      | 'Budget.md'
      | 'Subject Template (Unit).md'
      | 'Lesson Template (Unit).md'
      | 'Project Template.md'
      | 'Hobby Template.md'
      | 'Daily Note Template.md'
      | 'data.json',
  ) => {
    setErrorMessage(null);
    try {
      const content =
        filename === 'data.json' ? buildCustomDataJson() : await fetchExportAsset(filename);
      const mime = filename.endsWith('.json')
        ? 'application/json'
        : filename.endsWith('.css')
          ? 'text/css'
          : filename.endsWith('.js')
            ? 'application/javascript'
            : 'text/markdown';
      triggerDownload(new Blob([content], { type: mime }), filename);
      setStatusMessage(`Downloaded ${filename}`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : `Failed to download ${filename}`,
      );
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Export for Obsidian"
          onClick={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[26px] sm:rounded-[26px] border-[3px] border-outline bg-background p-5 pb-8 shadow-[0_8px_0_0_var(--shadow-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-pixel text-[10px] text-teal-deep">
                  OBSIDIAN PLUGIN BUNDLE
                </span>
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Export for Obsidian
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Packages manifest.json, main.js, styles.css, data.json, Home.md, and Subject
                  Template (Unit).md for <code>.obsidian/plugins/hub/</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close export modal"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-2xl border-2 border-line bg-paper p-3.5">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-terra-deep shrink-0" />
                <span className="font-pixel text-[10px] text-muted-foreground">
                  Vault Folder Mapping
                </span>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-foreground">
                  Subject folders (type: subject)
                </span>
                <input
                  value={subjectFolders}
                  onChange={(e) => setSubjectFolders(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-foreground">
                  Lesson folders (type: lesson)
                </span>
                <input
                  value={lessonFolders}
                  onChange={(e) => setLessonFolders(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-foreground">
                  Task folders (Tasks emoji format)
                </span>
                <input
                  value={taskFolders}
                  onChange={(e) => setTaskFolders(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-foreground">
                  Project folders (type: project)
                </span>
                <input
                  value={projectFolders}
                  onChange={(e) => setProjectFolders(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-foreground">
                  Hobby folders (type: hobby)
                </span>
                <input
                  value={hobbyFolders}
                  onChange={(e) => setHobbyFolders(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-foreground">
                  Daily notes folder (YYYY-MM-DD.md)
                </span>
                <input
                  value={dailyNotesFolder}
                  onChange={(e) => setDailyNotesFolder(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border-2 border-line bg-surface-card px-3 text-sm font-medium text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setUseDataviewFallback((v) => !v)}
                  className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    useDataviewFallback
                      ? 'border-outline bg-teal-soft text-teal-deep'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>Dataview API</span>
                  {useDataviewFallback && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>

                <button
                  type="button"
                  onClick={() => setSyncIcons((v) => !v)}
                  className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    syncIcons
                      ? 'border-outline bg-teal-soft text-teal-deep'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>NN / Iconize</span>
                  {syncIcons && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>

                <button
                  type="button"
                  onClick={() => setReplaceNewTab((v) => !v)}
                  className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    replaceNewTab
                      ? 'border-outline bg-terra-soft text-terra-deep'
                      : 'border-line bg-surface-card text-muted-foreground'
                  }`}
                >
                  <span>New Tab Home</span>
                  {replaceNewTab && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98, y: 2 }}
              disabled={downloading}
              onClick={handleDownloadZip}
              className="keycap mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-outline bg-terra font-display text-lg font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <Download className="h-5 w-5" />
              <span>
                {downloading ? 'Packaging plugin ZIP...' : 'Download Plugin ZIP'}
              </span>
            </motion.button>

            <div className="mt-3">
              <span className="font-pixel text-[10px] text-muted-foreground">
                Or download individual files
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(
                  [
                    'manifest.json',
                    'main.js',
                    'styles.css',
                    'data.json',
                    'Home.md',
                    'Tasks.md',
                    'Hobby.md',
                    'Budget.md',
                    'Subject Template (Unit).md',
                    'Lesson Template (Unit).md',
                    'Project Template.md',
                    'Hobby Template.md',
                    'Daily Note Template.md',
                  ] as const
                ).map((file) => (
                  <button
                    key={file}
                    type="button"
                    onClick={() => void handleDownloadSingle(file)}
                    className="press inline-flex min-h-9 items-center gap-1.5 rounded-xl border-2 border-line bg-paper px-3 py-1 text-xs font-semibold text-foreground hover:border-foreground cursor-pointer"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-teal-deep" />
                    <span>{file}</span>
                  </button>
                ))}
              </div>
            </div>

            {statusMessage && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border-2 border-foreground bg-teal-soft px-3 py-2 text-xs font-semibold text-teal-deep">
                <PackageCheck className="h-4 w-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="mt-3 rounded-xl border-2 border-foreground bg-terra-soft px-3 py-2 text-xs font-semibold text-terra-deep">
                {errorMessage}
              </div>
            )}

            <ol className="mt-4 space-y-1.5 rounded-2xl border-2 border-line bg-paper p-3.5 text-xs text-muted-foreground">
              <li>
                <strong className="text-foreground">1. Install:</strong> Unzip into{' '}
                <code>&lt;vault&gt;/.obsidian/plugins/hub/</code> (works on Android &amp; Desktop).
              </li>
              <li>
                <strong className="text-foreground">2. Enable:</strong> In Obsidian Settings → Community
                Plugins, turn on <strong>Pocket Arcade · Hub</strong>.
              </li>
              <li>
                <strong className="text-foreground">3. Open:</strong> Tap the gamepad ribbon icon or
                drop <code>```hub</code> inside <code>Home.md</code>. Daily notes with{' '}
                <code>cssclasses: [daily]</code> render automatically with no codeblock or vault
                script—remember to disable the old standalone <code>daily-ui</code> plugin.
              </li>
            </ol>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
