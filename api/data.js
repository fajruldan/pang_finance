const { getSql, withTables, once } = require('./_lib/db');
const { requireUser } = require('./_lib/session');
const { send, fail, readJson, guard } = require('./_lib/http');

const MAX_PUT = 150;
const MAX_DEL = 500;
const MAX_META_BYTES = 300000;
const META_KEYS = ['goals', 'budgets', 'recurring', 'wallets'];
const TOMBSTONE_DAYS = 180;

let _ready = null;
function ensureTables(sql) {
  if (!_ready) {
    _ready = (async () => {
      await sql`CREATE SEQUENCE IF NOT EXISTS user_data_rev_seq`;
      await sql`
        CREATE TABLE IF NOT EXISTS transactions (
          user_id    TEXT        NOT NULL,
          id         TEXT        NOT NULL,
          type       TEXT        NOT NULL,
          descr      TEXT        NOT NULL DEFAULT '',
          cat        TEXT        NOT NULL DEFAULT '',
          icon       TEXT        NOT NULL DEFAULT '',
          amount     BIGINT      NOT NULL DEFAULT 0,
          tx_date    DATE        NOT NULL,
          tx_time    TEXT,
          km         INTEGER,
          svc        TEXT,
          wallet     TEXT,
          wallet2    TEXT,
          deleted    BOOLEAN     NOT NULL DEFAULT false,
          rev        BIGINT      NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, id)
        )`;
      // Dompet: wallet = dompet yang dipakai (kosong = dompet utama). type 'transfer' = pindah uang dari wallet ke wallet2.
      await sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS wallet TEXT, ADD COLUMN IF NOT EXISTS wallet2 TEXT`;
      await sql`CREATE INDEX IF NOT EXISTS transactions_user_rev ON transactions (user_id, rev)`;
      await sql`CREATE INDEX IF NOT EXISTS transactions_user_date ON transactions (user_id, tx_date DESC) WHERE NOT deleted`;
      await sql`
        CREATE TABLE IF NOT EXISTS user_state (
          user_id    TEXT        NOT NULL,
          key        TEXT        NOT NULL,
          value      JSONB       NOT NULL,
          rev        BIGINT      NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, key)
        )`;
    })().catch((e) => { _ready = null; throw e; });
  }
  return _ready;
}

const str = (s, n) => (s == null ? '' : String(s).replace(/\u0000/g, '').slice(0, n));
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && isFinite(Date.parse(s + 'T00:00:00Z'))
  && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

// Satu transaksi dari klien -> baris yang valid, atau null kalau tidak layak disimpan
function cleanTx(t) {
  if (!t || typeof t !== 'object') return null;
  const id = str(t.id, 64);
  if (!id) return null;
  const move = t.type === 'transfer';
  if (!move && t.type !== 'income' && t.type !== 'expense') return null;
  if (move && (!t.wallet || !t.wallet2 || t.wallet === t.wallet2)) return null;
  const amount = Math.round(Number(t.amount));
  if (!isFinite(amount) || amount < 0 || amount > 1e13) return null;
  if (!isDate(t.date)) return null;
  const km = Math.round(Number(t.km));
  const time = /^\d{2}:\d{2}/.test(String(t.time || '')) ? String(t.time).slice(0, 5) : null;
  return {
    id, type: t.type, descr: str(t.desc, 1000), cat: str(t.cat, 60), icon: str(t.icon, 16),
    amount, tx_date: t.date, tx_time: time,
    km: isFinite(km) && km > 0 && km <= 9999999 ? km : null,
    svc: str(t.svc, 40) || null,
    // null = pengirimnya versi lama yang belum mengenal dompet: isi yang sudah tersimpan dipertahankan
    wallet: 'wallet' in t ? str(t.wallet, 40) : null, wallet2: move ? str(t.wallet2, 40) : null
  };
}

module.exports = async (req, res) => {
  if (!guard(req, res, ['GET', 'POST'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const sql = getSql();
    const uid = String(user.id);
    const ensure = () => ensureTables(sql);

    if (req.method === 'POST') {
      const body = await readJson(req);
      if (!body || typeof body !== 'object') return fail(res, 400, 'bad-request', 'Data tidak valid');
      const result = await withTables(ensure, async () => {        // aman diulang: menyimpan ulang isi yang sama
      let saved = 0, rejected = 0, deleted = 0;

      // --- simpan / ubah transaksi (satu perintah SQL untuk seluruh batch) ---
      const put = Array.isArray(body.put) ? body.put.slice(0, MAX_PUT) : [];
      if (put.length) {
        const byId = new Map();
        for (const t of put) {
          const c = cleanTx(t);
          if (c) byId.set(c.id, c); else rejected++;       // id kembar dalam satu batch: yang terakhir dipakai
        }
        const rows = [...byId.values()];
        if (rows.length) {
          await sql`
            INSERT INTO transactions (user_id, id, type, descr, cat, icon, amount, tx_date, tx_time, km, svc, wallet, wallet2, deleted, rev)
            SELECT ${uid}, r.id, r.type, r.descr, r.cat, r.icon, r.amount, r.tx_date, r.tx_time, r.km, r.svc, r.wallet, r.wallet2, false, nextval('user_data_rev_seq')
            FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
              AS r(id text, type text, descr text, cat text, icon text, amount bigint, tx_date date, tx_time text, km int, svc text, wallet text, wallet2 text)
            ON CONFLICT (user_id, id) DO UPDATE SET
              type = EXCLUDED.type, descr = EXCLUDED.descr, cat = EXCLUDED.cat, icon = EXCLUDED.icon,
              amount = EXCLUDED.amount, tx_date = EXCLUDED.tx_date, tx_time = EXCLUDED.tx_time,
              km = EXCLUDED.km, svc = EXCLUDED.svc, deleted = false,
              wallet = COALESCE(EXCLUDED.wallet, transactions.wallet), wallet2 = EXCLUDED.wallet2,
              rev = EXCLUDED.rev, updated_at = now()`;
          saved = rows.length;
        }
      }

      // --- hapus (ditandai, bukan dibuang, supaya perangkat lain ikut menghapus) ---
      const del = Array.isArray(body.del) ? [...new Set(body.del.slice(0, MAX_DEL).map((x) => str(x, 64)).filter(Boolean))] : [];
      if (del.length) {
        const r = await sql`
          UPDATE transactions SET deleted = true, rev = nextval('user_data_rev_seq'), updated_at = now()
          WHERE user_id = ${uid} AND NOT deleted AND id = ANY(${del}::text[])
          RETURNING id`;
        deleted = r.length;
      }

      // --- tabungan / anggaran / transaksi rutin / daftar dompet ---
      const savedMeta = [];
      if (body.meta && typeof body.meta === 'object') {
        for (const k of META_KEYS) {
          if (!(k in body.meta)) continue;
          const v = body.meta[k];
          if (k === 'wallets' && Array.isArray(v) && !v.length) continue;   // setelah dipakai selalu ada dompet utama: daftar kosong berarti salinan pengirimnya hilang
          if (!Array.isArray(v)) { rejected++; continue; }
          const json = JSON.stringify(v);
          if (json.length > MAX_META_BYTES) { rejected++; continue; }
          await sql`
            INSERT INTO user_state (user_id, key, value, rev)
            VALUES (${uid}, ${k}, ${json}::jsonb, nextval('user_data_rev_seq'))
            ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value, rev = EXCLUDED.rev, updated_at = now()`;
          savedMeta.push(k);
        }
      }
      return { ok: true, saved, deleted, rejected, meta: savedMeta };
      });
      return send(res, 200, result);
    }

    // GET ?after=<rev>&limit=500
    const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    const after = Math.max(parseInt(q.after, 10) || 0, 0);
    const limit = Math.min(Math.max(parseInt(q.limit, 10) || 500, 1), 1000);
    const moves = String(q.w || '') === '1';       // hanya dikirim ke versi yang mengenal pindah uang; versi lama akan mengiranya pengeluaran
    // tiga pembacaan ini tidak saling menunggu
    const [rows, st, c] = await withTables(ensure, () => Promise.all([sql`
      SELECT id, type, descr, cat, icon, amount, to_char(tx_date, 'YYYY-MM-DD') AS d, tx_time, km, svc, wallet, wallet2, deleted, rev
      FROM transactions
      WHERE user_id = ${uid} AND rev > ${after}::bigint AND (${moves}::boolean OR type <> 'transfer')
      ORDER BY rev ASC
      LIMIT ${limit + 1}`,
      sql`SELECT key, value FROM user_state WHERE user_id = ${uid}`,
      sql`SELECT count(*)::int AS n FROM transactions WHERE user_id = ${uid} AND NOT deleted AND type <> 'transfer'`,
      once('terhapus', () => sql`DELETE FROM transactions WHERE deleted AND updated_at < now() - make_interval(days => ${TOMBSTONE_DAYS})`)
    ]));
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    const items = page.map((r) => r.deleted
      ? { id: r.id, deleted: true }
      : { id: r.id, type: r.type, desc: r.descr, cat: r.cat, icon: r.icon, amount: Number(r.amount), date: r.d,
          time: r.tx_time || '', ...(r.km ? { km: Number(r.km) } : {}), ...(r.svc ? { svc: r.svc } : {}),
          ...(r.wallet ? { wallet: r.wallet } : {}), ...(r.wallet2 ? { wallet2: r.wallet2 } : {}) });
    const out = { items, rev: page.length ? Number(page[page.length - 1].rev) : after, hasMore };

    if (!hasMore) {          // halaman terakhir: sertakan data pendamping + jumlah total
      out.meta = {};
      for (const r of st) if (META_KEYS.includes(r.key)) out.meta[r.key] = r.value;
      out.count = c[0] ? Number(c[0].n) : 0;
    }
    return send(res, 200, out);
  } catch (e) {
    console.error('data error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
