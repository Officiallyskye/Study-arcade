import React, { useCallback, useEffect, useState } from 'react';
import { App, Component, MarkdownRenderer, TFile, TFolder } from 'obsidian';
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
  GbaLcdTintId,
  GbaShellId,
  GbaStickerId,
  NewLessonPayload,
  QuizUpdatePayload,
  SubjectCollectionItemMeta,
  SubjectColorPreset,
  SubjectExamPlans,
  SubjectItemIconId,
  SubjectLessonRecord,
  SubjectNoteMetadata,
  SubjectProjectItem,
  VaultImageCandidate,
  VaultSearchCandidate,
  normalizeExamPlans,
  normalizeGbaLcd,
  normalizeGbaShell,
  normalizeGbaSticker,
  normalizeItemIcon,
  normalizeLessonStatus,
  normalizeSubjectColor,
  parseDualConfidence,
  parseProjectLink,
  stripFrontmatter,
} from '@/src/lib/subject-note';
import { SubjectNoteView } from '@/src/components/arcade/SubjectNoteView';
import { createSyncIconResolver } from './iconize';
import { HubPluginSettings } from './types';
import {
  createActivityNoteInVault,
  createLessonNoteInVault,
  createProjectNoteInVault,
  openNoteInVault,
  setLessonConfidenceInVault,
  setLessonIconInVault,
  setLessonQuizPropsInVault,
  setLessonStatusInVault,
  setSubjectFrontmatterProp,
  updateSubjectActivitiesInVault,
  updateSubjectItemMetaInVault,
  updateSubjectProjectsInVault,
} from './vault-actions';

interface SubjectNoteHostProps {
  app: App;
  sourcePath: string;
  blockSource: string;
  getSettings: () => HubPluginSettings;
  saveSettings?: (next: Partial<HubPluginSettings>) => Promise<void>;
  subscribeRefresh: (cb: () => void) => () => void;
}

interface Snapshot {
  meta: SubjectNoteMetadata;
  lessons: SubjectLessonRecord[];
  projects: SubjectProjectItem[];
  activities: SubjectProjectItem[];
  folderMissing: boolean;
  emptyDiagnostic?: string;
}

function normalizeQuizDate(raw: unknown): { date?: string; raw?: string } {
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

function parseCourseOverride(blockSource: string): string | null {
  const match = blockSource.match(/^\s*course\s*:\s*(.+)$/im);
  return match ? match[1].trim() : null;
}

function resolveCoverUrl(app: App, rawImage: unknown, sourcePath: string): string | undefined {
  if (typeof rawImage !== 'string' || !rawImage.trim()) return undefined;
  const trimmed = rawImage.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const linkMatch = trimmed.match(/\[\[([^\]|]+)/);
  const linkTarget = (linkMatch ? linkMatch[1] : trimmed).trim();
  const dest = app.metadataCache.getFirstLinkpathDest(linkTarget, sourcePath);
  if (dest instanceof TFile) {
    return app.vault.getResourcePath(dest);
  }
  return undefined;
}

function normCode(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function buildSnapshot(
  app: App,
  sourcePath: string,
  blockSource: string,
  settings: HubPluginSettings,
): Snapshot | null {
  const iconResolver = createSyncIconResolver(app, {
    readIconize: settings.readIconizeIcons,
    readNotebookNavigator: settings.readNotebookNavigatorIcons,
  });

  const overrideCode = parseCourseOverride(blockSource);
  let targetFile: TFile | null = null;

  if (overrideCode) {
    const targetKey = normCode(overrideCode);
    targetFile =
      app.vault.getMarkdownFiles().find((f) => {
        const fm = app.metadataCache.getFileCache(f)?.frontmatter;
        return fm?.type === 'subject' && normCode(fm.course_number) === targetKey;
      }) ?? null;
  } else {
    const abs = app.vault.getAbstractFileByPath(sourcePath);
    if (abs instanceof TFile) targetFile = abs;
  }

  if (!targetFile) return null;

  const fm = app.metadataCache.getFileCache(targetFile)?.frontmatter ?? {};
  const courseNumber = String(fm.course_number ?? targetFile.basename).trim();
  const id = courseNumber.toLowerCase().replace(/[^a-z0-9]+/g, '') || targetFile.basename;
  const courseTitle = String(fm.course_title ?? targetFile.basename).trim();
  const taskTag = String(fm.task_tag ?? id).replace(/^#/, '').trim();
  const term = String(fm.term ?? 'final').trim().toLowerCase() || 'final';
  const lessonFolder = String(fm.lesson_folder ?? '01 - BS Nursing')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  const lessonTemplate = String(
    fm.lesson_template ?? 'Templates/Lesson Template (Unit).md',
  ).trim();
  const showScores = fm.show_scores === false ? false : true;
  const ankiDefault = fm.anki === false ? false : true;

  const resolvedSubjectIcon = iconResolver.resolveForPath(targetFile.path, {
    frontmatterIcon: fm.icon,
    allowParentFolderFallback: true,
    fallback: 'book-open',
  });

  const meta: SubjectNoteMetadata = {
    id,
    notePath: targetFile.path,
    courseNumber,
    courseTitle,
    icon: resolvedSubjectIcon.value,
    iconColor: resolvedSubjectIcon.color,
    taskTag,
    year: fm.year !== null && fm.year !== undefined && fm.year !== '' ? fm.year : undefined,
    semester:
      fm.semester !== null && fm.semester !== undefined && fm.semester !== ''
        ? fm.semester
        : undefined,
    units: fm.units !== null && fm.units !== undefined && fm.units !== '' ? fm.units : undefined,
    instructor: fm.instructor ? String(fm.instructor).trim() : undefined,
    room: fm.room ? String(fm.room).trim() : undefined,
    color: normalizeSubjectColor(fm.color, 'orange'),
    term,
    lessonFolder,
    lessonTemplate,
    showScores,
    ankiDefault,
    term1: fm.term_1 !== null && fm.term_1 !== undefined && fm.term_1 !== '' ? String(fm.term_1) : undefined,
    term2: fm.term_2 !== null && fm.term_2 !== undefined && fm.term_2 !== '' ? String(fm.term_2) : undefined,
    coverUrl: resolveCoverUrl(app, fm.image, targetFile.path),
    gbaShell: fm.gba_shell
      ? normalizeGbaShell(fm.gba_shell, normalizeSubjectColor(fm.color, 'orange'))
      : undefined,
    gbaLcd: fm.gba_lcd ? normalizeGbaLcd(fm.gba_lcd) : undefined,
    gbaModel:
      typeof fm.gba_model === 'string' && fm.gba_model.trim()
        ? fm.gba_model.trim()
        : undefined,
    gbaSticker: fm.gba_sticker ? normalizeGbaSticker(fm.gba_sticker) : undefined,
    gbaDetailed: fm.gba_detailed === true,
    gbaScanlines: fm.gba_scanlines === false ? false : true,
    examPlans: fm.exam_plans ? normalizeExamPlans(fm.exam_plans) : undefined,
  };

  const folderAbstract = lessonFolder
    ? app.vault.getAbstractFileByPath(lessonFolder)
    : null;
  const folderMissing = Boolean(lessonFolder) && !(folderAbstract instanceof TFolder);

  const lessons: SubjectLessonRecord[] = [];
  let inFolderLessonCount = 0;
  let courseMatchCount = 0;
  let termMismatchCount = 0;
  const targetCourseNorm = normCode(courseNumber);
  const targetCourseCompact = id;

  if (!folderMissing) {
    const mdFiles = app.vault.getMarkdownFiles();
    for (const file of mdFiles) {
      if (
        lessonFolder &&
        file.path !== lessonFolder &&
        !file.path.startsWith(`${lessonFolder}/`)
      ) {
        continue;
      }
      const lfm = app.metadataCache.getFileCache(file)?.frontmatter;
      if (!lfm || String(lfm.type ?? '').toLowerCase() !== 'lesson') continue;
      inFolderLessonCount++;

      const lCourse = normCode(lfm.course_number);
      const lCourseCompact = lCourse.replace(/[^a-z0-9]+/g, '');
      if (lCourse !== targetCourseNorm && lCourseCompact !== targetCourseCompact) {
        continue;
      }
      courseMatchCount++;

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
        meta.year !== undefined &&
        lfm.year !== undefined &&
        lfm.year !== null &&
        lfm.year !== '' &&
        String(lfm.year).trim() !== String(meta.year).trim()
      ) {
        continue;
      }
      if (term !== 'all' && lfm.term !== undefined && lfm.term !== null && lfm.term !== '') {
        if (String(lfm.term).trim().toLowerCase() !== term) {
          termMismatchCount++;
          continue;
        }
      }

      const { level: confidence, format: confidenceFormat } = parseDualConfidence(
        lfm.confidence,
      );
      const { date: quizDate, raw: quizRaw } = normalizeQuizDate(lfm.quiz);
      const quizDone =
        lfm.quiz_done === true ? true : lfm.quiz_done === false ? false : null;

      const resolvedLessonIcon = iconResolver.resolveForPath(file.path, {
        frontmatterIcon: lfm.icon,
        allowParentFolderFallback: false,
        fallback: '',
      });

      lessons.push({
        id: file.path,
        path: file.path,
        topic: String(lfm.topic ?? file.basename).trim(),
        unit: Number(lfm.unit ?? 1) || 1,
        subUnit:
          lfm.sub_unit !== null && lfm.sub_unit !== undefined && lfm.sub_unit !== ''
            ? String(lfm.sub_unit).trim()
            : undefined,
        status: normalizeLessonStatus(lfm.status),
        confidence,
        confidenceFormat,
        icon:
          resolvedLessonIcon.source !== 'fallback'
            ? resolvedLessonIcon.value
            : lfm.icon
              ? normalizeItemIcon(lfm.icon)
              : undefined,
        iconColor: resolvedLessonIcon.color,
        quizDate,
        quizRaw,
        quizName: lfm.quiz_name ? String(lfm.quiz_name).trim() : undefined,
        quizScore: parseOptionalNumber(lfm.quiz_score),
        quizTotal: parseOptionalNumber(lfm.quiz_total),
        quizDone,
        quizPointers:
          typeof lfm.quiz_pointers === 'string' && lfm.quiz_pointers.trim()
            ? lfm.quiz_pointers.trim()
            : undefined,
        lastEditedISO: new Date(file.stat.mtime).toISOString(),
      });
    }
  }

  let emptyDiagnostic: string | undefined;
  if (lessons.length === 0) {
    if (folderMissing) {
      emptyDiagnostic = `Folder "${lessonFolder}" was not found. Use + New to create it automatically, or update lesson_folder in frontmatter.`;
    } else if (termMismatchCount > 0) {
      emptyDiagnostic = `Found ${termMismatchCount} lesson note${termMismatchCount === 1 ? '' : 's'} for ${courseNumber} under a different term. Set term: all in frontmatter to show everything.`;
    } else if (inFolderLessonCount > 0 && courseMatchCount === 0) {
      emptyDiagnostic = `Found ${inFolderLessonCount} lesson note${inFolderLessonCount === 1 ? '' : 's'} in "${lessonFolder}", but none matched course_number: ${courseNumber}.`;
    } else {
      emptyDiagnostic = `Scanning "${lessonFolder}" for type: lesson with course_number: ${courseNumber}. Tap + New to create your first lesson.`;
    }
  }

  const rawItemMeta =
    fm.item_meta && typeof fm.item_meta === 'object' && !Array.isArray(fm.item_meta)
      ? (fm.item_meta as Record<string, SubjectCollectionItemMeta>)
      : {};

  const lookupItemMeta = (
    resolvedPath: string,
    parsedPath: string,
    display: string,
  ): SubjectCollectionItemMeta | undefined => {
    const noExt = resolvedPath.replace(/\.md$/i, '');
    return (
      rawItemMeta[resolvedPath] ??
      rawItemMeta[noExt] ??
      rawItemMeta[parsedPath] ??
      rawItemMeta[display]
    );
  };

  const resolveLinkList = (
    rawVal: unknown,
    kind: 'project' | 'activity',
  ): SubjectProjectItem[] => {
    const rawList = Array.isArray(rawVal) ? rawVal : rawVal ? [rawVal] : [];
    const out: SubjectProjectItem[] = [];
    const seen = new Set<string>();
    for (const entry of rawList) {
      const parsed = parseProjectLink(entry);
      if (!parsed) continue;
      const key = parsed.path.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const dest = app.metadataCache.getFirstLinkpathDest(parsed.path, targetFile.path);
      const exists = dest instanceof TFile;
      const resolvedPath = exists ? dest.path : parsed.path;
      const extra = lookupItemMeta(resolvedPath, parsed.path, parsed.display);
      const destFm = exists ? app.metadataCache.getFileCache(dest)?.frontmatter : undefined;
      const resolvedItemIcon = iconResolver.resolveForPath(resolvedPath, {
        frontmatterIcon: extra?.icon ?? destFm?.icon,
        allowParentFolderFallback: false,
        fallback: '',
      });
      out.push({
        key: parsed.rawLink,
        path: resolvedPath,
        display: parsed.display,
        rawLink: parsed.rawLink,
        exists,
        kind,
        icon:
          resolvedItemIcon.source !== 'fallback'
            ? resolvedItemIcon.value
            : extra?.icon
              ? normalizeItemIcon(extra.icon)
              : undefined,
        iconColor: resolvedItemIcon.color,
        color: extra?.color ? normalizeSubjectColor(extra.color, 'blue') : undefined,
        due: typeof extra?.due === 'string' && extra.due.trim() ? extra.due.trim() : undefined,
        done: typeof extra?.done === 'boolean' ? extra.done : undefined,
        lastEditedLabel: exists
          ? formatRelativeEdit(new Date(dest.stat.mtime).toISOString(), iso(new Date()))
          : 'Missing note',
      });
    }
    return out;
  };

  const projects = resolveLinkList(fm.projects, 'project');
  const activities = resolveLinkList(fm.activities, 'activity');

  return {
    meta,
    lessons,
    projects,
    activities,
    folderMissing,
    emptyDiagnostic,
  };
}

export const SubjectNoteHost: React.FC<SubjectNoteHostProps> = ({
  app,
  sourcePath,
  blockSource,
  getSettings,
  saveSettings,
  subscribeRefresh,
}) => {
  const [pageMargin, setPageMargin] = useState<PageMarginPreset>(() =>
    normalizePageMargin(getSettings().subjectPageMargin ?? 'balanced'),
  );
  const [snapshot, setSnapshot] = useState<Snapshot | null>(() =>
    buildSnapshot(app, sourcePath, blockSource, getSettings()),
  );
  const [refreshTick, setRefreshTick] = useState(0);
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
    setSnapshot(buildSnapshot(app, sourcePath, blockSource, getSettings()));
    setPageMargin(normalizePageMargin(getSettings().subjectPageMargin ?? 'balanced'));
    setRefreshTick((t) => t + 1);
  }, [app, sourcePath, blockSource, getSettings]);

  const handleRenderLessonMarkdown = useCallback(
    async (containerEl: HTMLElement, lessonPath: string) => {
      containerEl.innerHTML = '';
      const abs = app.vault.getAbstractFileByPath(lessonPath);
      if (!(abs instanceof TFile)) {
        return { empty: true, cleanup: () => {} };
      }

      const raw = await app.vault.cachedRead(abs);
      const body = stripFrontmatter(raw).trim();
      if (!body) {
        return { empty: true, cleanup: () => {} };
      }

      const comp = new Component();
      comp.load();
      await MarkdownRenderer.render(app, body, containerEl, lessonPath, comp);

      const onClick = (ev: MouseEvent) => {
        const target = ev.target as HTMLElement | null;
        const anchor = target?.closest('a.internal-link') as HTMLAnchorElement | null;
        if (!anchor) return;
        const href = anchor.getAttribute('data-href') ?? anchor.getAttribute('href');
        if (!href) return;
        ev.preventDefault();
        void app.workspace.openLinkText(href, lessonPath, ev.metaKey || ev.ctrlKey);
      };

      containerEl.addEventListener('click', onClick);

      return {
        empty: false,
        cleanup: () => {
          containerEl.removeEventListener('click', onClick);
          comp.unload();
        },
      };
    },
    [app],
  );

  useEffect(() => {
    refresh();
    return subscribeRefresh(refresh);
  }, [refresh, subscribeRefresh]);

  // Embedded Subject Notes sit directly on Obsidian's real Markdown canvas,
  // so text polarity must always match Obsidian's active light/dark theme.
  const isDark = obsidianDark;
  const today = iso(new Date());

  const handleSearchVaultNotes = useCallback(
    (query: string): VaultSearchCandidate[] => {
      const q = query.trim().toLowerCase();
      const files = app.vault.getMarkdownFiles();
      const matches: VaultSearchCandidate[] = [];
      for (const file of files) {
        if (snapshot && file.path === snapshot.meta.notePath) continue;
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
    [app, snapshot],
  );

  const handleSearchVaultImages = useCallback(
    (query: string): VaultImageCandidate[] => {
      const q = query.trim().toLowerCase();
      const imageExts = new Set(['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif', 'avif', 'ico', 'bmp']);
      const files = app.vault.getFiles();
      const matches: VaultImageCandidate[] = [];
      for (const file of files) {
        const ext = file.extension.toLowerCase();
        if (!imageExts.has(ext)) continue;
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
          extension: ext,
          folderLabel: file.parent?.path || 'Vault root',
          previewUrl: app.vault.getResourcePath(file),
        });
        if (matches.length >= 25) break;
      }
      return matches.sort((a, b) => a.basename.localeCompare(b.basename));
    },
    [app],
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
      const linked = app.metadataCache.getFirstLinkpathDest(
        clean,
        snapshot?.meta.notePath ?? sourcePath,
      );
      if (linked instanceof TFile) return app.vault.getResourcePath(linked);
      return undefined;
    },
    [app, snapshot, sourcePath],
  );

  const pluginSettings = getSettings();
  const animationMode = pluginSettings.animationMode ?? 'full';
  const fontMode = pluginSettings.fontMode ?? 'arcade';
  const outlineMode = pluginSettings.outlineMode ?? 'full';
  const rootClasses = getAppearanceRootClasses({
    isDark,
    animationMode,
    fontMode,
    outlineMode,
  });

  if (!snapshot) {
    return (
      <div className={`pa-root ${rootClasses}`}>
        <div className="rounded-2xl border-2 border-outline bg-surface-card p-4 text-sm text-muted-foreground">
          Pocket Arcade could not resolve the target subject note for this{' '}
          <code>subject</code> block.
        </div>
      </div>
    );
  }

  const { meta, lessons, projects, activities, folderMissing, emptyDiagnostic } = snapshot;

  return (
    <MotionConfig reducedMotion={animationMode === 'none' ? 'always' : 'user'}>
      <div className={`pa-root ${rootClasses}`}>
        <SubjectNoteView
          meta={meta}
          lessons={lessons}
          projects={projects}
          activities={activities}
          today={today}
          folderMissing={folderMissing}
          emptyDiagnostic={emptyDiagnostic}
          refreshTick={refreshTick}
          pageMargin={pageMargin}
          onChangePageMargin={(nextMargin) => {
            setPageMargin(nextMargin);
            void saveSettings?.({ subjectPageMargin: nextMargin });
          }}
          onRenderLessonMarkdown={handleRenderLessonMarkdown}
        onOpenNote={(notePath, newLeaf) => {
          void openNoteInVault(app, notePath, newLeaf);
        }}
        onChangeColor={(color: SubjectColorPreset) => {
          setSnapshot((prev) =>
            prev ? { ...prev, meta: { ...prev.meta, color } } : prev,
          );
          void setSubjectFrontmatterProp(app, meta.notePath, 'color', color);
        }}
        onToggleShowScores={(show: boolean) => {
          setSnapshot((prev) =>
            prev ? { ...prev, meta: { ...prev.meta, showScores: show } } : prev,
          );
          void setSubjectFrontmatterProp(app, meta.notePath, 'show_scores', show);
        }}
        onChangeGbaConfig={(patch: {
          gbaShell?: GbaShellId;
          gbaLcd?: GbaLcdTintId;
          gbaModel?: string;
          gbaSticker?: GbaStickerId;
          gbaDetailed?: boolean;
          gbaScanlines?: boolean;
          showScores?: boolean;
        }) => {
          const syncColors = getSettings().syncDeckColors !== false;
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  meta: {
                    ...prev.meta,
                    ...patch,
                    ...(patch.gbaShell !== undefined && syncColors
                      ? { color: normalizeSubjectColor(patch.gbaShell, prev.meta.color) }
                      : {}),
                  },
                }
              : prev,
          );
          if (patch.gbaShell !== undefined) {
            void setSubjectFrontmatterProp(app, meta.notePath, 'gba_shell', patch.gbaShell);
            if (syncColors) {
              void setSubjectFrontmatterProp(
                app,
                meta.notePath,
                'color',
                normalizeSubjectColor(patch.gbaShell, meta.color),
              );
            }
          }
          if (patch.gbaLcd !== undefined) {
            void setSubjectFrontmatterProp(app, meta.notePath, 'gba_lcd', patch.gbaLcd);
          }
          if (patch.gbaModel !== undefined) {
            const clean = patch.gbaModel.trim();
            void setSubjectFrontmatterProp(
              app,
              meta.notePath,
              'gba_model',
              clean || undefined,
            );
          }
          if (patch.gbaSticker !== undefined) {
            void setSubjectFrontmatterProp(app, meta.notePath, 'gba_sticker', patch.gbaSticker);
          }
          if (patch.gbaDetailed !== undefined) {
            void setSubjectFrontmatterProp(app, meta.notePath, 'gba_detailed', patch.gbaDetailed);
          }
          if (patch.gbaScanlines !== undefined) {
            void setSubjectFrontmatterProp(app, meta.notePath, 'gba_scanlines', patch.gbaScanlines);
          }
          if (patch.showScores !== undefined) {
            void setSubjectFrontmatterProp(app, meta.notePath, 'show_scores', patch.showScores);
          }
        }}
        onChangeLessonStatus={(lessonId: string, nextStatus: LessonStatus) => {
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  lessons: prev.lessons.map((l) =>
                    l.id === lessonId ? { ...l, status: nextStatus } : l,
                  ),
                }
              : prev,
          );
          void setLessonStatusInVault(app, lessonId, nextStatus);
        }}
        onChangeLessonConfidence={(
          lessonId: string,
          confidence: ConfidenceLevel | undefined,
        ) => {
          const target = lessons.find((l) => l.id === lessonId);
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  lessons: prev.lessons.map((l) =>
                    l.id === lessonId ? { ...l, confidence } : l,
                  ),
                }
              : prev,
          );
          void setLessonConfidenceInVault(
            app,
            lessonId,
            confidence,
            target?.confidenceFormat,
          );
        }}
        onChangeLessonIcon={(lessonId: string, icon: SubjectItemIconId) => {
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  lessons: prev.lessons.map((l) =>
                    l.id === lessonId ? { ...l, icon } : l,
                  ),
                }
              : prev,
          );
          void setLessonIconInVault(app, lessonId, icon);
        }}
        onCreateLesson={async (payload: NewLessonPayload) => {
          const err = await createLessonNoteInVault(app, meta, payload, today);
          if (!err) {
            window.setTimeout(refresh, 250);
          }
          return err;
        }}
        onSaveQuiz={async (payload: QuizUpdatePayload) => {
          const selectedSet = new Set(payload.lessonIds);
          const removedIds = payload.previousLessonIds.filter(
            (id) => !selectedSet.has(id),
          );

          setSnapshot((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              lessons: prev.lessons.map((l) => {
                if (selectedSet.has(l.id)) {
                  return {
                    ...l,
                    quizDate: payload.quizDate ?? undefined,
                    quizRaw: undefined,
                    quizName: payload.quizName ?? undefined,
                    quizScore: payload.quizScore ?? undefined,
                    quizTotal: payload.quizTotal ?? undefined,
                    quizDone: payload.quizDone,
                    quizPointers: payload.quizPointers ?? undefined,
                  };
                }
                if (removedIds.includes(l.id)) {
                  return {
                    ...l,
                    quizDate: undefined,
                    quizRaw: undefined,
                    quizName: undefined,
                    quizScore: undefined,
                    quizTotal: undefined,
                    quizDone: null,
                    quizPointers: undefined,
                  };
                }
                return l;
              }),
            };
          });

          await Promise.all([
            ...payload.lessonIds.map((id) =>
              setLessonQuizPropsInVault(app, id, {
                quizDate: payload.quizDate,
                quizName: payload.quizName,
                quizScore: payload.quizScore,
                quizTotal: payload.quizTotal,
                quizDone: payload.quizDone,
                quizPointers: payload.quizPointers ?? null,
              }),
            ),
            ...removedIds.map((id) =>
              setLessonQuizPropsInVault(app, id, {
                quizDate: null,
                quizName: null,
                quizScore: null,
                quizTotal: null,
                quizDone: null,
                quizPointers: null,
              }),
            ),
          ]);
        }}
        onSearchVaultNotes={handleSearchVaultNotes}
        onSearchVaultImages={handleSearchVaultImages}
        onResolveAssetUrl={handleResolveAssetUrl}
        onAddExistingProject={async (candidate: VaultSearchCandidate) => {
          const linkTarget = candidate.path.replace(/\.md$/i, '');
          const rawLink = `[[${linkTarget}|${candidate.basename}]]`;
          setSnapshot((prev) => {
            if (!prev) return prev;
            if (prev.projects.some((p) => p.path === candidate.path)) return prev;
            return {
              ...prev,
              projects: [
                ...prev.projects,
                {
                  key: rawLink,
                  path: candidate.path,
                  display: candidate.basename,
                  rawLink,
                  exists: true,
                  lastEditedLabel: 'Linked just now',
                },
              ],
            };
          });
          await updateSubjectProjectsInVault(app, meta.notePath, (cur) => {
            const exists = cur.some((item) => {
              const p = parseProjectLink(item);
              return (
                p?.path.replace(/\.md$/i, '').toLowerCase() === linkTarget.toLowerCase()
              );
            });
            return exists ? cur : [...cur, rawLink];
          });
        }}
        onCreateProject={async (name: string) => {
          try {
            const file = await createProjectNoteInVault(
              app,
              meta.notePath,
              meta.courseNumber,
              name,
            );
            const linkTarget = file.path.replace(/\.md$/i, '');
            const rawLink = `[[${linkTarget}|${file.basename}]]`;
            await updateSubjectProjectsInVault(app, meta.notePath, (cur) => {
              const exists = cur.some((item) => {
                const p = parseProjectLink(item);
                return (
                  p?.path.replace(/\.md$/i, '').toLowerCase() === linkTarget.toLowerCase()
                );
              });
              return exists ? cur : [...cur, rawLink];
            });
            window.setTimeout(refresh, 200);
            return null;
          } catch (err) {
            return err instanceof Error ? err.message : 'Could not create project note.';
          }
        }}
        onRemoveProject={async (projectKey: string) => {
          const targetParsed = parseProjectLink(projectKey);
          const targetNorm = targetParsed?.path.replace(/\.md$/i, '').toLowerCase();
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  projects: prev.projects.filter((p) => p.key !== projectKey),
                }
              : prev,
          );
          await updateSubjectProjectsInVault(app, meta.notePath, (cur) =>
            cur.filter((item) => {
              if (item === projectKey) return false;
              const p = parseProjectLink(item);
              if (
                targetNorm &&
                p?.path.replace(/\.md$/i, '').toLowerCase() === targetNorm
              ) {
                return false;
              }
              return true;
            }),
          );
        }}
        onAddExistingActivity={async (candidate: VaultSearchCandidate) => {
          const linkTarget = candidate.path.replace(/\.md$/i, '');
          const rawLink = `[[${linkTarget}|${candidate.basename}]]`;
          setSnapshot((prev) => {
            if (!prev) return prev;
            if (prev.activities.some((a) => a.path === candidate.path)) return prev;
            return {
              ...prev,
              activities: [
                ...prev.activities,
                {
                  key: rawLink,
                  path: candidate.path,
                  display: candidate.basename,
                  rawLink,
                  exists: true,
                  kind: 'activity',
                  lastEditedLabel: 'Linked just now',
                },
              ],
            };
          });
          await updateSubjectActivitiesInVault(app, meta.notePath, (cur) => {
            const exists = cur.some((item) => {
              const p = parseProjectLink(item);
              return (
                p?.path.replace(/\.md$/i, '').toLowerCase() === linkTarget.toLowerCase()
              );
            });
            return exists ? cur : [...cur, rawLink];
          });
        }}
        onCreateActivity={async (name: string, opts?: { asProject?: boolean }) => {
          try {
            const file = opts?.asProject
              ? await createProjectNoteInVault(
                  app,
                  meta.notePath,
                  meta.courseNumber,
                  name,
                )
              : await createActivityNoteInVault(
                  app,
                  meta.notePath,
                  meta.courseNumber,
                  name,
                );
            const linkTarget = file.path.replace(/\.md$/i, '');
            const rawLink = `[[${linkTarget}|${file.basename}]]`;
            await updateSubjectActivitiesInVault(app, meta.notePath, (cur) => {
              const exists = cur.some((item) => {
                const p = parseProjectLink(item);
                return (
                  p?.path.replace(/\.md$/i, '').toLowerCase() === linkTarget.toLowerCase()
                );
              });
              return exists ? cur : [...cur, rawLink];
            });
            window.setTimeout(refresh, 200);
            return null;
          } catch (err) {
            return err instanceof Error
              ? err.message
              : opts?.asProject
                ? 'Could not create project note.'
                : 'Could not create activity note.';
          }
        }}
        onRemoveActivity={async (activityKey: string) => {
          const targetParsed = parseProjectLink(activityKey);
          const targetNorm = targetParsed?.path.replace(/\.md$/i, '').toLowerCase();
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  activities: prev.activities.filter((a) => a.key !== activityKey),
                }
              : prev,
          );
          await updateSubjectActivitiesInVault(app, meta.notePath, (cur) =>
            cur.filter((item) => {
              if (item === activityKey) return false;
              const p = parseProjectLink(item);
              if (
                targetNorm &&
                p?.path.replace(/\.md$/i, '').toLowerCase() === targetNorm
              ) {
                return false;
              }
              return true;
            }),
          );
        }}
        onUpdateItemMeta={async (
          itemPath: string,
          patch: SubjectCollectionItemMeta,
        ) => {
          setSnapshot((prev) => {
            if (!prev) return prev;
            const applyPatch = (item: SubjectProjectItem) =>
              item.path === itemPath ? { ...item, ...patch } : item;
            return {
              ...prev,
              projects: prev.projects.map(applyPatch),
              activities: prev.activities.map(applyPatch),
            };
          });
          await updateSubjectItemMetaInVault(app, meta.notePath, itemPath, patch);
        }}
        onSaveExamPlan={async (
          plans: SubjectExamPlans,
          termGrades?: { term1?: string; term2?: string },
        ) => {
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  meta: {
                    ...prev.meta,
                    examPlans: plans,
                    ...(termGrades?.term1 !== undefined
                      ? { term1: termGrades.term1 || undefined }
                      : {}),
                    ...(termGrades?.term2 !== undefined
                      ? { term2: termGrades.term2 || undefined }
                      : {}),
                  },
                }
              : prev,
          );
          await setSubjectFrontmatterProp(app, meta.notePath, 'exam_plans', plans);
          if (termGrades?.term1 !== undefined) {
            await setSubjectFrontmatterProp(
              app,
              meta.notePath,
              'term_1',
              termGrades.term1.trim() || undefined,
            );
          }
          if (termGrades?.term2 !== undefined) {
            await setSubjectFrontmatterProp(
              app,
              meta.notePath,
              'term_2',
              termGrades.term2.trim() || undefined,
            );
          }
        }}
      />
      </div>
    </MotionConfig>
  );
};
