function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function fail(res, status, code, message) {
  send(res, status, { code, message });
}

// Vercel biasanya sudah mem-parse JSON ke req.body; kalau belum, baca dari stream.
async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return null; } }
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 20000) return null;
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (e) { return null; }
}

// Hanya terima JSON (menutup celah form lintas-situs) dan method yang diizinkan.
function guard(req, res, methods) {
  if (!methods.includes(req.method)) {
    res.setHeader('Allow', methods.join(', '));
    fail(res, 405, 'method-not-allowed', 'Method tidak diizinkan');
    return false;
  }
  if (req.method !== 'GET') {
    const ct = String(req.headers['content-type'] || '');
    if (!ct.includes('application/json')) {
      fail(res, 415, 'bad-request', 'Content-Type harus application/json');
      return false;
    }
  }
  return true;
}

module.exports = { send, fail, readJson, guard };
