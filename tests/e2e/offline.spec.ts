import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '../fixtures');

test.describe('Khazna offline PWA, reduced motion, and delete orphan cleanup', () => {
  test('works offline after service worker precache and deletes transaction cleanly', async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    const splashSkip = page.getByRole('button', { name: /^Lewati$/i });
    if (await splashSkip.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, () => false)) {
      await splashSkip.click();
    }

    await page.getByLabel(/Nama Panggilan/i).fill('Bel');
    await page.getByRole('button', { name: /MULAI/i }).click();
    await expect(page.getByText('Halo, Bel')).toBeVisible();

    const tourSkip = page.getByRole('button', { name: /Lewati panduan aplikasi/i });
    await expect(tourSkip).toBeVisible();
    await tourSkip.click();

    const installSkip = page.getByRole('dialog', { name: /Pasang ke Layar Utama/i });
    if (await installSkip.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)) {
      await installSkip.getByRole('button', { name: /Tutup dialog/i }).click();
      await expect(installSkip).toHaveCount(0);
    }

    // Add item using small square PNG (verify no upscaling beyond 600x600)
    await page.getByRole('button', { name: /Potret Pengeluaran Pertama/i }).click();
    await page
      .locator('input[aria-label="Pilih foto dari galeri perangkat"]')
      .setInputFiles(path.join(FIXTURES_DIR, 'square-small.png'));
    await page.getByRole('button', { name: /Lanjut/i }).click();
    await expect(page.getByText(/600 x 600 px/i)).toBeVisible();

    await page.getByLabel(/Nama barang/i).fill('Roti Bakar');
    await page.getByLabel(/Harga \(Rupiah\)/i).fill('18000');
    await page.getByRole('button', { name: /Simpan Pengeluaran/i }).click();
    const postSave = page.getByRole('dialog', { name: /Catatan Tersimpan/i });
    await postSave.getByRole('button', { name: /Selesai ke Beranda/i }).click();
    await expect(postSave).toHaveCount(0);
    await expect(page.getByText('Roti Bakar')).toBeVisible();

    // Wait for service worker to become ready so app shell is cached
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });

    // Reload once under SW control, then go offline
    await page.reload();
    await context.setOffline(true);

    // Navigate offline across tabs
    await page.getByRole('link', { name: 'Riwayat' }).click();
    await expect(page.getByText('Roti Bakar')).toBeVisible();

    await page.getByText('Roti Bakar').first().click();
    await expect(page.getByText(/Rp\s*18\.000/).first()).toBeVisible();

    // Delete transaction while offline
    await page.getByRole('button', { name: /^Hapus$/i }).click();
    await page.getByRole('button', { name: /Ya, Hapus/i }).click();
    await expect(page.getByText(/Belum ada riwayat transaksi/i)).toBeVisible();

    // Reduced motion emulation check
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('link', { name: 'Beranda' }).click();
    await expect(page.getByText(/Belum ada catatan pengeluaran/i)).toBeVisible();

    await context.setOffline(false);
  });
});
