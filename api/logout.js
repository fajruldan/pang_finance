const { endSession } = require('./lib/session');
const { send, guard } = require('./lib/http');

module.exports = async (req, res) => {
  if (!guard(req, res, ['POST'])) return;
  endSession(req, res);
  return send(res, 200, { ok: true });
};
