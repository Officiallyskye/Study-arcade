import { ConfidenceLevel, LessonStatus } from './arcade';
import {
  ConfidenceFormat,
  GbaLcdTintId,
  GbaShellId,
  SubjectColorPreset,
} from './subject-note';

export type LessonRelationKind = 'related' | 'outlink' | 'backlink';

export interface LessonConnectedNote {
  /** Vault path (or raw link target if note does not exist yet). */
  path: string;
  /** Display title without `.md` extension. */
  title: string;
  /** How this note is directly connected to the current lesson. */
  relation: LessonRelationKind;
  /** Raw wikilink string when stored in frontmatter `related: []` (used for unlinking). */
  rawLink?: string;
  /** True if the note can be unlinked directly from `related: []`. */
  removable: boolean;
  /** True if the target file exists in the vault. */
  exists: boolean;
  /** Resolved icon token (Iconize / frontmatter / Notebook Navigator / fallback). */
  icon?: string;
  /** Optional custom icon color from Iconize. */
  iconColor?: string;
  /** Optional relative last edited text (e.g. "2d ago"). */
  lastEditedLabel?: string;
  /** Optional subtle color accent for cartridge plastic. */
  color?: SubjectColorPreset;
}

export interface LessonNavTarget {
  id: string;
  path: string;
  topic: string;
  unit: number;
  subUnit?: string;
  status: LessonStatus;
}

export interface LessonParentSubjectInfo {
  exists: boolean;
  notePath?: string;
  courseNumber: string;
  courseTitle?: string;
  icon?: string;
  iconColor?: string;
  /** Inherited console shell preset (`gba_shell` → `color` → fallback `'jade'`). */
  shell: GbaShellId;
  /** Inherited LCD tint preset (`gba_lcd` → `'green'`). */
  lcd: GbaLcdTintId;
  /** Inherited scanline preference (`gba_scanlines !== false`). */
  scanlines: boolean;
  /** Whether parent subject shows quiz scores (`show_scores !== false`). */
  showScores: boolean;
}

export interface LessonNoteMetadata {
  id: string;
  notePath: string;
  courseNumber: string;
  topic: string;
  unit: number;
  subUnit?: string;
  date?: string;
  status: LessonStatus;
  confidence?: ConfidenceLevel;
  confidenceFormat: ConfidenceFormat;
  semester?: number | string;
  year?: number | string;
  term?: string;
  anki?: string;
  icon?: string;
  iconColor?: string;
  quizDate?: string;
  quizRaw?: string;
  quizName?: string;
  quizScore?: number;
  quizTotal?: number;
  quizDone?: boolean | null;
  lastEditedISO?: string;
}

function parseNumericToken(raw: string | number | undefined): number {
  if (raw === undefined || raw === null || raw === '') return 0;
  const str = String(raw).trim();
  const match = str.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 9999;
  const n = Number.parseFloat(match[1]);
  return Number.isNaN(n) ? 9999 : n;
}

function parseSubUnitParts(raw: string | undefined): number[] {
  if (!raw) return [0];
  const parts = String(raw)
    .trim()
    .split(/[.\-_\s]+/)
    .filter(Boolean)
    .map((p) => {
      const n = Number.parseFloat(p);
      return Number.isNaN(n) ? 9999 : n;
    });
  return parts.length > 0 ? parts : [0];
}

/**
 * Sorts lessons in true academic sequence (`unit` numeric → `sub_unit` multi-segment numeric → `topic`).
 * Handles formats like unit `1`, sub_unit `2`, `10`, `1.2`, `1.10` properly instead of alphabetical sorting.
 */
export function sortLessonsInSequence<
  T extends { unit: number; subUnit?: string; topic: string },
>(lessons: T[]): T[] {
  return [...lessons].sort((a, b) => {
    const ua = parseNumericToken(a.unit);
    const ub = parseNumericToken(b.unit);
    if (ua !== ub) return ua - ub;

    const sa = parseSubUnitParts(a.subUnit);
    const sb = parseSubUnitParts(b.subUnit);
    const len = Math.max(sa.length, sb.length);
    for (let i = 0; i < len; i++) {
      const va = sa[i] ?? 0;
      const vb = sb[i] ?? 0;
      if (va !== vb) return va - vb;
    }

    return a.topic.localeCompare(b.topic, undefined, { numeric: true, sensitivity: 'base' });
  });
}

/** Smartly formats unit + sub_unit without duplicating e.g. `1` + `1.4` -> `UNIT 1.4`. */
export function formatLessonUnitBadge(unit: number | string, subUnit?: string): string {
  const u = String(unit ?? '1').trim() || '1';
  const s = String(subUnit ?? '').trim();
  if (!s || s === '0') return `UNIT ${u}`;
  if (s.startsWith(`${u}.`) || s.includes('.')) return `UNIT ${s}`;
  return `UNIT ${u}.${s}`;
}

/** Short label used on compact Prev/Next sequence buttons (e.g. `U1.2`). */
export function formatLessonShortTag(unit: number | string, subUnit?: string): string {
  const u = String(unit ?? '1').trim() || '1';
  const s = String(subUnit ?? '').trim();
  if (!s || s === '0') return `U${u}`;
  if (s.startsWith(`${u}.`) || s.includes('.')) return `U${s}`;
  return `U${u}.${s}`;
}

/**
 * Returns the updated `Lesson Template (Unit).md` with valid YAML Properties strictly
 * at line 1 (so Obsidian always parses Properties) and Templater frontmatter hydration
 * running cleanly underneath via `tp.hooks.on_all_templates_executed`.
 */
export function buildLessonTemplateMarkdown(): string {
  return [
    '---',
    'type: lesson',
    'cssclasses:',
    '  - lesson-page',
    'course_number: ""',
    'unit: 1',
    'sub_unit: "1"',
    'topic: ""',
    'date: ""',
    'status: not-started',
    'semester: 1',
    'year: 1',
    'term: final',
    'quiz: ',
    'quiz_name: ',
    'quiz_score: ',
    'quiz_total: ',
    'confidence: ',
    'anki: todo',
    'tags:',
    '  - lesson',
    '---',
    '',
    '```lesson',
    '```',
    '',
    '<%*',
    '// Handed values: the "+ New" button on a subject note sets globalThis.__sjNewLesson, so nothing is asked.',
    '// Run by hand, this asks, then takes semester / year / term / folder from the matching subject note.',
    'const H = globalThis.__sjNewLesson;',
    'let courseNumber = "", unit = 1, subUnit = "1", topic = "", semester = 1, year = 1, term = "final", anki = "todo", folder = "01 - BS Nursing/Lessons";',
    'if (H) {',
    '  courseNumber = String(H.course_number ?? "");',
    '  unit = H.unit ?? 1;',
    '  subUnit = String(H.sub_unit ?? "1");',
    '  topic = String(H.topic ?? "");',
    '  semester = H.semester ?? 1;',
    '  year = H.year ?? 1;',
    '  term = H.term || "final";',
    '  anki = H.anki === false || String(H.anki).toLowerCase() === "false" || String(H.anki).toLowerCase() === "na" ? "na" : "todo";',
    '} else {',
    '  courseNumber = await tp.system.prompt("Course number (e.g. PSY 110)?");',
    '  unit = await tp.system.prompt("Unit number (e.g. 1)?");',
    '  subUnit = await tp.system.prompt("Sub-unit number (e.g. 2, for 1.2)?");',
    '  topic = await tp.system.prompt("Lesson topic?");',
    '  const hit = app.vault.getMarkdownFiles().map(f => app.metadataCache.getFileCache(f)?.frontmatter)',
    '    .find(m => m && m.type === "subject" && String(m.course_number) === String(courseNumber));',
    '  if (hit) {',
    '    semester = hit.semester ?? 1;',
    '    year = hit.year ?? 1;',
    '    if (hit.term && String(hit.term).toLowerCase() !== "all") term = String(hit.term);',
    '    if (hit.lesson_folder) folder = String(hit.lesson_folder).replace(/\\/$/, "");',
    '    if (hit.anki === false || String(hit.anki).toLowerCase() === "false") anki = "na";',
    '  }',
    '}',
    'const todayStr = tp.date.now("YYYY-MM-DD");',
    'const safeTopic = String(topic || "").replace(/[\\\\/:*?"<>|]/g, "-");',
    'tp.hooks.on_all_templates_executed(async () => {',
    '  const file = tp.config.target_file;',
    '  if (!file) return;',
    '  await app.fileManager.processFrontMatter(file, (fm) => {',
    '    fm.type = "lesson";',
    '    fm.cssclasses = ["lesson-page"];',
    '    fm.course_number = String(courseNumber || "");',
    '    fm.unit = Number(unit) || 1;',
    '    fm.sub_unit = /^\\d+$/.test(String(subUnit)) ? Number(subUnit) : String(subUnit || "");',
    '    fm.topic = String(topic || "");',
    '    fm.date = todayStr;',
    '    fm.status = fm.status || "not-started";',
    '    fm.semester = semester;',
    '    fm.year = year;',
    '    fm.term = term;',
    '    fm.anki = anki;',
    '    if (!Array.isArray(fm.tags) || fm.tags.length === 0) fm.tags = ["lesson"];',
    '  });',
    '  if (!H && safeTopic) {',
    '    await tp.file.move(folder + "/Unit " + unit + "." + subUnit + " - " + safeTopic);',
    '  }',
    '});',
    '-%>',
    '',
  ].join('\n');
}
