import type { PeriodRecap } from '../analytics';

export type WrappedSceneKind =
  | 'cover'
  | 'total'
  | 'count'
  | 'highest'
  | 'frequent'
  | 'peakDay'
  | 'chart'
  | 'gallery'
  | 'closing';

export interface WrappedScene {
  id: string;
  kind: WrappedSceneKind;
  durationSec: number;
  startSec: number;
  endSec: number;
}

export interface WrappedPayload {
  userName: string;
  periodTitle: string;
  totalAmount: number;
  transactionCount: number;
  dailyAverage: number;
  averagePerTransaction: number;
  highestTransaction: {
    id: string;
    name: string;
    amount: number;
    purchasedAt: string;
    mediaId: string;
  } | null;
  mostFrequentItem: {
    displayName: string;
    count: number;
    totalAmount: number;
  } | null;
  peakDay: {
    label: string;
    total: number;
  } | null;
  dailyBuckets: Array<{
    label: string;
    total: number;
  }>;
  galleryItems: Array<{
    id: string;
    name: string;
    amount: number;
    mediaId: string;
  }>;
  requiredMediaIds: string[];
  scenes: WrappedScene[];
  totalDurationSec: number;
}

export function buildWrappedPayload(
  userName: string,
  recap: PeriodRecap,
): WrappedPayload {
  const rawScenes: Array<{ id: string; kind: WrappedSceneKind; durationSec: number }> = [
    { id: 'cover', kind: 'cover', durationSec: 2.3 },
    { id: 'total', kind: 'total', durationSec: 2.8 },
    { id: 'count', kind: 'count', durationSec: 2.5 },
  ];

  if (recap.highestTransaction) {
    rawScenes.push({ id: 'highest', kind: 'highest', durationSec: 3.1 });
  }
  if (recap.mostFrequentItem) {
    rawScenes.push({ id: 'frequent', kind: 'frequent', durationSec: 2.6 });
  }
  if (recap.peakDay) {
    rawScenes.push({ id: 'peakDay', kind: 'peakDay', durationSec: 2.5 });
  }
  if (recap.dailyBuckets.some((b) => b.total > 0)) {
    rawScenes.push({ id: 'chart', kind: 'chart', durationSec: 3.0 });
  }

  const galleryItems = recap.transactions.slice(0, 4).map((tx) => ({
    id: tx.id,
    name: tx.name,
    amount: tx.amount,
    mediaId: tx.mediaId,
  }));

  if (galleryItems.length >= 2) {
    rawScenes.push({ id: 'gallery', kind: 'gallery', durationSec: 2.9 });
  }

  rawScenes.push({ id: 'closing', kind: 'closing', durationSec: 2.5 });

  let cursor = 0;
  const scenes: WrappedScene[] = rawScenes.map((s) => {
    const startSec = cursor;
    const endSec = cursor + s.durationSec;
    cursor = endSec;
    return { ...s, startSec, endSec };
  });

  const mediaIdSet = new Set<string>();
  if (recap.highestTransaction) {
    mediaIdSet.add(recap.highestTransaction.mediaId);
  }
  for (const g of galleryItems) {
    mediaIdSet.add(g.mediaId);
  }

  return {
    userName: userName.trim() || 'Pengguna Khazna',
    periodTitle: recap.periodLabel,
    totalAmount: recap.totalAmount,
    transactionCount: recap.transactionCount,
    dailyAverage: recap.dailyAverage,
    averagePerTransaction: recap.averagePerTransaction,
    highestTransaction: recap.highestTransaction
      ? {
          id: recap.highestTransaction.id,
          name: recap.highestTransaction.name,
          amount: recap.highestTransaction.amount,
          purchasedAt: recap.highestTransaction.purchasedAt,
          mediaId: recap.highestTransaction.mediaId,
        }
      : null,
    mostFrequentItem: recap.mostFrequentItem
      ? {
          displayName: recap.mostFrequentItem.displayName,
          count: recap.mostFrequentItem.count,
          totalAmount: recap.mostFrequentItem.totalAmount,
        }
      : null,
    peakDay: recap.peakDay
      ? {
          label: recap.peakDay.label,
          total: recap.peakDay.total,
        }
      : null,
    dailyBuckets: recap.dailyBuckets.map((b) => ({
      label: b.label,
      total: b.total,
    })),
    galleryItems,
    requiredMediaIds: Array.from(mediaIdSet),
    scenes,
    totalDurationSec: Number(cursor.toFixed(3)),
  };
}
