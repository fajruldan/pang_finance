const crypto = require('crypto');
const { hit, cleanThrottle } = require('./_lib/db');
const { hashPassword } = require('./_lib/password');
const { startSession } = require('./_lib/session');
const { send, fail, readJson, guard, clientIp } = require('./_lib/http');
const { logEvent } = require('./_lib/activitylog');
const { USERNAME_RULE, cleanCode, settings, createAccount } = require('./_lib/signup');

// Satu Wi-Fi bisa dipakai puluhan orang yang mendaftar bersamaan, jadi batas totalnya longgar.
// Yang ketat adalah kode yang salah.
const WINDOW_MINUTES = 60, MAX_PER_IP = 150, MAX_WRONG = 15;

const digest = (s) => crypto.createHash('sha256').update(s).digest();
const same = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));
const tooMany = (res) => {
  res.setHeader('Retry-After', String(WINDOW_MINUTES * 60));
  return fail(res, 429, 'too-many-requests', 'Terlalu banyak percobaan, coba lagi 1 jam lagi');
};

// Daftar akun baru: { code, username, password } -> langsung masuk
module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  try {
    const body = (await readJson(req)) || {};
    const code = cleanCode(body.code);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!code) return fail(res, 400, 'bad-request', 'Isi kode undangan');
    if (!USERNAME_RULE.test(username)) return fail(res, 400, 'invalid-username', 'Username 3–32 karakter: huruf kecil, angka, titik, strip, atau garis bawah');
    if (password.length < 10) return fail(res, 400, 'weak-password', 'Password minimal 10 karakter');
    if (password.length > 200) return fail(res, 400, 'bad-request', 'Password terlalu panjang');
    if (password.toLowerCase() === username) return fail(res, 400, 'weak-password', 'Password tidak boleh sama dengan username');

    const ip = clientIp(req);
    if (await hit(['daftar', ip], WINDOW_MINUTES) > MAX_PER_IP) return tooMany(res);
    const s = await settings(false);
    if (!s || !same(code, s.code)) {
      if (await hit(['kode-salah', ip], WINDOW_MINUTES) > MAX_WRONG) return tooMany(res);
      return fail(res, 403, 'wrong-code', 'Kode undangan salah');
    }
    if (!s.open) return fail(res, 403, 'signup-closed', 'Pendaftaran sedang ditutup');
    if (s.used >= s.max) return fail(res, 403, 'signup-full', 'Kuota pendaftaran sudah penuh');

    let user;
    try { user = await createAccount({ code: s.code, username, hash: await hashPassword(password) }); }
    catch (e) {
      if (e && (e.code === '23505' || /duplicate key|unique/i.test(String(e.message)))) return fail(res, 409, 'username-taken', 'Username sudah dipakai');
      throw e;
    }
    if (!user) return fail(res, 403, 'signup-full', 'Kuota pendaftaran sudah penuh');
    await Promise.all([logEvent(req, { userId: user.id, username: user.username, kind: 'login', note: 'Akun baru dibuat' }), cleanThrottle()]);
    startSession(req, res, user);
    return send(res, 200, { user: { id: user.id, username: user.username } });
  } catch (e) {
    console.error('register error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
