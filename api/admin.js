const { getSql, hit, clearHits, withTables } = require('./_lib/db');
const { hashPassword, verifyPassword } = require('./_lib/password');
const { requireUser } = require('./_lib/session');
const { send, fail, readJson, guard } = require('./_lib/http');
const { ensureTable, logEvent } = require('./_lib/activitylog');
const { MAX_ACCOUNTS, newCode, newPassword, isAdmin, settings } = require('./_lib/signup');

// Hanya untuk akun utama. Isi keuangan orang lain tidak pernah dibaca atau dikirim dari sini.
//   GET ?cek=1  -> { admin: true | false }   (dipakai web untuk menampilkan tombolnya)
//   GET         -> { signup, users }
//   POST { action: 'code' }                       ganti kode undangan
//   POST { action: 'open', open }                 buka / tutup pendaftaran
//   POST { action: 'lock', id, locked }           nonaktifkan / aktifkan akun
//   POST { action: 'reset', id, currentPassword } password baru untuk orang yang lupa
module.exports = async (req, res) => {
  if (!guard(req, res, ['GET', 'POST'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const admin = await isAdmin(user);
    const sql = getSql();

    if (req.method === 'GET') {
      const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
      if (q.cek) return send(res, 200, { admin });
      if (!admin) return fail(res, 403, 'forbidden', 'Hanya untuk akun utama');
      const signup = await settings(true);
      const rows = await withTables(() => ensureTable(sql), () => sql`
        SELECT u.id::text AS id, u.username, s.created_at, l.last_login,
               (u.locked_until IS NOT NULL AND u.locked_until > now()) AS locked,
               EXISTS (SELECT 1 FROM app_admins a WHERE a.user_id = u.id::text) AS admin
        FROM app_users u
        LEFT JOIN signups s ON s.user_id = u.id::text
        LEFT JOIN (SELECT user_id, max(created_at) AS last_login FROM activity_log WHERE kind = 'login' GROUP BY user_id) l ON l.user_id = u.id::text
        ORDER BY admin DESC, s.created_at DESC NULLS LAST, u.username`);
      const at = (d) => (d ? new Date(d).toISOString() : null);
      return send(res, 200, {
        signup,
        users: rows.map((r) => ({ id: r.id, username: r.username, created: at(r.created_at), lastLogin: at(r.last_login), locked: r.locked, admin: r.admin }))
      });
    }

    if (!admin) return fail(res, 403, 'forbidden', 'Hanya untuk akun utama');
    const body = (await readJson(req)) || {};
    await settings(true);
    if (body.action === 'code') {
      await sql`UPDATE signup_settings SET code = ${newCode()}, max_accounts = GREATEST(max_accounts, ${MAX_ACCOUNTS}::int) WHERE id = 1`;
      return send(res, 200, { signup: await settings(true) });
    }
    if (body.action === 'open') {
      await sql`UPDATE signup_settings SET open = ${body.open === true} WHERE id = 1`;
      return send(res, 200, { signup: await settings(true) });
    }

    const id = String(body.id || '');
    const rows = id ? await sql`
      SELECT u.id::text AS id, u.username, EXISTS (SELECT 1 FROM app_admins a WHERE a.user_id = u.id::text) AS admin
      FROM app_users u WHERE u.id::text = ${id}` : [];
    const target = rows[0];
    if (!target) return fail(res, 404, 'not-found', 'Akun tidak ditemukan');
    if (target.admin) return fail(res, 400, 'bad-request', 'Akun utama tidak bisa diubah dari sini');

    // token_version naik -> akun itu langsung keluar di semua perangkat
    if (body.action === 'lock') {
      const until = body.locked === true ? 'infinity' : null;
      await sql`UPDATE app_users SET locked_until = ${until}::timestamptz, token_version = token_version + ${until ? 1 : 0}::int WHERE id::text = ${id}`;
      if (until) await logEvent(req, { userId: id, username: target.username, kind: 'logout', note: 'Akun dinonaktifkan oleh akun utama' });
      return send(res, 200, { ok: true });
    }
    if (body.action === 'reset') {
      // cookie curian saja tidak boleh cukup untuk mengambil alih akun orang lain
      const kConfirm = ['confirm', String(user.id)], cur = String(body.currentPassword || '');
      if (await hit(kConfirm, 15) > 5) return fail(res, 429, 'too-many-requests', 'Terlalu banyak percobaan, coba lagi nanti');
      if (!cur || cur.length > 200 || !(await verifyPassword(cur, user.password_hash))) return fail(res, 403, 'wrong-password', 'Password Anda salah');
      await clearHits(kConfirm);
      const pass = newPassword(), hash = await hashPassword(pass);
      await sql`UPDATE app_users SET password_hash = ${hash}, token_version = token_version + 1 WHERE id::text = ${id}`;
      await logEvent(req, { userId: id, username: target.username, kind: 'logout', note: 'Password diganti oleh akun utama' });
      return send(res, 200, { username: target.username, password: pass });
    }
    return fail(res, 400, 'bad-request', 'Perintah tidak dikenal');
  } catch (e) {
    console.error('admin error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
