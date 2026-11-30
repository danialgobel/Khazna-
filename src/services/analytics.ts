import type { TransactionRecord } from '../db/schema';
import {
  formatMonthYearId,
  getJakartaDayKey,
  getJakartaMonthBounds,
  getJakartaMonthKey,
  getJakartaRolling7DayBounds,
  shiftJakartaDayKey,
} from '../utils/format';

export interface DailyBucket {
  dayKey: string;
  label: string;
  total: number;
  count: number;
}

export interface PeriodRecap {
  periodLabel: string;
  totalAmount: number;
  transactionCount: number;
  dailyAverage: number;
  averagePerTransaction: number;
  highestTransaction: TransactionRecord | null;
  peakDay: { dayKey: string; label: string; total: number } | null;
  mostFrequentItem: { displayName: string; normalizedKey: string; count: number; totalAmount: number } | null;
  dailyBuckets: DailyBucket[];
  transactions: TransactionRecord[];
  previousMonthComparison: {
    previousMonthLabel: string;
    previousTotal: number;
    deltaAmount: number;
    deltaPercent: number;
  } | null;
}

function normalizeItemName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatDayShort(dayKey: string): string {
  const d = new Date(`${dayKey}T12:00:00.000+07:00`);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
  }).format(d);
}

function formatWeekdayShort(dayKey: string): string {
  const d = new Date(`${dayKey}T12:00:00.000+07:00`);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
  }).format(d);
}

function computeInsights(
  rows: TransactionRecord[],
  buckets: DailyBucket[],
): Pick<PeriodRecap, 'highestTransaction' | 'peakDay' | 'mostFrequentItem'> {
  if (rows.length === 0) {
    return {
      highestTransaction: null,
      peakDay: null,
      mostFrequentItem: null,
    };
  }

  let highest = rows[0];
  const freqMap = new Map<string, { displayName: string; count: number; totalAmount: number }>();

  for (const tx of rows) {
    if (tx.amount > highest.amount) {
      highest = tx;
    }
    const key = normalizeItemName(tx.name);
    if (!key) continue;
    const prev = freqMap.get(key);
    if (prev) {
      prev.count += 1;
      prev.totalAmount += tx.amount;
    } else {
      freqMap.set(key, {
        displayName: tx.name.trim(),
        count: 1,
        totalAmount: tx.amount,
      });
    }
  }

  let mostFrequentItem: PeriodRecap['mostFrequentItem'] = null;
  for (const [normalizedKey, entry] of freqMap.entries()) {
    if (entry.count < 2) continue;
    if (
      !mostFrequentItem ||
      entry.count > mostFrequentItem.count ||
      (entry.count === mostFrequentItem.count && entry.totalAmount > mostFrequentItem.totalAmount)
    ) {
      mostFrequentItem = {
        normalizedKey,
        displayName: entry.displayName,
        count: entry.count,
        totalAmount: entry.totalAmount,
      };
    }
  }

  let peakDay: PeriodRecap['peakDay'] = null;
  for (const bucket of buckets) {
    if (bucket.total <= 0) continue;
    if (!peakDay || bucket.total > peakDay.total) {
      peakDay = {
        dayKey: bucket.dayKey,
        label: formatDayShort(bucket.dayKey),
        total: bucket.total,
      };
    }
  }

  return {
    highestTransaction: highest,
    peakDay,
    mostFrequentItem,
  };
}

export function computeRolling7DaysRecap(
  allTransactions: TransactionRecord[],
  now: Date = new Date(),
): PeriodRecap {
  const { startIso, endIso, dayKeys } = getJakartaRolling7DayBounds(now);
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();

  const filtered = allTransactions
    .filter((tx) => {
      const ms = new Date(tx.purchasedAt).getTime();
      return ms >= startMs && ms <= endMs;
    })
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));

  const bucketMap = new Map<string, DailyBucket>();
  for (const dk of dayKeys) {
    bucketMap.set(dk, {
      dayKey: dk,
      label: formatWeekdayShort(dk),
      total: 0,
      count: 0,
    });
  }

  let totalAmount = 0;
  for (const tx of filtered) {
    totalAmount += tx.amount;
    const dk = getJakartaDayKey(tx.purchasedAt);
    const bucket = bucketMap.get(dk);
    if (bucket) {
      bucket.total += tx.amount;
      bucket.count += 1;
    }
  }

  const dailyBuckets = dayKeys.map((dk) => bucketMap.get(dk)!);
  const insights = computeInsights(filtered, dailyBuckets);
  const transactionCount = filtered.length;

  return {
    periodLabel: '7 hari terakhir',
    totalAmount,
    transactionCount,
    dailyAverage: transactionCount > 0 ? Math.round(totalAmount / 7) : 0,
    averagePerTransaction:
      transactionCount > 0 ? Math.round(totalAmount / transactionCount) : 0,
    ...insights,
    dailyBuckets,
    transactions: filtered,
    previousMonthComparison: null,
  };
}

export function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function computeMonthlyRecap(
  allTransactions: TransactionRecord[],
  monthKey: string,
  now: Date = new Date(),
): PeriodRecap {
  const { startIso, endIso, daysInMonth } = getJakartaMonthBounds(monthKey);
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();

  const filtered = allTransactions
    .filter((tx) => {
      const ms = new Date(tx.purchasedAt).getTime();
      return ms >= startMs && ms <= endMs;
    })
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));

  const dayKeys: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    dayKeys.push(`${monthKey}-${String(d).padStart(2, '0')}`);
  }

  const bucketMap = new Map<string, DailyBucket>();
  for (let i = 0; i < dayKeys.length; i++) {
    const dk = dayKeys[i];
    bucketMap.set(dk, {
      dayKey: dk,
      label: String(i + 1),
      total: 0,
      count: 0,
    });
  }

  let totalAmount = 0;
  for (const tx of filtered) {
    totalAmount += tx.amount;
    const dk = getJakartaDayKey(tx.purchasedAt);
    const bucket = bucketMap.get(dk);
    if (bucket) {
      bucket.total += tx.amount;
      bucket.count += 1;
    }
  }

  const currentJakartaMonth = getJakartaMonthKey(now);
  let elapsedDays = daysInMonth;
  if (monthKey === currentJakartaMonth) {
    const todayDayNumber = Number(getJakartaDayKey(now).slice(8, 10));
    elapsedDays = Math.max(1, todayDayNumber);
  } else if (monthKey > currentJakartaMonth) {
    elapsedDays = 1;
  }

  const dailyBuckets = dayKeys.map((dk) => bucketMap.get(dk)!);
  const insights = computeInsights(filtered, dailyBuckets);
  const transactionCount = filtered.length;

  // Previous month comparison only when previous month actually has transactions
  const prevMonthKey = getPreviousMonthKey(monthKey);
  const prevBounds = getJakartaMonthBounds(prevMonthKey);
  const prevStartMs = new Date(prevBounds.startIso).getTime();
  const prevEndMs = new Date(prevBounds.endIso).getTime();
  const prevRows = allTransactions.filter((tx) => {
    const ms = new Date(tx.purchasedAt).getTime();
    return ms >= prevStartMs && ms <= prevEndMs;
  });

  let previousMonthComparison: PeriodRecap['previousMonthComparison'] = null;
  if (prevRows.length > 0 && transactionCount > 0) {
    const previousTotal = prevRows.reduce((sum, tx) => sum + tx.amount, 0);
    const deltaAmount = totalAmount - previousTotal;
    const deltaPercent =
      previousTotal > 0 ? Math.round((deltaAmount / previousTotal) * 100) : 0;
    previousMonthComparison = {
      previousMonthLabel: formatMonthYearId(prevMonthKey),
      previousTotal,
      deltaAmount,
      deltaPercent,
    };
  }

  return {
    periodLabel: formatMonthYearId(monthKey),
    totalAmount,
    transactionCount,
    dailyAverage: transactionCount > 0 ? Math.round(totalAmount / elapsedDays) : 0,
    averagePerTransaction:
      transactionCount > 0 ? Math.round(totalAmount / transactionCount) : 0,
    ...insights,
    dailyBuckets,
    transactions: filtered,
    previousMonthComparison,
  };
}

export function getAvailableMonthKeys(
  allTransactions: TransactionRecord[],
  now: Date = new Date(),
): string[] {
  const set = new Set<string>([getJakartaMonthKey(now)]);
  for (const tx of allTransactions) {
    set.add(getJakartaMonthKey(tx.purchasedAt));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export { shiftJakartaDayKey };
