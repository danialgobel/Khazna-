# Rencana Update Berikutnya (v1.3.0)

Catatan prioritas dari Bel untuk dikerjakan pada sesi berikutnya:

1. **Realtime PWA Auto-Update Tanpa Pasang Ulang**
   - Pastikan Service Worker langsung mengecek update baru tiap kali app dibuka / kembali aktif (`visibilitychange` / `focus`), memanggil `skipWaiting()` + reload halus atau prompt 1-tap saat versi baru siap, sehingga pengguna HP/PWA tidak pernah terjebak di cache versi lama.

2. **Dismiss Otomatis Smart Banner Wrapped di Beranda**
   - Banner `"Wrapped Bulanan Siap"` dan `"Rekap 7 Hari Terakhir Siap"` di `HomePage.tsx` harus menandai periode terkait sebagai sudah dilihat (`localStorage` per `monthKey` / `weekKey`) saat ditekan, sehingga tidak terus muncul lagi ketika pengguna kembali ke Beranda.

3. **Jaminan Keutuhan Data Pengguna Antar-Update**
   - Pastikan setiap update versi menjaga skema IndexedDB (`Dexie`) tetap kompatibel mundur (selalu memakai `.version(n).upgrade(...)` jika ada perubahan kolom/tabel, tidak pernah mereset database saat update, dan menjaga migrasi `localStorage` tetap aman).
