const { getSql, hitLogin, unhit, clearHits, cleanThrottle } = require('./_lib/db');
const { verifyPassword, verifyDummy } = require('./_lib/password');
const { startSession } = require('./_lib/session');
const { send, fail, readJson, guard, clientIp } = require('./_lib/http');
const { logEvent } = require('./_lib/activitylog');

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
  if (!guard(req, res, ['GET', 'POST'])) return;
  try {
    // Dipanggil aplikasi saat layar login dibuka: membangunkan server dan database, supaya tombol Masuk langsung cepat.
    if (req.method === 'GET') { await getSql()`SELECT 1`; return send(res, 200, { ok: true }); }
    const body = await readJson(req);
    const username = String((body && body.username) || '').trim().toLowerCase();
    const password = String((body && body.password) || '');
    if (!username || !password || username.length > 64 || password.length > 200) {
      return fail(res, 400, 'bad-request', 'Isi username dan password');
    }

    // Hitung dulu, baru periksa password. Berlaku sama untuk username yang ada maupun tidak.
    const ip = clientIp(req);
    const kIp = ['ip', ip], kPair = ['pair', ip, username], kUser = ['user', username];
    const hits = await hitLogin(kIp, kPair, kUser, username, WINDOW_MINUTES, MAX_PER_IP, MAX_PER_IP_USER);
    const pairHits = hits.pair, userHits = hits.user, user = hits.account;
    if (hits.ip > MAX_PER_IP || pairHits > MAX_PER_IP_USER || userHits > MAX_PER_USER) return tooMany(res);

    const ok = user ? await verifyPassword(password, user.password_hash) : await verifyDummy(password);
    const limitReached = pairHits >= MAX_PER_IP_USER || userHits >= MAX_PER_USER;

    if (ok && user.locked) {              // dinonaktifkan akun utama; hanya diberi tahu kalau password-nya benar
      return fail(res, 403, 'account-disabled', 'Akun ini dinonaktifkan. Hubungi yang memberi Anda kode undangan.');
    }
    if (!ok) {
      if (user) {
        await logEvent(req, { userId: user.id, username: user.username, kind: limitReached ? 'terkunci' : 'login_gagal',
                              note: limitReached ? 'Percobaan diblokir ' + WINDOW_MINUTES + ' menit' : null });
      }
      if (limitReached) return tooMany(res);
      return fail(res, 401, 'invalid-credentials', 'Username atau password salah');
    }

    await Promise.all([                    // tidak saling menunggu: dikerjakan bersamaan
      clearHits(kPair), unhit(kIp), unhit(kUser),
      getSql()`UPDATE app_users SET failed_attempts = 0, locked_until = NULL WHERE id = ${user.id}`,
      logEvent(req, { userId: user.id, username: user.username, kind: 'login' }),
      cleanThrottle()
    ]);
    startSession(req, res, user);
    return send(res, 200, { user: { id: user.id, username: user.username } });
  } catch (e) {
    console.error('login error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
