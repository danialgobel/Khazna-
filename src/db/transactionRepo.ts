import {
  db,
  type KhaznaDatabase,
  type MediaRecord,
  type TransactionRecord,
} from './schema';
import { AppStorageError, mapStorageError } from './errors';

export interface CreateTransactionInput {
  name: string;
  amount: number;
  note?: string | null;
  purchasedAt?: string;
  media: {
    mainBlob: Blob;
    thumbnailBlob: Blob;
    mimeType: string;
    width: number;
    height: number;
  };
}

export interface UpdateTransactionPatch {
  name?: string;
  amount?: number;
  note?: string | null;
  purchasedAt?: string;
  media?: CreateTransactionInput['media'];
}

export type SortMode = 'newest' | 'oldest' | 'highest' | 'lowest';

export interface ListTransactionsFilter {
  search?: string;
  startIso?: string;
  endIso?: string;
  sort?: SortMode;
  offset?: number;
  limit?: number;
}

export interface TransactionWithThumbnail {
  transaction: TransactionRecord;
  thumbnailBlob?: Blob;
}

export function validateTransactionInput(name: string, amount: number): {
  cleanName: string;
  cleanAmount: number;
} {
  const cleanName = name.trim();
  if (!cleanName) {
    throw new AppStorageError('VALIDATION_ERROR', 'Nama barang wajib diisi.');
  }
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) {
    throw new AppStorageError(
      'VALIDATION_ERROR',
      'Harga harus berupa bilangan bulat positif dalam Rupiah.',
    );
  }
  return { cleanName, cleanAmount: amount };
}

export async function createTransactionWithMedia(
  input: CreateTransactionInput,
  database: KhaznaDatabase = db,
): Promise<TransactionRecord> {
  const { cleanName, cleanAmount } = validateTransactionInput(input.name, input.amount);
  const now = new Date().toISOString();
  const txId = crypto.randomUUID();
  const mediaId = crypto.randomUUID();
  const cleanNote = input.note?.trim() ? input.note.trim() : null;

  const txRecord: TransactionRecord = {
    id: txId,
    name: cleanName,
    amount: cleanAmount,
    note: cleanNote,
    purchasedAt: input.purchasedAt ?? now,
    createdAt: now,
    updatedAt: now,
    mediaId,
  };

  const mediaRecord: MediaRecord = {
    id: mediaId,
    transactionId: txId,
    mainBlob: input.media.mainBlob,
    thumbnailBlob: input.media.thumbnailBlob,
    mimeType: input.media.mimeType,
    width: input.media.width,
    height: input.media.height,
    mainBytes: input.media.mainBlob.size,
    thumbnailBytes: input.media.thumbnailBlob.size,
    createdAt: now,
  };

  try {
    await database.transaction('rw', database.transactions, database.media, async () => {
      await database.transactions.add(txRecord);
      await database.media.add(mediaRecord);
    });
    return txRecord;
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function updateTransaction(
  id: string,
  patch: UpdateTransactionPatch,
  database: KhaznaDatabase = db,
): Promise<TransactionRecord> {
  try {
    return await database.transaction(
      'rw',
      database.transactions,
      database.media,
      async () => {
        const existing = await database.transactions.get(id);
        if (!existing) {
          throw new AppStorageError('NOT_FOUND', 'Transaksi tidak ditemukan.');
        }

        const nextName = patch.name !== undefined ? patch.name : existing.name;
        const nextAmount = patch.amount !== undefined ? patch.amount : existing.amount;
        const { cleanName, cleanAmount } = validateTransactionInput(nextName, nextAmount);

        const nextNote =
          patch.note === undefined
            ? existing.note
            : patch.note?.trim()
              ? patch.note.trim()
              : null;

        if (patch.media) {
          const existingMedia = await database.media.get(existing.mediaId);
          const nextMedia: MediaRecord = {
            id: existing.mediaId,
            transactionId: existing.id,
            mainBlob: patch.media.mainBlob,
            thumbnailBlob: patch.media.thumbnailBlob,
            mimeType: patch.media.mimeType,
            width: patch.media.width,
            height: patch.media.height,
            mainBytes: patch.media.mainBlob.size,
            thumbnailBytes: patch.media.thumbnailBlob.size,
            createdAt: existingMedia?.createdAt ?? new Date().toISOString(),
          };
          await database.media.put(nextMedia);
        }

        const updated: TransactionRecord = {
          ...existing,
          name: cleanName,
          amount: cleanAmount,
          note: nextNote,
          purchasedAt: patch.purchasedAt ?? existing.purchasedAt,
          updatedAt: new Date().toISOString(),
        };

        await database.transactions.put(updated);
        return updated;
      },
    );
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function deleteTransaction(
  id: string,
  database: KhaznaDatabase = db,
): Promise<void> {
  try {
    await database.transaction('rw', database.transactions, database.media, async () => {
      const existing = await database.transactions.get(id);
      if (!existing) return;
      await database.transactions.delete(id);
      await database.media.delete(existing.mediaId);
      await database.media.where('transactionId').equals(id).delete();
    });
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function getTransactionDetail(
  id: string,
  database: KhaznaDatabase = db,
): Promise<{ transaction: TransactionRecord; media?: MediaRecord } | null> {
  try {
    const transaction = await database.transactions.get(id);
    if (!transaction) return null;
    const media = await database.media.get(transaction.mediaId);
    return { transaction, media };
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function queryTransactions(
  filter: ListTransactionsFilter = {},
  database: KhaznaDatabase = db,
): Promise<{ items: TransactionRecord[]; totalCount: number }> {
  try {
    let rows: TransactionRecord[];
    if (filter.startIso && filter.endIso) {
      rows = await database.transactions
        .where('purchasedAt')
        .between(filter.startIso, filter.endIso, true, true)
        .toArray();
    } else {
      rows = await database.transactions.orderBy('purchasedAt').reverse().toArray();
    }

    const q = filter.search?.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (tx) =>
          tx.name.toLowerCase().includes(q) ||
          (tx.note ? tx.note.toLowerCase().includes(q) : false),
      );
    }

    const sort = filter.sort ?? 'newest';
    rows.sort((a, b) => {
      if (sort === 'newest') return b.purchasedAt.localeCompare(a.purchasedAt);
      if (sort === 'oldest') return a.purchasedAt.localeCompare(b.purchasedAt);
      if (sort === 'highest') return b.amount - a.amount || b.purchasedAt.localeCompare(a.purchasedAt);
      return a.amount - b.amount || b.purchasedAt.localeCompare(a.purchasedAt);
    });

    const totalCount = rows.length;
    const offset = filter.offset ?? 0;
    const limit = filter.limit ?? rows.length;
    return {
      items: rows.slice(offset, offset + limit),
      totalCount,
    };
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function getThumbnailsMap(
  mediaIds: string[],
  database: KhaznaDatabase = db,
): Promise<Map<string, Blob>> {
  const result = new Map<string, Blob>();
  if (mediaIds.length === 0) return result;
  try {
    const records = await database.media.bulkGet(mediaIds);
    for (const rec of records) {
      if (rec) {
        result.set(rec.id, rec.thumbnailBlob);
      }
    }
    return result;
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function getMainMediaMap(
  mediaIds: string[],
  database: KhaznaDatabase = db,
): Promise<Map<string, Blob>> {
  const result = new Map<string, Blob>();
  if (mediaIds.length === 0) return result;
  try {
    const records = await database.media.bulkGet(mediaIds);
    for (const rec of records) {
      if (rec) {
        result.set(rec.id, rec.mainBlob);
      }
    }
    return result;
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function clearAllLocalData(database: KhaznaDatabase = db): Promise<void> {
  try {
    await database.transaction(
      'rw',
      database.profiles,
      database.transactions,
      database.media,
      async () => {
        await database.profiles.clear();
        await database.transactions.clear();
        await database.media.clear();
      },
    );
  } catch (err) {
    throw mapStorageError(err);
  }
}
