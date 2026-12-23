import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDot,
  Clock,
  ExternalLink,
  Plus,
  X,
} from 'lucide-react';
import {
  ConfidenceLevel,
  LessonStatus,
  formatRelativeEdit,
  formatShortDate,
} from '@/src/lib/arcade';
import { AnimatePresence, motion } from 'motion/react';
import {
  SubjectColorPalette,
  SubjectItemIconId,
  SubjectLessonRecord,
  SubjectNoteMetadata,
  VaultImageCandidate,
  confidenceToDots,
  cycleConfidenceLevel,
  formatLessonStatusLabel,
  formatScoreNum,
  getGbaLcdPalette,
  getLessonQuiz,
  isCustomImageIcon,
  nextLessonStatus,
  normalizeGbaLcd,
  normalizeItemIcon,
} from '@/src/lib/subject-note';
import { IconPickerControl, SubjectItemIcon } from './SubjectItemIcon';
import { LessonFilter } from './SubjectGbaHeader';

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

/** Smartly formats unit + sub_unit without duplicating e.g. `1` + `1.4` -> `UNIT 1.4` */
function formatLessonUnitLabel(unit: number | string, subUnit?: string): string {
  const u = String(unit ?? '1').trim();
  const s = String(subUnit ?? '').trim();
  if (!s || s === '0') return `UNIT ${u}`;
  if (s.startsWith(`${u}.`) || s.includes('.')) {
    return `UNIT ${s}`;
  }
  return `UNIT ${u} · L${s}`;
}

interface SubjectInventoryBinderProps {
  meta: SubjectNoteMetadata;
  palette: SubjectColorPalette;
  sortedLessons: SubjectLessonRecord[];
  filteredLessons: SubjectLessonRecord[];
  today: string;
  searchQuery: string;
  lessonFilter: LessonFilter;
  folderMissing?: boolean;
  emptyDiagnostic?: string;
  onClearFilter: () => void;
  onOpenNewLesson: () => void;
  onOpenLessonNote: (lesson: SubjectLessonRecord, newLeaf?: boolean) => void;
  onChangeLessonStatus: (
    lessonId: string,
    nextStatus: LessonStatus,
  ) => void | Promise<void>;
  onChangeLessonConfidence: (
    lessonId: string,
    confidence: ConfidenceLevel | undefined,
  ) => void | Promise<void>;
  onChangeLessonIcon: (
    lessonId: string,
    icon: SubjectItemIconId,
  ) => void | Promise<void>;
  onJumpToCalculatorForLesson: (lesson: SubjectLessonRecord) => void;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onResolveAssetUrl?: (raw: string) => string | undefined;
}

/**
 * Frameless lesson inventory integrated directly into the note surface,
 * with subtle darkened rounded-rectangle rows for clean separation.
 */
export const SubjectInventoryBinder: React.FC<SubjectInventoryBinderProps> = ({
  meta,
  palette,
  sortedLessons,
  filteredLessons,
  today,
  searchQuery,
  lessonFilter,
  folderMissing = false,
  emptyDiagnostic,
  onClearFilter,
  onOpenNewLesson,
  onOpenLessonNote,
  onChangeLessonStatus,
  onChangeLessonConfidence,
  onChangeLessonIcon,
  onJumpToCalculatorForLesson,
  onSearchVaultImages,
  onResolveAssetUrl,
}) => {
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
  const [infoLessonId, setInfoLessonId] = useState<string | null>(null);

  const infoLesson = useMemo(
    () =>
      infoLessonId
        ? sortedLessons.find((l) => l.id === infoLessonId) ?? null
        : null,
    [infoLessonId, sortedLessons],
  );

  const groupedByUnit = useMemo(() => {
    const map = new Map<string, SubjectLessonRecord[]>();
    for (const l of filteredLessons) {
      const key = String(l.unit || 1);
      const list = map.get(key) ?? [];
      list.push(l);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => numericSort(a, b));
  }, [filteredLessons]);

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

  const lcd = getGbaLcdPalette(normalizeGbaLcd(meta.gbaLcd));
  const isDarkLcd = lcd.id === 'indigo' || lcd.id === 'oled';
  const completeFill = isDarkLcd ? lcd.ink : lcd.swatch;
  const completeInk = isDarkLcd ? lcd.swatch : lcd.barFill;

  const hasActiveFilter = Boolean(searchQuery.trim()) || lessonFilter !== 'all';
  const infoQuiz = infoLesson ? getLessonQuiz(infoLesson, today) : null;

  const renderStatusIcon = (status: LessonStatus) => {
    if (status === 'done') {
      return (
        <CheckCircle2
          className="h-5 w-5 shrink-0 transition-transform duration-200"
          style={{
            color: completeInk,
            fill: completeFill,
          }}
          strokeWidth={2.2}
        />
      );
    }
    if (status === 'ongoing') {
      return (
        <CircleDot
          className="h-5 w-5 shrink-0 text-[#D65D2E] dark:text-[#F49B78] transition-colors duration-200"
          strokeWidth={2.4}
        />
      );
    }
    return (
      <Circle
        className="h-5 w-5 shrink-0 text-[#8B8073] dark:text-[#7E7870] transition-colors duration-200"
        strokeWidth={2.1}
      />
    );
  };

  return (
    <div className="w-full min-w-0 pt-1">
      {/* Subtle active-filter pill ONLY when filtered from the console screen */}
      {hasActiveFilter && (
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={onClearFilter}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E9E0CC] px-2.5 py-1 font-pixel text-[8px] font-bold leading-normal text-[#231F1C] dark:bg-white/10 dark:text-[#F3EFE6] hover:opacity-85 cursor-pointer"
          >
            <span>
              {[
                lessonFilter !== 'all' ? lessonFilter.toUpperCase() : null,
                searchQuery.trim() ? `"${searchQuery.trim()}"` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <X className="h-3 w-3 shrink-0" />
          </button>
          <span className="font-pixel text-[8px] leading-normal text-[#665D52] dark:text-[#A6A096] tabular-nums">
            {filteredLessons.length}/{sortedLessons.length}
          </span>
        </div>
      )}

      {/* Empty states */}
      {sortedLessons.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-line bg-[#EFE7D5]/80 px-5 py-8 text-center dark:bg-white/[0.06]">
          <p className="text-sm font-medium text-[#5C5349] dark:text-[#B5AEA4]">
            {emptyDiagnostic ??
              (folderMissing
                ? `Folder "${meta.lessonFolder}" not found.`
                : 'No lessons yet.')}
          </p>
          <button
            type="button"
            onClick={onOpenNewLesson}
            className="pa-card-frame mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold active:translate-y-0.5 cursor-pointer"
            style={{ backgroundColor: palette.accentBg, color: palette.accentText }}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>New lesson</span>
          </button>
        </div>
      ) : groupedByUnit.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-line bg-[#EFE7D5]/80 px-5 py-7 text-center dark:bg-white/[0.06]">
          <p className="text-sm font-medium text-[#5C5349] dark:text-[#B5AEA4]">
            No matching lessons.
          </p>
          <button
            type="button"
            onClick={onClearFilter}
            className="mt-2 font-pixel text-[8.5px] font-bold leading-normal text-[#231F1C] underline dark:text-[#F3EFE6] cursor-pointer"
          >
            RESET FILTER
          </button>
        </div>
      ) : (
        /* Frameless unit groups with subtle darkened rectangle per lesson */
        <div className="space-y-5">
          {groupedByUnit.map(([unitKey, items]) => {
            const collapsed = Boolean(collapsedUnits[unitKey]);
            const stat = unitTotals.get(unitKey) ?? {
              total: items.length,
              done: 0,
            };

            return (
              <section key={unitKey} className="min-w-0">
                {/* Clean hairline unit divider */}
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedUnits((prev) => ({
                      ...prev,
                      [unitKey]: !prev[unitKey],
                    }))
                  }
                  className="mb-2 flex w-full items-center gap-2 px-1 py-1 text-left cursor-pointer group"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#6B6156] dark:text-[#A6A096] transition-transform duration-200 ${
                      collapsed ? '-rotate-90' : 'rotate-0'
                    }`}
                  />
                  <span
                    className="pa-diag-stripe h-2.5 w-3.5 shrink-0 opacity-65"
                    style={{
                      color: palette.isLightSwatch ? '#8E7D6A' : palette.accentBg,
                    }}
                    aria-hidden="true"
                  />
                  <span className="font-pixel text-[9px] font-bold leading-normal tracking-wider text-[#5C5349] dark:text-[#C8C2B8]">
                    UNIT {unitKey}
                  </span>
                  <span className="relative h-[2px] flex-1 overflow-hidden rounded-full bg-line">
                    <span
                      className="block h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${stat.total > 0 ? Math.round((stat.done / stat.total) * 100) : 0}%`,
                        backgroundColor: palette.isLightSwatch ? '#8E7D6A' : palette.accentBg,
                      }}
                    />
                  </span>
                  <span className="shrink-0 font-pixel text-[8px] font-bold leading-normal text-[#6B6156] dark:text-[#A6A096] tabular-nums">
                    {stat.done}/{stat.total}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {!collapsed && (
                    <motion.div
                      key={`unit-${unitKey}`}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-2 pb-1">
                    {items.map((lesson) => {
                      const iconVal = normalizeItemIcon(lesson.icon, 'book-open');
                      const hasImg = isCustomImageIcon(iconVal);
                      const dots = confidenceToDots(lesson.confidence);
                      const q = getLessonQuiz(lesson, today);
                      const unitLabel = formatLessonUnitLabel(
                        lesson.unit,
                        lesson.subUnit,
                      );

                      return (
                        <div
                          key={lesson.id}
                          className={`pa-row-lift pa-lesson-row group flex w-full items-center gap-3.5 rounded-2xl border-[1.5px] border-line px-3 py-2.5 shadow-[0_2px_0_0_var(--line)] transition-colors ${
                            lesson.status === 'done'
                              ? 'bg-[#EAE2CF]/90 hover:bg-[#E2D9C4] dark:bg-white/[0.05] dark:hover:bg-white/[0.08]'
                              : 'bg-[#EFE8D6]/92 hover:bg-[#E7DEC9] dark:bg-white/[0.07] dark:hover:bg-white/[0.11]'
                          }`}
                        >
                          {/* LARGE CUSTOMIZABLE ICON (taps open RPG Game Info Card modal) */}
                          <button
                            type="button"
                            onClick={() => setInfoLessonId(lesson.id)}
                            title="Inspect & customize icon"
                            aria-label={`Open info card for ${lesson.topic}`}
                            className="pa-btn-hw relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#231F1C] p-0 shadow-[0_3px_0_0_#231F1C] transition-transform hover:scale-[1.03] active:translate-y-0.5 cursor-pointer dark:border-[#4F4A44] dark:shadow-[0_3px_0_0_#090909]"
                            style={{
                              color:
                                lesson.status === 'done'
                                  ? palette.accentText
                                  : palette.softText,
                              backgroundColor: hasImg
                                ? '#FFFCF0'
                                : lesson.status === 'done'
                                  ? palette.accentBg
                                  : palette.softBg,
                            }}
                          >
                            <SubjectItemIcon
                              name={iconVal}
                              resolveAssetUrl={onResolveAssetUrl}
                              className="h-7 w-7 sm:h-8 sm:w-8 shrink-0"
                              imageClassName="h-full w-full object-cover"
                              strokeWidth={2}
                            />
                          </button>

                          {/* LESSON TITLE & UNIT NUMBER (stacked cleanly, left-aligned!) */}
                          <button
                            type="button"
                            onClick={(e) =>
                              onOpenLessonNote(lesson, e.metaKey || e.ctrlKey)
                            }
                            className="flex min-w-0 flex-1 flex-col items-start justify-center gap-0.5 py-0.5 text-left cursor-pointer"
                          >
                            <span
                              className={`block w-full truncate font-display text-[15px] sm:text-[17px] font-bold leading-snug ${
                                lesson.status === 'done'
                                  ? 'text-[#524A42] dark:text-[#B8B2A8]'
                                  : 'text-[#231F1C] dark:text-[#F5F1E8]'
                              }`}
                            >
                              {lesson.topic}
                            </span>
                            <span className="inline-block font-pixel text-[8px] font-bold leading-normal tracking-wider text-[#6A6055] dark:text-[#A6A096] tabular-nums">
                              {unitLabel}
                            </span>
                          </button>

                          {/* RIGHT ICON-ONLY INDICATORS: Quiz Icon + Confidence Dots + Status */}
                          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                            {/* Simple quiz completion icon ONLY (no quiz name or score text!) */}
                            {q && (
                              <button
                                type="button"
                                onClick={() => onJumpToCalculatorForLesson(lesson)}
                                title={
                                  q.done
                                    ? 'Quiz completed — open in console'
                                    : 'Upcoming quiz — open in console'
                                }
                                aria-label={
                                  q.done ? 'Quiz completed' : 'Quiz upcoming'
                                }
                                className="pa-btn-hw flex h-8 w-8 shrink-0 items-center justify-center rounded-xl p-0 transition-transform hover:scale-110 cursor-pointer"
                                style={
                                  q.done
                                    ? {
                                        backgroundColor: completeFill,
                                        color: completeInk,
                                        border: `1.5px solid ${completeInk}`,
                                      }
                                    : {
                                        backgroundColor: palette.softBg,
                                        color: palette.softText,
                                      }
                                }
                              >
                                {q.done ? (
                                  <BadgeCheck
                                    className="h-4.5 w-4.5 shrink-0"
                                    strokeWidth={2.4}
                                  />
                                ) : (
                                  <Clock
                                    className="h-4 w-4 shrink-0"
                                    strokeWidth={2.4}
                                  />
                                )}
                              </button>
                            )}

                            {/* 1-3 Confidence dots */}
                            <button
                              type="button"
                              onClick={() =>
                                void onChangeLessonConfidence(
                                  lesson.id,
                                  cycleConfidenceLevel(lesson.confidence),
                                )
                              }
                              title={
                                lesson.confidence
                                  ? `Confidence: ${CONF_LABEL[lesson.confidence]}`
                                  : 'Set confidence (1–3)'
                              }
                              aria-label={`Cycle confidence for ${lesson.topic}`}
                              className="flex h-8 shrink-0 items-center gap-1 rounded-xl px-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            >
                              {[1, 2, 3].map((n) => {
                                const filled = n <= dots;
                                const isCompleteDots = dots === 3 && filled;
                                return (
                                  <span
                                    key={n}
                                    className="h-2.5 w-2.5 shrink-0 rounded-full border transition-all duration-200"
                                    style={{
                                      backgroundColor: filled
                                        ? isCompleteDots
                                          ? completeFill
                                          : CONF_DOT_COLOR[dots]
                                        : 'transparent',
                                      borderColor: isCompleteDots
                                        ? completeInk
                                        : undefined,
                                      transform: isCompleteDots ? 'scale(1.06)' : undefined,
                                    }}
                                  />
                                );
                              })}
                            </button>

                            {/* 3-state status cycle icon */}
                            <button
                              type="button"
                              onClick={() =>
                                void onChangeLessonStatus(
                                  lesson.id,
                                  nextLessonStatus(lesson.status),
                                )
                              }
                              title={`Status: ${formatLessonStatusLabel(lesson.status)}`}
                              aria-label={`Cycle status for ${lesson.topic}`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl p-0 hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 cursor-pointer"
                            >
                              {renderStatusIcon(lesson.status)}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })}
        </div>
      )}

      {/* POP-OUT RPG GAME INFORMATION CARD MODAL */}
      <AnimatePresence>
      {infoLesson && (
        <motion.div
          key="info-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setInfoLessonId(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${infoLesson.topic} info card`}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md overflow-hidden rounded-[22px] border-[3px] border-[#231F1C] bg-[#FFFCF0] text-[#231F1C] shadow-[6px_6px_0_0_#231F1C]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Card Header Banner */}
            <div
              className={`flex items-center justify-between gap-3 border-b-[3px] border-[#231F1C] px-4 py-3 ${
                palette.isLightSwatch ? 'text-[#231F1C]' : 'text-white'
              }`}
              style={{ background: palette.gradient }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#231F1C] bg-[#FFFCF0] shadow-[0_2px_0_0_#231F1C]"
                  style={{ color: palette.softText }}
                >
                  <SubjectItemIcon
                    name={normalizeItemIcon(infoLesson.icon, 'book-open')}
                    resolveAssetUrl={onResolveAssetUrl}
                    className="h-6 w-6 shrink-0"
                    imageClassName="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <span
                    className={`block font-pixel text-[7.5px] font-bold leading-normal ${
                      palette.isLightSwatch ? 'text-[#231F1C]/75' : 'text-white/90'
                    }`}
                  >
                    {formatLessonUnitLabel(infoLesson.unit, infoLesson.subUnit)}
                  </span>
                  <h3
                    className={`truncate font-display text-base font-bold leading-tight ${
                      palette.isLightSwatch ? 'text-[#231F1C]' : 'text-white'
                    }`}
                  >
                    {infoLesson.topic}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInfoLessonId(null)}
                aria-label="Close info card"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/20 p-0 text-white hover:bg-black/35 cursor-pointer"
              >
                <X className="h-4 w-4 shrink-0" />
              </button>
            </div>

            <div className="max-h-[68vh] space-y-4 overflow-y-auto p-4 text-[#231F1C]">
              {/* Status & Confidence */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1.5 block font-pixel text-[7.5px] font-bold leading-normal text-[#6E645A]">
                    STATUS
                  </span>
                  <div className="flex rounded-xl border-2 border-[#231F1C] bg-[#F3EAD5] p-0.5">
                    {(
                      [
                        { id: 'not-started', label: 'Todo' },
                        { id: 'ongoing', label: 'Active' },
                        { id: 'done', label: 'Done' },
                      ] as const
                    ).map((st) => {
                      const active = infoLesson.status === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            void onChangeLessonStatus(infoLesson.id, st.id)
                          }
                          className={`flex-1 rounded-lg py-1.5 text-center text-[11px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[#231F1C] text-[#FFFCF0]'
                              : 'text-[#5A5147] hover:text-[#231F1C]'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block font-pixel text-[7.5px] font-bold leading-normal text-[#6E645A]">
                    CONFIDENCE
                  </span>
                  <div className="flex rounded-xl border-2 border-[#231F1C] bg-[#F3EAD5] p-0.5">
                    {(
                      [
                        { id: 'shaky', label: '1' },
                        { id: 'okay', label: '2' },
                        { id: 'solid', label: '3' },
                      ] as const
                    ).map((c) => {
                      const active = infoLesson.confidence === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            void onChangeLessonConfidence(
                              infoLesson.id,
                              active ? undefined : c.id,
                            )
                          }
                          title={CONF_LABEL[c.id]}
                          className={`flex-1 rounded-lg py-1.5 text-center font-pixel text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[#231F1C] text-[#FFFCF0]'
                              : 'text-[#5A5147] hover:text-[#231F1C]'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dual-source Icon Picker (Lucide + Local Vault Images) */}
              <div>
                <span className="mb-1.5 block font-pixel text-[7.5px] font-bold leading-normal text-[#6E645A]">
                  ITEM ICON
                </span>
                <IconPickerControl
                  value={normalizeItemIcon(infoLesson.icon, 'book-open')}
                  onChange={(nextIcon) =>
                    void onChangeLessonIcon(infoLesson.id, nextIcon)
                  }
                  onSearchVaultImages={onSearchVaultImages}
                  onResolveAssetUrl={onResolveAssetUrl}
                  accentBg={palette.accentBg}
                  accentText={palette.accentText}
                />
              </div>

              {/* Quiz summary card */}
              <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#E0D4BD] bg-[#FAF4E4] px-3 py-2.5">
                <div className="min-w-0">
                  <span className="block font-pixel text-[7px] font-bold leading-normal text-[#6E645A]">
                    ASSESSMENT
                  </span>
                  {infoQuiz ? (
                    <div className="mt-0.5 space-y-0.5">
                      <p className="truncate text-xs font-bold text-[#231F1C]">
                        {infoQuiz.name || 'Quiz'}
                        {infoQuiz.score !== null && infoQuiz.total
                          ? ` · ${formatScoreNum(infoQuiz.score)}/${formatScoreNum(infoQuiz.total)}`
                          : infoQuiz.date
                            ? ` · ${formatShortDate(infoQuiz.date)}`
                            : infoQuiz.done
                              ? ' · Completed'
                              : ''}
                      </p>
                      {infoLesson.quizPointers && (
                        <p className="text-[11px] text-[#5B5248]">
                          {infoLesson.quizPointers}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-0.5 text-xs text-[#7B7166]">
                      No quiz linked yet
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = infoLesson;
                    setInfoLessonId(null);
                    onJumpToCalculatorForLesson(target);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border-2 border-[#231F1C] bg-[#FFFCF0] px-2.5 py-1.5 font-pixel text-[7.5px] font-bold leading-normal text-[#231F1C] shadow-[0_2px_0_0_#231F1C] active:translate-y-0.5 cursor-pointer"
                >
                  <Calculator className="h-3 w-3 shrink-0" />
                  <span>{infoQuiz ? 'EDIT' : 'PLAN'}</span>
                </button>
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-between gap-2 border-t border-[#E3D6BE] bg-[#F7F0DE] px-4 py-3">
              <span className="font-pixel text-[7px] leading-normal text-[#7B7166]">
                {infoLesson.lastEditedISO
                  ? formatRelativeEdit(infoLesson.lastEditedISO, today)
                  : ''}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  const target = infoLesson;
                  setInfoLessonId(null);
                  onOpenLessonNote(target, e.metaKey || e.ctrlKey);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#231F1C] px-3.5 py-1.5 text-xs font-bold shadow-[0_2px_0_0_#231F1C] active:translate-y-0.5 cursor-pointer"
                style={{
                  backgroundColor: palette.accentBg,
                  color: palette.accentText,
                }}
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>Open Note</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
