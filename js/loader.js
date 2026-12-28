/* ===== نافع ١٢ — 154: محمّل وحدة الحضور — تحديث الوحدة من جوه التطبيق من غير APK =====
   بيشتغل بدل المحمّل القديم اللي في app2.js (بيمنعه بـ __nfAttLazy).
   الترتيب: وحدة محدّثة محفوظة على الجهاز → الملف المرفق في البناء → نسخة الرجوع.
   أي فشل في أي خطوة بيرجّع للملف المرفق، وعمره ما بيمنع فتح الحضور. */
(function () {
  if (window.__nfAttLazyV2) return;
  window.__nfAttLazyV2 = 1;
  window.__nfAttLazy = 1; /* بيمنع المحمّل القديم (app2.js) من إنه يعرّف الدوال تاني */

  var SEC = 'attendance';
  var SHIPPED_MAN = 'js/manifest.json';
  var SHIPPED = 'js/sections/attendance.js';
  var FALLBACK = 'js/sections/attendance.fallback.js';
  var LS = 'nafe_att_mod_v1';
  var TIMEOUT = 8000;

  /* ---------- sha256 من غير crypto.subtle — شغال في أي WebView ---------- */
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) {
    var out = [], i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var c2 = s.charCodeAt(++i), cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
    }
    return out;
  }
  function sha256(str) {
    var b = utf8(String(str)), l = b.length, words = [], i, j;
    b.push(0x80);
    while (b.length % 64 !== 56) b.push(0);
    var bits = l * 8, hi = Math.floor(bits / 4294967296), lo = bits >>> 0;
    b.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    for (i = 0; i < b.length; i += 4) words.push(((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0);
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var w = new Array(64), a, bb, c, d, e, f, g, h, t1, t2, s0, s1, ch, maj;
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (i = 0; i < words.length; i += 16) {
      for (j = 0; j < 16; j++) w[j] = words[i + j] >>> 0;
      for (j = 16; j < 64; j++) {
        s0 = rr(w[j - 15], 7) ^ rr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        s1 = rr(w[j - 2], 17) ^ rr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }
      a = H[0]; bb = H[1]; c = H[2]; d = H[3]; e = H[4]; f = H[5]; g = H[6]; h = H[7];
      for (j = 0; j < 64; j++) {
        s1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25); ch = (e & f) ^ (~e & g);
        t1 = (h + s1 + ch + K[j] + w[j]) >>> 0;
        s0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22); maj = (a & bb) ^ (a & c) ^ (bb & c);
        t2 = (s0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + bb) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = '';
    for (i = 0; i < 8; i++) out += ('00000000' + H[i].toString(16)).slice(-8);
    return out;
  }
  window.__nfSha256 = sha256; /* للتشخيص والاختبار */

  /* ---------- أدوات ---------- */
  function mark(k, v) { try { document.documentElement.setAttribute(k, v); } catch (e) {} }
  function ver(x) { var n = parseInt(String(x == null ? '' : x).replace(/[^0-9]/g, ''), 10); return isFinite(n) ? n : 0; }
  function cacheGet() { try { var o = JSON.parse(localStorage.getItem(LS) || 'null'); return (o && o.code && o.sha && o.v) ? o : null; } catch (e) { return null; } }
  function cacheSet(o) { try { if (o) localStorage.setItem(LS, JSON.stringify(o)); else localStorage.removeItem(LS); } catch (e) {} }
  function remoteBase() { var b = String(window.NF_REMOTE || '').trim(); if (!b) return ''; return b.charAt(b.length - 1) === '/' ? b : b + '/'; }
  function report(msg) {
    try {
      if (typeof runServerQuiet === 'function' && typeof STATE !== 'undefined' && STATE && STATE.password) {
        runServerQuiet('appErrorReport', { where: 'att-loader', message: String(msg).slice(0, 300) }, STATE.password);
      }
    } catch (e) {}
  }
  function get(url) {
    return new Promise(function (res) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; res(null); } }, TIMEOUT);
      try {
        fetch(url, { cache: 'no-store' }).then(function (r) { return r && r.ok ? r.text() : null; })
          .then(function (x) { if (done) return; done = true; clearTimeout(t); res(x); })
          .catch(function () { if (done) return; done = true; clearTimeout(t); res(null); });
      } catch (e) { if (!done) { done = true; clearTimeout(t); res(null); } }
    });
  }
  function getJson(url) { return get(url).then(function (t) { try { return t ? JSON.parse(t) : null; } catch (e) { return null; } }); }
  function shippedManifest() { return getJson(SHIPPED_MAN + '?t=' + Date.now()).then(function (j) { return j || {}; }); }

  /* ---------- فحص التحديث: بينزّل الوحدة بس لو النسخة البعيدة أحدث ---------- */
  var LAST = null;
  function checkForUpdate() {
    var base = remoteBase();
    if (!base) return Promise.resolve({ ok: false, why: 'no-remote' });
    return Promise.all([shippedManifest(), getJson(base + 'modules.json?t=' + Date.now())]).then(function (a) {
      var sh = a[0] || {}, rem = a[1] || {};
      if (!rem || !rem.sections || !rem.sections[SEC]) return { ok: false, why: 'no-remote-manifest' };
      var sec = rem.sections[SEC] || {};
      var shippedV = ver(((sh.sections || {})[SEC] || {}).version);
      var remV = ver(sec.version);
      if ((rem.bad || []).indexOf(SEC) >= 0) { cacheSet(null); return { ok: false, why: 'bad-listed' }; }
      if (ver(rem.minShell) > ver(window.NF_BUILD)) return { ok: false, why: 'shell-too-old' };
      if (!(remV > shippedV)) {
        var c0 = cacheGet(); if (c0 && ver(c0.v) <= shippedV) cacheSet(null); /* البناء بقى فيه النسخة دي → الكاش مالوش لازمة */
        return { ok: false, why: 'up-to-date', v: shippedV };
      }
      var cur = cacheGet();
      if (cur && ver(cur.v) === remV && cur.sha === String(sec.sha256 || '').toLowerCase()) return { ok: true, why: 'already', v: remV };
      return get(base + String(sec.file || SHIPPED) + '?v=' + remV).then(function (txt) {
        if (!txt) { report('تنزيل وحدة الحضور v' + remV + ' فشل'); return { ok: false, why: 'download-failed' }; }
        var h = sha256(txt);
        if (sec.sha256 && h !== String(sec.sha256).toLowerCase()) { report('وحدة الحضور v' + remV + ': الهاش مش مطابق'); return { ok: false, why: 'sha-mismatch' }; }
        cacheSet({ v: remV, sha: h, code: txt, at: Date.now() });
        return { ok: true, why: 'updated', v: remV };
      });
    }).catch(function () { return { ok: false, why: 'error' }; }).then(function (r) { LAST = r; return r; });
  }
  window.nfAttUpdateCheck = function () { return checkForUpdate(); };
  window.nfAttStatus = function () {
    var c = cacheGet();
    return { build: window.NF_BUILD || '', remote: remoteBase(), cached: c ? { v: c.v, sha: c.sha, at: c.at } : null, last: LAST };
  };

  /* ---------- تحميل الوحدة ---------- */
  function useCached() {
    var c = cacheGet();
    if (!c) return Promise.resolve(false);
    if (sha256(c.code) !== c.sha) { cacheSet(null); report('كاش وحدة الحضور تلف — اتمسح'); return Promise.resolve(false); }
    return new Promise(function (res) {
      var u = '';
      try {
        var blob = new Blob([c.code], { type: 'application/javascript' });
        u = URL.createObjectURL(blob);
        var s = document.createElement('script');
        s.src = u;
        s.async = true;
        s.onload = function () {
          try { if (u) URL.revokeObjectURL(u); } catch (e) {}
          if (window.__nfAttModuleReady) { mark('data-att-src', 'cache-v' + c.v); res(true); }
          else { cacheSet(null); report('كاش وحدة الحضور v' + c.v + ' مفيهوش الوحدة'); res(false); }
        };
        s.onerror = function () { cacheSet(null); report('تشغيل وحدة الحضور من الكاش فشل'); res(false); };
        document.head.appendChild(s);
      } catch (e) { cacheSet(null); report('Blob مش متاح — رجعنا للملف المرفق'); res(false); }
    });
  }
  function useFile(f, tag) {
    return new Promise(function (res) {
      try {
        var s = document.createElement('script');
        s.src = f + '?v=' + (window.NF_BUILD || '154');
        s.async = true;
        s.onload = function () { mark('data-att-src', tag); res(!!window.__nfAttModuleReady); };
        s.onerror = function () { res(false); };
        document.head.appendChild(s);
      } catch (e) { res(false); }
    });
  }

  var P = null;
  window.nfAttEnsure = function () {
    if (window.__nfAttModuleReady) return Promise.resolve(true);
    if (P) return P;
    P = shippedManifest().then(function (sh) {
      var isFb = ((sh.bad || []).indexOf(SEC) >= 0);
      mark('data-att-file', isFb ? 'fallback' : 'main');
      if (isFb) { cacheSet(null); return useFile(FALLBACK, 'fallback'); }
      return useCached().then(function (ok) {
        if (ok) return true;
        return useFile(SHIPPED, 'shipped').then(function (ok2) {
          if (ok2) return true;
          mark('data-att-file', 'fallback');
          return useFile(FALLBACK, 'fallback');
        });
      });
    }).catch(function () { P = null; return false; });
    return P;
  };
  window.nfAttOpenLazy = function () {
    return window.nfAttEnsure().then(function (ok) {
      if (!ok) {
        try {
          openModal('🕒 الحضور', '<div style="padding:12px;line-height:1.9;">تعذر تحميل وحدة الحضور — تأكد من النت وجرّب تاني.<div style="margin-top:10px;"><button class="btn btn-primary" onclick="nfAttOpenLazy()">🔄 جرّب تاني</button></div></div>');
        } catch (e) {}
        return;
      }
      try { return window.attOpen ? window.attOpen() : null; } catch (e) {}
    });
  };

  /* فحص التحديث في الخلفية — مش بيمنع فتح التطبيق ولا بيعطّله */
  try {
    setTimeout(function () { try { if (navigator.onLine !== false) checkForUpdate(); } catch (e) {} }, 3000);
  } catch (e) {}
})();
