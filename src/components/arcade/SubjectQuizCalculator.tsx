import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Delete,
  GraduationCap,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatShortDate } from '@/src/lib/arcade';
import {
  DedupedQuizRecord,
  QuizUpdatePayload,
  SubjectColorPalette,
  SubjectExamPlans,
  SubjectLessonRecord,
  SubjectNoteMetadata,
  formatScoreNum,
  getLessonQuiz,
  normalizeExamPlans,
} from '@/src/lib/subject-note';

type CalcMode = 'quizzes' | 'exams';
type QuizListFilter = 'all' | 'upcoming' | 'done';
type ExamTermKey = 'midterm' | 'final';

interface SubjectQuizCalculatorProps {
  meta: SubjectNoteMetadata;
  palette: SubjectColorPalette;
  sortedLessons: SubjectLessonRecord[];
  uniqueQuizzes: DedupedQuizRecord[];
  avgQuizPct: number | null;
  today: string;
  preselectLessonId?: string | null;
  onClearPreselect?: () => void;
  onSaveQuiz: (payload: QuizUpdatePayload) => void | Promise<void>;
  onSaveExamPlan: (
    plans: SubjectExamPlans,
    termGrades?: { term1?: string; term2?: string },
  ) => void | Promise<void>;
}

export const SubjectQuizCalculator: React.FC<SubjectQuizCalculatorProps> = ({
  meta,
  palette,
  sortedLessons,
  uniqueQuizzes,
  avgQuizPct,
  today,
  preselectLessonId,
  onClearPreselect,
  onSaveQuiz,
  onSaveExamPlan,
}) => {
  const [mode, setMode] = useState<CalcMode>('quizzes');
  const [listFilter, setListFilter] = useState<QuizListFilter>('all');

  // Active quiz editor state
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [prevLessonIds, setPrevLessonIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quizName, setQuizName] = useState('');
  const [quizDate, setQuizDate] = useState('');
  const [quizScore, setQuizScore] = useState('');
  const [quizTotal, setQuizTotal] = useState('');
  const [activePadField, setActivePadField] = useState<'score' | 'total'>('score');
  const [explicitDone, setExplicitDone] = useState<boolean | null>(null);
  const [pointers, setPointers] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Exam planner state
  const [examTerm, setExamTerm] = useState<ExamTermKey>('midterm');
  const [examDraft, setExamDraft] = useState<SubjectExamPlans>(() =>
    normalizeExamPlans(meta.examPlans),
  );
  const [term1Draft, setTerm1Draft] = useState(meta.term1 ?? '');
  const [term2Draft, setTerm2Draft] = useState(meta.term2 ?? '');
  const [examSaved, setExamSaved] = useState(false);

  useEffect(() => {
    setExamDraft(normalizeExamPlans(meta.examPlans));
    setTerm1Draft(meta.term1 ?? '');
    setTerm2Draft(meta.term2 ?? '');
  }, [meta.examPlans, meta.term1, meta.term2]);

  const loadQuizIntoEditor = (q: DedupedQuizRecord) => {
    setMode('quizzes');
    setEditingKey(q.key);
    setPrevLessonIds(q.lessonIds);
    setSelectedIds(q.lessonIds);
    setQuizName(q.name);
    setQuizDate(q.date ?? '');
    setQuizScore(q.score !== null ? formatScoreNum(q.score) : '');
    setQuizTotal(q.total !== null ? formatScoreNum(q.total) : '');
    setExplicitDone(q.explicitDone);
    setPointers(q.pointers ?? '');
    setStatusMsg(null);
  };

  const startNewQuiz = (seedLessonIds: string[] = []) => {
    setMode('quizzes');
    setEditingKey(null);
    setPrevLessonIds([]);
    setSelectedIds(seedLessonIds);
    setQuizName('');
    setQuizDate('');
    setQuizScore('');
    setQuizTotal('');
    setExplicitDone(null);
    setPointers('');
    setStatusMsg(null);
  };

  // Support jumping from Game Info Card → Group in Calculator
  useEffect(() => {
    if (!preselectLessonId) return;
    const lesson = sortedLessons.find((l) => l.id === preselectLessonId);
    if (lesson) {
      const q = getLessonQuiz(lesson, today);
      const found = q ? uniqueQuizzes.find((x) => x.key === q.key) : undefined;
      if (found) {
        loadQuizIntoEditor(found);
      } else {
        startNewQuiz([lesson.id]);
      }
    }
    onClearPreselect?.();
  }, [preselectLessonId, sortedLessons, today, uniqueQuizzes, onClearPreselect]);

  const filteredQuizzes = useMemo(() => {
    const list = uniqueQuizzes.filter((q) => {
      if (listFilter === 'upcoming') return !q.done;
      if (listFilter === 'done') return q.done;
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return (a.date ?? '9999-99-99').localeCompare(b.date ?? '9999-99-99');
    });
  }, [uniqueQuizzes, listFilter]);

  const upcomingCount = uniqueQuizzes.filter((q) => !q.done).length;
  const completedCount = uniqueQuizzes.filter((q) => q.done).length;

  const liveScoreNum = parseFloat(quizScore.replace(/,/g, ''));
  const liveTotalNum = parseFloat(quizTotal.replace(/,/g, ''));
  const livePct =
    !Number.isNaN(liveScoreNum) && liveTotalNum > 0
      ? Math.round((liveScoreNum / liveTotalNum) * 1000) / 10
      : null;

  const unitLabels = useMemo(() => {
    const set = new Set<string>();
    for (const l of sortedLessons) {
      set.add(`Unit ${l.unit || 1}`);
    }
    return Array.from(set);
  }, [sortedLessons]);

  const pressKey = (key: string) => {
    const setter = activePadField === 'score' ? setQuizScore : setQuizTotal;
    if (key === 'C') {
      setter('');
      return;
    }
    if (key === 'BKSP') {
      setter((v) => v.slice(0, -1));
      return;
    }
    if (key === '/') {
      setActivePadField((f) => (f === 'score' ? 'total' : 'score'));
      return;
    }
    setter((v) => {
      if (key === '.' && v.includes('.')) return v;
      if (v.length >= 6) return v;
      return `${v}${key}`;
    });
  };

  const toggleLesson = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSaveQuiz = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanName = quizName.trim();
    const cleanDate = quizDate.trim();
    const sc = parseFloat(quizScore.replace(/,/g, ''));
    const tot = parseFloat(quizTotal.replace(/,/g, ''));
    const cleanPointers = pointers.trim();

    if (!cleanName && !cleanDate) {
      setStatusMsg('Enter a quiz name or date.');
      return;
    }
    if (!Number.isNaN(sc) && !(tot > 0)) {
      setStatusMsg('Add the total possible points.');
      return;
    }
    if (selectedIds.length === 0) {
      setStatusMsg('Select at least one lesson.');
      return;
    }

    void onSaveQuiz({
      quizName: cleanName || null,
      quizDate: cleanDate || null,
      quizScore: Number.isNaN(sc) ? null : sc,
      quizTotal: tot > 0 ? tot : null,
      quizDone: explicitDone,
      quizPointers: cleanPointers || null,
      lessonIds: selectedIds,
      previousLessonIds: prevLessonIds,
    });
    setStatusMsg('Saved to lesson frontmatter!');
    setEditingKey(null);
    setPrevLessonIds(selectedIds);
    window.setTimeout(() => setStatusMsg(null), 2000);
  };

  const handleDeleteQuiz = () => {
    if (!editingKey) return;
    void onSaveQuiz({
      quizName: null,
      quizDate: null,
      quizScore: null,
      quizTotal: null,
      quizDone: null,
      quizPointers: null,
      lessonIds: [],
      previousLessonIds: prevLessonIds,
    });
    startNewQuiz();
    setStatusMsg('Cleared quiz from linked lessons.');
    window.setTimeout(() => setStatusMsg(null), 1800);
  };

  const toggleExamCoverage = (label: string) => {
    setExamDraft((prev) => {
      const cur = prev[examTerm].coverage;
      const next = cur.includes(label)
        ? cur.filter((x) => x !== label)
        : [...cur, label];
      return {
        ...prev,
        [examTerm]: { ...prev[examTerm], coverage: next },
      };
    });
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    void onSaveExamPlan(examDraft, {
      term1: term1Draft.trim() || undefined,
      term2: term2Draft.trim() || undefined,
    });
    setExamSaved(true);
    window.setTimeout(() => setExamSaved(false), 1800);
  };

  const currentExam = examDraft[examTerm];

  return (
    <section
      className="pa-tray-in overflow-hidden rounded-[24px] border-[3px] border-outline bg-paper p-3.5 sm:p-5 shadow-[0_6px_0_0_var(--shadow-ink)] space-y-4"
      aria-label="Retro Quiz and Exam Calculator"
    >
      {/* Calculator Top Plate: Model Engraving + Solar Cell Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-pixel text-[10px] sm:text-[11px] font-bold tracking-widest text-foreground">
            POCKET CALC-Q8
          </span>
          <span className="ml-2 text-[11px] text-muted-foreground">
            Quizzes, Scores &amp; Exam Planner
          </span>
        </div>

        {/* Faux Solar Cell Strip */}
        <div
          className="flex h-6 w-28 overflow-hidden rounded-md border-2 border-outline bg-[#3A2B26]"
          aria-hidden="true"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <span
              key={i}
              className="flex-1 border-r border-[#61493F]/70 last:border-r-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(255,220,190,0.12) 0%, rgba(0,0,0,0.22) 100%)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Beveled Dark LCD Calculator Readout */}
      <div className="rounded-[16px] border-[3px] border-outline bg-[#1B221D] p-3.5 sm:p-4 text-[#C6F49B] shadow-[inset_0_4px_12px_rgba(0,0,0,0.65)]">
        <div className="flex flex-wrap items-center justify-between gap-2 font-pixel text-[8px] text-[#C6F49B]/70">
          <span>
            MODE: {mode === 'quizzes' ? 'QUIZ PLANNER' : `${examTerm.toUpperCase()} EXAM`}
          </span>
          <span className="tabular-nums">
            {completedCount} DONE · {upcomingCount} UPCOMING
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          {mode === 'quizzes' ? (
            <>
              <div>
                <div className="font-pixel text-[8px] text-[#C6F49B]/65">
                  {livePct !== null ? 'LIVE SCORE CALC' : 'RUNNING AVERAGE'}
                </div>
                <div className="font-pixel text-2xl sm:text-3xl font-bold tracking-wider tabular-nums leading-none mt-1">
                  {livePct !== null
                    ? `${livePct}%`
                    : avgQuizPct !== null
                      ? `${avgQuizPct}%`
                      : '---%'}
                </div>
              </div>
              <div className="text-right font-pixel text-[10px] sm:text-xs tabular-nums">
                {quizScore || quizTotal ? (
                  <div>
                    {quizScore || '0'} / {quizTotal || '?'}
                  </div>
                ) : (
                  <div className="text-[#C6F49B]/80">
                    {[
                      meta.term1 ? `MID ${meta.term1}` : null,
                      meta.term2 ? `FIN ${meta.term2}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'READY'}
                  </div>
                )}
                <div className="mt-0.5 text-[8px] text-[#C6F49B]/60">
                  {selectedIds.length} LESSON{selectedIds.length === 1 ? '' : 'S'} LINKED
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="font-pixel text-[8px] text-[#C6F49B]/65">
                  {examTerm === 'midterm' ? 'MIDTERM (TERM 1)' : 'FINAL (TERM 2)'}
                </div>
                <div className="font-pixel text-2xl sm:text-3xl font-bold tracking-wider tabular-nums leading-none mt-1">
                  {(examTerm === 'midterm' ? term1Draft : term2Draft) ||
                    currentExam.target ||
                    'PLAN'}
                </div>
              </div>
              <div className="text-right font-pixel text-[10px] tabular-nums">
                <div>
                  {currentExam.date ? formatShortDate(currentExam.date).toUpperCase() : 'NO DATE'}
                </div>
                <div className="mt-0.5 text-[8px] text-[#C6F49B]/60">
                  {currentExam.coverage.length} COVERAGE ITEM
                  {currentExam.coverage.length === 1 ? '' : 'S'}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mode Switcher Keycaps */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode('quizzes')}
          className={`keycap flex min-h-[42px] items-center justify-center gap-2 rounded-xl border-2 border-outline px-3 py-1.5 font-pixel text-[9px] sm:text-[10px] font-bold cursor-pointer ${
            mode === 'quizzes'
              ? 'text-white'
              : 'bg-surface-card text-muted-foreground hover:text-foreground'
          }`}
          style={mode === 'quizzes' ? { backgroundColor: palette.accentBg } : undefined}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>Quizzes ({uniqueQuizzes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('exams')}
          className={`keycap flex min-h-[42px] items-center justify-center gap-2 rounded-xl border-2 border-outline px-3 py-1.5 font-pixel text-[9px] sm:text-[10px] font-bold cursor-pointer ${
            mode === 'exams'
              ? 'bg-[#23272E] text-[#64F5A3]'
              : 'bg-surface-card text-muted-foreground hover:text-foreground'
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          <span>Midterm &amp; Final</span>
        </button>
      </div>

      {/* =========================================
          MODE 1: QUIZZES PLANNER + NUMERIC KEYPAD
          ========================================= */}
      {mode === 'quizzes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-4">
          {/* Left: Deduplicated Assessment Log */}
          <div className="rounded-2xl border-2 border-outline bg-surface-card p-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-0.5 rounded-lg bg-paper p-0.5 border border-line">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'upcoming', label: 'Upcoming' },
                    { id: 'done', label: 'Done' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setListFilter(f.id)}
                    className={`rounded-md px-2 py-1 text-[10px] font-bold cursor-pointer ${
                      listFilter === f.id
                        ? 'bg-outline text-[#FFFCF0]'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => startNewQuiz()}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border-2 border-outline bg-paper px-2.5 py-0.5 text-[11px] font-bold text-foreground hover:bg-surface-card cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>New</span>
              </button>
            </div>

            {filteredQuizzes.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No quizzes in this filter. Select lessons on the right to plan one.
              </p>
            ) : (
              <ul className="divide-y divide-line max-h-[360px] overflow-y-auto pr-0.5">
                {filteredQuizzes.map((q) => {
                  const active = editingKey === q.key;
                  return (
                    <li key={q.key}>
                      <button
                        type="button"
                        onClick={() => loadQuizIntoEditor(q)}
                        className={`flex w-full items-start justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left transition-colors cursor-pointer ${
                          active ? 'bg-paper ring-2 ring-outline' : 'hover:bg-paper/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-foreground">
                            {q.name || 'Quiz'}
                          </p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {[
                              q.date ? formatShortDate(q.date) : q.raw || 'No date',
                              `${q.lessonIds.length} lesson${q.lessonIds.length === 1 ? '' : 's'}`,
                              q.done ? '✓ Done' : '◷ Upcoming',
                            ].join(' · ')}
                          </p>
                          {q.pointers && (
                            <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground/85 italic">
                              {q.pointers}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          {q.score !== null ? (
                            <>
                              <p className="text-xs font-bold text-foreground">
                                {formatScoreNum(q.score)}
                                {q.total ? `/${formatScoreNum(q.total)}` : ''}
                              </p>
                              {q.pct !== null && (
                                <p className="font-pixel text-[8px] text-teal-deep">
                                  {Math.round(q.pct)}%
                                </p>
                              )}
                            </>
                          ) : (
                            <span className="font-pixel text-[8px] text-terra-deep">
                              {q.diffDays !== null && q.diffDays >= 0
                                ? q.diffDays === 0
                                  ? 'TODAY'
                                  : `IN ${q.diffDays}D`
                                : 'PLAN'}
                            </span>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right: Multi-Lesson Quiz Planner + Tactile Keycap Pad */}
          <form
            onSubmit={handleSaveQuiz}
            className="rounded-2xl border-2 border-outline bg-surface-card p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[9px] font-bold text-foreground">
                {editingKey ? 'EDITING QUIZ' : 'PLAN / RECORD QUIZ'}
              </span>
              {editingKey && (
                <button
                  type="button"
                  onClick={handleDeleteQuiz}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-terra-deep hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                  Quiz name
                </span>
                <input
                  type="text"
                  value={quizName}
                  onChange={(e) => setQuizName(e.target.value)}
                  placeholder="e.g. Long Quiz 2"
                  className="h-9 w-full rounded-lg border border-line bg-paper px-2.5 text-xs font-medium text-foreground focus:border-outline focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                  Quiz date
                </span>
                <input
                  type="date"
                  value={quizDate}
                  onChange={(e) => setQuizDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-line bg-paper px-2 text-xs font-medium text-foreground tabular-nums focus:border-outline focus:outline-none"
                />
              </label>
            </div>

            {/* Score / Total Inputs + Completion State */}
            <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2">
              <label className="block">
                <span className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                  Score {activePadField === 'score' && '●'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quizScore}
                  onFocus={() => setActivePadField('score')}
                  onChange={(e) => setQuizScore(e.target.value)}
                  placeholder="0"
                  className={`h-9 w-full rounded-lg border-2 bg-paper px-2.5 font-pixel text-xs text-foreground tabular-nums focus:outline-none ${
                    activePadField === 'score' ? 'border-outline' : 'border-line'
                  }`}
                />
              </label>

              <label className="block">
                <span className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                  Total {activePadField === 'total' && '●'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quizTotal}
                  onFocus={() => setActivePadField('total')}
                  onChange={(e) => setQuizTotal(e.target.value)}
                  placeholder="50"
                  className={`h-9 w-full rounded-lg border-2 bg-paper px-2.5 font-pixel text-xs text-foreground tabular-nums focus:outline-none ${
                    activePadField === 'total' ? 'border-outline' : 'border-line'
                  }`}
                />
              </label>

              <div>
                <span className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                  Status
                </span>
                <div className="grid h-9 grid-cols-3 gap-0.5 rounded-lg border border-line bg-paper p-0.5 items-center">
                  {(
                    [
                      { l: 'Auto', v: null },
                      { l: 'Done', v: true },
                      { l: 'Soon', v: false },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.l}
                      type="button"
                      onClick={() => setExplicitDone(opt.v)}
                      className={`h-7 rounded text-[10px] font-bold cursor-pointer ${
                        explicitDone === opt.v
                          ? 'bg-outline text-[#FFFCF0]'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Compact Retro Numeric Keycap Pad */}
            <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-line bg-paper p-2">
              {['7', '8', '9', 'C', '4', '5', '6', 'BKSP', '1', '2', '3', '/', '0', '.'].map(
                (k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => pressKey(k)}
                    className={`flex h-8 items-center justify-center rounded-lg border-2 border-outline font-pixel text-[10px] font-bold shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer ${
                      k === 'C'
                        ? 'bg-terra-soft text-terra-deep'
                        : k === 'BKSP' || k === '/'
                          ? 'bg-[#2A2F37] text-white'
                          : 'bg-surface-card text-foreground'
                    }`}
                  >
                    {k === 'BKSP' ? <Delete className="h-3.5 w-3.5" /> : k === '/' ? 'S/T' : k}
                  </button>
                ),
              )}
              <button
                type="submit"
                className="col-span-2 flex h-8 items-center justify-center gap-1 rounded-lg border-2 border-outline font-pixel text-[9px] font-bold shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
                style={{ backgroundColor: palette.accentBg, color: palette.accentText }}
              >
                <Check className="h-3 w-3" strokeWidth={3} />
                <span>SAVE =</span>
              </button>
            </div>

            {/* Covered Lessons Multi-Select */}
            <div>
              <span className="block text-[10px] font-semibold text-muted-foreground mb-1">
                Group lessons ({selectedIds.length} picked)
              </span>
              <div className="max-h-28 overflow-y-auto rounded-xl border border-line bg-paper divide-y divide-line">
                {sortedLessons.map((l) => {
                  const picked = selectedIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => toggleLesson(l.id)}
                      className={`flex min-h-[34px] w-full items-center gap-2 px-2.5 py-1 text-left text-xs cursor-pointer ${
                        picked ? 'bg-surface-card font-semibold text-foreground' : 'text-muted-foreground hover:bg-surface-card/60'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          picked
                            ? 'border-outline bg-outline text-[#FFFCF0]'
                            : 'border-line bg-surface-card'
                        }`}
                      >
                        {picked && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
                      </span>
                      <span className="font-pixel text-[8px] tabular-nums shrink-0">
                        {l.unit}
                        {l.subUnit ? `.${l.subUnit}` : ''}
                      </span>
                      <span className="truncate">{l.topic}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Study Pointers */}
            <label className="block">
              <span className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                Study pointers (saved to quiz_pointers)
              </span>
              <textarea
                rows={2}
                value={pointers}
                onChange={(e) => setPointers(e.target.value)}
                placeholder="Key chapters, formulas, tables, or lecturer hints..."
                className="w-full rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs text-foreground focus:border-outline focus:outline-none resize-none"
              />
            </label>

            {statusMsg && (
              <p className="text-xs font-semibold text-teal-deep">{statusMsg}</p>
            )}
          </form>
        </div>
      ) : (
        /* =========================================
           MODE 2: MIDTERM & FINAL EXAM PLANNER
           ========================================= */
        <form
          onSubmit={handleSaveExam}
          className="rounded-2xl border-2 border-outline bg-surface-card p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="inline-flex items-center gap-1 rounded-xl bg-paper p-1 border border-line">
              {(
                [
                  { id: 'midterm', label: 'Midterm Exam' },
                  { id: 'final', label: 'Final Exam' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setExamTerm(t.id)}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                    examTerm === t.id
                      ? 'bg-outline text-[#FFFCF0]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-2 border-outline px-4 py-1 text-xs font-bold shadow-[0_2px_0_0_var(--shadow-ink)] active:translate-y-0.5 cursor-pointer"
              style={{ backgroundColor: palette.accentBg, color: palette.accentText }}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
              <span>{examSaved ? 'Saved!' : 'Save Exam Plan'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-[11px] font-semibold text-muted-foreground mb-1">
                Exam date
              </span>
              <input
                type="date"
                value={currentExam.date ?? ''}
                onChange={(e) =>
                  setExamDraft((prev) => ({
                    ...prev,
                    [examTerm]: { ...prev[examTerm], date: e.target.value },
                  }))
                }
                className="h-10 w-full rounded-xl border border-line bg-paper px-3 text-xs font-medium tabular-nums focus:border-outline focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] font-semibold text-muted-foreground mb-1">
                Target score / grade
              </span>
              <input
                type="text"
                value={currentExam.target ?? ''}
                onChange={(e) =>
                  setExamDraft((prev) => ({
                    ...prev,
                    [examTerm]: { ...prev[examTerm], target: e.target.value },
                  }))
                }
                placeholder="e.g. 90% or 1.25"
                className="h-10 w-full rounded-xl border border-line bg-paper px-3 text-xs font-medium tabular-nums focus:border-outline focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] font-semibold text-muted-foreground mb-1">
                Recorded {examTerm === 'midterm' ? 'term_1' : 'term_2'} grade
              </span>
              <input
                type="text"
                value={examTerm === 'midterm' ? term1Draft : term2Draft}
                onChange={(e) =>
                  examTerm === 'midterm'
                    ? setTerm1Draft(e.target.value)
                    : setTerm2Draft(e.target.value)
                }
                placeholder="e.g. 1.50"
                className="h-10 w-full rounded-xl border border-line bg-paper px-3 text-xs font-bold tabular-nums focus:border-outline focus:outline-none"
              />
            </label>
          </div>

          {/* Unit Coverage Checkboxes */}
          <div>
            <span className="block font-pixel text-[8px] font-bold text-muted-foreground mb-1.5">
              EXAM UNIT COVERAGE
            </span>
            {unitLabels.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add lessons first to check off covered units.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {unitLabels.map((label) => {
                  const checked = currentExam.coverage.includes(label);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleExamCoverage(label)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border-2 px-3 py-1 text-xs font-bold cursor-pointer ${
                        checked
                          ? 'border-outline bg-teal-soft text-teal-deep'
                          : 'border-line bg-paper text-muted-foreground hover:border-outline'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Exam Notes & Pointers */}
          <label className="block">
            <span className="block font-pixel text-[8px] font-bold text-muted-foreground mb-1.5">
              EXAM NOTES &amp; HIGH-YIELD POINTERS
            </span>
            <textarea
              rows={4}
              value={currentExam.notes ?? ''}
              onChange={(e) =>
                setExamDraft((prev) => ({
                  ...prev,
                  [examTerm]: { ...prev[examTerm], notes: e.target.value },
                }))
              }
              placeholder="Write exam format (MCQ, practical, dosage), priority topics, and weak areas to revisit..."
              className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-xs sm:text-sm text-foreground leading-relaxed focus:border-outline focus:outline-none"
            />
          </label>
        </form>
      )}
    </section>
  );
};
