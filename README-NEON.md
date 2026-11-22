# Login x-dape lewat Neon (tanpa Firebase)

Browser tidak boleh terhubung langsung ke Neon: connection string-nya berisi password database,
dan siapa pun bisa membacanya dari JavaScript. Karena itu alurnya:

    browser  →  /api/* (server kecil di Vercel)  →  Neon Postgres

Connection string hanya ada di server (environment variable), tidak pernah dikirim ke browser.

## Isi folder
    api/            endpoint: login, me, logout, change-password, user-doc
    api/_lib/       koneksi db, hash password (scrypt), sesi (cookie HttpOnly)
    scripts/        create-user.cjs  → buat / ubah akun
    schema.sql      tabel app_users (dibuat otomatis oleh create-user.cjs)
    package.json    satu dependency: @neondatabase/serverless

Taruh semuanya di folder yang sama dengan index.html dan app.js (root proyek Vercel).

## Langkah
1. **Neon** → proyek → tombol **Connect** → salin connection string (pilih yang *pooled*).
2. **Vercel** → Project → Settings → Environment Variables, tambahkan:
   - `DATABASE_URL`  = connection string tadi
   - `SESSION_SECRET` = teks acak ≥ 32 karakter (`openssl rand -base64 48`)
   lalu **Redeploy**.
3. **Buat akun** dari komputer (Node 18+), di folder proyek:

       npm install

   macOS/Linux:

       DATABASE_URL="postgresql://..." node scripts/create-user.cjs --username dape --password "PASSWORD-BARU" --id UID_FIREBASE

   Windows PowerShell:

       $env:DATABASE_URL="postgresql://..."
       node scripts/create-user.cjs --username dape --password "PASSWORD-BARU" --id UID_FIREBASE

   - `--id` (opsional) = *User UID* akun lama di Firebase Console → Authentication → Users.
     Dengan ID yang sama, data lokal di HP/laptop langsung terbaca. Tanpa `--id`, app menyalin
     data lokal lama ke akun baru secara otomatis saat login pertama (jika hanya ada satu akun lama di perangkat itu).
   - `--gas-url "https://script.google.com/..."` (opsional) = URL Google Apps Script. Kalau tidak diisi,
     URL yang tersimpan di perangkat ikut tersimpan ke database saat login pertama.
   - Ganti password / buat ulang: tambahkan `--update`.
4. Buka situs, login dengan akun tadi.

## Keamanan yang sudah ada
- Password disimpan sebagai hash scrypt (bukan teks asli).
- Sesi = cookie HttpOnly + SameSite=Lax, berlaku 30 hari, diperpanjang tiap app dibuka.
- 5x salah password → akun dikunci 15 menit.
- Ganti password → sesi di perangkat lain otomatis keluar.
- Tidak ada pendaftaran publik: akun hanya bisa dibuat lewat script di atas.

## Catatan
- Password lama di Firebase tidak bisa dipindahkan (Firebase tidak mengizinkan), jadi password diatur ulang di langkah 3.
- Paket gratis Neon "tidur" saat tidak dipakai; login pertama setelah lama diam bisa terasa ±1 detik lebih lambat.
- Kalau connection string pernah terlihat orang lain / terkirim di chat, reset password database di Neon.
