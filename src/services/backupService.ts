import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import {
  db,
  type KhaznaDatabase,
  type MediaRecord,
  type ProfileRecord,
  type TransactionRecord,
} from '../db/schema';
import { AppStorageError, mapStorageError } from '../db/errors';
import { getJakartaDayKey } from '../utils/format';

export const BACKUP_FORMAT_VERSION = 1;

export interface BackupManifest {
  formatVersion: number;
  appName: 'Khazna';
  exportedAt: string;
  profile: ProfileRecord | null;
  transactionCount: number;
  mediaCount: number;
  transactions: TransactionRecord[];
  media: Array<{
    id: string;
    transactionId: string;
    mimeType: string;
    width: number;
    height: number;
    mainBytes: number;
    thumbnailBytes: number;
    createdAt: string;
    mainPath: string;
    thumbnailPath: string;
  }>;
}

export interface ParsedBackupPreview {
  manifest: BackupManifest;
  resolvedMedia: MediaRecord[];
}

export type RestoreMode = 'merge' | 'replace';

function extFromMime(mimeType: string): string {
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'image/png') return 'png';
  return 'jpg';
}

async function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  if (typeof Response !== 'undefined') {
    return new Uint8Array(await new Response(blob).arrayBuffer());
  }
  return await new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca Blob.'));
    reader.readAsArrayBuffer(blob);
  });
}

export async function estimateBackupBytes(database: KhaznaDatabase = db): Promise<number> {
  const [txs, mediaRows, profile] = await Promise.all([
    database.transactions.toArray(),
    database.media.toArray(),
    database.profiles.toArray(),
  ]);
  const mediaTotal = mediaRows.reduce((s, m) => s + m.mainBytes + m.thumbnailBytes, 0);
  const jsonEstimate = JSON.stringify({ txs, profile }).length + mediaRows.length * 220;
  return mediaTotal + jsonEstimate;
}

export async function createBackupZip(database: KhaznaDatabase = db): Promise<{
  blob: Blob;
  filename: string;
  transactionCount: number;
  mediaCount: number;
}> {
  try {
    const [profiles, transactions, mediaRows] = await Promise.all([
      database.profiles.toArray(),
      database.transactions.toArray(),
      database.media.toArray(),
    ]);

    const files: Record<string, Uint8Array> = {};
    const mediaManifest: BackupManifest['media'] = [];

    for (const m of mediaRows) {
      const ext = extFromMime(m.mimeType);
      const mainPath = `media/main/${m.id}.${ext}`;
      const thumbnailPath = `media/thumb/${m.id}.${ext}`;

      const [mainU8, thumbU8] = await Promise.all([
        blobToUint8Array(m.mainBlob),
        blobToUint8Array(m.thumbnailBlob),
      ]);

      files[mainPath] = mainU8;
      files[thumbnailPath] = thumbU8;

      mediaManifest.push({
        id: m.id,
        transactionId: m.transactionId,
        mimeType: m.mimeType,
        width: m.width,
        height: m.height,
        mainBytes: m.mainBytes,
        thumbnailBytes: m.thumbnailBytes,
        createdAt: m.createdAt,
        mainPath,
        thumbnailPath,
      });
    }

    const manifest: BackupManifest = {
      formatVersion: BACKUP_FORMAT_VERSION,
      appName: 'Khazna',
      exportedAt: new Date().toISOString(),
      profile: profiles[0] ?? null,
      transactionCount: transactions.length,
      mediaCount: mediaManifest.length,
      transactions,
      media: mediaManifest,
    };

    files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));

    // Images (WebP/JPEG) are already compressed; store level 0 to avoid slow mobile CPU work
    const zipped = zipSync(files, { level: 0 });
    const arrayCopy = new Uint8Array(zipped.byteLength);
    arrayCopy.set(zipped);
    const blob = new Blob([arrayCopy.buffer], { type: 'application/zip' });
    const dayKey = getJakartaDayKey(new Date());

    return {
      blob,
      filename: `khazna-backup-${dayKey}.zip`,
      transactionCount: transactions.length,
      mediaCount: mediaManifest.length,
    };
  } catch (err) {
    throw mapStorageError(err);
  }
}

function isValidTransaction(item: unknown): item is TransactionRecord {
  if (!item || typeof item !== 'object') return false;
  const tx = item as Record<string, unknown>;
  return (
    typeof tx.id === 'string' &&
    tx.id.length > 0 &&
    typeof tx.name === 'string' &&
    tx.name.trim().length > 0 &&
    typeof tx.amount === 'number' &&
    Number.isInteger(tx.amount) &&
    tx.amount > 0 &&
    (tx.note === null || typeof tx.note === 'string') &&
    typeof tx.purchasedAt === 'string' &&
    !Number.isNaN(new Date(tx.purchasedAt).getTime()) &&
    typeof tx.mediaId === 'string' &&
    tx.mediaId.length > 0
  );
}

export async function parseAndValidateBackupZip(file: File | Blob): Promise<ParsedBackupPreview> {
  let entries: Record<string, Uint8Array>;
  try {
    const bytes = await blobToUint8Array(file);
    entries = unzipSync(bytes);
  } catch (err) {
    throw new AppStorageError(
      'CORRUPTED_BACKUP',
      'File backup ZIP rusak atau bukan arsip ZIP yang valid.',
      err,
    );
  }

  const manifestBytes = entries['manifest.json'];
  if (!manifestBytes) {
    throw new AppStorageError(
      'CORRUPTED_BACKUP',
      'File manifest.json tidak ditemukan di dalam arsip backup.',
    );
  }

  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(strFromU8(manifestBytes)) as BackupManifest;
  } catch (err) {
    throw new AppStorageError(
      'CORRUPTED_BACKUP',
      'Format manifest.json pada arsip backup tidak dapat dibaca.',
      err,
    );
  }

  if (
    !manifest ||
    manifest.formatVersion !== BACKUP_FORMAT_VERSION ||
    !Array.isArray(manifest.transactions) ||
    !Array.isArray(manifest.media)
  ) {
    throw new AppStorageError(
      'CORRUPTED_BACKUP',
      'Versi atau struktur backup tidak kompatibel dengan Khazna versi ini.',
    );
  }

  for (const tx of manifest.transactions) {
    if (!isValidTransaction(tx)) {
      throw new AppStorageError(
        'CORRUPTED_BACKUP',
        'Terdapat data transaksi yang tidak valid di dalam file backup.',
      );
    }
  }

  const resolvedMedia: MediaRecord[] = [];
  for (const meta of manifest.media) {
    if (
      !meta ||
      typeof meta.id !== 'string' ||
      typeof meta.transactionId !== 'string' ||
      typeof meta.mainPath !== 'string' ||
      typeof meta.thumbnailPath !== 'string'
    ) {
      throw new AppStorageError('CORRUPTED_BACKUP', 'Metadata media backup tidak valid.');
    }

    const mainU8 = entries[meta.mainPath];
    const thumbU8 = entries[meta.thumbnailPath];
    if (!mainU8 || mainU8.byteLength === 0 || !thumbU8 || thumbU8.byteLength === 0) {
      throw new AppStorageError(
        'CORRUPTED_BACKUP',
        `File foto untuk media ${meta.id} hilang atau kosong di arsip backup.`,
      );
    }

    const mainCopy = new Uint8Array(mainU8.byteLength);
    mainCopy.set(mainU8);
    const thumbCopy = new Uint8Array(thumbU8.byteLength);
    thumbCopy.set(thumbU8);

    const mimeType = typeof meta.mimeType === 'string' && meta.mimeType ? meta.mimeType : 'image/webp';
    const mainBlob = new Blob([mainCopy.buffer], { type: mimeType });
    const thumbnailBlob = new Blob([thumbCopy.buffer], { type: mimeType });

    resolvedMedia.push({
      id: meta.id,
      transactionId: meta.transactionId,
      mainBlob,
      thumbnailBlob,
      mimeType,
      width: Number(meta.width) || 0,
      height: Number(meta.height) || 0,
      mainBytes: mainBlob.size,
      thumbnailBytes: thumbnailBlob.size,
      createdAt: meta.createdAt || new Date().toISOString(),
    });
  }

  // Verify every transaction has matching media record
  const mediaIdSet = new Set(resolvedMedia.map((m) => m.id));
  for (const tx of manifest.transactions) {
    if (!mediaIdSet.has(tx.mediaId)) {
      throw new AppStorageError(
        'CORRUPTED_BACKUP',
        `Foto untuk transaksi "${tx.name}" tidak ditemukan di arsip backup.`,
      );
    }
  }

  return { manifest, resolvedMedia };
}

export async function applyBackupRestore(
  preview: ParsedBackupPreview,
  mode: RestoreMode,
  database: KhaznaDatabase = db,
): Promise<{ importedTransactions: number; skippedDuplicates: number }> {
  try {
    return await database.transaction(
      'rw',
      database.profiles,
      database.transactions,
      database.media,
      async () => {
        if (mode === 'replace') {
          await database.profiles.clear();
          await database.transactions.clear();
          await database.media.clear();

          if (preview.manifest.profile?.displayName) {
            await database.profiles.put(preview.manifest.profile);
          }
          if (preview.manifest.transactions.length > 0) {
            await database.transactions.bulkAdd(preview.manifest.transactions);
          }
          if (preview.resolvedMedia.length > 0) {
            await database.media.bulkAdd(preview.resolvedMedia);
          }

          return {
            importedTransactions: preview.manifest.transactions.length,
            skippedDuplicates: 0,
          };
        }

        // Merge mode: preserve existing profile if present; skip duplicate transaction IDs
        const existingProfile = await database.profiles.toArray();
        if (existingProfile.length === 0 && preview.manifest.profile?.displayName) {
          await database.profiles.put(preview.manifest.profile);
        }

        const existingTxIds = new Set(await database.transactions.toCollection().primaryKeys());
        const existingMediaIds = new Set(await database.media.toCollection().primaryKeys());

        const newTxs: TransactionRecord[] = [];
        const allowedMediaIds = new Set<string>();
        let skippedDuplicates = 0;

        for (const tx of preview.manifest.transactions) {
          if (existingTxIds.has(tx.id)) {
            skippedDuplicates += 1;
          } else {
            newTxs.push(tx);
            if (!existingMediaIds.has(tx.mediaId)) {
              allowedMediaIds.add(tx.mediaId);
            }
          }
        }

        const newMedia = preview.resolvedMedia.filter((m) => allowedMediaIds.has(m.id));
        if (newTxs.length > 0) {
          await database.transactions.bulkAdd(newTxs);
        }
        if (newMedia.length > 0) {
          await database.media.bulkAdd(newMedia);
        }

        return {
          importedTransactions: newTxs.length,
          skippedDuplicates,
        };
      },
    );
  } catch (err) {
    throw mapStorageError(err);
  }
}
