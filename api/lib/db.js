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

// Tabel hampir selalu sudah ada, jadi langsung dipakai tanpa memeriksanya dulu di tiap server yang baru bangun.
// Kalau ternyata belum ada (pasang baru), dibuat dengan ensure() lalu dicoba sekali lagi.
// 42P01 = tabel belum ada, 42703 = kolom baru belum ada, 40P01 = dua permintaan saling menunggu.
async function withTables(ensure, run) {
  try { return await run(); }
  catch (e) {
    if (!e || (e.code !== '42P01' && e.code !== '42703' && e.code !== '40P01')) throw e;
    if (e.code !== '40P01') await ensure();
    return run();
  }
}
// Bersih-bersih data kedaluwarsa: sekali per server, bersamaan dengan pekerjaan lain, tidak pernah menggagalkannya.
const _done = new Set();
async function once(name, job) {
  if (_done.has(name)) return;
  _done.add(name);
  try { await job(); } catch (e) { if (!e || e.code !== '42P01') console.error('bersih-bersih ' + name + ':', e && e.message); }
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
    })().catch((e) => { _throttleReady = null; throw e; });
  }
  return _throttleReady;
}
const throttleKey = (parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');

// Tambah satu percobaan, kembalikan jumlah percobaan dalam jendela waktu berjalan.
async function hit(parts, minutes) {
  const sql = getSql();
  const rows = await withTables(() => ensureThrottle(sql), () => sql`
    INSERT INTO auth_throttle (key, hits, reset_at)
    VALUES (${throttleKey(parts)}, 1, now() + make_interval(mins => ${minutes}))
    ON CONFLICT (key) DO UPDATE SET
      hits     = CASE WHEN auth_throttle.reset_at <= now() THEN 1 ELSE auth_throttle.hits + 1 END,
      reset_at = CASE WHEN auth_throttle.reset_at <= now() THEN EXCLUDED.reset_at ELSE auth_throttle.reset_at END
    RETURNING hits`);
  return Number(rows[0].hits);
}
// Untuk login: tiga hitungan (IP, IP + akun, akun) dan pencarian akun dalam SATU perjalanan ke database.
// Bertingkat seperti semula: kalau IP sudah melewati batas, hitungan berikutnya tidak ikut naik, jadi satu penyerang
// tidak bisa mengunci akun orang lain.
async function hitLogin(kIp, kPair, kUser, username, minutes, maxIp, maxPair) {
  const sql = getSql();
  const rows = await withTables(() => ensureThrottle(sql), () => sql`
    WITH a AS (
      INSERT INTO auth_throttle AS t (key, hits, reset_at)
      VALUES (${throttleKey(kIp)}::text, 1, now() + make_interval(mins => ${minutes}::int))
      ON CONFLICT (key) DO UPDATE SET
        hits     = CASE WHEN t.reset_at <= now() THEN 1 ELSE t.hits + 1 END,
        reset_at = CASE WHEN t.reset_at <= now() THEN EXCLUDED.reset_at ELSE t.reset_at END
      RETURNING hits
    ), b AS (
      INSERT INTO auth_throttle AS t (key, hits, reset_at)
      SELECT ${throttleKey(kPair)}::text, 1, now() + make_interval(mins => ${minutes}::int) FROM a WHERE a.hits <= ${maxIp}::int
      ON CONFLICT (key) DO UPDATE SET
        hits     = CASE WHEN t.reset_at <= now() THEN 1 ELSE t.hits + 1 END,
        reset_at = CASE WHEN t.reset_at <= now() THEN EXCLUDED.reset_at ELSE t.reset_at END
      RETURNING hits
    ), c AS (
      INSERT INTO auth_throttle AS t (key, hits, reset_at)
      SELECT ${throttleKey(kUser)}::text, 1, now() + make_interval(mins => ${minutes}::int) FROM b WHERE b.hits <= ${maxPair}::int
      ON CONFLICT (key) DO UPDATE SET
        hits     = CASE WHEN t.reset_at <= now() THEN 1 ELSE t.hits + 1 END,
        reset_at = CASE WHEN t.reset_at <= now() THEN EXCLUDED.reset_at ELSE t.reset_at END
      RETURNING hits
    )
    SELECT (SELECT hits FROM a) AS ip_hits, (SELECT hits FROM b) AS pair_hits, (SELECT hits FROM c) AS user_hits,
           u.id, u.username, u.password_hash, u.token_version,
           (u.locked_until IS NOT NULL AND u.locked_until > now()) AS locked
    FROM (VALUES (1)) AS satu(x) LEFT JOIN app_users u ON u.username = ${username}`);
  const r = rows[0];
  return { ip: Number(r.ip_hits), pair: Number(r.pair_hits), user: Number(r.user_hits), account: r.id == null ? null : r };
}
const cleanThrottle = () => once('percobaan', () => getSql()`DELETE FROM auth_throttle WHERE reset_at < now()`);
// percobaan yang ternyata benar tidak ikut dihitung
async function unhit(parts) {
  await getSql()`UPDATE auth_throttle SET hits = GREATEST(hits - 1, 0) WHERE key = ${throttleKey(parts)}`;
}
async function clearHits(parts) {
  await getSql()`DELETE FROM auth_throttle WHERE key = ${throttleKey(parts)}`;
}

module.exports = { getSql, hit, hitLogin, unhit, clearHits, cleanThrottle, withTables, once };
