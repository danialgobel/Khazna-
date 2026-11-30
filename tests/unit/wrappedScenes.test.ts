import { describe, expect, it } from 'vitest';
import { computeMonthlyRecap } from '../../src/services/analytics';
import { buildWrappedPayload } from '../../src/services/video/wrappedScenes';
import type { TransactionRecord } from '../../src/db/schema';

function tx(id: string, name: string, amount: number, day: number): TransactionRecord {
  const iso = `2026-11-${String(day).padStart(2, '0')}T10:00:00.000+07:00`;
  return {
    id,
    name,
    amount,
    note: null,
    purchasedAt: iso,
    createdAt: iso,
    updatedAt: iso,
    mediaId: `m-${id}`,
  };
}

describe('Wrapped scene builder', () => {
  it('omits frequent & gallery scenes when only 1 transaction exists', () => {
    const recap = computeMonthlyRecap(
      [tx('1', 'Bakso', 20000, 5)],
      '2026-11',
      new Date('2026-11-30T12:00:00+07:00'),
    );
    const payload = buildWrappedPayload('Gobel', recap);
    const kinds = payload.scenes.map((s) => s.kind);

    expect(kinds).toContain('cover');
    expect(kinds).toContain('total');
    expect(kinds).toContain('highest');
    expect(kinds).not.toContain('frequent');
    expect(kinds).not.toContain('gallery');
    expect(payload.totalAmount).toBe(20000);
  });

  it('includes all supported scenes within 15-25s when rich transaction data exists', () => {
    const recap = computeMonthlyRecap(
      [
        tx('1', 'Kopi Susu', 25000, 2),
        tx('2', 'Kopi Susu', 25000, 4),
        tx('3', 'Sepatu Lari', 650000, 12),
        tx('4', 'Nasi Padang', 45000, 18),
      ],
      '2026-11',
      new Date('2026-11-30T12:00:00+07:00'),
    );
    const payload = buildWrappedPayload('Bel', recap);
    const kinds = payload.scenes.map((s) => s.kind);

    expect(kinds).toContain('frequent');
    expect(kinds).toContain('peakDay');
    expect(kinds).toContain('chart');
    expect(kinds).toContain('gallery');
    expect(payload.totalDurationSec).toBeGreaterThanOrEqual(15);
    expect(payload.totalDurationSec).toBeLessThanOrEqual(26);
    expect(payload.requiredMediaIds.length).toBeGreaterThanOrEqual(1);
    expect(payload.requiredMediaIds.length).toBeLessThanOrEqual(4);
  });
});
