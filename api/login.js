const { getSql, hit, unhit, clearHits } = require('./lib/db');
const { verifyPassword, verifyDummy } = require('./lib/password');
const { startSession } = require('./lib/session');
const { send, fail, readJson, guard, clientIp } = require('./lib/http');
const { logEvent } = require('./lib/activitylog');

// Batas percobaan per 15 menit. Dibuat bertingkat supaya penyerang tidak bisa mengunci akun Anda
// hanya dengan 5 kali salah password dari komputernya sendiri.
const WINDOW_MINUTES = 15;
const MAX_PER_IP = 30;            // dari satu IP, akun apa pun
const MAX_PER_IP_USER = 5;        // dari satu IP ke satu akun
const MAX_PER_USER = 50;          // gabungan semua IP ke satu akun (serangan tersebar)

const tooMany = (res) => {
  res.setHeader('Retry-After', String(WINDOW_MINUTES * 60));
  return fail(res, 429, 'too-many-requests', 'Terlalu banyak percobaan, coba lagi nanti');
};

module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  try {
    const body = await readJson(req);
    const username = String((body && body.username) || '').trim().toLowerCase();
    const password = String((body && body.password) || '');
    if (!username || !password || username.length > 64 || password.length > 200) {
      return fail(res, 400, 'bad-request', 'Isi username dan password');
    }

    // Hitung dulu, baru periksa password. Berlaku sama untuk username yang ada maupun tidak.
    const ip = clientIp(req);
    const kIp = ['ip', ip], kPair = ['pair', ip, username], kUser = ['user', username];
    if (await hit(kIp, WINDOW_MINUTES) > MAX_PER_IP) return tooMany(res);
    const pairHits = await hit(kPair, WINDOW_MINUTES);
    if (pairHits > MAX_PER_IP_USER) return tooMany(res);
    const userHits = await hit(kUser, WINDOW_MINUTES);
    if (userHits > MAX_PER_USER) return tooMany(res);

    const sql = getSql();
    const rows = await sql`
      SELECT id, username, password_hash, token_version,
             (locked_until IS NOT NULL AND locked_until > now()) AS locked
      FROM app_users WHERE username = ${username}`;
    const user = rows[0];

    const ok = user ? await verifyPassword(password, user.password_hash) : await verifyDummy(password);
    const limitReached = pairHits >= MAX_PER_IP_USER || userHits >= MAX_PER_USER;

    if (!ok || user.locked) {             // locked_until: kunci manual oleh admin
      if (user) {
        await logEvent(req, { userId: user.id, username: user.username, kind: limitReached ? 'terkunci' : 'login_gagal',
                              note: limitReached ? 'Percobaan diblokir ' + WINDOW_MINUTES + ' menit' : null });
      }
      if (limitReached) return tooMany(res);
      return fail(res, 401, 'invalid-credentials', 'Username atau password salah');
    }

    await clearHits(kPair);
    await unhit(kIp);
    await unhit(kUser);
    await sql`UPDATE app_users SET failed_attempts = 0, locked_until = NULL WHERE id = ${user.id}`;
    startSession(req, res, user);
    await logEvent(req, { userId: user.id, username: user.username, kind: 'login' });
    return send(res, 200, { user: { id: user.id, username: user.username } });
  } catch (e) {
    console.error('login error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
