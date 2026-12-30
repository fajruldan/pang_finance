const { hit, clearHits } = require('./_lib/db');
const { verifyPassword } = require('./_lib/password');
const { requireUser, endSession } = require('./_lib/session');
const { send, fail, readJson, guard } = require('./_lib/http');
const { isAdmin, deleteAccount } = require('./_lib/signup');

// Hapus akun sendiri beserta semua datanya: { password }. Tidak bisa dikembalikan.
module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const body = (await readJson(req)) || {};
    const password = String(body.password || '');
    const kConfirm = ['confirm', String(user.id)];
    if (await hit(kConfirm, 15) > 5) return fail(res, 429, 'too-many-requests', 'Terlalu banyak percobaan, coba lagi nanti');
    if (!password || password.length > 200 || !(await verifyPassword(password, user.password_hash))) {
      return fail(res, 403, 'wrong-password', 'Password salah');
    }
    await clearHits(kConfirm);
    if (await isAdmin(user)) return fail(res, 400, 'main-account', 'Akun utama tidak bisa dihapus');
    await deleteAccount(user.id);
    endSession(req, res);
    return send(res, 200, { ok: true });
  } catch (e) {
    console.error('delete-account error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
