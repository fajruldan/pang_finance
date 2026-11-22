// Koneksi ke Neon. DATABASE_URL hanya ada di server (env Vercel), TIDAK PERNAH dikirim ke browser.
const { neon } = require('@neondatabase/serverless');

let _sql = null;
function getSql() {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL belum diatur');
    _sql = neon(url);
  }
  return _sql;
}

module.exports = { getSql };
