const { requireUser, startSession } = require('./_lib/session');
const { send, fail, guard } = require('./_lib/http');

module.exports = async (req, res) => {
  if (!guard(req, res, ['GET'])) return;
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    startSession(req, res, user, user.sess); // perpanjang sesi (paling lama 90 hari sejak login)
    return send(res, 200, { user: { id: user.id, username: user.username } });
  } catch (e) {
    console.error('me error:', e);
    return fail(res, 500, 'server-error', 'Server bermasalah, coba lagi');
  }
};
