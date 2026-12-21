// Koneksi ke Neon. DATABASE_URL hanya ada di server (env Vercel), TIDAK PERNAH dikirim ke browser.
const crypto = require('crypto');
const { neon } = require('@neondatabase/serverless');

let _sql = null;
function getSql() {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL belum diatur');
    _sql = neon(url);
  }
  return _sql;
}

// Pembatas percobaan (anti brute force). Hitungan dinaikkan dalam SATU perintah SQL sebelum password
// diperiksa, jadi ratusan permintaan paralel tetap terhitung satu per satu.
let _throttleReady = null;
function ensureThrottle(sql) {
  if (!_throttleReady) {
    _throttleReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS auth_throttle (
          key      TEXT        PRIMARY KEY,
          hits     INTEGER     NOT NULL,
          reset_at TIMESTAMPTZ NOT NULL
        )`;
      await sql`DELETE FROM auth_throttle WHERE reset_at < now()`;
    })().catch((e) => { _throttleReady = null; throw e; });
  }
  return _throttleReady;
}
const throttleKey = (parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');

// Tambah satu percobaan, kembalikan jumlah percobaan dalam jendela waktu berjalan.
async function hit(parts, minutes) {
  const sql = getSql();
  await ensureThrottle(sql);
  const rows = await sql`
    INSERT INTO auth_throttle (key, hits, reset_at)
    VALUES (${throttleKey(parts)}, 1, now() + make_interval(mins => ${minutes}))
    ON CONFLICT (key) DO UPDATE SET
      hits     = CASE WHEN auth_throttle.reset_at <= now() THEN 1 ELSE auth_throttle.hits + 1 END,
      reset_at = CASE WHEN auth_throttle.reset_at <= now() THEN EXCLUDED.reset_at ELSE auth_throttle.reset_at END
    RETURNING hits`;
  return Number(rows[0].hits);
}
// percobaan yang ternyata benar tidak ikut dihitung
async function unhit(parts) {
  await getSql()`UPDATE auth_throttle SET hits = GREATEST(hits - 1, 0) WHERE key = ${throttleKey(parts)}`;
}
async function clearHits(parts) {
  await getSql()`DELETE FROM auth_throttle WHERE key = ${throttleKey(parts)}`;
}

module.exports = { getSql, hit, unhit, clearHits };
