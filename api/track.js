'use strict';
const kv = require('./_kv');
const u = require('./_util');
module.exports = async function (req, res) {
  if (req.method !== 'POST') return u.send(res, 405, { ok: false, error: 'method' });
  const b = u.body(req);
  const t = u.str(b.t, 8);
  const cid = u.str(b.clientId, 64);
  const sid = u.str(b.sessionId, 64);
  const d = u.day();
  if (!kv.configured()) return u.send(res, 200, { ok: false, configured: false });
  try {
    if (t === 'pv') {
      if (cid.length < 8 || sid.length < 8) return u.send(res, 400, { ok: false, error: 'bad_request' });
      const first = await kv.cmd('SET', 'hk:sess:' + sid, '1', 'NX', 'EX', '1800');
      const cmds = [['SADD', 'hk:uniq:' + d, cid], ['INCR', 'hk:pv:' + d]];
      if (first !== null) cmds.push(['INCR', 'hk:sess:' + d]);
      await kv.pipeline(cmds);
      await kv.pipeline([['EXPIRE', 'hk:uniq:' + d, 7776000], ['EXPIRE', 'hk:pv:' + d, 7776000], ['EXPIRE', 'hk:sess:' + d, 7776000]]);
    } else if (t === 'sec') {
      const s = u.str(b.section, 20);
      if (u.SECTIONS.indexOf(s) < 0) return u.send(res, 400, { ok: false, error: 'bad_request' });
      await kv.pipeline([['HINCRBY', 'hk:sec:' + d, s, 1], ['EXPIRE', 'hk:sec:' + d, 7776000]]);
    } else if (t === 'dwell') {
      const ms = Math.max(0, Math.min(3600000, Math.round(Number(b.ms) || 0)));
      if (!ms) return u.send(res, 200, { ok: true });
      await kv.pipeline([['INCRBY', 'hk:dwell:' + d, ms], ['INCR', 'hk:dwelln:' + d],
        ['EXPIRE', 'hk:dwell:' + d, 7776000], ['EXPIRE', 'hk:dwelln:' + d, 7776000]]);
    } else {
      return u.send(res, 400, { ok: false, error: 'bad_request' });
    }
    u.send(res, 200, { ok: true });
  } catch (e) {
    u.send(res, 200, { ok: false, error: 'kv' });
  }
};
