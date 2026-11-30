# AGENTS.md - Panduan Proyek Khazna (خزنة)

Dokumen ini adalah acuan wajib bagi setiap agent atau kontributor yang mengerjakan repository **Khazna (خزنة)**.

## 1. Identitas & Prinsip Produk
- **Nama Aplikasi:** Khazna (خزنة) - Catatan pengeluaran harian berbasis foto.
- **Developer:** Daniel Gobel.
- **Arsitektur Inti:** 100% gratis (open-source dependencies saja), **local-first** di IndexedDB (`Dexie`), tanpa login/akun, tanpa cloud sync data transaksi, tanpa kategori wajib, dan seluruh perhitungan tanggal memakai zona waktu `Asia/Jakarta` (WIB).
- **UI & Gaya Visual:** Neo-Brutalism (cream `#FFF8F0`, oranye `#FC5501`, ink `#121013`), Bahasa Indonesia natural dan ringkas, minimal tap target `44x44` px, kontras warna WCAG AA+, zero emoji di copy UI, dan zero em dash (`—`).
- **Kunci Tema:** Aplikasi selalu berjalan dalam **Light Mode** (`color-scheme: only light`), termasuk ikon PWA Home Screen dengan latar cream solid `#FFF8F0`.

## 2. Peta Struktur Proyek
- `src/App.tsx`: Routing utama (`BrowserRouter`), `SplashScreen`, `ProductTour`, `NotificationPromptModal`, `CameraModal`, `TransactionFormSheet`, dan `ShareCardModal`.
- `src/db/`: Schema IndexedDB (`schema.ts`), repository transaksi & media (`transactionRepo.ts`), profil (`profileRepo.ts`), dan monitor storage (`storageMonitor.ts`).
- `src/components/camera/`: Input foto default kamera asli HP + fallback kamera browser (`CameraModal.tsx`) dan form detail dengan custom tanggal pembelian (`TransactionFormSheet.tsx`).
- `src/components/share/` & `src/services/shareCardRenderer.ts`: Generator Share Card `1080x1920` (Poster Editorial & Struk Modern).
- `src/components/wrapped/` & `src/services/video/`: Pipeline Khazna Wrapped (`wrappedScenes.ts`, `wrappedRenderer.ts`, `exporter.ts`, `exportWorker.ts`, `capabilities.ts`).
- `src/services/notifications/oneSignalService.ts` & `public/push/onesignal/OneSignalSDKWorker.js`: Integrasi OneSignal Web Push v16 (terpisah dari Workbox `sw.js` agar offline PWA tetap utuh).
- `api/cron/notify.ts` & `vercel.json`: Cron harian Vercel untuk pengingat catat harian, Wrapped mingguan, dan Wrapped bulanan via OneSignal REST API.

## 3. Aturan Wajib Setiap Rilis & Push ke `main`
**Setiap kali ada perubahan fitur/perbaikan yang di-push ke branch `main` (rilis versi baru):**
1. **Naikkan Versi Aplikasi:**
   - Update `"version"` di `package.json`.
   - Update `APP_VERSION` dan `RELEASE_NOTES_SUMMARY` di `src/lib/appVersion.ts`.
   - Tambahkan entri perubahan ke `CHANGELOG.md`.
2. **Notifikasi Update Wajib Jalan:**
   - Di perangkat yang sudah terpasang dan mengizinkan notifikasi, `notifyAppUpdatedIfNeeded` otomatis memicu notifikasi lokal & toast pembaruan saat PWA selesai update versi baru.
   - Untuk mengirim notifikasi **saat aplikasi tertutup** ke semua pengguna terdaftar (HP teman-teman & developer), **wajib kirim push update melalui OneSignal** (lihat langkah detail di `docs/RELEASE_AND_NOTIFICATIONS.md`).
3. **Verifikasi Wajib Sebelum Commit & Push:**
   Jalankan seluruh perintah berikut tanpa error:
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test`
   - `pnpm build`
   - `pnpm test:e2e --reporter=list`
4. **Update Dokumentasi:**
   Perbarui `docs/TEST_PLAN.md` dan `docs/KNOWN_LIMITATIONS.md` bila ada skenario uji atau batasan teknis baru.
