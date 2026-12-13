'use strict';
const crypto = require('node:crypto');
const kv = require('./_kv');
const u = require('./_util');
module.exports = async function (req, res) {
  if (req.method !== 'POST') return u.send(res, 405, { ok: false, error: 'method' });
  const b = u.body(req);
  const caseId = u.str(b.caseId, 8);
  const name = u.str(b.name, 40);
  const text = u.multiline(b.text, 500);
  const cid = u.str(b.clientId, 64);
  if (u.CASES.indexOf(caseId) < 0 || !text || cid.length < 8) return u.send(res, 400, { ok: false, error: 'bad_request' });
  if (!kv.configured()) return u.send(res, 200, { ok: false, configured: false });
  try {
    const ipRl = 'hk:rl:c:' + u.ip(req);
    const n = await kv.cmd('INCR', ipRl);
    if (n === 1) await kv.cmd('EXPIRE', ipRl, 3600);
    if (n > 8) return u.send(res, 429, { ok: false, error: 'rate' });
    const fresh = await kv.cmd('SET', 'hk:cd:' + cid, '1', 'NX', 'EX', '60');
    if (fresh === null) return u.send(res, 429, { ok: false, error: 'slow_down' });
    const item = { id: crypto.randomBytes(6).toString('hex'), caseId: caseId, name: name || 'زائر', text: text, ts: Date.now() };
    await kv.pipeline([['LPUSH', 'hk:pend', JSON.stringify(item)], ['LTRIM', 'hk:pend', '0', '499']]);
    u.send(res, 200, { ok: true, status: 'pending' });
  } catch (e) {
    u.send(res, 200, { ok: false, error: 'kv' });
  }
};
