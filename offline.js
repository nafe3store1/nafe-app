(function () {
  const DBN = 'nafe-offline';
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const q = indexedDB.open(DBN, 1);
      q.onupgradeneeded = () => { const d = q.result; d.createObjectStore('ops', { keyPath: 'opId' }); d.createObjectStore('cache', { keyPath: 'k' }); };
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store); const r = fn(s); t.oncomplete = () => res(r && r.result !== undefined ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); }
  const opPut = o => tx('ops', 'readwrite', s => s.put(o));
  const opDel = id => tx('ops', 'readwrite', s => s.delete(id));
  const opAll = async () => { const l = await tx('ops', 'readonly', s => s.getAll()); return (l || []).sort((a, b) => a.at - b.at); };
  const cSet = (k, v) => tx('cache', 'readwrite', s => s.put({ k: k, v: v, at: Date.now() }));
  const cGet = async k => { const r = await tx('cache', 'readonly', s => s.get(k)); return r || null; };
  window.__nfOps = { opAll: opAll, opPut: opPut, opDel: opDel, cGet: cGet, cSet: cSet };

  const money = x => (Math.round((Number(x) || 0) * 100) / 100).toFixed(2);
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'الآن' : m < 60 ? 'من ' + m + ' دقيقة' : 'من ' + Math.round(m / 60) + ' ساعة'; };

  async function migrateOld() {
    let l = []; try { l = JSON.parse(localStorage.getItem('nf_pend') || '[]'); } catch (e) {}
    for (const o of l) { if (o && o.opId) { o.status = 'waiting'; o.tries = Math.max(1, o.tries || 1); await opPut(o); } }
    if (l.length) localStorage.removeItem('nf_pend');
  }

  let ops = [];
  async function refresh() { ops = await opAll(); paintCounter(); if (window.__unsyncPaint) window.__unsyncPaint(); }
  function paintCounter() {
    const n = ops.length, b = document.querySelector('#tabBar .tb[data-t=unsync]');
    if (b) { b.textContent = '📤 غير محفوظ' + (n ? ' (' + n + ')' : ''); b.style.outline = n ? '2px solid var(--bad)' : ''; }
    const p = $('pend'); if (p) { p.innerHTML = n ? '⏳ فواتير لم تتحفظ بعد: ' + n + ' <button class="btn sec sm" id="goUn">فتح السجل</button>' : ''; const g = $('goUn'); if (g) g.onclick = () => { const bb = document.querySelector('#tabBar .tb[data-t=unsync]'); if (bb) bb.click(); }; }
  }
  window.renderPend = paintCounter;
  window.pendSet = function () { };

  function opTotal(o) { try { return (o.args[1] || []).reduce((a, x) => a + ((Number(x.price) || 0) - (Number(x.discount) || 0)) * (Number(x.qty) || 1), 0); } catch (e) { return 0; } }
  function opItems(o) { try { return (o.args[1] || []).map(x => x.name + (x.qty > 1 ? ' x' + x.qty : '')).join('، '); } catch (e) { return ''; } }

  let syncing = false, lastDone = null;
  async function syncNow() {
    if (syncing || !S.token || !navigator.onLine) return; syncing = true;
    try {
      await refresh();
      for (const o of ops.filter(x => x.status === 'waiting' || x.status === 'sending')) {
        o.status = 'sending'; o.tries = (o.tries || 0) + 1; await opPut(o); await refresh();
        let r = null, netErr = false;
        try { r = await call('processSalesInvoice', o.args.concat([o.opId])); if (!r) netErr = true; } catch (e) { netErr = true; }
        if (!netErr && r.code === 'AUTH') { o.status = 'waiting'; o.err = 'سجّل الدخول تاني'; await opPut(o); break; }
        if (!netErr && !r.success && !r.requestSaved && /مشغول/.test(r.message || '')) netErr = true;
        if (netErr) { o.status = 'waiting'; o.err = 'الاتصال ضعيف، هيتعاد تلقائياً'; await opPut(o); await refresh(); break; }
        if (r.success || r.requestSaved) {
          if (o.coupon && !r.duplicate && !o.couponDone && !r.requestSaved) { try { const q = await call('couponRedeem', [o.coupon, o.ph]); o.couponDone = true; if (q && q.success === false) toast('تنبيه الكوبون: ' + (q.message || '')); } catch (e) { o.couponDone = false; } }
          await opDel(o.opId); lastDone = { o: o, r: r }; showDone(o, r);
        } else { o.status = 'failed'; o.err = r.message || 'رفضها الخادم'; await opPut(o); }
        await refresh();
      }
    } finally { syncing = false; await refresh(); }
    if (!ops.length || true) { try { window.loadProducts(); } catch (e) {} }
  }
  function showDone(o, r) {
    if (r.requestSaved) { toast(r.message || 'اتحفظ كطلب', true); return; }
    const d = $('done'); if (!d) return;
    d.innerHTML = '<div class="card" style="border-color:var(--ok)"><b>✅ ' + (r.duplicate ? 'الفاتورة اتسجلت قبل كده' : 'تم حفظ الفاتورة') + '</b><div>رقم: ' + esc(r.invoiceId || '') + '</div><div>الصافي: <b>' + esc(r.netPaid != null ? r.netPaid : r.grossTotal) + '</b> ج</div>' + (r.newTotalPoints != null && !o.isG ? '<div>رصيد النقاط الآن: ' + esc(r.newTotalPoints) + '</div>' : '') + '</div>';
  }

  window.submit = async function () {
    if (S.busy) return; if (!S.cart.length) return toast('السلة فاضية');
    const isG = $('guest').checked, ph = isG ? '-' : fmtPhone($('cPhone').value), name = $('cName').value.trim(), c = calc();
    if (!isG && (!ph || ph.replace(/\D/g, '').length < 10)) return toast('اكتب رقم العميل أو اختار بيع نقدي سريع');
    const raw = norm($('pts').value), coupon = (raw && /[A-Za-z]/.test(raw)) ? raw.toUpperCase().replace(/[^A-Z0-9]/g, '') : S.coupon;
    const notes = $('notes').value.trim(), paid = isG ? '' : norm($('paid').value);
    const op = { opId: 'OP' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), type: 'sale', args: [ph, JSON.parse(JSON.stringify(S.cart)), c.pts, name, notes, S.name, isG, notes, paid], coupon: coupon, ph: ph, name: name, isG: isG, status: 'waiting', tries: 0, err: '', at: Date.now() };
    S.busy = true;
    try { await opPut(op); } catch (e) { S.busy = false; return toast('تعذر الحفظ على الجهاز، الفاتورة لم تتسجل'); }
    S.busy = false;
    S.cart.forEach(it => { const p = S.products.find(x => x.code === it.code); if (p && !it.isCustom) p.stock = Math.max(0, p.stock - (Number(it.qty) || 1)); });
    try { cSet('products', S.products); } catch (e) {}
    S.cart = []; saveCart(); S.coupon = ''; $('pts').value = ''; $('paid').value = ''; $('notes').value = ''; renderCart(); search();
    $('done').innerHTML = '<div class="card" style="border-color:var(--gold)"><b>💾 الفاتورة اتحفظت على الجهاز</b><div class="mu">بتتبعت للنظام تلقائياً (' + (navigator.onLine ? 'جاري الحفظ' : 'مفيش نت، هتتحفظ أول ما النت يرجع') + '). تابعها من تبويب غير محفوظ.</div></div>';
    await refresh(); syncNow();
  };

  async function retry(id) { const o = ops.find(x => x.opId === id); if (!o || o.status === 'sending') return; o.status = 'waiting'; o.err = ''; await opPut(o); await refresh(); syncNow(); }
  async function cancelOp(id) {
    const o = ops.find(x => x.opId === id); if (!o) return;
    if (!(o.status === 'failed' || (o.status === 'waiting' && !o.tries))) { toast('مينفعش الإلغاء: ممكن تكون اتحفظت. اضغط إعادة المحاولة'); return; }
    if (!confirm('إلغاء الفاتورة دي نهائياً؟ مش هتتسجل في النظام.')) return;
    await opDel(id); await refresh(); toast('اتلغت'); try { window.loadProducts(); } catch (e) {}
  }
  const pane = $('tab_unsync');
  if (pane) {
    pane.innerHTML = '<div class="card"><div class="row" style="justify-content:space-between"><b>📤 فواتير لم تتحفظ بعد</b><button class="btn sec sm" id="unGo">🔄 مزامنة الآن</button></div><div id="unNet" class="mu" style="margin-top:6px"></div></div><div id="unList"></div>';
    $('unGo').onclick = () => { ops.filter(x => x.status === 'failed').forEach(x => { }); syncNow(); };
    window.__unsyncPaint = function () {
      $('unNet').textContent = (navigator.onLine ? '🟢 فيه اتصال' : '🔴 مفيش اتصال') + ' • الإجمالي: ' + ops.length;
      $('unList').innerHTML = ops.length ? ops.map((o, i) => {
        const st = o.status === 'sending' ? '🔄 جاري الحفظ' : o.status === 'failed' ? '❌ فشل: ' + esc(o.err) : o.tries ? '❓ مش مؤكد (الاتصال قطع). ممكن تكون اتحفظت، الإعادة آمنة' : '⏳ في الانتظار';
        const canCancel = o.status === 'failed' || (o.status === 'waiting' && !o.tries);
        return '<div class="item" style="display:block;border:2px solid ' + (o.status === 'failed' ? 'var(--bad)' : '#d4a017') + ';border-radius:14px;padding:12px;margin:0 0 14px 0"><div class="row" style="justify-content:space-between"><b>' + esc(o.isG ? 'عميل نقدي' : (o.name || o.ph)) + '</b><b>' + money(opTotal(o)) + '</b></div><div class="mu">' + esc(opItems(o)) + '</div><div class="mu">' + ago(o.at) + ' • محاولات: ' + (o.tries || 0) + '</div><div style="margin:6px 0">' + st + '</div><div class="row" style="gap:8px">' + (o.status !== 'sending' ? '<button class="btn sm" data-rt="' + esc(o.opId) + '">🔁 إعادة المحاولة</button>' : '') + (canCancel ? '<button class="btn sec sm" data-cn="' + esc(o.opId) + '">🗑️ إلغاء</button>' : '') + '</div></div>';
      }).join('') : '<div class="card mu">✅ كل الفواتير اتحفظت، مفيش حاجة معلقة</div>';
    };
    pane.onclick = e => { const r = e.target.closest('[data-rt]'); if (r) { retry(r.dataset.rt); return; } const c = e.target.closest('[data-cn]'); if (c) cancelOp(c.dataset.cn); };
  }

  const origLoad = window.loadProducts;
  window.loadProducts = async function () {
    try {
      const r = await call('getProductsData', []);
      if (r && r.success) {
        S.products = (r.products || []).map(p => { const pend = ops.reduce((a, o) => a + (o.status !== 'failed' ? (o.args[1] || []).filter(x => x.code === p.code).reduce((s, x) => s + (Number(x.qty) || 1), 0) : 0), 0); return pend ? Object.assign({}, p, { stock: Math.max(0, p.stock - pend) }) : p; });
        search(); cSet('products', r.products || []); return;
      }
      if (r && r.code === 'AUTH') return;
      throw new Error('bad');
    } catch (e) {
      const c = await cGet('products');
      if (c && c.v && c.v.length) { S.products = c.v; search(); toast('📴 شغال بالبيانات المحفوظة (' + ago(c.at) + ')'); }
      else $('res').innerHTML = '<div class="mu">تعذر الاتصال ومفيش بيانات محفوظة</div>';
    }
  };

  const origFind = window.findCust;
  window.findCust = async function () {
    const q = norm($('cPhone').value); if (!q) return;
    if (navigator.onLine) { try { await origFind(); if ($('cInfo').textContent !== 'تعذر الاتصال') return; } catch (e) {} }
    const c = await cGet('customers'); const l = (c && c.v) || [];
    const nq = nrm(q), m = l.filter(x => nrm((x.name || '') + ' ' + (x.phone || '')).includes(nq)).slice(0, 6);
    if (m.length === 1) { setCust(m[0]); toast('📴 العميل من البيانات المحفوظة: ' + m[0].name); }
    else if (m.length > 1) { toast('📴 اختار العميل (بيانات محفوظة)'); $('cSug').innerHTML = m.map((x, i) => '<div class="item" data-i="' + i + '" style="cursor:pointer"><b>' + esc(x.name) + '</b><span class="mu">' + esc(x.phone) + ' • ' + x.points + ' نقطة (محفوظة)</span></div>').join(''); $('cSug').querySelectorAll('[data-i]').forEach(e => e.onclick = () => setCust(m[Number(e.dataset.i)])); }
    else { S.pts = 0; $('cInfo').textContent = 'مفيش اتصال والعميل مش في البيانات المحفوظة، سجله كعميل جديد'; calc(); }
  };
  async function cacheCustomers() { try { const r = await call('getAllCustomers', []); if (r && r.success) cSet('customers', r.customers || []); } catch (e) {} }
  window.__cacheCustomers = cacheCustomers;

  $('submit').onclick = window.submit; $('cFind').onclick = window.findCust;
  window.addEventListener('online', () => { toast('🟢 رجع الاتصال، بنحفظ الفواتير المعلقة'); syncNow(); });
  window.addEventListener('offline', () => { paintCounter(); if (window.__unsyncPaint) window.__unsyncPaint(); });
  setInterval(() => { if (navigator.onLine && S.token) syncNow(); }, 30000);
  (async function () { try { await migrateOld(); await refresh(); if (S.token) { setTimeout(() => { syncNow(); cacheCustomers(); }, 3000); } } catch (e) { toast('تحذير: تخزين الجهاز غير متاح، الوضع بدون نت لن يعمل'); } })();
})();
