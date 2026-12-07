// Modul dimuat di dalam try: kalau ada file yang hilang / salah, halaman Log menampilkan alasannya
// (bukan 500 kosong dari Vercel).
let getSql, requireUser, send, fail, readJson, guard, ensureTable, logEvent, LOGIN_KINDS, TX_KINDS, RETENTION_YEARS = 1, loadErr = null;
try {
  ({ getSql } = require('./lib/db'));
  ({ requireUser } = require('./lib/session'));
  ({ send, fail, readJson, guard } = require('./lib/http'));
  ({ ensureTable, logEvent, LOGIN_KINDS, TX_KINDS, RETENTION_YEARS } = require('./lib/activitylog'));
  for (const [n, f] of Object.entries({ getSql, requireUser, send, fail, readJson, guard, ensureTable, logEvent })) {
    if (typeof f !== 'function') throw new Error('fungsi "' + n + '" tidak ditemukan (file di folder api/lib kemungkinan masih versi lama)');
  }
  if (!Array.isArray(LOGIN_KINDS) || !Array.isArray(TX_KINDS)) throw new Error('api/lib/activitylog.js masih versi lama');
} catch (e) { loadErr = e; console.error('activity load error:', e); }

const short = (e) => String((e && e.message) || e).split('\n')[0].slice(0, 160);

const MAX_BATCH = 50;
// kata yang bisa diketik untuk mencari jenis peristiwa (mis. "hapus", "login", "gagal")
const KIND_WORDS = {
  tambah: ['tx_add'], ditambah: ['tx_add'], ubah: ['tx_edit'], diubah: ['tx_edit'], edit: ['tx_edit'],
  hapus: ['tx_delete'], dihapus: ['tx_delete'], login: ['login', 'login_gagal', 'terkunci'], masuk: ['login'],
  logout: ['logout'], keluar: ['logout'], gagal: ['login_gagal'], salah: ['login_gagal'], kunci: ['terkunci'], terkunci: ['terkunci']
};
const DAY = 86400000;

const isoDate = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : null);
// waktu kejadian dari perangkat (transaksi yang dicatat saat offline): tidak boleh di masa depan / lebih dari 60 hari lalu
function eventTime(at) {
  const t = Date.parse(at);
  const now = Date.now();
  if (!isFinite(t) || t > now + 5 * 60000 || t < now - 60 * DAY) return new Date(now).toISOString();
  return new Date(t).toISOString();
}

module.exports = async (req, res) => {
  if (loadErr) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ code: 'load-failed', message: 'Gagal memuat modul server: ' + short(loadErr) }));
  }
  if (!guard(req, res, ['GET', 'POST'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const sql = getSql();
    await ensureTable(sql);

    if (req.method === 'POST') {
      const body = await readJson(req);
      const events = body && Array.isArray(body.events) ? body.events.slice(0, MAX_BATCH) : null;
      if (!events) return fail(res, 400, 'bad-request', 'Data tidak valid');
      let saved = 0;
      for (const e of events) {
        if (!e || !TX_KINDS.includes(e.kind) || !e.ckey) continue;       // klien hanya boleh mencatat transaksi
        const amount = Number(e.amount);
        const ok = await logEvent(req, {
          userId: user.id, username: user.username, kind: e.kind,
          txType: e.txType === 'income' ? 'income' : e.txType === 'expense' ? 'expense' : null,
          amount: isFinite(amount) ? amount : null,
          cat: e.cat, desc: e.desc, date: isoDate(e.date), txId: e.txId, note: e.note,
          ckey: e.ckey, at: eventTime(e.at)
        });
        if (ok) saved++;
      }
      return send(res, 200, { ok: true, saved, received: events.length });
    }

    // GET ?filter=all|login|tx &limit=50 &before=<id>
    const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    const limit = Math.min(Math.max(parseInt(q.limit, 10) || 50, 1), 200);
    const before = parseInt(q.before, 10) || null;
    const filter = q.filter === 'login' ? LOGIN_KINDS : q.filter === 'tx' ? TX_KINDS : null;
    const uid = String(user.id);
    // pencarian: keterangan, kategori, pengguna, catatan, perangkat, IP, jumlah, tanggal transaksi, jenis peristiwa
    const term = String(q.q || '').trim().slice(0, 60);
    const esc = (x) => x.replace(/[\\%_]/g, '\\$&');
    const pat = term ? '%' + esc(term) + '%' : null;
    const digits = /^[\d.,\sRrp]+$/.test(term) ? term.replace(/\D/g, '') : '';
    const numPat = digits.length >= 2 ? '%' + digits + '%' : null;
    const low = term.toLowerCase();
    const kindHit = low.length >= 3
      ? [...new Set(Object.entries(KIND_WORDS).filter(([w]) => w.startsWith(low)).flatMap(([, k]) => k))] : [];
    const kinds = kindHit.length ? kindHit : null;
    const rows = await sql`
      SELECT id, username, kind, tx_type, amount, cat, descr, to_char(tx_date, 'YYYY-MM-DD') AS tx_date, note, device, ip, created_at
      FROM activity_log
      WHERE user_id = ${uid}
        AND created_at >= now() - make_interval(years => ${RETENTION_YEARS})
        AND (${before}::bigint IS NULL OR id < ${before}::bigint)
        AND (${filter}::text[] IS NULL OR kind = ANY(${filter}::text[]))
        AND (${pat}::text IS NULL
             OR descr ILIKE ${pat} OR cat ILIKE ${pat} OR username ILIKE ${pat} OR note ILIKE ${pat}
             OR device ILIKE ${pat} OR ip ILIKE ${pat} OR tx_date::text ILIKE ${pat}
             OR (${numPat}::text IS NOT NULL AND amount::text LIKE ${numPat})
             OR (${kinds}::text[] IS NOT NULL AND kind = ANY(${kinds}::text[])))
      ORDER BY id DESC
      LIMIT ${limit + 1}`;
    const hasMore = rows.length > limit;
    const logs = rows.slice(0, limit).map((r) => ({
      id: Number(r.id), kind: r.kind, by: r.username, txType: r.tx_type,
      amount: r.amount == null ? null : Number(r.amount), cat: r.cat, desc: r.descr, date: r.tx_date,
      note: r.note, device: r.device, ip: r.ip, at: new Date(r.created_at).toISOString()
    }));
    return send(res, 200, { logs, hasMore });
  } catch (e) {
    console.error('activity error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah: ' + short(e));
  }
};
