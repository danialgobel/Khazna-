import { db, LOCAL_PROFILE_ID, type KhaznaDatabase, type ProfileRecord } from './schema';
import { AppStorageError, mapStorageError } from './errors';

export async function getProfile(database: KhaznaDatabase = db): Promise<ProfileRecord | undefined> {
  try {
    return await database.profiles.get(LOCAL_PROFILE_ID);
  } catch (err) {
    throw mapStorageError(err);
  }
}

export async function saveProfile(
  displayName: string,
  database: KhaznaDatabase = db,
): Promise<ProfileRecord> {
  const clean = displayName.trim();
  if (!clean) {
    throw new AppStorageError('VALIDATION_ERROR', 'Nama panggilan wajib diisi.');
  }

  const now = new Date().toISOString();
  try {
    const existing = await database.profiles.get(LOCAL_PROFILE_ID);
    const record: ProfileRecord = {
      id: LOCAL_PROFILE_ID,
      displayName: clean,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await database.profiles.put(record);
    return record;
  } catch (err) {
    throw mapStorageError(err);
  }
}
