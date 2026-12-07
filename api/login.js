const { getSql } = require('./lib/db');
const { verifyPassword, verifyDummy } = require('./lib/password');
const { startSession } = require('./lib/session');
const { send, fail, readJson, guard } = require('./lib/http');
const { logEvent } = require('./lib/activitylog');

const MAX_ATTEMPTS = 5;          // salah password berturut-turut
const LOCK_MINUTES = 15;         // lama dikunci

module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  try {
    const body = await readJson(req);
    const username = String((body && body.username) || '').trim().toLowerCase();
    const password = String((body && body.password) || '');
    if (!username || !password || username.length > 64 || password.length > 200) {
      return fail(res, 400, 'bad-request', 'Isi username dan password');
    }

    const sql = getSql();
    const rows = await sql`
      SELECT id, username, password_hash, token_version,
             (locked_until IS NOT NULL AND locked_until > now()) AS locked
      FROM app_users WHERE username = ${username}`;
    const user = rows[0];

    if (!user) {
      await verifyDummy(password);
      return fail(res, 401, 'invalid-credentials', 'Username atau password salah');
    }
    if (user.locked) {
      return fail(res, 429, 'too-many-requests', 'Terlalu banyak percobaan, coba lagi nanti');
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      const r = await sql`
        UPDATE app_users SET
          failed_attempts = CASE WHEN failed_attempts + 1 >= ${MAX_ATTEMPTS} THEN 0 ELSE failed_attempts + 1 END,
          locked_until    = CASE WHEN failed_attempts + 1 >= ${MAX_ATTEMPTS}
                                 THEN now() + make_interval(mins => ${LOCK_MINUTES}) ELSE locked_until END
        WHERE id = ${user.id}
        RETURNING (locked_until IS NOT NULL AND locked_until > now()) AS locked`;
      const nowLocked = !!(r[0] && r[0].locked);
      // percobaan saat akun sudah terkunci tidak dicatat lagi (supaya log tidak bisa dibanjiri)
      await logEvent(req, { userId: user.id, username: user.username, kind: nowLocked ? 'terkunci' : 'login_gagal',
                            note: nowLocked ? 'Akun dikunci ' + LOCK_MINUTES + ' menit' : null });
      if (nowLocked) return fail(res, 429, 'too-many-requests', 'Terlalu banyak percobaan, coba lagi nanti');
      return fail(res, 401, 'invalid-credentials', 'Username atau password salah');
    }

    await sql`UPDATE app_users SET failed_attempts = 0, locked_until = NULL WHERE id = ${user.id}`;
    startSession(req, res, user);
    await logEvent(req, { userId: user.id, username: user.username, kind: 'login' });
    return send(res, 200, { user: { id: user.id, username: user.username } });
  } catch (e) {
    console.error('login error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
