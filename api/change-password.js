const { getSql, hit, clearHits } = require('./lib/db');
const { hashPassword, verifyPassword } = require('./lib/password');
const { requireUser, startSession } = require('./lib/session');
const { send, fail, readJson, guard } = require('./lib/http');

// 3-32 karakter: huruf kecil, angka, titik, strip, garis bawah. Tidak boleh '@' (login memotong bagian setelah '@').
const USERNAME_RULE = /^[a-z0-9][a-z0-9._-]{2,31}$/;

// Ganti akun: username, password, atau keduanya sekaligus.
// Body: { currentPassword (wajib), newPassword (opsional), username (opsional) }  — harus sedang login
// Atomik: semua dicek dulu, lalu disimpan dalam satu perintah. Kalau ada yang gagal, tidak ada yang berubah.
module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    const body = (await readJson(req)) || {};
    const newPassword = body.newPassword == null ? '' : String(body.newPassword);
    const wantName = body.username == null ? '' : String(body.username).trim().toLowerCase();

    const changeName = wantName !== '' && wantName !== user.username;
    const changePass = newPassword !== '';

    if (changeName && !USERNAME_RULE.test(wantName)) {
      return fail(res, 400, 'invalid-username', 'Username 3–32 karakter: huruf kecil, angka, titik, strip, atau garis bawah');
    }
    if (changePass && newPassword.length < 10) return fail(res, 400, 'weak-password', 'Password baru minimal 10 karakter');
    if (changePass && newPassword.length > 200) return fail(res, 400, 'bad-request', 'Password terlalu panjang');
    if (!changeName && !changePass) return fail(res, 400, 'nothing-to-change', 'Tidak ada yang diubah');

    // sesi saja tidak cukup: cookie curian / perangkat tertinggal tidak boleh bisa mengambil alih akun
    const current = String(body.currentPassword || '');
    const kConfirm = ['confirm', String(user.id)];
    if (await hit(kConfirm, 15) > 5) return fail(res, 429, 'too-many-requests', 'Terlalu banyak percobaan, coba lagi nanti');
    if (!current || current.length > 200 || !(await verifyPassword(current, user.password_hash))) {
      return fail(res, 403, 'wrong-password', 'Password saat ini salah');
    }
    await clearHits(kConfirm);

    const newHash = changePass ? await hashPassword(newPassword) : null;
    const sql = getSql();
    let rows;
    try {
      // token_version naik hanya kalau password diganti -> sesi di perangkat lain keluar; sesi ini diperbarui di bawah
      rows = await sql`
        UPDATE app_users SET
          username      = COALESCE(${changeName ? wantName : null}, username),
          password_hash = COALESCE(${newHash}, password_hash),
          token_version = token_version + ${changePass ? 1 : 0},
          updated_at    = now()
        WHERE id = ${user.id}
        RETURNING id, username, token_version`;
    } catch (e) {
      if (e && (e.code === '23505' || /duplicate key|unique/i.test(String(e.message)))) {
        return fail(res, 409, 'username-taken', 'Username sudah dipakai');
      }
      throw e;
    }
    startSession(req, res, rows[0], user.sess);
    return send(res, 200, {
      user: { id: rows[0].id, username: rows[0].username },
      usernameChanged: changeName,
      passwordChanged: changePass
    });
  } catch (e) {
    console.error('change-password error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
