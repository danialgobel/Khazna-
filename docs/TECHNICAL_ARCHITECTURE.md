# Arsitektur Teknis Khazna (خزنة)

## 1. Hasil Audit Awal Workspace
- **Status workspace awal:** Tidak ada project aktif di target folder baru `C:\Users\acer\.gemini\antigravity\scratch\khazna`. Direktori kerja awal `D:\Downloads\web app keuangan` berisi file skrip terpisah yang tidak terkait dan tidak disentuh demi keamanan.
- **Runtime terpasang di perangkat:** Node `v24.19.0`, npm `11.17.0`, pnpm `12.8.1`.
- **Referensi desain:** Repository `https://github.com/neobrutalism/neobrutalism` (RetroUI, lisensi MIT Copyright (c) 2024 Arif Hossain) diaudit secara langsung. Diambil pola token CSS Tailwind v4 (`@theme inline`, shadow hard pixel `2px/4px/6px 0px`), border konsisten, serta press state tombol (`translate` + pengurangan shadow). Komponen yang diadaptasi ke kebutuhan Khazna menyertakan atribusi MIT.

## 2. Stack Teknologi dan Alasan Pemilihan (100% Gratis)
- **React 19 + TypeScript + Vite:** Build cepat, strict typing mencegah bug di struktur IndexedDB dan API WebCodecs.
- **Tailwind CSS v4 (`@tailwindcss/vite`):** Token Neo-Brutalism terpusat tanpa runtime overhead CSS-in-JS.
- **React Router v7 (`react-router`):** Routing SPA stabil dengan `BrowserRouter` + rewrite Vercel (`vercel.json`) dan dukungan pelacakan arah perpindahan tab untuk animasi horizontal.
- **Dexie.js v4 + `dexie-react-hooks`:** Wrapper IndexedDB yang stabil dengan dukungan TypeScript penuh, schema versioning/migrasi terstruktur, transaksi atomic (`rw` lintas tabel), serta `useLiveQuery` agar dashboard dan rekap langsung terbarui tanpa reload.
- **Motion (`LazyMotion` + `domAnimation`):** Ukuran ringan (~17 KB terkompresi), mendukung `layoutId` spring pada bottom navigation, transisi halaman berbasis arah, serta `MotionConfig reducedMotion="user"`.
- **`@phosphor-icons/react`:** Ikon stroke tebal (`weight="bold"`) yang selaras dengan garis tepi Neo-Brutalism, tanpa emoji sebagai pengganti ikon UI.
- **`@fontsource/unbounded` + `@fontsource/space-grotesk`:** Font di-host mandiri (WOFF2 lokal) agar PWA 100% jalan offline dan ekspor Canvas PNG/MP4 selalu memakai font asli tanpa fallback sistem.
- **`fflate`:** Kompresi dan ekstraksi ZIP (~8 KB gzipped, MIT) untuk Backup/Restore arsip plus Blob foto.
- **`mp4-muxer`:** Muxer MP4 murni TypeScript (~15 KB gzipped, MIT) yang digabungkan dengan WebCodecs `VideoEncoder` untuk ekspor video H.264 1080x1920.
- **`vite-plugin-pwa`:** Menghasilkan Web App Manifest dan Workbox Service Worker agar app shell, aset font, dan logo tersimpan untuk penggunaan offline.
- **Custom SVG Chart (tanpa library chart eksternal):** Menghemat ~150+ KB bundle dengan menghindari library berat seperti Recharts/D3, menghasilkan tampilan Neo-Brutalist yang tajam di layar 320px hingga desktop.

## 3. Arsitektur Lapisan Aplikasi
1. **UI Pages & Components (`src/pages`, `src/components`):** Tidak boleh mengakses `indexedDB` secara langsung. Semua pembacaan dan penulisan melewati repository.
2. **Data Layer (`src/db`):** `schema.ts` mendefinisikan store `profiles`, `transactions`, dan `media`. Operasi tulis/hapus selalu dijalankan dalam transaksi atomic.
3. **Domain Services (`src/services`):**
   - `imageProcessor.ts`: Decode EXIF-aware, resize tanpa upscaling ke maksimum 2048px (WebP 0.88 / fallback JPEG 0.90) dan thumbnail 480px (WebP 0.75 / fallback JPEG), serta pembersihan `ImageBitmap` dan canvas.
   - `analytics.ts`: Kalkulasi murni bilangan bulat Rupiah berbasis timezone `Asia/Jakarta` (bulan kalender berjalan & rolling 7 hari terakhir).
   - `backupService.ts`: Ekspor & validasi impor arsip ZIP melalui `fflate`.
   - `shareCardRenderer.ts` & `webShare.ts`: Generator PNG 1080x1920 dengan 2 komposisi Neo-Brutalism berbeda dan dukungan `navigator.canShare({ files })`.
   - `services/video/`: Deteksi kapabilitas WebCodecs/MediaRecorder, perancang scene Wrapped berbasis data nyata, renderer timeline deterministik 1080x1920, serta Worker encoder H.264 + `mp4-muxer`.

## 4. Alur Ekspor Video MP4 & Jalur Fallback
1. Sebelum tombol ekspor aktif penuh, `capabilities.ts` menguji `VideoEncoder.isConfigSupported()` secara berurutan pada profil H.264 (`avc1.4d002a`, `avc1.42002a`, `avc1.640028`, `avc1.42E01F`) pada resolusi `1080x1920`, `30 FPS`, format `avc`.
2. Jika didukung, render dijalankan di Web Worker memakai `OffscreenCanvas` (atau fallback loop chunked pada main thread jika browser tidak mendukung konteks 2D pada `OffscreenCanvas` dalam Worker). Setiap frame diubah ke `VideoFrame`, di-encode, dimux oleh `mp4-muxer`, lalu `VideoFrame.close()` langsung dipanggil agar memori tidak bocor.
3. **Browser/perangkat yang berpotensi tidak mendukung ekspor MP4 WebCodecs:**
   - **Firefox (desktop/mobile) versi lama atau tanpa dukungan H.264 `VideoEncoder` aktif:** Sering kali belum menyediakan encoder H.264 WebCodecs secara penuh.
   - **iOS Safari versi di bawah 16.4 atau perangkat iOS/Android kelas bawah:** Dukungan `VideoEncoder` H.264 dan `OffscreenCanvas` 2D di Worker bervariasi menurut versi OS dan hardware.
   - **In-app browser (Instagram/TikTok/WhatsApp webview):** Sering membatasi WebCodecs atau Web Share file.
4. **Kebijakan Fallback Jujur:** Jika WebCodecs H.264 tidak tersedia atau gagal, cek `MediaRecorder.isTypeSupported` untuk MIME `video/mp4` yang benar-benar valid. Bila tidak ada encoder MP4 yang valid, aplikasi **dilarang keras mengubah ekstensi `.webm` menjadi `.mp4`**. Pengguna diberi penjelasan jujur beserta pilihan unduh `.webm` asli (bila didukung) atau unduh Paket Gambar Story 1080x1920 (ZIP/PNG).

## 5. Konsekuensi Resource & Ukuran Build Aktual
- **Ukuran bundle hasil `vite build` terukur:**
  - Chunk utama (`index-*.js`): 567.11 kB minified (**180.11 kB gzip**) termasuk React, React Router, Dexie, Motion `LazyMotion`, `fflate`, dan komponen inti.
  - Stylesheet (`index-*.css`): 43.52 kB minified (**7.96 kB gzip**).
  - Lazy-loaded per halaman: `HistoryPage` (2.92 kB gzip), `TransactionDetailPage` (7.76 kB gzip), `SettingsPage` (8.34 kB gzip), `StatsWrappedPage` + `mp4-muxer` (23.36 kB gzip), dan `exportWorker` terpisah (44.24 kB minified).
  - Precache PWA total (37 entri termasuk font `Unbounded` & `Space Grotesk` Latin serta ikon/logo): ~2026 KiB di-cache oleh Service Worker untuk operasi offline.
- **Pemakaian RAM:** Daftar transaksi hanya memuat thumbnail (rata-rata ~15-40 KB per item) dan Object URL di-revoke otomatis saat komponen unmount/tidak tampil. Saat ekspor MP4 1080x1920, pemakaian RAM puncak berasal dari buffer frame dan muxer `in-memory` (~15-35 MB untuk video 15-25 detik).
- **Pemakaian CPU:** Pengolahan foto terjadi sesaat setelah foto diambil (puluhan hingga beberapa ratus milidetik). Rendering video 30 FPS (450-750 frame) dipindahkan ke Worker agar UI utama tetap responsif dan tombol batal selalu berfungsi.
- **Ruang penyimpanan lokal:** Dengan standar WebP 0.88 (maks 2048px) + thumbnail 480px, satu transaksi foto umumnya memakan sekitar 150 KB hingga 450 KB tergantung kerumitan foto (100 transaksi sekitar 20-45 MB).
