import { db, type KhaznaDatabase } from './schema';
import { mapStorageError } from './errors';

export interface StorageUsageSummary {
  transactionCount: number;
  mediaCount: number;
  mainBytes: number;
  thumbnailBytes: number;
  totalMediaBytes: number;
  estimateSupported: boolean;
  browserUsageBytes: number | null;
  browserQuotaBytes: number | null;
  usageRatio: number | null;
  isNearQuota: boolean;
  persistedSupported: boolean;
  isPersisted: boolean | null;
}

export async function getStorageUsageSummary(
  database: KhaznaDatabase = db,
): Promise<StorageUsageSummary> {
  try {
    const [transactionCount, mediaMeta] = await Promise.all([
      database.transactions.count(),
      database.media.toArray().then((rows) =>
        rows.reduce(
          (acc, item) => {
            acc.count += 1;
            acc.mainBytes += item.mainBytes;
            acc.thumbnailBytes += item.thumbnailBytes;
            return acc;
          },
          { count: 0, mainBytes: 0, thumbnailBytes: 0 },
        ),
      ),
    ]);

    let estimateSupported = false;
    let browserUsageBytes: number | null = null;
    let browserQuotaBytes: number | null = null;
    let usageRatio: number | null = null;

    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      estimateSupported = true;
      try {
        const est = await navigator.storage.estimate();
        browserUsageBytes = est.usage ?? null;
        browserQuotaBytes = est.quota ?? null;
        if (browserUsageBytes !== null && browserQuotaBytes && browserQuotaBytes > 0) {
          usageRatio = browserUsageBytes / browserQuotaBytes;
        }
      } catch {
        estimateSupported = false;
      }
    }

    let persistedSupported = false;
    let isPersisted: boolean | null = null;
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      persistedSupported = true;
      try {
        isPersisted = await navigator.storage.persisted();
      } catch {
        persistedSupported = false;
      }
    }

    return {
      transactionCount,
      mediaCount: mediaMeta.count,
      mainBytes: mediaMeta.mainBytes,
      thumbnailBytes: mediaMeta.thumbnailBytes,
      totalMediaBytes: mediaMeta.mainBytes + mediaMeta.thumbnailBytes,
      estimateSupported,
      browserUsageBytes,
      browserQuotaBytes,
      usageRatio,
      isNearQuota: usageRatio !== null && usageRatio >= 0.8,
      persistedSupported,
      isPersisted,
    };
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  granted: boolean;
  message: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return {
      supported: false,
      granted: false,
      message:
        'Browser ini tidak mendukung permintaan persistent storage. Lakukan backup ZIP secara berkala.',
    };
  }

  try {
    const granted = await navigator.storage.persist();
    return {
      supported: true,
      granted,
      message: granted
        ? 'Persistent storage aktif. Browser akan memprioritaskan agar data lokal tidak dihapus otomatis.'
        : 'Permintaan ditolak oleh browser (biasanya disetujui setelah aplikasi sering dipakai atau di-install sebagai PWA). Tetap rutin ekspor backup ZIP.',
    };
  } catch {
    return {
      supported: false,
      granted: false,
      message: 'Gagal memeriksa status persistent storage pada browser ini.',
    };
  }
}
