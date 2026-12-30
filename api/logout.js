const { endSession, peekSession, revokeSession } = require('./_lib/session');
const { getSql } = require('./_lib/db');
const { logEvent } = require('./_lib/activitylog');
const { send, guard } = require('./_lib/http');

module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  try {
    await revokeSession(req);
  } catch (e) { console.error('logout revoke error:', e && e.message); }
  try {
    const s = peekSession(req);
    if (s) {
      const rows = await getSql()`SELECT username FROM app_users WHERE id = ${s.id}`;
      await logEvent(req, { userId: s.id, username: rows[0] && rows[0].username, kind: 'logout' });
    }
  } catch (e) { /* log tidak boleh menggagalkan logout */ }
  endSession(req, res);
  return send(res, 200, { ok: true });
};
