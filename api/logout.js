const { endSession, peekSession } = require('./lib/session');
const { getSql } = require('./lib/db');
const { logEvent } = require('./lib/activitylog');
const { send, guard } = require('./lib/http');

module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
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
