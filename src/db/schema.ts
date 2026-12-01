import Dexie, { type EntityTable } from 'dexie';

export const LOCAL_PROFILE_ID = 'local-user';

export interface ProfileRecord {
  id: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  name: string;
  amount: number;
  note: string | null;
  purchasedAt: string;
  createdAt: string;
  updatedAt: string;
  mediaId: string;
}

export interface MediaRecord {
  id: string;
  transactionId: string;
  mainBlob: Blob;
  thumbnailBlob: Blob;
  mimeType: string;
  width: number;
  height: number;
  mainBytes: number;
  thumbnailBytes: number;
  createdAt: string;
}

/**
 * Local-first IndexedDB database for Khazna.
 * Upgrade rule: never drop existing stores or reset user data on app updates.
 * Any future schema change must increment version(n) and provide .upgrade(...)
 * so existing profiles, transactions, and media remain 100% intact.
 */
export class KhaznaDatabase extends Dexie {
  profiles!: EntityTable<ProfileRecord, 'id'>;
  transactions!: EntityTable<TransactionRecord, 'id'>;
  media!: EntityTable<MediaRecord, 'id'>;

  constructor(name = 'khazna_db') {
    super(name);
    this.version(1).stores({
      profiles: '&id',
      transactions: '&id, purchasedAt, name, mediaId',
      media: '&id, transactionId',
    });
  }
}

export function createDatabase(name = 'khazna_db'): KhaznaDatabase {
  return new KhaznaDatabase(name);
}

export const db = createDatabase();
