'use strict';
const kv = require('./_kv');
const u = require('./_util');
module.exports = async function (req, res) {
  if (req.method !== 'POST') return u.send(res, 405, { ok: false, error: 'method' });
  const b = u.body(req);
  const caseId = u.str(b.caseId, 8);
  const vote = u.str(b.vote, 10);
  const cid = u.str(b.clientId, 64);
  if (u.CASES.indexOf(caseId) < 0 || ['like', 'dislike', 'none'].indexOf(vote) < 0 || cid.length < 8) {
    return u.send(res, 400, { ok: false, error: 'bad_request' });
  }
  if (!kv.configured()) return u.send(res, 200, { ok: false, configured: false });
  try {
    const rl = 'hk:rl:vote:' + u.ip(req);
    const n = await kv.cmd('INCR', rl);
    if (n === 1) await kv.cmd('EXPIRE', rl, 600);
    if (n > 120) return u.send(res, 429, { ok: false, error: 'rate' });
    const like = 'hk:like:' + caseId, dis = 'hk:dis:' + caseId;
    if (vote === 'like') await kv.pipeline([['HDEL', dis, cid], ['HSET', like, cid, '1']]);
    else if (vote === 'dislike') await kv.pipeline([['HDEL', like, cid], ['HSET', dis, cid, '1']]);
    else await kv.pipeline([['HDEL', like, cid], ['HDEL', dis, cid]]);
    const out = await kv.pipeline([['HLEN', like], ['HLEN', dis]]);
    u.send(res, 200, { ok: true, likes: out[0] || 0, dislikes: out[1] || 0, mine: vote });
  } catch (e) {
    u.send(res, 200, { ok: false, error: 'kv' });
  }
};
