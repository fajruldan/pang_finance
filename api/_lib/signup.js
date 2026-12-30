// Pendaftaran dengan kode undangan. Satu kode untuk semua orang, dengan batas jumlah akun.
//   app_admins       akun utama: satu-satunya yang boleh melihat daftar akun dan mengatur kode
//   signup_settings  satu baris: kode, batas, sudah terpakai, dibuka / ditutup
//   signups          siapa yang mendaftar lewat kode, dan kapan
const crypto = require('crypto');
const { getSql, withTables } = require('./db');

const MAX_ACCOUNTS = 50;
// 3-32 karakter: huruf kecil, angka, titik, strip, garis bawah. Tidak boleh '@'.
const USERNAME_RULE = /^[a-z0-9][a-z0-9._-]{2,31}$/;

// tanpa 0/O, 1/I/L: tidak tertukar saat dibaca atau diketik ulang. 31^8 kemungkinan.
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function pick(n) { let s = ''; for (let i = 0; i < n; i++) s += ABC[crypto.randomInt(ABC.length)]; return s; }
const newCode = () => pick(4) + '-' + pick(4);
const newPassword = () => pick(4) + '-' + pick(4) + '-' + pick(4);
// "abcd efgh", "ABCDEFGH", "abcd-efgh" dianggap sama
function cleanCode(v) {
  const s = String(v == null ? '' : v).toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 20);
  return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : s;
}

let _ready = null;
function ensureSignup(sql) {
  if (!_ready) {
    _ready = (async () => {
      // Dibuat sekali, dalam satu perintah: kalau saat itu baru ada SATU akun, akun itulah akun utamanya.
      // Kalau sudah lebih dari satu, tidak ditebak: isi ADMIN_USERNAME di Vercel (lihat isAdmin).
      await sql`CREATE TABLE IF NOT EXISTS app_admins AS
        SELECT id::text AS user_id FROM app_users WHERE (SELECT count(*) FROM app_users) = 1`;
      await sql`CREATE TABLE IF NOT EXISTS signups (user_id TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
      await sql`CREATE TABLE IF NOT EXISTS signup_settings (
        id           INTEGER PRIMARY KEY CHECK (id = 1),
        code         TEXT    NOT NULL,
        max_accounts INTEGER NOT NULL,
        used         INTEGER NOT NULL DEFAULT 0,
        open         BOOLEAN NOT NULL DEFAULT true
      )`;
      try { await sql`CREATE UNIQUE INDEX IF NOT EXISTS app_users_username_satu ON app_users (username)`; }
      catch (e) { console.error('index username:', e && e.message); }
    })().catch((e) => { _ready = null; throw e; });
  }
  return _ready;
}
const withSignup = (sql, run) => withTables(() => ensureSignup(sql), run);

async function isAdmin(user) {
  const sql = getSql(), id = String(user.id);
  const rows = await withSignup(sql, () => sql`SELECT user_id FROM app_admins`);
  if (rows.length) return rows.some((r) => r.user_id === id);
  const name = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  if (!name || name !== user.username) return false;
  // Selama belum ada akun utama, kode undangan juga belum ada, jadi nama ini tidak mungkin milik pendaftar baru.
  await sql`INSERT INTO app_admins (user_id) SELECT ${id}::text WHERE NOT EXISTS (SELECT 1 FROM app_admins)`;
  return true;
}

// Pengaturan pendaftaran. Kode pertama baru dibuat saat akun utama membuka halamannya.
async function settings(create) {
  const sql = getSql();
  const read = () => sql`SELECT code, max_accounts, used, open FROM signup_settings WHERE id = 1`;
  let rows = await withSignup(sql, read);
  if (!rows.length && create) {
    await sql`INSERT INTO signup_settings (id, code, max_accounts) VALUES (1, ${newCode()}, ${MAX_ACCOUNTS}::int) ON CONFLICT (id) DO NOTHING`;
    rows = await read();
  }
  const r = rows[0];
  return r ? { code: r.code, max: Number(r.max_accounts), used: Number(r.used), open: r.open } : null;
}

// Tabel akun dibuat di luar aplikasi ini, jadi kolom wajib yang tidak punya isi bawaan dibaca dari database.
let _cols = null;
async function accountColumns(sql) {
  if (_cols) return _cols;
  const rows = await sql`
    SELECT column_name AS name, data_type AS type, is_nullable = 'NO' AS need,
           (column_default IS NOT NULL OR is_identity = 'YES' OR is_generated <> 'NEVER') AS filled
    FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'app_users'`;
  _cols = rows;
  return rows;
}

// Membuat akun dan mengambil satu jatah dalam SATU perintah: pendaftaran yang bersamaan tidak bisa melewati batas,
// dan kalau username ternyata sudah dipakai, jatahnya tidak ikut berkurang. null = jatah habis / kode berubah / ditutup.
async function createAccount({ code, username, hash }) {
  const sql = getSql();
  const have = await accountColumns(sql);
  const cols = [], vals = [], args = [code];
  const add = (name, v, cast) => { args.push(v); cols.push('"' + name.replace(/"/g, '""') + '"'); vals.push('$' + args.length + (cast || '')); };
  add('username', username);
  add('password_hash', hash);
  for (const c of have) {
    if (c.name === 'username' || c.name === 'password_hash') continue;
    if (c.name === 'doc') { add('doc', '{}', '::jsonb'); continue; }                // doc || {...} butuh isi awal
    if (c.name === 'token_version') { add('token_version', 1, '::int'); continue; }
    if (!c.need || c.filled) continue;
    if (c.name === 'id') add('id', crypto.randomUUID(), c.type === 'uuid' ? '::uuid' : '::text');
    else if (/^(integer|bigint|smallint|numeric)$/.test(c.type)) add(c.name, 0, '::int');
    else if (/^timestamp|^date$/.test(c.type)) add(c.name, new Date().toISOString(), '::timestamptz');
    else if (c.type === 'boolean') add(c.name, false, '::boolean');
    else if (/^json/.test(c.type)) add(c.name, '{}', '::' + c.type);
    else add(c.name, c.name === 'name' || c.name === 'email' ? username : '', '::text');
  }
  const rows = await sql.query(`
    WITH jatah AS (
      UPDATE signup_settings SET used = used + 1
      WHERE id = 1 AND open AND used < max_accounts AND code = $1 RETURNING id
    ), akun AS (
      INSERT INTO app_users (${cols.join(', ')}) SELECT ${vals.join(', ')} FROM jatah RETURNING id, username, token_version
    ), catat AS (
      INSERT INTO signups (user_id) SELECT id::text FROM akun
    )
    SELECT id, username, token_version FROM akun`, args);
  return rows[0] || null;
}

// Menghapus akun beserta semua datanya. Semua berhasil, atau tidak ada yang berubah.
async function deleteAccount(id) {
  const sql = getSql(), uid = String(id);
  const t = (await sql`SELECT to_regclass('transactions') IS NOT NULL AS tx, to_regclass('user_state') IS NOT NULL AS st,
                              to_regclass('user_photo') IS NOT NULL AS ph, to_regclass('activity_log') IS NOT NULL AS lg,
                              to_regclass('signups') IS NOT NULL AS su`)[0];
  const jobs = [];
  if (t.tx) jobs.push(sql`DELETE FROM transactions WHERE user_id = ${uid}`);
  if (t.st) jobs.push(sql`DELETE FROM user_state WHERE user_id = ${uid}`);
  if (t.ph) jobs.push(sql`DELETE FROM user_photo WHERE user_id = ${uid}`);
  if (t.lg) jobs.push(sql`DELETE FROM activity_log WHERE user_id = ${uid}`);
  if (t.su) jobs.push(sql`
    WITH d AS (DELETE FROM signups WHERE user_id = ${uid} RETURNING 1)
    UPDATE signup_settings SET used = GREATEST(used - 1, 0) WHERE id = 1 AND EXISTS (SELECT 1 FROM d)`);
  jobs.push(sql`DELETE FROM app_users WHERE id::text = ${uid}`);
  await sql.transaction(jobs);
}

module.exports = { USERNAME_RULE, MAX_ACCOUNTS, cleanCode, newCode, newPassword, withSignup, isAdmin, settings, createAccount, deleteAccount };
