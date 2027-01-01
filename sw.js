var C = 'nafe-android-shell-v100';
var FILES = ['index.html','app1.js','app2.js','config.js','shim.js','manifest.webmanifest','pos-scan.js','receipt-lines-safe.js','pos-scan-worker.js','zxing.min.js','css/base.css','js/sections/attendance.js','js/sections/attendance.fallback.js','js/manifest.json','js/loader.js'];
var CDN = ['https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js','https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js','https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js'];
/* 171: الملفات الأساسية تتجاب من الشبكة الأول (زي index.html) — قبل كده الصفحة كانت بتتحدث والجافاسكريبت يفضل من الكاش */
var NETFIRST = ['index.html','config.js','app1.js','app2.js','shim.js'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(function (k) {
    return Promise.all(FILES.map(function (f) {
      return fetch(f, { cache: 'reload' }).then(function (r) { if (r && r.ok) return k.put(f, r); }).catch(function () {});
    }).concat(CDN.map(function (u) {
      return fetch(u, { mode: 'no-cors' }).then(function (r) { return k.put(u, r); }).catch(function () {});
    })));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (x) { return (x.startsWith('nafe-android-shell-') || x === 'nafe-shell-v15') && x !== C; }).map(function (x) { return caches.delete(x); }));
  }).then(function () { return self.clients.claim(); }));
});

function fromCache(key) { return caches.open(C).then(function (k) { return k.match(key, { ignoreSearch: true }); }); }

function networkFirst(req, key) {
  return new Promise(function (res) {
    var done = false;
    var t = setTimeout(function () { fromCache(key).then(function (c) { if (c && !done) { done = true; res(c); } }); }, 4000);
    fetch(req).then(function (x) {
      clearTimeout(t);
      if (x && x.ok) { var y = x.clone(); caches.open(C).then(function (k) { k.put(key, y); }); }
      if (!done) { done = true; res(x); }
    }).catch(function () {
      clearTimeout(t);
      fromCache(key).then(function (c) { if (!done) { done = true; res(c || new Response('أوفلاين ومفيش نسخة محفوظة لسه. افتح التطبيق بالنت مرة واحدة', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); } });
    });
  });
}

function cacheFirst(req, key) {
  return fromCache(key).then(function (c) {
    var net = fetch(req).then(function (x) { if (x && x.ok) { var y = x.clone(); caches.open(C).then(function (k) { k.put(key, y); }); } return x; }).catch(function () { return null; });
    return c || net.then(function (x) { return x || new Response('', { status: 504 }); });
  });
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  var same = u.origin === self.location.origin;
  var cdn = /(^|\.)(jsdelivr\.net|unpkg\.com)$/.test(u.hostname);
  if (!same && !cdn) return;
  if (r.mode === 'navigate') { e.respondWith(networkFirst(r, 'index.html')); return; }
  if (cdn) { e.respondWith(fromCache(r).then(function (c) { return c || fetch(r).then(function (x) { var y = x.clone(); caches.open(C).then(function (k) { k.put(r, y); }); return x; }); })); return; }
  /* 154: الكاش لملفاتنا اللي في FILES بس — أي مسار تاني (زي ملفات تحديث الوحدات) يروح للشبكة.
     قبل كده المفتاح كان اسم الملف بس، فأي modules.json من أي مسار كان بياخد نسخة التطبيق. */
  var sc = '/'; try { sc = new URL(self.registration.scope).pathname; } catch (err) {}
  var rel = (u.pathname.indexOf(sc) === 0) ? u.pathname.slice(sc.length) : '';
  if (FILES.indexOf(rel) < 0) return;
  if (NETFIRST.indexOf(rel) >= 0) { e.respondWith(networkFirst(r, rel)); return; }
  e.respondWith(cacheFirst(r, rel));
});
