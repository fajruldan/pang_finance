// Log aktivitas: login/logout dan transaksi (siapa, apa, kapan). Disimpan di Neon, tabel activity_log.
// Tabel dibuat otomatis saat pertama dipakai. Log TIDAK PERNAH menggagalkan login / simpan transaksi.
const { getSql } = require('./db');

const RETENTION_YEARS = 1;   // log lebih tua dari ini dihapus otomatis
const LOGIN_KINDS = ['login', 'login_gagal', 'terkunci', 'logout'];
const TX_KINDS = ['tx_add', 'tx_edit', 'tx_delete'];

let _ready = null;
function ensureTable(sql) {
  if (!_ready) {
    _ready = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS activity_log (
          id         BIGSERIAL PRIMARY KEY,
          user_id    TEXT        NOT NULL,
          username   TEXT,
          kind       TEXT        NOT NULL,
          tx_type    TEXT,
          amount     BIGINT,
          cat        TEXT,
          descr      TEXT,
          tx_date    DATE,
          tx_id      TEXT,
          note       TEXT,
          device     TEXT,
          ip         TEXT,
          ckey       TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`;
      await sql`CREATE INDEX IF NOT EXISTS activity_log_user_time ON activity_log (user_id, created_at DESC)`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS activity_log_user_ckey ON activity_log (user_id, ckey)`;
      try { await prune(sql); } catch (e) { console.error('activity prune error:', e && e.message); }   // bersihkan yang kedaluwarsa
    })().catch((e) => { _ready = null; throw e; });
  }
  return _ready;
}

// "Chrome · Android" — cukup untuk mengenali perangkat, tanpa menyimpan User-Agent penuh
function deviceOf(req) {
  const ua = String((req.headers && req.headers['user-agent']) || '');
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /SamsungBrowser/.test(ua) ? 'Samsung Browser' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return (browser + (os ? ' · ' + os : '')).slice(0, 40);
}
function ipOf(req) {
  const xf = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  return (xf || (req.socket && req.socket.remoteAddress) || '').slice(0, 64) || null;
}

const clip = (s, n) => (s == null ? null : String(s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) || null);

async function prune(sql) {
  await sql`DELETE FROM activity_log WHERE created_at < now() - make_interval(years => ${RETENTION_YEARS})`;
}

// Catat satu peristiwa. Mengembalikan true/false, tidak pernah melempar error.
async function logEvent(req, ev) {
  try {
    const sql = getSql();
    await ensureTable(sql);
    await sql`
      INSERT INTO activity_log (user_id, username, kind, tx_type, amount, cat, descr, tx_date, tx_id, note, device, ip, ckey, created_at)
      VALUES (${String(ev.userId)}, ${clip(ev.username, 64)}, ${ev.kind}, ${ev.txType || null}, ${ev.amount == null ? null : Math.round(ev.amount)},
              ${clip(ev.cat, 60)}, ${clip(ev.desc, 160)}, ${ev.date || null}, ${clip(ev.txId, 64)}, ${clip(ev.note, 200)},
              ${deviceOf(req)}, ${ipOf(req)}, ${clip(ev.ckey, 64)}, ${ev.at || new Date().toISOString()})
      ON CONFLICT (user_id, ckey) DO NOTHING`;
    if (Math.random() < 0.02) await prune(sql);
    return true;
  } catch (e) {
    console.error('activity log error:', e && e.message);
    return false;
  }
}

module.exports = { ensureTable, logEvent, RETENTION_YEARS, deviceOf, ipOf, clip, LOGIN_KINDS, TX_KINDS };
