'use strict';
const URL_ = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
function configured() { return Boolean(URL_ && TOKEN); }
async function raw(path, body) {
  const r = await fetch(URL_ + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    throw new Error('kv_' + r.status + ' ' + t.slice(0, 120));
  }
  return r.json();
}
async function cmd() { const j = await raw('', Array.prototype.slice.call(arguments)); return j.result; }
async function pipeline(cmds) { const j = await raw('/pipeline', cmds); return j.map(function (x) { return x && x.result; }); }
module.exports = { configured: configured, cmd: cmd, pipeline: pipeline };
