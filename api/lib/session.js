// Sesi = cookie bertanda tangan HMAC (HttpOnly, SameSite=Strict). Tidak ada data sensitif di dalamnya.
const crypto = require('crypto');
const { getSql, withTables, once } = require('./db');
const { fail } = require('./http');

const COOKIE = 'xdape_sess';
const TTL_SECONDS = 60 * 60 * 24 * 7;           // logout otomatis setelah 7 hari tidak dipakai (samakan dengan IDLE_MS di auth.js)
const OLD_TTL_SECONDS = 60 * 60 * 24 * 30;      // cookie yang dibuat sebelum aturan 7 hari
const MAX_SECONDS = 60 * 60 * 24 * 90;          // wajib login ulang setelah 90 hari
const nowSec = () => Math.floor(Date.now() / 1000);

// Sesi yang sudah logout disimpan di sini, sehingga cookie curian tidak bisa dipakai lagi.
let _ready = null;
function ensureRevoked(sql) {
  if (!_ready) {
    _ready = (async () => {
      await sql`CREATE TABLE IF NOT EXISTS revoked_sessions (sid TEXT PRIMARY KEY, expires_at TIMESTAMPTZ NOT NULL)`;
    })().catch((e) => { _ready = null; throw e; });
  }
  return _ready;
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET belum diatur (minimal 32 karakter)');
  return s;
}

const hmac = (body) => crypto.createHmac('sha256', secret()).update(body).digest('base64url');

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return body + '.' + hmac(body);
}

function verify(token) {
  if (!token || typeof token !== 'string') return null;
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return null;
  const a = Buffer.from(sig), b = Buffer.from(hmac(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let p;
  try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!p || !p.uid || !p.exp || !p.sid || !p.iat || p.exp < nowSec() || p.iat + MAX_SECONDS < nowSec()) return null;
  // la = terakhir dipakai. Cookie lama belum punya la: dihitung dari masa berlakunya, supaya aturan 7 hari langsung berlaku.
  if ((p.la || p.exp - OLD_TTL_SECONDS) + TTL_SECONDS < nowSec()) return null;
  return p;
}

function getCookie(req, name) {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { return null; }
    }
  }
  return null;
}

function isSecure(req) {
  return String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' || process.env.VERCEL === '1';
}

function cookieString(req, value, maxAge) {
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}` + (isSecure(req) ? '; Secure' : '');
}

// prev = isi sesi lama: perpanjangan memakai sid & waktu login yang sama
function startSession(req, res, user, prev) {
  const iat = prev ? prev.iat : nowSec();
  const sid = prev ? prev.sid : crypto.randomBytes(18).toString('base64url');
  const exp = Math.min(nowSec() + TTL_SECONDS, iat + MAX_SECONDS);
  const token = sign({ uid: user.id, tv: user.token_version, sid, iat, la: nowSec(), exp });
  res.setHeader('Set-Cookie', cookieString(req, token, exp - nowSec()));
}

async function revokeSession(req) {
  const p = verify(getCookie(req, COOKIE));
  if (!p) return;
  const sql = getSql();
  await withTables(() => ensureRevoked(sql), () => sql`
    INSERT INTO revoked_sessions (sid, expires_at) VALUES (${p.sid}, to_timestamp(${p.iat + MAX_SECONDS}))
    ON CONFLICT (sid) DO NOTHING`);
}

function endSession(req, res) {
  res.setHeader('Set-Cookie', cookieString(req, '', 0));
}

// Ambil user dari sesi. Kalau tidak valid: kirim 401 dan kembalikan null.
async function requireUser(req, res) {
  const payload = verify(getCookie(req, COOKIE));
  if (!payload) { fail(res, 401, 'unauthenticated', 'Belum login'); return null; }
  const sql = getSql();
  // akun dan daftar sesi yang sudah logout diperiksa dalam satu perjalanan ke database
  const [rows] = await Promise.all([
    withTables(() => ensureRevoked(sql), () => sql`
      SELECT id, username, doc, token_version, password_hash,
             EXISTS (SELECT 1 FROM revoked_sessions r WHERE r.sid = ${payload.sid}) AS gone
      FROM app_users WHERE id = ${payload.uid}`),
    once('sesi', () => sql`DELETE FROM revoked_sessions WHERE expires_at < now()`)
  ]);
  const u = rows[0];
  if (!u || u.gone || u.token_version !== payload.tv) {
    endSession(req, res);
    fail(res, 401, 'unauthenticated', 'Sesi sudah tidak berlaku');
    return null;
  }
  u.sess = payload;
  return u;
}

// Ambil id dari cookie sesi TANPA query database (untuk mencatat logout)
function peekSession(req) {
  const p = verify(getCookie(req, COOKIE));
  return p ? { id: p.uid } : null;
}

module.exports = { startSession, endSession, requireUser, peekSession, revokeSession };
