# Keterbatasan yang Diketahui (Known Limitations)

Dokumen ini menjelaskan batasan teknis Khazna (خزنة) versi MVP agar pengguna dan pengembang memiliki ekspektasi yang jujur.

## 1. Penyimpanan Lokal & Tidak Ada Cloud Sync
- Semua data (profil lokal, transaksi, metadata, foto utama, dan thumbnail) hanya disimpan di **IndexedDB** pada browser dan perangkat tempat pencatatan dilakukan.
- Nama panggilan pada onboarding bukan sistem autentikasi atau akun login. Siapa pun yang memakai profil browser yang sama dapat melihat isi aplikasi.
- Tidak ada sinkronisasi antar perangkat pada MVP. Menghapus *Site Data*, *Clear Browser Data*, atau uninstall browser/PWA dapat menghapus transaksi jika pengguna belum membuat Backup ZIP.
- Pada iOS Safari, apabila origin jarang dibuka dan aplikasi tidak dipasang ke Home Screen, browser dapat menerapkan kebijakan pembersihan data (ITP/eviction). Memasang PWA ke Home Screen dan meminta *Persistent Storage* membantu mengurangi risiko, tetapi tidak menjamin data kebal selamanya jika memori HP penuh.

## 2. Pengolahan Foto
- Foto utama disimpan dalam format teroptimasi (maksimum sisi terpanjang 2048 px, WebP kualitas 0.88 atau fallback JPEG 0.90) bukan file kamera mentah bit-for-bit.
- Browser lama yang tidak mendukung encoding WebP lewat Canvas akan otomatis memakai JPEG.
- File gambar dengan format mentah kamera tertentu (misalnya RAW/DNG atau HEIC di desktop non-Safari) bergantung pada dukungan decoder browser masing-masing.

## 3. Ekspor Video Wrapped MP4
- Target utama adalah MP4 H.264/AVC `1080 x 1920` pada `30 FPS` melalui WebCodecs (`VideoEncoder`) + `mp4-muxer`.
- Tidak semua browser menyediakan encoder H.264 di WebCodecs atau konteks 2D `OffscreenCanvas` di dalam Worker:
  - Firefox desktop/mobile pada umumnya belum mendukung WebCodecs H.264 encode secara penuh.
  - Perangkat iOS Safari lama (< 16.4) atau ponsel Android kelas bawah dapat gagal di encoder hardware 1080p.
  - In-app browser (WhatsApp, Instagram, TikTok webview) sering membatasi akses WebCodecs maupun `navigator.canShare({ files })`.
- Apabila MP4 tidak didukung, Khazna tidak pernah memalsukan ekstensi `.webm` menjadi `.mp4`. Aplikasi menampilkan fallback jujur ke WebM (jika didukung) atau **Paket Gambar Story PNG 1080 x 1920** dalam arsip ZIP.
- Video Wrapped tidak menyertakan audio bawaan demi menjaga ukuran bundle, lisensi bebas hak cipta, dan stabilitas encoding di browser mobile.

## 4. Perizinan Kamera di Safari iOS
- Pada iOS Safari dan Web App yang dipasang ke Home Screen, sistem operasi iOS memperlakukan izin `getUserMedia` secara ketat per sesi apabila pengaturan situs masih berada pada pilihan **Tanyakan (Ask)**. Akibatnya dialog **"Izinkan mengakses kamera"** dapat muncul kembali saat aplikasi dibuka ulang dari kondisi tertutup.
- Pengguna iPhone dapat mengubahnya menjadi permanen melalui **Pengaturan iPhone -> Safari -> Kamera -> Izinkan** (atau mengetuk **Gunakan Galeri** untuk memilih foto langsung).

## 5. Batasan Pengujian Perangkat Fisik
- Pengujian otomatis dijalankan melalui browser desktop Chrome dengan viewport emulasi HP/tablet (`320x720` hingga `1280x800`) dan fixture gambar sintetis.
- Perangkat fisik iPhone (iOS Safari) dan ponsel Android belum dijalankan ulang secara langsung di lingkungan kerja lokal ini; pengguna dapat menguji deploy HTTPS di Vercel dan memeriksa laporan encoder di halaman **Setelan -> Laporan Kapabilitas Video Wrapped**.
