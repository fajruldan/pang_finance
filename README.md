# x-dape, pencatat keuangan

- Web dan API (`api/`) berjalan di Vercel, data di Neon. Aplikasi Android ada di `app/`.
- Env Vercel: `DATABASE_URL`, `SESSION_SECRET` (minimal 32 karakter), dan `ADMIN_USERNAME` (hanya perlu kalau tombol Daftar Akun tidak muncul).
- Akun baru dibuat lewat kode undangan, paling banyak 50 orang. Kodenya ada di menu **Daftar Akun** milik akun utama.
- File bantu server ada di `api/_lib`. Garis bawahnya penting: tanpa itu setiap file dihitung sebagai satu fungsi, padahal paket gratis Vercel dibatasi 12.

## Versi Flutter (percobaan)

Folder `flutter/` berisi aplikasi yang sama untuk iPhone dan Android dari satu kode. Hitungan, PDF, dan Excel-nya diuji harus sama dengan aplikasi Android di `app/`, dan sinkronnya diuji dengan `api/` yang asli. Folder `ios/` dan `android/` dibuat oleh `flutter/siapkan.sh`. Hasil build ada di Releases dengan tag `flutter`.
