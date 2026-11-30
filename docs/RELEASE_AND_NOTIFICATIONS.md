# Panduan Rilis Versi & Notifikasi Khazna (خزنة)

Dokumen ini menjelaskan alur rilis versi baru, mekanisme notifikasi update otomatis di perangkat, serta cara mengirim & menguji push notification **OneSignal** ke HP pengguna (Android & iPhone).

## 1. Checklist Rilis Setiap Push ke `main`
Setiap push produksi ke Vercel harus mengikuti langkah berikut:
1. Naikkan nomor versi di `package.json` (misal `1.2.0` -> `1.2.1` atau `1.3.0`).
2. Naikkan `APP_VERSION` dan perbarui `RELEASE_NOTES_SUMMARY` di `src/lib/appVersion.ts`.
3. Catat daftar perubahan di `CHANGELOG.md`.
4. Jalankan verifikasi lengkap: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, dan `pnpm test:e2e --reporter=list`.
5. Commit dan push ke `origin main`, lalu tunggu status **Ready** di Vercel.
6. Kirim **Push Update Versi Baru** lewat OneSignal ke segment `Subscribed Users` agar semua pengguna mendapat notifikasi pembaruan di lock screen HP mereka.

## 2. Cara Kerja Notifikasi di Khazna

### A. Notifikasi Update Otomatis di Perangkat
- `vite-plugin-pwa` memakai `registerType: 'autoUpdate'` untuk mengunduh versi terbaru di latar belakang.
- Saat aplikasi dibuka dengan `APP_VERSION` baru yang berbeda dari `khazna_seen_app_version_v1` di `localStorage`, fungsi `notifyAppUpdatedIfNeeded()` di `src/services/notifications/oneSignalService.ts`:
  - Menampilkan status bar/toast `"Khazna diperbarui ke vX.Y.Z!"`.
  - Jika izin notifikasi sudah `granted`, memicu notifikasi sistem lokal berisi ringkasan pembaruan.

### B. Push Notification OneSignal (Saat Aplikasi Tertutup)
- **Konfigurasi Environment Variables di Vercel:**
  - `VITE_ONESIGNAL_APP_ID`: App ID publik OneSignal.
  - `VITE_ONESIGNAL_SAFARI_WEB_ID`: Safari Web ID dari OneSignal.
  - `ONESIGNAL_REST_API_KEY`: Secret REST API Key OneSignal (hanya di Vercel server/cron, jangan pernah ditaruh di kode frontend).
- **Pemisahan Service Worker:**
  - PWA Offline Cache memakai `/sw.js` (Workbox).
  - OneSignal Push memakai `/push/onesignal/OneSignalSDKWorker.js` dengan scope `/push/onesignal/`.

## 3. Cara Mengirim & Menguji Notifikasi Update ke HP Teman
1. Pastikan semua perangkat uji sudah:
   - **iPhone:** Dibuka di Safari -> **Add to Home Screen** -> dibuka dari ikon Home Screen -> **Setelan -> Notifikasi & Pengingat -> Aktifkan Notifikasi -> Allow**.
   - **Android (Chrome):** Dibuka di Chrome -> **Setelan -> Notifikasi & Pengingat -> Aktifkan Notifikasi -> Allow**.
2. Cek di **OneSignal Dashboard -> Audience -> Users & subscriptions** bahwa semua perangkat uji sudah berstatus **Subscribed**.
3. Kirim push update dari **OneSignal Dashboard -> Messages -> Push -> New Push**:
   - **Audience:** Send to Subscribed Users.
   - **Title:** `Khazna v1.2.0 Sudah Rilis!` (sesuaikan versi).
   - **Message:** Tulis fitur baru secara singkat (mis. *"Kamera HP lebih tajam, custom tanggal, Share Card poster baru & animasi Wrapped baru."*).
   - **Launch URL:** `https://<domain-vercel-lu>/` (atau `/statistik?openWrapped=1` untuk push Wrapped).
   - Klik **Review and Send -> Send Message**.

## 4. Jadwal Cron Otomatis (`api/cron/notify.ts`)
Vercel Cron berjalan setiap hari pukul `13:00 UTC` (`20:00 WIB`) dengan logika otomatis zona waktu `Asia/Jakarta`:
- **Akhir / Awal Bulan (tgl 1 atau hari terakhir bulan):** Mengirim notif *"Rekap Khazna Wrapped Bulanan Siap!"* menuju `/statistik?openWrapped=1`.
- **Hari Minggu:** Mengirim notif *"Rekap 7 Hari Terakhirmu Siap!"* menuju `/statistik?mode=7d&openWrapped=1`.
- **Hari Biasa:** Mengirim pengingat *"Sudah catat pengeluaran hari ini?"* menuju `/`.
