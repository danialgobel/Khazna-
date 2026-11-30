# Rencana & Hasil Pengujian Khazna (خزنة)

## 1. Perintah Verifikasi Terakhir
Semua pemeriksaan di bawah dijalankan setelah perubahan kode terakhir:
- `pnpm typecheck` (`tsc --noEmit`): **LULUS** (0 error).
- `pnpm lint` (`eslint .`): **LULUS** (0 error, 0 warning).
- `pnpm test` (`vitest run`): **LULUS** (`3 test files, 9/9 tests passed` dalam 3.04s memakai `fake-indexeddb` + `jsdom`).
- `pnpm build` (`vite build`): **LULUS** (`896ms`, precache PWA 37 entri / 2026.45 KiB termasuk `dist/sw.js` dan `dist/manifest.webmanifest`).
- `pnpm test:e2e --reporter=list` (Playwright pada Desktop Google Chrome + emulasi viewport HP): **LULUS** (`3/3 specs passed` dalam 32.8s, 0 console error).

## 2. Cakupan Skenario Uji (Status Jujur)

| Area Uji | Status | Metode Verifikasi |
| :--- | :--- | :--- |
| Onboarding & persistensi nama setelah reload | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Input foto fallback galeri, preview, Ulangi/Lanjut, resize <= 2048px tanpa upscale | Teruji & Lulus | Playwright E2E (`2600x1500` -> `2048x1182`, `600x600` tetap `600x600`) + Vitest |
| Simpan transaksi dengan & tanpa catatan, validasi input kosong/negatif | Teruji & Lulus | Vitest (`dbAndBackup.test.ts`) + Playwright E2E |
| Detail, Edit nominal, Hapus dengan pembersihan media yatim | Teruji & Lulus | Vitest + Playwright E2E (`offline.spec.ts`) |
| Kalkulasi total bulanan & 7 hari terakhir zona waktu `Asia/Jakarta` | Teruji & Lulus | Vitest (`analytics.test.ts`) + Playwright E2E |
| Pencarian & filter riwayat | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Backup ZIP (`khazna-backup-YYYY-MM-DD.zip`) & Restore ZIP (`merge`/`replace`) | Teruji & Lulus | Vitest + Playwright E2E |
| Monitoring pemakaian storage (`estimate()`) & 2-step Reset data lokal | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Share Card PNG 1080x1920 (2 template Neo-Brutalist berbeda) | Teruji & Lulus | Playwright E2E (memeriksa `naturalWidth=1080`, `naturalHeight=1920`) |
| Wrapped scene builder, preview canvas, Paket Story PNG ZIP, dan MP4 WebCodecs H.264 | Teruji & Lulus | Vitest (`wrappedScenes.test.ts`) + Playwright E2E Chrome (header `ftyp` MP4 terverifikasi) |
| Offline PWA setelah Service Worker siap & `prefers-reduced-motion` | Teruji & Lulus | Playwright E2E (`offline.spec.ts`) |
| Zero horizontal overflow di 6 viewport (`320x720`, `360x800`, `390x844`, `430x932`, `768x1024`, `1280x800`) | Teruji & Lulus | Playwright E2E (`scrollWidth <= innerWidth`) |
| Kontras warna WCAG (script `contrast-check.py`) | Teruji & Lulus | `#121013` di `#FFF8F0` (17.97:1), `#121013` di `#FC5501` (5.80:1), `#121013` di `#FFFFFF` (18.93:1) |
| Kamera belakang fisik (`getUserMedia` stream live) | Sebagian / Belum diuji fisik | UI & race-guard ditangani di kode, tetapi Chrome headless tidak memiliki kamera fisik sehingga alur pengambilan foto diuji lewat fallback file input |
| Native Share Sheet (`navigator.canShare` / `navigator.share` ke WhatsApp/IG) | Sebagian / Belum diuji fisik | Deteksi API & fallback Download/Copy diimplementasikan; share sheet OS bergantung perangkat HP fisik |
| Pengujian fisik Android Chrome & iOS Safari | Belum diuji | Belum tersedia perangkat fisik di lingkungan ini; wajib diuji setelah deploy HTTPS ke Vercel |

## 3. Fixture Gambar Uji
Tiga gambar sintetis disimpan khusus di `tests/fixtures/` (`landscape-test.jpg`, `portrait-test.jpg`, `square-small.png`) untuk pengujian otomatis dan tidak pernah disuntikkan ke database produksi.
