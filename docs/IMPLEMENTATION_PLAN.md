# Rencana Implementasi Khazna (خزنة)

Dokumen ini merangkum tahapan pembangunan web app Khazna berdasarkan spesifikasi produk, keputusan arsitektur yang disepakati pengguna, dan standar anti-slop.

## Keputusan Final yang Diterapkan
- **Nama & Tema:** Khazna (خزنة), Bahasa Indonesia, Rupiah (IDR), timezone `Asia/Jakarta`.
- **Warna Utama:** Oranye brand logo (`#FC5501`), hitam tinta (`#121013`), latar cream (`#FFF8F0`), kartu putih (`#FFFFFF`). Teks pada tombol oranye memakai `#121013` (rasio kontras 5.80:1 WCAG AA/AAA).
- **Tipografi:** `Unbounded` (judul & nominal) dan `Space Grotesk` (teks isi, form, navigasi), di-host mandiri via `@fontsource`.
- **Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Dexie.js v4, Motion (`LazyMotion`), `@phosphor-icons/react`, `fflate`, `mp4-muxer`, `vite-plugin-pwa`.
- **Biaya:** 100% gratis (library open-source MIT/OFL, tanpa API berbayar, hosting Vercel free tier).

## Tahapan Pengerjaan
1. **Tahap 1: Audit & Fondasi Dokumentasi:** Audit lingkungan, pelajari RetroUI MIT, buat `DESIGN.md`, `TECHNICAL_ARCHITECTURE.md`, `DATA_STORAGE_AND_LIMITATIONS.md`, dan `IMPLEMENTATION_PLAN.md`.
2. **Tahap 2: Kerangka Aplikasi & Design System:** Inisialisasi Vite + TS + Tailwind v4 + PWA + Vercel config, aset ikon dari logo Khazna, komponen Neo-Brutalist, halaman Onboarding, Bottom Nav (spring bounce + tombol kamera tengah), dan transisi halaman terarah.
3. **Tahap 3: Data Layer & Alur Transaksi Kamera:** Implementasi Dexie schema & repository atomic, pemroses gambar EXIF-safe (2048px & 480px), modal kamera + fallback input file, form input cepat, Beranda, Riwayat, dan Detail (Edit/Hapus).
4. **Tahap 4: Analitik, Chart & Proteksi Data:** Kalkulasi rekap `Asia/Jakarta` (7 hari & bulanan), chart SVG Neo-Brutalist, search & filter riwayat, monitor kuota storage, serta Backup/Restore ZIP.
5. **Tahap 5: Share Card PNG & Wrapped MP4:** Generator Share Card 1080x1920 (2 komposisi berbeda) + Web Share API/fallback, perancang scene Wrapped, renderer 1080x1920 deterministik, dan encoder Worker WebCodecs + `mp4-muxer` beserta fallback jujur.
6. **Tahap 6: QA, Pengujian Viewport & Dokumentasi Akhir:** Uji lint, typecheck, build, unit test, dan Playwright E2E memakai gambar uji sintetis di seluruh viewport (`320x720` hingga desktop), serta menulis `TEST_PLAN.md` dan `KNOWN_LIMITATIONS.md`.
