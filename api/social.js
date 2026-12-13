'use strict';
const kv = require('./_kv');
const u = require('./_util');
module.exports = async function (req, res) {
  if (req.method !== 'POST') return u.send(res, 405, { ok: false, error: 'method' });
  if (!kv.configured()) return u.send(res, 200, { ok: true, configured: false });
  try {
    const cmds = [];
    u.CASES.forEach(function (c) {
      cmds.push(['HLEN', 'hk:like:' + c], ['HLEN', 'hk:dis:' + c], ['LRANGE', 'hk:ok:' + c, '0', '19']);
    });
    const out = await kv.pipeline(cmds);
    const cases = {};
    u.CASES.forEach(function (c, i) {
      const list = (out[i * 3 + 2] || []).map(function (s) {
        try { const o = JSON.parse(s); return { id: o.id, name: o.name, text: o.text, ts: o.ts }; } catch (e) { return null; }
      }).filter(Boolean);
      cases[c] = { likes: out[i * 3] || 0, dislikes: out[i * 3 + 1] || 0, comments: list };
    });
    u.send(res, 200, { ok: true, configured: true, cases: cases });
  } catch (e) {
    u.send(res, 200, { ok: false, configured: true, error: 'kv' });
  }
};
