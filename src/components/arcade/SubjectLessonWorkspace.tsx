import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDot,
  Copy,
  ExternalLink,
  List,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ConfidenceLevel,
  LessonStatus,
  formatRelativeEdit,
} from '@/src/lib/arcade';
import {
  SubjectColorPalette,
  SubjectLessonRecord,
  SubjectNoteMetadata,
  buildSampleLessonMarkdown,
  confidenceToDots,
  cycleConfidenceLevel,
  formatLessonStatusLabel,
  formatQuizBadge,
  getLessonQuiz,
  nextLessonStatus,
} from '@/src/lib/subject-note';

export type RenderLessonMarkdownFn = (
  containerEl: HTMLElement,
  lessonPath: string,
) => Promise<{ empty: boolean; cleanup: () => void }>;

interface SubjectLessonWorkspaceProps {
  meta: SubjectNoteMetadata;
  palette: SubjectColorPalette;
  sortedLessons: SubjectLessonRecord[];
  activeLesson: SubjectLessonRecord;
  today: string;
  refreshTick?: number;
  isWebPreview?: boolean;
  onBackOverview: () => void;
  onSelectLesson: (lessonId: string) => void;
  onChangeLessonStatus: (lessonId: string, nextStatus: LessonStatus) => void | Promise<void>;
  onChangeLessonConfidence: (
    lessonId: string,
    confidence: ConfidenceLevel | undefined,
  ) => void | Promise<void>;
  onOpenQuizEditor: (lesson: SubjectLessonRecord) => void;
  onOpenNewLesson: () => void;
  onToggleGear: () => void;
  onOpenNote?: (notePath: string, newLeaf?: boolean) => void;
  onRenderLessonMarkdown?: RenderLessonMarkdownFn;
}

const CONF_LABEL: Record<ConfidenceLevel, string> = {
  shaky: 'Shaky',
  okay: 'Okay',
  solid: 'Solid',
};

const CONF_DOT_COLOR: Record<0 | 1 | 2 | 3, string> = {
  0: 'transparent',
  1: '#E2693B',
  2: '#D9922A',
  3: '#2FA4A0',
};

function numericSort(a?: string | number, b?: string | number): number {
  const na = parseFloat(String(a ?? ''));
  const nb = parseFloat(String(b ?? ''));
  const va = Number.isNaN(na) ? 999 : na;
  const vb = Number.isNaN(nb) ? 999 : nb;
  return va - vb;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-paper px-1.5 py-0.5 font-mono text-[0.85em] text-foreground border border-line"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

const SafeSampleMarkdown: React.FC<{ markdown: string }> = ({ markdown }) => {
  const lines = markdown.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trimEnd();
    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.startsWith('# ')) {
      blocks.push(
        <h2
          key={i}
          className="font-display text-xl sm:text-2xl font-bold text-foreground tracking-tight mt-1 mb-3"
        >
          {renderInlineMarkdown(line.slice(2))}
        </h2>,
      );
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      blocks.push(
        <h3
          key={i}
          className="font-display text-base sm:text-lg font-bold text-foreground mt-5 mb-2 border-b border-line pb-1"
        >
          {renderInlineMarkdown(line.slice(3))}
        </h3>,
      );
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={i} className="font-display text-sm font-bold text-foreground mt-4 mb-1.5">
          {renderInlineMarkdown(line.slice(4))}
        </h4>,
      );
      i++;
      continue;
    }

    if (line.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        quoteLines.push(lines[i].slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`q-${i}`}
          className="my-3 rounded-xl border-l-4 border-teal bg-paper px-3.5 py-2.5 text-sm leading-relaxed text-muted-foreground"
        >
          {renderInlineMarkdown(quoteLines.join(' '))}
        </blockquote>,
      );
      continue;
    }

    if (/^- \[[ xX]\] /.test(line)) {
      const items: Array<{ checked: boolean; text: string }> = [];
      while (i < lines.length && /^- \[[ xX]\] /.test(lines[i])) {
        const checked = /^- \[[xX]\] /.test(lines[i]);
        items.push({ checked, text: lines[i].slice(6) });
        i++;
      }
      blocks.push(
        <ul key={`chk-${i}`} className="my-2.5 space-y-2">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
              <span
                className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border-2 ${
                  item.checked
                    ? 'border-teal bg-teal text-white'
                    : 'border-outline/40 bg-surface-card'
                }`}
                aria-hidden="true"
              >
                {item.checked && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className={item.checked ? 'line-through text-muted-foreground' : 'text-foreground'}>
                {renderInlineMarkdown(item.text)}
              </span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (line.startsWith('- ')) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith('- ')) {
        items.push(lines[i].slice(2));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-2.5 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-foreground">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    blocks.push(
      <p key={i} className="my-2 text-sm leading-relaxed text-foreground">
        {renderInlineMarkdown(line)}
      </p>,
    );
    i++;
  }

  return <div className="pa-md-preview max-w-[68ch]">{blocks}</div>;
};

export const SubjectLessonWorkspace: React.FC<SubjectLessonWorkspaceProps> = ({
  meta,
  palette,
  sortedLessons,
  activeLesson,
  today,
  refreshTick = 0,
  isWebPreview = false,
  onBackOverview,
  onSelectLesson,
  onChangeLessonStatus,
  onChangeLessonConfidence,
  onOpenQuizEditor,
  onOpenNewLesson,
  onToggleGear,
  onOpenNote,
  onRenderLessonMarkdown,
}) => {
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [railSearch, setRailSearch] = useState('');
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mdLoading, setMdLoading] = useState(Boolean(onRenderLessonMarkdown));
  const [mdEmpty, setMdEmpty] = useState(false);

  const mdContainerRef = useRef<HTMLDivElement | null>(null);
  const readingScrollRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Close overflow menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointer);
    return () => document.removeEventListener('mousedown', handlePointer);
  }, [menuOpen]);

  // Ensure the active lesson's unit stays expanded
  useEffect(() => {
    const unitKey = String(activeLesson.unit || 1);
    setCollapsedUnits((prev) => (prev[unitKey] ? { ...prev, [unitKey]: false } : prev));
  }, [activeLesson.unit]);

  // Reset reading pane scroll when switching lessons
  useEffect(() => {
    readingScrollRef.current?.scrollTo({ top: 0 });
    setMenuOpen(false);
  }, [activeLesson.id]);

  // Native Obsidian MarkdownRenderer hook
  useEffect(() => {
    if (!onRenderLessonMarkdown) {
      setMdLoading(false);
      setMdEmpty(false);
      return undefined;
    }
    const el = mdContainerRef.current;
    if (!el) return undefined;

    let cancelled = false;
    let cleanupFn: (() => void) | null = null;

    setMdLoading(true);
    setMdEmpty(false);

    void onRenderLessonMarkdown(el, activeLesson.path)
      .then((res) => {
        if (cancelled) {
          res.cleanup();
          return;
        }
        cleanupFn = res.cleanup;
        setMdEmpty(res.empty);
        setMdLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setMdEmpty(true);
          setMdLoading(false);
        }
      });

    return () => {
      cancelled = true;
      cleanupFn?.();
      el.innerHTML = '';
    };
  }, [activeLesson.path, onRenderLessonMarkdown, refreshTick]);

  const activeIdx = useMemo(
    () => sortedLessons.findIndex((l) => l.id === activeLesson.id),
    [sortedLessons, activeLesson.id],
  );
  const prevLesson = activeIdx > 0 ? sortedLessons[activeIdx - 1] : null;
  const nextLesson =
    activeIdx >= 0 && activeIdx < sortedLessons.length - 1
      ? sortedLessons[activeIdx + 1]
      : null;

  const groupedRail = useMemo(() => {
    const q = railSearch.trim().toLowerCase();
    const filtered = q
      ? sortedLessons.filter((l) =>
          `${l.topic} unit ${l.unit} ${l.subUnit ?? ''}`.toLowerCase().includes(q),
        )
      : sortedLessons;

    const map = new Map<string, SubjectLessonRecord[]>();
    for (const l of filtered) {
      const key = String(l.unit || 1);
      const list = map.get(key) ?? [];
      list.push(l);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => numericSort(a, b));
  }, [sortedLessons, railSearch]);

  const unitTotals = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const l of sortedLessons) {
      const key = String(l.unit || 1);
      const entry = map.get(key) ?? { total: 0, done: 0 };
      entry.total++;
      if (l.status === 'done') entry.done++;
      map.set(key, entry);
    }
    return map;
  }, [sortedLessons]);

  const activeQuiz = useMemo(
    () => getLessonQuiz(activeLesson, today),
    [activeLesson, today],
  );
  const quizBadge = activeQuiz ? formatQuizBadge(activeQuiz) : null;

  const dots = confidenceToDots(activeLesson.confidence);
  const unitCode = `Unit ${activeLesson.unit}${activeLesson.subUnit ? `.${activeLesson.subUnit}` : ''}`;
  const sampleMarkdown = useMemo(
    () => (onRenderLessonMarkdown ? '' : buildSampleLessonMarkdown(meta, activeLesson)),
    [onRenderLessonMarkdown, meta, activeLesson],
  );

  const handleCopyWikilink = async () => {
    const target = activeLesson.path.replace(/\.md$/i, '');
    const link = `[[${target}|${activeLesson.topic}]]`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      setCopiedLink(false);
    }
  };

  const renderStatusIcon = (status: LessonStatus, size = 'h-4 w-4') => {
    if (status === 'done') {
      return <CheckCircle2 className={`${size} shrink-0 text-teal-deep`} strokeWidth={2.3} />;
    }
    if (status === 'ongoing') {
      return <CircleDot className={`${size} shrink-0 text-terra`} strokeWidth={2.3} />;
    }
    return <Circle className={`${size} shrink-0 text-muted-foreground/60`} strokeWidth={2} />;
  };

  const renderRailList = (closeDrawerOnPick: boolean) => (
    <div className="flex h-full min-h-0 flex-col">
      {/* Rail search */}
      <div className="border-b border-line px-3 py-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={railSearch}
            onChange={(e) => setRailSearch(e.target.value)}
            placeholder="Jump to lesson..."
            className="h-9 w-full rounded-lg border border-line bg-surface-card pl-8 pr-7 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:border-outline focus:outline-none"
          />
          {railSearch && (
            <button
              type="button"
              onClick={() => setRailSearch('')}
              aria-label="Clear lesson search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable unit list */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-2">
        {groupedRail.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">
            No lessons match “{railSearch}”.
          </p>
        ) : (
          groupedRail.map(([unitKey, items]) => {
            const collapsed = Boolean(collapsedUnits[unitKey]) && !railSearch.trim();
            const stats = unitTotals.get(unitKey) ?? { total: items.length, done: 0 };
            return (
              <div key={unitKey}>
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedUnits((prev) => ({ ...prev, [unitKey]: !prev[unitKey] }))
                  }
                  className="flex min-h-[34px] w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left hover:bg-surface-card/70 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-pixel text-[9px] font-bold text-muted-foreground">
                    {collapsed ? (
                      <ChevronRight className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                    <span>UNIT {unitKey}</span>
                  </span>
                  <span className="font-pixel text-[8px] text-muted-foreground/80 tabular-nums">
                    {stats.done}/{stats.total}
                  </span>
                </button>

                {!collapsed && (
                  <ul className="mt-0.5 space-y-0.5">
                    {items.map((lesson) => {
                      const isActive = lesson.id === activeLesson.id;
                      const numLabel = `${lesson.unit}${lesson.subUnit ? `.${lesson.subUnit}` : ''}`;
                      return (
                        <li key={lesson.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectLesson(lesson.id);
                              if (closeDrawerOnPick) setMobileDrawerOpen(false);
                            }}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex min-h-[42px] w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-surface-card font-semibold text-foreground ring-2 ring-outline shadow-[0_2px_0_0_var(--shadow-ink)]'
                                : 'text-foreground/85 hover:bg-surface-card/60'
                            }`}
                          >
                            {renderStatusIcon(lesson.status, 'h-3.5 w-3.5')}
                            <span className="min-w-0 flex-1 truncate">
                              <span className="mr-1.5 font-pixel text-[8px] text-muted-foreground tabular-nums">
                                {numLabel}
                              </span>
                              <span>{lesson.topic}</span>
                            </span>
                            {isActive && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: palette.swatch }}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom quick add */}
      <div className="border-t border-line p-2.5">
        <button
          type="button"
          onClick={() => {
            if (closeDrawerOnPick) setMobileDrawerOpen(false);
            onOpenNewLesson();
          }}
          className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-3 py-1.5 text-xs font-bold text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New lesson</span>
        </button>
      </div>
    </div>
  );

  return (
    <section
      className="pa-tray-in overflow-hidden rounded-[22px] border-[3px] border-outline bg-surface-card shadow-[0_6px_0_0_var(--shadow-ink)]"
      aria-label={`Lesson workspace: ${activeLesson.topic}`}
    >
      {/* Thin console color accent strip */}
      <div className="h-2 w-full" style={{ background: palette.gradient }} aria-hidden="true" />

      {/* Mobile / Portrait Top Selector Bar (< md) */}
      <div className="flex items-center justify-between gap-2 border-b border-line bg-paper px-3 py-2 md:hidden">
        <button
          type="button"
          onClick={onBackOverview}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-2.5 py-1.5 text-xs font-bold text-foreground active:translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen((v) => !v)}
          aria-expanded={mobileDrawerOpen}
          className="inline-flex min-h-[40px] min-w-0 flex-1 items-center justify-between gap-1.5 rounded-xl border border-line bg-surface-card px-3 py-1.5 text-xs font-semibold text-foreground cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <List className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{unitCode}</span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ${
              mobileDrawerOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Mobile inline slide-down lesson drawer (zero blur, pure CSS) */}
      {mobileDrawerOpen && (
        <div className="pa-tray-in max-h-[56vh] overflow-hidden border-b-2 border-outline bg-paper md:hidden">
          {renderRailList(true)}
        </div>
      )}

      {/* Tablet / Desktop Framed Split Console (Independent Scroll) */}
      <div className="flex flex-col md:h-[min(74vh,760px)] md:min-h-[520px] md:flex-row">
        {/* Left Lesson Rail (Tablet/Desktop persistent, collapsible) */}
        {!railCollapsed && (
          <aside
            className="hidden md:flex md:w-[264px] lg:w-[280px] shrink-0 flex-col border-r-2 border-line bg-paper min-h-0"
            aria-label="Lesson navigation"
          >
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
              <button
                type="button"
                onClick={onBackOverview}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border-2 border-outline bg-surface-card px-2.5 py-1 text-xs font-bold text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Overview</span>
              </button>

              <button
                type="button"
                onClick={() => setRailCollapsed(true)}
                title="Collapse lesson rail"
                aria-label="Collapse lesson rail"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-card text-muted-foreground hover:border-outline hover:text-foreground cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            {renderRailList(false)}
          </aside>
        )}

        {/* Right Main Lesson Screen */}
        <div className="flex min-w-0 flex-1 flex-col min-h-0 bg-surface-card">
          {/* Slim Lesson Header — ONLY Status, Confidence, Open Note + Overflow ··· */}
          <header className="shrink-0 border-b border-line px-4 py-3 sm:px-5 sm:py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                  {railCollapsed && (
                    <span className="hidden md:inline-flex items-center gap-1 mr-1">
                      <button
                        type="button"
                        onClick={() => setRailCollapsed(false)}
                        title="Show lesson rail"
                        aria-label="Show lesson rail"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-paper text-foreground hover:border-outline cursor-pointer"
                      >
                        <PanelLeftOpen className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onBackOverview}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-paper px-2 text-[11px] font-semibold text-foreground hover:border-outline cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>Overview</span>
                      </button>
                    </span>
                  )}
                  <span className="font-pixel text-[9px] font-bold" style={{ color: palette.softText }}>
                    {unitCode.toUpperCase()}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{meta.courseNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeEdit(activeLesson.lastEditedISO, today)}</span>
                  {quizBadge && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onOpenQuizEditor(activeLesson)}
                        className={`inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline cursor-pointer ${
                          quizBadge.tone === 'soon'
                            ? 'text-terra-deep'
                            : quizBadge.tone === 'done'
                              ? 'text-teal-deep'
                              : 'text-muted-foreground'
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        <span>{quizBadge.text}</span>
                      </button>
                    </>
                  )}
                </div>

                <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold leading-snug text-foreground">
                  {activeLesson.topic}
                </h2>
              </div>
            </div>

            {/* Compact primary action row: Status · Confidence · Open Note · ··· */}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void onChangeLessonStatus(
                    activeLesson.id,
                    nextLessonStatus(activeLesson.status),
                  )
                }
                title="Cycle lesson status"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline bg-paper px-3 py-1.5 text-xs font-bold text-foreground active:translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                {renderStatusIcon(activeLesson.status, 'h-3.5 w-3.5')}
                <span>{formatLessonStatusLabel(activeLesson.status)}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void onChangeLessonConfidence(
                    activeLesson.id,
                    cycleConfidenceLevel(activeLesson.confidence),
                  )
                }
                title="Cycle confidence rating"
                aria-label={`Confidence: ${activeLesson.confidence ? CONF_LABEL[activeLesson.confidence] : 'Unrated'}`}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-foreground hover:border-outline cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1" aria-hidden="true">
                  {[1, 2, 3].map((pip) => {
                    const filled = pip <= dots;
                    return (
                      <span
                        key={pip}
                        className="h-2.5 w-2.5 rounded-full border border-outline/60"
                        style={{
                          backgroundColor: filled ? CONF_DOT_COLOR[dots] : 'transparent',
                        }}
                      />
                    );
                  })}
                </span>
                <span className="text-muted-foreground">
                  {activeLesson.confidence ? CONF_LABEL[activeLesson.confidence] : 'Rate'}
                </span>
              </button>

              <div className="ml-auto flex items-center gap-1.5">
                {onOpenNote && (
                  <button
                    type="button"
                    onClick={(e) => onOpenNote(activeLesson.path, e.metaKey || e.ctrlKey)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-outline px-3 py-1.5 text-xs font-bold shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: palette.accentBg,
                      color: palette.accentText,
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Note</span>
                  </button>
                )}

                {!onOpenNote && isWebPreview && (
                  <span className="hidden sm:inline font-pixel text-[8px] text-muted-foreground">
                    READ PREVIEW
                  </span>
                )}

                {/* Secondary overflow menu */}
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-expanded={menuOpen}
                    aria-label="More lesson options"
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-line bg-paper text-foreground hover:border-outline cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      className="pa-tray-in absolute right-0 top-full z-30 mt-1.5 w-52 rounded-xl border-2 border-outline bg-surface-card p-1.5 shadow-[0_4px_0_0_var(--shadow-ink)]"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenQuizEditor(activeLesson);
                        }}
                        className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-foreground hover:bg-paper cursor-pointer"
                      >
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{activeQuiz ? 'Edit quiz details' : 'Link to a quiz'}</span>
                      </button>

                      {onOpenNote && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            onOpenNote(activeLesson.path, true);
                          }}
                          className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-foreground hover:bg-paper cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>Open in new tab</span>
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleCopyWikilink()}
                        className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-foreground hover:bg-paper cursor-pointer"
                      >
                        {copiedLink ? (
                          <Check className="h-3.5 w-3.5 text-teal-deep" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        <span>{copiedLink ? 'Copied wikilink' : 'Copy wikilink'}</span>
                      </button>

                      <div className="my-1 border-t border-line" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onToggleGear();
                        }}
                        className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-foreground hover:bg-paper cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>Color &amp; display options</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          {/* Main Reading Viewport (independent vertical scroll on tablet/desktop) */}
          <div
            ref={readingScrollRef}
            className="flex-1 min-h-[280px] overflow-y-auto px-4 py-5 sm:px-6 sm:py-6"
          >
            {onRenderLessonMarkdown ? (
              <>
                {mdLoading && (
                  <div className="space-y-3 max-w-[64ch]" aria-label="Loading lesson note">
                    <div className="h-6 w-2/5 rounded-md bg-paper" />
                    <div className="h-4 w-full rounded-md bg-paper" />
                    <div className="h-4 w-5/6 rounded-md bg-paper" />
                    <div className="h-4 w-3/4 rounded-md bg-paper" />
                  </div>
                )}

                <div
                  ref={mdContainerRef}
                  className={`pa-md-preview max-w-[70ch] text-sm leading-relaxed text-foreground ${
                    mdLoading || mdEmpty ? 'hidden' : 'block'
                  }`}
                />

                {!mdLoading && mdEmpty && (
                  <div className="flex flex-col items-start justify-center rounded-2xl border border-dashed border-line bg-paper/60 px-5 py-8 text-left">
                    <p className="font-display text-base font-bold text-foreground">
                      This lesson note is empty yet
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Open the Markdown file in Obsidian to start writing notes, callouts, or
                      diagrams. Changes will render here automatically.
                    </p>
                    {onOpenNote && (
                      <button
                        type="button"
                        onClick={() => onOpenNote(activeLesson.path, false)}
                        className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-outline bg-surface-card px-3.5 py-1.5 text-xs font-bold text-foreground shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open in Obsidian to write</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <SafeSampleMarkdown markdown={sampleMarkdown} />
            )}
          </div>

          {/* Prev / Next Lesson Footer Bar */}
          <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-line bg-paper/70 px-3 py-2.5 sm:px-5">
            {prevLesson ? (
              <button
                type="button"
                onClick={() => onSelectLesson(prevLesson.id)}
                className="inline-flex min-h-[40px] max-w-[48%] items-center gap-1.5 rounded-xl border border-line bg-surface-card px-3 py-1.5 text-left text-xs font-semibold text-foreground hover:border-outline cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">
                  {prevLesson.unit}
                  {prevLesson.subUnit ? `.${prevLesson.subUnit}` : ''} {prevLesson.topic}
                </span>
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground/60 px-1">Start of course</span>
            )}

            {nextLesson ? (
              <button
                type="button"
                onClick={() => onSelectLesson(nextLesson.id)}
                className="inline-flex min-h-[40px] max-w-[48%] items-center gap-1.5 rounded-xl border border-line bg-surface-card px-3 py-1.5 text-right text-xs font-semibold text-foreground hover:border-outline cursor-pointer"
              >
                <span className="truncate">
                  {nextLesson.unit}
                  {nextLesson.subUnit ? `.${nextLesson.subUnit}` : ''} {nextLesson.topic}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground/60 px-1">End of course</span>
            )}
          </footer>
        </div>
      </div>
    </section>
  );
};
