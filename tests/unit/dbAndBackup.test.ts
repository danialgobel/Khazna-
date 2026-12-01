import { describe, expect, it, beforeEach } from 'vitest';
import { createDatabase } from '../../src/db/schema';
import { saveProfile, getProfile } from '../../src/db/profileRepo';
import {
  createTransactionWithMedia,
  deleteTransaction,
  updateTransaction,
  queryTransactions,
} from '../../src/db/transactionRepo';
import {
  applyBackupRestore,
  createBackupZip,
  parseAndValidateBackupZip,
} from '../../src/services/backupService';
import { computeTargetDimensions } from '../../src/services/imageProcessor';

describe('image sizing, Dexie atomic CRUD, and ZIP backup/restore', () => {
  it('never upscales small images and clamps longest side to 2048px preserving aspect ratio', () => {
    expect(computeTargetDimensions(800, 600, 2048)).toEqual({ width: 800, height: 600 });
    expect(computeTargetDimensions(4000, 3000, 2048)).toEqual({ width: 2048, height: 1536 });
    expect(computeTargetDimensions(1500, 3000, 2048)).toEqual({ width: 1024, height: 2048 });
    expect(computeTargetDimensions(4000, 3000, 480)).toEqual({ width: 480, height: 360 });
  });

  let testDb = createDatabase('khazna_unit_test');
  beforeEach(async () => {
    await testDb.delete();
    testDb = createDatabase(`khazna_unit_${crypto.randomUUID()}`);
  });

  it('validates inputs, saves atomically, edits, and deletes orphan-free', async () => {
    await saveProfile('Gobel', testDb);
    const profile = await getProfile(testDb);
    expect(profile?.displayName).toBe('Gobel');

    const fakeMain = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/webp' });
    const fakeThumb = new Blob([new Uint8Array([5, 6])], { type: 'image/webp' });

    await expect(
      createTransactionWithMedia(
        {
          name: '   ',
          amount: 10000,
          media: { mainBlob: fakeMain, thumbnailBlob: fakeThumb, mimeType: 'image/webp', width: 100, height: 100 },
        },
        testDb,
      ),
    ).rejects.toThrow();

    await expect(
      createTransactionWithMedia(
        {
          name: 'Kopi',
          amount: -500,
          media: { mainBlob: fakeMain, thumbnailBlob: fakeThumb, mimeType: 'image/webp', width: 100, height: 100 },
        },
        testDb,
      ),
    ).rejects.toThrow();

    const created = await createTransactionWithMedia(
      {
        name: 'Ayam Bakar',
        amount: 32000,
        note: 'Tanpa sambal',
        media: { mainBlob: fakeMain, thumbnailBlob: fakeThumb, mimeType: 'image/webp', width: 800, height: 600 },
      },
      testDb,
    );

    expect(await testDb.transactions.count()).toBe(1);
    expect(await testDb.media.count()).toBe(1);

    const updated = await updateTransaction(created.id, { amount: 35000 }, testDb);
    expect(updated.amount).toBe(35000);

    const newMain = new Blob([new Uint8Array([9, 8, 7, 6, 5])], { type: 'image/jpeg' });
    const newThumb = new Blob([new Uint8Array([4, 3, 2])], { type: 'image/jpeg' });
    const updatedWithMedia = await updateTransaction(
      created.id,
      {
        name: 'Ayam Bakar Madu',
        media: {
          mainBlob: newMain,
          thumbnailBlob: newThumb,
          mimeType: 'image/jpeg',
          width: 1200,
          height: 900,
        },
      },
      testDb,
    );
    expect(updatedWithMedia.name).toBe('Ayam Bakar Madu');
    expect(await testDb.media.count()).toBe(1);
    const savedMedia = await testDb.media.get(updatedWithMedia.mediaId);
    expect(savedMedia?.width).toBe(1200);
    expect(savedMedia?.mainBytes).toBe(5);

    const searchRes = await queryTransactions({ search: 'sambal' }, testDb);
    expect(searchRes.totalCount).toBe(1);

    await deleteTransaction(created.id, testDb);
    expect(await testDb.transactions.count()).toBe(0);
    expect(await testDb.media.count()).toBe(0);
  });

  it('exports ZIP backup, rejects corrupted ZIP, and restores cleanly without duplicate IDs', async () => {
    await saveProfile('Bel', testDb);
    const mainBlob = new Blob([new Uint8Array([10, 20, 30])], { type: 'image/webp' });
    const thumbnailBlob = new Blob([new Uint8Array([40, 50])], { type: 'image/webp' });
    await createTransactionWithMedia(
      {
        name: 'Martabak',
        amount: 45000,
        media: { mainBlob, thumbnailBlob, mimeType: 'image/webp', width: 640, height: 480 },
      },
      testDb,
    );

    const backup = await createBackupZip(testDb);
    expect(backup.transactionCount).toBe(1);
    expect(backup.mediaCount).toBe(1);

    await expect(
      parseAndValidateBackupZip(new Blob(['not-a-zip'], { type: 'application/zip' })),
    ).rejects.toThrow();

    const parsed = await parseAndValidateBackupZip(backup.blob);
    // Merge onto same DB skips duplicate ID
    const mergeSame = await applyBackupRestore(parsed, 'merge', testDb);
    expect(mergeSame.importedTransactions).toBe(0);
    expect(mergeSame.skippedDuplicates).toBe(1);

    // Restore onto fresh DB imports cleanly
    const freshDb = createDatabase(`khazna_fresh_${crypto.randomUUID()}`);
    const freshRes = await applyBackupRestore(parsed, 'replace', freshDb);
    expect(freshRes.importedTransactions).toBe(1);
    expect(await freshDb.transactions.count()).toBe(1);
    expect(await freshDb.media.count()).toBe(1);
    expect((await getProfile(freshDb))?.displayName).toBe('Bel');
  });
});
