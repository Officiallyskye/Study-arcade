import React from 'react';
import { motion } from 'motion/react';
import { HubPeriodFilter, HubTermFilter } from '@/src/lib/arcade';

interface PeriodFilterBarProps {
  value: HubPeriodFilter;
  years?: string[];
  semesters?: string[];
  onChange: (next: HubPeriodFilter) => void;
}

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 32 };
const YEARS = [1, 2, 3, 4] as const;

export const PeriodFilterBar: React.FC<PeriodFilterBarProps> = ({ value, onChange }) => {
  const yearNum = Math.min(4, Math.max(1, Number(value.year) || 1));
  const semIsSecond = value.semester === '2';
  const hasMidterm = value.term === 'midterm' || value.term === 'both';
  const hasFinal = value.term === 'final' || value.term === 'both';
  const fillPct = ((yearNum - 1) / 3) * 100;

  const toggleTerm = (side: 'midterm' | 'final') => {
    let nextMid = hasMidterm;
    let nextFin = hasFinal;
    if (side === 'midterm') {
      if (hasMidterm && !hasFinal) return;
      nextMid = !hasMidterm;
    } else {
      if (hasFinal && !hasMidterm) return;
      nextFin = !hasFinal;
    }
    const nextTerm: HubTermFilter =
      nextMid && nextFin ? 'both' : nextMid ? 'midterm' : 'final';
    onChange({ ...value, term: nextTerm });
  };

  return (
    <section
      aria-label="Academic period filter"
      className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2.5"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {/* Year 1-4 tactile slider (numbers only) */}
        <div
          role="group"
          aria-label="Year"
          className="flex h-[38px] items-center gap-2.5 rounded-full border-2 border-outline bg-paper px-3 shadow-[0_2px_0_0_var(--shadow-ink)]"
        >
          <span
            className="w-3 text-center text-xs font-bold leading-none text-foreground tabular-nums"
            aria-hidden="true"
          >
            {yearNum}
          </span>

          <div className="relative flex h-6 w-[112px] items-center px-2">
            <div className="relative h-2 w-full rounded-full border border-outline/30 bg-background">
              <div
                className="h-full rounded-full bg-foreground transition-[width] duration-150"
                style={{ width: `${fillPct}%` }}
              />

              <div
                className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-between"
                aria-hidden="true"
              >
                {YEARS.map((y) => (
                  <span
                    key={y}
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      y <= yearNum ? 'bg-surface-card' : 'bg-outline/35'
                    }`}
                  />
                ))}
              </div>

              <motion.span
                aria-hidden="true"
                animate={{ left: `${fillPct}%` }}
                transition={SPRING}
                className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-outline bg-surface-card shadow-[0_2px_0_0_var(--shadow-ink)]"
              />
            </div>

            <input
              type="range"
              min={1}
              max={4}
              step={1}
              value={yearNum}
              onChange={(e) => onChange({ ...value, year: e.target.value })}
              aria-label="Year"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>

        {/* Semester 1-2 tactile switch (numbers only) */}
        <button
          type="button"
          role="switch"
          aria-checked={semIsSecond}
          aria-label={`Semester ${value.semester}`}
          onClick={() => onChange({ ...value, semester: semIsSecond ? '1' : '2' })}
          className="relative inline-flex h-[38px] w-[72px] shrink-0 items-center justify-between rounded-full border-2 border-outline bg-paper p-1 shadow-[0_2px_0_0_var(--shadow-ink)] cursor-pointer"
        >
          <motion.span
            aria-hidden="true"
            animate={{ x: semIsSecond ? 32 : 0 }}
            transition={SPRING}
            className="absolute left-1 h-[26px] w-[28px] rounded-full border-2 border-outline bg-surface-card shadow-[0_1px_0_0_var(--shadow-ink)]"
          />
          <span
            className={`relative z-10 w-[28px] text-center text-xs font-bold tabular-nums transition-colors ${
              !semIsSecond ? 'text-foreground' : 'text-muted-foreground'
            }`}
          >
            1
          </span>
          <span
            className={`relative z-10 w-[28px] text-center text-xs font-bold tabular-nums transition-colors ${
              semIsSecond ? 'text-foreground' : 'text-muted-foreground'
            }`}
          >
            2
          </span>
        </button>
      </div>

      {/* Halved Midterms / Finals independent multi-toggle */}
      <div
        role="group"
        aria-label="Exam term"
        className="relative grid w-full min-w-[180px] grid-cols-2 overflow-hidden rounded-full border-2 border-outline bg-paper shadow-[0_2px_0_0_var(--shadow-ink)] sm:w-auto sm:min-w-[200px]"
      >
        <button
          type="button"
          onClick={() => toggleTerm('midterm')}
          aria-pressed={hasMidterm}
          className={`relative flex min-h-[36px] items-center justify-center border-r-2 border-outline px-4 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            hasMidterm ? 'text-white' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ opacity: hasMidterm ? 1 : 0, scaleX: hasMidterm ? 1 : 0.85 }}
            transition={SPRING}
            className="absolute inset-0 origin-left bg-teal"
          />
          <span className="relative z-10">Midterms</span>
        </button>

        <button
          type="button"
          onClick={() => toggleTerm('final')}
          aria-pressed={hasFinal}
          className={`relative flex min-h-[36px] items-center justify-center px-4 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            hasFinal ? 'text-white' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ opacity: hasFinal ? 1 : 0, scaleX: hasFinal ? 1 : 0.85 }}
            transition={SPRING}
            className="absolute inset-0 origin-right bg-terra"
          />
          <span className="relative z-10">Finals</span>
        </button>
      </div>
    </section>
  );
};
