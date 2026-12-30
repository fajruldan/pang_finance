// Server uji: menjalankan api/ yang asli dengan PostgreSQL biasa. Dipakai GitHub Actions, tidak ikut ditayangkan.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..'), neon = path.join(root, 'node_modules/@neondatabase/serverless');
fs.rmSync(neon, { recursive: true, force: true });
fs.mkdirSync(neon, { recursive: true });
fs.writeFileSync(path.join(neon, 'package.json'), '{"name":"@neondatabase/serverless","version":"1.0.0","main":"index.js"}');
fs.writeFileSync(path.join(neon, 'index.js'), `const { Pool } = require('pg');
exports.neon = (url) => { const p = new Pool({ connectionString: url });
  const make = (text, args) => { let r; const run = () => r || (r = p.query(text, args).then((x) => x.rows)); return { text, args, then: (a, b) => run().then(a, b), catch: (b) => run().catch(b), finally: (f) => run().finally(f) }; };
  const sql = (s, ...v) => make(s.reduce((a, x, i) => a + '$' + i + x), v); sql.query = (t, a) => make(t, a);
  sql.transaction = async (qs) => { const c = await p.connect(); try { await c.query('BEGIN'); const o = []; for (const q of qs) o.push((await c.query(q.text, q.args)).rows); await c.query('COMMIT'); return o; } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); } };
  return sql; };`);
const { hashPassword } = require(path.join(root, 'api/_lib/password'));
(async () => {
  const sql = require(neon).neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE app_users (id TEXT PRIMARY KEY, username TEXT UNIQUE, password_hash TEXT, token_version INT DEFAULT 1, failed_attempts INT DEFAULT 0, locked_until TIMESTAMPTZ, doc JSONB DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ DEFAULT now())`;
  await sql`INSERT INTO app_users (id, username, password_hash) VALUES ('u1', 'budi', ${await hashPassword('rahasia-123')})`;
  http.createServer(async (q, s) => {
    q.query = Object.fromEntries(new URL(q.url, 'http://x').searchParams);
    if (q.method !== 'GET') { let b = ''; for await (const c of q) b += c; try { q.body = JSON.parse(b); } catch (e) { q.body = undefined; } }
    require(path.join(root, 'api', q.url.split('?')[0].replace('/api/', '') + '.js'))(q, s);
  }).listen(8123, () => console.log('siap'));
})();
