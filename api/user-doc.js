const crypto = require('crypto');
const { getSql, withTables } = require('./_lib/db');
const { requireUser } = require('./_lib/session');
const { send, fail, readJson, guard } = require('./_lib/http');

// Data per-akun yang disimpan di database:
//   gasUrl    = URL Google Apps Script (disimpan apa adanya)
//   openaiKey = OpenAI API key (disimpan TERENKRIPSI AES-256-GCM di doc.openaiKeyEnc;
//               kunci enkripsi diturunkan dari SESSION_SECRET yang hanya ada di Vercel, bukan di database)
// Kalau SESSION_SECRET diganti, key yang tersimpan tidak bisa dibuka lagi: cukup diinput sekali lagi.

function dataKey() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET belum diatur (minimal 32 karakter)');
  return Buffer.from(crypto.hkdfSync('sha256', s, 'xdape-doc-v1', 'openai-key', 32));
}

function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', dataKey(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.');
}

function decrypt(str) {
  try {
    const [v, iv, tag, enc] = String(str).split('.');
    if (v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', dataKey(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8');
  } catch (e) {
    return null;
  }
}

// bentuk yang dikirim ke browser pemilik akun
function publicDoc(doc) {
  const d = doc || {};
  const out = {};
  if (typeof d.gasUrl === 'string' && d.gasUrl) out.gasUrl = d.gasUrl;
  if (typeof d.openaiKeyEnc === 'string' && d.openaiKeyEnc) {
    const k = decrypt(d.openaiKeyEnc);
    if (k) out.openaiKey = k;
  }
  return out;
}

// ── Foto profil ──
// Disimpan di tabel sendiri (bukan di doc) karena doc ikut dibaca di setiap permintaan.
//   GET ?part=photo&rev=<versi di perangkat>  -> { rev } kalau belum berubah, { rev, photo } kalau ada yang baru
//   PUT { photo: 'data:image/jpeg;base64,...' | null }  -> { rev }
const MAX_PHOTO = 200000;       // panjang teks base64, kira-kira 150 KB gambar
let _photoReady = null;
function ensurePhoto(sql) {
  if (!_photoReady) {
    _photoReady = sql`CREATE TABLE IF NOT EXISTS user_photo (user_id TEXT PRIMARY KEY, photo TEXT, rev BIGINT NOT NULL)`
      .catch((e) => { _photoReady = null; throw e; });
  }
  return _photoReady;
}
// hanya JPEG sungguhan yang diterima: diperiksa dari isinya, bukan dari namanya
function cleanPhoto(v) {
  if (typeof v !== 'string' || v.length > MAX_PHOTO) return null;
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
  if (!m) return null;
  const b = Buffer.from(m[1], 'base64');
  if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  return 'data:image/jpeg;base64,' + b.toString('base64');
}

module.exports = async (req, res) => {
  if (!guard(req, res, ['GET', 'PUT'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
      if (q.part === 'photo') {
        const sql = getSql();
        const known = parseInt(q.rev, 10) || 0;
        const rows = await withTables(() => ensurePhoto(sql), () => sql`
          SELECT rev, CASE WHEN rev = ${known}::bigint THEN NULL ELSE photo END AS photo FROM user_photo WHERE user_id = ${String(user.id)}`);
        const rev = rows[0] ? Number(rows[0].rev) : 0;
        return send(res, 200, rev === known ? { rev } : { rev, photo: rows[0] ? rows[0].photo : null });
      }
      return send(res, 200, { doc: publicDoc(user.doc) });
    }

    const body = await readJson(req);
    if (body && typeof body === 'object' && 'photo' in body) {
      const photo = body.photo === null ? null : cleanPhoto(body.photo);
      if (body.photo !== null && !photo) return fail(res, 400, 'bad-photo', 'Foto tidak valid atau terlalu besar');
      const sql = getSql();
      const rows = await withTables(() => ensurePhoto(sql), () => sql`
        INSERT INTO user_photo (user_id, photo, rev) VALUES (${String(user.id)}, ${photo}, ${Date.now()}::bigint)
        ON CONFLICT (user_id) DO UPDATE SET photo = EXCLUDED.photo, rev = GREATEST(EXCLUDED.rev, user_photo.rev + 1)
        RETURNING rev`);
      return send(res, 200, { rev: Number(rows[0].rev) });
    }
    const data = body && body.data;
    if (!data || typeof data !== 'object') return fail(res, 400, 'bad-request', 'Data tidak valid');

    const clean = {};
    if ('gasUrl' in data) {
      const v = data.gasUrl;
      if (v !== null && (typeof v !== 'string' || v.length > 2048)) return fail(res, 400, 'bad-request', 'Nilai gasUrl tidak valid');
      clean.gasUrl = v;
    }
    if ('openaiKey' in data) {
      const v = data.openaiKey;
      if (v === null || v === '') {
        clean.openaiKeyEnc = null;                       // hapus
      } else {
        const key = typeof v === 'string' ? v.trim() : '';
        if (key.length < 8 || key.length > 512 || /\s/.test(key)) return fail(res, 400, 'bad-request', 'OpenAI API key tidak valid');
        clean.openaiKeyEnc = encrypt(key);
      }
    }
    if (!Object.keys(clean).length) return fail(res, 400, 'bad-request', 'Tidak ada field yang diizinkan');

    const sql = getSql();
    const rows = await sql`
      UPDATE app_users SET doc = doc || ${JSON.stringify(clean)}::jsonb, updated_at = now()
      WHERE id = ${user.id} RETURNING doc`;
    return send(res, 200, { doc: publicDoc(rows[0].doc) });
  } catch (e) {
    console.error('user-doc error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
