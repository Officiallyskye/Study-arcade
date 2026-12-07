import { App, Notice, TFile, TFolder } from 'obsidian';
import { ConfidenceLevel, DeckIconName } from '@/src/lib/arcade';

export async function toggleTaskInVault(
  app: App,
  path: string,
  lineIndex: number,
  todayISO: string,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) {
    new Notice(`Pocket Arcade: Note not found (${path})`);
    return;
  }

  const tasksApi = (
    app as unknown as {
      plugins?: {
        plugins?: Record<
          string,
          { apiV1?: { executeToggleTaskDoneCommand?: (line: string, path: string) => string } }
        >;
      };
    }
  ).plugins?.plugins?.['obsidian-tasks-plugin']?.apiV1;

  await app.vault.process(abstract, (content) => {
    const useCRLF = content.includes('\r\n');
    const lines = content.split(/\r?\n/);
    const current = lines[lineIndex];
    if (current === undefined) return content;

    let replacement: string;
    if (tasksApi?.executeToggleTaskDoneCommand) {
      replacement = tasksApi.executeToggleTaskDoneCommand(current, path);
    } else {
      const isDone = /^\s*[-*+]\s+\[[xX]\]/.test(current);
      if (isDone) {
        replacement = current
          .replace(/^(\s*[-*+]\s+)\[[xX]\]/, '$1[ ]')
          .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, '');
      } else {
        replacement = current
          .replace(/^(\s*[-*+]\s+)\[ \]/, '$1[x]')
          .replace(/\s*$/, ` ✅ ${todayISO}`);
      }
    }

    const updatedLines = replacement.split(/\r?\n/);
    lines.splice(lineIndex, 1, ...updatedLines);
    return lines.join(useCRLF ? '\r\n' : '\n');
  });
}

export async function scheduleTaskInVault(
  app: App,
  path: string,
  lineIndex: number,
  dateISO: string,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) {
    new Notice(`Pocket Arcade: Note not found (${path})`);
    return;
  }

  await app.vault.process(abstract, (content) => {
    const useCRLF = content.includes('\r\n');
    const lines = content.split(/\r?\n/);
    const current = lines[lineIndex];
    if (current === undefined) return content;

    let nextLine: string;
    if (/⏳\s*\d{4}-\d{2}-\d{2}/.test(current)) {
      nextLine = current.replace(/⏳\s*\d{4}-\d{2}-\d{2}/, `⏳ ${dateISO}`);
    } else {
      nextLine = `${current.trimEnd()} ⏳ ${dateISO}`;
    }

    lines[lineIndex] = nextLine;
    return lines.join(useCRLF ? '\r\n' : '\n');
  });
}

export async function toggleLessonStatusInVault(app: App, path: string): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    const cur = String(fm.status ?? 'ongoing').toLowerCase();
    fm.status = cur === 'done' ? 'ongoing' : 'done';
  });
}

export async function setLessonConfidenceInVault(
  app: App,
  path: string,
  confidence: ConfidenceLevel | undefined,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    if (confidence) {
      fm.confidence = confidence;
    } else {
      delete fm.confidence;
    }
  });
}

export async function updateDeckIconInVault(
  app: App,
  path: string,
  icon: DeckIconName,
): Promise<void> {
  const abstract = app.vault.getAbstractFileByPath(path);
  if (!(abstract instanceof TFile)) return;

  await app.fileManager.processFrontMatter(abstract, (fm) => {
    fm.icon = icon;
  });
}

export async function openNoteInVault(
  app: App,
  notePath: string,
  newLeaf = false,
): Promise<void> {
  const clean = notePath.trim();
  if (!clean) return;
  await app.workspace.openLinkText(clean, '', newLeaf);
}

async function ensureFolderExists(app: App, folderPath: string): Promise<void> {
  const parts = folderPath.split('/').filter(Boolean);
  let acc = '';
  for (const part of parts) {
    acc = acc ? `${acc}/${part}` : part;
    const existing = app.vault.getAbstractFileByPath(acc);
    if (!existing) {
      await app.vault.createFolder(acc);
    } else if (!(existing instanceof TFolder)) {
      throw new Error(`${acc} exists and is not a folder`);
    }
  }
}

export async function openDailyNoteInVault(
  app: App,
  dailyNotesFolder: string,
  dateISO: string,
  todayISO: string,
  newLeaf = false,
): Promise<boolean> {
  const cleanFolder =
    dailyNotesFolder.trim().replace(/^\/+|\/+$/g, '') || '02 - Personal/Daily';
  const notePath = `${cleanFolder}/${dateISO}.md`;
  const existing = app.vault.getAbstractFileByPath(notePath);
  if (existing instanceof TFile) {
    await app.workspace.openLinkText(notePath, '', newLeaf);
    return false;
  }

  if (dateISO > todayISO) {
    new Notice(`Pocket Arcade: Future daily note (${dateISO}) cannot be auto-created.`);
    return false;
  }

  await ensureFolderExists(app, cleanFolder);
  const stub = `---\ntype: daily\ndate: ${dateISO}\n---\n\n# ${dateISO}\n\n`;
  const created = await app.vault.create(notePath, stub);
  await app.workspace.getLeaf(newLeaf).openFile(created);
  return true;
}
