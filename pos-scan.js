/* Product scan only. Coupons and invoice lookup keep their separate inputs. */
const POS_SCAN = (() => {
  const LOOKUP_MS = 4000, CAMERA_MS = 20000, MAX_KEY = 180;
  const digits = (x) => String(x ?? '').replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c));
  const key = x => digits(x).trim().toLowerCase();
  const $s = id => document.getElementById(id);
  let db, owner = '', generation = 0, revision = 0, snapshot = false, source = 'none';
  const cryptoKeys = new Map();
  let keys = new Map(), byCode = new Map(), req, camera, nextServerCode;

  function localDb() {
    if (!db) db = new Promise((resolve, reject) => {
      const r = indexedDB.open('nafe-pos-scan-v1', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('catalog');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return db;
  }
  async function record(id, value) {
    const d = await localDb();
    return new Promise((resolve, reject) => {
      const tx = d.transaction('catalog', value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('catalog');
      const r = value === undefined ? store.get(id) : store.put(value, id);
      tx.oncomplete = () => resolve(r.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  function cipher(id) {
    if (!cryptoKeys.has(id)) cryptoKeys.set(id, (async () => {
      const saved = await record('key:' + id);
      if (saved) return saved;
      const k = await crypto.subtle.generateKey({ name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']);
      await record('key:' + id, k); return k;
    })());
    return cryptoKeys.get(id);
  }
  async function readRows(id) {
    const saved = await record('rows:' + id);
    if (!saved) return null;
    const extra = new TextEncoder().encode(id);
    const plain = await crypto.subtle.decrypt({ name:'AES-GCM', iv:saved.iv, additionalData:extra }, await cipher(id), saved.data);
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function saveRows(id, rows, rev) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), extra = new TextEncoder().encode(id);
    const data = await crypto.subtle.encrypt({ name:'AES-GCM', iv, additionalData:extra }, await cipher(id), new TextEncoder().encode(JSON.stringify(rows)));
    if (id === owner && rev === revision) await record('rows:' + id, { iv, data });
  }
  function index(rows, where) {
    const codes = new Map(), aliases = new Map();
    const set = (value, item) => {
      const id = key(value);
      if (!id || id.length > MAX_KEY) return;
      if (!aliases.has(id)) aliases.set(id, new Map());
      aliases.get(id).set(key(item.code), item);
    };
    for (const p of rows) {
      if (!p || !key(p.code)) continue;
      codes.set(key(p.code), p);
      [p.code, p.barcode, p.barCode, p.Barcode, p.serial, ...(Array.isArray(p.barcodes) ? p.barcodes : []), ...String(p.kw || '').split(/[,،;\s]+/)].forEach(x => set(x, p));
    }
    keys = aliases; byCode = codes; snapshot = true; source = where;
  }
  function safe(p, server = false) {
    if (!p || !key(p.code) || !p.name) return null;
    const price = server ? p.price : p.retailPrice, stock = server ? p.qty : p.stock;
    if (price == null || price === '' || stock == null || stock === '' || !Number.isFinite(+price) || !Number.isFinite(+stock) || +price < 0) return null;
    return { code:p.code, name:String(p.name), stock:+stock, retailPrice:+price,
      category:String((server ? p.cat : p.category) || 'عام'), warehouseStock:Math.max(0, Number(p.warehouseStock) || 0),
      floor:server ? (Number(p.floor) || Number(p.minOfferPrice) || +price) : (Number(p.floor) || Number(p.minOfferPrice) || 0),
      serial:p.serial, barcode:p.barcode || p.barCode || p.Barcode, barcodes:p.barcodes, kw:p.kw };
  }
  function start(user, isMaster) {
    reset(); if (!user) return;
    const g = generation;
    const id = owner = JSON.stringify([location.pathname.startsWith('/nafe-app/v2-test') ? '/nafe-app/v2-test' : location.pathname.replace(/index\.html$/, ''), String(user), !!isMaster]);
    readRows(id).then(rows => { if (g === generation && !snapshot && Array.isArray(rows)) {
      index(rows, 'disk');
      for (const it of SQ.items) if (it.st !== 'done') {
        for (const l of it.meta?.sold || []) {
          const p = byCode.get(key(l.code));
          if (p && !l.isCustom) p.stock = Math.max(0, p.stock - Math.max(1, parseInt(l.qty, 10) || 1));
        }
      }
    } }).catch(() => {});
  }
  function update(rows, rawRows) {
    if (!owner || !Array.isArray(rows)) return;
    index(rows, 'live');
    const items = (rawRows || rows).map(p => safe(p)).filter(Boolean);
    saveRows(owner, items, ++revision).catch(() => {});
  }
  function message(text, again = null) {
    nextServerCode = again;
    $s('posScanStatus').textContent = text;
    $s('posScanRetry').hidden = !again;
    $s('posScanCancel').hidden = !req;
  }
  function cancelRequest(announce) {
    if (!req) return;
    const { ctrl, timer } = req;
    req = null; clearTimeout(timer); ctrl.abort();
    if (announce) message('اتلغى البحث');
  }
  function add(p) {
    const fallback = source === 'live' ? safe(p) : p;
    if (!fallback) return message('بيانات الصنف ناقصة. جرّب البحث بالاسم.');
    if (!byCode.has(key(fallback.code))) byCode.set(key(fallback.code), fallback);
    if (addToCart(fallback.code, fallback)) {
      $s('posScanCode').value = '';
      message('اتضاف للفاتورة: ' + fallback.name);
    } else message('الصنف ماتضافش. راجع الكمية المتاحة.');
  }
  function submit(raw = $s('posScanCode').value, forceServer = false) {
    if (camera) closeCam();
    cancelRequest(false);
    const code = digits(raw).trim();
    if (!code || code.length > MAX_KEY) return message('اكتب أو امسح كود صنف صحيح');
    $s('posScanCode').value = code;
    const matches = keys.get(key(code));
    if (matches && matches.size === 1) return add(matches.values().next().value);
    if (matches && matches.size > 1) return message('الكود مرتبط بأكتر من صنف. اختار الصنف من البحث بالاسم أو استخدم كود المحل.');
    if (!navigator.onLine) return message(snapshot ? 'الكود مش موجود في الأصناف المحفوظة على الجهاز' : 'مفيش أصناف محفوظة لسه. جرّب البحث بالاسم أو وصل النت.');
    if (snapshot && !forceServer) return message('الكود مش موجود في الأصناف المحفوظة', code);
    if (!window.NafePosLookup) return message('البحث على السيرفر مش متاح هنا. جرّب البحث بالاسم.');
    const ctrl = new AbortController(), r = req = { ctrl, timer:null };
    r.timer = setTimeout(() => { if (req === r) { cancelRequest(false); message('الشبكة بطيئة، جرّب تاني', code); } }, LOOKUP_MS);
    message('جاري البحث عن الكود...');
    Promise.resolve().then(() => window.NafePosLookup(code, ctrl.signal)).then(res => {
      if (req !== r) return;
      cancelRequest(false);
      if (!res?.success) return message(res?.code === 'AUTH' ? 'سجّل دخول من جديد للبحث على السيرفر' : 'تعذر البحث. جرّب تاني.', code);
      const list = Array.isArray(res.list) ? res.list : [];
      if (list.length > 1) return message('الكود مرتبط بأكتر من صنف. استخدم البحث بالاسم.');
      if (!list.length) return message('الكود مش موجود');
      const p = safe(list[0], true);
      if (!p) return message('بيانات الصنف ناقصة. جرّب البحث بالاسم.');
      add(p);
    }).catch(() => { if (req === r) { cancelRequest(false); message('تعذر الاتصال. جرّب تاني.', code); } });
  }
  const host = () => $s('posScanHome');
  let pane;
  function cameraMsg(text) { $s('posCamStatus').textContent = text; }
  function stopStream(stream) { stream?.getTracks().forEach(t => t.stop()); }
  function closeCam() {
    const c = camera; camera = null;
    if (c) {
      clearTimeout(c.deadline); clearTimeout(c.frame); clearTimeout(c.previewDeadline);
      c.worker?.terminate(); stopStream(c.stream);
    }
    const v = $s('posScanVideo');
    if (v) { v.pause(); v.srcObject = null; }
    if (pane) { pane.hidden = true; host()?.appendChild(pane); }
  }
  function attach(mode, anchor) {
    closeCam(); pane = $s('posScanPane');
    if (!pane) return null;
    const target = anchor?.closest('[data-scan-host]') || host();
    if (!target) return null;
    target.appendChild(pane); pane.hidden = false;
    const c = camera = { mode, worker:null, stream:null, frame:null, deadline:null, previewDeadline:null };
    $s('posCamTorch').hidden = true; $s('posCamTorch').textContent = 'شغّل الفلاش';
    $s('posCamSettings').hidden = true;
    $s('posCamPhoto').value = '';
    $s('posScanVideo').hidden = true;
    return c;
  }
  function previewError(c, text, denied = false) {
    if (camera !== c) return;
    clearTimeout(c.previewDeadline); clearTimeout(c.deadline); c.deadline = null; clearTimeout(c.frame);
    c.worker?.terminate(); c.worker = null; stopStream(c.stream); c.stream = null;
    const v = $s('posScanVideo'); v.pause(); v.srcObject = null; v.hidden = true;
    $s('posCamTorch').hidden = true;
    $s('posCamSettings').hidden = !(denied && window.NafeApp?.openSettings);
    cameraMsg(text);
  }
  function firstFrame(v, c) {
    // srcObject must be attached before metadata can load. Decode only after playback presents a frame.
    let initialized = false;
    const finish = () => { if (!initialized && camera === c && c.stream) { initialized = true; clearTimeout(c.previewDeadline); $s('posScanVideo').hidden = false; startDecoder(c, v); } };
    c.previewDeadline = setTimeout(() => previewError(c, 'الكاميرا فتحت بس مفيش صورة. اقفلها وافتحها تاني أو اختار صورة للكود.'), 4500);
    const watch = () => {
      if (camera !== c || !c.stream || initialized) return;
      if (v.videoWidth > 0 && v.readyState >= 2 && (v.currentTime > 0 || (v.getVideoPlaybackQuality?.().totalVideoFrames || 0) > 0)) return finish();
      c.frame = setTimeout(watch, 80);
    };
    v.addEventListener('loadedmetadata', () => { if (camera === c) cameraMsg('جاري عرض صورة الكاميرا...'); }, { once:true });
    if (typeof v.requestVideoFrameCallback === 'function') v.requestVideoFrameCallback(finish);
    // Keep the element visible during frame presentation so WebView cannot suspend its compositor.
    v.hidden = false; v.srcObject = c.stream;
    v.play().then(watch).catch(() => previewError(c, 'تعذر عرض صورة الكاميرا. اقفلها وافتحها تاني أو اختار صورة.'));
  }
  function workerFor(c, result) {
    if (typeof Worker !== 'function' || typeof createImageBitmap !== 'function') {
      previewError(c, 'قارئ الكاميرا مش متاح. اكتب الكود في الخانة.'); return false;
    }
    c.worker?.terminate();
    try { c.worker = new Worker(new URL('pos-scan-worker.js', document.baseURI)); }
    catch (_) { previewError(c, 'تعذر تشغيل قارئ الكاميرا. اكتب الكود.'); return false; }
    c.worker.onerror = () => previewError(c, 'تعذر تشغيل قارئ الكاميرا. اكتب الكود.');
    c.worker.onmessage = e => {
      if (camera !== c) return;
      if (e.data.error) return previewError(c, 'تعذر تشغيل قارئ الكاميرا. اكتب الكود.');
      const code = String(e.data.code || '').trim();
      if (code) { const mode = c.mode; closeCam(); route(mode, code); }
      else result();
    };
    return true;
  }
  function startDecoder(c, v) {
    if (camera !== c || !c.stream || !workerFor(c, () => { c.frame = setTimeout(frame, 125); })) return;
    const frame = async () => {
      if (camera !== c || !c.stream) return;
      try {
        if (!v.videoWidth || !v.videoHeight) { c.frame = setTimeout(frame, 120); return; }
        const resizeWidth = Math.min(v.videoWidth, 720);
        const img = await createImageBitmap(v, { resizeWidth, resizeHeight:Math.max(1, Math.round(v.videoHeight * resizeWidth / v.videoWidth)) });
        if (camera !== c || !c.stream) { img.close(); return; }
        c.worker.postMessage({ img }, [img]);
      } catch (_) { previewError(c, 'تعذرت قراءة صورة الكاميرا. اكتب الكود أو اختار صورة.'); }
    };
    cameraMsg('الكاميرا شغالة. وجّهها ناحية الباركود أو QR. لو الصورة ضلمة، شغّل الفلاش إن كان متاح.');
    frame();
  }
  async function scan(mode = 'pos', anchor = null) {
    cancelRequest(true);
    const c = attach(mode, anchor);
    if (!c) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return previewError(c, 'الكاميرا مش متاحة هنا. اختار صورة للكود أو اكتبه.');
    cameraMsg('جاري فتح الكاميرا...');
    c.deadline = setTimeout(() => previewError(c, 'وقت المسح خلص. اقفل الكاميرا وافتحها تاني أو اختار صورة.'), CAMERA_MS);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:{ ideal:'environment' }, width:{ ideal:640 }, height:{ ideal:480 } } });
      if (camera !== c || !c.deadline || c.photo) { stopStream(stream); return; }
      c.stream = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.addEventListener('ended', () => { if (c.stream) previewError(c, 'الكاميرا اتقفلت. افتحها تاني أو اختار صورة.'); }, { once:true });
        try { $s('posCamTorch').hidden = !track.getCapabilities?.()?.torch; } catch (_) {}
      }
      const v = $s('posScanVideo'); v.autoplay = v.muted = v.defaultMuted = v.playsInline = true;
      firstFrame(v, c);
    } catch (e) { previewError(c, 'تعذر فتح الكاميرا. اسمح بالإذن أو اختار صورة للكود.', /NotAllowed|Security/.test(e?.name || '')); }
  }
  async function choosePhoto(input) {
    const c = camera, f = input.files?.[0]; input.value = '';
    if (!c || !f) return;
    if (f.size > 12000000) return cameraMsg("الصورة كبيرة. اختار صورة أصغر للكود.");
    c.photo = true;
    clearTimeout(c.frame); clearTimeout(c.previewDeadline); stopStream(c.stream); c.stream = null;
    const v = $s('posScanVideo'); v.pause(); v.srcObject = null; v.hidden = true;
    $s('posCamTorch').hidden = true;
    cameraMsg('جاري قراءة الصورة...');
    clearTimeout(c.deadline);
    c.deadline = setTimeout(() => previewError(c, 'وقت قراءة الصورة خلص. اختار صورة أوضح أو اكتب الكود.'), 4000);
    if (!workerFor(c, () => previewError(c, 'مقدرتش أقرأ الكود. اختار صورة أوضح أو اكتبه.'))) return;
    try {
      const img = await createImageBitmap(f);
      if (camera !== c || !c.worker) { img.close(); return; }
      c.worker.postMessage({ img }, [img]);
    } catch (_) { previewError(c, 'تعذر فتح الصورة. اختار صورة تانية أو اكتب الكود.'); }
  }
  async function torch() {
    const c = camera, track = c?.stream?.getVideoTracks()[0];
    if (!track) return;
    try { const next = !c.torch; await track.applyConstraints({ advanced:[{torch:next}] }); if (camera === c) { c.torch = next; $s('posCamTorch').textContent = next ? 'اقفل الفلاش' : 'شغّل الفلاش'; } }
    catch (_) { if (camera === c) cameraMsg('الفلاش مش متاح. جرّب إضاءة أقوى.'); }
  }
  function match(raw) { const found = keys.get(key(raw)); return found?.size === 1 ? found.values().next().value : null; }
  function route(mode, code) { if (mode === 'pos') submit(code); else handleUnifiedScan_(mode, code, match(code)); }
  function clearModal() { if (pane && $s('modalBody')?.contains(pane)) closeCam(); }
  function reset() {
    closeCam(); cancelRequest(false); owner = ''; generation++; keys = new Map(); byCode = new Map(); snapshot = false; source = 'none';
    if ($s('posScanStatus')) message('');
  }
  window.addEventListener('pagehide', () => { closeCam(); cancelRequest(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && camera) closeCam(); });
  return { start, update, reset, submit, scan, choosePhoto, torch, close:closeCam, clearModal, leave:() => { if (camera) closeCam(); if (req) cancelRequest(true); }, cancel:() => cancelRequest(true), redo:() => submit(nextServerCode, true), product:c => byCode.get(key(c)) };
})();
