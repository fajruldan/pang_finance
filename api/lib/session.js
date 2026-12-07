// Sesi = cookie bertanda tangan HMAC (HttpOnly, SameSite=Lax). Tidak ada data sensitif di dalamnya.
const crypto = require('crypto');
const { getSql } = require('./db');
const { fail } = require('./http');

const COOKIE = 'xdape_sess';
const TTL_SECONDS = 60 * 60 * 24 * 30; // 30 hari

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
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const a = Buffer.from(sig), b = Buffer.from(hmac(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let p;
  try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!p || !p.uid || !p.exp || p.exp < Math.floor(Date.now() / 1000)) return null;
  return p;
}

function getCookie(req, name) {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function isSecure(req) {
  return String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' || process.env.VERCEL === '1';
}

function cookieString(req, value, maxAge) {
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` + (isSecure(req) ? '; Secure' : '');
}

function startSession(req, res, user) {
  const token = sign({ uid: user.id, tv: user.token_version, exp: Math.floor(Date.now() / 1000) + TTL_SECONDS });
  res.setHeader('Set-Cookie', cookieString(req, token, TTL_SECONDS));
}

function endSession(req, res) {
  res.setHeader('Set-Cookie', cookieString(req, '', 0));
}

// Ambil user dari sesi. Kalau tidak valid: kirim 401 dan kembalikan null.
async function requireUser(req, res) {
  const payload = verify(getCookie(req, COOKIE));
  if (!payload) { fail(res, 401, 'unauthenticated', 'Belum login'); return null; }
  const sql = getSql();
  const rows = await sql`SELECT id, username, doc, token_version, password_hash FROM app_users WHERE id = ${payload.uid}`;
  const u = rows[0];
  if (!u || u.token_version !== payload.tv) {
    endSession(req, res);
    fail(res, 401, 'unauthenticated', 'Sesi sudah tidak berlaku');
    return null;
  }
  return u;
}

// Ambil id dari cookie sesi TANPA query database (untuk mencatat logout)
function peekSession(req) {
  const p = verify(getCookie(req, COOKIE));
  return p ? { id: p.uid } : null;
}

module.exports = { startSession, endSession, requireUser, peekSession };
