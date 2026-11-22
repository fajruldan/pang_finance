const { getSql } = require('./_lib/db');
const { requireUser } = require('./_lib/session');
const { send, fail, readJson, guard } = require('./_lib/http');

// Field yang boleh disimpan di database. Tambah di sini kalau nanti ada data baru per-user.
const ALLOWED = ['gasUrl'];

module.exports = async (req, res) => {
  if (!guard(req, res, ['GET', 'PUT'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') return send(res, 200, { doc: user.doc || {} });

    const body = await readJson(req);
    const data = body && body.data;
    if (!data || typeof data !== 'object') return fail(res, 400, 'bad-request', 'Data tidak valid');
    const clean = {};
    for (const k of ALLOWED) {
      if (!(k in data)) continue;
      const v = data[k];
      if (v !== null && (typeof v !== 'string' || v.length > 2048)) return fail(res, 400, 'bad-request', 'Nilai ' + k + ' tidak valid');
      clean[k] = v;
    }
    if (!Object.keys(clean).length) return fail(res, 400, 'bad-request', 'Tidak ada field yang diizinkan');

    const sql = getSql();
    const rows = await sql`
      UPDATE app_users SET doc = doc || ${JSON.stringify(clean)}::jsonb, updated_at = now()
      WHERE id = ${user.id} RETURNING doc`;
    return send(res, 200, { doc: rows[0].doc });
  } catch (e) {
    console.error('user-doc error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
