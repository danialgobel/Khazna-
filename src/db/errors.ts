export type StorageErrorCode =
  | 'DB_UNAVAILABLE'
  | 'QUOTA_EXCEEDED'
  | 'TX_ABORTED'
  | 'CORRUPTED_BACKUP'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND';

export class AppStorageError extends Error {
  readonly code: StorageErrorCode;
  readonly causeError?: unknown;

  constructor(code: StorageErrorCode, message: string, causeError?: unknown) {
    super(message);
    this.name = 'AppStorageError';
    this.code = code;
    this.causeError = causeError;
  }
}

export function mapStorageError(err: unknown): AppStorageError {
  if (err instanceof AppStorageError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : '';

  if (
    name === 'QuotaExceededError' ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('disk full')
  ) {
    return new AppStorageError(
      'QUOTA_EXCEEDED',
      'Ruang penyimpanan browser hampir penuh atau sudah mencapai batas kuota.',
      err,
    );
  }

  if (
    name === 'AbortError' ||
    name === 'TransactionInactiveError'
  ) {
    return new AppStorageError(
      'TX_ABORTED',
      'Proses penyimpanan dibatalkan oleh browser sebelum selesai. Coba ulangi.',
      err,
    );
  }

  if (
    name === 'SecurityError' ||
    name === 'InvalidStateError' ||
    msg.toLowerCase().includes('indexeddb')
  ) {
    return new AppStorageError(
      'DB_UNAVAILABLE',
      'Database lokal browser tidak tersedia atau diblokir oleh mode privat.',
      err,
    );
  }

  return new AppStorageError(
    'TX_ABORTED',
    'Terjadi kendala saat mengakses penyimpanan lokal perangkat.',
    err,
  );
}
