# Rencana & Hasil Pengujian Khazna (خزنة)

## 1. Perintah Verifikasi Terakhir
Seluruh pemeriksaan dijalankan secara penuh pada build akhir:
- `pnpm typecheck` (`tsc --noEmit`): **LULUS** (0 error).
- `pnpm lint` (`eslint .`): **LULUS** (0 error, 0 warning).
- `pnpm test` (`vitest run`): **LULUS** (`3 test files, 9/9 tests passed` memakai `fake-indexeddb` + `jsdom`).
- `pnpm build` (`vite build`): **LULUS** (`dist/sw.js`, `dist/manifest.webmanifest`, precache 35 entri / 2078.32 KiB).
- `pnpm test:e2e --reporter=list` (Playwright pada Desktop Google Chrome + emulasi viewport HP): **LULUS** (`3/3 specs passed`).

## 2. Cakupan Skenario Uji (Status Jujur)

| Area Uji | Status | Metode Verifikasi |
| :--- | :--- | :--- |
| Splash Screen pembuka ("Selamat Datang") & tombol Lewati | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`, `offline.spec.ts`) |
| Onboarding & persistensi nama setelah reload | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Guided Interactive Product Tour (spotlight 5 langkah, Lanjut/Kembali/Lewati, 1x pasca onboarding + replay di Setelan) | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Header mobile About modal (info aplikasi, stack, logo Antigravity, developer Daniel Gobel) | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Posisi tombol tutup (`X`) modal fullscreen di viewport iPhone 13 (`390x844`, bounding box `y >= 0`) | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Input foto fallback galeri, preview, Ulangi/Lanjut, resize <= 2048px tanpa upscale | Teruji & Lulus | Playwright E2E (`2600x1500` -> `2048x1182`, `600x600` tetap `600x600`) + Vitest |
| Dialog pasca-simpan transaksi dengan opsi langsung Bagikan Share Card atau Ke Beranda | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Hapus langsung dari kartu Riwayat dengan dialog konfirmasi + pembersihan media yatim | Teruji & Lulus | Vitest (`dbAndBackup.test.ts`) + Playwright E2E (`khazna.spec.ts`) |
| Detail, Edit nominal, Hapus dari halaman detail | Teruji & Lulus | Vitest + Playwright E2E (`offline.spec.ts`) |
| Kalkulasi total bulanan & 7 hari terakhir zona waktu `Asia/Jakarta` | Teruji & Lulus | Vitest (`analytics.test.ts`) + Playwright E2E |
| Pencarian & filter riwayat | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Backup ZIP (`khazna-backup-YYYY-MM-DD.zip`) & Restore ZIP (`merge`/`replace`) | Teruji & Lulus | Vitest + Playwright E2E |
| Monitoring pemakaian storage (`estimate()`) & 2-step Reset data lokal | Teruji & Lulus | Playwright E2E (`khazna.spec.ts`) |
| Share Card PNG 1080x1920 (2 template Neo-Brutalist berbeda) | Teruji & Lulus | Playwright E2E (memeriksa `naturalWidth=1080`, `naturalHeight=1920`) |
| Wrapped preview, tombol Unduh Slide PNG 1080x1920, Paket Story PNG ZIP, dan MP4 WebCodecs H.264 | Teruji & Lulus | Vitest (`wrappedScenes.test.ts`) + Playwright E2E Chrome (header `ftyp` MP4 terverifikasi) |
| Offline PWA setelah Service Worker siap & `prefers-reduced-motion` | Teruji & Lulus | Playwright E2E (`offline.spec.ts`) |
| Zero horizontal overflow di 6 viewport (`320x720`, `360x800`, `390x844`, `430x932`, `768x1024`, `1280x800`) | Teruji & Lulus | Playwright E2E (`scrollWidth <= innerWidth`) |
| Ikon Home Screen latar solid cream `#FFF8F0` + kunci light scheme | Terverifikasi aset & manifest | Verifikasi file PNG opaque RGB (`192x192`, `512x512`, `180x180`) + visual preview; perlu uji pasang ulang di iPhone fisik |
| Kamera langsung & tombol Flip Kamera Depan/Belakang (`environment`/`user`) | Sebagian / Belum diuji fisik | UI, cleanup stream, dan mirroring kamera depan terimplementasi; Chrome headless tanpa perangkat kamera fisik |
| Native Share Sheet (`navigator.canShare` / `navigator.share` ke WhatsApp/IG) | Sebagian / Belum diuji fisik | Deteksi API & fallback Download/Copy terimplementasikan; share sheet OS perlu verifikasi di HP fisik |
| Pengujian fisik iPhone 13 iOS Safari (safe-area notch, ikon PWA, flip kamera, Story Share) | Perlu verifikasi ulang di HP | Diuji di emulasi `390x844`, perlu tes ulang setelah deploy HTTPS ke Vercel |

## 3. Fixture Gambar Uji
Tiga gambar sintetis disimpan khusus di `tests/fixtures/` (`landscape-test.jpg`, `portrait-test.jpg`, `square-small.png`) untuk pengujian otomatis dan tidak pernah disuntikkan ke database produksi.
