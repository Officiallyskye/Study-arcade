import { addDaysISO, diffDays, iso } from './arcade';

export type BudgetEntryKind = 'spend' | 'recv';
export type BudgetScope = 'week' | 'month';

export interface BudgetEntry {
  id: string;
  day: string;
  item: string;
  amount: number;
  kind: BudgetEntryKind;
  category: string;
  source: string;
  path: string;
  line?: number;
}

export interface NewBudgetEntryPayload {
  kind: BudgetEntryKind;
  item: string;
  amount: number;
  tag: string;
  day: string;
}

export interface BudgetEntryPatch {
  kind?: BudgetEntryKind;
  item?: string;
  amount?: number;
  tag?: string;
  day?: string;
}

export interface BudgetHubNoteSettings {
  dailyFolder: string;
  currency: string;
  locale: string;
  weeklyBudget: number;
  historyDays: number;
  weekStart: number; // 1 = Monday .. 7 = Sunday
  spentHeading: string;
  receivedHeading: string;
  categories: string[];
  incomeSources: string[];
  baseBalancePath: string;
  startingBalance: number | null;
  startingDate: string | null;
  shell: string;
  scanlines: boolean;
}

export const DEFAULT_BUDGET_CATEGORIES = [
  'Food',
  'Transport',
  'School',
  'Bills',
  'Shopping',
  'Health',
  'Other',
];

export const DEFAULT_INCOME_SOURCES = ['Allowance', 'Salary', 'Gift', 'Other'];

export const DEFAULT_BUDGET_HUB_SETTINGS: BudgetHubNoteSettings = {
  dailyFolder: '02 - Personal/Daily',
  currency: '₱',
  locale: 'en-PH',
  weeklyBudget: 1500,
  historyDays: 120,
  weekStart: 1,
  spentHeading: 'Spent',
  receivedHeading: 'Received',
  categories: [...DEFAULT_BUDGET_CATEGORIES],
  incomeSources: [...DEFAULT_INCOME_SOURCES],
  baseBalancePath: '02 - Personal/Base Balance.md',
  startingBalance: 700,
  startingDate: null,
  shell: 'orange',
  scanlines: true,
};

export interface BudgetDayBucket {
  day: string;
  label: string;
  shortLabel: string;
  spent: number;
  received: number;
  future: boolean;
  isToday: boolean;
}

export interface BudgetCategorySummary {
  name: string;
  total: number;
  pct: number;
  count: number;
  color: string;
}

export interface BudgetPeriodMetrics {
  scope: BudgetScope;
  offset: number;
  startISO: string;
  endISO: string;
  days: number;
  periodTitle: string;
  periodSubtitle: string;
  spend: BudgetEntry[];
  recv: BudgetEntry[];
  spent: number;
  received: number;
  net: number;
  prevSpent: number;
  budget: number;
  budgetPct: number;
  budgetLeft: number;
  overBudget: boolean;
  elapsed: number;
  isCurrent: boolean;
  remainingDays: number;
  perDayLeft: number;
  dailyAverage: number;
  projectedTotal: number | null;
  biggestExpense: BudgetEntry | null;
  noSpendDays: number;
  vsPrevPct: number | null;
  perDay: BudgetDayBucket[];
  categories: BudgetCategorySummary[];
  walletBalance: number | null;
  allCategories: string[];
  allSources: string[];
  narrativeRead: string;
}

export interface BudgetWalletBreakdown {
  startingBalance: number;
  startingDate: string | null;
  totalReceived: number;
  totalSpent: number;
  walletBalance: number;
  countSinceDate: number;
}

export interface TodayBudgetSnapshot {
  dayISO: string;
  spent: number;
  received: number;
  net: number;
  spendEntries: BudgetEntry[];
  recvEntries: BudgetEntry[];
  categories: BudgetCategorySummary[];
}

const BUDGET_PALETTE = [
  '#D65D2E', // Main Hub terra
  '#2FA4A0', // Main Hub teal
  '#EA7E48', // Warm orange light
  '#1E7D7A', // Deep teal
  '#F2A374', // Soft apricot terra
  '#58BDB9', // Seafoam teal
  '#A63E1A', // Deep terra
  '#155B59', // Midnight teal
];

function asStringList(raw: unknown, fallback: string[]): string[] {
  if (Array.isArray(raw)) {
    const out = raw.map((v) => String(v).trim()).filter(Boolean);
    return out.length > 0 ? out : [...fallback];
  }
  if (typeof raw === 'string' && raw.trim()) {
    const out = raw
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    return out.length > 0 ? out : [...fallback];
  }
  return [...fallback];
}

function parseOptionalNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const cleaned = String(raw).replace(/[₱,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseOptionalISO(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const m = raw.match(/\d{4}-\d{2}-\d{2}/);
    return m ? m[0] : null;
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return iso(raw);
  }
  return null;
}

export function normalizeBudgetHubSettings(
  raw?: Record<string, unknown> | null,
  baseBalanceFm?: Record<string, unknown> | null,
): BudgetHubNoteSettings {
  const fm = raw ?? {};
  const bb = baseBalanceFm ?? {};

  const weeklyBudgetRaw = parseOptionalNumber(fm.weekly_budget ?? fm.weeklyBudget);
  const historyRaw = parseOptionalNumber(fm.history_days ?? fm.historyDays);
  const weekStartRaw = parseOptionalNumber(fm.week_start ?? fm.weekStart);

  const startingBalance =
    parseOptionalNumber(bb.starting_balance ?? fm.starting_balance ?? fm.startingBalance);
  const startingDate =
    parseOptionalISO(bb.starting_date ?? fm.starting_date ?? fm.startingDate);

  return {
    dailyFolder:
      typeof (fm.daily_folder ?? fm.dailyFolder) === 'string' &&
      String(fm.daily_folder ?? fm.dailyFolder).trim()
        ? String(fm.daily_folder ?? fm.dailyFolder)
            .trim()
            .replace(/^\/+|\/+$/g, '')
        : DEFAULT_BUDGET_HUB_SETTINGS.dailyFolder,
    currency:
      typeof fm.currency === 'string' && fm.currency.trim()
        ? fm.currency.trim()
        : DEFAULT_BUDGET_HUB_SETTINGS.currency,
    locale:
      typeof fm.locale === 'string' && fm.locale.trim()
        ? fm.locale.trim()
        : DEFAULT_BUDGET_HUB_SETTINGS.locale,
    weeklyBudget:
      weeklyBudgetRaw !== null && weeklyBudgetRaw >= 0
        ? weeklyBudgetRaw
        : DEFAULT_BUDGET_HUB_SETTINGS.weeklyBudget,
    historyDays:
      historyRaw !== null && historyRaw >= 7
        ? Math.round(historyRaw)
        : DEFAULT_BUDGET_HUB_SETTINGS.historyDays,
    weekStart:
      weekStartRaw !== null && weekStartRaw >= 1 && weekStartRaw <= 7
        ? Math.round(weekStartRaw)
        : DEFAULT_BUDGET_HUB_SETTINGS.weekStart,
    spentHeading:
      typeof (fm.spent_heading ?? fm.spentHeading) === 'string' &&
      String(fm.spent_heading ?? fm.spentHeading).trim()
        ? String(fm.spent_heading ?? fm.spentHeading).trim()
        : DEFAULT_BUDGET_HUB_SETTINGS.spentHeading,
    receivedHeading:
      typeof (fm.received_heading ?? fm.receivedHeading) === 'string' &&
      String(fm.received_heading ?? fm.receivedHeading).trim()
        ? String(fm.received_heading ?? fm.receivedHeading).trim()
        : DEFAULT_BUDGET_HUB_SETTINGS.receivedHeading,
    categories: asStringList(fm.categories, DEFAULT_BUDGET_CATEGORIES),
    incomeSources: asStringList(
      fm.income_sources ?? fm.incomeSources,
      DEFAULT_INCOME_SOURCES,
    ),
    baseBalancePath:
      typeof (fm.base_balance_note ?? fm.baseBalancePath) === 'string' &&
      String(fm.base_balance_note ?? fm.baseBalancePath).trim()
        ? String(fm.base_balance_note ?? fm.baseBalancePath)
            .trim()
            .replace(/^\/+/, '')
        : DEFAULT_BUDGET_HUB_SETTINGS.baseBalancePath,
    startingBalance,
    startingDate,
    shell:
      typeof fm.shell === 'string' && fm.shell.trim()
        ? fm.shell.trim()
        : DEFAULT_BUDGET_HUB_SETTINGS.shell,
    scanlines: fm.scanlines !== false,
  };
}

export function cleanBudgetFieldText(raw: string): string {
  return String(raw)
    .replace(/[\[\]()]/g, '')
    .replace(/::/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function capitalizeWord(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  return s[0].toUpperCase() + s.slice(1);
}

export function canonicalizeCategory(raw: string, configuredCats: string[]): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Other';
  const match = configuredCats.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  if (match) return match;
  return capitalizeWord(trimmed);
}

export function canonicalizeSource(raw: string, configuredSources: string[]): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Other';
  const match = configuredSources.find((s) => s.toLowerCase() === trimmed.toLowerCase());
  if (match) return match;
  return capitalizeWord(trimmed);
}

export function formatMoney(
  amount: number,
  currency = '₱',
  locale = 'en-PH',
  decimals = 2,
): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Number(amount) || 0);
  if (decimals === 0) {
    return `${sign}${currency}${Math.round(abs).toLocaleString(locale)}`;
  }
  return `${sign}${currency}${abs.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function splitMoneyParts(
  amount: number,
  locale = 'en-PH',
): { sign: string; integer: string; decimal: string } {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Number(amount) || 0);
  const [w, d] = abs.toFixed(2).split('.');
  return {
    sign,
    integer: Number(w).toLocaleString(locale),
    decimal: d,
  };
}

export function parseBudgetLine(
  rawLine: string,
  dayISO: string,
  filePath: string,
  lineNumber: number,
): BudgetEntry | null {
  const listMatch = rawLine.match(/^\s*[-*+]\s+(.+)$/);
  if (!listMatch) return null;

  const body = listMatch[1];
  // Skip standard unchecked/checked markdown tasks unless they actually contain an inline amount field
  const fields: Record<string, string> = {};
  const bracketRe = /\[\s*([A-Za-z0-9_-]+)\s*::\s*([^\]]*)\]/g;
  let m: RegExpExecArray | null;
  while ((m = bracketRe.exec(body)) !== null) {
    fields[m[1].toLowerCase()] = m[2].trim();
  }

  const parenRe = /\(\s*([A-Za-z0-9_-]+)\s*::\s*([^)]*)\)/g;
  while ((m = parenRe.exec(body)) !== null) {
    const k = m[1].toLowerCase();
    if (!fields[k]) fields[k] = m[2].trim();
  }

  if (fields.amount === undefined) return null;
  const amount = parseOptionalNumber(fields.amount);
  if (amount === null || Number.isNaN(amount)) return null;

  const rawCat = fields.category?.trim() ?? '';
  const rawSrc = fields.source?.trim() ?? '';
  if (!rawCat && !rawSrc) return null;

  const kind: BudgetEntryKind = rawCat ? 'spend' : 'recv';
  const strippedBody = body
    .replace(/^\[[ xX\/\-]\]\s+/, '')
    .replace(/\[\s*[A-Za-z0-9_-]+\s*::\s*[^\]]*\]/g, '')
    .replace(/\(\s*[A-Za-z0-9_-]+\s*::\s*[^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const item = fields.item?.trim() || strippedBody || (kind === 'spend' ? rawCat : rawSrc) || 'Entry';

  return {
    id: `${filePath}::${lineNumber}`,
    day: dayISO,
    item,
    amount,
    kind,
    category: kind === 'spend' ? rawCat : '',
    source: kind === 'recv' ? rawSrc : '',
    path: filePath,
    line: lineNumber,
  };
}

export function formatBudgetDailyLine(payload: {
  kind: BudgetEntryKind;
  item: string;
  amount: number;
  tag: string;
}): string {
  const item = cleanBudgetFieldText(payload.item) || 'Entry';
  const tag = cleanBudgetFieldText(payload.tag) || 'Other';
  const amt = Math.round(Number(payload.amount) * 100) / 100;
  const fieldName = payload.kind === 'spend' ? 'category' : 'source';
  return `- [item:: ${item}] [amount:: ${amt}] [${fieldName}:: ${tag}]`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function insertBudgetLineUnderHeading(
  content: string,
  headingTitle: string,
  line: string,
  defaultHashes = '##',
): string {
  const useCRLF = content.includes('\r\n');
  const lines = content.split(/\r?\n/);
  const esc = escapeRegExp(headingTitle.trim());
  const strictRe = new RegExp(`^#{1,6}\\s+.*\\b${esc}\\s*$`, 'i');
  const looseRe = new RegExp(`^#{1,6}\\s+.*${esc}`, 'i');

  let hi = lines.findIndex((l) => strictRe.test(l.trim()));
  if (hi < 0) hi = lines.findIndex((l) => looseRe.test(l.trim()));

  if (hi < 0) {
    const trimmed = content.replace(/\s+$/, '');
    const sep = trimmed ? '\n\n' : '';
    const res = `${trimmed}${sep}${defaultHashes} ${headingTitle}\n${line}\n`;
    return useCRLF ? res.replace(/\n/g, '\r\n') : res;
  }

  let end = lines.length;
  for (let i = hi + 1; i < lines.length; i++) {
    if (/^#{1,6}\s/.test(lines[i])) {
      end = i;
      break;
    }
  }

  let at = hi;
  for (let i = hi + 1; i < end; i++) {
    if (/^\s*[-*]\s*/.test(lines[i])) {
      at = i;
    }
  }

  if (at > hi && /^\s*-\s*$/.test(lines[at])) {
    lines[at] = line;
  } else {
    lines.splice(at + 1, 0, line);
  }

  return lines.join(useCRLF ? '\r\n' : '\n');
}

export function getPeriodRange(
  todayISO: string,
  scope: BudgetScope,
  offset: number,
  weekStart = 1,
): { startISO: string; endISO: string; days: number } {
  const baseDate = new Date(`${todayISO}T00:00:00`);
  if (scope === 'week') {
    const jsDay = baseDate.getDay(); // 0 = Sun, 1 = Mon .. 6 = Sat
    const isoWeekday = jsDay === 0 ? 7 : jsDay; // 1 = Mon .. 7 = Sun
    const deltaToWeekStart = (isoWeekday - weekStart + 7) % 7;
    const mondayBase = addDaysISO(todayISO, -deltaToWeekStart);
    const startISO = addDaysISO(mondayBase, offset * 7);
    const endISO = addDaysISO(startISO, 6);
    return { startISO, endISO, days: 7 };
  }

  const targetMonth = new Date(baseDate.getFullYear(), baseDate.getMonth() + offset, 1);
  const year = targetMonth.getFullYear();
  const month = targetMonth.getMonth();
  const startISO = iso(new Date(year, month, 1));
  const endDate = new Date(year, month + 1, 0);
  const endISO = iso(endDate);
  const days = endDate.getDate();
  return { startISO, endISO, days };
}

function formatDateRangeSubtitle(
  startISO: string,
  endISO: string,
  scope: BudgetScope,
): string {
  const s = new Date(`${startISO}T00:00:00`);
  const e = new Date(`${endISO}T00:00:00`);
  if (scope === 'month') {
    return s.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
  const sPart = s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const ePart = sameMonth
    ? e.toLocaleDateString('en-US', { day: 'numeric', year: 'numeric' })
    : e.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `${sPart} – ${ePart}`;
}

export function getCategoryColor(
  categoryName: string,
  orderedCategories: string[],
): string {
  const idx = orderedCategories.findIndex(
    (c) => c.toLowerCase() === categoryName.toLowerCase(),
  );
  return BUDGET_PALETTE[(idx >= 0 ? idx : 0) % BUDGET_PALETTE.length];
}

export function computeBudgetMetrics(
  rawEntries: BudgetEntry[],
  scope: BudgetScope,
  offset: number,
  todayISO: string,
  settings: BudgetHubNoteSettings,
): BudgetPeriodMetrics {
  const { startISO, endISO, days } = getPeriodRange(
    todayISO,
    scope,
    offset,
    settings.weekStart,
  );

  // Normalize category & source capitalization for consistent grouping
  const normalizedEntries = rawEntries.map((e) => ({
    ...e,
    category: e.kind === 'spend' ? canonicalizeCategory(e.category, settings.categories) : '',
    source: e.kind === 'recv' ? canonicalizeSource(e.source, settings.incomeSources) : '',
  }));

  // Frequency ordering for quick-pick chips & consistent category colors
  const countFreq = (items: string[]): string[] => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (!item) continue;
      map.set(item, (map.get(item) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  };

  const allCategories = Array.from(
    new Set([
      ...settings.categories,
      ...countFreq(normalizedEntries.filter((e) => e.kind === 'spend').map((e) => e.category)),
    ]),
  );

  const allSources = Array.from(
    new Set([
      ...settings.incomeSources,
      ...countFreq(normalizedEntries.filter((e) => e.kind === 'recv').map((e) => e.source)),
    ]),
  );

  const curEntries = normalizedEntries.filter((e) => e.day >= startISO && e.day <= endISO);
  const spend = curEntries.filter((e) => e.kind === 'spend');
  const recv = curEntries.filter((e) => e.kind === 'recv');

  const sumAmt = (arr: BudgetEntry[]) => arr.reduce((acc, e) => acc + e.amount, 0);
  const spent = sumAmt(spend);
  const received = sumAmt(recv);
  const net = received - spent;

  // Previous period comparison
  const prevEndISO = addDaysISO(startISO, -1);
  let prevStartISO: string;
  if (scope === 'week') {
    prevStartISO = addDaysISO(startISO, -7);
  } else {
    const startDate = new Date(`${startISO}T00:00:00`);
    prevStartISO = iso(new Date(startDate.getFullYear(), startDate.getMonth() - 1, 1));
  }
  const prevSpent = sumAmt(
    normalizedEntries.filter(
      (e) => e.kind === 'spend' && e.day >= prevStartISO && e.day <= prevEndISO,
    ),
  );

  const elapsed =
    todayISO < startISO
      ? 0
      : todayISO > endISO
        ? days
        : diffDays(startISO, todayISO) + 1;
  const isCurrent = elapsed > 0 && elapsed <= days && todayISO >= startISO && todayISO <= endISO;
  const remainingDays = isCurrent ? Math.max(days - elapsed + 1, 1) : 0;

  const perDay: BudgetDayBucket[] = [];
  for (let i = 0; i < days; i++) {
    const dayISO = addDaysISO(startISO, i);
    const d = new Date(`${dayISO}T00:00:00`);
    const daySpend = sumAmt(spend.filter((e) => e.day === dayISO));
    const dayRecv = sumAmt(recv.filter((e) => e.day === dayISO));
    perDay.push({
      day: dayISO,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      shortLabel:
        days <= 10
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : String(d.getDate()),
      spent: daySpend,
      received: dayRecv,
      future: dayISO > todayISO,
      isToday: dayISO === todayISO,
    });
  }

  const byCatMap = new Map<string, { total: number; count: number }>();
  for (const e of spend) {
    const cur = byCatMap.get(e.category) ?? { total: 0, count: 0 };
    byCatMap.set(e.category, { total: cur.total + e.amount, count: cur.count + 1 });
  }
  const categories: BudgetCategorySummary[] = [...byCatMap.entries()]
    .map(([name, info]) => ({
      name,
      total: info.total,
      count: info.count,
      pct: spent > 0 ? Math.round((info.total / spent) * 100) : 0,
      color: getCategoryColor(name, allCategories),
    }))
    .sort((a, b) => b.total - a.total);

  const budget = settings.weeklyBudget > 0 ? (settings.weeklyBudget * days) / 7 : 0;
  const budgetPct = budget > 0 ? (spent / budget) * 100 : 0;
  const budgetLeft = budget - spent;
  const overBudget = budget > 0 && spent > budget;
  const perDayLeft =
    budget > 0 && isCurrent && budgetLeft > 0 ? budgetLeft / remainingDays : 0;

  const dailyAverage = elapsed > 0 ? spent / elapsed : spent / Math.max(days, 1);
  const projectedTotal =
    isCurrent && elapsed > 0 && elapsed < days ? (spent / elapsed) * days : null;

  const biggestExpense =
    spend.length > 0 ? [...spend].sort((a, b) => b.amount - a.amount)[0] : null;
  const noSpendDays = perDay.filter((d) => !d.future && d.spent === 0).length;
  const vsPrevPct =
    prevSpent > 0 ? Math.round(((spent - prevSpent) / prevSpent) * 100) : null;

  // Cumulative wallet balance respecting Base Balance (starting_balance + entries >= starting_date)
  let walletBalance: number | null = null;
  if (settings.startingBalance !== null || normalizedEntries.length > 0) {
    const base = settings.startingBalance ?? 0;
    const since = settings.startingDate;
    const relevant = since
      ? normalizedEntries.filter((e) => e.day >= since)
      : normalizedEntries;
    const totalIn = sumAmt(relevant.filter((e) => e.kind === 'recv'));
    const totalOut = sumAmt(relevant.filter((e) => e.kind === 'spend'));
    walletBalance = base + totalIn - totalOut;
  }

  const periodTitle =
    offset === 0
      ? `This ${scope}`
      : offset === -1
        ? `Last ${scope}`
        : offset === 1
          ? `Next ${scope}`
          : scope === 'week'
            ? 'Week view'
            : 'Month view';

  const periodSubtitle = formatDateRangeSubtitle(startISO, endISO, scope);

  // Concise narrative read
  const reads: string[] = [];
  if (spend.length === 0) {
    reads.push(`Nothing spent in this ${scope} yet.`);
  } else {
    if (budget > 0 && isCurrent) {
      const evenPace = (budget * elapsed) / days;
      const gap = spent - evenPace;
      if (gap > 5) {
        reads.push(
          `${formatMoney(gap, settings.currency, settings.locale, 0)} ahead of even pace.`,
        );
      } else if (gap < -5) {
        reads.push(
          `${formatMoney(-gap, settings.currency, settings.locale, 0)} under even pace.`,
        );
      } else {
        reads.push('Right on budget pace.');
      }
    }
    if (categories[0]) {
      reads.push(`${categories[0].name} leads at ${categories[0].pct}% of spending.`);
    }
    const heaviest = [...perDay].sort((a, b) => b.spent - a.spent)[0];
    if (heaviest && heaviest.spent > 0) {
      const fullDayName = new Date(`${heaviest.day}T00:00:00`).toLocaleDateString('en-US', {
        weekday: 'long',
      });
      reads.push(
        `${fullDayName} was heaviest at ${formatMoney(heaviest.spent, settings.currency, settings.locale, 0)}.`,
      );
    }
  }

  return {
    scope,
    offset,
    startISO,
    endISO,
    days,
    periodTitle,
    periodSubtitle,
    spend,
    recv,
    spent,
    received,
    net,
    prevSpent,
    budget,
    budgetPct,
    budgetLeft,
    overBudget,
    elapsed,
    isCurrent,
    remainingDays,
    perDayLeft,
    dailyAverage,
    projectedTotal,
    biggestExpense,
    noSpendDays,
    vsPrevPct,
    perDay,
    categories,
    walletBalance,
    allCategories,
    allSources,
    narrativeRead: reads.join(' '),
  };
}

export function computeWalletBreakdown(
  entries: BudgetEntry[],
  settings: BudgetHubNoteSettings,
): BudgetWalletBreakdown {
  const startingBalance = settings.startingBalance ?? 0;
  const startingDate = settings.startingDate;
  const relevant = startingDate
    ? entries.filter((e) => e.day >= startingDate)
    : entries;
  const totalReceived = relevant
    .filter((e) => e.kind === 'recv')
    .reduce((acc, e) => acc + (Number.isFinite(e.amount) ? e.amount : 0), 0);
  const totalSpent = relevant
    .filter((e) => e.kind === 'spend')
    .reduce((acc, e) => acc + (Number.isFinite(e.amount) ? e.amount : 0), 0);

  return {
    startingBalance,
    startingDate,
    totalReceived,
    totalSpent,
    walletBalance: startingBalance + totalReceived - totalSpent,
    countSinceDate: relevant.length,
  };
}

export function computeTodayBudgetSnapshot(
  entries: BudgetEntry[],
  todayISO: string,
  settings: BudgetHubNoteSettings,
): TodayBudgetSnapshot {
  const todayItems = entries.filter((e) => e.day === todayISO);
  const spendEntries = todayItems.filter((e) => e.kind === 'spend');
  const recvEntries = todayItems.filter((e) => e.kind === 'recv');
  const spent = spendEntries.reduce(
    (acc, e) => acc + (Number.isFinite(e.amount) ? e.amount : 0),
    0,
  );
  const received = recvEntries.reduce(
    (acc, e) => acc + (Number.isFinite(e.amount) ? e.amount : 0),
    0,
  );

  const allCats = [...settings.categories];
  for (const e of spendEntries) {
    if (e.category && !allCats.some((c) => c.toLowerCase() === e.category.toLowerCase())) {
      allCats.push(e.category);
    }
  }

  const byCat = new Map<string, { total: number; count: number }>();
  for (const e of spendEntries) {
    const key = e.category || 'Other';
    const cur = byCat.get(key) ?? { total: 0, count: 0 };
    byCat.set(key, { total: cur.total + e.amount, count: cur.count + 1 });
  }

  const categories: BudgetCategorySummary[] = [...byCat.entries()]
    .map(([name, info]) => ({
      name,
      total: info.total,
      count: info.count,
      pct: spent > 0 ? Math.round((info.total / spent) * 100) : 0,
      color: getCategoryColor(name, allCats),
    }))
    .sort((a, b) => b.total - a.total);

  return {
    dayISO: todayISO,
    spent,
    received,
    net: received - spent,
    spendEntries,
    recvEntries,
    categories,
  };
}

export function createInitialBudgetEntries(todayISO: string): BudgetEntry[] {
  const day = (delta: number) => addDaysISO(todayISO, delta);
  const pathOf = (d: string) => `02 - Personal/Daily/${d}.md`;

  const seed: Array<Omit<BudgetEntry, 'id' | 'path'>> = [
    // Today
    { day: day(0), item: 'Iced Americano & Pandesal', amount: 115, kind: 'spend', category: 'Food', source: '' },
    { day: day(0), item: 'Jeepney & UV Express', amount: 52, kind: 'spend', category: 'Transport', source: '' },
    { day: day(0), item: 'Clinical checklist printouts', amount: 45, kind: 'spend', category: 'School', source: '' },
    // Yesterday
    { day: day(-1), item: 'Carinderia lunch', amount: 110, kind: 'spend', category: 'Food', source: '' },
    { day: day(-1), item: 'Prepaid data load', amount: 99, kind: 'spend', category: 'Bills', source: '' },
    // 2 days ago
    { day: day(-2), item: 'Weekly allowance', amount: 1600, kind: 'recv', category: '', source: 'Allowance' },
    { day: day(-2), item: 'Penlight battery & alcohol', amount: 165, kind: 'spend', category: 'Health', source: '' },
    { day: day(-2), item: 'Milk tea after duty', amount: 135, kind: 'spend', category: 'Food', source: '' },
    // 3 days ago (no-spend day if earlier in week, or small fare)
    { day: day(-3), item: 'Tricycle to school', amount: 40, kind: 'spend', category: 'Transport', source: '' },
    // 4 days ago
    { day: day(-4), item: 'Nursing drug handbook tabbing set', amount: 185, kind: 'spend', category: 'School', source: '' },
    { day: day(-4), item: 'Dinner takeout', amount: 195, kind: 'spend', category: 'Food', source: '' },
    // 6-9 days ago (last week comparison)
    { day: day(-6), item: 'Tutoring session', amount: 450, kind: 'recv', category: '', source: 'Salary' },
    { day: day(-7), item: 'Grocery snacks & oatmeal', amount: 310, kind: 'spend', category: 'Food', source: '' },
    { day: day(-8), item: 'Lab coat laundry', amount: 140, kind: 'spend', category: 'Bills', source: '' },
    { day: day(-8), item: 'Commute pass reload', amount: 120, kind: 'spend', category: 'Transport', source: '' },
    { day: day(-9), item: 'Weekly allowance', amount: 1500, kind: 'recv', category: '', source: 'Allowance' },
    { day: day(-10), item: 'Scrub cap & badge reel', amount: 240, kind: 'spend', category: 'Shopping', source: '' },
    { day: day(-12), item: 'Anatomy flashcards printing', amount: 175, kind: 'spend', category: 'School', source: '' },
    { day: day(-14), item: 'Coffee study date', amount: 160, kind: 'spend', category: 'Food', source: '' },
    { day: day(-16), item: 'Weekly allowance', amount: 1500, kind: 'recv', category: '', source: 'Allowance' },
    { day: day(-17), item: 'Multivitamins', amount: 220, kind: 'spend', category: 'Health', source: '' },
  ];

  return seed.map((row, idx) => ({
    ...row,
    id: `seed-budget-${idx}-${row.day}`,
    path: pathOf(row.day),
  }));
}

export function addBudgetEntryToList(
  entries: BudgetEntry[],
  payload: NewBudgetEntryPayload,
  dailyFolder = '02 - Personal/Daily',
): BudgetEntry[] {
  const cleanFolder = dailyFolder.trim().replace(/^\/+|\/+$/g, '') || '02 - Personal/Daily';
  const item = cleanBudgetFieldText(payload.item) || 'Entry';
  const tag = cleanBudgetFieldText(payload.tag) || 'Other';
  const amount = Math.round(Number(payload.amount) * 100) / 100;
  const entry: BudgetEntry = {
    id: `budget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    day: payload.day,
    item,
    amount,
    kind: payload.kind,
    category: payload.kind === 'spend' ? tag : '',
    source: payload.kind === 'recv' ? tag : '',
    path: `${cleanFolder}/${payload.day}.md`,
  };
  return [entry, ...entries];
}

export function updateBudgetEntryInList(
  entries: BudgetEntry[],
  entryId: string,
  patch: BudgetEntryPatch,
): BudgetEntry[] {
  return entries.map((e) => {
    if (e.id !== entryId) return e;
    const nextKind = patch.kind ?? e.kind;
    const nextTag =
      patch.tag !== undefined
        ? cleanBudgetFieldText(patch.tag) || 'Other'
        : nextKind === 'spend'
          ? e.category || e.source || 'Other'
          : e.source || e.category || 'Other';
    return {
      ...e,
      kind: nextKind,
      item: patch.item !== undefined ? cleanBudgetFieldText(patch.item) || e.item : e.item,
      amount:
        patch.amount !== undefined && Number.isFinite(patch.amount) && patch.amount > 0
          ? Math.round(patch.amount * 100) / 100
          : e.amount,
      day: patch.day ?? e.day,
      category: nextKind === 'spend' ? nextTag : '',
      source: nextKind === 'recv' ? nextTag : '',
    };
  });
}

export function deleteBudgetEntryFromList(
  entries: BudgetEntry[],
  entryId: string,
): BudgetEntry[] {
  return entries.filter((e) => e.id !== entryId);
}

export function buildBudgetHubNoteTemplateMarkdown(): string {
  return `---
type: budget-hub
cssclasses:
  - pocket-arcade-budget
daily_folder: 02 - Personal/Daily
currency: ₱
weekly_budget: 1500
history_days: 120
week_start: 1
spent_heading: Spent
received_heading: Received
base_balance_note: 02 - Personal/Base Balance.md
categories:
  - Food
  - Transport
  - School
  - Bills
  - Shopping
  - Health
  - Other
income_sources:
  - Allowance
  - Salary
  - Gift
  - Other
shell: orange
scanlines: true
---

\`\`\`budget-hub
\`\`\`
`;
}
