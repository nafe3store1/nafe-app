(function () {
  const app = $('appV'); if (!app || $('tabBar')) return;
  const top = app.querySelector('.top');
  const tabs = [['sale', '🛒 بيع'], ['sales', '🧾 المبيعات'], ['cust', '👥 العملاء'], ['unsync', '📤 غير محفوظ']];
  const bar = document.createElement('div'); bar.id = 'tabBar'; bar.className = 'row'; bar.style.cssText = 'margin-bottom:10px;overflow-x:auto';
  bar.innerHTML = tabs.map(t => '<button class="btn sec sm tb" data-t="' + t[0] + '" style="white-space:nowrap">' + t[1] + '</button>').join('');
  top.after(bar);
  const rest = [...app.children].filter(e => e !== top && e !== bar);
  const mk = id => { const d = document.createElement('div'); d.id = 'tab_' + id; app.appendChild(d); return d; };
  const tSale = mk('sale'); rest.forEach(e => tSale.appendChild(e));
  const tSales = mk('sales'), tCust = mk('cust'), tUn = mk('unsync');
  tSales.innerHTML = '<div class="card"><div class="row"><select id="spd" style="width:auto;background:var(--sf2);color:var(--tx);border:1px solid var(--bd);border-radius:10px;padding:9px"><option value="today">اليوم</option><option value="month">هذا الشهر</option><option value="year">هذه السنة</option><option value="all">كل الفترات</option></select><input id="sq" placeholder="بحث في المبيعات"><button class="btn sec" id="sgo">🔄</button></div><div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><label class="mu">من <input type="date" id="sdf" style="width:auto"></label><label class="mu">إلى <input type="date" id="sdt" style="width:auto"></label><select id="sty" style="width:auto;background:var(--sf2);color:var(--tx);border:1px solid var(--bd);border-radius:10px;padding:9px"><option value="">كل الأنواع</option><option value="sale">مبيعات</option><option value="ret">مرتجعات</option><option value="exp">مصروفات وتحويلات</option></select></div><div id="sst" class="mu" style="margin-top:8px"></div></div><div class="card" id="slist"></div>';
  tCust.innerHTML = '<div class="card"><div class="row"><input id="cq" placeholder="بحث باسم العميل أو رقمه"><button class="btn sec" id="cgo">🔄</button></div><div id="cst" class="mu" style="margin-top:8px"></div></div><div class="card" id="clist"></div><div id="cprof"></div>';
  let cur = 'sale';
  function show(t) { cur = t; ['sale', 'sales', 'cust', 'unsync'].forEach(x => $('tab_' + x).classList.toggle('hide', x !== t)); bar.querySelectorAll('.tb').forEach(b => { b.style.background = b.dataset.t === t ? 'var(--gold)' : ''; b.style.color = b.dataset.t === t ? '#111' : ''; }); if (t === 'sales' && !SL.loaded) loadSales(); if (t === 'cust' && !CL.loaded) loadCust(); if (t === 'unsync' && window.__unsyncPaint) window.__unsyncPaint(); }
  bar.onclick = e => { const b = e.target.closest('.tb'); if (b) show(b.dataset.t); };
  const SL = { loaded: false, list: [] }, CL = { loaded: false, list: [] };
  const money = x => (Math.round((Number(x) || 0) * 100) / 100).toFixed(2);
  async function loadSales() {
    $('slist').innerHTML = '<div class="mu">جاري التحميل...</div>';
    try {
      const r = await call('getSalesData', [$('spd').value, '']);
      if (!r || !r.success) { $('slist').innerHTML = '<div class="mu">' + esc((r && r.message) || 'تعذر التحميل') + '</div>'; return; }
      SL.list = r.sales || []; SL.loaded = true; SL.stats = r.stats || {}; renderSales();
    } catch (e) { $('slist').innerHTML = '<div class="mu">مفيش اتصال</div>'; }
  }
  function grp(list, idf) {
    const out = [], idx = {};
    list.forEach(x => { const id = idf(x); if (/^INV-/.test(id || '')) { if (idx[id] === undefined) { idx[id] = out.length; out.push({ id: id, lines: [x] }); } else out[idx[id]].lines.push(x); } else out.push({ id: '', lines: [x] }); });
    return out;
  }
  let IC = 0;
  function invCard(g, o) {
    const L = g.lines, f = L[0], tot = L.reduce((a, x) => a + (x.isReturned ? 0 : Number(o.pr(x)) || 0), 0);
    return '<div class="item" data-inv="' + esc(g.id) + '" data-ph="' + esc(o.ph(f)) + '" style="cursor:pointer;display:block;border:2px solid ' + (IC++ % 2 ? '#d4a017' : '#4aa3ff') + ';background:' + (IC % 2 ? '#1f2a44' : '#2a2540') + ';border-radius:14px;padding:12px;margin:0 0 14px 0"><div class="row" style="justify-content:space-between"><div style="min-width:0"><b>' + esc(g.id) + '</b><div class="mu">' + esc(o.meta(f)) + '</div></div><div style="text-align:left;white-space:nowrap"><b>' + money(tot) + '</b><div><button class="btn sec sm" data-wa="1">📤 واتساب</button></div></div></div>' +
      L.map((x, i) => '<div class="row" style="justify-content:space-between;border-top:1px solid var(--bd);margin-top:6px;padding-top:6px"><div style="min-width:0">' + (i + 1) + '. ' + esc(o.nm(x)) + (x.isReturned ? ' <span class="pill">مرتجع</span>' : '') + '</div><div style="text-align:left;white-space:nowrap"><b style="color:' + (x.isReturned ? 'var(--bad)' : 'var(--ok)') + '">' + money(o.pr(x)) + '</b>' + (!x.isReturned && o.canRet(x) ? ' <button class="btn sec sm" data-' + o.rk + '="' + x.rowIndex + '">↩️</button>' : '') + '</div></div>').join('') + '</div>';
  }
  function renderSales() {
    IC = 0;
    const q = nrm($('sq').value), st = SL.stats || {};
    $('sst').innerHTML = 'مبيعات ' + money(st.totalSales) + ' • مصروفات/مرتجع ' + money(st.totalReturns) + ' • صافي ' + money(st.netSales) + ' • الدرج ' + money(st.drawerCash);
    const df = $('sdf').value, dt = $('sdt').value, ty = $('sty').value;
    const rows = SL.list.filter(x => !x.isOpeningRow && !x.isClosingRow && (!df || String(x.date) >= df) && (!dt || String(x.date) <= dt) && (!ty || (ty === 'sale' ? /بيع منتج/.test(x.transactionType) : ty === 'ret' ? /مرتجع/.test(x.transactionType) || x.isReturned : !/بيع منتج|مرتجع/.test(x.transactionType))) && (!q || nrm([x.invoiceId, x.desc, x.customerName, x.customerPhone, x.notes].join(' ')).includes(q))).slice(0, 400);
    $('slist').innerHTML = rows.length ? grp(rows, x => x.invoiceId).map(g => g.id ? invCard(g, { rk: 'ret', ph: f => f.customerPhone || '', meta: f => f.date + ' ' + f.time + (f.customerName ? ' • ' + f.customerName : ''), nm: x => x.desc, pr: x => x.price, canRet: x => /بيع منتج/.test(x.transactionType) }) : (x => '<div class="item" data-inv="' + esc(x.invoiceId) + '" data-ph="' + esc(x.customerPhone || '') + '" style="cursor:pointer"><div style="min-width:0"><b>' + esc(x.desc) + '</b> <span class="pill">' + esc(x.transactionType) + '</span><div class="mu">' + esc(x.invoiceId) + ' • ' + esc(x.date) + ' ' + esc(x.time) + (x.customerName ? ' • ' + esc(x.customerName) : '') + '</div></div><div style="text-align:left;white-space:nowrap"><b style="color:' + (x.isReturned ? 'var(--bad)' : x.price < 0 ? 'var(--bad)' : 'var(--ok)') + '">' + money(x.price) + '</b>' + (/^INV-/.test(x.invoiceId || '') ? '<div><button class="btn sec sm" data-wa="1">📤 واتساب</button></div>' : '') + (/بيع منتج/.test(x.transactionType) && !x.isReturned ? '<div><button class="btn sec sm" data-ret="' + x.rowIndex + '">↩️ مرتجع</button></div>' : (x.isReturned ? '<div class="mu">مرتجع</div>' : '')) + '</div></div>')(g.lines[0])).join('') : '<div class="mu">لا توجد عمليات</div>';
  }
  async function doRefund(idx, after) {
    if (!confirm('تأكيد إرجاع الصنف ورد قيمته من الدرج؟')) return;
    if (doRefund.busy) return; doRefund.busy = true;
    try { const r = await call('refundSale', [Number(idx)]); toast((r && r.message) || (r && r.success ? 'تم المرتجع' : 'فشل المرتجع')); if (r && r.success) { SL.loaded = false; CL.loaded = false; if (after) after(); else loadSales(); } }
    catch (e) { toast('مفيش اتصال، اتأكد من القائمة قبل ما تعيد'); }
    finally { doRefund.busy = false; }
  }
  async function openInv(inv, ph, wa) {
    if (!/^INV-/.test(inv || '')) { toast('مفيش فاتورة للصف ده'); return; }
    toast('جاري تجهيز الإيصال...');
    try {
      const r = await call('getInvoiceImageData', [inv]);
      if (!r || !r.success) { toast('تعذر فتح الفاتورة'); return; }
      showReceipt(r, ph, wa);
    } catch (e) { toast('مفيش اتصال'); }
  }
  let RC = null;
  function showReceipt(r, ph, wa) {
    let cv = null; try { cv = window.__buildReceipt(r); } catch (e) { cv = null; }
    if (!cv) { toast('تعذر رسم الإيصال'); return; }
    RC = { r: r, ph: ph, url: cv.toDataURL('image/png') };
    cv.toBlob(b => { RC.blob = b; }, 'image/png');
    let ov = $('rcptOv'); if (!ov) { ov = document.createElement('div'); ov.id = 'rcptOv'; ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9000;overflow:auto;padding:12px;text-align:center'; document.body.appendChild(ov); }
    ov.innerHTML = '<div style="max-width:460px;margin:0 auto"><div class="row" style="justify-content:space-between;margin-bottom:8px"><b>' + esc(r.inv.invoiceId) + '</b><button class="btn sec sm" id="rcX">✕ إغلاق</button></div><img src="' + RC.url + '" style="width:100%;border-radius:8px;background:#fff" alt="receipt"><div class="row" style="margin-top:10px;gap:8px"><button class="btn" id="rcDl" style="flex:1">⬇️ تحميل PNG</button><button class="btn" id="rcWa" style="flex:1">📲 واتساب</button></div></div>';
    ov.style.display = 'block';
    $('rcX').onclick = () => { ov.style.display = 'none'; };
    $('rcDl').onclick = () => { const a = document.createElement('a'); a.href = RC.url; a.download = r.inv.invoiceId + '_' + (r.inv.customerName || '') + '.png'; a.click(); toast('تم تحميل الصورة'); };
    $('rcWa').onclick = shareWa;
    if (wa) shareWa();
  }
  async function shareWa() {
    const r = RC.r, inv = r.inv, sName = (r.s && r.s.storeName) || 'المتجر';
    try { if (RC.blob && navigator.canShare && navigator.canShare({ files: [new File([RC.blob], 'r.png', { type: 'image/png' })] })) { await navigator.share({ files: [new File([RC.blob], inv.invoiceId + '.png', { type: 'image/png' })], title: 'فاتورة ' + inv.invoiceId, text: 'فاتورة من ' + sName + ' - الإجمالي: ' + Number(inv.netPaid).toFixed(2) + ' ج.م' }); return; } } catch (e) { return; }
    try { if (RC.blob && navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': RC.blob })]); toast('تم نسخ صورة الإيصال، الصقها في واتساب'); } } catch (e) {}
    const d = String(RC.ph || inv.customerPhone || '').replace(/\D/g, ''), p = d.length >= 10 ? '20' + d.slice(-10) : '';
    const msg = encodeURIComponent('أهلاً بك يا ' + (inv.customerName || '') + ' في ' + sName + '\nرقم الفاتورة: ' + inv.invoiceId + '\nالإجمالي: ' + Number(inv.netPaid).toFixed(2) + ' ج.م' + (r.url ? '\n' + r.url : ''));
    window.open('https://wa.me/' + p + '?text=' + msg, '_blank');
  }
  $('slist').onclick = e => { const b = e.target.closest('[data-ret]'); if (b) { doRefund(b.dataset.ret); return; } const wb = e.target.closest('[data-wa]'); const it = e.target.closest('[data-inv]'); if (it) openInv(it.dataset.inv, it.dataset.ph, !!wb); };
  $('sgo').onclick = () => { SL.loaded = false; loadSales(); }; $('spd').onchange = () => { SL.loaded = false; loadSales(); }; $('sq').oninput = renderSales; $('sdf').onchange = renderSales; $('sdt').onchange = renderSales; $('sty').onchange = renderSales;
  async function loadCust() {
    $('clist').innerHTML = '<div class="mu">جاري التحميل...</div>';
    try { const r = await call('getAllCustomers', []); if (!r || !r.success) { $('clist').innerHTML = '<div class="mu">' + esc((r && r.message) || 'تعذر التحميل') + '</div>'; return; } CL.list = r.customers || []; CL.loaded = true; renderCust(); }
    catch (e) { $('clist').innerHTML = '<div class="mu">مفيش اتصال</div>'; }
  }
  function renderCust() {
    const q = nrm($('cq').value), neg = CL.list.filter(c => Number(c.points) < 0).length;
    $('cst').textContent = CL.list.length + ' عميل' + (neg ? ' • ' + neg + ' برصيد نقاط سالب' : '');
    const rows = CL.list.filter(c => !q || nrm(c.name + ' ' + c.phone).includes(q)).slice(0, 60);
    $('clist').innerHTML = rows.length ? rows.map(c => '<div class="item" data-ph="' + esc(c.phone) + '" data-nm="' + esc(c.name) + '" style="cursor:pointer"><div><b>' + esc(c.name || '—') + '</b><div class="mu">' + esc(c.phone) + '</div></div><div style="text-align:left"><b style="color:' + (c.points < 0 ? 'var(--bad)' : 'var(--gold)') + '">' + money(c.points) + '</b><div class="mu">نقطة</div></div></div>').join('') : '<div class="mu">لا يوجد عملاء</div>';
  }
  $('cgo').onclick = () => { CL.loaded = false; loadCust(); }; $('cq').oninput = renderCust;
  $('clist').onclick = e => { const r = e.target.closest('[data-ph]'); if (r) openProf(r.dataset.ph, r.dataset.nm); };
  async function openProf(ph, nm) {
    $('cprof').innerHTML = '<div class="card mu">جاري فتح الملف...</div>';
    try {
      const r = await call('getCustomerProfileData', [ph, nm]);
      if (!r || !r.success) { $('cprof').innerHTML = '<div class="card mu">' + esc((r && r.message) || 'تعذر الفتح') + '</div>'; return; }
      const c = r.customer || {}, ps = r.purchases || []; IC = 0;
      $('cprof').innerHTML = '<div class="card"><div class="row" style="justify-content:space-between"><b>' + esc(c.name) + '</b><button class="btn sec sm" id="pcl">✕</button></div><div class="mu">' + esc(c.phone) + ' • نقاط: ' + money(c.points) + '</div>' + (c.notes ? '<div class="mu">' + esc(c.notes) + '</div>' : '') +
        '<div style="margin-top:8px">' + (ps.length ? grp(ps.slice(0, 80), p => p.invoiceId).map(g => g.id ? invCard(g, { rk: 'pr', ph: f => c.phone || '', meta: f => f.date + ' • ' + (f.warrantyStatus || ''), nm: x => x.itemName, pr: x => x.price, canRet: x => true }) : '<div class="item"><div>' + esc(g.lines[0].itemName) + '</div><b>' + money(g.lines[0].price) + '</b></div>').join('') : '<div class="mu">لا توجد مشتريات</div>') + '</div></div>';
      $('pcl').onclick = () => { $('cprof').innerHTML = ''; };
      $('cprof').onclick = e => { const b = e.target.closest('[data-pr]'); if (b) { doRefund(b.dataset.pr, () => openProf(ph, nm)); return; } const wb = e.target.closest('[data-wa]'); const it = e.target.closest('[data-inv]'); if (it) openInv(it.dataset.inv, c.phone, !!wb); };
      $('cprof').scrollIntoView({ behavior: 'smooth' });
    } catch (e) { $('cprof').innerHTML = '<div class="card mu">مفيش اتصال</div>'; }
  }
  show('sale');
})();
