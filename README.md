# Khazna (خزنة)

Aplikasi web pencatat pengeluaran pribadi berbasis foto, mobile-first, dapat dipasang sebagai PWA, mengutamakan penyimpanan lokal (IndexedDB), serta mendukung Share Card PNG (1080x1920) dan Spending Wrapped MP4.

## Fitur Utama
- **Alur Cepat Foto ke Catatan:** Tombol kamera di tengah bottom navigation membuka kamera belakang (dengan fallback kamera sistem/galeri), preview Ulangi/Lanjut, lalu input nama barang, harga Rupiah, dan catatan opsional.
- **Penyimpanan Lokal Terpisah:** Data teks dan nominal tersimpan di IndexedDB (`khazna_db` via Dexie.js), terpisah dari Blob foto utama (maks 2048 px WebP/JPEG) dan thumbnail (maks 480 px).
- **Backup & Restore ZIP Lokal:** Ekspor dan impor seluruh profil, transaksi, dan foto ke satu file ZIP lewat `fflate` tanpa server cloud.
- **Rekap Keuangan Indonesia:** Penghitungan batas hari/bulan memakai timezone `Asia/Jakarta` (7 hari terakhir dan bulanan).
- **Share Card & Khazna Wrapped:** Dua template Neo-Brutalism 1080x1920 PNG dan preview cerita Wrapped dengan ekspor MP4 H.264 (`WebCodecs` + `mp4-muxer`) atau fallback WebM / Paket Story PNG ZIP.

## Menjalankan Secara Lokal

```bash
pnpm install
pnpm dev
```

## Pengujian & Build

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

## Dokumentasi
- [DESIGN.md](./DESIGN.md)
- [docs/TECHNICAL_ARCHITECTURE.md](./docs/TECHNICAL_ARCHITECTURE.md)
- [docs/DATA_STORAGE_AND_LIMITATIONS.md](./docs/DATA_STORAGE_AND_LIMITATIONS.md)
- [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)
- [docs/TEST_PLAN.md](./docs/TEST_PLAN.md)
- [docs/KNOWN_LIMITATIONS.md](./docs/KNOWN_LIMITATIONS.md)
