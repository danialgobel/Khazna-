# Changelog Khazna (خزنة)

## v1.5.0
- Tambah dukungan pembaruan foto barang secara atomik di `updateTransaction` (`src/db/transactionRepo.ts`) tanpa meninggalkan media yatim di IndexedDB.
- Tambah tombol **Ganti Foto** di mode Edit halaman Detail Transaksi (`TransactionDetailPage.tsx`) yang membuka `CameraModal` untuk memotret ulang atau memilih foto baru dari galeri.

## v1.4.1
- Membedakan alur pengguna **Browser Biasa (`!standalone`)** vs **Home Screen PWA (`standalone`)**:
  - Di Browser Biasa: selesai Tour langsung menampilkan panduan **Pasang ke Layar Utama** dan kartu penekanan `PENTING` di Beranda.
  - Di Home Screen PWA: banner pasang hilang 100%, popup **Aktifkan Notifikasi** otomatis muncul jika izin masih `default`, ditambah kartu aktivasi 1-klik di Beranda (juga tersedia di Android Chrome).

## v1.4.0
- Tambah panduan interaktif **Pasang ke Layar Utama** (`InstallGuideModal.tsx`) untuk pengguna awam di **iPhone (Safari)** dan **Android (Chrome)** lengkap dengan deteksi browser dalam aplikasi (WA/IG) dan tombol pasang 1-klik (`beforeinstallprompt` via `pwaInstall.ts`).
- Tambah kartu ajakan pasang di Beranda (hanya tampil saat belum dibuka dari ikon Home Screen), link langsung dari popup notifikasi iOS, serta tombol akses ulang di **Setelan**.

## v1.3.0
- Tambah `src/services/pwaUpdater.ts` untuk cek update Service Worker realtime setiap app dibuka atau kembali aktif (`visibilitychange`/`focus`), plus reload otomatis saat idle tanpa perlu pasang ulang PWA.
- Smart Banner **Wrapped Bulanan / 7 Hari Siap** di Beranda sekarang otomatis tersimpan sebagai sudah dilihat (`dismissWrappedBanner` per `monthKey`/`weekKey`) saat ditekan sehingga tidak muncul terus setelah dibuka.
- Tambah dokumentasi & pengaman skema `Dexie` (`src/db/schema.ts`) agar data pengguna (`profiles`, `transactions`, `media`) tetap utuh 100% di setiap update versi.
- Tambah pemantauan aktivitas anonim ke Discord (`api/telemetry.ts` + `src/services/telemetryService.ts`) untuk `app_open`, `pwa_install`, `transaction_saved`, `wrapped_opened`, dan `share_card_used` tanpa mengirim foto, nominal, atau nama panggilan pengguna.

## v1.2.3
- Fix total bug layar freeze setelah membuka/menutup tab Wrapped dengan memindahkan timeline preview `WrappedPlayer` ke ref + 30fps canvas redraw tanpa re-render React 60x/detik, serta mempertahankan mount `WrappedPlayer` setelah dibuka agar animasi tutup `ModalDialog` selesai bersih.
- Upgrade `wrappedRenderer.ts` memakai standar `motion-graphics-craft`: kurva `easeOutExpo`/`easeInExpo`/`easeInOutExpo`/`easeOutBack`, kamera virtual 2.5D (punch-in + smooth drift + whip exit), paralaks 3 layer (`0.38x`, `1.0x`, `1.35x`), tipografi kinetik bermasker `clip()`, dan transisi diagonal bermotivasi.

## v1.2.2
- Koreksi `appId` (`76ac0f0b-1d33-49ba-9f35-4cd8b0adc821`) dan `safari_web_id` (`web.onesignal.auto.1de7b938-6047-48aa-bcdd-0245aac21a82`) agar sesuai dengan server OneSignal aktif, serta reset `sdkLoadPromise` jika inisialisasi gagal.

## v1.2.1
- Fix `serviceWorkerPath` OneSignal v16 (`push/onesignal/OneSignalSDKWorker.js` tanpa leading slash) dan tambahkan pemanggilan eksplisit `OneSignal.User.PushSubscription.optIn()` agar perangkat terdaftar ke server OneSignal.
- Tambah tombol **Sinkronkan OneSignal** + indikator status SDK/opt-in di **Setelan -> Notifikasi & Pengingat**.

## v1.2.0
- Fix `.brutal-card` dan `.brutal-btn` CSS layer di `src/styles/index.css` agar warna latar card (termasuk banner Statistik Wrapped) tampil kontras sesuai tema.
- Default kamera di perangkat mobile langsung membuka Kamera Asli HP (`capture="environment"`) untuk ketajaman HDR penuh tanpa popup izin browser berulang, serta menaikkan resolusi thumbnail ke `720px`.
- Tambah input **Tanggal & Jam Pembelian (WIB)** saat pertama kali mencatat pengeluaran.
- Redesign Share Card `1080x1920` default dengan gaya **Poster Editorial** (ekstraksi warna dominan foto, tipografi raksasa berlapis, kartu polaroid mini, pita label miring, dan stempel harga).
- Upgrade animasi pembuka **Splash Screen** dan transisi **kinetic wipe** kontinu di **Khazna Wrapped**, plus code-splitting `WrappedPlayer` dan `ShareCardModal`.
- Integrasi **OneSignal Web Push v16** (`/push/onesignal/`), dialog izin notifikasi awal, Smart Banner Wrapped di Beranda, kontrol tes notifikasi di Setelan, notifikasi update versi otomatis, dan cron harian Vercel (`/api/cron/notify`).
- Tambah dokumentasi proyek terstruktur (`AGENTS.md`, `docs/RELEASE_AND_NOTIFICATIONS.md`, `CHANGELOG.md`).

## v1.1.0
- Ikon PWA opaque dengan latar cream `#FFF8F0` + kunci light scheme (`only light`).
- Perbaikan safe-area notch iPhone pada `ModalDialog` fullscreen.
- Tambah **Splash Screen**, **Guided Product Tour** 5 langkah (1x pasca onboarding + replay di Setelan), **About Modal**, flip kamera browser, hapus langsung di **Riwayat**, dialog pasca-simpan ke Share Card, dan tombol **Unduh Slide PNG** di Wrapped.

## v1.0.0
- Rilis MVP awal Khazna (خزنة): penyimpanan lokal IndexedDB (`Dexie`), pengolahan foto `<= 2048px`, grafik harian, Share Card 1080x1920, Wrapped video MP4/WebM/ZIP PNG, Backup/Restore ZIP, dan PWA offline.
