import { describe, expect, it } from 'vitest';
import {
  computeMonthlyRecap,
  computeRolling7DaysRecap,
} from '../../src/services/analytics';
import type { TransactionRecord } from '../../src/db/schema';
import { formatRupiah, getJakartaDayKey } from '../../src/utils/format';

function makeTx(
  id: string,
  name: string,
  amount: number,
  purchasedAt: string,
): TransactionRecord {
  return {
    id,
    name,
    amount,
    note: null,
    purchasedAt,
    createdAt: purchasedAt,
    updatedAt: purchasedAt,
    mediaId: `media-${id}`,
  };
}

describe('analytics & Asia/Jakarta timezone calculations', () => {
  it('formats Rupiah without decimals', () => {
    expect(formatRupiah(45000)).toContain('45.000');
  });

  it('respects Asia/Jakarta day boundary across UTC midnight', () => {
    // 2026-11-30T17:30:00Z is 2026-12-01T00:30:00+07:00 in Jakarta!
    expect(getJakartaDayKey('2026-11-30T17:30:00.000Z')).toBe('2026-12-01');
    // 2026-11-30T16:59:59Z is still 2026-11-30T23:59:59+07:00 in Jakarta!
    expect(getJakartaDayKey('2026-11-30T16:59:59.000Z')).toBe('2026-11-30');
  });

  it('computes monthly recap within exact Jakarta calendar boundaries', () => {
    const txs = [
      // Oct 31 23:59 WIB (should NOT be in Nov)
      makeTx('1', 'Teh botol', 5000, '2026-10-31T16:59:59.000Z'),
      // Nov 1 00:05 WIB (SHOULD be in Nov)
      makeTx('2', 'Kopi susu', 25000, '2026-10-31T17:05:00.000Z'),
      // Nov 15 12:00 WIB
      makeTx('3', 'Kopi susu', 28000, '2026-11-15T05:00:00.000Z'),
      // Nov 30 23:50 WIB
      makeTx('4', 'Nasi padang', 45000, '2026-11-30T16:50:00.000Z'),
      // Dec 1 00:05 WIB (should NOT be in Nov)
      makeTx('5', 'Bakso', 20000, '2026-11-30T17:05:00.000Z'),
    ];

    const now = new Date('2026-11-30T16:55:00.000Z'); // Nov 30 23:55 WIB
    const recap = computeMonthlyRecap(txs, '2026-11', now);

    expect(recap.totalAmount).toBe(98000);
    expect(recap.transactionCount).toBe(3);
    expect(recap.highestTransaction?.name).toBe('Nasi padang');
    expect(recap.mostFrequentItem?.normalizedKey).toBe('kopi susu');
    expect(recap.mostFrequentItem?.count).toBe(2);
    expect(recap.previousMonthComparison?.previousTotal).toBe(5000);
  });

  it('computes rolling 7 days recap accurately', () => {
    const now = new Date('2026-11-30T10:00:00.000+07:00');
    const txs = [
      // 8 days ago (Nov 22) -> excluded
      makeTx('1', 'Lama', 50000, '2026-11-22T12:00:00.000+07:00'),
      // 6 days ago (Nov 24 00:01 WIB) -> included
      makeTx('2', 'Batagor', 15000, '2026-11-24T00:01:00.000+07:00'),
      // Today (Nov 30 09:00 WIB) -> included
      makeTx('3', 'Es teh', 8000, '2026-11-30T09:00:00.000+07:00'),
    ];

    const recap = computeRolling7DaysRecap(txs, now);
    expect(recap.periodLabel).toBe('7 hari terakhir');
    expect(recap.totalAmount).toBe(23000);
    expect(recap.transactionCount).toBe(2);
    expect(recap.dailyBuckets).toHaveLength(7);
  });
});
