'use strict';
const crypto = require('node:crypto');
const kv = require('./_kv');
const u = require('./_util');

function hash(pass) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(pass), salt, 32).toString('hex');
  return 'scrypt$' + salt + '$' + h;
}
function verify(pass, stored) {
  const p = String(stored || '').split('$');
  if (p.length !== 3 || p[0] !== 'scrypt') return false;
  const a = Buffer.from(p[2], 'hex');
  const b = crypto.scryptSync(String(pass), p[1], 32);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = async function (req, res) {
  if (req.method !== 'POST') return u.send(res, 405, { ok: false, error: 'method' });
  if (!kv.configured()) return u.send(res, 200, { ok: false, configured: false });
  const b = u.body(req);
  const action = u.str(b.action, 20);
  try {
    if (action === 'status') {
      const stored = await kv.cmd('GET', 'hk:admin:pass');
      return u.send(res, 200, { ok: true, configured: true, initialized: Boolean(stored) });
    }
    if (action === 'init') {
      const pass = String(b.passcode || '');
      if (pass.length < 6) return u.send(res, 400, { ok: false, error: 'weak' });
      const set = await kv.cmd('SET', 'hk:admin:pass', hash(pass), 'NX');
      if (set === null) return u.send(res, 409, { ok: false, error: 'already' });
      return u.send(res, 200, { ok: true });
    }
    if (action === 'login') {
      const stored = await kv.cmd('GET', 'hk:admin:pass');
      if (!stored) return u.send(res, 409, { ok: false, error: 'not_initialized' });
      const fails = Number(await kv.cmd('GET', 'hk:afail')) || 0;
      if (fails > 8) return u.send(res, 429, { ok: false, error: 'locked' });
      if (!verify(b.passcode, stored)) {
        const n = await kv.cmd('INCR', 'hk:afail');
        if (n === 1) await kv.cmd('EXPIRE', 'hk:afail', 900);
        return u.send(res, 401, { ok: false, error: 'bad_pass' });
      }
      await kv.cmd('DEL', 'hk:afail');
      return u.send(res, 200, { ok: true });
    }
    // every other action needs the passcode
    const stored = await kv.cmd('GET', 'hk:admin:pass');
    if (!stored) return u.send(res, 409, { ok: false, error: 'not_initialized' });
    if (!verify(b.passcode, stored)) return u.send(res, 401, { ok: false, error: 'bad_pass' });

    if (action === 'pending') {
      const raw = await kv.cmd('LRANGE', 'hk:pend', '0', '199');
      const items = (raw || []).map(function (s) {
        try { const o = JSON.parse(s); return { raw: s, id: o.id, caseId: o.caseId, name: o.name, text: o.text, ts: o.ts }; } catch (e) { return null; }
      }).filter(Boolean);
      return u.send(res, 200, { ok: true, pending: items });
    }
    if (action === 'approve' || action === 'reject') {
      const id = u.str(b.id, 40);
      if (!id) return u.send(res, 400, { ok: false, error: 'bad_request' });
      const raw = await kv.cmd('LRANGE', 'hk:pend', '0', '199');
      const hit = (raw || []).find(function (s) { try { return JSON.parse(s).id === id; } catch (e) { return false; } });
      if (!hit) return u.send(res, 404, { ok: false, error: 'not_found' });
      const item = JSON.parse(hit);
      await kv.cmd('LREM', 'hk:pend', '1', hit);
      if (action === 'approve') {
        await kv.pipeline([['LPUSH', 'hk:ok:' + item.caseId, hit], ['LTRIM', 'hk:ok:' + item.caseId, '0', '49']]);
      }
      return u.send(res, 200, { ok: true });
    }
    if (action === 'stats') {
      const n = Math.max(1, Math.min(30, Number(b.days) || 7));
      const list = u.days(n);
      const cmds = [];
      list.forEach(function (d) {
        cmds.push(['GET', 'hk:pv:' + d], ['SCARD', 'hk:uniq:' + d], ['GET', 'hk:sess:' + d],
          ['GET', 'hk:dwell:' + d], ['GET', 'hk:dwelln:' + d], ['HGETALL', 'hk:sec:' + d]);
      });
      cmds.push(['LLEN', 'hk:pend']);
      const out = await kv.pipeline(cmds);
      const days = list.map(function (d, i) {
        const o = i * 6;
        const flat = out[o + 5];
        const sec = {};
        if (Array.isArray(flat)) { for (let k = 0; k + 1 < flat.length; k += 2) sec[flat[k]] = Number(flat[k + 1]) || 0; }
        else if (flat && typeof flat === 'object') { Object.keys(flat).forEach(function (k) { sec[k] = Number(flat[k]) || 0; }); }
        return {
          d: d,
          pv: Number(out[o]) || 0,
          uniq: Number(out[o + 1]) || 0,
          sess: Number(out[o + 2]) || 0,
          dwellMs: Number(out[o + 3]) || 0,
          dwellN: Number(out[o + 4]) || 0,
          sec: sec
        };
      });
      const tot = { pv: 0, uniq: 0, sess: 0, dwellMs: 0, dwellN: 0, sec: {} };
      days.forEach(function (x) {
        tot.pv += x.pv; tot.uniq += x.uniq; tot.sess += x.sess; tot.dwellMs += x.dwellMs; tot.dwellN += x.dwellN;
        Object.keys(x.sec).forEach(function (k) { tot.sec[k] = (tot.sec[k] || 0) + x.sec[k]; });
      });
      return u.send(res, 200, { ok: true, days: days, totals: tot, pending: Number(out[out.length - 1]) || 0 });
    }
    return u.send(res, 400, { ok: false, error: 'bad_action' });
  } catch (e) {
    return u.send(res, 200, { ok: false, error: 'kv' });
  }
};
