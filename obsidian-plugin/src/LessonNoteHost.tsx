import React, { useCallback, useEffect, useState } from 'react';
import { App, TFile } from 'obsidian';
import { MotionConfig } from 'motion/react';
import {
  ConfidenceLevel,
  LessonStatus,
  formatRelativeEdit,
  getAppearanceRootClasses,
  iso,
} from '@/src/lib/arcade';
import { PageMarginPreset, normalizePageMargin } from '@/src/lib/hero-modules';
import {
  LessonConnectedNote,
  LessonNavTarget,
  LessonNoteMetadata,
  LessonParentSubjectInfo,
  sortLessonsInSequence,
} from '@/src/lib/lesson-note';
import {
  VaultSearchCandidate,
  normalizeGbaLcd,
  normalizeGbaShell,
  normalizeItemIcon,
  normalizeLessonStatus,
  normalizeSubjectColor,
  parseDualConfidence,
  parseProjectLink,
} from '@/src/lib/subject-note';
import {
  LessonNoteView,
  LessonQuickQuizPatch,
} from '@/src/components/arcade/LessonNoteView';
import { createSyncIconResolver } from './iconize';
import { HubPluginSettings } from './types';
import {
  openNoteInVault,
  setLessonConfidenceInVault,
  setLessonQuizPropsInVault,
  setLessonStatusInVault,
  updateLessonRelatedInVault,
} from './vault-actions';

interface LessonNoteHostProps {
  app: App;
  sourcePath: string;
  getSettings: () => HubPluginSettings;
  subscribeRefresh: (cb: () => void) => () => void;
}

interface LessonSnapshot {
  meta: LessonNoteMetadata;
  parent: LessonParentSubjectInfo;
  prevLesson: LessonNavTarget | null;
  nextLesson: LessonNavTarget | null;
  sequenceIndex: number;
  sequenceTotal: number;
  connectedNotes: LessonConnectedNote[];
}

function normCode(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function compactCode(v: unknown): string {
  return normCode(v).replace(/[^a-z0-9]+/g, '');
}

function normalizeDateStr(raw: unknown): { date?: string; raw?: string } {
  if (raw === null || raw === undefined || raw === '') return {};
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return { date: iso(raw) };
  }
  const str = String(raw).trim();
  if (!str || str === '-') return {};
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return { date: match[1] };
  return { raw: str };
}

function parseOptionalNumber(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const n = Number(raw);
  return Number.isNaN(n) ? undefined : n;
}

function buildLessonSnapshot(
  app: App,
  sourcePath: string,
  settings: HubPluginSettings,
): LessonSnapshot | null {
  const abs = app.vault.getAbstractFileByPath(sourcePath);
  if (!(abs instanceof TFile)) return null;

  const iconResolver = createSyncIconResolver(app, {
    readIconize: settings.readIconizeIcons,
    readNotebookNavigator: settings.readNotebookNavigatorIcons,
  });

  const fm = app.metadataCache.getFileCache(abs)?.frontmatter ?? {};
  const courseNumber = String(fm.course_number ?? '').trim();
  const targetNorm = normCode(courseNumber);
  const targetCompact = compactCode(courseNumber);
  const todayISO = iso(new Date());

  const mdFiles = app.vault.getMarkdownFiles();

  // 1. Find parent `type: subject` note matching `course_number` (preferring matching semester/year)
  let parentFile: TFile | null = null;
  let parentScore = -1;
  if (targetNorm) {
    for (const f of mdFiles) {
      const pfm = app.metadataCache.getFileCache(f)?.frontmatter;
      if (!pfm || String(pfm.type ?? '').toLowerCase() !== 'subject') continue;
      const pNorm = normCode(pfm.course_number);
      const pCompact = compactCode(pfm.course_number);
      if (pNorm !== targetNorm && pCompact !== targetCompact) continue;

      let score = 1;
      if (
        fm.year != null &&
        pfm.year != null &&
        String(fm.year).trim() === String(pfm.year).trim()
      ) {
        score += 2;
      }
      if (
        fm.semester != null &&
        pfm.semester != null &&
        String(fm.semester).trim() === String(pfm.semester).trim()
      ) {
        score += 2;
      }
      if (score > parentScore) {
        parentScore = score;
        parentFile = f;
      }
    }
  }

  const pfm = parentFile ? app.metadataCache.getFileCache(parentFile)?.frontmatter ?? {} : {};
  const parentBaseColor = normalizeSubjectColor(pfm.color, 'jade');
  const inheritedShell = pfm.gba_shell
    ? normalizeGbaShell(pfm.gba_shell, parentBaseColor)
    : parentBaseColor;
  const inheritedLcd = pfm.gba_lcd ? normalizeGbaLcd(pfm.gba_lcd) : 'green';
  const inheritedScanlines = pfm.gba_scanlines === false ? false : true;

  const parentIconResolved = parentFile
    ? iconResolver.resolveForPath(parentFile.path, {
        frontmatterIcon: pfm.icon,
        allowParentFolderFallback: true,
        fallback: 'book-open',
      })
    : { value: 'book-open', color: undefined, source: 'fallback' as const };

  const parent: LessonParentSubjectInfo = {
    exists: Boolean(parentFile),
    notePath: parentFile?.path,
    courseNumber: String((pfm.course_number ?? courseNumber) || 'LESSON').trim(),
    courseTitle: pfm.course_title ? String(pfm.course_title).trim() : undefined,
    icon: parentIconResolved.value,
    iconColor: parentIconResolved.color,
    shell: inheritedShell,
    lcd: inheritedLcd,
    scanlines: inheritedScanlines,
    showScores: pfm.show_scores === false ? false : true,
  };

  // 2. Build current lesson metadata with centralized Iconize icon resolution
  const { level: confidence, format: confidenceFormat } = parseDualConfidence(fm.confidence);
  const { date: quizDate, raw: quizRaw } = normalizeDateStr(fm.quiz);
  const { date: lessonDate } = normalizeDateStr(fm.date);
  const resolvedLessonIcon = iconResolver.resolveForPath(abs.path, {
    frontmatterIcon: fm.icon,
    allowParentFolderFallback: false,
    fallback: '',
  });

  const meta: LessonNoteMetadata = {
    id: abs.path,
    notePath: abs.path,
    courseNumber: parent.courseNumber,
    topic: String(fm.topic ?? abs.basename).trim(),
    unit: Number(fm.unit ?? 1) || 1,
    subUnit:
      fm.sub_unit !== null && fm.sub_unit !== undefined && fm.sub_unit !== ''
        ? String(fm.sub_unit).trim()
        : undefined,
    date: lessonDate,
    status: normalizeLessonStatus(fm.status),
    confidence,
    confidenceFormat,
    semester: fm.semester !== undefined && fm.semester !== null && fm.semester !== '' ? fm.semester : undefined,
    year: fm.year !== undefined && fm.year !== null && fm.year !== '' ? fm.year : undefined,
    term: fm.term ? String(fm.term).trim() : undefined,
    anki: fm.anki !== undefined && fm.anki !== null && fm.anki !== '' ? String(fm.anki).trim() : undefined,
    icon:
      resolvedLessonIcon.source !== 'fallback'
        ? resolvedLessonIcon.value
        : fm.icon
          ? normalizeItemIcon(fm.icon)
          : undefined,
    iconColor: resolvedLessonIcon.color,
    quizDate,
    quizRaw,
    quizName: fm.quiz_name ? String(fm.quiz_name).trim() : undefined,
    quizScore: parseOptionalNumber(fm.quiz_score),
    quizTotal: parseOptionalNumber(fm.quiz_total),
    quizDone: fm.quiz_done === true ? true : fm.quiz_done === false ? false : null,
    lastEditedISO: new Date(abs.stat.mtime).toISOString(),
  };

  // 3. Collect sibling lessons & sort in true numeric sequence (unit → sub_unit → topic)
  const siblingPaths = new Set<string>([abs.path]);
  const siblings: LessonNavTarget[] = [];
  const parentLessonFolder = pfm.lesson_folder
    ? String(pfm.lesson_folder).trim().replace(/^\/+|\/+$/g, '')
    : '';
  const fallbackFolder = abs.parent?.path ?? '';

  for (const f of mdFiles) {
    const lfm = app.metadataCache.getFileCache(f)?.frontmatter;
    if (!lfm || String(lfm.type ?? '').toLowerCase() !== 'lesson') continue;

    if (targetNorm) {
      const lNorm = normCode(lfm.course_number);
      const lCompact = compactCode(lfm.course_number);
      if (lNorm !== targetNorm && lCompact !== targetCompact) continue;

      if (
        meta.year !== undefined &&
        lfm.year !== undefined &&
        lfm.year !== null &&
        lfm.year !== '' &&
        String(lfm.year).trim() !== String(meta.year).trim()
      ) {
        continue;
      }
      if (
        meta.semester !== undefined &&
        lfm.semester !== undefined &&
        lfm.semester !== null &&
        lfm.semester !== '' &&
        String(lfm.semester).trim() !== String(meta.semester).trim()
      ) {
        continue;
      }
      if (
        meta.term &&
        lfm.term &&
        String(lfm.term).trim().toLowerCase() !== meta.term.toLowerCase()
      ) {
        continue;
      }
      if (parentLessonFolder && !f.path.startsWith(`${parentLessonFolder}/`) && f.path !== abs.path) {
        // Still allow if same course_number in same parent folder
        if (fallbackFolder && (f.parent?.path ?? '') !== fallbackFolder) continue;
      }
    } else if ((f.parent?.path ?? '') !== fallbackFolder) {
      continue;
    }

    siblingPaths.add(f.path);
    siblings.push({
      id: f.path,
      path: f.path,
      topic: String(lfm.topic ?? f.basename).trim(),
      unit: Number(lfm.unit ?? 1) || 1,
      subUnit:
        lfm.sub_unit !== null && lfm.sub_unit !== undefined && lfm.sub_unit !== ''
          ? String(lfm.sub_unit).trim()
          : undefined,
      status: normalizeLessonStatus(lfm.status),
    });
  }

  const ordered = sortLessonsInSequence(siblings);
  const curIdx = ordered.findIndex((s) => s.path === abs.path);
  const prevLesson = curIdx > 0 ? ordered[curIdx - 1] : null;
  const nextLesson = curIdx >= 0 && curIdx < ordered.length - 1 ? ordered[curIdx + 1] : null;

  // 4. Collect ONLY notes directly connected to this lesson:
  //    (a) frontmatter `related: []` wikilinks (highest priority, removable)
  //    (b) direct outgoing wikilinks in this lesson body (`resolvedLinks[abs.path]`)
  //    (c) direct incoming backlinks from other notes (`resolvedLinks[other][abs.path]`)
  //    Sibling lessons & parent subject are excluded from auto outlinks/backlinks
  //    unless explicitly listed in `related: []`.
  const connectedNotes: LessonConnectedNote[] = [];
  const seenConnected = new Set<string>([abs.path.toLowerCase()]);

  const pushFileNote = (
    file: TFile,
    relation: LessonConnectedNote['relation'],
    removable: boolean,
    rawLink?: string,
    overrideTitle?: string,
  ) => {
    const key = file.path.toLowerCase();
    if (seenConnected.has(key)) return;
    seenConnected.add(key);

    const nfm = app.metadataCache.getFileCache(file)?.frontmatter;
    const resolvedIcon = iconResolver.resolveForPath(file.path, {
      frontmatterIcon: nfm?.icon,
      allowParentFolderFallback: false,
      fallback: 'file-text',
    });

    connectedNotes.push({
      path: file.path,
      title: overrideTitle || String(nfm?.title ?? nfm?.topic ?? file.basename).trim(),
      relation,
      rawLink,
      removable,
      exists: true,
      icon: resolvedIcon.value,
      iconColor: resolvedIcon.color,
      color: nfm?.color ? normalizeSubjectColor(nfm.color, 'teal') : undefined,
      lastEditedLabel: formatRelativeEdit(new Date(file.stat.mtime).toISOString(), todayISO),
    });
  };

  // (a) Explicit frontmatter `related`
  const rawRelated = Array.isArray(fm.related) ? fm.related : fm.related ? [fm.related] : [];
  for (const entry of rawRelated) {
    const parsed = parseProjectLink(entry);
    if (!parsed) continue;
    const dest = app.metadataCache.getFirstLinkpathDest(parsed.path, abs.path);
    if (dest instanceof TFile) {
      pushFileNote(dest, 'related', true, parsed.rawLink, parsed.display);
    } else {
      const key = parsed.path.toLowerCase();
      if (seenConnected.has(key)) continue;
      seenConnected.add(key);
      connectedNotes.push({
        path: parsed.path,
        title: parsed.display,
        relation: 'related',
        rawLink: parsed.rawLink,
        removable: true,
        exists: false,
        icon: 'file-text',
      });
    }
  }

  const isExcludedAutoLink = (targetPath: string): boolean => {
    if (targetPath === abs.path) return true;
    if (parentFile && targetPath === parentFile.path) return true;
    if (siblingPaths.has(targetPath)) return true;
    return false;
  };

  // (b) Direct outgoing resolved wikilinks
  const resolvedLinks = app.metadataCache.resolvedLinks ?? {};
  const outgoing = resolvedLinks[abs.path] ?? {};
  for (const outPath of Object.keys(outgoing)) {
    if (isExcludedAutoLink(outPath)) continue;
    const target = app.vault.getAbstractFileByPath(outPath);
    if (target instanceof TFile && target.extension.toLowerCase() === 'md') {
      pushFileNote(target, 'outlink', false);
    }
  }

  // (c) Direct incoming backlinks
  for (const [otherPath, targets] of Object.entries(resolvedLinks)) {
    if (!targets || !targets[abs.path]) continue;
    if (isExcludedAutoLink(otherPath)) continue;
    const source = app.vault.getAbstractFileByPath(otherPath);
    if (source instanceof TFile && source.extension.toLowerCase() === 'md') {
      pushFileNote(source, 'backlink', false);
    }
  }

  return {
    meta,
    parent,
    prevLesson,
    nextLesson,
    sequenceIndex: curIdx >= 0 ? curIdx + 1 : 1,
    sequenceTotal: ordered.length,
    connectedNotes,
  };
}

export const LessonNoteHost: React.FC<LessonNoteHostProps> = ({
  app,
  sourcePath,
  getSettings,
  subscribeRefresh,
}) => {
  const [snapshot, setSnapshot] = useState<LessonSnapshot | null>(() =>
    buildLessonSnapshot(app, sourcePath, getSettings()),
  );
  const [pageMargin, setPageMargin] = useState<PageMarginPreset>(() =>
    normalizePageMargin(getSettings().subjectPageMargin ?? 'balanced'),
  );
  const [obsidianDark, setObsidianDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.body.classList.contains('theme-dark') : false,
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return undefined;
    }
    const syncTheme = () => {
      setObsidianDark(document.body.classList.contains('theme-dark'));
    };
    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const refresh = useCallback(() => {
    setSnapshot(buildLessonSnapshot(app, sourcePath, getSettings()));
    setPageMargin(normalizePageMargin(getSettings().subjectPageMargin ?? 'balanced'));
  }, [app, sourcePath, getSettings]);

  useEffect(() => {
    refresh();
    return subscribeRefresh(refresh);
  }, [refresh, subscribeRefresh]);

  const handleSearchVaultNotes = useCallback(
    (query: string): VaultSearchCandidate[] => {
      const q = query.trim().toLowerCase();
      const files = app.vault.getMarkdownFiles();
      const matches: VaultSearchCandidate[] = [];
      for (const file of files) {
        if (file.path === sourcePath) continue;
        if (
          q &&
          !file.basename.toLowerCase().includes(q) &&
          !file.path.toLowerCase().includes(q)
        ) {
          continue;
        }
        matches.push({
          path: file.path,
          basename: file.basename,
          folderLabel: file.parent?.path || 'Vault root',
        });
        if (matches.length >= 24) break;
      }
      return matches.sort((a, b) => a.basename.localeCompare(b.basename));
    },
    [app, sourcePath],
  );

  const handleResolveAssetUrl = useCallback(
    (raw: string): string | undefined => {
      const trimmed = raw.trim();
      if (!trimmed) return undefined;
      if (/^(data:image\/|https?:\/\/|app:\/\/|capacitor:\/\/)/i.test(trimmed)) {
        return trimmed;
      }
      const clean = trimmed.replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
      if (!clean) return undefined;
      const direct = app.vault.getAbstractFileByPath(clean);
      if (direct instanceof TFile) return app.vault.getResourcePath(direct);
      const linked = app.metadataCache.getFirstLinkpathDest(clean, sourcePath);
      if (linked instanceof TFile) return app.vault.getResourcePath(linked);
      return undefined;
    },
    [app, sourcePath],
  );

  const pluginSettings = getSettings();
  const animationMode = pluginSettings.animationMode ?? 'full';
  const fontMode = pluginSettings.fontMode ?? 'arcade';
  const outlineMode = pluginSettings.outlineMode ?? 'full';
  const rootClasses = getAppearanceRootClasses({
    isDark: obsidianDark,
    animationMode,
    fontMode,
    outlineMode,
  });

  if (!snapshot) {
    return (
      <div className={`pa-root ${rootClasses}`}>
        <div className="rounded-2xl border-2 border-outline bg-surface-card p-3.5 text-sm text-muted-foreground">
          Pocket Arcade could not resolve the current lesson note for this{' '}
          <code>lesson</code> block.
        </div>
      </div>
    );
  }

  const today = iso(new Date());

  return (
    <MotionConfig reducedMotion={animationMode === 'none' ? 'always' : 'user'}>
      <div className={`pa-root ${rootClasses}`}>
        <LessonNoteView
          meta={snapshot.meta}
          parent={snapshot.parent}
          today={today}
          prevLesson={snapshot.prevLesson}
          nextLesson={snapshot.nextLesson}
          sequenceIndex={snapshot.sequenceIndex}
          sequenceTotal={snapshot.sequenceTotal}
          connectedNotes={snapshot.connectedNotes}
          pageMargin={pageMargin}
          onOpenNote={(notePath, newLeaf) => {
            void openNoteInVault(app, notePath, newLeaf);
          }}
          onChangeStatus={(next: LessonStatus) => {
            setSnapshot((prev) =>
              prev ? { ...prev, meta: { ...prev.meta, status: next } } : prev,
            );
            void setLessonStatusInVault(app, snapshot.meta.notePath, next);
          }}
          onChangeConfidence={(next: ConfidenceLevel | undefined) => {
            setSnapshot((prev) =>
              prev ? { ...prev, meta: { ...prev.meta, confidence: next } } : prev,
            );
            void setLessonConfidenceInVault(
              app,
              snapshot.meta.notePath,
              next,
              snapshot.meta.confidenceFormat,
            );
          }}
          onSaveQuickQuiz={(patch: LessonQuickQuizPatch) => {
            setSnapshot((prev) =>
              prev
                ? {
                    ...prev,
                    meta: {
                      ...prev.meta,
                      quizDate: patch.quizDate ?? undefined,
                      quizScore: patch.quizScore ?? undefined,
                      quizTotal: patch.quizTotal ?? undefined,
                      quizDone: patch.quizDone,
                    },
                  }
                : prev,
            );
            void setLessonQuizPropsInVault(app, snapshot.meta.notePath, {
              quizDate: patch.quizDate,
              quizName: snapshot.meta.quizName ?? null,
              quizScore: patch.quizScore,
              quizTotal: patch.quizTotal,
              quizDone: patch.quizDone,
            });
          }}
          onSearchVaultNotes={handleSearchVaultNotes}
          onLinkRelatedNote={async (cand: VaultSearchCandidate) => {
            const linkTarget = cand.path.replace(/\.md$/i, '');
            const rawLink = `[[${linkTarget}|${cand.basename}]]`;
            await updateLessonRelatedInVault(app, snapshot.meta.notePath, (cur) => {
              const exists = cur.some(
                (item) =>
                  parseProjectLink(item)?.path.replace(/\.md$/i, '').toLowerCase() ===
                  linkTarget.toLowerCase(),
              );
              return exists ? cur : [...cur, rawLink];
            });
            window.setTimeout(refresh, 150);
          }}
          onUnlinkRelatedNote={async (note: LessonConnectedNote) => {
            const targetNorm = note.path.replace(/\.md$/i, '').toLowerCase();
            setSnapshot((prev) =>
              prev
                ? {
                    ...prev,
                    connectedNotes: prev.connectedNotes.filter(
                      (n) => !(n.relation === 'related' && n.path === note.path),
                    ),
                  }
                : prev,
            );
            await updateLessonRelatedInVault(app, snapshot.meta.notePath, (cur) =>
              cur.filter((item) => {
                if (note.rawLink && item === note.rawLink) return false;
                const p = parseProjectLink(item);
                return p?.path.replace(/\.md$/i, '').toLowerCase() !== targetNorm;
              }),
            );
          }}
          onResolveAssetUrl={handleResolveAssetUrl}
        />
      </div>
    </MotionConfig>
  );
};
