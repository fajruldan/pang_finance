// Hash password dengan scrypt bawaan Node (tanpa library tambahan).
// Format tersimpan: scrypt$N$r$p$salt(base64)$hash(base64)
const crypto = require('crypto');

const N = 16384, R = 8, P = 1, KEYLEN = 64;

function scrypt(password, salt, n, r, p, keylen) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, { N: n, r, p, maxmem: 128 * n * r * 2 }, (err, key) =>
      err ? reject(err) : resolve(key));
  });
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(String(password), salt, N, R, P, KEYLEN);
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$');
}

async function verifyPassword(password, stored) {
  try {
    const [algo, n, r, p, saltB64, hashB64] = String(stored).split('$');
    if (algo !== 'scrypt') return false;
    const expected = Buffer.from(hashB64, 'base64');
    const actual = await scrypt(String(password), Buffer.from(saltB64, 'base64'), +n, +r, +p, expected.length);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch (e) {
    return false;
  }
}

// Dipakai saat username tidak ada, supaya waktu respons sama dengan username yang ada.
let _dummy = null;
async function verifyDummy(password) {
  if (!_dummy) _dummy = await hashPassword('dummy-' + crypto.randomBytes(8).toString('hex'));
  await verifyPassword(password, _dummy);
  return false;
}

module.exports = { hashPassword, verifyPassword, verifyDummy };
