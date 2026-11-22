-- x-dape: tabel akun. Jalankan sekali di Neon (SQL Editor), atau otomatis lewat scripts/create-user.cjs
CREATE TABLE IF NOT EXISTS app_users (
  id              text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  username        text NOT NULL UNIQUE,              -- selalu huruf kecil
  password_hash   text NOT NULL,                     -- scrypt, bukan password asli
  doc             jsonb NOT NULL DEFAULT '{}'::jsonb, -- data per-user, mis. {"gasUrl": "..."}
  token_version   integer NOT NULL DEFAULT 0,        -- naik saat ganti password -> sesi lama tidak berlaku
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
