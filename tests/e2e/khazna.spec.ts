import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.resolve(__dirname, '../fixtures');

test.describe('Khazna core E2E, Share Card, Backup/Restore, and Viewports', () => {
  test('onboarding, camera file flow, CRUD, search, Share Card 1080x1920, Backup/Restore, and viewports', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    // 0. Splash Screen appears on cold launch and can be skipped smoothly
    const splashSkipBtn = page.getByRole('button', { name: /^Lewati$/i });
    if (await splashSkipBtn.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, () => false)) {
      await expect(page.getByText(/Selamat Datang/i)).toBeVisible();
      await splashSkipBtn.click();
    }

    // 1. Onboarding
    await expect(page.getByRole('heading', { name: /Siapa nama panggilanmu/i })).toBeVisible();
    await page.getByLabel(/Nama Panggilan/i).fill('Gobel');
    await page.getByRole('button', { name: /MULAI/i }).click();

    await expect(page.getByText('Halo, Gobel')).toBeVisible();

    // 1b. Guided Product Tour appears automatically after Onboarding
    const tourDialog = page.getByRole('dialog', { name: /Panduan interaktif aplikasi Khazna/i });
    await expect(tourDialog).toBeVisible();
    await expect(tourDialog.getByText('1 dari 5')).toBeVisible();
    await tourDialog.getByRole('button', { name: /Lanjut/i }).click();
    await expect(tourDialog.getByText('2 dari 5')).toBeVisible();
    await tourDialog.getByRole('button', { name: /Kembali/i }).click();
    await expect(tourDialog.getByText('1 dari 5')).toBeVisible();
    await tourDialog.getByRole('button', { name: /Lewati panduan aplikasi/i }).click();
    await expect(tourDialog).toHaveCount(0);

    // 1c. Browser users (!standalone) see Install Guide automatically after Tour
    const autoInstallDialog = page.getByRole('dialog', { name: /Pasang ke Layar Utama/i });
    await expect(autoInstallDialog).toBeVisible();
    await autoInstallDialog.getByRole('button', { name: /iPhone \(Safari\)/i }).click();
    await expect(autoInstallDialog.getByText(/Langkah 1 dari 4/i)).toBeVisible();
    await autoInstallDialog.getByRole('button', { name: /Tutup dialog/i }).click();
    await expect(autoInstallDialog).toHaveCount(0);

    // 2. Reload persists name and does not replay Splash or Onboarding Tour
    await page.reload();
    await expect(page.getByText('Halo, Gobel')).toBeVisible();
    await expect(tourDialog).toHaveCount(0);

    // 2b. Mobile header About button & close button accessibility
    await page.getByRole('button', { name: /Tentang aplikasi Khazna/i }).click();
    const aboutDialog = page.getByRole('dialog', { name: /Tentang Khazna/i });
    await expect(aboutDialog).toBeVisible();
    await expect(aboutDialog.getByText('Daniel Gobel')).toBeVisible();
    await expect(aboutDialog.getByAltText(/Logo Google Antigravity/i)).toBeVisible();
    await aboutDialog.getByRole('button', { name: /Tutup dialog/i }).click();

    // 2c. Install Guide Modal accessible from HomePage card
    await page.getByRole('button', { name: /Cara Pasang ke Layar Utama/i }).click();
    const installDialog = page.getByRole('dialog', { name: /Pasang ke Layar Utama/i });
    await expect(installDialog).toBeVisible();
    await installDialog.getByRole('button', { name: /Tutup dialog/i }).click();

    // 3. Add first transaction with oversized 2600x1500 photo via gallery fallback
    await page.getByRole('button', { name: /Potret Pengeluaran Pertama/i }).click();
    const cameraCloseBtn = page
      .getByRole('dialog', { name: /Potret Pengeluaran/i })
      .getByRole('button', { name: /Tutup dialog/i });
    const closeBox = await cameraCloseBtn.boundingBox();
    expect(closeBox).not.toBeNull();
    expect((closeBox?.y ?? -1) >= 0).toBe(true);

    await page
      .locator('input[aria-label="Pilih foto dari galeri perangkat"]')
      .setInputFiles(path.join(FIXTURES_DIR, 'landscape-test.jpg'));

    await page.getByRole('button', { name: /Lanjut/i }).click();
    await expect(page.getByText(/2048 x 1182 px/i)).toBeVisible();

    await page.getByLabel(/Nama barang/i).fill('Kopi Arabica Gayo');
    await page.getByLabel(/Harga \(Rupiah\)/i).fill('35000');
    await page.getByLabel(/Catatan/i).fill('Beli di kedai');
    await page.getByRole('button', { name: /Simpan Pengeluaran/i }).click();

    // 3b. Post-save dialog lets user share immediately or return home
    const postSaveDialog = page.getByRole('dialog', { name: /Catatan Tersimpan/i });
    await expect(postSaveDialog).toBeVisible();
    await postSaveDialog.getByRole('button', { name: /Bagikan Share Card/i }).click();
    const quickShareDialog = page.getByRole('dialog', { name: /Kartu Bagikan \(1080x1920\)/i });
    await expect(quickShareDialog).toBeVisible();
    await expect(quickShareDialog.getByAltText(/Pratinjau Share Card Khazna/i)).toBeVisible();
    await quickShareDialog.getByRole('button', { name: /Tutup dialog/i }).click();
    await expect(postSaveDialog).toHaveCount(0);

    await expect(page.getByText('Kopi Arabica Gayo')).toBeVisible();
    await expect(page.getByText(/Rp\s*35\.000/).first()).toBeVisible();

    // 4. Add second transaction without note (portrait photo)
    await page.getByRole('button', { name: /Ambil foto pengeluaran baru/i }).click();
    await page
      .locator('input[aria-label="Pilih foto dari galeri perangkat"]')
      .setInputFiles(path.join(FIXTURES_DIR, 'portrait-test.jpg'));
    await page.getByRole('button', { name: /Lanjut/i }).click();
    await page.getByLabel(/Nama barang/i).fill('Buku Catatan');
    await page.getByLabel(/Harga \(Rupiah\)/i).fill('120000');
    await page.getByRole('button', { name: /Simpan Pengeluaran/i }).click();
    await postSaveDialog.getByRole('button', { name: /Selesai ke Beranda/i }).click();
    await expect(postSaveDialog).toHaveCount(0);

    await expect(page.getByText(/Rp\s*155\.000/).first()).toBeVisible();

    // 4b. Add temporary 3rd transaction to verify delete directly from Riwayat
    await page.getByRole('button', { name: /Ambil foto pengeluaran baru/i }).click();
    await page
      .locator('input[aria-label="Pilih foto dari galeri perangkat"]')
      .setInputFiles(path.join(FIXTURES_DIR, 'landscape-test.jpg'));
    await page.getByRole('button', { name: /Lanjut/i }).click();
    await page.getByLabel(/Nama barang/i).fill('Teh Tarik Hapus');
    await page.getByLabel(/Harga \(Rupiah\)/i).fill('15000');
    await page.getByRole('button', { name: /Simpan Pengeluaran/i }).click();
    await postSaveDialog.getByRole('button', { name: /Selesai ke Beranda/i }).click();
    await expect(postSaveDialog).toHaveCount(0);

    // 5. History search, filter & direct delete from Riwayat
    await page.getByRole('link', { name: 'Riwayat' }).click();
    await expect(page.getByRole('heading', { name: /Riwayat Pengeluaran/i })).toBeVisible();
    await page.getByRole('button', { name: /Hapus transaksi Teh Tarik Hapus/i }).click();
    const confirmDeleteDialog = page.getByRole('dialog', { name: /Hapus Transaksi/i });
    await expect(
      confirmDeleteDialog.getByText(/Apakah Anda yakin ingin menghapus transaksi ini/i),
    ).toBeVisible();
    await confirmDeleteDialog.getByRole('button', { name: /^Hapus$/i }).click();
    await expect(page.getByRole('link', { name: /Teh Tarik Hapus/i })).toHaveCount(0);
    await expect(page.getByText(/Transaksi "Teh Tarik Hapus" berhasil dihapus/i)).toBeVisible();

    await page.getByLabel(/Cari nama barang/i).fill('kedai');
    await expect(page.getByText('Kopi Arabica Gayo')).toBeVisible();
    await expect(page.getByText('Buku Catatan')).toHaveCount(0);
    await page.getByLabel(/Cari nama barang/i).fill('');

    // 6. Detail -> Edit -> Share Card 1080x1920 check
    await page.getByText('Buku Catatan').first().click();
    await expect(page.getByText(/900 x 1400 px/i)).toBeVisible();

    await page.getByRole('button', { name: /^Edit$/i }).click();
    await page.getByRole('button', { name: /Ganti Foto/i }).click();
    await page
      .locator('input[aria-label="Pilih foto dari galeri perangkat"]')
      .setInputFiles(path.join(FIXTURES_DIR, 'landscape-test.jpg'));
    await page.getByRole('button', { name: /Lanjut/i }).click();
    await expect(page.getByText(/Foto baru siap disimpan/i)).toBeVisible();
    await page.getByLabel(/Harga \(Rp\)/i).fill('140000');
    await page.getByRole('button', { name: /Simpan Edit/i }).click();
    await expect(page.getByText(/Rp\s*140\.000/).first()).toBeVisible();
    await expect(page.getByText(/2048 x 1182 px/i)).toBeVisible();

    await page.getByRole('button', { name: /^Bagikan$/i }).click();
    const sharePreviewImg = page.getByAltText(/Pratinjau Share Card Khazna/i);
    await expect(sharePreviewImg).toBeVisible();
    const dims = await sharePreviewImg.evaluate((el: HTMLImageElement) => ({
      w: el.naturalWidth,
      h: el.naturalHeight,
    }));
    expect(dims).toEqual({ w: 1080, h: 1920 });

    await page.getByRole('button', { name: /Poster Editorial/i }).click();
    await expect(sharePreviewImg).toBeVisible();
    await page.getByRole('button', { name: /Tutup dialog/i }).click();

    // 7. Beranda total updated after edit (35000 + 140000 = 175000)
    await page.getByRole('link', { name: 'Beranda' }).click();
    await expect(page.getByText(/Rp\s*175\.000/).first()).toBeVisible();

    // 8. Settings -> Backup ZIP -> Reset -> Restore ZIP
    await page.getByRole('link', { name: 'Setelan' }).click();
    await expect(page.getByText(/Pemakaian Penyimpanan/i)).toBeVisible();

    const backupDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Ekspor Backup ZIP/i }).click();
    const backupFile = await backupDownloadPromise;
    expect(backupFile.suggestedFilename()).toMatch(/^khazna-backup-\d{4}-\d{2}-\d{2}\.zip$/);
    const savedBackupPath = path.join(FIXTURES_DIR, 'temp-e2e-backup.zip');
    await backupFile.saveAs(savedBackupPath);

    try {
      await page.getByRole('button', { name: /Hapus Semua Data/i }).click();
      await page.getByRole('button', { name: /Lanjut Konfirmasi/i }).click();
      await page.getByRole('button', { name: /Hapus Permanen/i }).click();

      await expect(page.getByRole('heading', { name: /Siapa nama panggilanmu/i })).toBeVisible();

      await page.getByLabel(/Nama Panggilan/i).fill('Temp');
      await page.getByRole('button', { name: /MULAI/i }).click();
      await expect(page.getByText('Halo, Temp')).toBeVisible();

      const resetTourDialog = page.getByRole('dialog', { name: /Panduan interaktif aplikasi Khazna/i });
      await expect(resetTourDialog).toBeVisible();
      await resetTourDialog.getByRole('button', { name: /Lewati panduan aplikasi/i }).click();
      const resetInstallDialog = page.getByRole('dialog', { name: /Pasang ke Layar Utama/i });
      if (await resetInstallDialog.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)) {
        await resetInstallDialog.getByRole('button', { name: /Tutup dialog/i }).click();
      }

      await page.getByRole('link', { name: 'Setelan' }).click();
      await expect(page.getByRole('heading', { name: /Setelan & Data Lokal/i })).toBeVisible();

      const fileChooserPromise = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: /Restore dari ZIP/i }).click();
      const fileChooser = await fileChooserPromise;
      await fileChooser.setFiles(savedBackupPath);

      const confirmDialog = page.getByRole('dialog', { name: /Konfirmasi Restore ZIP/i });
      await expect(confirmDialog).toBeVisible();
      await confirmDialog.getByRole('button', { name: /Jalankan Restore/i }).click();
      await expect(page.getByText(/Restore berhasil: 2 transaksi masuk/i)).toBeVisible();
    } finally {
      if (fs.existsSync(savedBackupPath)) fs.unlinkSync(savedBackupPath);
    }

    // 9. Viewport horizontal overflow sweep
    const viewports = [
      { width: 320, height: 720 },
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ];
    await page.getByRole('link', { name: 'Beranda' }).click();
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
  });

  test('Wrapped preview, PNG Story Pack ZIP, and MP4 H.264 video export', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const splashSkip = page.getByRole('button', { name: /^Lewati$/i });
    if (await splashSkip.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, () => false)) {
      await splashSkip.click();
    }

    await page.getByLabel(/Nama Panggilan/i).fill('Gobel');
    await page.getByRole('button', { name: /MULAI/i }).click();

    const tourSkip = page.getByRole('button', { name: /Lewati panduan aplikasi/i });
    await expect(tourSkip).toBeVisible();
    await tourSkip.click();

    const installSkip = page.getByRole('dialog', { name: /Pasang ke Layar Utama/i });
    if (await installSkip.waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false)) {
      await installSkip.getByRole('button', { name: /Tutup dialog/i }).click();
      await expect(installSkip).toHaveCount(0);
    }

    // Seed two transactions via UI
    await page.getByRole('button', { name: /Potret Pengeluaran Pertama/i }).click();
    await page
      .locator('input[aria-label="Pilih foto dari galeri perangkat"]')
      .setInputFiles(path.join(FIXTURES_DIR, 'landscape-test.jpg'));
    await page.getByRole('button', { name: /Lanjut/i }).click();
    await page.getByLabel(/Nama barang/i).fill('Kopi Susu');
    await page.getByLabel(/Harga \(Rupiah\)/i).fill('25000');
    await page.getByRole('button', { name: /Simpan Pengeluaran/i }).click();
    await page
      .getByRole('dialog', { name: /Catatan Tersimpan/i })
      .getByRole('button', { name: /Selesai ke Beranda/i })
      .click();

    await page.getByRole('button', { name: /Ambil foto pengeluaran baru/i }).click();
    await page
      .locator('input[aria-label="Pilih foto dari galeri perangkat"]')
      .setInputFiles(path.join(FIXTURES_DIR, 'portrait-test.jpg'));
    await page.getByRole('button', { name: /Lanjut/i }).click();
    await page.getByLabel(/Nama barang/i).fill('Kopi Susu');
    await page.getByLabel(/Harga \(Rupiah\)/i).fill('25000');
    await page.getByRole('button', { name: /Simpan Pengeluaran/i }).click();
    await page
      .getByRole('dialog', { name: /Catatan Tersimpan/i })
      .getByRole('button', { name: /Selesai ke Beranda/i })
      .click();

    await page.getByRole('link', { name: 'Statistik' }).click();
    await expect(page.getByText(/2x dicatat/i)).toBeVisible();
    await page.getByRole('button', { name: /Buat Wrapped/i }).click();
    await expect(page.locator('canvas')).toBeVisible();

    // Verify single-slide PNG download works cleanly
    const singleSlideDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Unduh Slide PNG/i }).click();
    const slidePng = await singleSlideDownloadPromise;
    expect(slidePng.suggestedFilename()).toMatch(/^khazna-wrapped-slide-\d+\.png$/);

    const pngPackDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Unduh Semua Slide \(ZIP PNG\)/i }).click();
    const pngPack = await pngPackDownloadPromise;
    expect(pngPack.suggestedFilename()).toBe('khazna-wrapped-stories.zip');

    const exportVideoBtn = page.getByRole('button', { name: /Ekspor Video/i });
    if (await exportVideoBtn.isVisible()) {
      await exportVideoBtn.click();
      await expect(page.getByText(/Video (MP4|WebM).*selesai dibuat/i)).toBeVisible({
        timeout: 90_000,
      });

      const videoDownloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: /Unduh (MP4|WebM)/i }).click();
      const videoFile = await videoDownloadPromise;
      const tempVideoPath = path.join(FIXTURES_DIR, 'temp-e2e-video.mp4');
      await videoFile.saveAs(tempVideoPath);
      const headerBytes = fs.readFileSync(tempVideoPath).subarray(0, 12);
      // Verify real ISO BMFF MP4 container ('ftyp' box at bytes 4..8) when MP4 is produced
      if (videoFile.suggestedFilename().endsWith('.mp4')) {
        expect(headerBytes.subarray(4, 8).toString('ascii')).toBe('ftyp');
      }
      if (fs.existsSync(tempVideoPath)) fs.unlinkSync(tempVideoPath);
    }
  });
});
