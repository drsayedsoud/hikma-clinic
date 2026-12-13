(function () {
  'use strict';
  var API = '/api';
  var root = document.documentElement;
  var CASES = ['c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08'];

  function rnd() {
    try {
      if (window.crypto && crypto.getRandomValues) {
        var a = new Uint8Array(8); crypto.getRandomValues(a);
        return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      }
    } catch (e) {}
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  var CID = lsGet('hikma-cid');
  if (!CID) { CID = 'c' + rnd(); lsSet('hikma-cid', CID); }
  var SID = ssGet('hikma-sid');
  if (!SID) { SID = 's' + rnd(); ssSet('hikma-sid', SID); }

  function post(path, data) {
    return fetch(API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .catch(function () { return { ok: false, offline: true }; });
  }

  /* ---------- analytics ---------- */
  var t0 = Date.now();
  function startAnalytics() {
  post('/track', { t: 'pv', clientId: CID, sessionId: SID });

  var seen = {};
  function seenKey(s) { return 'hikma-sec-' + s; }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        if (!id || seen[id] || ssGet(seenKey(id))) return;
        seen[id] = 1; ssSet(seenKey(id), '1');
        post('/track', { t: 'sec', section: id, clientId: CID, sessionId: SID });
      });
    }, { threshold: 0.15 });
    ['services', 'cases', 'sterile', 'visit', 'doctor', 'ask'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }
  function sendDwell() {
    var ms = Date.now() - t0;
    if (ms < 1200) return;
    try {
      var body = JSON.stringify({ t: 'dwell', ms: ms, clientId: CID, sessionId: SID });
      var blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon && navigator.sendBeacon(API + '/track', blob)) return;
    } catch (e) {}
    fetch(API + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: 'dwell', ms: ms, clientId: CID, sessionId: SID }), keepalive: true });
  }
  window.addEventListener('pagehide', sendDwell);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') sendDwell(); });
  }

  /* ---------- likes / comments ---------- */
  var THUMB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10.6v9.4H4.6A1.6 1.6 0 0 1 3 18.4v-6.2a1.6 1.6 0 0 1 1.6-1.6H7Zm0 0 4.1-7.1c.3-.5.9-.8 1.5-.8h.5c1 0 1.8 1 1.6 2l-.6 3h4.5c1.4 0 2.4 1.3 2 2.6l-1.6 6.2c-.2.9-1 1.5-1.9 1.5H7"/></svg>';

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }

  function el(html) {
    var d = document.createElement('div');
    d.innerHTML = html.trim();
    return d.firstChild;
  }

  function build(caseId, data) {
    var fig = document.querySelector('figure.case[data-case="' + caseId + '"]');
    if (!fig || fig.querySelector('.csoc')) return;

    var box = el('<div class="csoc">' +
      '<div class="csoc-acts">' +
      '<button class="csoc-b like" type="button" data-vote="like" aria-pressed="false" aria-label="أعجبني">' + THUMB + '<span class="n">' + ar(data.likes || 0) + '</span></button>' +
      '<button class="csoc-b dis" type="button" data-vote="dislike" aria-pressed="false" aria-label="لم يعجبني">' + THUMB + '<span class="n">' + ar(data.dislikes || 0) + '</span></button>' +
      '<button class="csoc-b cmt" type="button" data-toggle>تعليقات<span class="n">' + ar(data.comments ? data.comments.length : 0) + '</span></button>' +
      '</div>' +
      '<form class="csoc-form" hidden>' +
      '<input name="name" maxlength="40" placeholder="اسمك (اختياري)" autocomplete="name">' +
      '<textarea name="text" maxlength="500" rows="3" placeholder="اكتب تعليقك هنا" required></textarea>' +
      '<div class="csoc-form-row"><button type="submit" class="csoc-send">ابعت</button><span class="csoc-note">تعليقك هيظهر بعد موافقة الدكتور.</span></div>' +
      '</form>' +
      '<p class="csoc-msg" hidden></p>' +
      '<ul class="csoc-list"></ul>' +
      '</div>');
    fig.appendChild(box);

    var like = box.querySelector('.like'), dis = box.querySelector('.dis');
    var list = box.querySelector('.csoc-list'), msg = box.querySelector('.csoc-msg');
    var form = box.querySelector('.csoc-form');
    var toggle = box.querySelector('[data-toggle]');
    var myVote = lsGet('hikma-vote-' + caseId) || 'none';

    function paint(v, l, d) {
      myVote = v;
      like.setAttribute('aria-pressed', v === 'like' ? 'true' : 'false');
      dis.setAttribute('aria-pressed', v === 'dislike' ? 'true' : 'false');
      if (typeof l === 'number') like.querySelector('.n').textContent = ar(l);
      if (typeof d === 'number') dis.querySelector('.n').textContent = ar(d);
    }
    paint(myVote, data.likes || 0, data.dislikes || 0);

    function vote(v) {
      var next = myVote === v ? 'none' : v;
      lsSet('hikma-vote-' + caseId, next);
      paint(next);
      post('/vote', { caseId: caseId, vote: next, clientId: CID }).then(function (r) {
        if (r && r.ok) paint(next, r.likes, r.dislikes);
      });
    }
    like.addEventListener('click', function () { vote('like'); });
    dis.addEventListener('click', function () { vote('dislike'); });

    toggle.addEventListener('click', function () {
      form.hidden = !form.hidden;
      if (!form.hidden) form.querySelector('textarea').focus();
    });

    (data.comments || []).forEach(function (c) {
      var li = el('<li><b></b><span></span></li>');
      li.querySelector('b').textContent = c.name || 'زائر';
      li.querySelector('span').textContent = c.text;
      list.appendChild(li);
    });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var text = form.querySelector('textarea').value.trim();
      if (text.length < 2) return;
      var btn = form.querySelector('.csoc-send');
      btn.disabled = true;
      post('/comment', { caseId: caseId, name: form.querySelector('input').value, text: text, clientId: CID }).then(function (r) {
        btn.disabled = false;
        msg.hidden = false;
        if (r && r.ok) {
          form.reset(); form.hidden = true;
          msg.textContent = 'وصلنا تعليقك، هيظهر هنا بعد موافقة الدكتور.';
        } else if (r && r.error === 'slow_down') {
          msg.textContent = 'استنى شوية قبل ما تبعت تعليق تاني.';
        } else if (r && r.error === 'rate') {
          msg.textContent = 'محاولات كتير، جرّب تاني بعد شوية.';
        } else {
          msg.textContent = 'مقدرناش نبعت التعليق دلوقتي، جرّب تاني.';
        }
      });
    });
  }

  post('/social', { action: 'summary' }).then(function (d) {
    if (!d || !d.ok || !d.configured || !d.cases) return;
    CASES.forEach(function (c) { if (d.cases[c]) build(c, d.cases[c]); });
    startAnalytics();
  });
})();
