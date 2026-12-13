'use strict';
const CASES = ['c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08'];
const SECTIONS = ['services', 'cases', 'sterile', 'visit', 'doctor', 'ask'];
function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  return {};
}
function ip(req) {
  const h = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '';
  return String(h).split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || 'unknown';
}
function str(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function multiline(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').replace(/\r\n/g, '\n').trim().slice(0, max);
}
function day() {
  const d = new Date(Date.now() + 2 * 3600 * 1000); // Africa/Cairo (UTC+2)
  return d.toISOString().slice(0, 10);
}
function days(n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(new Date(Date.now() + 2 * 3600 * 1000 - i * 86400000).toISOString().slice(0, 10));
  return out;
}
module.exports = { CASES: CASES, SECTIONS: SECTIONS, send: send, body: body, ip: ip, str: str, multiline: multiline, day: day, days: days };
