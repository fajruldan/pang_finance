const { getSql } = require('./_lib/db');
const { hashPassword, verifyPassword } = require('./_lib/password');
const { requireUser, startSession } = require('./_lib/session');
const { send, fail, readJson, guard } = require('./_lib/http');

module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = await readJson(req);
    const oldPassword = String((body && body.oldPassword) || '');
    const newPassword = String((body && body.newPassword) || '');
    if (newPassword.length < 6) return fail(res, 400, 'weak-password', 'Password baru minimal 6 karakter');
    if (newPassword.length > 200) return fail(res, 400, 'bad-request', 'Password terlalu panjang');

    if (!(await verifyPassword(oldPassword, user.password_hash))) {
      return fail(res, 400, 'wrong-password', 'Password lama salah');
    }

    const sql = getSql();
    const hash = await hashPassword(newPassword);
    // token_version naik -> sesi di perangkat lain otomatis keluar; sesi ini diperbarui di bawah
    const rows = await sql`
      UPDATE app_users SET password_hash = ${hash}, token_version = token_version + 1, updated_at = now()
      WHERE id = ${user.id} RETURNING id, token_version`;
    startSession(req, res, rows[0]);
    return send(res, 200, { ok: true });
  } catch (e) {
    console.error('change-password error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
