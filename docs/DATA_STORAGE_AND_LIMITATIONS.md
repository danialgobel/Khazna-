# Penyimpanan Data Lokal, Pemrosesan Foto, Backup, dan Batasannya

## 1. Database Lokal yang Dipilih: IndexedDB (melalui Dexie.js v4)
- **Lokasi penyimpanan:** Data tersimpan di IndexedDB pada origin/domain aplikasi (misalnya domain Vercel atau `localhost`), terikat pada profil browser dan perangkat masing-masing.
- **Pemisahan data & media:**
  - Tabel `profiles`: menyimpan profil lokal tunggal (`displayName`, timestamps). Bukan akun login/autentikasi.
  - Tabel `transactions`: menyimpan metadata teks dan angka Rupiah (`id`, `name`, `amount` integer, `note`, `purchasedAt`, `mediaId`). Indeks pada `purchasedAt`, `name`, dan `mediaId` memungkinkan penghitungan total bulanan dan 7 hari terakhir tanpa membaca file foto.
  - Tabel `media`: menyimpan `mainBlob` (maks 2048px) dan `thumbnailBlob` (maks 480px) secara terpisah dalam format biner `Blob`, sehingga `LocalStorage` tidak pernah dipakai menyimpan Base64 foto/video.
- **Operasi Atomic:** Penghapusan transaksi menjalankan transaksi read-write (`db.transaction('rw', db.transactions, db.media, ...)`) sehingga media terkait ikut terhapus tanpa menyisakan file yatim.

## 2. Pengolahan, Kompresi, dan Penampilan Foto
1. **Pengambilan:** Melalui kamera belakang (`getUserMedia` `facingMode: environment`) saat tombol kamera ditekan, atau fallback input file (`accept="image/*"` + `capture="environment"`).
2. **Decode EXIF-aware:** Memakai `createImageBitmap(blob, { imageOrientation: 'from-image' })` agar foto portrait dari kamera HP tidak berputar terbalik.
3. **Standar Resolusi & Kualitas:**
   - **Arsip utama (`mainBlob`):** Maksimum sisi terpanjang 2048 px, mempertahankan rasio aspek asli, tanpa upscaling, tanpa auto-crop. Format utama WebP kualitas `0.88` (atau fallback JPEG kualitas `0.90` jika encoder WebP canvas tidak didukung browser). Catatan jujur: ini adalah arsip lokal yang dioptimalkan, bukan salinan bit-for-bit kamera mentah.
   - **Thumbnail galeri (`thumbnailBlob`):** Maksimum sisi terpanjang 480 px, WebP `0.75` (atau JPEG fallback). Tampilan card menggunakan `object-fit: cover` hanya pada CSS tampilan, tidak memotong file asli.
4. **Penampilan & Manajemen Memori:** Gambar ditampilkan melalui `URL.createObjectURL(blob)` yang langsung dibersihkan dengan `URL.revokeObjectURL()` saat komponen keluar/berubah. Halaman Riwayat memakai pagination agar tidak memuat ratusan gambar sekaligus.

## 3. Cara Kerja Backup dan Restore
- **Backup (100% Lokal):** Seluruh profil, daftar transaksi, metadata media, file foto utama, dan thumbnail dikemas menjadi satu file ZIP (`khazna-backup-YYYY-MM-DD.zip`) menggunakan `fflate` di perangkat pengguna, disertai `manifest.json` berisi `formatVersion`, `appVersion`, `exportedAt`, dan checksum/jumlah item. Tidak ada data yang dikirim ke server mana pun.
- **Restore:** Pengguna memilih file ZIP, sistem memvalidasi struktur JSON, versi manifest, kesesuaian tipe data, dan validitas file Blob sebelum menyentuh database. Pengguna dapat memilih mode **Gabungkan** (melewati transaksi dengan ID duplikat) atau **Ganti semua data** dalam transaksi database terkontrol agar database tidak pernah setengah terisi jika gagal.
- **Pindah ke HP Baru:** Pengguna melakukan Backup ZIP di HP lama, mengirim file ZIP ke HP baru (via kabel/Nearby Share/chat pribadi), lalu membuka Khazna di HP baru dan melakukan Restore ZIP di menu Pengaturan.

## 4. Batasan Penyimpanan Browser
- **Sifat Ephemeral vs Persistent:** IndexedDB tidak memiliki sinkronisasi cloud pada versi ini. Data dapat terhapus bila pengguna menekan *Clear Site Data*, membersihkan cache/data browser, meng-uninstall browser/PWA pada sebagian sistem operasi, atau bila perangkat rusak.
- **Kuota Perangkat & Safari ITP:** Chrome/Android umumnya mengalokasikan persentase besar dari ruang disk kosong (hingga puluhan persen per origin). Safari/iOS menerapkan kuota yang lebih ketat dan berpotensi menghapus data origin yang lama tidak dibuka kecuali PWA dipasang ke Home Screen atau browser mengizinkan `navigator.storage.persist()`.
- **Monitoring Kuota:** Aplikasi menampilkan perkiraan pemakaian melalui `navigator.storage.estimate()` (jika didukung), menyediakan tombol permintaan `navigator.storage.persist()` beserta status jujur jika ditolak/tidak didukung, serta memunculkan peringatan saat ruang tersisa menipis atau `QuotaExceededError` terjadi tanpa menghapus foto yang baru dipotret.
