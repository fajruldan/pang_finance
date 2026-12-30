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

// IP klien. Di Vercel kedua header ini diisi platform, bukan oleh pengunjung.
function clientIp(req) {
  const h = req.headers || {};
  const ip = String(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0]).trim();
  return (ip || (req.socket && req.socket.remoteAddress) || 'unknown').slice(0, 64);
}

// Permintaan yang dikirim dari situs lain ditolak.
function sameOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = req.headers.origin;
  if (!origin) return true;                 // klien non-browser: tetap wajib lolos sesi
  try {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    return new URL(origin).host === host;
  } catch (e) { return false; }
}

// Hanya terima JSON (menutup celah form lintas-situs) dan method yang diizinkan.
function guard(req, res, methods) {
  if (!methods.includes(req.method)) {
    res.setHeader('Allow', methods.join(', '));
    fail(res, 405, 'method-not-allowed', 'Method tidak diizinkan');
    return false;
  }
  if (req.method !== 'GET') {
    // harus PERSIS application/json: "text/plain;application/json" bisa dikirim lintas-situs tanpa preflight
    const ct = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (ct !== 'application/json') {
      fail(res, 415, 'bad-request', 'Content-Type harus application/json');
      return false;
    }
    if (!sameOrigin(req)) {
      fail(res, 403, 'forbidden', 'Permintaan dari situs lain ditolak');
      return false;
    }
  }
  return true;
}

module.exports = { send, fail, readJson, guard, clientIp };
