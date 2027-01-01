  const $ = id => document.getElementById(id);
  /* Serial is server argument 15 (index 14), right after warranty. Arguments 1-14 stay exactly as they are. */
  window.NF_SERIAL_ARG = 14;
  /* Local copy: every screen reads the phone first; the server refreshes in the background. */
  function nfCacheSet_(k, v) { try { localStorage.setItem('nf_c_' + k, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {} }
  function nfCacheGet_(k) { try { const r = JSON.parse(localStorage.getItem('nf_c_' + k) || 'null'); return r ? r.v : null; } catch (e) { return null; } }
  function nfCacheHydrate_() {
    try {
      const cp = nfCacheGet_('products');
      if (Array.isArray(cp) && cp.length && !(STATE.products || []).length) STATE.products = cp.map(p => ({ ...p }));
      const cc = nfCacheGet_('customers');
      if (Array.isArray(cc) && cc.length && !(STATE.customers || []).length) STATE.customers = cc;
      const cs = nfCacheGet_('settings');
      if (cs && (!STATE.settings || !Object.keys(STATE.settings).length)) STATE.settings = cs;
    } catch (e) {}
  }
  const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const jsAttr = s => esc(String(s ?? '').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\r?\n/g,' '));

  const STATE = {
    user: null, password: '', isMaster: false, settings: {}, shift: {},
    products: [], customers: [], suppliers: [], usersList: [], salesList: [], allSalesCache: null,
    dynamicWallets: [], externalLinks: [], notesList: [], cart: [], purItems: [],
    selectedCustPoints: 0, fawryCurrentTotal: 0, currentReceiptData: null, currentReceiptItems: []
  };

  function formatPhoneClient(p) {
    if (!p || p === '-') return '-';
    let s = String(p).replace(/^'/, '').trim().replace(/\s+/g, '');
    if (s.startsWith('+20')) s = '0' + s.slice(3);
    else if (s.startsWith('201') && s.length === 12) s = '0' + s.slice(2);
    else if (/^1[0125]\d{8}$/.test(s)) s = '0' + s;
    return s;
  }

  function getDeviceId() {
    let id = localStorage.getItem('nafe3_dev_id');
    if (!id) { id = 'DEV-' + Math.random().toString(36).substring(2, 10).toUpperCase(); localStorage.setItem('nafe3_dev_id', id); }
    return id;
  }

  const BGQ = { q: [], busy: false };
  function bgChip_() { const c = $('saveChip'); const n = BGQ.q.length; if (n > 0) { c.innerText = '⏳ جاري الحفظ (' + n + ')'; c.style.display = 'block'; } else c.style.display = 'none'; }
  function bgSave(label, fn, args, o) { BGQ.q.push({ label: label, fn: fn, args: args, o: o || {} }); bgChip_(); bgPump_(); }
  async function bgPump_() {
    if (BGQ.busy) return; BGQ.busy = true;
    while (BGQ.q.length) {
      const j = BGQ.q[0]; bgChip_(); let r = null;
      for (let a = 0; a < (j.o.retry ? 4 : 1); a++) {
        r = await new Promise(res => { google.script.run.withSuccessHandler(res).withFailureHandler(e => res({ __net: true, message: e && e.message }))[j.fn](...j.args, STATE.password || ''); });
        if (!(r && r.__net)) break; await new Promise(z => setTimeout(z, 1500 * (a + 1)));
      }
      BGQ.q.shift();
      if (r && r.__net) { toast('تعذر حفظ ' + j.label + ' (اتصال)', true); if (j.o.fail) j.o.fail(r); }
      else if (!r || !r.success) { toast((r && r.message) || ('فشل حفظ ' + j.label), true); if (j.o.fail) j.o.fail(r); }
      else { toast(r.message || ('تم حفظ ' + j.label)); if (j.o.ok) j.o.ok(r); }
    }
    BGQ.busy = false; bgChip_();
  }
  function bgIdle_() { return !BGQ.busy && !BGQ.q.length; }
  window.addEventListener('beforeunload', e => { if (!bgIdle_()) { e.preventDefault(); e.returnValue = ''; } });
  let frQt_ = null;
  function frQuiet_() { clearTimeout(frQt_); frQt_ = setTimeout(async () => { if (!bgIdle_()) return; const r = await runServerQuiet('getFreeItemsData'); if (!r || !r.success || !bgIdle_()) return; const a = document.activeElement; if (a && a.closest && a.closest('#freeItemsBox') && a.tagName === 'INPUT') return; STATE.freeItems = r.items || []; STATE.freeLog = r.log || []; renderFreeKeep(); }, 1200); }
  function renderFreeKeep() { const keep = [...document.querySelectorAll('#freeItemsBox input[id^="frc"],#freeItemsBox input[id^="frs"]')].filter(e => e.value !== e.defaultValue).map(e => [e.id, e.value]); renderFreeItems(); keep.forEach(k => { const e = $(k[0]); if (e) e.value = k[1]; }); }
  /* 171: قفل ضغط مزدوج لعمليات الفلوس — مفتاح لكل عملية، بيتفك في finally */
  const NF_BUSY_ = {};
  function nfBusy_(k) { try { if (NF_BUSY_[k]) { toast('العملية دي شغالة بالفعل — استنى النتيجة', true); return false; } NF_BUSY_[k] = 1; return true; } catch (e) { return true; } }
  function nfBusyDone_(k) { try { delete NF_BUSY_[k]; } catch (e) {} }
  function showLoader(t = 'جاري المعالجة...') {
    if (/الدخول|فتح المحل|قفل اليومية|الأرشيف|النقل والتحقق|حساب ما سيتم|استرجاع|نسخة احتياطية/.test(t)) { $('loaderText').innerText = t; $('loader').style.display = 'flex'; return; }
    const c = $('saveChip'); c.innerText = '⏳ ' + t; c.style.display = 'block'; document.body.classList.add('saving');
  }
  function hideLoader() { $('loader').style.display = 'none'; document.body.classList.remove('saving'); if (typeof bgChip_ === 'function' && BGQ && (BGQ.busy || BGQ.q.length)) bgChip_(); else { const c = $('saveChip'); if (c) c.style.display = 'none'; } }
  function toast(msg, err = false) {
    const el = $('toast'); el.style.borderRightColor = err ? 'var(--danger)' : 'var(--gold)';
    el.innerText = msg; el.style.display = 'block'; clearTimeout(el._t); el._t = setTimeout(() => el.style.display = 'none', 3800);
  }

  function runServerQuiet(fn, ...args) { return new Promise(res => { google.script.run.withSuccessHandler(res).withFailureHandler(() => res(null))[fn](...args, STATE.password || ''); }); }
  function srvFail_(r, d) { if (r && r.success) return false; toast((r && r.message) || d || 'خطأ', true); return true; }
  function runServer(fn, ...args) {
    return new Promise((res, rej) => google.script.run.withSuccessHandler(res).withFailureHandler(e => { hideLoader(); if (e && (e.offline || e.timeout)) { const nw = Date.now(); if (nw - (window.__offToastAt || 0) > 8000) { window.__offToastAt = nw; toast(e.message, true); } } else toast((e && e.message) || 'خطأ في الاتصال', true); rej(e); })[fn](...args, STATE.password || ''));
  }

  function fillLoginUsers_(list) {
    const sel = $('loginUserSelect'); if (!sel || !list || !list.length) return;
    const names = list.map(u => u.name), cur = sel.value;
    const same = sel.options.length === names.length && names.every((n, k) => sel.options[k].value === n);
    if (!same) {
      if (document.activeElement === sel) { try { sel.blur(); } catch (_) {} }
      sel.innerHTML = names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
      if (names.indexOf(cur) >= 0) sel.value = cur;
    }
    sel.disabled = false; STATE.usersList = list;
    const h = $('loginLoadHint'); if (h) h.style.display = 'none';
    try { localStorage.setItem('nafe_login_users', JSON.stringify(names)); } catch (_) {}
  }

  window.onload = async () => {
    const sel = $('loginUserSelect');
    try { const c = JSON.parse(localStorage.getItem('nafe_login_users') || 'null'); if (c && c.length) fillLoginUsers_(c.map(n => ({ name: n }))); } catch (_) {}
    if (sel && sel.options.length < 2) { sel.disabled = true; const h = $('loginLoadHint'); if (h) h.style.display = 'block'; }
    const loadUsers = async () => { for (let t = 0; t < 3; t++) { const r = await runServer('getAllUsers').catch(() => null); if (r && r.users && r.users.length) { fillLoginUsers_(r.users); return; } await new Promise(z => setTimeout(z, 1500)); } if (sel) sel.disabled = false; const h = $('loginLoadHint'); if (h) { h.innerText = 'تعذر تحميل قائمة الموظفين. أعد فتح الصفحة.'; } };
    runServer('getPublicStoreBranding').then(brand => { if (brand) applyBrandingToUI(brand); }).catch(() => {});
    loadUsers();
    runServer('checkAutoLogin', getDeviceId()).then(auto => { if (auto?.success) applyAuthSession(auto); }).catch(() => {});
  };

  /* 162: إعادة محاولة التحقق في الخلفية — البيع يفضل شغال على الكاش لو النت قطع */
  window.nfReVerify = function () {
    try { if (STATE && STATE.password) return Promise.resolve(true); } catch (e) {}
    return runServer('checkAutoLogin', getDeviceId()).then(function (a) {
      if (a && a.success) { applyAuthSession(a); return true; }
      return false;
    }).catch(function () { return false; });
  };

  function applyBrandingToUI(s) {
    if (!s) return;
    const ph = formatPhoneClient(s.storePhone || '');
    document.title = s.storeName || 'نظام نقاط البيع';
    if ($('loginStoreName') && s.storeName) $('loginStoreName').innerText = s.storeName;
    if ($('loginStoreSub') && s.storeSubTitle) $('loginStoreSub').innerText = `${s.storeSubTitle}${ph && ph !== '-' ? ` • ${ph}` : ''}`;
    if ($('hdrStoreName')) $('hdrStoreName').innerText = s.storeName || '';
    if ($('hdrBrandBadge')) $('hdrBrandBadge').innerText = (s.storeName || 'POS').split('-')[1]?.trim() || 'POS';
  }

  async function doLogin() {
    const u = $('loginUserSelect').value, p = $('loginPassInput').value;
    if (!p) return toast('أدخل كلمة المرور', true);
    showLoader('جاري الدخول...');
    const res = await runServer('loginEmployee', u, p, getDeviceId(), navigator.userAgent);
    hideLoader();
    if (!res.success) return toast(res.message, true);
    $('loginPassInput').value = '';
    applyAuthSession(res);
    try { sqLoad(); sqPump(); } catch (e) {}
    try { cartBindInputs_(); cartLoad_(); } catch (e) {}
    try { csStart_(); } catch (e) {}
  }

  function applyAuthSession(d) {
    try { AUTH.ok = true; AUTH.verified = true; AUTH.at = Date.now(); authSave_(d); } catch (e) {}
    try { window.__nfAuth = 'ok'; window.__nfSoft = 0; } catch (e) {}
    try { if (typeof window.nfBar === 'function') window.nfBar('✅ الجلسة اتأكدت', true); } catch (e) {}
    STATE.user = d.userName; STATE.password = d.password; STATE.isMaster = d.isMaster;
    POS_SCAN.start(STATE.user, STATE.isMaster);
    STATE.settings = d.storeSettings || {}; STATE.shift = d.shiftStatus || {};
    nfCacheHydrate_();
    try { if (STATE.settings && Object.keys(STATE.settings).length) nfCacheSet_('settings', STATE.settings); } catch (e) {}
    try { if ((STATE.products || []).length) { renderInventoryTable(); renderPosProducts(); } } catch (e) {}
    $('loginScreen').style.display = 'none';
    applyBrandingToUI(STATE.settings);
    $('hdrUserInfo').innerText = `${STATE.user || 'مستخدم'} (${STATE.isMaster ? 'مدير' : 'كاشير'})`;
    document.querySelectorAll('.admin-only').forEach(el => { el.style.display = STATE.isMaster ? '' : 'none'; });
    setTimeout(applyMyPerms, 300);
    setTimeout(loadOwed, 3000); setTimeout(loadTopBar, 1500); if (!STATE.tbTimer) { STATE.tbTimer = setInterval(loadTopBar, 120000); setInterval(tbTick, 6000); } if (!STATE.owedTimer) STATE.owedTimer = setInterval(loadOwed, 120000);
    setTimeout(oaWeekly_, 9000); if (STATE.isMaster) { setTimeout(() => loadSmart(true), 5000); if (!STATE.smartTimer) STATE.smartTimer = setInterval(() => loadSmart(false), 600000); setTimeout(refreshReqBadge, 1500); if (!STATE.reqTimer) STATE.reqTimer = setInterval(refreshReqBadge, 120000); }
    updateShiftBadge();
    const slow = () => Promise.all([loadProducts(), loadSalesData(false)]).then(() => Promise.all([loadCustomers(), loadCashDashboard()]).catch(() => {}));
    setTimeout(function () { runServer('getRecentInvoicesBundle').then(r => { if (r && r.success) { STATE._invCache = STATE._invCache || {}; (r.invoices || []).forEach(inv => { STATE._invCache[inv.invoiceId] = { t: Date.now(), ttl: 300000, inv: inv }; }); } }).catch(() => {}); }, 4000);
    runServer('getBootBundle', $('salesPeriod').value).then(b => {
      if (!b || !b.success || !b.products || !b.sales) return slow();
      return Promise.all([loadProducts(b.products, b.hist), loadSalesData(false, b.sales)]).then(() => Promise.all([loadCustomers(b.customers), loadCashDashboard(b.cash), b.suppliers ? loadSuppliers(b.suppliers) : 0]).catch(() => {}));
    }).catch(() => slow());
    try { setTimeout(function () { ibReserve_(); }, 1500); } catch (e) {}
  }

  function doLogout() {
    POS_SCAN.reset();
    runServer('endDeviceSession', getDeviceId()).catch(() => {});
    try { csStop_(); } catch (e) {}
    STATE.user = null; STATE.password = ''; STATE.cart = [];
    STATE.invEdit = null; STATE.warrantyDays = {}; STATE.currentReceiptData = null; STATE.currentReceiptItems = [];
    try { const eb_ = $('invEditBanner'); if (eb_) eb_.style.display = 'none'; } catch (e) {}
    renderCart();
    $('loginPassInput').value = ''; $('loginScreen').style.display = 'flex'; toast('تم تسجيل الخروج بنجاح');
  }

  // Native ☰ menu entry points.
  window.nfLogout = function () { try { doLogout(); } catch (e) {} return '1'; };
  // Quick exit to the POS screen. The native ☰ menu calls this as nfGoPos().
  window.nfGoPos = function () {
    try { const n = document.getElementById('mainNav'); if (n) n.classList.remove('open'); } catch (e) {}
    try { const bd = document.getElementById('modalBackdrop'); if (bd && bd.style.display && bd.style.display !== 'none') closeModal(); } catch (e) {}
    try { switchTab('pos'); } catch (e) {}
    try { toast(STATE.invEdit ? 'إنت في صفحة البيع — تعديل الفاتورة لسه مفتوح، احفظه أو الغيه' : 'إنت في صفحة البيع'); } catch (e) {}
    return '1';
  };
  function toggleMenu(ev) {
    if (ev) ev.stopPropagation(); const n = $('mainNav'); n.style.top = (document.querySelector('header').getBoundingClientRect().bottom + 4) + 'px'; n.classList.toggle('open');
  }
  document.addEventListener('click', function (ev) { const n = $('mainNav'); if (n && n.classList.contains('open') && !ev.target.closest('#hdrBrandBadge')) n.classList.remove('open'); });
  async function refreshInPage() {
    if (!STATE.password || STATE.refreshing) return; STATE.refreshing = true; const h = $('hdrStoreName'); h.classList.add('spin'); toast('جاري المزامنة مع الشيت...');
    let fails = 0;
    try {
      const b = await runServer('syncNowData', $('salesPeriod').value);
      if (!b || !b.success) { toast((b && b.message) || 'تعذر التحديث', true); }
      else {
        if (b.settings) { STATE.settings = b.settings; try { applyBrandingToUI(STATE.settings); } catch (e) { fails++; } }
        if (b.shift) { STATE.shift = b.shift; try { updateShiftBadge(); } catch (e) { fails++; } }
        const jobs = [];
        if (b.products) jobs.push(loadProducts(b.products, b.hist)); else fails++;
        if (b.sales) jobs.push(loadSalesData(false, b.sales)); else fails++;
        if (b.customers) jobs.push(loadCustomers(b.customers)); else fails++;
        if (b.cash) jobs.push(loadCashDashboard(b.cash)); else fails++;
        if (b.suppliers) jobs.push(loadSuppliers(b.suppliers));
        jobs.push(loadTopBar(), loadOwed(), loadReqMatch());
        if (STATE.isMaster) { jobs.push(loadSmart(false), refreshReqBadge()); }
        const at = document.querySelector('.tab-pane.active'); if (at) { const id = at.id.replace('tab-', ''); if (['requests', 'shortages', 'notes', 'coupons', 'admin', 'profits'].indexOf(id) >= 0) jobs.push(Promise.resolve(tabLoad_(id))); }
        const rs = await Promise.allSettled(jobs); rs.forEach(r => { if (r.status === 'rejected') fails++; });
        STATE.allSalesCache = null; try { renderCart(); } catch (e) {}
        toast(fails ? 'اتحدّث، بس ' + fails + ' جزء تعذر تحديثه' : 'تمام ✅ اتحدث ' + (b.syncedAt || ''), !!fails);
      }
    } catch (e) { toast('تعذر التحديث', true); }
    STATE.refreshing = false; h.classList.remove('spin');
  }
  function tabLoad_(id) {
    const map = { sales: () => loadSalesData(false), inventory: () => { loadProducts(); loadEmp(); }, purchases: () => { loadSuppliers(); loadPurchasesArchive(); }, cash: loadCashDashboard, customers: loadCustomers, suppliers: loadSuppliers, profits: initProfits, requests: loadRequests, shortages: loadShortages, notes: loadNotes, coupons: loadCouponsTab, damaged: loadDamagedTab, admin: loadAdminTab };
    return map[id]?.();
  }
  function switchTab(id, btn) {
    if (id !== 'pos') POS_SCAN.leave();
    document.querySelectorAll('.tab-pane,.nav-btn').forEach(x => x.classList.remove('active'));
    $('tab-' + id).classList.add('active'); if (btn) btn.classList.add('active');
    tbTick(); tabLoad_(id); if (id === 'admin') loadEmp();
  }

  function loadImageScaled(file, maxSide) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
        const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url); res(cv);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
      img.src = url;
    });
  }
  function canvasToFile(cv) { return new Promise(res => cv.toBlob(b => res(new File([b], 'scan.png', { type: 'image/png' })), 'image/png')); }
  function posInvoiceEnter() { const code = $('posSearch').value.trim(); if (code && !/\s/.test(code) && /[0-9٠-٩۰-۹]/.test(code)) return POS_SCAN.submit(code); }
  function handleUnifiedScan_(mode, raw, product) {
    const code = String(raw || '').trim();
    if (!code) return;
    if (mode === 'coupon') return applyCouponCode_(code, false);
    if (mode === 'sales') {
      const match = code.match(/(?:^|[?&]inv=)(INV-[A-Za-z0-9-]+)(?=$|[&#])/i);
      if (!match) return toast('امسح QR الفاتورة أو اكتب رقمها في البحث.', true);
      const id = match[1].toUpperCase(); $('salesFilterInput').value = id;
      handleGlobalSalesSearch(id); return; // Find the row; don't return/exchange anything here.
    }
    if (mode === 'inventory') {
      $('invSearch').value = product ? product.code : code;
      renderInventoryTable(); return;
    }
    if (mode === 'productModal') {
      const box = $('prCode'); if (box && !box.disabled) { box.value = code; prSuggest('code'); }
      return;
    }
    if (mode === 'exchange') {
      if (!product) return toast('الصنف البديل مش موجود في الأصناف المحفوظة. اختاره بالاسم.', true);
      const box = $('exProd'); if (box) box.value = product.code;
      return; // Selection only. Existing confirmation and manager checks still gate the return.
    }
    if (mode === 'purchase') {
      $('purItemCode').value = product ? product.code : code;
      if (product) {
        $('purItemName').value = product.name; $('purItemCat').value = product.category;
        $('purItemBuy').value = product.buyPrice ?? ''; $('purItemSell').value = product.retailPrice ?? '';
      } else suggestPurchaseProduct();
      return;
    }
  }

  function updateShiftBadge() {
    const b = $('shiftBadge');
    b.className = `shift-pill ${STATE.shift.isOpen ? 'shift-open' : 'shift-closed'}`;
    b.innerText = STATE.shift.isOpen ? `🟢 مفتوح (${STATE.shift.cashier}) | ${Number(STATE.shift.drawerCash || 0).toFixed(0)} ج.م` : '🔴 المحل مقفول (اضغط للفتح)';
  }
  function openShiftModal() {
    openModal(STATE.shift.isOpen ? '🔒 قفل المحل وتصفية اليومية' : '🟢 فتح المحل وبدء اليومية', !STATE.shift.isOpen
      ? `<div class="form-row"><label>الرصيد المرحل بالدرج</label><input type="text" value="${STATE.shift.drawerCash || 0} ج.م" disabled></div><div class="form-row"><label>المبلغ المعدود فعلياً (اختياري)</label><input type="number" id="shiftOpenCount" placeholder="اتركه فارغاً للمطابقة التلقائية"></div><button class="btn btn-success w-100" onclick="confirmOpenShift()">فتح المحل الآن</button>`
      : `<div class="form-row"><label>الرصيد المتوقع بالدرج</label><input type="text" value="${STATE.shift.drawerCash || 0} ج.م" disabled></div><div class="form-row"><label>المبلغ المعدود فعلياً عند الإغلاق</label><input type="number" id="shiftCloseCount" value="${STATE.shift.drawerCash || 0}" oninput="shiftDiffUpdate()"></div><div id="shiftDiffBox" style="font-size:.95em;margin:4px 0 8px;"></div><div class="form-row"><label>ملاحظات الإغلاق / سبب الفرق (إجباري لو فيه فرق)</label><input type="text" id="shiftCloseNotes"></div><button class="btn btn-danger w-100" onclick="confirmCloseShift()">تأكيد قفل اليومية والنسخ الاحتياطي</button>`);
  }
  function shiftDiffUpdate() { const el = $('shiftDiffBox'); if (!el) return; const exp = Number(STATE.shift.drawerCash || 0), v = $('shiftCloseCount').value, d = Math.round((Number(v === '' ? exp : v) - exp) * 100) / 100; el.style.color = Math.abs(d) < 0.05 ? '#16a34a' : '#dc2626'; el.textContent = Math.abs(d) < 0.05 ? 'مطابق للمتوقع ✅' : `الفرق: ${d > 0 ? '+' : ''}${d} ج.م (${d > 0 ? 'زيادة' : 'عجز'}) - لازم تكتب السبب`; }
  async function confirmOpenShift() { showLoader('جاري فتح المحل...'); const r = await runServer('openNewShift', STATE.user, $('shiftOpenCount').value); hideLoader(); toast(r.message, !r.success); if (r.success) { STATE.shift = r.shiftData; updateShiftBadge(); closeModal(); try { sqResumeShift_(); } catch (e) {} } }
  async function confirmCloseShift() { showLoader('جاري قفل اليومية...'); const r = await runServer('closeCurrentShift', $('shiftCloseCount').value, STATE.user, $('shiftCloseNotes').value); hideLoader(); toast(r.message, !r.success); if (r.success) { STATE.shift.isOpen = false; updateShiftBadge(); closeModal(); loadSalesData(true); } }

  async function loadProducts(pre, preHist) {
    const user = STATE.user;
    const res = pre || await runServer('getProductsData', STATE.password); if (!res.success || !user || STATE.user !== user) return;
    STATE.products = (res.products || []).map(p => ({...p}));
    try { nfCacheSet_('products', STATE.products); } catch (e) {}
    const cats = [...new Set(STATE.products.map(p => p.category))];
    $('posCatFilter').innerHTML = '<option value="all">كل الأقسام</option>' + cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    sqStockAll_(); POS_SCAN.update(STATE.products, STATE.products); renderInventoryTable(); loadItemHistory(preHist); loadScores_();
  }
  async function loadItemHistory(pre) {
    try { const r = pre || await runServer('getItemHistoryData', STATE.password); STATE.hist = (r && r.success) ? r.items : []; STATE.histCats = (r && r.success) ? r.categories : []; } catch (e) { STATE.hist = []; STATE.histCats = []; }
    fillCatList();
  }
  function fillCatList() {
    const set = new Set([...(STATE.products || []).map(p => p.category), ...(STATE.histCats || [])].filter(Boolean)); const dl = $('purCatList'); if (dl) dl.innerHTML = [...set].map(c => '<option value="' + esc(c) + '"></option>').join('');
  }

  function posProdApply_() { const b = $('posProdBody'), g = $('posProdTgl'); if (!b || !g) return; let open = true; try { open = localStorage.getItem('nafe_prod_open') !== '0'; } catch (e) {} b.style.display = open ? '' : 'none'; g.textContent = open ? '🔼 إخفاء المنتجات' : '🔽 إظهار المنتجات'; }
  function posProdToggle() { let open = true; try { open = localStorage.getItem('nafe_prod_open') !== '0'; localStorage.setItem('nafe_prod_open', open ? '0' : '1'); } catch (e) {} posProdApply_(); }
  function scoreOn_() { try { return STATE.isMaster && STATE.scores && localStorage.getItem('nafe_score_sort') !== '0'; } catch (e) { return false; } }
  function posScoreSortToggle() { try { localStorage.setItem('nafe_score_sort', scoreOn_() ? '0' : '1'); } catch (e) {} scoreBtn_(); renderPosProducts(); }
  function scoreBtn_() { const b = $('posScoreSort'); if (!b) return; b.style.display = (STATE.isMaster && STATE.scores) ? '' : 'none'; b.textContent = scoreOn_() ? '⭐ مرتب بالدرجة' : '☆ ترتيب عادي'; }
  async function loadScores_() { if (!STATE.isMaster) return; try { const r = await runServer('getProductScoresData', STATE.password); STATE.scores = (r && r.success) ? r.scores : null; } catch (e) { STATE.scores = null; } scoreBtn_(); renderPosProducts(); }
  function scoreBadge_(p) { const x = STATE.scores && STATE.scores[p.code]; if (!x || p.stock <= 0) return ''; const col = x.s >= 70 ? '#10b981' : (x.s >= 40 ? '#f59e0b' : '#64748b'); return `<span title="كمية ${Math.round(x.a * 100)}% • أقدمية ${Math.round(x.b * 100)}% (${x.days} يوم) • ربح ${Math.round(x.c * 100)}% • ارتباط ${Math.round(x.d * 100)}%" style="float:left;background:${col};color:#fff;border-radius:8px;padding:0 6px;font-size:11px;font-weight:800;">⭐${x.s}</span>`; }
  function posProdShow_() { try { if (localStorage.getItem('nafe_prod_open') === '0') { localStorage.setItem('nafe_prod_open', '1'); posProdApply_(); } } catch (e) {} }
  function srchNrm_(s) { return nrmAr_(String(s || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/ک/g, 'ك').replace(/[یێ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/پ/g, 'ب').replace(/چ/g, 'ج').replace(/گ/g, 'ك')).replace(/[\-_\/\\.,;:()\[\]{}"'+*#]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function srchSkel_(w) { const m = { ب: 'b', ت: 't', ث: 's', ج: 'g', ح: 'h', خ: 'k', د: 'd', ذ: 'z', ر: 'r', ز: 'z', س: 's', ش: 's', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: '', غ: 'g', ف: 'f', ق: 'k', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: '', ة: '', ا: '', و: '', ي: '', ء: '', ؤ: '', ئ: '' }; let r = ''; if (/[\u0600-\u06FF]/.test(w)) { for (const ch of w) r += (m[ch] !== undefined ? m[ch] : (/[a-z0-9]/.test(ch) ? ch : '')); } else { r = w.replace(/ph/g, 'f').replace(/ck|c(?=[aou])/g, 'k').replace(/c/g, 's').replace(/sh|ch|j/g, 's').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/v/g, 'f').replace(/p/g, 'b').replace(/[aeiouyhw]/g, ''); } return r.replace(/(.)\1+/g, '$1'); }
  function srchNear_(a, b) { const n = a.length, m = b.length, lim = n >= 7 ? 2 : (n >= 4 ? 1 : 0); if (!lim || Math.abs(n - m) > lim) return false; const d = []; for (let i = 0; i <= n; i++) { d[i] = [i]; } for (let j = 0; j <= m; j++) d[0][j] = j; for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1); d[i][j] = v; } return d[n][m] <= lim; }
  function prodScore_(p, q) {
    if (!p._h) { p._h = srchNrm_([p.name, p.code, p.category, p.kw, p.models, p.serial, p.desc].join(' ')); p._hc = p._h.replace(/ /g, ''); p._t = Array.from(new Set(p._h.split(' ').filter(Boolean))); p._sk = p._t.map(t => /\d/.test(t) ? '' : srchSkel_(t)); }
    const qn = srchNrm_(q), w = qn.split(' ').filter(Boolean); if (!w.length) return 0;
    if (w.every(x => p._h.includes(x))) return 3;
    if (p._hc.includes(qn.replace(/ /g, ''))) return 2;
    let ok = true;
    for (const x of w) { if (p._h.includes(x)) continue; if (x.length >= 3 && !/\d/.test(x) && p._t.some(t => srchNear_(x, t) || (t.length > x.length && srchNear_(x, t.slice(0, x.length))))) continue; if (x.length >= 3 && !/\d/.test(x)) { const sk = srchSkel_(x); if (sk.length >= 2 && p._sk.some((k, ti) => k === sk && (x.length >= 5 || /[\u0600-\u06FF]/.test(x) !== /[\u0600-\u06FF]/.test(p._t[ti])))) continue; } if (x.length >= 3 && p._hc.includes(x)) continue; ok = false; break; }
    return ok ? 1 : 0;
  }
  function prodMatch_(p, q) { return prodScore_(p, q) > 0; }
  /* ستوك غير محدود: الصنف يتبيع برصيد مفتوح لغاية أول جرد فعلي */
  function stkUnlim_(p) { return !!(p && p.unlimited); }
  function stkFree_(p) { return stkUnlim_(p) ? 999999 : (Number(p && p.stock) || 0); }
  function stkLabel_(p) { return stkUnlim_(p) ? 'غير محدود ∞' : ((Number(p && p.stock) || 0) > 0 ? 'المتاح: ' + p.stock : 'نفد من المحل (0)'); }
  function suggestPosProducts() {
    const q = ($('posSearch').value || '').trim().toLowerCase(), box = $('posProdSuggestions');
    if (q.length < 2) { box.style.display = 'none'; return; }
    const m = STATE.products.filter(p => prodMatch_(p, q)).sort((a, b) => ((b.stock > 0 || stkUnlim_(b)) ? 1 : 0) - ((a.stock > 0 || stkUnlim_(a)) ? 1 : 0)).slice(0, 10);
    const h = (STATE.hist || []).map((x, i) => ({ x, i })).filter(o => o.x.sell > 0 && o.x.name.toLowerCase().includes(q)).slice(0, 3);
    if (!m.length && !h.length) { box.style.display = 'none'; return; }
    box.innerHTML = m.map(p => `<div class="ac-item" onclick="addToCart('${jsAttr(p.code)}');$('posProdSuggestions').style.display='none';$('posSearch').value='';renderPosProducts();"><div><b>${esc(p.name)}</b> <small style="color:var(--gold);">#${esc(p.code)}</small></div><span class="badge ${(stkUnlim_(p) || p.stock > 0) ? 'badge-ok' : 'badge-err'}">${p.retailPrice} ج.م (${stkUnlim_(p) ? 'غير محدود' : (p.stock > 0 ? `متاح: ${p.stock}` : 'نفد')})</span></div>`).join('') + h.map(o => `<div class="ac-item" onclick="addHistItemToCart(${o.i})"><div><b>${esc(o.x.name)}</b> <small style="color:var(--gold);">غير مسجل • من السجل</small></div><span class="badge badge-ok">${o.x.sell} ج.م</span></div>`).join('');
    box.style.display = 'block';
  }
  function addHistItemToCart(i) {
    const x = (STATE.hist || [])[i]; if (!x) return;
    STATE.cart.push({ code: 'CUSTOM-' + Date.now(), name: x.name, category: x.category || 'عام', price: x.sell, qty: 1, discount: 0, isCustom: true });
    $('posProdSuggestions').style.display = 'none'; $('posSearch').value = ''; renderCart();
  }
  function renderPosProducts() { posProdApply_();
    const q = ($('posSearch').value || '').toLowerCase().trim(), cat = $('posCatFilter').value;
    let list = STATE.products.filter(p => (q ? prodMatch_(p, q) : (cat === 'all' || p.category === cat))); if (scoreOn_()) list = list.map((p, i) => [p, i]).sort((a, b) => (((b[0].stock > 0 || stkUnlim_(b[0])) ? 1 : 0) - ((a[0].stock > 0 || stkUnlim_(a[0])) ? 1 : 0)) || (((STATE.scores[b[0].code] || {}).s || 0) - ((STATE.scores[a[0].code] || {}).s || 0)) || a[1] - b[1]).map(x => x[0]); if (q) list = list.map((p, i) => [p, i, prodScore_(p, q)]).sort((a, b) => (b[2] - a[2]) || (a[1] - b[1])).map(x => x[0]);
    $('posProductsGrid').innerHTML = list.map(p => `
      <div class="prod-item ${(p.stock <= 0 && !stkUnlim_(p)) ? 'out-of-stock' : ''}" onclick="addToCart('${jsAttr(p.code)}')">
        <div><div class="prod-code">${scoreBadge_(p)}${reqTag_(p)}#${esc(p.code)} • ${esc(p.category)}</div><div class="prod-name">${esc(p.name)}</div>${p.serial ? `<div style="font-size:10px;color:var(--muted);" dir="ltr">${esc(p.serial)}</div>` : ''}</div>
        <div><div class="prod-price">${p.retailPrice} ج.م</div><div class="prod-stock" style="color:${(p.stock <= 0 && !stkUnlim_(p)) ? 'var(--danger)' : (stkUnlim_(p) ? 'var(--gold)' : 'var(--muted)')};">${stkLabel_(p)}${p.warehouseStock > 0 ? ` (+${p.warehouseStock} مستودع)` : ''}</div></div>
      </div>`).join('') || '<div style="color:var(--muted);padding:16px;">لا توجد أصناف مطابقة</div>';
  }

  function offerAddCart(code, disc) { const p = STATE.products.find(x => x.code === code); if (!p) return toast('الصنف مش موجود', true); const n0 = STATE.cart.length, ex0 = STATE.cart.find(c => c.code === code && !c.isCustom), q0 = ex0 ? ex0.qty : 0; addToCart(code); const it = STATE.cart.find(c => c.code === code && !c.isCustom); if (!it || (it.qty === q0 && STATE.cart.length === n0)) return; it.discount = Math.min(Number(disc) || 0, it.price); it.offer = 1; renderCart(); toast('اتضاف بسعر العرض 🔥'); }
  function addToCart(code, scanProduct) {
    const p = STATE.products.find(x => String(x.code) === String(code)) || scanProduct; if (!p) return false;
    code = p.code;
    const unl_ = stkUnlim_(p);
    if (!unl_ && p.stock <= 0) return toast(`⛔ لا يمكن بيع [${p.name}] لأن رصيده في المحل صفر!${p.warehouseStock > 0 ? ` (متوفر ${p.warehouseStock} بالمستودع، اسحبه أولاً)` : ''}`, true);
    const ex = STATE.cart.find(c => c.code === code && !c.isCustom && !c.isGift);
    if (!unl_ && (ex ? ex.qty : 0) + 1 > p.stock) return toast(`⛔ أقصى كمية متاحة في المحل من [${p.name}] هي (${p.stock}) قطعة فقط!`, true);
    if (ex) ex.qty += 1; else STATE.cart.push({ code: p.code, name: p.name, category: p.category, price: p.retailPrice, maxStock: stkFree_(p), qty: 1, discount: 0, isCustom: false });
    try { csOp_({ op: 'add', code: p.code, q: 1 }); } catch (e) {}
    renderCart();
    return true;
  }

  function suggestCustItem() {
    /* 215: الاقتراحات مساعدة بس — أول صف دايماً «أضف النص المكتوب» عشان الكتابة اليدوية تتحفظ زي ما هي */
    const raw = ($('custItemName').value || '').trim(), q = raw.toLowerCase(), box = $('custSuggestions');
    if (!raw) { box.style.display = 'none'; return; }
    const m = q.length < 2 ? [] : (STATE.products || []).filter(p => p.name.toLowerCase().includes(q)).slice(0, 5).map(p => ({ n: p.name, c: p.category, p: p.retailPrice, t: 'مسجل' }));
    const h = q.length < 2 ? [] : (STATE.hist || []).filter(x => x.name.toLowerCase().includes(q)).slice(0, 5).map(x => ({ n: x.name, c: x.category, p: x.sell, t: 'من السجل' }));
    const all = m.concat(h).slice(0, 4);
    STATE.custSug = all;
    const addRow = '<div class="ac-item" style="background:rgba(245,158,11,.14);font-weight:700;" onclick="addCustomItemToCart()"><span>+ أضف «' + esc(raw) + '»</span><small style="color:var(--gold);">صنف جديد بالنص ده</small></div>';
    box.innerHTML = addRow + all.map((o, i) => `<div class="ac-item" onclick="pickCustItem(${i})"><span>${esc(o.n)}</span><small style="color:var(--gold);">${esc(o.t)}${o.c ? ' • ' + esc(o.c) : ''}${o.p ? ' • ' + o.p + ' ج.م' : ''}</small></div>`).join('');
    box.style.display = 'block';
  }
  function pickCustItem(i) { const o = (STATE.custSug || [])[i]; if (!o) return; $('custItemName').value = o.n; if (o.c) $('custItemCat').value = o.c; if (o.p) $('custItemPrice').value = o.p; $('custSuggestions').style.display = 'none'; }
  function openCustomItemModal() {
    openModal('+ صنف حر / خدمة', '<div class="form-row"><label>اسم الصنف أو الخدمة</label><div class="ac-wrap"><input type="text" id="custItemName" placeholder="مثلاً: صيانة سوكت شحن" oninput="suggestCustItem()" autocomplete="off"><div class="ac-list" id="custSuggestions" style="position:static;margin-top:4px;max-height:230px;"></div></div></div><div class="form-row"><label>القسم (اختياري - لو سبته فاضي يتسجل مبيعات)</label><input type="text" id="custItemCat" list="purCatList" value="" placeholder="اختياري" autocomplete="off"></div><div class="flex-gap form-row"><div style="flex:1;"><label>السعر</label><input type="number" id="custItemPrice" min="1"></div><div style="flex:1;"><label>الكمية</label><input type="number" id="custItemQty" value="1" min="1"></div></div><button class="btn btn-primary w-100" onclick="addCustomItemToCart()">إضافة للسلة</button>');
  }
  function addCustomItemToCart() {
    const n = $('custItemName').value.trim(), c = $('custItemCat').value.trim(), p = parseFloat($('custItemPrice').value), q = parseInt($('custItemQty').value, 10) || 1;
    if (!n || isNaN(p) || p <= 0) return toast('بيانات غير صحيحة', true);
    STATE.cart.push({ code: 'CUSTOM-' + Date.now(), name: n, category: c, price: p, qty: q, discount: 0, isCustom: true }); closeModal(); renderCart();
  }

  function openExpenseModal() { openModal('- تسجيل صادر / مصروف', '<div class="form-row"><label>سبب الصرف</label><input type="text" id="expName" placeholder="ضيافة / كهرباء / فكة..."></div><div class="form-row"><label>المبلغ المنصرف</label><input type="number" id="expAmt" min="1"></div><button class="btn btn-danger w-100" onclick="addExpenseToCart()">إضافة كصادر</button>'); }
  function addExpenseToCart() {
    const n = $('expName').value.trim(), a = parseFloat($('expAmt').value);
    if (!n || isNaN(a) || a <= 0) return toast('أدخل البيان والمبلغ', true);
    STATE.cart.push({ code: 'EXPENSE-' + Date.now(), name: n, category: 'مصروفات وصادر', price: -Math.abs(a), qty: 1, discount: 0, isCustom: true }); closeModal(); renderCart();
  }

  function cpnSig_() { return (STATE.cart || []).filter(it => !it.isCustom && it.price > 0).map(it => it.code + ':' + it.qty + ':' + it.price).join('|'); }
  let _cpnBusy = 0;
  function cpnLocal_() {
    const pc = Number(STATE.cpnPct) || 0, sg = cpnSig_(), cap = Number(STATE.cpnCap) || 0, mn = Number(STATE.cpnMin) || 0;
    const base = STATE.cart.map(it => Math.max(0, (it.discount || 0) - (it.cpnD || 0)));
    const gross = STATE.cart.reduce((a, it, k) => a + (it.isCustom || !(it.price > 0) ? 0 : Math.max(0, it.price - base[k]) * it.qty), 0);
    const ds = STATE.cart.map((it, k) => { if (it.isCustom || !(it.price > 0)) return base[k]; const p = STATE.products.find(x => x.code === it.code) || POS_SCAN.product(it.code), floor = p ? (Number(p.floor) || Number(p.minOfferPrice) || 0) : it.price, d = Math.round(Math.min(Math.round(it.price * pc) / 100, Math.max(0, it.price - floor)) * 100) / 100; return Math.max(base[k], d); });
    let tot = STATE.cart.reduce((a, it, k) => a + (it.isCustom || !(it.price > 0) ? 0 : (ds[k] - base[k]) * it.qty), 0);
    if (mn > 0 && !(gross > mn)) { tot = 0; ds.forEach((d, k) => { ds[k] = base[k]; }); }
    else if (cap > 0 && tot > cap) { const f = cap / tot; ds.forEach((d, k) => { ds[k] = Math.round((base[k] + Math.floor((d - base[k]) * f * 100) / 100) * 100) / 100; }); }
    STATE.cart.forEach((it, k) => { if (it.isCustom) return; it.cpnD = Math.max(0, ds[k] - base[k]); it.discount = ds[k]; });
    STATE.cpnSig = sg;
  }
  async function cpnVerify_() {
    if (!STATE.cpnPend || !STATE.couponUsed || !(STATE.cart || []).length) return 'ok';
    const base = STATE.cart.map(it => Math.max(0, (it.discount || 0) - (it.cpnD || 0))), cur = STATE.cart.map(it => it.discount || 0);
    const lines = STATE.cart.map((it, k) => ({ code: it.code, qty: it.qty, price: it.price, discount: base[k], isCustom: !!it.isCustom }));
    let ph = formatPhoneClient($('posCustPhone').value.trim()); if (ph && ph.replace(/\D/g, '').length < 10) ph = '';
    const pre = STATE.cart.reduce((a, it, k) => a + (it.price > 0 ? Math.max(0, it.price - base[k]) * it.qty : 0), 0), r = await runServerQuiet('applyCodeFast', STATE.couponUsed, ph, lines, pre);
    if (r && r.success && r.discounts && r.discounts.length === STATE.cart.length) {
      let ch = false; STATE.cart.forEach((it, k) => { if (it.isCustom) return; const d = Number(r.discounts[k]) || 0; if (Math.abs(d - cur[k]) > 0.004) ch = true; it.cpnD = Math.max(0, d - base[k]); it.discount = d; });
      STATE.cpnSig = cpnSig_(); renderCart(); return ch ? 'changed' : 'ok';
    }
    STATE.cart.forEach((it, k) => { it.discount = base[k]; it.cpnD = 0; }); STATE.cpnSig = cpnSig_(); renderCart();
    toast((r && r.message) || 'تعذر التأكد من الكوبون', true); return 'fail';
  }
  function renderCart() { try { cartSaveSoon_(); } catch (e) {}
    try {
      const eb_ = $('invEditBanner');
      if (eb_) {
        const e_ = STATE.invEdit;
        eb_.style.display = e_ ? 'block' : 'none';
        const sb_ = $('posSubmitBtn'); if (sb_) sb_.textContent = e_ ? 'حفظ تعديل الفاتورة ✅' : 'إتمام وعرض الإيصال الحراري PNG ✅';
        if (e_) eb_.innerHTML = '✏️ <b>تعديل فاتورة</b> <bdi dir="ltr">' + esc(e_.id) + '</bdi> — التعديل بيتحفظ على نفس رقم الفاتورة' + (e_.customerName && e_.customerName !== 'عميل نقدي' ? ' • العميل: ' + esc(e_.customerName) : '') + '<br><small>أي تعديل هنا بيتكتب في الشيت ويتسجل إنه تعديل.</small>';
      }
    } catch (e) {}
    try { const el_ = document.getElementById('cartInvNo'); if (el_) el_.innerText = (typeof CS !== 'undefined' && CS.inv) ? ('فاتورة ' + CS.inv) : ''; } catch (e) {}
    if (STATE.cpnPend && STATE.couponUsed && STATE.cpnSimple && STATE.cart.length && cpnSig_() !== STATE.cpnSig) cpnLocal_(); setTimeout(offersSoon, 0);
    let gross = 0;
    const gcp_ = STATE.cart.some(x => x.isGift && !x.giftOffer); if (gcp_) STATE.cart = STATE.cart.filter(x => !(x.isGift && !x.giftOffer)).concat(STATE.cart.filter(x => x.isGift && !x.giftOffer));
    const cpnRow_ = STATE.couponUsed && !gcp_ ? '<tr><td colspan="6" style="background:rgba(34,197,94,.12);color:#22c55e;font-weight:700;">🎟️ كوبون ' + esc(String(STATE.couponUsed)) + (STATE.cpnPct ? ' • خصم ' + STATE.cpnPct + '% بيتحسب تلقائي على كل صنف' : '') + ' <button class="btn btn-sm btn-danger" style="margin-inline-start:8px;" onclick="removeCoupon_()">✖ إزالة الكوبون</button></td></tr>' : '';
    $('cartTableBody').innerHTML = STATE.cart.map((it, i) => {
      if (it.isGift) return '<tr style="background:rgba(245,158,11,.12);"><td>🎁 ' + esc(it.name) + ' <small style="color:var(--gold);"> ' + (it.giftOffer ? 'هدية من عرض (التكلفة مصاريف عروض)' : (it._manualGift ? 'هدية (التكلفة على المتجر)' : 'هدية بالكوبون (التكلفة مصاريف عروض)')) + '</small></td><td>0</td><td>' + it.qty + '</td><td>-</td><td style="font-weight:700;color:var(--success);">0.00</td><td>' + (it._manualGift ? '<button class="btn btn-sm" onclick="cartGift_(' + i + ')" title="رجّع السعر">↩️</button> ' : '') + (it.giftOffer ? '<button class="btn btn-sm btn-danger" onclick="removeGiftOffer_(' + i + ')">✕</button>' : (it._manualGift ? '<button class="btn btn-sm btn-danger" onclick="cartRemove(' + i + ')">✕</button>' : '<button class="btn btn-sm btn-danger" onclick="removeGiftCpn_(' + i + ')">✕</button>')) + '</td></tr>';
      if (it.price > 0 && it.discount > it.price) it.discount = it.price;
      const tot = (it.price < 0 ? it.price : Math.max(0, it.price - (it.discount || 0))) * it.qty;
      gross += tot;
      const fp_ = it.isCustom ? null : STATE.products.find(z => z.code === it.code), fl_ = fp_ ? Number(fp_.floor) || 0 : 0, un_ = it.price > 0 ? it.price - Math.min(it.price, Math.max(0, it.discount || 0)) : 0, low_ = fl_ > 0 && it.price > 0 && un_ < fl_, lw_ = low_ ? '<br><small style="color:var(--danger);">' + (STATE.isMaster ? '⚠️ تحت الحد (' + fl_ + ' ج). تقدر تكمل كأدمن' : '⛔ تحت الحد المسموح (' + fl_ + ' ج): هيتحفظ طلب موافقة') + '</small>' : '';
      const sr_ = it.serial || (it.isCustom ? '' : (STATE.products.find(z => z.code === it.code) || {}).serial) || '';
      return `<tr><td>${esc(it.name)}${sr_ ? ` <small style="color:var(--muted);" dir="ltr">س: ${esc(sr_)}</small>` : ''}${lw_}${it.offer && it.discount > 0 ? ' <small style="color:var(--gold);">🔥 سعر عرض</small>' : ''}</td><td>${it.price}</td><td><input type="number" value="${it.qty}" min="1" ${it.maxStock ? `max="${it.maxStock}"` : ''} style="width:50px;padding:4px;" onchange="updateCartItem(${i},'qty',this.value)"></td><td>${it.price < 0 ? '-' : `<input type="number" value="${it.discount}" min="0" max="${it.price}" style="width:55px;padding:4px;" onchange="updateCartItem(${i},'discount',this.value)">`}</td><td style="font-weight:700;color:${tot < 0 ? 'var(--danger)' : 'var(--success)'};">${tot.toFixed(2)}</td><td><button class="btn btn-sm" onclick="cartGift_(${i})" title="هدية بسعر 0">🎁</button> <button class="btn btn-sm btn-danger" onclick="cartRemove(${i});">✕</button></td></tr>`;
    }).join('') + cpnRow_;

    const isG = $('posGuestCheck').checked, rate = Math.max(0.01, Number(STATE.settings.pointsRedeemRate || 1));
    let pts = isG ? 0 : Math.max(0, numAr($('posRedeemPts')?.value) || 0), ptsCapMsg = '';
    if (pts > 0) { const capP = Math.max(0, Math.floor(Math.max(0, gross) / rate * 100 + 1e-6) / 100); if (pts > capP) { ptsCapMsg = 'اتخفض الخصم لـ ' + capP + ' نقطة (أقصى خصم = إجمالي الفاتورة)'; pts = capP; const rin = $('posRedeemPts'); if (rin && /^[0-9.٠-٩]*$/.test(String(rin.value).trim())) rin.value = capP ? String(capP) : ''; } }
    const prevDebt = (!isG && STATE.selectedCustPoints < 0) ? (Math.abs(STATE.selectedCustPoints) * rate) : 0;
    const netDue = Number((gross - (pts * rate) + prevDebt).toFixed(2));
    $('cartNetTotal').innerText = `${netDue.toFixed(2)} ج.م`;
    try { const oT_ = STATE.cart.reduce((a, it) => a + (it.price > 0 ? it.price * it.qty : 0), 0), dT_ = Number((oT_ - STATE.cart.reduce((a, it) => a + (it.price > 0 ? Math.max(0, it.price - (it.discount || 0)) * it.qty : 0), 0)).toFixed(2)), bx_ = $('cartDiscBox'); if (bx_) bx_.style.display = dT_ > 0.004 ? '' : 'none'; if (bx_) bx_.innerHTML = dT_ > 0.004 ? '<div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted);"><span>الإجمالي قبل الخصم</span><span>' + oT_.toFixed(2) + ' ج.م</span></div><div style="display:flex;justify-content:space-between;font-size:14px;color:#047857;font-weight:700;"><span>' + (STATE.couponUsed ? '🎟️ خصم كوبون (' + esc(String(STATE.couponUsed)) + ')' : '🎁 خصم') + '</span><span>-' + dT_.toFixed(2) + ' ج.م</span></div><div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted);"><span>بعد الخصم</span><span>' + (oT_ - dT_).toFixed(2) + ' ج.م</span></div>' : ''; } catch (e) {}

    const hint = $('posPaymentCalcHint');
    if (hint && !isG) {
      const pv = $('posAmountPaid')?.value, msgs = [];
      if (prevDebt > 0) msgs.push(`شامل مديونية سابقة: +${prevDebt.toFixed(2)} ج.م`);
      if (ptsCapMsg) msgs.push(ptsCapMsg);
      if (pts > Math.max(0, STATE.selectedCustPoints)) msgs.push(`سيُسجل (${Number((pts - Math.max(0, STATE.selectedCustPoints)).toFixed(2))} نقطة) بالسالب على العميل`);
      if (pv !== '' && pv !== undefined) {
        const diff = Number(((numAr(pv) || 0) - netDue).toFixed(2));
        if (diff > 0) msgs.push(`باقي للعميل ${diff.toFixed(2)} ج.م = يُضاف (+${(diff / rate).toFixed(2)} نقطة)`);
        else if (diff < 0) msgs.push(`متبقي عليه ${Math.abs(diff).toFixed(2)} ج.م = يُسجل (${(diff / rate).toFixed(2)} نقطة بالسالب)`);
      }
      hint.innerText = msgs.join(' • ');
    }
    try { warrantyRender_(); } catch (e) {}
  }

  function updateCartItem(i, f, v) {
    const n = parseFloat(v) || 0, it = STATE.cart[i]; if (!it) return;
    if (f === 'qty') { const dq = Math.max(1, parseInt(n, 10)); if (!it.isCustom && it.maxStock && dq > it.maxStock) { toast(`⛔ المتاح بالمخزن من [${it.name}] هو (${it.maxStock}) قطعة فقط!`, true); it.qty = it.maxStock; } else it.qty = dq; }
    else if (f === 'discount') { if (it.price > 0 && n > it.price) { toast(`⚠️ أقصى خصم مسموح هو ثمن المنتج (${it.price} ج.م)!`, true); it.discount = it.price; } else it.discount = it.price > 0 ? Math.max(0, n) : 0; }
    try { if (!it.isCustom && !it.isGift) csOp_({ op: 'set', code: it.code, q: it.qty, d: it.discount }); } catch (e) {}
    renderCart();
  }
  function removeGiftCpn_(i) { STATE.cart.splice(i, 1); const g_ = STATE.cart.filter(x => x.isGift && !x.giftOffer && x.giftCpn); if (g_.length) { STATE.couponUsed = g_[g_.length - 1].giftCpn; STATE.cpnSig = cpnSig_(); STATE.cpnVSig = STATE.cpnSig; renderCart(); toast('اتشالت الهدية من الفاتورة'); } else removeCoupon_(); }
  function removeCoupon_() { if (!STATE.couponUsed) return; STATE.cart = STATE.cart.filter(it => !(it.isGift && !it.giftOffer)); STATE.cart.forEach(it => { it.discount = Math.max(0, (it.discount || 0) - (it.cpnD || 0)); it.cpnD = 0; }); STATE.couponUsed = ''; STATE.cpnPct = 0; STATE.cpnPend = false; STATE.cpnSimple = false; STATE.cpnSig = ''; STATE.cpnVSig = ''; STATE.cpnCap = 0; STATE.cpnMin = 0; STATE.cpnMsg = ''; if ($('posCouponCode')) $('posCouponCode').value = ''; renderCart(); toast('اتشال الكوبون من الفاتورة'); }
  function clearCart(silent) {
    if (!silent && STATE.invEdit) { invEditExit_(); return; } try { if (!silent) csClear_(); } catch (e) {} try { warrantyReset_(); } catch (e) {} STATE.cart = []; try { if (STATE.user) localStorage.removeItem(cartLsKey_()); } catch (e) {} STATE.oaPay = ''; STATE.couponUsed = ''; STATE.cpnPct = 0; STATE.cpnPend = false; STATE.cpnSimple = false; STATE.cpnSig = ''; STATE.cpnVSig = ''; if ($('posCouponCode')) $('posCouponCode').value = ''; if ($('posGift')) $('posGift').checked = false; if ($('posGiftOpen')) $('posGiftOpen').checked = false; renderCart(); }
  /* تفضية الفاتورة بعد بيع ناجح بس: أصناف + عميل + موبايل + نقدي سريع + نقاط + كوبون + هدايا.
     ممنوع تنادي عليها من أي مسار تاني (تحديث، reconnect، poll، قفل/فتح) — السلة تفضل لغاية البيع أو الحذف اليدوي. */
  function saleReset_() {
    try { STATE.cart = []; } catch (e) {}
    try { if (STATE.user) localStorage.removeItem(cartLsKey_()); } catch (e) {}
    try { warrantyReset_(); } catch (e) {}
    try { STATE.oaPay = ''; STATE.couponUsed = ''; STATE.cpnPct = 0; STATE.cpnPend = false; STATE.cpnSimple = false; STATE.cpnSig = ''; STATE.cpnVSig = ''; STATE.cpnCap = 0; STATE.cpnMin = 0; STATE.cpnMsg = ''; } catch (e) {}
    try { STATE.selectedCustPoints = 0; STATE.custSel = false; STATE.custHint = null; } catch (e) {}
    try { if ($('posCustName')) $('posCustName').value = ''; if ($('posCustPhone')) $('posCustPhone').value = ''; } catch (e) {}
    try { if ($('posCustQ')) $('posCustQ').value = ''; if ($('posCustCard')) $('posCustCard').innerHTML = ''; ['posCustSuggestions', 'posCustSug2'].forEach(id => { const b = $(id); if (b) { b.style.display = 'none'; b.innerHTML = ''; } }); if ($('posCustFields')) $('posCustFields').style.display = 'none'; } catch (e) {}
    try { if ($('posRedeemPts')) $('posRedeemPts').value = '0'; if ($('posAmountPaid')) $('posAmountPaid').value = ''; if ($('posNotes')) $('posNotes').value = ''; } catch (e) {}
    try { if ($('posCouponCode')) $('posCouponCode').value = ''; if ($('posGift')) $('posGift').checked = false; if ($('posGiftOpen')) $('posGiftOpen').checked = false; } catch (e) {}
    try { if ($('posGuestCheck')) $('posGuestCheck').checked = true; } catch (e) {}
    try { toggleGuestFields(); } catch (e) {}
    try { renderCart(); } catch (e) {}
  }
  function toggleGuestFields() { $('posCustomerBox').style.display = $('posGuestCheck').checked ? 'none' : 'block'; if ($('posGuestCheck').checked) { STATE.selectedCustPoints = 0; try { if ($('posCustQ')) $('posCustQ').value = ''; if ($('posCustCard')) $('posCustCard').innerHTML = ''; if ($('posCustName')) $('posCustName').value = ''; if ($('posCustPhone')) $('posCustPhone').value = ''; $('posCustFields').style.display = 'none'; STATE.custSel = false; STATE.custHint = null; } catch (e) {} } else { try { setTimeout(() => { const q = $('posCustQ'); if (q) q.focus(); }, 50); } catch (e) {} } renderCart(); }

  let _sugT = 0; function suggestPosCustomersSoon() { clearTimeout(_sugT); _sugT = setTimeout(suggestPosCustomers, 120); }
  let _sugT2 = 0; function suggestPosCustomersFrom(v, id) { clearTimeout(_sugT2); _sugT2 = setTimeout(() => { suggestPosCustomers(v, id); if (!custMatch_(v, 1).length) srvCustFallback_(v, id); }, 120); }
  function posNameSug_(v) { const ph = String(($('posCustPhone') && $('posCustPhone').value) || '').replace(/\D/g, ''); if (ph.length >= 10) { clearTimeout(_sugT2); const bx = $('posCustSug2'); if (bx) { bx.style.display = 'none'; bx.innerHTML = ''; } return; } suggestPosCustomersFrom(v, 'posCustSug2'); }
  async function srvCustFallback_(v, id) {
    const q = String(v || '').trim(); if (nrmAr_(q).length < 3 || STATE.srvQ === q) return; STATE.srvQ = q;
    const dg = q.replace(/\D/g, ''); if (dg.length >= 11 && q.replace(/[\d\s+\-]/g, '') === '' && !STATE.customers.some(c => formatPhoneClient(c.phone).replace(/\D/g, '') === dg)) { const nm = $('posCustName'); if (nm && document.activeElement === $('posCustPhone')) nm.focus(); }
    const res = await runServerQuiet('searchCustomer', q); if (!res || !res.matches || !res.matches.length) return;
    const cur = (document.activeElement && document.activeElement.id === 'posCustName') ? $('posCustName').value : $('posCustPhone').value; if (String(cur).trim() !== q) return;
    STATE.customers = [...new Map([...STATE.customers, ...res.matches].map(x => [formatPhoneClient(x.phone), x])).values()]; suggestPosCustomers(q, id);
  }
  function posCustEnter(ev) { if (ev.key !== 'Enter') return; const v = ev.target.value, m = custMatch_(v, 2); if (m.length === 1) { ev.preventDefault(); selectSuggestedCustomer(m[0].phone, m[0].name, m[0].points); } }
  function suggestPosCustomers(src, bid) {
    const q = String(typeof src === 'string' ? src : ($('posCustSearch').value || '')).trim(), box = $(bid || 'posCustSuggestions'), fromField = typeof src === 'string';
    if (bid) { const o = $(bid === 'posCustSug2' ? 'posCustSuggestions' : 'posCustSug2'); if (o) o.style.display = 'none'; }
    if (nrmAr_(q).length < 2) { box.style.display = 'none'; return; }
    const m = custMatch_(q, 8);
    if (!m.length && fromField) { box.style.display = 'none'; return; }
    if (!m.length) { box.innerHTML = '<div style="padding:8px 12px;font-size:12px;color:var(--muted);">عميل جديد.. اكتب اسمه ورقمه بالأسفل</div>'; box.style.display = 'block'; return; }
    box.innerHTML = m.map(c => {
      const fp = formatPhoneClient(c.phone);
      return `<div class="ac-item" onclick="selectSuggestedCustomer('${jsAttr(fp)}','${jsAttr(c.name)}',${c.points})"><div><b>${esc(c.name)}</b><br><small style="color:var(--muted);">${esc(fp)}</small></div><span class="badge ${c.points < 0 ? 'badge-err' : 'badge-ok'}">${c.points} نقطة</span></div>`;
    }).join('');
    box.style.display = 'block';
  }

  function selectSuggestedCustomer(ph, name, pts) {
    const fp = formatPhoneClient(ph); STATE.selectedCustPoints = Number(pts) || 0; STATE.custSel = true;
    $('posCustPhone').value = fp; custHintSoon(); $('posCustName').value = name; $('posCustSearch').value = `${name} (${fp})`; if ($('posCustQ')) $('posCustQ').value = `${name} (${fp})`; if ($('posCustFields')) $('posCustFields').style.display = 'none';
    $('posCustPtsHint').innerText = pts < 0 ? `⚠️ على العميل مديونية سابقة: ${pts} نقطة (ستُضاف للفاتورة تلقائياً)` : `الرصيد المتاح: ${pts} نقطة ✅`;
    $('posCustSuggestions').style.display = 'none'; if ($('posCustSug2')) $('posCustSug2').style.display = 'none'; renderCart();
  }

  function nrmAr_(s) { return String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\s+/g, ' ').trim(); }
  function custOk_(c, q) { const n = nrmAr_(q); if (!n) return true; const nm = nrmAr_(c.name), ph = formatPhoneClient(c.phone).replace(/\D/g, ''); if (/^[\d\s+\-]+$/.test(n)) { const dg = n.replace(/\D/g, ''); return dg.length >= 2 && ph.includes(dg); } return n.split(' ').every(w => nm.includes(w) || (/^\d{2,}$/.test(w) && ph.includes(w))); }
  function custMatch_(q, lim) { return (STATE.customers || []).filter(c => custOk_(c, q)).slice(0, lim || 8); }
  function localCustMatches_(q) { return custMatch_(q, 50); }
  function newCustUi_(q) {
    STATE.selectedCustPoints = 0; STATE.custSel = false; if ($('posCustFields')) $('posCustFields').style.display = 'flex'; $('posCustSuggestions').style.display = 'none'; const dg = q.replace(/\D/g, '');
    if (dg.length >= 9) { $('posCustPhone').value = formatPhoneClient(q); $('posCustName').value = ''; $('posCustPtsHint').innerText = ''; custHintSoon(); toast('عميل جديد، اكتب اسمه'); setTimeout(() => { const nm = $('posCustName'); nm.focus(); nm.select(); }, 30); }
    else { $('posCustName').value = q; toast('عميل جديد، اكتب رقمه'); setTimeout(() => { $('posCustPhone').focus(); }, 30); }
  }
  async function lookupPosCustomer() {
    const q = $('posCustSearch').value.trim() || $('posCustPhone').value.trim(); if (!q) return;
    const loc = localCustMatches_(q);
    if (loc.length === 1) { selectSuggestedCustomer(loc[0].phone, loc[0].name, loc[0].points); return; }
    if (loc.length > 1) { suggestPosCustomers(); return; }
    newCustUi_(q);
    const res = await runServerQuiet('searchCustomer', q); if (!res || !res.matches || !res.matches.length) return;
    if ($('posCustSearch').value.trim() !== q && $('posCustPhone').value.trim() !== formatPhoneClient(q)) return;
    STATE.customers = [...new Map([...STATE.customers, ...res.matches].map(x => [formatPhoneClient(x.phone), x])).values()];
    if (res.matches.length === 1) { selectSuggestedCustomer(res.matches[0].phone, res.matches[0].name, res.matches[0].points); toast('لقيت العميل: ' + res.matches[0].name); } else suggestPosCustomers();
  }

  async function submitInvoice() {
    if (STATE.invEdit) return invEditSubmit_();
    if (!STATE.cart.length) return toast('السلة فارغة!', true);
    if (STATE.cpnPend && STATE.couponUsed) { const vs_ = await cpnVerify_(); if (vs_ === 'fail') return; if (vs_ === 'changed') return toast('السيرفر عدّل الخصم لحد السعر الأدنى أو حد الكوبون. راجع الإجمالي واضغط إتمام تاني', true); }
    if (STATE.isMaster) { const lows_ = STATE.cart.filter(it => { if (it.isCustom || !(it.price > 0)) return false; const p_ = STATE.products.find(z => z.code === it.code), f_ = p_ ? Number(p_.floor) || 0 : 0; return f_ > 0 && (it.price - Math.min(it.price, Math.max(0, it.discount || 0))) < f_; }); if (lows_.length && !confirm('تحذير: ' + lows_.map(it => it.name).join('، ') + ' بسعر أقل من الحد المسموح. تكمل البيع؟')) return; }
    const isG = $('posGuestCheck').checked, ph = isG ? '' : formatPhoneClient($('posCustPhone').value.trim()), name = isG ? '' : $('posCustName').value.trim(), pts = isG ? 0 : (numAr($('posRedeemPts').value) || 0), paid = isG ? '' : (String(($('posAmountPaid') || {}).value || '').trim() === '' ? '' : numAr($('posAmountPaid').value));
    const exTag_ = STATE._exFrom ? (' [استبدال:' + STATE._exFrom + ']') : '';
    const notes = ($('posNotes').value.trim() + exTag_).trim();
    const opId = 'OP' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), sold = warrantyApply_(JSON.parse(JSON.stringify(STATE.cart))), coupon = STATE.cart.some(x => x.isGift && !x.giftOffer) ? '' : (STATE.couponUsed || '');
    let tot = 0; sold.forEach(x => { const p = Number(x.price) || 0; tot += (p - Math.min(p, Math.max(0, Number(x.discount) || 0))) * Math.max(1, parseInt(x.qty, 10) || 1); });
    /* 171: الإيصال الفوري يطبع الصافي بعد خصم النقاط والمديونية السابقة — مش الإجمالي */
    const _rate_ = Math.max(0.01, Number((STATE.settings || {}).pointsRedeemRate || 1)), _prevDebt_ = (!isG && STATE.selectedCustPoints < 0) ? Math.abs(STATE.selectedCustPoints) * _rate_ : 0, netTot = Number((tot - (pts * _rate_) + _prevDebt_).toFixed(2));
    const oaId_ = STATE.oaPay || '';
    /* رقم الفاتورة: من البلوك المحجوز فورًا — مفيش انتظار للسيرفر */
    const preInv_ = ibTake_() || ((typeof CS !== 'undefined' && /^INV-(?:\d{6}-\d{6}|[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{2}[A-Z][0-9])$/.test(String(CS.inv || ''))) ? String(CS.inv) : '');
    if (!preInv_ && typeof navigator !== 'undefined' && navigator.onLine === false) { return toast('الترقيم خلص وأنت أوفلاين — وصّل النت لحظة واحدة وهيكمل. السلة زي ما هي.', true); }
    STATE.pendingInv = preInv_;
    try { rcptOpenInstant_(opId, sold, netTot, { name: name, ph: ph, paid: paid, isG: isG, inv: preInv_ }); } catch (e) {}
    sqAdd('processSalesInvoice', [ph, sold, pts, name, notes, STATE.user, isG, notes, paid, opId, (oaId_ || ''), (preInv_ || '')], (oaId_ ? 'دفع حساب ' : 'فاتورة ') + '' + netTot.toFixed(2) + ' ج' + (name ? ' - ' + name : ''), { gift: !!($('posGift') && $('posGift').checked && $('posGiftRow').style.display !== 'none'), giftPct: ($('posGiftPct') && $('posGiftPct').value) || '', giftOpen: !!($('posGiftOpen') && $('posGiftOpen').checked), sold: sold, coupon: coupon, ph: ph, isG: isG, opId: opId, name: name, wasNew: !!(STATE.custHint && STATE.custHint.firstTime && !isG) });
    { const cn_ = ($('posCustNote').value || '').trim(); if (cn_ && !isG && ph) { runServerQuiet('addCustNoteData', ph, name, cn_, STATE.password); $('posCustNote').value = ''; if ($('posCustNotes')) $('posCustNotes').innerHTML = ''; } }
    clearCart(true); STATE._exFrom = ''; $('posNotes').value = ''; $('posRedeemPts').value = '0'; $('posAmountPaid').value = '';
  }


  function oaOff_() { if (sqOffline_()) { toast('على الحساب محتاج إنترنت (بيخصم المخزون ويسجل في الشيت)', true); return true; } return false; }
  async function oaCreate() {
    if (STATE.invEdit) return toast('إنت جوه تعديل فاتورة — احفظ التعديل أو الغيه الأول.', true);
    if (oaOff_()) return; if (!STATE.cart.length) return toast('ضيف أصناف للسلة الأول', true);
    if (STATE.oaPay) return toast('السلة دي دفع حساب مفتوح. أكمل الدفع أو فضّي السلة', true);
    if ($('posGuestCheck').checked) return toast('على الحساب محتاج عميل برقمه (شيل البيع النقدي السريع)', true);
    const ph = formatPhoneClient($('posCustPhone').value.trim()), name = $('posCustName').value.trim(); if (!ph || ph.replace(/\D/g, '').length < 11) return toast('اكتب رقم العميل الأول', true);
    if (STATE.cart.some(x => x.isCustom || !(x.price > 0))) return toast('على الحساب للأصناف المسجلة بالمخزن بس', true);
    const items = STATE.cart.map(x => ({ code: x.code, name: x.name, qty: x.qty, price: Number(x.price) - Math.min(Number(x.price), Math.max(0, Number(x.discount) || 0)) })); const tot = items.reduce((a, x) => a + x.price * x.qty, 0);
    if (!confirm('تسجيل على حساب ' + (name || ph) + ' بإجمالي ' + tot.toFixed(2) + ' ج؟ المخزون هيتخصم، ومش هتتحسب مبيعات لحد ما يدفع. السعر بيتثبت دلوقتي.')) return;
    showLoader('جاري التسجيل...'); const r = await runServerQuiet('onAcctCreateData', ph, name, items, ($('posNotes').value || '').trim(), STATE.password); hideLoader();
    if (!r) return toast('تعذر الاتصال، اتأكد من النت وجرب تاني', true); toast(r.message || (r.success ? 'تم' : 'فشل'), !r.success); if (!r.success) return;
    if (r.employee) toast('👤 الرقم ده موظف (' + r.employee + '): المدير يقدر يخصمها من راتبه');
    clearCart(); $('posNotes').value = ''; loadProducts(); STATE._oaPh = '';
  }
  async function oaOpen(ph) {
    if (oaOff_()) return; showLoader('جاري التحميل...'); const r = await runServerQuiet('onAcctListData', ph || '', false, STATE.password); const sm = STATE.isMaster ? await runServerQuiet('onAcctSummaryData', STATE.password) : null; hideLoader();
    if (srvFail_(r, 'تعذر التحميل')) return; STATE._oaList = r.list || [];
    const L = STATE._oaList, ex = x => x.items.map(i => esc(i.name) + ' ×' + i.qty).join('، ');
    const head = sm && sm.success ? '<div style="background:var(--bg);padding:8px 10px;border-radius:8px;margin-bottom:8px;font-size:13px;">📥 لينا عند العملاء: <b style="color:var(--gold);">' + sm.owedToUs + ' ج</b> (' + sm.openCount + (sm.older ? '، منهم ' + sm.older + ' أقدم من أسبوع ⚠️' : '') + ')<br>📤 علينا للموردين: <b>' + sm.weOwe + ' ج</b></div>' : '';
    const rows = L.map((x, k) => '<div style="background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;"><div style="display:flex;justify-content:space-between;gap:6px;"><b>' + esc(x.name || x.phone) + (x.kind === 'employee' ? ' 👤موظف' : '') + '</b><b style="color:var(--gold);">' + x.total + ' ج</b></div><div style="font-size:12px;opacity:.8;">' + esc(x.phone) + ' • ' + esc(x.ts) + ' • ' + esc(x.by) + '</div><div style="font-size:12px;">' + ex(x) + '</div><div class="flex-gap" style="margin-top:6px;flex-wrap:wrap;"><button class="btn btn-sm btn-success" onclick="oaPay(' + k + ')">💳 تم الدفع</button>' + (STATE.isMaster && x.kind === 'employee' ? '<button class="btn btn-sm btn-primary" onclick="oaSalary(' + k + ')">💼 خصم من الراتب</button>' : '') + '<button class="btn btn-sm" onclick="oaWA(' + k + ')">💬 تذكير</button><button class="btn btn-sm btn-danger" onclick="oaCancel(' + k + ')">إلغاء</button></div></div>').join('') || '<p style="color:var(--muted);">مفيش حاجة على الحساب دلوقتي ✅</p>';
    openModal('🧾 على الحساب' + (ph ? ' - ' + ph : ''), head + '<div style="max-height:60vh;overflow-y:auto;">' + rows + '</div>');
  }
  function oaPay(k) {
    const x = (STATE._oaList || [])[k]; if (!x) return; if (STATE.cart.length && !confirm('السلة الحالية هتتفضّى وتتحمّل أصناف الحساب. تكمّل؟')) return;
    STATE.cart = x.items.map(i => { const p = STATE.products.find(z => z.code === i.code) || {}; return { code: i.code, name: i.name, category: p.category || '', price: i.price, maxStock: 999, qty: i.qty, discount: 0, isCustom: false }; });
    $('posGuestCheck').checked = false; $('posCustPhone').value = x.phone; $('posCustName').value = x.name || ''; try { custHintSoon(); } catch (e) {}
    STATE.oaPay = x.id; renderCart(); closeModal(); const b = $('oaPayBanner'); if (b) { b.style.display = ''; b.textContent = '💳 دفع حساب ' + (x.name || x.phone) + ' - السعر مثبّت (' + x.total + ' ج). كمّل الدفع زي أي فاتورة (كوبون أو نقاط لو في)'; } toast('اتحمّلت أصناف الحساب في السلة');
  }
  async function oaCancel(k) { const x = (STATE._oaList || [])[k]; if (!x || oaOff_()) return; if (!confirm('إلغاء الحساب ده؟ المخزون هيرجع ومش هيتسجل بيع.')) return; const r = await runServerQuiet('onAcctCancelData', x.id, STATE.password); toast((r && r.message) || 'تعذر', !(r && r.success)); if (r && r.success) { loadProducts(); oaOpen(); } }
  async function oaSalary(k) { const x = (STATE._oaList || [])[k]; if (!x || oaOff_()) return; const m = prompt('خصم ' + x.total + ' ج من راتب ' + (x.name || '') + ' عن أي شهر؟ (YYYY-MM)', new Date().toISOString().slice(0, 7)); if (!m) return; const r = await runServerQuiet('onAcctSalaryData', x.id, m, STATE.password); toast((r && r.message) || 'تعذر', !(r && r.success)); if (r && r.success) oaOpen(); }
  function oaWA(k) { const x = (STATE._oaList || [])[k]; if (!x) return; const u = waLink_(x.phone, 'أهلاً ' + (x.name || '') + ' 👋 تذكير بسيط: عليك ' + x.total + ' ج على الحساب في نافع ستور (' + x.items.map(i => i.name + ' ×' + i.qty).join('، ') + '). في انتظارك 🌟'); if (u) window.open(u, '_blank'); }
  async function oaWeekly_() { try { if (!STATE.isMaster || sqOffline_()) return; const last = Number(localStorage.getItem('nf_oa_wk') || 0); if (Date.now() - last < 7 * 86400000) return; const sm = await runServerQuiet('onAcctSummaryData', STATE.password); if (!sm || !sm.success) return; localStorage.setItem('nf_oa_wk', String(Date.now())); if (sm.openCount || sm.weOwe) { toast('🧾 تنبيه أسبوعي: لينا ' + sm.owedToUs + ' ج عند العملاء (' + sm.openCount + ') • علينا للموردين ' + sm.weOwe + ' ج'); } } catch (e) {} }
  async function oaChip_(ph) { try { const el = $('posOaChip'); if (!el) return; if (!ph || sqOffline_()) { el.innerHTML = ''; return; } if (STATE._oaPh === ph && Date.now() - (STATE._oaT || 0) < 20000) { el.innerHTML = STATE._oaHtml || ''; return; } const r = await runServerQuiet('onAcctListData', ph, false, STATE.password); if (!r || !r.success || !(r.list || []).length) { STATE._oaHtml = ''; STATE._oaPh = ph; STATE._oaT = Date.now(); el.innerHTML = ''; return; } const t = r.list.reduce((a, x) => a + x.total, 0); STATE._oaHtml = '<br><span onclick="oaOpen(\'' + ph + '\')" style="cursor:pointer;text-decoration:underline;color:#f97316;">🧾 عليه ' + t.toFixed(2) + ' ج على الحساب (اضغط)</span>'; STATE._oaPh = ph; STATE._oaT = Date.now(); el.innerHTML = STATE._oaHtml; } catch (e) {} }

  const AUTH = { ok: false, verified: false, at: 0 };
  function authSave_(d) {
    try {
      const snap = { u: d.userName || STATE.user || '', role: d.role || '', master: !!d.isMaster, at: Date.now(), allowed: true };
      localStorage.setItem('nf_auth_snap', JSON.stringify(snap));
      try { if (window.NF_STORE && NF_STORE.kv) NF_STORE.kv('auth', JSON.stringify(snap)); } catch (e) {}
    } catch (e) {}
  }
  function authSnap_() { try { return JSON.parse(localStorage.getItem('nf_auth_snap') || 'null'); } catch (e) { return null; } }
  function authPending_() { return SQ.items.filter(x => x.st === 'queued' || x.st === 'retry' || x.st === 'sending'); }
  function authBlock_(msg) {
    const list = authPending_(); if (!list.length) return;
    list.forEach(x => { x.st = 'blocked'; x.msg = msg; });
    try { sqSave(); sqRender(); } catch (e) {}
    try {
      openModal('⚠️ الفواتير لم تُرسل', '<div style="font-size:13px;line-height:1.9;">' + esc(msg) + '<br>عدد الفواتير الموقوفة: <b>' + list.length + '</b><br>كل الفواتير محفوظة على الجهاز ولم يُحذف منها شيء.<br>راجع الإدارة؛ وبعد رجوع الصلاحيات اضغط «إعادة» على كل فاتورة من صندوق الإرسال.</div>');
      try { const mb = document.getElementById('modalBackdrop'); if (mb) mb.style.zIndex = '12000'; } catch (e) {}
    } catch (e) {}
  }

  let verifying_ = false;
  function reVerify_() {
    if (verifying_ || sqOffline_()) return;
    if (!STATE.password) return;
    verifying_ = true;
    runServer('checkAutoLogin', getDeviceId()).then(auto => {
      verifying_ = false;
      if (auto && auto.success && !auto.__off) {
        AUTH.ok = true; AUTH.verified = true; AUTH.at = Date.now(); authSave_(auto);
        try { STATE.isMaster = !!auto.isMaster; STATE.settings = auto.storeSettings || STATE.settings; STATE.shift = auto.shiftStatus || STATE.shift; document.querySelectorAll('.admin-only').forEach(el => { el.style.display = STATE.isMaster ? '' : 'none'; }); } catch (e) {}
        try { sqPump(); } catch (e) {}
        return;
      }
      if (auto && auto.success === false) { authBlock_('الخادم رفض الجلسة أو الصلاحيات اتغيرت، فالفواتير المحفوظة لم تُرسل.'); }
    }).catch(() => { verifying_ = false; });
  }
  window.addEventListener('online', function () { try { reVerify_(); } catch (e) {} });
  window.addEventListener('nafe-net', function () { try { if (!sqOffline_()) reVerify_(); } catch (e) {} });

  const CART_LS_PREFIX = 'nafe_cart_v2:';
  let _cartSaveT = 0, _cartBound = false;
  function cartLsKey_() { try { return CART_LS_PREFIX + String(STATE.user || ''); } catch (e) { return CART_LS_PREFIX; } }
  function cartSaveSoon_() { try { clearTimeout(_cartSaveT); _cartSaveT = setTimeout(cartSave_, 250); } catch (e) {} }
  function cartSave_() {
    try {
      if (!STATE.user) return;
      const g = id => document.getElementById(id);
      const o = { t: Date.now(), user: STATE.user, cart: STATE.cart || [], couponUsed: STATE.couponUsed || '', cpnPct: Number(STATE.cpnPct) || 0, cpnPend: !!STATE.cpnPend, cpnSimple: !!STATE.cpnSimple, cpnSig: STATE.cpnSig || '',
        f: { g: !!(g('posGuestCheck') && g('posGuestCheck').checked), ph: (!(g('posGuestCheck') && g('posGuestCheck').checked) && g('posCustPhone')) ? g('posCustPhone').value : '', nm: (!(g('posGuestCheck') && g('posGuestCheck').checked) && g('posCustName')) ? g('posCustName').value : '', pts: g('posRedeemPts') ? g('posRedeemPts').value : '', paid: g('posAmountPaid') ? g('posAmountPaid').value : '', no: g('posNotes') ? g('posNotes').value : '', cpn: g('posCouponCode') ? g('posCouponCode').value : '' } };
      localStorage.setItem(cartLsKey_(), JSON.stringify(o));
    } catch (e) {}
  }
  function cartLoad_() {
    try {
      const raw = localStorage.getItem(cartLsKey_()); if (!raw) return false;
      const o = JSON.parse(raw); if (!o || !Array.isArray(o.cart)) return false;
      if (!o.cart.length && !(o.f && (o.f.ph || o.f.no))) return false;
      STATE.cart = o.cart || []; STATE.couponUsed = o.couponUsed || ''; STATE.cpnPct = Number(o.cpnPct) || 0; STATE.cpnPend = !!o.cpnPend; STATE.cpnSimple = !!o.cpnSimple; STATE.cpnSig = o.cpnSig || '';
      const f = o.f || {}, g = id => document.getElementById(id);
      if (g('posCustPhone')) g('posCustPhone').value = f.g ? '' : (f.ph || '');
      if (g('posCustName')) g('posCustName').value = f.g ? '' : (f.nm || '');
      if (g('posGuestCheck')) { g('posGuestCheck').checked = !!f.g; try { toggleGuestFields(); } catch (e) {} }
      if (g('posRedeemPts')) g('posRedeemPts').value = f.pts || '';
      if (g('posAmountPaid')) g('posAmountPaid').value = f.paid || '';
      if (g('posNotes')) g('posNotes').value = f.no || '';
      if (g('posCouponCode')) g('posCouponCode').value = f.cpn || '';
      renderCart();
      return true;
    } catch (e) { return false; }
  }
  function cartBindInputs_() {
    if (_cartBound) return; _cartBound = true;
    ['posCustPhone', 'posCustName', 'posRedeemPts', 'posAmountPaid', 'posNotes', 'posCouponCode'].forEach(id => {
      const el = document.getElementById(id); if (el) { el.addEventListener('input', cartSaveSoon_); el.addEventListener('change', cartSaveSoon_); }
    });
    const gc = document.getElementById('posGuestCheck'); if (gc) gc.addEventListener('change', cartSaveSoon_);
    window.addEventListener('pagehide', cartSave_); window.addEventListener('beforeunload', cartSave_);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cartSave_(); });
  }

  // ===== build 81: one shared cart per account (two devices, same user) =====
  // The server keeps the current cart only: {v, items}. Any device for the same account reads
  // and writes it. A write carries the version it was based on; a stale version is refused and
  // the caller re-applies its own change on top of the fresh state.
  var CS = { dev: '', inv: '', v: 0, q: [], busy: false, pt: 0, tm: 0, on: false, lastAct: 0, lastPullAt: 0,
    gen: 0, n: 0, bad: 0, claimOff: false, probed: false, lastToast: 0, inert: false, hold: false,
    bucket: 200, bucketAt: 0 };
  function csEnabled_() { try { return /Nafe12App\//.test(navigator.userAgent || ''); } catch (e) { return false; } }
  function csDev_() { if (CS.dev) return CS.dev; try { CS.dev = localStorage.getItem('nafe_cs_dev') || ''; if (!CS.dev) { CS.dev = 'd' + Math.random().toString(36).slice(2, 9); localStorage.setItem('nafe_cs_dev', CS.dev); } } catch (e) { CS.dev = 'd0'; } return CS.dev; }
  function csAcc_() { return (STATE.user && String(STATE.user).trim()) || ''; }
  function csLs_() { return 'nafe_cs_' + csAcc_(); }

  /* ==== بلوك أرقام الفواتير: الرقم يطلع لحظة الضغط، قبل أي رد من السيرفر ====
     بنحجز ٢٠ رقم مقدمًا من السيرفر ونخزنهم هنا. عند الضغط بناخد التالي فورًا.
     لو البلوك خلص وإحنا أوفلاين: البيع بيقف برسالة واضحة — مفيش رقم مؤقت ولا تكرار. */
  const IB_KEY = 'nafe_invblk_v1';
  function ibLoad_() { try { return JSON.parse(localStorage.getItem(IB_KEY) || 'null') || null; } catch (e) { return null; } }
  function ibSave_(b) { try { if (b) localStorage.setItem(IB_KEY, JSON.stringify(b)); else localStorage.removeItem(IB_KEY); } catch (e) {} }
  function ibToday_() { const d = new Date(), p = n => String(n).padStart(2, '0'); return String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()); }
  function ibCodes_(b) { return (b && Array.isArray(b.codes)) ? b.codes : []; }
  function ibLeft_(b) { return b ? Math.max(0, ibCodes_(b).length - (Number(b.next) || 0)) : 0; }
  function ibOk_(b) { return !!(b && b.day === ibToday_() && Array.isArray(b.codes) && ibCodes_(b).length > (Number(b.next) || 0)); }
  function ibPeek_() { const b = ibLoad_(); return ibOk_(b) ? String(b.codes[b.next] || '') : ''; }
  let _ibBusy = false;
  function ibReserve_() {
    if (_ibBusy) return;
    if (ibOk_(ibLoad_())) return;
    _ibBusy = true;
    try {
      runServerQuiet('invBlockReserve', 20, csDev_()).then(function (r) {
        _ibBusy = false;
        if (!r || !r.success || !(r.codes && r.codes.length)) return;
        if (ibOk_(ibLoad_())) { try { runServerQuiet('invBlockRelease', r.id); } catch (e) {} return; }
        ibSave_({ id: r.id, day: r.day, u: r.u, codes: r.codes, next: 0 });
      }).catch(function () { _ibBusy = false; });
    } catch (e) { _ibBusy = false; }
  }
  function ibTake_() {
    const b = ibLoad_();
    if (!ibOk_(b)) {
      if (b && b.day !== ibToday_()) { try { runServerQuiet('invBlockRelease', b.id); } catch (e) {} ibSave_(null); }
      ibReserve_();
      return '';
    }
    const id = String(b.codes[b.next] || '');
    b.next = (Number(b.next) || 0) + 1;
    ibSave_(b);
    if (b.next >= ibCodes_(b).length) { try { runServerQuiet('invBlockConsume', b.id, ibCodes_(b).length); } catch (e) {} ibReserve_(); }
    else if (ibLeft_(b) <= 4) ibReserve_();
    return id;
  }
  /* رجوع الشبكة: نحجز بلوك جديد فورًا. وكمان محاولة كل دقيقة لو لسه فاضي */
  try { window.addEventListener('online', function () { _ibBusy = false; try { ibReserve_(); } catch (e) {} }); } catch (e) {}
  try { setInterval(function () { try { if (!ibOk_(ibLoad_()) && (typeof navigator === 'undefined' || navigator.onLine !== false)) ibReserve_(); } catch (e) {} }, 60000); } catch (e) {}
  function ibGiveBack_(id) {
    const b = ibLoad_();
    if (!ibOk_(b) || !id) return;
    const i = (Number(b.next) || 0) - 1;
    if (i < 0 || String(b.codes[i] || '') !== String(id)) return;
    b.next = i; ibSave_(b);
  }

  function csLoad_() { CS.v = 0; CS.gen = 0; CS.inv = ''; CS.syncHash = ''; try { const o = JSON.parse(localStorage.getItem(csLs_()) || 'null'); CS.v = (o && Number(o.v)) || 0; CS.gen = (o && Number(o.gen)) || 0; CS.inv = (o && String(o.inv || '')) || ''; CS.n = (o && Number(o.n)) || 0; CS.syncHash = (o && String(o.syncHash || '')) || ''; } catch (e) {} }
  function csSave_() { try { localStorage.setItem(csLs_(), JSON.stringify({ v: CS.v, gen: CS.gen, inv: CS.inv, n: CS.n, syncHash: CS.syncHash || '' })); } catch (e) {} }
  function csDay_() { try { return new Date().toLocaleDateString('en-CA'); } catch (e) { return ''; } }
  function csCallTick_() { try { const k = 'nafe_cs_calls', d = csDay_(); let o = { d: d, n: 0 }; try { o = JSON.parse(localStorage.getItem(k) || 'null') || o; } catch (e) {} if (o.d !== d) o = { d: d, n: 0 }; o.n = (o.n || 0) + 1; localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} }
  function csCallsToday_() { try { const o = JSON.parse(localStorage.getItem('nafe_cs_calls') || 'null'); return (o && o.d === csDay_()) ? (o.n || 0) : 0; } catch (e) { return 0; } }
  function csTokens_() { const n = Date.now(); if (!CS.bucketAt) { CS.bucketAt = n; CS.bucket = 200; } const el = (n - CS.bucketAt) / 3600000; CS.bucket = Math.min(200, (CS.bucket || 200) + el * 200); CS.bucketAt = n; return CS.bucket; }
  function csTok_() { try { CS.n = (CS.n || 0) + 1; return csDev_() + ':' + CS.n; } catch (e) { return 'k' + Date.now(); } }
  function csQuiet_() { const n = Date.now(); if (n - CS.lastToast < 4000) return; CS.lastToast = n; try { toast('🔄 اتحدثت السلة من جهاز تاني'); } catch (e) {} }
  function csItems_() { return (STATE.cart || []).filter(c => !c.isGift && !c.giftOffer && !c.isCustom); }
  function csHash_(items) {
    return (items || []).filter(c => !c.isGift && !c.giftOffer && !c.isCustom)
      .map(c => String(c.code || '') + ':' + (Math.max(1, parseInt(c.qty, 10) || 1)) + ':' + (Math.round((Number(c.discount) || 0) * 100) / 100))
      .sort().join('|');
  }
  function csPayload_() { return csItems_().map(c => [String(c.code || ''), Math.max(1, parseInt(c.qty, 10) || 1), Math.round((Number(c.discount) || 0) * 100) / 100]); }
  function csDelta_(list, o) {
    if (!o || !list) return;
    if (o.op === 'clear' || o.op === 'sold') { list.length = 0; return; }
    if (o.op === 'del') { for (let i = list.length - 1; i >= 0; i--) if (String(list[i][0]) === String(o.code || '')) list.splice(i, 1); return; }
    if (o.op === 'set') { const it = list.find(x => String(x[0]) === String(o.code || '')); if (it) { it[1] = Math.max(1, parseInt(o.q, 10) || it[1]); it[2] = Math.max(0, Number(o.d) || 0); } return; }
    if (o.op === 'add') {
      const it = list.find(x => String(x[0]) === String(o.code || ''));
      if (it) { it[1] = Math.max(1, (parseInt(it[1], 10) || 1) + (Number(o.q) || 1)); return; }
      list.push([String(o.code || ''), Math.max(1, Number(o.q) || 1), 0]);
    }
  }
  function csAdopt_(payload, quiet) {
    const keep = (STATE.cart || []).filter(c => c.isCustom || c.isGift || c.giftOffer);
    const before = csHash_(csItems_());
    const out = [];
    (payload || []).forEach(a => {
      const code = String(Array.isArray(a) ? (a[0] || '') : ((a && (a.code || a.c)) || ''));
      const qty = Array.isArray(a) ? a[1] : (a && (a.qty !== undefined ? a.qty : a.q));
      const disc = Array.isArray(a) ? a[2] : (a && (a.disc !== undefined ? a.disc : a.d));
      const p = (STATE.products || []).find(z => String(z.code) === code) || POS_SCAN.product(code);
      if (p) out.push({ code: p.code, name: p.name, category: p.category || '', price: p.retailPrice, maxStock: stkFree_(p), qty: Math.max(1, Number(qty) || 1), discount: Math.max(0, Number(disc) || 0), isCustom: false });
    });
    STATE.cart = out.concat(keep);
    try { renderCart(); } catch (e) {}
    try { cartSave_(); } catch (e) {}
    if (!quiet && before !== csHash_(csItems_())) csQuiet_();
  }
  function csOp_(op) {
    if (!csEnabled_() || !csAcc_() || !STATE.password || CS.inert) return;
    try { if (op && !op.k) { CS.n = (CS.n || 0) + 1; op.k = csDev_() + ':' + CS.n; csSave_(); } } catch (e) {}
    CS.q.push(op); if (CS.q.length > 40) CS.q = CS.q.slice(-40);
    CS.lastAct = Date.now(); csSoon_();
  }
  function csSoon_() { try { clearTimeout(CS.pt); CS.pt = setTimeout(csPush_, 150); } catch (e) {} }
  async function csPush_() {
    if (!csAcc_() || !STATE.password || CS.busy || CS.inert || !CS.q.length) return;
    const batch = CS.q.slice(0);
    let items = csPayload_(), v = CS.v, done = false;
    const tokOf_ = () => String((batch.length && batch[batch.length - 1] && batch[batch.length - 1].k) || 'x') + '|' + v;
    let tok = tokOf_();
    if (!items.length && (CS.v !== 0 || CS.inv)) {
      // ممنوع نمسح السلة المشتركة تلقائيًا. التفضية بتحصل بأمر المستخدم (csClear_) أو بعد بيعة ناجحة (csDone_).
      CS.v = 0; CS.inv = ''; csSave_(); CS.q = CS.q.filter(o => batch.indexOf(o) < 0);
      return;
    }
    CS.busy = true;
    for (let attempt = 0; attempt < 2 && !done; attempt++) {
      let r = null;
      try { csCallTick_(); r = await runServerQuiet('cartTempData', 'put', CS.inv, v, items, csDev_(), tok); } catch (e) { r = null; }
      if (r && r.success) { CS.v = Number(r.v) || (v + 1); if (r.inv) CS.inv = String(r.inv); if (r.gen != null) CS.gen = Number(r.gen) || CS.gen; CS.syncHash = csHash_(csItems_()); csSave_(); CS.bad = 0; done = true; break; }
      if (r && r.conflict) {
        // somebody else wrote first: take their state, put my change back on top of it, try once more
        v = Number(r.v) || v;
        if (r.inv) CS.inv = String(r.inv);
        items = (r.items || []).slice();
        batch.forEach(o => csDelta_(items, o));
        csAdopt_(items, true);              // local view must match what we are about to write
        tok = tokOf_();
        continue;
      }
      CS.bad++;
      if (r && r.message) { try { if (Date.now() - (CS.msgAt || 0) > 20000) { CS.msgAt = Date.now(); toast('⚠️ ' + r.message, true); } } catch (e) {} }
      break;
    }
    CS.busy = false;
    if (done) {
      CS.q = CS.q.filter(o => batch.indexOf(o) < 0);
      if (CS.q.length) csSoon_();
      return;
    }
    if (CS.bad >= 3 && !CS.inert) { CS.inert = true; try { toast('⚠️ مزامنة السلة مش متاحة دلوقتي — السلة شغالة على الجهاز بس', true); } catch (e) {} }
  }
  async function csPull_() {
    if (!csAcc_() || !STATE.password || CS.busy || CS.inert) return false;
    CS.busy = true; let r = null;
    try { csTokens_(); CS.bucket -= 1; CS.lastPullAt = Date.now(); csCallTick_(); r = await runServerQuiet('cartTempData', 'get'); } catch (e) { r = null; }
    CS.busy = false;
    if (!r || !r.success) { CS.bad++; if (CS.bad >= 3 && !CS.inert) { CS.inert = true; try { toast('⚠️ مزامنة السلة مش متاحة دلوقتي — السلة شغالة على الجهاز بس', true); } catch (e) {} } return false; }
    CS.bad = 0;
    if (r.inv) CS.inv = String(r.inv);
    const sv = Number(r.v) || 0;
    if (!r.inv && sv === 0) {
      // مفيش سلة على السيرفر. ممنوع نمسح درافت المستخدم غير لو السيرفر قال صريح إن فيه بيعة خلصت.
      const sold_ = !!(r.sold || r.done || r.saleDone || r.closedBySale);
      // الإقرار لازم يكون مربوط بجيل السلة اللي معانا بالظبط، وبشرط إن مفيش تعديل محلي أحدث
      const ackGen = (r.soldGen != null) ? Number(r.soldGen) : ((r.gen != null) ? Number(r.gen) : null);
      const sameGen_ = sold_ && (ackGen != null) && (Number(CS.gen) === ackGen);
      const sameDraft_ = (String(CS.syncHash || '') === csHash_(csItems_()));
      if (sameGen_ && sameDraft_) {
        const was_ = csHash_(csItems_());
        CS.v = 0; CS.inv = ''; csSave_();
        const mine = CS.q.slice(0), pl = [];
        mine.forEach(o => csDelta_(pl, o));
        csAdopt_(pl, mine.length > 0);
        if (!mine.length && was_) { try { toast('✅ البيع خلص على جهاز تاني'); } catch (e) {} }
        if (mine.length) csSoon_();
        return true;
      }
      if (CS.v !== 0 || CS.inv) {
        // السلة المؤقتة على السيرفر راحت (تنظيف أو انقطاع) — الأصناف تفضل زي ما هي، ونرفعها كسلة جديدة
        CS.v = 0; CS.inv = ''; csSave_();
        if (csItems_().length || CS.q.length) csSoon_();
      }
      return true;
    }
    if (sv > CS.v) {
      const mine = CS.q.slice(0), pl = (r.items || []).slice();
      mine.forEach(o => csDelta_(pl, o));
      CS.v = sv; csSave_();
      csAdopt_(pl, mine.length > 0);
      CS.syncHash = csHash_(csItems_()); csSave_();
      if (mine.length) csSoon_();
    }
    return true;
  }
  function csInterval_() {
    if (csTokens_() < 15) return 20000;
    return (Date.now() - (CS.lastAct || 0) < 45000) ? 2000 : 10000;
  }
  function csTick_() {
    if (!CS.on) return;
    CS.tm = setTimeout(async function () {
      try { if (!document.hidden && !CS.inert && !CS.hold) await csPull_(); } catch (e) {}
      csTick_();
    }, csInterval_());
  }
  async function csProbe_() {
    if (CS.probed) return; CS.probed = true;
    try { const r = await runServerQuiet('cartSaleClaimData', -1, csDev_()); CS.claimOff = !(r && (r.stale || r.gen !== undefined || r.success)); } catch (e) { CS.claimOff = true; }
  }
  async function csClaim1_() {
    try {
      const r = await runServerQuiet('cartSaleClaimData', CS.gen, csDev_());
      if (!r) return { success: false, net: true, message: 'مش قادر أتأكد من السلة، هستنى النت' };
      if (r.gen !== undefined) { CS.gen = Number(r.gen) || CS.gen; csSave_(); }
      return r;
    } catch (e) { return { success: false, net: true, message: 'مش قادر أتأكد من السلة، هستنى النت' }; }
  }
  async function csClaim_(sold) {
    if (!csEnabled_() || !csAcc_() || !STATE.password) return { success: true, gen: CS.gen, off: true };
    if (CS.claimOff) return { success: true, gen: CS.gen, off: true };
    const r = await csClaim1_();
    if (r && r.success) return r;
    if (!r || r.net || !r.stale) return r;
    try { await csPull_(); } catch (e) {}
    if (!sold || csHash_(sold) !== csHash_(csItems_())) return r;
    const r2 = await csClaim1_();
    return r2 || r;
  }
  async function csGuard_(sold) {
    if (!csEnabled_() || !csAcc_() || !STATE.password || CS.inert) return { ok: true };
    try { await csPush_(); await csPull_(); } catch (e) {}
    if (csHash_(sold) === csHash_(csItems_())) return { ok: true };
    return { ok: false, message: 'السلة اتغيرت من جهاز تاني — راجع الأصناف قبل ما تحفظ' };
  }
  async function csDone_(inv) {
    if (!csEnabled_() || !csAcc_()) return null;
    try {
      const r = await runServerQuiet('cartSaleDoneData', CS.gen, csDev_(), String(inv || ''));
      if (r && r.success) {
        CS.gen = Number(r.gen) || CS.gen;
        STATE.cart = (STATE.cart || []).filter(c => c.isGift || c.giftOffer || c.isCustom);
        try { renderCart(); } catch (e) {}
        try { toast('✅ البيع خلص' + (inv ? ' — فاتورة ' + inv : '')); } catch (e) {}
        CS.v = 0; CS.inv = ''; CS.q = []; csSave_();     // the server deleted the temp row with the sale
      }
      return r;
    } catch (e) { return null; }
  }
  async function csClear_() {
    if (!csEnabled_() || !csAcc_() || !STATE.password || CS.inert) return null;
    try { const r = await runServerQuiet('cartTempData', 'clear'); CS.v = 0; CS.inv = ''; CS.q = []; csSave_(); return r; } catch (e) { return null; }
  }
  async function csRelease_() {
    if (!csEnabled_() || !csAcc_()) return null;
    try { const r = await runServerQuiet('cartSaleReleaseData', CS.gen, csDev_()); if (r && r.success) { CS.gen = Number(r.gen) || CS.gen; csSave_(); } return r; } catch (e) { return null; }
  }
  function csStart_() {
    if (!csEnabled_()) return;
    csLoad_();
    if (CS.on) return; CS.on = true;
    setTimeout(function () { try { csProbe_(); csPull_(); } catch (e) {} }, 600);
    csTick_();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { try { csPull_(); } catch (e) {} } });
    document.addEventListener('pointerdown', function () {
      CS.lastAct = Date.now();
      if (!CS.on || CS.hold || CS.inert) return;
      if (Date.now() - (CS.lastPullAt || 0) < 3000) return;
      if (csTokens_() < 1) return;
      try { csPull_(); } catch (e) {}
    }, true);
  }
  function csStop_() { CS.on = false; try { clearTimeout(CS.tm); } catch (e) {} CS.q = []; }

  function prodPriceOf_(code) { try { const p_ = (STATE.products || []).find(x => String(x.code) === String(code)); return p_ ? Number(p_.retailPrice) || 0 : 0; } catch (e) { return 0; } }
  function cartGift_(i) {
    const it = STATE.cart[i]; if (!it) return;
    if (it.isGift) {
      if (!it._manualGift) return toast('الهدية دي جاية من عرض أو كوبون — شيلها من مكانها.', true);
      const fromInv_ = !(Number(it._origPrice) > 0);
      it.isGift = false; it.price = fromInv_ ? (prodPriceOf_(it.code) || 0) : Number(it._origPrice); delete it._origPrice; delete it._manualGift;
      if (fromInv_) toast('رجّع السعر لسعر المخزن — عدّله لو مختلف.');
      renderCart(); return;
    }
    it._origPrice = Number(it.price) || 0; it._manualGift = true; it.isGift = true; it.price = 0; it.discount = 0;
    renderCart();
  }
  function cartRemove(i) { const it = STATE.cart[i]; if (!it) return; try { if (!it.isCustom && !it.isGift && !it.giftOffer) csOp_({ op: 'del', code: it.code }); } catch (e) {} STATE.cart.splice(i, 1); renderCart(); }

  const SQ = { items: [], busy: false, open: false, key: 'nafe_sq_v1' };
  function sqLoad() { try { SQ.items = JSON.parse(localStorage.getItem(SQ.key) || '[]'); } catch (e) { SQ.items = []; } SQ.items.forEach(x => { if (x.st === 'sending') x.st = 'queued'; }); sqRender(); }
  function sqSave() { try { localStorage.setItem(SQ.key, JSON.stringify(SQ.items.filter(x => x.st !== 'done').map(x => ({ id: x.id, fn: x.fn, args: x.args, label: x.label, st: x.st, msg: x.msg, tries: x.tries, meta: x.meta, ts: x.ts })))); } catch (e) {} }
  function sqStock_(it) { try { ((it.meta && it.meta.sold) || []).forEach(l => { if (l.isCustom) return; const p = STATE.products.find(x => String(x.code) === String(l.code)) || POS_SCAN.product(l.code); if (p && typeof p.stock === 'number') p.stock = Math.max(0, p.stock - Math.max(1, parseInt(l.qty, 10) || 1)); }); } catch (e) {} }
  function sqStockAll_() { SQ.items.forEach(it => { if (it.st !== 'done') sqStock_(it); }); try { renderPosProducts(); } catch (e) {} }
  function sqOffline_() { return !!window.NAFE_OFFLINE || navigator.onLine === false; }

  /* ===== 103: فتح الوردية من صف الفاتورة + إلغاء حقيقي وهي بتتبعت ===== */
  function sqShiftClosed_(msg) { return /وردي|مقفول|shift/i.test(String(msg || '')); }
  function sqCanOpenShift_() { return !(STATE.shift && STATE.shift.isOpen === true); }
  function sqFind_(id) { return SQ.items.find(x => x && x.id === id) || null; }
  function sqIndex_(id) { return SQ.items.findIndex(x => x && x.id === id); }
  function sqRowBtns_(x, k) {
    const B = (txt, bg, fn) => '<span onclick="' + fn + '" style="cursor:pointer;padding:3px 7px;border-radius:8px;background:' + bg + ';font-weight:700;white-space:nowrap;">' + txt + '</span>';
    const G = (h) => '<span style="display:flex;gap:4px;flex-wrap:nowrap;align-items:center;">' + h + '</span>';
    const id = esc(String(x.id || ''));
    if (x.st === 'canceling') return '<span style="opacity:.85;">⏳ بيتم الإلغاء...</span>';
    if (x.st === 'sending') return G(B('إلغاء', '#7f1d1d', "sqDropId('" + id + "')"));
    const open = (x.shiftClosed && sqCanOpenShift_()) ? B('🟢 فتح الوردية', '#166534', "sqOpenShift('" + id + "')") : '';
    const retry = B((x.st === 'failed' ? 'إعادة' : 'ابعت الآن'), '#1e293b', "sqRetryId('" + id + "')");
    return G(open + retry + B('إلغاء', '#7f1d1d', "sqDropId('" + id + "')"));
  }
  function sqRestock_(it) {
    try {
      ((it.meta && it.meta.sold) || []).forEach(l => { if (l.isCustom) return; const p = STATE.products.find(x => String(x.code) === String(l.code)) || POS_SCAN.product(l.code); if (p && typeof p.stock === 'number') p.stock += Math.max(1, parseInt(l.qty, 10) || 1); });
      renderPosProducts();
    } catch (e) {}
  }
  function sqDropId(id) { const k = sqIndex_(id); if (k >= 0) sqDrop(k); }
  function sqRetryId(id) { const k = sqIndex_(id); if (k >= 0) sqRetry(k); }
  function sqCancelSending_(it) {
    if (!it || it.st !== 'sending') return;
    if (!confirm('إلغاء الفاتورة وهي بتتحفظ؟ هتتوقف ومش هتتسجل.')) return;
    it.cancelReq = true; it.st = 'canceling'; it.msg = 'بيتم الإلغاء...';
    sqRestock_(it);
    try { csRelease_(); } catch (e) {}
    try { if (STATE.currentReceiptData && STATE.currentReceiptData._opId === it.id) closeModal(); } catch (e) {}
    try { if (it.meta && it.meta.sold) { STATE.cart = it.meta.sold; renderCart(); } } catch (e) {}
    try { switchTab('pos'); } catch (e) {}
    toast('اتلغت الفاتورة، رجعت للسلة');
    sqSave(); sqRender();
  }
  function sqLateSave_(it, res) {
    try {
      let el = document.getElementById('sqLateBox');
      if (!el) { el = document.createElement('div'); el.id = 'sqLateBox'; el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:78px;z-index:9996;background:#7f1d1d;color:#fff;padding:10px 12px;border-radius:12px;font:600 13px system-ui;text-align:right;box-shadow:0 6px 18px rgba(0,0,0,.5);'; document.body.appendChild(el); }
      el.innerHTML = '⚠️ الفاتورة دي كانت اتحفظت قبل ما الإلغاء يوصل — رقم <b>' + esc(String((res && res.invoiceId) || '')) + '</b>. مش هتتشال لوحدها، راجع سجل المبيعات. <span onclick="this.parentNode.remove()" style="cursor:pointer;padding:2px 8px;border-radius:8px;background:#111827;">✕</span>';
    } catch (e) {}
    try { STATE.cart = []; renderCart(); } catch (e) {}
    try { loadSalesData(true); } catch (e) {}
    try { toast('⚠️ الفاتورة اتسجلت قبل الإلغاء برقم ' + ((res && res.invoiceId) || ''), true); } catch (e) {}
  }
  function sqResumeShift_() {
    let n = 0;
    SQ.items.forEach(x => { if (x && x.st === 'failed' && x.shiftClosed) { x.st = 'queued'; x.tries = 0; x.msg = ''; x.shiftClosed = false; n++; } });
    if (n) { sqSave(); sqRender(); toast('الوردية اتفتحت، بيعيد حفظ ' + n + ' فاتورة'); sqPump(); }
  }
  async function sqOpenShift(id) {
    const it = sqFind_(id); if (!it) return toast('الفاتورة مش في القائمة', true);
    if (it.st === 'sending' || it.st === 'canceling') return toast('استنى ثانية، الفاتورة بتتبعت', true);
    showLoader('جاري فتح الوردية...');
    let r = null;
    try { r = await runServerQuiet('openNewShift', STATE.user, ''); } catch (e) { r = null; }
    hideLoader();
    if (r && r.success) { STATE.shift = r.shiftData || { isOpen: true, cashier: STATE.user, drawerCash: (STATE.shift || {}).drawerCash }; updateShiftBadge(); toast('✅ ' + (r.message || 'الوردية اتفتحت')); }
    else {
      let st = null;
      try { st = await runServerQuiet('checkAutoLogin', getDeviceId()); } catch (e) { st = null; }
      if (st && st.shiftStatus && st.shiftStatus.isOpen) { STATE.shift = st.shiftStatus; updateShiftBadge(); }
      else return toast((r && r.message) || 'تعذر فتح الوردية، افتحها من البادج فوق', true);
    }
    it.st = 'queued'; it.tries = 0; it.msg = ''; it.shiftClosed = false;
    sqSave(); sqRender(); sqPump();
  }
  function rcptCancelPending_() {
    const cur = STATE.currentReceiptData;
    if (!cur || !cur._opId) return toast('مفيش فاتورة معلقة', true);
    const k = sqIndex_(cur._opId);
    if (k < 0) return toast('الفاتورة مش في قائمة الانتظار', true);
    try { ibGiveBack_(String(cur.invoiceId || '')); } catch (e) {}
    try { STATE.pendingInv = ''; } catch (e) {}
    sqDrop(k);
  }
  function sqAdd(fn, args, label, meta) { if (meta && meta.opId && SQ.items.some(x => x && x.id === meta.opId && x.st !== 'done')) { toast('الفاتورة دي في قائمة الانتظار بالفعل', true); return; } SQ.items.push({ id: meta.opId, fn: fn, args: args, label: label, st: 'queued', msg: '', tries: 0, meta: meta, ts: Date.now() }); sqStock_(SQ.items[SQ.items.length - 1]); try { renderPosProducts(); } catch (e) {} sqSave(); sqRender(); if (sqOffline_()) toast('📴 اتحفظت الفاتورة على الجهاز وهتتبعت لما النت يرجع'); sqPump(); }
  function sqCall(it) {
    return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), 60000); google.script.run.withSuccessHandler(r => { clearTimeout(t); res(r); }).withFailureHandler(e => { clearTimeout(t); rej(e); })[it.fn](...it.args, STATE.password || ''); });
  }
  async function sqPump() {
    if (SQ.busy || !STATE.password) return;
    const it = SQ.items.find(x => x.st === 'queued' || (x.st === 'retry' && (x.nextAt || 0) <= Date.now())); if (!it) return;
    if (sqOffline_()) { it.msg = 'مستني النت'; sqRender(); return; }
    if (!AUTH.ok) { it.msg = 'مستني التحقق من الصلاحيات'; sqRender(); reVerify_(); return; }
    if (!AUTH.verified) { it.msg = 'مستني التحقق من الصلاحيات'; sqRender(); reVerify_(); return; }
    if (it.fn === 'processSalesInvoice' && it.id && (it.attempts || 0) >= 1) {
      let st_ = null;
      try { st_ = await runServerQuiet('saleOpStatusData', it.id, STATE.password); } catch (e) {}
      if (st_ && st_.success && st_.found && st_.invoiceId) {
        it.st = 'done'; it.res = { success: true, duplicate: true, invoiceId: st_.invoiceId, message: '✅ الفاتورة اتحفظت قبل كده' };
        it.msg = it.res.message; sqSave(); sqRender();
        try { await csDone_(st_.invoiceId); } catch (e) {}
        CS.hold = false;
        try { if (STATE.currentReceiptData && STATE.currentReceiptData._pending && STATE.currentReceiptData._opId === it.id) rcptConfirm_(it.res, (it.meta && it.meta.sold) || []); } catch (e) {}
        try { saleReset_(); } catch (e) {}
        sqPump(); return;
      }
    }
    if (it.fn === 'processSalesInvoice') {
      CS.hold = true;
      const gd_ = await csGuard_(it.meta && it.meta.sold);
      if (!gd_.ok) {
        it.st = 'failed'; it.msg = gd_.message; CS.hold = false; sqSave(); sqRender();
        try { STATE.cart = (it.meta && it.meta.sold) || STATE.cart; renderCart(); } catch (e) {}
        try { toast(it.label + ': ' + it.msg, true); } catch (e) {}
        return;
      }
      const cl_ = await csClaim_(it.meta && it.meta.sold);
      if (cl_ && cl_.net) { it.st = 'retry'; it.nextAt = Date.now() + 3000; it.msg = cl_.message || 'مستني التأكيد'; CS.hold = false; sqSave(); sqRender(); setTimeout(sqPump, 3200); return; }
      if (!cl_ || !cl_.success) {
        it.st = 'failed'; it.msg = (cl_ && cl_.message) || 'السلة اتسجلت على جهاز تاني'; CS.hold = false; sqSave(); sqRender();
        try { toast(it.label + ': ' + it.msg, true); } catch (e) {}
        try { csPull_(); } catch (e) {}
        return;
      }
    }
    if (it.fn === 'processSalesInvoice' && it.res && it.res.invoiceId) { it.st = 'done'; sqSave(); sqRender(); return; }
    SQ.busy = true; it.st = 'sending'; it.startedAt = Date.now(); sqRender();
    it.attempts = (it.attempts || 0) + 1;
    let res = null, net = false;
    try { res = await sqCall(it); } catch (e) { net = true; }
    if (it.cancelReq) {
      it.cancelReq = false;
      const saved_ = !net && res && (res.success || res.requestSaved);
      const kx = SQ.items.indexOf(it); if (kx >= 0) SQ.items.splice(kx, 1);
      if (saved_) { sqLateSave_(it, res); }
      else { try { await csRelease_(); } catch (e) {} }
      sqSave(); SQ.busy = false; sqRender(); sqPump(); return;
    }
    if (!net && (!res || (!res.success && !res.requestSaved && /مشغول/.test(res.message || '')))) net = true;
    if (net && sqOffline_()) { it.st = 'queued'; it.msg = 'مستني النت'; }
    else if (net) { it.tries = (it.tries || 0) + 1; if (it.tries >= 6) { it.st = 'failed'; it.msg = 'فشل الاتصال، اضغط إعادة'; } else { it.st = 'retry'; it.nextAt = Date.now() + Math.min(30000, 3000 * it.tries); it.msg = 'بيعيد المحاولة...'; } }
    else if (res.success || res.requestSaved) { it.st = 'done'; it.res = res; it.msg = res.message || ''; it.shiftClosed = false; sqDone(it);
      if (it.fn === 'processSalesInvoice') { try { await csDone_(res && res.invoiceId); } catch (e) {} CS.hold = false; try { if (res.success && res.invoiceId && !res.duplicate) saleReset_(); } catch (e) {} }
      if (it.fn === 'processSalesInvoice' && res.success && res.invoiceId && !res.duplicate) { try { costAsk_((it.meta && it.meta.sold) || []); } catch (e) {} }
      try { const mb_ = document.getElementById('modalBackdrop'), fresh_ = (Date.now() - (it.ts || 0)) < 120000;
        if (it.fn === 'processSalesInvoice' && res.success && res.invoiceId && !res.duplicate) {
          const cur_ = STATE.currentReceiptData;
          if (cur_ && cur_._pending && cur_._opId === it.id) rcptConfirm_(res, (it.meta && it.meta.sold) || []);
          else if (fresh_ && (!mb_ || mb_.style.display !== 'flex')) showThermalPngModal(res, (it.meta && it.meta.sold) || []);
        }
        if (it.fn === 'processSalesInvoice' && res.success && res.invoiceId && !res.duplicate) notifyInvoicePng_(res);
      } catch (e) {} }
    else { it.st = 'failed'; it.msg = res.message || 'فشل الحفظ'; it.shiftClosed = (it.fn === 'processSalesInvoice') && sqShiftClosed_(it.msg); try { rcptMarkFailed_(it, it.msg); } catch (e) {} toast(it.label + ': ' + it.msg, true); if (it.fn === 'processSalesInvoice') { CS.hold = false; try { await csRelease_(); } catch (e) {} try { STATE.cart = (it.meta && it.meta.sold) || STATE.cart; renderCart(); } catch (e) {} } }
    sqSave(); SQ.busy = false; sqRender(); sqPump();
  }
  /* سعر الجملة: لو صنف اتباع وهو من غير سعر شراء، نسأله عليه ونحفظه على الصنف في المخزن على طول */
  function costSkip_() { try { return JSON.parse(localStorage.getItem('nf_cost_skip') || '{}') || {}; } catch (e) { return {}; } }
  function costSkipSet_(codes) { try { const o = costSkip_(); const t = Date.now(); (codes || []).forEach(c => { o[c] = t; }); localStorage.setItem('nf_cost_skip', JSON.stringify(o)); } catch (e) {} }
  function costAsk_(sold) {
    try {
      if (!STATE.isMaster || !Array.isArray(sold) || !sold.length) return;
      const seen = {}, miss = [], sk = costSkip_();
      sold.forEach(it => {
        if (!it || it.isCustom || it.isGift || !it.code) return;
        const c = String(it.code); if (seen[c]) return; seen[c] = 1;
        const p = (STATE.products || []).find(z => String(z.code) === c); if (!p) return;
        if (sk[c] && (Date.now() - sk[c]) < 7 * 86400000) return;
        if (!(Number(p.buyPrice) > 0)) miss.push({ code: p.code, name: p.name });
      });
      if (!miss.length) return;
      STATE._costPend = miss; costAskTry_();
    } catch (e) {}
  }
  function costAskTry_() {
    const L = STATE._costPend || []; if (!L.length) return;
    const mb = document.getElementById('modalBackdrop');
    if (mb && mb.style.display === 'flex') { if (!STATE._costT) STATE._costT = setTimeout(() => { STATE._costT = null; costAskTry_(); }, 2500); return; }
    openCostAsk_(L);
  }
  function openCostAsk_(list) {
    STATE._costPend = null; if (STATE._costT) { clearTimeout(STATE._costT); STATE._costT = null; }
    STATE._costList = list;
    openModal('💰 سعر جملة أصناف اتباعت', '<div style="font-size:12px;color:var(--muted);line-height:1.8;margin-bottom:8px;">الأصناف دي اتباعت من غير سعر جملة (سعر الشراء). اكتب السعر وهيتحفظ على الصنف في المخزن على طول، والأرباح تبقى صح.</div>' + list.map((p, i) => '<div class="form-row" style="display:flex;gap:8px;align-items:center;"><span style="flex:1;">' + esc(p.name) + ' <small style="opacity:.6;">#' + esc(p.code) + '</small></span><input type="number" id="cst' + i + '" placeholder="سعر الجملة" style="width:120px;" inputmode="decimal" dir="ltr"></div>').join('') + '<button class="btn btn-gold w-100" onclick="costAskSave_()">حفظ الأسعار</button><button class="btn btn-sm w-100" style="margin-top:6px;" onclick="costAskLater_()">مش دلوقتي (بعد ٧ أيام)</button>');
  }
  async function costAskSave_() {
    const list = STATE._costList || []; if (!list.length) return closeModal();
    const vals = list.map((p, i) => { const el = $('cst' + i); return { code: p.code, name: p.name, v: el ? parseFloat(el.value) : NaN }; }).filter(x => x.v > 0);
    const skipped = list.filter(p => !vals.some(v => v.code === p.code)).map(p => p.code);
    if (!vals.length) return toast('اكتب سعر واحد على الأقل', true);
    closeModal(); showLoader('جاري حفظ الأسعار...');
    let ok = 0, bad = [];
    for (const x of vals) {
      const r = await runServerQuiet('setProductCostData', x.code, x.v, STATE.password);
      if (r && r.success) ok++; else bad.push(x.name + ': ' + ((r && r.message) || 'تعذر'));
    }
    hideLoader();
    if (skipped.length) costSkipSet_(skipped);
    toast(ok ? ('اتسجل سعر جملة ' + ok + ' صنف ✅') : ('تعذر الحفظ: ' + bad.join(' / ')), !ok);
    if (ok) loadProducts();
  }
  function costAskLater_() { const L = STATE._costList || []; costSkipSet_(L.map(p => p.code)); STATE._costList = []; closeModal(); }

  function notifyInvoicePng_(res) {
    try {
      runServerQuiet('getInvoiceImageData', res.invoiceId).then(function (d) {
        try {
          if (!d || !d.success) return;
          const cv = buildReceiptCanvasElement(d); if (!cv) return;
          let u = ''; try { u = cv.toDataURL('image/png'); } catch (e) { u = ''; }
          cv.width = cv.height = 0;
          if (!u) return;
          runServerQuiet('notifyInvoiceImageData', u, res.invoiceId);
        } catch (e) {}
      });
    } catch (e) {}
  }
  function nxtChip_(m, res) {
    const st = STATE.settings || {}; if (!res || res.duplicate || !res.invoiceId || String(st.nxtOn === undefined ? '1' : st.nxtOn) === '0') return;
    const tot = Number(res.netPaid != null ? res.netPaid : res.grossTotal || 0), mn = Number(st.nxtMin) || 0, pc = Number(st.nxtPct == null ? 10 : st.nxtPct), cap = Number(st.nxtCap2 == null ? 0 : st.nxtCap2); if (tot < mn || Math.floor(cap > 0 ? Math.min(tot * pc / 100, cap) : tot * pc / 100) < 1) return;
    let el = document.getElementById('nxtChip'); if (!el) { el = document.createElement('div'); el.id = 'nxtChip'; el.style.cssText = 'position:fixed;bottom:118px;right:10px;z-index:9999;background:#7c2d12;color:#fff;padding:8px 12px;border-radius:12px;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,.4);'; document.body.appendChild(el); }
    el._m = m; el._inv = res.invoiceId; el.innerHTML = '<span onclick="nxtIssue()" style="cursor:pointer;">🎁 كوبون الزيارة الجاية (' + pc + '%' + (cap > 0 ? ' يصل إلى ' + Math.floor(Math.min(tot * pc / 100, cap)) + ' ج' : '') + ')</span> <span onclick="nxtClose()" style="cursor:pointer;margin-right:8px;">✕</span>';
    clearTimeout(el._t); el._t = setTimeout(nxtClose, 60000);
  }
  async function giftFetch_(id) { try { const r = await runServer('getInvoiceCouponData', id, STATE.password); if (r && r.success && r.code) { giftSet_(id, { nx: 1, code: r.code, pct: r.pct || 0, cap: r.cap || 0, amt: r.amt || 0, use: r.use || 0, expiry: r.expiry, store: r.store || '', owner: r.owner || '', inv: r.inv === undefined ? 5 : r.inv, invLeft: r.invLeft === undefined ? '' : r.invLeft }); return giftGet_(id); } } catch (e) {} return null; }
  async function nxtMapLoad_() { if (STATE.nxtMapBusy) return; STATE.nxtMapBusy = true; try { const r = await runServer('getInvoiceCouponIdsData', STATE.password); const m = {}; if (r && r.success) (r.ids || []).forEach(i => { m[i] = 1; }); STATE.nxtMap = m; } catch (e) { STATE.nxtMap = {}; } STATE.nxtMapBusy = false; try { renderSalesTable(); } catch (e) {} }
  async function nxtTick(id, cb) {
    if (!confirm('هيتصدر كوبون خصم للفاتورة الجاية للفاتورة ' + id + '، مرة واحدة ومينفعش يتلغي. نكمل؟')) { cb.checked = false; return; }
    cb.disabled = true; const r = await runServer('issueNextCouponData', id, '', '', STATE.password);
    if (!r || !r.success) { cb.checked = false; cb.disabled = false; return toast((r && r.message) || 'خطأ', true); }
    STATE.nxtMap = STATE.nxtMap || {}; STATE.nxtMap[id] = 1; giftSet_(id, { nx: 1, code: r.code, pct: r.pct || 0, cap: r.cap || 0, amt: r.amt, use: r.use || 0, expiry: r.expiry, store: r.store || '', owner: r.owner || '' });
    try { renderSalesTable(); } catch (e) {}
    const s = (STATE.salesList || []).find(x => x.invoiceId === id) || {}; nxtClose(); const el = document.createElement('div'); el.id = 'nxtChip'; el.style.display = 'none'; el._inv = id; el._m = { ph: s.customerPhone || '' }; document.body.appendChild(el); nxtIssue();
  }
  function nxtFromReceipt() { const d = STATE.currentReceiptData; if (!d || !d.invoiceId) return; nxtClose(); const el = document.createElement('div'); el.id = 'nxtChip'; el.style.display = 'none'; el._inv = d.invoiceId; el._m = { ph: d.customerPhone || '' }; document.body.appendChild(el); nxtIssue(); }
  async function nxtAttach_(res, m) {
    if (!res || res.duplicate || !res.invoiceId) return; const r = await runServer('issueNextCouponData', res.invoiceId, m.giftPct || '', m.giftOpen ? 'open' : '', STATE.password); if (!r || !r.success) return toast('🎁 الكوبون الهدية: ' + ((r && r.message) || 'مش اتعمل'), true);
    giftSet_(res.invoiceId, { nx: 1, code: r.code, pct: r.pct || 0, cap: r.cap || 0, amt: r.amt, use: r.use || 0, expiry: r.expiry, store: r.store || '', owner: r.owner || '', inv: r.inv === undefined ? 5 : r.inv, invLeft: r.invLeft === undefined ? '' : r.invLeft }); toast('🎁 اتضاف كوبون هدية ' + r.pct + '%' + (r.cap > 0 ? ' (يصل إلى ' + r.cap + ' ج)' : '') + ' لإيصال الفاتورة (الكود ' + r.code + ')');
    try { if ($('rcptPreviewImg') && STATE.currentReceiptData && !STATE.currentReceiptData._pending) renderReceiptCanvas(); } catch (e) {}
  }
  function giftPctRange_() { const st = STATE.settings || {}, mn = Math.max(1, Math.round(Number(st.nxtPctMin == null ? 1 : st.nxtPctMin)) || 1), mx = Math.max(mn, Math.round(Number(st.nxtPctMax == null ? 10 : st.nxtPctMax)) || mn), df = Math.min(mx, Math.max(mn, Math.round(Number(st.nxtPct == null ? 10 : st.nxtPct)) || mn)); return { mn, mx, df }; }
  function giftRowUpd_() {
    const row = $('posGiftRow'); if (!row) return; const st = STATE.settings || {}, on = String(st.nxtOn === undefined ? '1' : st.nxtOn) !== '0', rg = giftPctRange_(); let tot = 0; (STATE.cart || []).forEach(x => { const p = Number(x.price) || 0; tot += (p - Math.min(p, Math.max(0, Number(x.discount) || 0))) * Math.max(1, parseInt(x.qty, 10) || 1); });
    const sel = $('posGiftPct'); if (sel && sel.dataset.rg !== rg.mn + '-' + rg.mx) { let o = ''; const step = Math.max(1, Math.ceil((rg.mx - rg.mn + 1) / 40)); for (let v = rg.mn; v <= rg.mx; v += step) o += '<option value="' + v + '">' + v + '%</option>'; if ((rg.mx - rg.mn) % step) o += '<option value="' + rg.mx + '">' + rg.mx + '%</option>'; sel.innerHTML = o; sel.dataset.rg = rg.mn + '-' + rg.mx; sel.value = String(rg.df); if (!sel.value) sel.selectedIndex = sel.options.length - 1; }
    const pc = sel && sel.value ? Number(sel.value) : rg.df, cap = Number(st.nxtCap2 == null ? 0 : st.nxtCap2), mn = Number(st.nxtMin) || 0, v = Math.floor(cap > 0 ? Math.min(tot * pc / 100, cap) : tot * pc / 100), ok = on && (STATE.cart || []).length > 0;
    row.style.display = ok ? '' : 'none'; if (!ok && $('posGift')) $('posGift').checked = false; if (ok) { $('posGiftLbl').textContent = '🎁 إضافة كوبون هدية: خصم ' + pc + '%' + (cap > 0 ? ' (يصل إلى ' + v + ' ج)' : '') + ' على فاتورتهم الجاية'; $('posGiftPctBox').style.display = rg.mx > rg.mn ? '' : 'none'; }
  }
  function nxtClose() { const el = document.getElementById('nxtChip'); if (el) { clearTimeout(el._t); el.remove(); } }
  async function nxtIssue() {
    const el = document.getElementById('nxtChip'); if (!el) return; const inv = el._inv, m = el._m || {}; nxtClose();
    const r = await runServer('issueNextCouponData', inv, '', '', STATE.password); if (srvFail_(r, 'خطأ')) return;
    giftSet_(inv, { nx: 1, code: r.code, pct: r.pct || 0, cap: r.cap || 0, amt: r.amt, use: r.use || 0, expiry: r.expiry, store: r.store || '', owner: r.owner || '' }); try { if (STATE.currentReceiptData && STATE.currentReceiptData.invoiceId === inv && $('rcptPreviewImg')) renderReceiptCanvas(); } catch (e) {}
    const cv = buildCouponCanvas({ code: r.code, pct: r.pct || 0, cap: r.cap || 0, amt: r.amt || 0, use: r.use || 0, expiry: r.expiry, store: r.store || '', owner: r.owner || '' }), u = cv.toDataURL('image/png'); cv.width = cv.height = 0; STATE.nxtLast = { code: r.code, amt: r.cap || r.amt, expiry: r.expiry, url: u, ph: m.ph || '' };
    const wa = m.ph && m.ph !== '-' ? waLink_(m.ph, (r.cap > 0 ? '🎁 كوبون خصم ' + r.pct + '% يصل إلى ' + r.cap + ' جنيه على فاتورتك الجاية. الكود: ' : r.pct > 0 ? '🎁 خصم ' + r.pct + '% على فاتورتك الجاية. الكود: ' : '🎁 كوبون خصم ' + r.amt + ' جنيه على فاتورتك الجاية. الكود: ') + r.code + ' (صالح لحد ' + r.expiry + ')') : '';
    openModal('🎁 كوبون الزيارة الجاية' + (r.existing ? ' (اتعمل قبل كده)' : ''), '<img src="' + u + '" alt="coupon" style="width:100%;max-width:440px;display:block;margin:0 auto;background:#fff;border-radius:6px;-webkit-touch-callout:default;"><div style="text-align:center;font-size:12px;margin:6px 0;">اضغط مطوّلاً على الكوبون واختار حفظ الصورة. الكوبون لأي حد معاه (مش مربوط برقم).</div><div class="flex-gap" style="justify-content:center;flex-wrap:wrap;"><button class="btn btn-sm" onclick="nxtSave()">🖼️ تحميل</button><button class="btn btn-sm" onclick="nxtPrint()">🖨️ طباعة</button>' + (wa ? '<a class="btn btn-sm btn-success" href="' + wa + '" target="_blank" rel="noopener">📲 واتساب</a>' : '') + '</div>');
  }
  (function () { const o = renderCart; renderCart = function () { const r = o.apply(this, arguments); try { giftRowUpd_(); } catch (e) {} return r; }; })();
  function nxtSave() { const k = STATE.nxtLast; if (!k) return; const a = document.createElement('a'); a.href = k.url; a.download = 'coupon-' + k.code + '.png'; document.body.appendChild(a); a.click(); a.remove(); }
  function nxtPrint() { const k = STATE.nxtLast; if (!k) return; cpPrintHtml_([k.url], 1); }
  async function waInvChip_(m, res) {
    if (m.giftP) { try { await m.giftP; } catch (e) {} }
    if (!res || res.duplicate || m.isG || !m.ph || m.ph === '-' || /^(0|false|off)$/i.test(String((STATE.settings && STATE.settings.waInvOn) || '1'))) return;
    const items = (m.sold || []).map(x => String(x.name || '') + (x.qty > 1 ? ' x' + x.qty : '')).filter(Boolean).join('، '), total = Number(res.netPaid != null ? res.netPaid : res.grossTotal || 0);
    let msg = waTpl_('waTplInv', 'أهلاً {name}، فاتورتك {inv} الإجمالي {total} ج. شكراً لتعاملك مع نافع ستور.', { name: rcptTxt_(m.name), inv: rcptTxt_(res.invoiceId, '-'), items: items, total: total, pts: res.newTotalPoints != null ? res.newTotalPoints : '' }) + (res.cpn && res.cpn.code ? ' ' + waTpl_('waTplCpn', '🎁 هديتنا ليك: كوبون خصم {cpct}% على فاتورتك الجاية، الكود {coupon} (صالح لحد {cexp}).', { cpct: res.cpn.pct, coupon: res.cpn.code, cexp: res.cpn.expiry }) : ''); { const gg_ = giftGet_(res.invoiceId); if (gg_ && gg_.code && !(res.cpn && res.cpn.code === gg_.code)) msg += ' ' + (gg_.pct > 0 ? '🎁 كوبون خصم ' + gg_.pct + '%' + (gg_.cap > 0 ? ' يصل إلى ' + gg_.cap + ' جنيه' : '') + ' على فاتورتك الجاية. الكود: ' : '🎁 كوبون خصم ' + gg_.amt + ' جنيه على فاتورتك الجاية. الكود: ') + gg_.code + ' (صالح لحد ' + gg_.expiry + ')'; }
    let lk = ''; try { const r1 = await runServer('getInvoiceLink', res.invoiceId, STATE.password); if (r1 && r1.success) lk = r1.url; } catch (_) {} const u = waLink_(m.ph, lk ? msg + ' ' + lk : msg);
    if (!u) return;
    const uTxt = waLink_(m.ph, msg);
    let nmBlob = null; try { const r0 = await runServer('getInvoiceImageData', res.invoiceId, STATE.password); if (r0 && r0.success) { const cv0 = buildReceiptCanvasElement(r0); if (cv0) { nmBlob = await new Promise(r => cv0.toBlob(r, 'image/png')); cv0.width = cv0.height = 0; } } } catch (_) {}
    let el = document.getElementById('waInvChip'); if (!el) { el = document.createElement('div'); el.id = 'waInvChip'; el.style.cssText = 'position:fixed;bottom:70px;right:10px;z-index:9999;background:#14532d;color:#fff;padding:8px 12px;border-radius:12px;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,.4);'; document.body.appendChild(el); }
    el._u = u; el._share = { inv: res.invoiceId || '', msg: msg, blob: nmBlob, uTxt: uTxt }; el.innerHTML = '<span onclick="waInvOpen()" style="cursor:pointer;">💬 ابعت صورة الفاتورة ' + esc(m.name || '') + ' واتساب</span> <span onclick="waInvClose()" style="cursor:pointer;margin-right:8px;">✕</span>';
    clearTimeout(el._t); el._t = setTimeout(waInvClose, 30000);
  }
  async function waInvOpen() { const el = document.getElementById('waInvChip'); if (!el) return; const d = el._share;
    if (d) { try {
      if (!d.blob) { const r0 = await runServer('getInvoiceImageData', d.inv, STATE.password); if (r0 && r0.success) { const cv0 = buildReceiptCanvasElement(r0); if (cv0) { d.blob = await new Promise(r => cv0.toBlob(r, 'image/png')); cv0.width = cv0.height = 0; } } }
      if (d.blob && navigator.clipboard && window.ClipboardItem) {
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': d.blob })]); toast('اتنسخت صورة الفاتورة ✅ الصقها في شات العميل'); if (d.uTxt) { window.open(d.uTxt, '_blank'); } waInvClose(); return; } catch (_) { if (d.uTxt) { window.open(d.uTxt, '_blank'); waInvClose(); return; } }
      }
      if (d.blob && navigator.canShare && navigator.canShare({ files: [new File([d.blob], 'receipt.png', { type: 'image/png' })] })) {
        try { await navigator.share({ files: [new File([d.blob], d.inv + '.png', { type: 'image/png' })], title: d.inv, text: d.msg }); waInvClose(); return; } catch (_) { return; }
      }
    } catch (_) {} }
    if (el._u) { window.open(el._u, '_blank'); } waInvClose(); }
  function waInvClose() { const el = document.getElementById('waInvChip'); if (el) { clearTimeout(el._t); el.remove(); } }
  function sqDone(it) {
    const m = it.meta || {}, res = it.res; it.doneAt = Date.now(); setTimeout(sqRender, 9000); STATE.allSalesCache = null;
    if (res.requestSaved) { toast(res.message, true); return; }
    if (m.coupon && !res.duplicate) { runServer('couponRedeem', m.coupon, m.ph, res.invoiceId || '', STATE.password).then(q => { if (q && !q.success) toast('تنبيه الكوبون: ' + (q.message || ''), true); else if (q && q.warn) toast('⚠️ ' + q.warn, true); }).catch(() => {}); }
    if (!m.isG && m.ph && m.ph !== '-' && formatPhoneClient($('posCustPhone').value.trim()) === m.ph) { STATE.selectedCustPoints = res.newTotalPoints || 0; $('posCustPtsHint').innerText = 'الرصيد المحدث بعد الفاتورة: ' + res.newTotalPoints + ' نقطة'; }
    setTimeout(() => { try { loadProducts(); loadCustomers(); } catch (e) {} }, 1500);
    toast('✅ اتحفظت ' + it.label);
    try { if (m.gift) { m.giftP = nxtAttach_(res, m); } else nxtChip_(m, res); } catch (e) {}
    if (m.wasNew && !m.isG && m.ph && m.ph !== '-' && !res.duplicate) { runServer('issueNewCustCouponData', m.ph, 1, STATE.password).then(q => { if (q && q.success && q.code) { res.cpn = q; toast('🎟️ كوبون ' + q.pct + '% للعميل: ' + q.code); } try { waInvChip_(m, res); } catch (e) {} }).catch(() => { try { waInvChip_(m, res); } catch (e) {} }); return; }
    try { waInvChip_(m, res); } catch (e) {}
  }
  function sqRetry(k) { const it = SQ.items[k]; if (!it) return; it.st = 'queued'; it.tries = 0; sqSave(); sqRender(); sqPump(); }
  function sqDrop(k) {
    const it = SQ.items[k]; if (!it) return;
    if (it.st === 'sending') return sqCancelSending_(it);
    if (it.st === 'canceling') return toast('بيتم الإلغاء...', true);
    if (it.st !== 'done' && !confirm('إلغاء الفاتورة دي؟ مش هتتسجل خالص ومش هترجع.')) return;
    if (it.st !== 'done') sqRestock_(it);
    SQ.items.splice(k, 1); sqSave(); sqRender();
  }
  function sqReceipt(k) { const it = SQ.items[k]; if (it && it.res && it.res.invoiceId) { if (it.meta && it.meta.coupon) it.res.couponCode = it.meta.coupon; showThermalPngModal(it.res, it.meta.sold); sqClearDone(); waInvClose(); } else toast('الإيصال غير متاح', true); }
  function sqClearDone() { SQ.items = SQ.items.filter(x => x.st !== 'done'); SQ.open = false; sqRender(); }
  function sqToggle() { SQ.open = !SQ.open; sqRender(); }
  function sqRender() {
    let box = document.getElementById('sqBox');
    if (!box) { box = document.createElement('div'); box.id = 'sqBox'; box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9990;font-size:12px;pointer-events:none;'; document.body.appendChild(box); }
    box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9990;font-size:12px;pointer-events:none;';
    SQ.items = SQ.items.filter(x => x.st !== 'done' || !x.doneAt || Date.now() - x.doneAt < 8000);
    SQ.items = SQ.items.filter((x, k, a) => x.st !== 'done' || a.filter(y => y.st === 'done').indexOf(x) >= a.filter(y => y.st === 'done').length - 5);
    const pend = SQ.items.filter(x => x.st === 'queued' || x.st === 'sending' || x.st === 'retry').length;
    const fail = SQ.items.filter(x => x.st === 'failed').length;
    const done = SQ.items.filter(x => x.st === 'done').length;
    if (!SQ.items.length) { box.style.display = 'none'; return; }
    const total = pend + fail + done;
    let pct = 100;
    if (pend || fail) {
      const sending = SQ.items.filter(x => x.st === 'sending');
      let creep = 0;
      if (sending.length) { const st0 = Math.min.apply(null, sending.map(x => x.startedAt || Date.now())); creep = Math.min(0.85, (Date.now() - st0) / 4000 * 0.85); }
      pct = total ? Math.round(((done + creep * sending.length) / total) * 100) : 0;
      if (pct > 95) pct = 95;
      if (pct < 6) pct = 6;
    }
    const off_ = sqOffline_();
    const prodOnly_ = SQ.items.filter(x => x.st !== 'done').every(x => x.meta && x.meta.kind === 'product');
    const cur = Math.min(total, done + 1);
    const label = fail ? ('⚠️ فشل ' + fail + (pend ? ' · بيتحفظ ' + cur + ' من ' + total : ''))
      : pend ? (off_ ? ('📴 ' + pend + ' ' + (prodOnly_ ? 'صنف' : 'فاتورة') + ' مستنية النت' + (total > 1 ? ' · ' + cur + ' من ' + total : '')) : ('⏳ بيتحفظ ' + cur + ' من ' + total))
      : '✅ اتحفظ';
    const col = fail ? '#b91c1c' : pend ? '#b45309' : '#15803d';
    box.style.display = 'block';
    box.style.pointerEvents = 'none';
    let h = '<div style="pointer-events:auto;background:#0f172a;border:1px solid #334155;border-radius:14px;padding:8px 10px;box-shadow:0 6px 18px rgba(0,0,0,.55);color:#fff;">'
      + '<div style="display:flex;align-items:center;gap:8px;">'
      + '<span style="flex:1;font-weight:800;">' + label + '</span>'
      + '<span onclick="sqToggle()" style="cursor:pointer;padding:3px 8px;border-radius:9px;background:#1e293b;font-size:11px;">تفاصيل</span>'
      + (!pend && !fail ? '<span onclick="sqClearDone()" style="cursor:pointer;padding:3px 9px;border-radius:9px;background:#334155;font-size:11px;">إخفاء</span>' : '')
      + '</div>'
      + '<div style="height:7px;background:#1e293b;border-radius:7px;margin-top:7px;overflow:hidden;"><div style="height:100%;width:' + pct + '%;background:' + col + ';transition:width .35s linear;border-radius:7px;"></div></div>'
;
    if (SQ.open || fail) h += '<div style="margin-top:6px;max-height:38vh;overflow:auto;background:#111827;border:1px solid #334155;border-radius:10px;padding:6px;">' + SQ.items.map((x, k) => '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;border-bottom:1px solid #1f2937;padding:5px 0;font-size:11.5px;">' + (x.st === 'done' ? '✅' : x.st === 'failed' ? '⚠️' : x.st === 'sending' ? '⏳' : '•') + '<span style="flex:1 1 40%;min-width:0;overflow:hidden;text-overflow:ellipsis;">' + esc(String(x.label || '')) + '</span>' + (x.st === 'done' ? '<span onclick="sqReceipt(' + k + ')" style="cursor:pointer;padding:2px 7px;border-radius:8px;background:#1e293b;">🧾</span>' : sqRowBtns_(x, k)) + '</div>').join('') + '</div>';
    h += '</div>';
    box.innerHTML = h;
    if (!SQ._anim) SQ._anim = setInterval(function () { try { if (SQ.items.some(x => x.st === 'queued' || x.st === 'sending' || x.st === 'retry')) sqRender(); } catch (e) {} }, 500);
    if (!pend && !fail) { clearTimeout(SQ._hide); SQ._hide = setTimeout(function () { const b = document.getElementById('sqBox'); if (b && !SQ.items.some(x => x.st !== 'done')) { b.style.display = 'none'; } }, 2500); }
  }
  (function () {
    function bar_() { let b = document.getElementById('offBar'); if (!b) { b = document.createElement('div'); b.id = 'offBar'; b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99990;background:#b91c1c;color:#fff;text-align:center;font-size:12px;padding:3px 8px;display:none;'; document.body.appendChild(b); } return b; }
    let was = false;
    function upd_() { const b = bar_(), off = sqOffline_(); if (off) { let t = ''; try { const ls = Number(localStorage.getItem('nf_lastsync') || 0); if (ls) t = ' · آخر تحديث للأسعار ' + new Date(ls).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); } catch (e) {} b.textContent = '📴 أوفلاين: شغال من آخر نسخة محفوظة' + t + '. البيع بيتحفظ وهيتبعت لما النت يرجع'; b.style.display = 'block'; try { document.body.classList.add('offbar-on'); document.body.style.setProperty('--offh', (b.offsetHeight || 0) + 'px'); } catch (e) {} } else { b.style.display = 'none'; try { document.body.classList.remove('offbar-on'); document.body.style.removeProperty('--offh'); } catch (e) {} } if (was && !off) { try { sqPump(); setTimeout(() => { try { loadProducts(); loadCustomers(); } catch (e) {} }, 2500); toast('✅ النت رجع. بيتبعت اللي مستني'); } catch (e) {} } was = off; sqRender(); }
    window.addEventListener('nafe-net', upd_); window.addEventListener('online', () => { window.NAFE_OFFLINE = false; upd_(); }); window.addEventListener('offline', upd_);
    setInterval(() => { try { if (!sqOffline_() && SQ.items.some(x => x.st === 'queued' || (x.st === 'retry' && (x.nextAt || 0) <= Date.now()))) sqPump(); else if (sqOffline_() && navigator.onLine !== false) { runServerQuiet('getPublicStoreBranding'); } } catch (e) {} }, 20000);
    setTimeout(upd_, 2000);
  })();
  window.addEventListener('beforeunload', e => { if (SQ.items.some(x => x.st !== 'done')) { e.preventDefault(); e.returnValue = ''; return ''; } });
  setInterval(() => { if (STATE.password) sqPump(); }, 4000);
  sqLoad();

  function wrapArabicText(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/), lines = []; let cur = '';
    for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width <= maxW) cur = t; else { if (cur) lines.push(cur); cur = w; } }
    if (cur) lines.push(cur); return lines;
  }

  /* ==== فاتورة فورية: بتظهر لحظة الضغط، قبل ما السيرفر يرد ==== */
  function rcptOpenInstant_(opId, items, tot, o) {
    const mb = document.getElementById('modalBackdrop');
    if (mb && mb.style.display === 'flex') return false;
    const now_ = new Date(), pad = n => String(n).padStart(2, '0');
    let gross = 0;
    items.forEach(x => { const pr = Number(x.price) || 0; gross += pr * Math.max(1, parseInt(x.qty, 10) || 1); });
    const prov = {
      _pending: true, _opId: opId, invoiceId: (String(o && o.inv || '').trim() || '…'), _provTime: true,
      dateFormatted: now_.getFullYear() + '-' + pad(now_.getMonth() + 1) + '-' + pad(now_.getDate()),
      timeFormatted: pad(now_.getHours()) + ':' + pad(now_.getMinutes()),
      customerName: String(o.name || '').trim() || 'عميل نقدي', customerPhone: o.ph || '-',
      cashierName: STATE.user, grossTotal: gross, netPaid: tot,
      actualCashCollected: (o.paid === '' || o.paid === undefined || o.paid === null) ? undefined : Number(o.paid),
      isGuestCustomer: !!o.isG, storeSettings: STATE.settings || {}
    };
    showThermalPngModal(prov, items);
    return true;
  }
  function rcptStatus_(html, color, bg) {
    const el = document.getElementById('rcptStatus');
    if (!el) return;
    el.innerHTML = html; el.style.color = color; el.style.background = bg;
  }
  /* ==== وقت الفاتورة من السيرفر: ساعة التليفون الغلط ما تختمش الإيصال ==== */
  function srvHHMM_(t) { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? ((+m[1]) * 60 + (+m[2])) : null; }
  function clockSkewNote_(serverHHMM) {
    try {
      const s = srvHHMM_(serverHHMM); if (s === null) return;
      const d = new Date(), dev = d.getHours() * 60 + d.getMinutes();
      let diff = s - dev; if (diff > 720) diff -= 1440; if (diff < -720) diff += 1440;
      if (Math.abs(diff) < 3) return;
      const day = new Date().toISOString().slice(0, 10);
      try { if (localStorage.getItem('nf_clock_warn') === day) return; localStorage.setItem('nf_clock_warn', day); } catch (e) {}
      const mins = Math.abs(diff), hh = Math.floor(mins / 60), mm = mins % 60;
      const word = diff > 0 ? 'متأخرة' : 'متقدمة';
      const hw = hh === 0 ? '' : (hh === 1 ? 'ساعة' : (hh === 2 ? 'ساعتين' : (hh <= 10 ? hh + ' ساعات' : hh + ' ساعة')));
      const mw = mm === 1 ? 'دقيقة' : (mm === 2 ? 'دقيقتين' : (mm <= 10 ? mm + ' دقايق' : mm + ' دقيقة'));
      const amount = hh ? (hw + (mm ? ' و' + mw : '')) : mw;
      toast('⏰ ساعة التليفون ' + word + ' ' + amount + ' عن السيرفر — من الإعدادات خلي التاريخ والوقت «تلقائي». الفواتير بتتسجل بوقت السيرفر.', true);
    } catch (e) {}
  }
  function rcptServerTime_(cur, id) {
    try {
      if (!cur || !id || id === '…') return;
      runServerQuiet('getInvoiceImageData', id, STATE.password).then(function (d) {
        try {
          if (!d || !d.success) return;
          if (d.timeFormatted) clockSkewNote_(d.timeFormatted);
          if (!d.dateFormatted && !d.timeFormatted) return;
          if (d.dateFormatted) cur.dateFormatted = d.dateFormatted;
          if (d.timeFormatted) cur.timeFormatted = d.timeFormatted;
          cur._provTime = false;
          if (STATE.currentReceiptData !== cur || cur._pending) return;
          try { renderReceiptCanvas(); } catch (e) {}
          try { rcptTextFill_(); } catch (e) {}
        } catch (e) {}
      }).catch(function () {});
    } catch (e) {}
  }
  function rcptConfirm_(res, items) {
    const cur = STATE.currentReceiptData; if (!cur) return;
    const op = cur._opId;
    Object.assign(cur, res, { _pending: false, _opId: op });
    try { rcptServerTime_(cur, res.invoiceId); } catch (e) {}
    if (items && items.length) STATE.currentReceiptItems = items;
    const t = document.getElementById('modalTitle'); if (t) t.innerText = '🧾 إيصال حراري PNG (' + rcptTxt_(res.invoiceId, '-') + ')';
    rcptStatus_('✅ <b>الفاتورة اتحفظت</b> — رقم ' + esc(rcptTxt_(res.invoiceId, '-')), '#047857', 'rgba(4,120,87,.12)');
    try { renderReceiptCanvas(); } catch (e) {}
    try { rcptTextFill_(); } catch (e) {}
    try { rcptCouponPoll_(res.invoiceId, cur); } catch (e) {}
    try { if (!cur._qrUrl) runServer('getInvoiceLink', res.invoiceId, STATE.password).then(r => { if (r && r.success && STATE.currentReceiptData === cur) { cur._qrUrl = r.url; renderReceiptCanvas(); } }).catch(() => {}); } catch (e) {}
  }
  function rcptCouponPoll_(id, ref, tries) {
    tries = tries == null ? 6 : tries;
    const paint = () => { try { if ($('rcptPreviewImg') && STATE.currentReceiptData && (STATE.currentReceiptData === ref || STATE.currentReceiptData.invoiceId === id) && !STATE.currentReceiptData._pending) renderReceiptCanvas(); } catch (e) {} };
    if (giftGet_(id)) { paint(); return; }
    if (tries <= 0) return;
    giftFetch_(id).then(g => { if (g) paint(); else setTimeout(() => rcptCouponPoll_(id, ref, tries - 1), 1200); }).catch(() => setTimeout(() => rcptCouponPoll_(id, ref, tries - 1), 1200));
  }
  function rcptMarkFailed_(it, msg) {
    const cur = STATE.currentReceiptData; if (!cur || !cur._pending || cur._opId !== it.id) return;
    const txt_ = (it && it.shiftClosed)
      ? ('⚠️ <b>الفاتورة لسه مااتحفظتش</b> — الوردية مقفولة — اضغط «فتح الوردية» وهي هتتحفظ لوحدها')
      : ('⚠️ <b>الفاتورة لسه مااتحفظتش</b> — ' + esc(msg || '') + ' — اضغط «إعادة» في شريط الحفظ اللي تحت');
    rcptStatus_(txt_, '#dc2626', 'rgba(220,38,38,.12)');
  }

  function showThermalPngModal(inv, items) {
    const env = {
      owner: STATE.user,
      read: id => runServerQuiet('getInvoiceImageData', id, STATE.password),
      block: () => openModal('مراجعة بنود الإيصال', '<p style="line-height:1.7;">ماقدرناش نفرّق الأصناف المرتجعة عن اللي اتباعوا بالسجل الحالي. وقفنا النسخ والمشاركة عشان ما يطلعش إيصال غلط. راجع الفاتورة في سجل المبيعات.</p>')
    };
    return ReceiptLinesSafe.show(inv, Array.isArray(items) ? items : [], showThermalPngReady_, env);
  }
  function showThermalPngReady_(inv, items) {
    STATE.currentReceiptData = inv; STATE.currentReceiptItems = items;
    const defNote = inv.receiptComment || STATE.settings.niceComment || 'نورت نافع ستور 😊.. يومك سعيد وبانتظار زيارتك دائماً!';
    openModal(`🧾 إيصال حراري PNG (${inv._pending ? 'جارٍ الحفظ…' : rcptTxt_(inv.invoiceId, '-')})`, `
      <div id="rcptStatus" style="font-size:13px;padding:8px 10px;border-radius:8px;margin-bottom:10px;${inv._pending ? 'background:rgba(217,119,6,.12);color:#b45309;' : 'background:rgba(4,120,87,.12);color:#047857;'}">${inv._pending ? '⏳ <b>الفاتورة على الشاشة</b> — بتتحفظ في الخلفية، تقدر تشاركها أو تنسخها من دلوقتي' + (inv._provTime ? ' · <span style="opacity:.8">الوقت مبدئي وهيتصحح بوقت السيرفر لما تتحفظ</span>' : '') : '✅ <b>الفاتورة اتحفظت</b> — رقم ' + esc(rcptTxt_(inv.invoiceId, '-'))}</div>
      <div class="form-row"><label>الملاحظة اللطيفة أسفل الإيصال (تتحدث في الصورة فوراً)</label><div class="flex-gap"><input type="text" id="rcptCustomNiceNote" value="${esc(defNote)}" oninput="renderReceiptCanvas()"><button class="btn btn-sm btn-primary" onclick="saveReceiptNiceNoteToSheet()">حفظ بالشيت</button></div></div>
      <div style="text-align:center;background:#1e293b;padding:12px;border-radius:10px;margin-bottom:10px;overflow-x:auto;"><img id="rcptPreviewImg" style="max-width:100%;width:350px;border-radius:6px;box-shadow:0 8px 20px rgba(0,0,0,.5);" alt="إيصال المتجر"></div>
      <div class="flex-gap" style="margin-bottom:12px;"><button class="btn btn-primary" style="flex:1;padding:11px;" onclick="downloadReceiptPng()">💾 حفظ</button><button class="btn btn-success" style="flex:1;padding:11px;" onclick="shareInvoiceImage()">📤 مشاركة الصورة</button></div>${inv._pending ? '<div class="flex-gap" style="margin-bottom:10px;"><button class="btn btn-danger" style="flex:1;padding:11px;" onclick="rcptCancelPending_()">✕ إلغاء الفاتورة</button></div>' : ''}
      <div class="form-row"><label>نص الفاتورة جاهز للنسخ</label><div class="flex-gap" style="align-items:flex-start;"><textarea id="rcptTextPreview" readonly rows="8" style="flex:1;direction:rtl;font-size:13px;line-height:1.7;padding:8px;border:1px solid var(--border);border-radius:8px;background:var(--surface-2);resize:vertical;"></textarea><button class="btn btn-primary" style="padding:11px 14px;" onclick="copyInvoiceText()">📋 نسخ</button></div></div>
      <div class="flex-gap" style="margin-top:10px;"><button class="btn btn-success" style="flex:1;" onclick="shareReceiptWhatsApp()">📲 إرسال واتساب</button><button class="btn" style="flex:1;" onclick="nxtFromReceipt()">🎁 كوبون الزيارة الجاية</button>${inv._pending ? '' : '<button class="btn" style="flex:1;" onclick="warrOpen_()">🛡️ ضمان على الفاتورة دي</button>'}</div>
    `);
    renderReceiptCanvas(); rcptTextFill_();
    if (!inv._pending) {
      rcptCouponPoll_(inv.invoiceId, inv);
      if (!inv._qrUrl) runServer('getInvoiceLink', inv.invoiceId, STATE.password).then(r => { if (r && r.success && STATE.currentReceiptData === inv) { inv._qrUrl = r.url; renderReceiptCanvas(); } }).catch(() => {});
    }
  }

  function rcptTextFill_() { const t = $('rcptTextPreview'); if (t) t.value = invoiceText_(); }

  function giftGet_(id) { try { return (STATE.gifts && STATE.gifts[id]) || (JSON.parse(localStorage.getItem('nafe_gifts_v1') || '{}')[id]) || null; } catch (e) { return null; } }
  function giftSet_(id, g) { try { STATE.gifts = STATE.gifts || {}; STATE.gifts[id] = g; const m = JSON.parse(localStorage.getItem('nafe_gifts_v1') || '{}'); m[id] = g; const ks = Object.keys(m); if (ks.length > 40) delete m[ks[0]]; localStorage.setItem('nafe_gifts_v1', JSON.stringify(m)); } catch (e) {} }
  function buildReceiptCanvasElement(ov) {
    if (ov) { ov = ReceiptLinesSafe.directPng(ov); if (!ov) return null; }
    const cv = buildReceiptBase_(ov); if (!cv) return cv; const inv = ov ? ov.inv : STATE.currentReceiptData, g = inv && inv.invoiceId ? giftGet_(inv.invoiceId) : null; if (!g) return cv;
    try { const gc = buildCouponCanvas({ code: g.code, pct: g.pct || 0, cap: g.cap || 0, amt: g.cap ? 0 : g.amt, use: g.use || 0, expiry: g.expiry, store: g.store || '', owner: g.owner || '', nx: !!g.nx, inv: g.inv === undefined ? 0 : g.inv, invLeft: g.invLeft === undefined ? '' : g.invLeft }), GAP = 36, out = document.createElement('canvas'); out.width = Math.max(cv.width, gc.width); out.height = cv.height + GAP + gc.height; const x = out.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, out.width, out.height); x.drawImage(cv, (out.width - cv.width) / 2, 0); x.strokeStyle = '#000'; x.lineWidth = 1.5; x.setLineDash([8, 6]); x.beginPath(); x.moveTo(14, cv.height + GAP / 2); x.lineTo(out.width - 14, cv.height + GAP / 2); x.stroke(); x.setLineDash([]); x.fillStyle = '#000'; x.font = '13px Tahoma,Arial'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillRect(out.width / 2 - 52, cv.height + GAP / 2 - 9, 104, 18); x.fillStyle = '#000'; x.fillText('✂ قص هنا', out.width / 2, cv.height + GAP / 2 + 5); x.drawImage(gc, (out.width - gc.width) / 2, cv.height + GAP); cv.width = cv.height = 0; gc.width = gc.height = 0; return out; } catch (e) { return cv; }
  }
  let _rcptTplHead = null, _rcptTplFoot = null;
  function rcptTplHead_(s) {
    const key = [s.storeName || '', s.storeSubTitle || '', s.storePhone || ''].join('|');
    if (_rcptTplHead && _rcptTplHead.key === key) return _rcptTplHead.cv;
    const W = 440, H = 246, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.direction = 'rtl'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const dash = y => { ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(W - 22, y); ctx.stroke(); ctx.restore(); };
    const sPh = formatPhoneClient(s.storePhone || '01050805027');
    ctx.textAlign = 'center'; ctx.fillStyle = '#0f172a'; ctx.font = 'bold 24px Tahoma,Arial'; ctx.fillText(s.storeName || 'نافــع ستور - NAFE3.STORE', W / 2, 42);
    ctx.font = '14px Tahoma,Arial'; ctx.fillStyle = '#334155'; ctx.fillText(s.storeSubTitle || '', W / 2, 66); if (sPh && sPh !== '-') ctx.fillText('هاتف: ' + sPh, W / 2, 88);
    dash(104);
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 13px Tahoma,Arial'; ctx.textAlign = 'right'; ctx.fillText('الصنف', W - 24, 232); ctx.textAlign = 'center'; ctx.fillText('الكمية', 175, 232); ctx.textAlign = 'left'; ctx.fillText('السعر', 24, 232); dash(244);
    _rcptTplHead = { key: key, cv: cv }; return cv;
  }
  function rcptTplFoot_(lines) {
    const key = (lines || []).join('|');
    if (_rcptTplFoot && _rcptTplFoot.key === key) return _rcptTplFoot.cv;
    const W = 440, H = Math.max(1, (lines || []).length * 20), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.font = '12px Tahoma,Arial'; ctx.fillStyle = '#475569';
    (lines || []).forEach((l, i) => ctx.fillText(l, W / 2, 15 + i * 20));
    _rcptTplFoot = { key: key, cv: cv }; return cv;
  }
  function buildReceiptBase_(ov) {
    const inv = ov ? ov.inv : STATE.currentReceiptData, items = ov ? ov.items : (STATE.currentReceiptItems || []); if (!inv) return null;
    let nice = ov ? (ov.nice || '') : ($('rcptCustomNiceNote')?.value || '').trim(); const s = ov ? ov.s : (inv.storeSettings || STATE.settings); if (!ov && inv.cpn && inv.cpn.code) nice = (nice ? nice + ' • ' : '') + '🎁 كوبون ' + inv.cpn.pct + '% للفاتورة الجاية: ' + inv.cpn.code + ' (لحد ' + inv.cpn.expiry + ')';
    const sPh = formatPhoneClient(s.storePhone || '01050805027'), cPh = formatPhoneClient(inv.customerPhone || '-'), vDays = Number(s.pointsValidityDays || 0);
    const W = 440, maxW = W - 48, tc = document.createElement('canvas').getContext('2d');
    tc.font = 'bold 13px Tahoma,Arial'; const niceL = nice ? wrapArabicText(tc, nice, maxW) : [];
    tc.font = '12px Tahoma,Arial'; const footL = wrapArabicText(tc, s.receiptFooter || 'شكراً لزيارتكم!', maxW), accL = inv.accountingNote ? wrapArabicText(tc, inv.accountingNote, maxW) : [];
    const hasPts = !inv.isGuestCustomer && cPh !== '-', hasDiff = inv.actualCashCollected !== undefined && Number(inv.actualCashCollected) !== Number(inv.netPaid);
    const exL_ = items.filter(it => /\[استبدال_بـ:/.test(String(it.note || ''))), edited_ = items.some(it => /\[تعديل #/.test(String(it.note || '')));
    const exD_ = items.map(it => String(it.note || '').match(/\[فرق_استبدال:(-?[0-9.]+)\|([A-Z0-9-]+)\]/)).find(Boolean) || null, exNm_ = exD_ ? exchName_(exD_[2]) : '';
    const isExch_ = !!exD_ || (!inv._returnsReconciled && Number(inv.returned) > 0 && items.some(it => !it.isReturned && /\[تعديل #/.test(String(it.note || ''))));
    const exDiff_ = exD_ ? Number(exD_[1]) : (isExch_ ? Number((Number(inv.netPaid) - Number(inv.returned)).toFixed(2)) : null);
    const warrL_ = items.filter(it => !it.isReturned).map(it => warrLine_(inv, it)).filter(Boolean);
    const exQr = s.receiptQrMode === 'custom' ? String(s.receiptExtraQr || '').trim() : '', itOrig = items.reduce((a, it) => a + (it.price > 0 && !it.isReturned ? Number((it.price * (it.qty || 1)).toFixed(2)) : 0), 0), itFin = items.reduce((a, it) => { const q = it.qty || 1, fu = it.finalUnitPrice !== undefined ? it.finalUnitPrice : (it.price - (it.discount || 0)); return a + (it.price > 0 && !it.isReturned ? Number((fu * q).toFixed(2)) : 0); }, 0), grossUse_ = (Number(inv.returned) > 0 ? itOrig : Number(inv.grossTotal || 0)), hasGross = grossUse_ > Number(inv.netPaid) + 0.004, itDisc = Number((itOrig - itFin).toFixed(2)), itRows = itDisc > 0.004 ? (hasGross ? 1 : 2) : 0, H = 660 + (items.length * 38) + (exL_.length * 22) + (edited_ ? 22 : 0) + (exDiff_ !== null ? 24 : 0) + (Number(inv.returned) > 0 ? 22 : 0) + (itRows * 22) + (hasGross ? 24 : 0) + (hasDiff ? 24 : 0) + (hasPts ? (vDays > 0 ? 54 : 34) : 0) + (accL.length * 20) + (niceL.length * 22) + (footL.length * 20) + (warrL_.length ? warrL_.length * 18 + 10 : 0);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.direction = 'rtl'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const dash = y => { ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(W - 22, y); ctx.stroke(); ctx.restore(); };
    ctx.drawImage(rcptTplHead_(s), 0, 0);
    ctx.textAlign = 'right'; ctx.fillStyle = '#0f172a'; ctx.font = 'bold 14px Tahoma,Arial'; ctx.fillText('رقم الفاتورة: ' + rcptTxt_(inv.invoiceId, '-'), W - 24, 128);
    ctx.font = '13px Tahoma,Arial'; { const dt_ = rcptTxt_(inv.dateFormatted, '-'), tm_ = rcptTxt_(inv.timeFormatted); ctx.fillText('التاريخ: ' + dt_ + (tm_ ? '  |  ' + tm_ : ''), W - 24, 150); }
    ctx.fillText(`العميل: ${rcptTxt_(inv.customerName, 'عميل نقدي')} (${cPh})`, W - 24, 172); ctx.fillText(`الكاشير: ${rcptTxt_(inv.cashierName, rcptTxt_(STATE.user, '-'))}`, W - 24, 194);
    dash(210);
    if (edited_) { ctx.textAlign = 'right'; ctx.font = 'bold 12px Tahoma,Arial'; ctx.fillStyle = '#b45309'; ctx.fillText('✏️ فاتورة معدّلة', W - 24, 234); }

    let y = 270;
    items.forEach(it => {
      const q = it.qty || 1, oTot = Number((it.price * q).toFixed(2)), fu = it.finalUnitPrice !== undefined ? it.finalUnitPrice : (it.price - (it.discount || 0)), fTot = Number((fu * q).toFixed(2));
      const gift_ = it.isGift === true, ret_ = !!it.isReturned, nmRaw_ = rcptTxt_(it.name, 'صنف') + (gift_ ? ' — هدية' : ''), nm_ = nmRaw_.length > 24 ? nmRaw_.slice(0, 24) + '..' : nmRaw_;
      ctx.font = '13px Tahoma,Arial'; ctx.fillStyle = ret_ ? '#94a3b8' : '#0f172a'; ctx.textAlign = 'right'; ctx.fillText(nm_, W - 24, y);
      if (ret_) { const nw_ = ctx.measureText(nm_).width; ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(W - 24 - nw_, y - 4); ctx.lineTo(W - 24, y - 4); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = ret_ ? '#94a3b8' : '#0f172a'; ctx.textAlign = 'center'; ctx.fillText(String(q), 175, y);
      const isDisc = it.price > 0 && fTot < oTot;
      ctx.textAlign = 'left'; ctx.font = (isDisc ? 'bold 15px' : 'bold 13px') + ' Tahoma,Arial'; ctx.fillStyle = ret_ ? '#94a3b8' : (isDisc ? '#047857' : '#0f172a'); const fStr = fTot.toFixed(2); ctx.fillText(fStr, 24, y);
      if (ret_) { const pw_ = ctx.measureText(fStr).width; ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(24, y - 4); ctx.lineTo(24 + pw_, y - 4); ctx.stroke(); ctx.restore(); }
      if (isDisc) {
        const fw = ctx.measureText(fStr).width, oStr = oTot.toFixed(2), ox = 24 + fw + 10;
        ctx.font = '12px Tahoma,Arial'; ctx.fillStyle = '#64748b'; ctx.fillText(oStr, ox, y);
        const ow = ctx.measureText(oStr).width; ctx.save(); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ox, y - 4); ctx.lineTo(ox + ow, y - 4); ctx.stroke(); ctx.restore();
      }
      const exm_ = String(it.note || '').match(/\[استبدال_بـ:([^|\]]+)\|([^\]]*)\]/);
      if (exm_) { y += 20; ctx.textAlign = 'right'; ctx.font = 'bold 12px Tahoma,Arial'; ctx.fillStyle = '#b45309'; ctx.fillText('↔️ بدل: ' + String(exm_[2] || '').slice(0, 42) + ' (' + exm_[1] + ')', W - 24, y); }
      y += 38;
    });
    if (warrL_.length) { dash(y - 8); y += 18; ctx.textAlign = 'center'; ctx.font = 'bold 12px Tahoma,Arial'; ctx.fillStyle = '#0f172a'; warrL_.forEach(l => { wrapArabicText(ctx, l, W - 48).forEach(t => { ctx.fillText(t, W / 2, y); y += 18; }); }); y += 2; }
    dash(y - 12); y += 16; ctx.textAlign = 'right';
    if (hasGross) { ctx.font = '13px Tahoma,Arial'; ctx.fillStyle = '#475569'; ctx.fillText(`الإجمالي قبل الخصم: ${grossUse_.toFixed(2)} ج.م`, W - 24, y); y += 22; }
    if (itDisc > 0.004) { ctx.font = '13px Tahoma,Arial'; ctx.fillStyle = '#475569'; if (!hasGross) { ctx.fillText(`الإجمالي قبل الخصم: ${itOrig.toFixed(2)} ج.م`, W - 24, y); y += 22; } ctx.fillStyle = '#047857'; ctx.fillText(`${inv.couponCode ? '🎟️ خصم كوبون (' + String(inv.couponCode) + ')' : '🎁 خصم'}: -${itDisc.toFixed(2)} ج.م`, W - 24, y); y += 22; }
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 18px Tahoma,Arial'; ctx.fillText(`${Number(inv.returned) > 0 ? 'صافي الفاتورة' : 'الصافي المطلوب'}: ${Number(inv.netPaid).toFixed(2)} ج.م`, W - 24, y); y += 24;
    if (Number(inv.returned) > 0) { ctx.font = 'bold 13px Tahoma,Arial'; ctx.fillStyle = '#dc2626'; ctx.fillText(`↩️ مرتجع اترد للعميل: ${Number(inv.returned).toFixed(2)} ج.م`, W - 24, y); y += 22; }
    if (exDiff_ !== null) { const dv_ = exDiff_, sfx_ = exNm_ ? ` (بدل ${exNm_})` : ''; ctx.font = 'bold 14px Tahoma,Arial'; ctx.fillStyle = '#b45309'; ctx.fillText(dv_ >= 0 ? `↔️ فرق الاستبدال المطلوب: ${dv_.toFixed(2)} ج.م${sfx_}` : `↔️ المطلوب ردّه للعميل: ${Math.abs(dv_).toFixed(2)} ج.م${sfx_}`, W - 24, y); y += 24; }
    if (hasDiff) { ctx.font = 'bold 14px Tahoma,Arial'; ctx.fillStyle = '#1d4ed8'; ctx.fillText(`المدفوع نقداً: ${Number(inv.actualCashCollected).toFixed(2)} ج.م`, W - 24, y); y += 22; }
    if (hasPts) {
      ctx.font = 'bold 12px Tahoma,Arial'; ctx.fillStyle = Number(inv.newTotalPoints) < 0 ? '#dc2626' : '#1e3a8a';
      ctx.fillText(`⭐ ${inv.earnedPoints !== undefined ? `نقاط الفاتورة: +${inv.earnedPoints}  |  ` : ''}رصيدك الحالي: ${inv.newTotalPoints ?? 0} نقطة`, W - 24, y); y += 20;
      if (vDays > 0 && Number(inv.newTotalPoints) > 0) { ctx.font = '11px Tahoma,Arial'; ctx.fillStyle = '#64748b'; ctx.fillText(`صلاحية النقاط: ${vDays} يوماً من تاريخ آخر عملية`, W - 24, y); y += 20; }
    }
    if (accL.length) { ctx.font = 'bold 11px Tahoma,Arial'; ctx.fillStyle = '#b45309'; accL.forEach(l => { ctx.fillText(l, W - 24, y); y += 18; }); }
    if (niceL.length) { dash(y - 4); y += 18; ctx.textAlign = 'center'; ctx.font = 'bold 13px Tahoma,Arial'; ctx.fillStyle = '#0f172a'; niceL.forEach(l => { ctx.fillText(l, W / 2, y); y += 22; }); }
    y += 6; if (footL.length) { ctx.drawImage(rcptTplFoot_(footL), 0, y - 15); y += footL.length * 20; } y += 6;
    try {
      if (typeof JsBarcode !== 'undefined' && inv.invoiceId) {
        const bc = document.createElement('canvas');
        JsBarcode(bc, String(inv.invoiceId).trim(), { format: 'CODE128', width: 1.8, height: 44, displayValue: true, fontSize: 12, fontOptions: 'bold', font: 'Tahoma,Arial', textMargin: 4, margin: 4, background: '#fff', lineColor: '#0f172a' });
        ctx.drawImage(bc, Math.max(10, (W - bc.width) / 2), y);
        y += bc.height + 8;
      }
    } catch (_) {}
    try {
      if (typeof qrcode !== 'undefined' && inv.invoiceId) {
        const q = qrcode(0, 'M'); q.addData(String(inv._qrUrl || exQr || inv.invoiceId).trim()); q.make();
        const n = q.getModuleCount(), cell = Math.max(3, Math.floor(190 / (n + 8))), size = (n + 8) * cell;
        ctx.fillStyle = '#fff'; ctx.fillRect((W - size) / 2, y, size, size); ctx.fillStyle = '#0f172a';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect((W - size) / 2 + (c + 4) * cell, y + (r + 4) * cell, cell, cell);
        y += size + 6;
      }
    } catch (_) {}
    return cv;
  }

  function renderReceiptCanvas() { const cv = buildReceiptCanvasElement(); if (!cv) return; if ($('rcptPreviewImg')) $('rcptPreviewImg').src = cv.toDataURL('image/png'); cv.width = cv.height = 0; }
  async function saveReceiptNiceNoteToSheet() { const inv = STATE.currentReceiptData; if (!inv) return; const r = await runServer('updateInvoiceComment', inv.invoiceId, $('rcptCustomNiceNote').value.trim()); STATE._invCache = {}; toast(r.message, !r.success); if (STATE._invCache) delete STATE._invCache[inv.invoiceId]; }
  function copyText_(txt, okMsg) {
    function fb() { try { const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;'; document.body.appendChild(ta); ta.focus(); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); toast(okMsg || 'اتنسخ ✅'); } catch (e) { openModal('انسخ النص', '<textarea style="width:100%;height:200px;direction:rtl;">' + esc(txt) + '</textarea>'); } }
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { toast(okMsg || 'اتنسخ ✅'); }, fb); return; } } catch (e) {}
    fb();
  }
  function warrUntil_(inv, it) {
    const u = String((it && it.wUntil) || '').trim();
    if (/^\d{4}-\d\d-\d\d$/.test(u)) { const q = u.split('-'); return q[2] + '-' + q[1] + '-' + q[0]; }
    const d = Number(it && it.wDays) || 0; if (!(d > 0)) return '';
    const src = String((inv && (inv.dateFormatted || inv.date)) || ''), m = src.match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/); if (!m) return '';
    const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); dt.setUTCDate(dt.getUTCDate() + d);
    const p = x => String(x).padStart(2, '0'); return p(dt.getUTCDate()) + '-' + p(dt.getUTCMonth() + 1) + '-' + dt.getUTCFullYear();
  }
  function warrLine_(inv, it) {
    const wd = Number(it && it.wDays) || 0; if (!(wd > 0)) return '';
    const we = warrUntil_(inv, it);
    return '🛡️ لك ضمان لمدة ' + wd + ' يوم على ' + String(it.name || '').replace(/ \(مرتجع\)$/, '') + (we ? ' (لحد ' + we + ')' : '');
  }
  function rcptTxt_(v, dflt) { const t = String(v == null ? '' : v).trim(); return (!t || t === 'undefined' || t === 'null' || t === 'NaN') ? (dflt || '') : t; }
  function warrCode_(it) { const m = String((it && it.note) || '').match(/\[كود:([^\]]+)\]/); return m ? m[1].trim() : ''; }
  function warrOpen_() {
    const inv = STATE.currentReceiptData;
    if (!inv || !inv.invoiceId) return toast('افتح فاتورة الأول', true);
    if (inv._pending) return toast('استنى الفاتورة تتحفظ الأول', true);
    const items = (STATE.currentReceiptItems || []).filter(it => !it.isReturned && warrCode_(it));
    if (!items.length) return toast('مفيش أصناف على الفاتورة دي ينفع عليها ضمان', true);
    const rows = items.map(it => {
      const c = warrCode_(it), q = Number(it.qty) || 1, w = Number(it.wDays) || 0;
      return '<label style="display:flex;gap:6px;align-items:center;cursor:pointer;margin:6px 0;"><input type="checkbox" class="warrPick" data-code="' + esc(c) + '" style="width:auto;"><span>' + esc(it.name) + (q > 1 ? ' ×' + q : '') + (w > 0 ? ' <small style="color:var(--muted);">(عليه ضمان ' + w + ' يوم)</small>' : '') + '</span></label>';
    }).join('');
    openModal('🛡️ ضمان على الفاتورة دي', '<div style="font-size:12px;color:var(--muted);margin-bottom:8px;">الضمان بيبدأ من تاريخ البيع الأصلي (' + esc(String(inv.dateFormatted || '')) + ') وبيتكتب على صف الفاتورة في الشيت، فهيظهر من أي جهاز.</div>' + rows +
      '<div class="form-row"><label>المدة (أيام)</label><input type="number" id="warrDays" min="1" max="3650" value="30" style="direction:ltr;"></div>' +
      '<div class="form-row"><label>باسورد المدير</label><input type="password" id="warrPass" autocomplete="off" placeholder="••••"></div>' +
      '<div id="warrStatus" role="status" style="font-size:12px;line-height:1.7;margin:6px 0;"></div>' +
      '<button class="btn btn-gold w-100" id="warrSaveBtn" onclick="warrSave_()">حفظ الضمان</button>');
  }
  async function warrSave_() {
    const inv = STATE.currentReceiptData; if (!inv || !inv.invoiceId) return;
    const picks = Array.prototype.slice.call(document.querySelectorAll('.warrPick')).filter(c => c.checked).map(c => c.getAttribute('data-code')).filter(Boolean);
    const days = parseInt(($('warrDays') || {}).value || '0', 10), pass = ($('warrPass') || {}).value || '', box = $('warrStatus'), btn = $('warrSaveBtn');
    if (!picks.length) { if (box) box.textContent = 'اختار صنف واحد على الأقل.'; return; }
    if (!(days >= 1 && days <= 3650)) { if (box) box.textContent = 'اكتب مدة صحيحة من 1 لـ 3650 يوم.'; return; }
    if (!pass) { if (box) box.textContent = 'اكتب باسورد المدير.'; return; }
    if (btn) btn.disabled = true;
    const done = []; let okCount = 0;
    for (let i = 0; i < picks.length; i++) {
      const code = picks[i];
      try {
        const r = await runServer('setInvoiceWarrantyData', inv.invoiceId, code, days, pass);
        if (r && r.success === true) {
          okCount++;
          const until = String(r.until || '');
          (STATE.currentReceiptItems || []).forEach(it => { if (warrCode_(it) === code) { it.wDays = Number(r.days || days); it.wUntil = until; } });
          done.push('✅ ' + code + ': اتسجل الضمان' + (until ? ' لحد ' + until : ''));
        } else done.push('⚠️ ' + code + ': ' + ((r && r.message) || 'الحفظ ما تمش'));
      } catch (e) { done.push('⚠️ ' + code + ': ' + ((e && e.message) || 'الحفظ ما تمش')); }
    }
    if (box) box.innerHTML = done.map(x => esc(x)).join('<br>') + '<br><b>' + (okCount ? ('اتحفظ ' + okCount + ' من ' + picks.length + '.') : 'مفيش حاجة اتحفظت.') + '</b>';
    if (btn) btn.disabled = false;
    if (okCount) { try { renderReceiptCanvas(); rcptTextFill_(); } catch (e) {} }
  }
  const invEditRpc_ = (fn, args) => runServer(fn, ...args);
  const invCents_ = n => Math.round(Number(n) * 100);
  function invEditOpen_(invId) {
    const id = String(invId || '').trim().toUpperCase();
    if (!/^INV-[A-Za-z0-9-]{4,40}$/.test(id)) return toast('رقم الفاتورة مش بالشكل الصح.', true);
    if (STATE.invEdit) return toast('فيه فاتورة مفتوحة للتعديل. احفظ أو الغِ التعديل الأول.', true);
    if (!STATE.user || navigator.onLine === false) return toast('افتح الاتصال وسجّل الدخول.', true);
    window.__invEditId = id;
    openModal('تعديل فاتورة <bdi dir="ltr">' + esc(id) + '</bdi>',
      '<div style="font-size:12px;color:var(--muted);margin-bottom:8px;">الفاتورة هتفتح في شاشة البيع بنفس رقمها، وأي تعديل بيتحفظ في الشيت وبيتسجل إنه تعديل.</div>' +
      '<div class="form-row"><label>باسورد المدير</label><input type="password" id="invEditOpenPass" autocomplete="off" placeholder="••••" onkeydown="if(event.key===\'Enter\') invEditLoad_()"></div>' +
      '<div id="invEditOpenMsg" role="status" style="font-size:12px;line-height:1.7;margin:6px 0;"></div>' +
      '<button class="btn btn-gold w-100" id="invEditOpenBtn" onclick="invEditLoad_()">تحميل الفاتورة في السلة</button>');
  }
  async function invEditLoad_() {
    const id = String(window.__invEditId || '').trim().toUpperCase();
    const pass = ($('invEditOpenPass') || {}).value || '', box = $('invEditOpenMsg'), btn = $('invEditOpenBtn');
    if (!id) { if (box) box.textContent = 'رقم الفاتورة مش واضح.'; return; }
    if (!pass) { if (box) box.textContent = 'اكتب باسورد المدير.'; return; }
    if (btn) btn.disabled = true;
    const prevCart_ = STATE.cart, prevWarr_ = STATE.warrantyDays, prevNote_ = ($('posNotes') || {}).value || '';
    try {
      const r = await invEditRpc_('getInvoiceForEditData', [id, pass]);
      if (!r || r.success !== true) throw new Error((r && r.message) || 'الباسورد غير مقبول أو الفاتورة مش موجودة.');
      if (r.mode === 'past' || r.needReturn) throw new Error('الفاتورة أقدم من مدة التعديل. لازم مرتجع وبيعة جديدة.');
      const lines = (r.lines || []).filter(l => !l.returned);
      if (!lines.length) throw new Error('الفاتورة دي ملهاش بنود تتعدل.');
      // One ledger row per unit: group identical code+unit price, keep odd settlement rows on their own.
      const SETTLE_ = /تسوية مديونية|باقي حساب|متبقي على العميل/;
      // The settlement amount is written in the row's note; never guess it.
      const settleAmt_ = note => {
        const pats = [
          /تمت تسوية مديونية سابقة\s*\(\s*(\d+(?:\.\d+)?)\s*ج\.م/,
          /باقي حساب للعميل:\s*(\d+(?:\.\d+)?)\s*ج\.م/,
          /متبقي على العميل:\s*(\d+(?:\.\d+)?)\s*ج\.م/
        ];
        for (let i = 0; i < pats.length; i++) { const m = note.match(pats[i]); if (m) { const v = Number(m[1]); return isFinite(v) ? v : null; } }
        return null;
      };
      const prodOf_ = c => { try { return (STATE.products || []).find(x => String(x.code) === String(c)) || null; } catch (e) { return null; } };
      const prodPrice_ = c => { const pr = prodOf_(c); return pr ? Number(pr.retailPrice) || 0 : 0; };
      const gmap = new Map(), cart = [], blocked = [];
      let noAmount_ = 0;
      lines.forEach(l => {
        const note = String(l.note || ''), cm_ = note.match(/\[كود:([^\]]+)\]/);
        const code = String(l.code || (cm_ ? cm_[1] : '')).trim();
        const pname = (prodOf_(code) || {}).name || '';
        const amt = Number(l.amount), hasAmt = l.amount !== null && l.amount !== undefined && l.amount !== '' && isFinite(amt);
        const settle = SETTLE_.test(note);
        let unit = hasAmt ? amt : 0;
        if (settle) {
          const sv = settleAmt_(note);
          if (sv === null) { blocked.push(code || ('صف ' + l.row)); return; }
          // The settlement lives in the note; the row's own recorded unit price is what remains.
          unit = Math.max(0, Number((unit - sv).toFixed(2)));
        }
        if (!hasAmt) { noAmount_++; unit = prodPrice_(code); }
        const wd = Number(l.wDays) || 0;
        const isGift_ = l.gift === true || l.isGift === true || /\[هدية\]/.test(note);
        if (isGift_) unit = 0;
        const key = code + '|' + unit.toFixed(2) + '|' + wd + '|' + (isGift_ ? 'G' : '');
        let g = gmap.get(key);
        if (!g) { g = { code: code, name: String(pname || l.item || '').trim(), qty: 0, price: Number(unit.toFixed(2)), discount: 0, isCustom: !code, _rows: [], _wDays: wd }; if (isGift_) { g.isGift = true; g._manualGift = true; g._origPrice = prodPrice_(code); } gmap.set(key, g); cart.push(g); }
        g.qty += 1; g._rows.push(Number(l.row));
      });
      if (blocked.length) throw new Error('الفاتورة مش هتفتح للتعديل: مش قادر أقرا مبلغ التسوية من ملاحظة الصف (' + blocked.join('، ') + '). راجع السجل أو كلّم المسؤول — مفيش حاجة اتغيرت.');
      cart.forEach(g => { g._row = g._rows[0]; });
      const wmap_ = {};
      cart.forEach(g => { if (g._wDays > 0) wmap_[warrantyKey_(g)] = g._wDays; });
      if (noAmount_ > 0) toast('تنبيه: ' + noAmount_ + ' صف من غير مبلغ مسجل في السجل — اتاخد سعر المخزن للصف ده.', true);
      STATE.invEdit = { id: id, pass: pass, mode: r.mode, customerName: String(r.customer || ''), savedCart: prevCart_, savedWarranty: prevWarr_, savedNote: prevNote_ };
      STATE.cart = cart; STATE.warrantyDays = wmap_;
      const n_ = $('posNotes'); if (n_) n_.value = '';
      closeModal(); switchTab('pos'); renderCart();
      toast('اتفتحت الفاتورة في السلة — عدّل واحفظ.');
    } catch (e) {
      if (box) box.textContent = (e && e.message) || 'تعذر فتح الفاتورة.';
    } finally { if (btn) btn.disabled = false; }
  }
  function invEditExit_() {
    const e_ = STATE.invEdit; if (!e_) return;
    STATE.invEdit = null;
    STATE.cart = e_.savedCart || []; STATE.warrantyDays = e_.savedWarranty || {};
    const n_ = $('posNotes'); if (n_) n_.value = e_.savedNote || '';
    try { cartSaveSoon_(); } catch (x) {}
    renderCart();
  }
  function invEditSubmit_() {
    const e_ = STATE.invEdit; if (!e_) return;
    if (!STATE.cart.length) return toast('السلة فاضية — لو عايز تلغي الفاتورة استخدم المرتجع.', true);
    openModal('حفظ تعديل الفاتورة', '<p style="line-height:1.7;margin-bottom:8px;">التعديل هيتحفظ على الفاتورة <bdi dir="ltr">' + esc(e_.id) + '</bdi> وبيتسجل إنه تعديل.</p>' +
      '<div class="form-row"><label>سبب التعديل</label><input type="text" id="invEditWhy" maxlength="120" placeholder="مثال: العميل رجع صنف / خصم متفق عليه"></div>' +
      '<div id="invEditStatus" role="status" style="font-size:12px;line-height:1.7;margin:6px 0;"></div>' +
      '<button class="btn btn-gold w-100" id="invEditSaveBtn" onclick="invEditSave_()">حفظ التعديل</button> <button class="btn w-100" style="margin-top:6px;" onclick="closeModal()">رجوع للسلة</button>');
  }
  async function invEditSave_() {
    const e_ = STATE.invEdit; if (!e_) return;
    const why = (($('invEditWhy') || {}).value || '').trim(), box = $('invEditStatus'), btn = $('invEditSaveBtn');
    if (why.length < 3) { if (box) box.textContent = 'اكتب سبب التعديل.'; return; }
    if (btn) btn.disabled = true;
    const m = warrantyMap_();
    const cart = STATE.cart.map(it => {
      const net = Number(it.price) - Math.min(Number(it.price), Math.max(0, Number(it.discount) || 0));
      const one_ = (Array.isArray(it._rows) && it._rows.length === 1) ? Number(it._rows[0]) : null;
      if (it.isGift) { const og = { code: String(it.code || ''), name: String(it.name || ''), qty: Math.max(1, parseInt(it.qty, 10) || 1), price: 0, isGift: true }; if (one_) og.row = one_; return og; }
      const wd = Number(m[warrantyKey_(it)]) || 0, o = { code: String(it.code || ''), name: String(it.name || ''), qty: Math.max(1, parseInt(it.qty, 10) || 1), price: Number(net.toFixed(2)) };
      if (one_) o.row = one_;
      if (wd > 0) o.wDays = wd;
      return o;
    });
    try {
      const fresh = await invEditRpc_('getInvoiceForEditData', [e_.id, e_.pass]);
      if (!fresh || fresh.success !== true) throw new Error((fresh && fresh.message) || 'مش قادر أتأكد من الفاتورة قبل الحفظ.');
      if (fresh.mode === 'past' || fresh.needReturn) throw new Error('الفاتورة خرجت من مدة التعديل. مفيش حاجة اتحفظت.');
      if (btn) btn.disabled = true;
      const r = await invEditRpc_('replaceInvoiceCartData', [e_.id, cart, why, e_.pass]);
      if (r && r.success === true) {
        const warn_ = r.warrantyFailed || r.warrantyError || (r.warranty && r.warranty.success === false);
        const detail = [];
        if (Array.isArray(r.done)) detail.push(...r.done.map(x => String(x)));
        if (r.message) detail.push(String(r.message));
        const head_ = warn_ ? 'اتحفظ التعديل، لكن الضمان ما اتحفظش.' : (r.nothing === true ? 'مفيش أي تغيير — الفاتورة زي ما هي.' : 'تم تعديل الفاتورة.');
        if (warn_) { if (box) box.innerHTML = '<b>' + head_ + '</b>' + (detail.length ? '<br>' + detail.map(x => esc(x)).join('<br>') : '') + '<br>افتح الفاتورة وحاول تحفظ الضمان تاني.'; }
        else {
          STATE.allSalesCache = null; STATE._invCache = {};
          invEditExit_();
          openModal('تم تعديل الفاتورة', '<div role="status" style="line-height:1.7"><b>' + esc(head_) + '</b>' + (detail.length ? '<br>' + detail.map(x => esc(x)).join('<br>') : '') + '</div><button class="btn btn-sm" style="margin-top:8px;" onclick="closeModal();switchTab(\'sales\')">رجوع للسجل</button>');
        }
      } else if (box) box.textContent = (r && r.message) || 'التعديل ما اتحفظش.';
    } catch (err) {
      const msg = String((err && err.message) || '');
      if (box) box.textContent = /غير مدعوم|مش مدعوم/.test(msg) ? 'محتاج تحديث النظام الأول قبل تعديل الفواتير.' : (msg || 'التعديل ما اتحفظش — راجع الاتصال وجرّب تاني.');
    } finally { if (btn) btn.disabled = false; }
  }
  function exchName_(code) { try { const p = (STATE.products || []).find(x => String(x.code) === String(code)); return p ? String(p.name || '') : ''; } catch (e) { return ''; } }
  function invoiceText_() {
    const inv = STATE.currentReceiptData || {}, st = (inv.storeSettings || STATE.settings || {}), f = n => Number(n || 0).toFixed(2);
    const L = [rcptTxt_(st.storeName, 'نافع ستور'), 'فاتورة رقم: ' + rcptTxt_(inv.invoiceId, '-')];
    const dt = inv.dateFormatted || inv.date || '', tm = inv.timeFormatted || inv.time || '';
    if (dt) L.push('التاريخ: ' + dt + (tm ? ' ' + tm : ''));
    { const cn_ = rcptTxt_(inv.customerName); if (cn_ && cn_ !== 'عميل نقدي') L.push('العميل: ' + cn_); }
    const rItems_ = STATE.currentReceiptItems || [];
    rItems_.forEach(function (it) {
      const q = Number(it.qty) || 1;
      if (it.isReturned) {
        L.push('↩️ ' + rcptTxt_(it.name, 'صنف').replace(/ \(مرتجع\)$/, '') + (q > 1 ? ' × ' + q : '') + ' — مرتجع (مش محسوب في الإجمالي)');
        const exm_ = String(it.note || '').match(/\[استبدال_بـ:([^|\]]+)\|([^\]]*)\]/);
        if (exm_) L.push('   ↔️ بدل: ' + String(exm_[2] || '').trim() + ' (' + exm_[1] + ')');
        return;
      }
      const fu_ = it.finalUnitPrice !== undefined ? it.finalUnitPrice : (Number(it.price) - Number(it.discount || 0));
      L.push('• ' + rcptTxt_(it.name, 'صنف') + (q > 1 ? ' × ' + q : '') + ' = ' + f(it.isGift ? 0 : fu_ * q) + (it.isGift ? ' (هدية)' : ''));
    });
    rItems_.forEach(function (it) { const w = warrLine_(inv, it); if (w) L.push(w); });
    if (Number(inv.discount) > 0) L.push('الخصم: ' + f(inv.discount));
    L.push((Number(inv.returned) > 0 ? 'صافي الفاتورة: ' : 'الإجمالي: ') + f(inv.netPaid) + ' ج.م');
    if (Number(inv.returned) > 0) L.push('↩️ مرتجع اترد للعميل: ' + f(inv.returned) + ' ج.م');
    { const exD_ = rItems_.map(it => String(it.note || '').match(/\[فرق_استبدال:(-?[0-9.]+)\|([A-Z0-9-]+)\]/)).find(Boolean) || null, exNm_ = exD_ ? exchName_(exD_[2]) : '';
      const isExch_ = !!exD_ || (!inv._returnsReconciled && Number(inv.returned) > 0 && rItems_.some(it => !it.isReturned && /\[تعديل #/.test(String(it.note || ''))));
      const dv_ = exD_ ? Number(exD_[1]) : (isExch_ ? Number((Number(inv.netPaid) - Number(inv.returned)).toFixed(2)) : null);
      if (dv_ !== null) L.push(dv_ >= 0 ? '↔️ فرق الاستبدال المطلوب: ' + f(dv_) + ' ج.م' + (exNm_ ? ' (بدل ' + exNm_ + ')' : '') : '↔️ المطلوب ردّه للعميل: ' + f(Math.abs(dv_)) + ' ج.م' + (exNm_ ? ' (بدل ' + exNm_ + ')' : ''));
    }
    if (inv.newTotalPoints != null) L.push('نقاطك: ' + inv.newTotalPoints);
    L.push('شكراً لزيارتك ' + (st.storeName || ''));
    return L.join('\n');
  }
  function copyInvoiceText() { copyText_(invoiceText_(), 'اتنسخ نص الفاتورة ✅'); }
  async function shareInvoiceImage() {
    const cv = buildReceiptCanvasElement(); if (!cv) return toast('الصورة لسه بتتجهز، استنى لحظة', true);
    let dataUrl = ''; try { dataUrl = cv.toDataURL('image/png'); } catch (e) {}
    cv.width = cv.height = 0;
    const inv = STATE.currentReceiptData || {}, nm = rcptTxt_(inv.invoiceId, 'invoice') + '.png';
    const cap = 'فاتورة رقم ' + rcptTxt_(inv.invoiceId, '-') + ' - الإجمالي: ' + Number(inv.netPaid || 0).toFixed(2) + ' ج.م';
    let file = null;
    if (dataUrl) { try { const b = atob(dataUrl.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); file = new File([u], nm, { type: 'image/png' }); } catch (e) { file = null; } }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'فاتورة ' + (inv.invoiceId || ''), text: cap }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const inApp_ = !!window.NAFE_APP || /;\swv\)/.test(navigator.userAgent) || (/Android/.test(navigator.userAgent) && !/Chrome\/\d+/.test(navigator.userAgent));
    if (inApp_ && dataUrl) { openModal('📤 مشاركة الفاتورة', '<p style="font-size:13px;line-height:1.8;">اضغط مطوّلاً على الصورة تحت، وبعدين اختار «مشاركة» أو «حفظ الصورة».</p><div style="text-align:center;"><img src="' + dataUrl + '" style="max-width:100%;border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.35);"></div><div class="flex-gap" style="margin-top:10px;"><button class="btn btn-primary" style="flex:1;" onclick="copyInvoiceText()">📋 نسخ نص الفاتورة</button></div>'); return; }
    try { const a = document.createElement('a'); a.href = dataUrl; a.download = nm; document.body.appendChild(a); a.click(); a.remove(); toast('المشاركة المباشرة مش متاحة هنا، نزّلنا صورة الفاتورة — ابعتها من معرض الصور'); }
    catch (e) { toast('تعذر تجهيز الصورة', true); }
  }
  function copyVoucherText() {
    const c = STATE.curVoucher; if (!c) return; const v = c.v, L = [(v.title || '') + ' - ' + v.id];
    if (v.dateFormatted) L.push('التاريخ: ' + v.dateFormatted + (v.timeFormatted ? ' ' + v.timeFormatted : ''));
    if (v.cashier) L.push('المسؤول: ' + v.cashier);
    (v.rows || []).forEach(function (r) { L.push(r[0] + ': ' + r[1]); });
    if (v.total != null) L.push((v.totalLabel || 'المبلغ') + ': ' + Number(v.total).toFixed(2) + ' ج.م');
    if (v.note) L.push(v.note);
    copyText_(L.join('\n'), 'اتنسخ نص السند ✅');
  }
  function downloadReceiptPng() { const cv = buildReceiptCanvasElement(); if (!cv) return; const url = cv.toDataURL('image/png'); cv.width = cv.height = 0; const a = document.createElement('a'); a.href = url; a.download = `${STATE.currentReceiptData.invoiceId}_${STATE.currentReceiptData.customerName}.png`; a.click(); toast('تم تحميل صورة الإيصال PNG ✅'); }
  async function shareReceiptWhatsApp() {
    const inv = STATE.currentReceiptData; if (!inv) return;
    const sName = (inv.storeSettings || STATE.settings).storeName || 'المتجر'; let od = null; try { const r0 = await runServer('getInvoiceImageData', inv.invoiceId, STATE.password); if (r0 && r0.success) od = r0; } catch (_) {} const cv = buildReceiptCanvasElement(od), onl = od && od.url ? od.url : (inv._qrUrl || '');
    const blob = cv ? await new Promise(r => cv.toBlob(r, 'image/png')) : null; if (cv) cv.width = cv.height = 0;
    const u0_ = waLink_(inv.customerPhone, 'x');
    if (u0_) { let cb_ = false; try { if (blob && navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); cb_ = true; toast('تم نسخ صورة الإيصال! الصقها في شات العميل 📋✅'); } } catch (_) {} window.open(waLink_(inv.customerPhone, 'أهلاً بك يا ' + (inv.customerName || '') + ' 🌟 شكراً لزيارتك ' + sName + '. إجمالي فاتورتك ' + Number(inv.netPaid).toFixed(2) + ' ج.م (' + inv.invoiceId + ')' + (!cb_ && onl ? '\n' + onl : '')), '_blank'); return; }
    if (blob && navigator.canShare?.({ files: [new File([blob], 'receipt.png', { type: 'image/png' })] })) {
      try { await navigator.share({ files: [new File([blob], `${rcptTxt_(inv.invoiceId, 'invoice')}.png`, { type: 'image/png' })], title: `فاتورة ${rcptTxt_(inv.invoiceId, '-')}`, text: `فاتورة من ${sName} - الإجمالي: ${Number(inv.netPaid).toFixed(2)} ج.م` }); return; } catch (_) {}
    }
    try { if (blob && navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('تم نسخ صورة الإيصال! الصقها في واتساب الآن 📋✅'); } } catch (_) {}
    const rp = formatPhoneClient(inv.customerPhone || '').replace(/\D/g, ''), wp = rp.startsWith('01') && rp.length === 11 ? `2${rp}` : '';
    const msg = encodeURIComponent(`أهلاً بك يا ${rcptTxt_(inv.customerName, 'عميل نقدي')} في ${sName} 🌟\nرقم الفاتورة: ${rcptTxt_(inv.invoiceId, '-')}\nالإجمالي: ${Number(inv.netPaid).toFixed(2)} ج.م${onl ? '\n' + onl : ''}`);
    const WA = 'https:' + String.fromCharCode(47, 47) + 'wa.me/'; window.open(wp ? WA + wp + '?text=' + msg : WA + '?text=' + msg, '_blank');
  }

  async function loadSalesData(force = false, pre) {
    const period = $('salesPeriod').value, res = pre || await runServer('getSalesData', period, ''); if (!res.success) return;
    STATE.salesList = res.sales || []; if (period === 'all' || force) STATE.allSalesCache = period === 'all' ? STATE.salesList : null;
    $('stTotalSales').innerText = `${res.stats.totalSales.toFixed(2)} ج.م`; $('stTotalExp').innerText = `${res.stats.totalReturns.toFixed(2)} ج.م`;
    $('stNetSales').innerText = `${res.stats.netSales.toFixed(2)} ج.م`; $('stDrawerCash').innerText = `${res.stats.drawerCash.toFixed(2)} ج.م`;
    STATE.shift.drawerCash = res.stats.drawerCash; updateShiftBadge(); renderSalesTable();
  }

  let _salesTmr = null;
  async function handleGlobalSalesSearch(val) {
    const q = (val || '').trim(); clearTimeout(_salesTmr);
    if (!q) return loadSalesData(false);
    if (STATE.allSalesCache) { STATE.salesList = STATE.allSalesCache; return renderSalesTable(); }
    _salesTmr = setTimeout(async () => { const r = await runServer('getSalesData', 'all', ''); if (r?.success) { STATE.allSalesCache = STATE.salesList = r.sales || []; renderSalesTable(); } }, 180);
  }

  function renderSalesTable() {
    const q = ($('salesFilterInput')?.value || '').toLowerCase().trim();
    if (!STATE.nxtMap && !STATE.nxtMapBusy) nxtMapLoad_();
    const list = STATE.salesList.filter(s => !q || `${s.invoiceId} ${s.desc} ${s.customerName} ${s.customerPhone}`.toLowerCase().includes(q));
    $('salesTableBody').innerHTML = list.map(s => `
      <tr>
        <td>${esc(s.date)}<div><small style="color:var(--muted);">${esc(s.time)}</small></div></td>
        <td><span class="badge badge-warn">${esc(s.invoiceId || '-')}</span>${s.modified ? '<span class="badge badge-err" style="margin-right:4px;">معدّلة</span>' : ''}</td><td><div class="clamp">${esc(s.desc)}</div></td><td>${esc(s.customerName)}</td>
        <td style="font-weight:700;color:${s.price < 0 ? 'var(--danger)' : 'var(--success)'};">${s.price.toFixed(2)}</td><td>${s.drawerRunningTotal.toFixed(2)}</td>
        <td class="flex-gap">${s.invoiceId?.startsWith('INV-') && s.price > 0 && !s.isReturned ? `<label style="font-size:12px;display:flex;align-items:center;gap:4px;"><input type="checkbox" ${STATE.nxtMap && STATE.nxtMap[s.invoiceId] ? 'checked disabled' : ''} ${STATE.nxtMap ? '' : 'disabled'} onchange="nxtTick('${jsAttr(s.invoiceId)}',this)"> 10% الفاتورة الجاية</label>` : ''}${s.invoiceId?.startsWith('INV-') ? `<button class="btn btn-sm btn-primary" onclick="openSingleInvoicePng('${jsAttr(s.invoiceId)}')">🧾 إيصال PNG</button>` : (/^[A-Z]{2,4}-[A-Za-z0-9\-]{3,40}$/.test(s.invoiceId || '') && !s.isOpeningRow && !s.isClosingRow ? `<button class="btn btn-sm btn-primary" onclick="openVoucher('${jsAttr(s.invoiceId)}')">🧾 سند PNG</button>` : '')}${(!s.isReturned && s.price > 0 && !s.isOpeningRow && !s.isClosingRow) ? `<button class="btn btn-sm btn-danger" onclick="doRefund(${s.rowIndex})">مرتجع ↩️</button>${s.invoiceId?.startsWith('INV-') ? `<button class="btn btn-sm btn-primary" onclick="openExchangeModal(${s.rowIndex})">🔄 استبدال</button>` : ''}` : ''}${(s.invoiceId?.startsWith('INV-') && s.price > 0 && !s.isReturned) ? `<button class="btn btn-sm btn-gold" onclick="invEditOpen_('${jsAttr(s.invoiceId)}')">✏️ تعديل</button>` : ''}</td>
      </tr>`).join('');
  }

  function buildVoucherCanvas(v, s) {
    const W = 440, maxW = W - 48, tc = document.createElement('canvas').getContext('2d');
    tc.font = '13px Tahoma,Arial';
    const noteL = v.note ? wrapArabicText(tc, v.note, maxW) : [], rows = v.rows || [], items = v.items || [];
    const footL = wrapArabicText(tc, s.receiptFooter || 'شكراً لكم', maxW);
    const H = 330 + rows.length * 26 + (items.length ? 60 + items.length * 34 : 0) + noteL.length * 20 + footL.length * 18 + 250;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.direction = 'rtl'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const dash = y => { ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(W - 22, y); ctx.stroke(); ctx.restore(); };
    ctx.textAlign = 'center'; ctx.fillStyle = '#0f172a'; ctx.font = 'bold 24px Tahoma,Arial'; ctx.fillText(s.storeName || 'نافع ستور', W / 2, 42);
    ctx.font = '14px Tahoma,Arial'; ctx.fillStyle = '#334155'; ctx.fillText(s.storeSubTitle || '', W / 2, 66); if (s.storePhone) ctx.fillText('هاتف: ' + s.storePhone, W / 2, 88);
    dash(104);
    ctx.fillStyle = '#1d4ed8'; ctx.font = 'bold 19px Tahoma,Arial'; ctx.fillText(v.title || 'سند', W / 2, 134);
    ctx.textAlign = 'right'; ctx.fillStyle = '#0f172a'; ctx.font = 'bold 14px Tahoma,Arial'; ctx.fillText('رقم السند: ' + v.id, W - 24, 162);
    ctx.font = '13px Tahoma,Arial'; ctx.fillText('التاريخ: ' + (v.dateFormatted || '') + (v.timeFormatted ? '  |  ' + v.timeFormatted : ''), W - 24, 184);
    let y = 206;
    if (v.party) { ctx.fillText((v.partyLabel || 'الطرف') + ': ' + v.party, W - 24, y); y += 22; }
    if (v.cashier) { ctx.fillText('المسؤول: ' + v.cashier, W - 24, y); y += 22; }
    dash(y); y += 24;
    rows.forEach(r => { ctx.font = '13px Tahoma,Arial'; ctx.fillStyle = '#475569'; ctx.textAlign = 'right'; ctx.fillText(r[0] + ':', W - 24, y); ctx.fillStyle = '#0f172a'; ctx.font = 'bold 13px Tahoma,Arial'; ctx.textAlign = 'left'; ctx.fillText(String(r[1]), 24, y); y += 26; });
    if (items.length) {
      dash(y - 8); y += 18; ctx.font = 'bold 13px Tahoma,Arial'; ctx.fillStyle = '#0f172a'; ctx.textAlign = 'right'; ctx.fillText('الصنف', W - 24, y); ctx.textAlign = 'center'; ctx.fillText('الكمية', 190, y); ctx.textAlign = 'left'; ctx.fillText('السعر', 24, y); y += 10; dash(y); y += 22;
      items.forEach(it => { ctx.font = '13px Tahoma,Arial'; ctx.textAlign = 'right'; const nm = String(it.name || ''); ctx.fillText(nm.length > 24 ? nm.slice(0, 24) + '..' : nm, W - 24, y); ctx.textAlign = 'center'; ctx.fillText(String(it.qty), 190, y); ctx.textAlign = 'left'; ctx.fillText(Number(it.price).toFixed(2), 24, y); y += 34; });
    }
    if (!v.hideTotal) { dash(y - 12); y += 18; ctx.textAlign = 'right'; ctx.fillStyle = '#0f172a'; ctx.font = 'bold 19px Tahoma,Arial'; ctx.fillText((v.totalLabel || 'المبلغ') + ': ' + Number(v.total).toFixed(2) + ' ج.م', W - 24, y); y += 30; } else { ctx.textAlign = 'right'; y += 10; }
    if (noteL.length) { ctx.font = '13px Tahoma,Arial'; ctx.fillStyle = '#334155'; noteL.forEach(l => { ctx.fillText(l, W - 24, y); y += 20; }); y += 6; }
    dash(y); y += 24; ctx.textAlign = 'center'; ctx.font = '12px Tahoma,Arial'; ctx.fillStyle = '#475569'; footL.forEach(l => { ctx.fillText(l, W / 2, y); y += 18; }); y += 12;
    try {
      if (typeof qrcode !== 'undefined' && v.url && !/^(WLT|FWR)-/.test(String(v.id || ''))) {
        const q = qrcode(0, 'M'); q.addData(String(v.url)); q.make();
        const n = q.getModuleCount(), cell = Math.max(3, Math.floor(190 / (n + 8))), size = (n + 8) * cell;
        ctx.fillStyle = '#fff'; ctx.fillRect((W - size) / 2, y, size, size); ctx.fillStyle = '#0f172a';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect((W - size) / 2 + (c + 4) * cell, y + (r + 4) * cell, cell, cell);
        y += size + 6;
      }
    } catch (e) {}
    const out = document.createElement('canvas'); out.width = W; out.height = Math.min(H, y + 16); out.getContext('2d').drawImage(cv, 0, 0); return out;
  }

  async function loadArchiveIndex() {
    const tb = $('archListBody'); if (!tb) return; const r = await runServer('getArchiveIndexData', STATE.password);
    if (!r || !r.success) { tb.innerHTML = '<tr><td colspan="5">' + esc((r && r.message) || 'تعذر التحميل') + '</td></tr>'; return; }
    tb.innerHTML = (r.list || []).map(x => '<tr><td><b>' + esc(x.month) + '</b><div style="font-size:11px;color:var(--muted);">' + x.rows + ' حركة</div></td><td>' + x.salesTotal + '<div style="font-size:11px;color:var(--muted);">' + x.salesCount + ' عملية</div></td><td>' + x.expTotal + '</td><td>' + x.retTotal + '</td><td><button class="btn btn-sm btn-primary" onclick="openArchiveMonth(\'' + jsAttr(x.tab) + '\')">عرض</button></td></tr>').join('') || '<tr><td colspan="5">لا يوجد</td></tr>';
  }

  async function archivePreviewOpen() {
    showLoader('جاري حساب ما سيتم نقله...'); const r = await runServer('archivePreviewData', STATE.password); hideLoader();
    if (srvFail_(r, 'تعذر التحضير')) return;
    if (!r.removeCount) return openModal('📦 نقل للأرشيف', '<div style="padding:10px;">لا يوجد شيء للنقل. السجل الحالي يحتوي على الشهر الماضي والشهر الحالي فقط.</div>');
    const rowsH = r.months.map(m => '<tr><td><b>' + esc(m.month) + '</b></td><td>' + m.count + '</td><td>' + m.sum + '</td></tr>').join('');
    openModal('📦 نقل للأرشيف (معاينة فقط، لم يتغير شيء)', '<div style="font-size:13px;line-height:1.8;">سيتم نقل <b>' + r.removeCount + '</b> حركة من <b>' + r.months.length + '</b> شهر وإبقاء الشهر الماضي والحالي (من ' + esc(r.keepFrom) + ').<table style="margin:8px 0;"><thead><tr><th>الشهر</th><th>الحركات</th><th>الصافي</th></tr></thead><tbody>' + rowsH + '</tbody></table>رصيد الدرج الآن: <b>' + r.drawer + '</b> ج.م (لن يتغير).<br>حركات العمولات (' + r.keptCommissionRows + ') تبقى في السجل.<br>الخطوات: نسخة احتياطية، نسخ للأرشيف، تحقق، ثم حذف من السجل، ثم تحقق من الأرصدة.</div><button class="btn btn-danger" style="width:100%;margin-top:10px;" onclick="archiveRunConfirm()">✅ تأكيد النقل</button>');
  }
  async function archiveRunConfirm() {
    closeModal(); showLoader('جاري النقل والتحقق... لا تغلق الصفحة'); const r = await runServer('archiveRunNow', STATE.password); hideLoader();
    const ok = r && r.success;
    const body = ok ? 'تم نقل <b>' + r.moved + '</b> حركة (' + esc((r.months || []).join(' ، ')) + ').<br>السجل: ' + r.ledgerRowsBefore + ' ثم ' + r.ledgerRowsAfter + '.<br>الدرج قبل: ' + r.drawerBefore + ' / بعد: ' + r.drawerAfter + '.<br>فروقات في العملاء/الموردين: ' + r.mismatches + '.<br>نسخة احتياطية: <a href="' + esc(r.backupUrl || '') + '" target="_blank">فتح</a>' : '<span style="color:var(--danger);">' + esc((r && r.message) || 'فشل النقل') + '</span>';
    openModal(ok ? '✅ تم النقل' : '⚠️ توقف النقل', '<div style="font-size:13px;line-height:1.8;">' + body + '</div>');
    try { loadArchiveIndex(); loadSalesData(true); loadCashDashboard(); } catch (e) {}
  }
  async function openArchiveMonth(tab) {
    showLoader('جاري فتح الأرشيف...'); const r = await runServer('getArchiveMonthData', tab, STATE.password); hideLoader();
    if (srvFail_(r, 'تعذر الفتح')) return;
    STATE._archRows = r.rows || [];
    openModal('🗄️ أرشيف ' + tab + ' (' + STATE._archRows.length + ' حركة)', '<input type="text" id="archSearch" placeholder="بحث بالصنف أو العميل أو الهاتف" oninput="renderArchiveRows()" style="margin-bottom:8px;"><div id="archTotals" style="font-size:12px;color:var(--gold);margin-bottom:8px;"></div><div class="table-wrap" style="max-height:380px;overflow-y:auto;"><table><thead><tr><th>التاريخ</th><th>الصنف / البيان</th><th>العميل</th><th>المبلغ</th><th>النوع</th></tr></thead><tbody id="archRowsBody"></tbody></table></div>');
    renderArchiveRows();
  }
  function renderArchiveRows() {
    const q = (($('archSearch') || {}).value || '').trim().toLowerCase(), tb = $('archRowsBody'); if (!tb) return;
    const L = (STATE._archRows || []).filter(o => !q || (o.item + ' ' + o.name + ' ' + o.phone + ' ' + o.cat).toLowerCase().indexOf(q) >= 0);
    let tot = 0; L.forEach(o => { tot += o.amount; });
    $('archTotals').textContent = 'عدد: ' + L.length + ' • صافي المبلغ: ' + tot.toFixed(2) + ' ج.م';
    tb.innerHTML = L.map(o => '<tr><td style="font-size:11px;">' + esc(o.date) + '</td><td>' + esc(o.item) + (o.cat ? '<div style="font-size:11px;color:var(--muted);">' + esc(o.cat) + '</div>' : '') + '</td><td>' + esc(o.name) + (o.phone && o.phone !== '-' ? '<div style="font-size:11px;color:var(--muted);">' + esc(o.phone) + '</div>' : '') + '</td><td style="color:' + (o.amount < 0 ? 'var(--danger)' : 'var(--success)') + ';font-weight:700;">' + o.amount + '</td><td style="font-size:11px;">' + esc(o.type) + '</td></tr>').join('');
  }
  async function loadRecentVouchers() {
    const tb = $('vchListBody'); if (!tb) return; const r = await runServer('getRecentVouchersData', STATE.password);
    if (!r || !r.success) { tb.innerHTML = '<tr><td colspan="5">' + esc((r && r.message) || 'تعذر التحميل') + '</td></tr>'; return; }
    tb.innerHTML = (r.list || []).map(x => `<tr><td><b>${esc(x.id)}</b><div style="font-size:11px;color:var(--muted);">${esc(x.date)}</div></td><td>${esc(x.type)}</td><td>${esc(x.party)}</td><td>${x.amount}</td><td><button class="btn btn-sm btn-primary" onclick="openVoucher('${jsAttr(x.id)}')">🧾</button></td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--muted);">لا توجد سندات</td></tr>';
  }
  function setIncArch(v) { STATE.incArch = !!v; document.querySelectorAll('.incArchCb').forEach(x => { x.checked = !!v; }); }
  function openVoucherById() { const v = ($('vchId').value || '').trim().toUpperCase(); if (!v) return toast('اكتب رقم السند', true); if (v.indexOf('INV-') === 0) openSingleInvoicePng(v); else openVoucher(v); }
  document.addEventListener('click', function (ev) { const t = ev.target; const d = t && t.closest ? t.closest('.clamp') : null; if (d) d.classList.toggle('open'); });
  function vch(r) { if (r && r.success && r.id) setTimeout(function () { openVoucher(r.id); }, 700); }
  function stmtDoc() {
    const d = STATE.curStmt; if (!d) return;
    const rows = d.rows.slice(0, 40).map(x => [String(x[0]).slice(0, 38), String(x[1])]);
    const v = { id: d.id, title: d.title, dateFormatted: new Date().toISOString().slice(0, 10), timeFormatted: '', party: d.party, partyLabel: d.label, cashier: '', rows: d.kv.concat(rows), items: [], total: d.total, totalLabel: d.totalLabel, note: d.rows.length > 40 ? 'يعرض آخر 40 حركة' : '', url: '' };
    const cv = buildVoucherCanvas(v, d.s), url = cv.toDataURL('image/png'); STATE.curVoucher = { v: v, url: url, canvas: cv };
    openModal('🧾 ' + v.title, '<img src="' + url + '" style="width:100%;border:1px solid var(--border);border-radius:6px;background:#fff;"><div class="flex-gap" style="margin-top:10px;"><button class="btn btn-primary" style="flex:1;" onclick="downloadVoucher()">⬇️ تحميل</button><button class="btn btn-success" style="flex:1;" onclick="shareVoucher()">📤 إرسال</button></div>');
  }
  async function openVoucher(id) {
    showLoader('جاري تجهيز السند...'); const r = await runServer(STATE.incArch === true ? 'getVoucherData' : 'getVoucherDataMain', id, STATE.password); hideLoader();
    if (!r || !r.success) return toast(((r && r.message) || 'تعذر فتح السند') + (STATE.incArch === true ? '' : ' (الأرشيف مش متضمّن: علّم تضمين الأرشيف للبحث فيه)'), true);
    const cv = buildVoucherCanvas(r.v, r.s), url = cv.toDataURL('image/png'); STATE.curVoucher = { v: r.v, url: url, canvas: cv };
    openModal('🧾 ' + r.v.title + ' - ' + r.v.id, `<img src="${url}" style="width:100%;border:1px solid var(--border);border-radius:6px;background:#fff;"><div class="flex-gap" style="margin-top:10px;"><button class="btn btn-primary" style="flex:1;" onclick="downloadVoucher()">⬇️ تحميل</button><button class="btn btn-success" style="flex:1;" onclick="shareVoucher()">📤 إرسال</button>${!r.v.url || /^(WLT|FWR)-/.test(r.v.id) ? '' : '<button class="btn" style="flex:1;" onclick="copyVoucherLink()">🔗 نسخ الرابط</button>'}</div>`);
  }
  /* تحميل = حفظ في الجهاز مباشرة. ممنوع يفتح قائمة مشاركة أو واتساب. */
  function downloadVoucher() {
    const c = STATE.curVoucher; if (!c) return;
    const name = String((c.v && c.v.id) || 'voucher') + '.png';
    const done = () => { try { toast('بينزل في التنزيلات \ud83d\udce5 \u2014 \u0644\u0648 \u0645\u0634 \u0644\u0627\u0642\u064a\u0647\u060c \u062f\u0648\u0633 \u0645\u0637\u0648\u0644\u0627\u064b \u0639\u0644\u0649 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0627\u062e\u062a\u0627\u0631 \u00ab\u062d\u0641\u0638 \u0627\u0644\u0635\u0648\u0631\u0629\u00bb'); } catch (e) {} };
    const click = (u, revoke) => {
      try {
        const a = document.createElement('a');
        a.href = u; a.download = name; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        if (revoke) setTimeout(() => { try { URL.revokeObjectURL(u); } catch (e) {} }, 5000);
        done(); return true;
      } catch (e) { return false; }
    };
    const fallback = () => { try { toast('\u0645\u0634 \u0642\u0627\u062f\u0631 \u0623\u062d\u0641\u0638 \u0647\u0646\u0627 \u2014 \u062f\u0648\u0633 \u0645\u0637\u0648\u0644\u0627\u064b \u0639\u0644\u0649 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0627\u062e\u062a\u0627\u0631 \u00ab\u062d\u0641\u0638 \u0627\u0644\u0635\u0648\u0631\u0629\u00bb', true); } catch (e) {} };
    try {
      if (c.canvas && c.canvas.toBlob && window.URL && URL.createObjectURL) {
        c.canvas.toBlob(function (b) {
          if (!b) { if (!click(c.url, false)) fallback(); return; }
          if (!click(URL.createObjectURL(b), true)) fallback();
        }, 'image/png');
        return;
      }
    } catch (e) {}
    if (!click(c.url, false)) fallback();
  }
  function copyVoucherLink() { const c = STATE.curVoucher; if (!c) return; try { navigator.clipboard.writeText(c.v.url).then(() => toast('تم نسخ رابط السند ✅')); } catch (e) { prompt('انسخ الرابط', c.v.url); } }
  function shareVoucher() {
    const c = STATE.curVoucher; if (!c) return;
    c.canvas.toBlob(b => {
      try { const f = new File([b], c.v.id + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: c.v.title }); return; } } catch (e) {}
      const WA = 'https:' + String.fromCharCode(47, 47) + 'wa.me/'; window.open(WA + '?text=' + encodeURIComponent(c.v.title + ' ' + c.v.id + (c.v.url ? ' - ' + c.v.url : '')), '_blank');
    }, 'image/png');
  }
  async function openSingleInvoicePng(id) {
    showLoader('جاري تجهيز الإيصال...'); STATE._invCache = STATE._invCache || {};
    let c = STATE._invCache[id]; if (c && Date.now() - c.t > (c.ttl || 60000)) c = null;
    if (!c) {
      const r = await runServer(STATE.incArch === true ? 'getInvoicesArchive' : 'getInvoicesArchiveMain', 'all', '', id), l = null;
      const inv = ((r && r.invoices) || []).find(x => x.invoiceId === id);
      if (inv) { if (l && l.success) inv._qrUrl = l.url; c = STATE._invCache[id] = { t: Date.now(), inv: inv }; }
    }
    hideLoader();
    if (!c) return openVoucher(id);
    showThermalPngModal(c.inv, c.inv.items);
  }
  /* ===== v155: ضمان الفاتورة + تعديل فاتورة بعد البيع =====
     كله إضافي: مفيش دالة قديمة اتغيرت. الضمان بيتحدد على الفاتورة نفسها (مفيش مدة افتراضية). */

  function warrantyDays_() { const el = $('posWarrantyDays'); const n = parseInt((el && el.value) || '0', 10); return isFinite(n) ? Math.max(0, Math.min(3650, n)) : 0; }
  function warrantyKey_(it) { return (it && it._row) ? ('#' + it._row) : String((it && (it.code || it.name)) || ''); }
  function warrantyMap_() { if (!STATE.warrantyDays || typeof STATE.warrantyDays !== 'object') STATE.warrantyDays = {}; return STATE.warrantyDays; }
  function warrantyDefDays_() { const d = warrantyDays_(); return d > 0 ? d : 30; }
  function warrantyToggle_(k) { const m = warrantyMap_(); if (m[k] > 0) delete m[k]; else m[k] = warrantyDefDays_(); warrantyRender_(); }
  function warrantySetDays_(k, v) { const m = warrantyMap_(), n = parseInt(v, 10); if (n >= 1 && n <= 3650) m[k] = n; else delete m[k]; warrantyRender_(); }
  function warrantyAll_(on) { const m = warrantyMap_(), d = warrantyDefDays_(); STATE.cart.forEach(it => { if (!it.isGift) { const k = warrantyKey_(it); if (on) m[k] = d; else delete m[k]; } }); warrantyRender_(); }
  function warrantyReset_() { STATE.warrantyDays = {}; const d = $('posWarrantyDays'); if (d) d.value = ''; try { warrantyRender_(); } catch (e) {} }
  function warrantyRender_() {
    const box = $('posWarrantyItems'); if (!box) return;
    const m = warrantyMap_(), seen = {};
    const rows = STATE.cart.filter(it => !it.isGift).map(it => {
      const k = warrantyKey_(it); if (!k || seen[k]) return ''; seen[k] = 1;
      const d = Number(m[k]) || 0;
      return '<div style="display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap;">' +
        '<label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" style="width:auto;" ' + (d > 0 ? 'checked' : '') + ' onchange="warrantyToggle_(\'' + jsAttr(k) + '\')"><span>' + esc(it.name) + (Number(it.qty) > 1 ? ' ×' + it.qty : '') + '</span></label>' +
        (d > 0 ? '<input type="number" min="1" max="3650" value="' + d + '" style="width:74px;direction:ltr;" aria-label="مدة الضمان" onchange="warrantySetDays_(\'' + jsAttr(k) + '\',this.value)"><small style="color:var(--muted);">يوم</small>' : '') +
        '</div>';
    }).join('');
    box.innerHTML = rows || '<span style="color:var(--muted);">السلة فاضية</span>';
    const picked = STATE.cart.filter(it => !it.isGift && Number(m[warrantyKey_(it)]) > 0);
    const hint = $('posWarrantyHint');
    if (hint) hint.innerHTML = picked.length ? picked.map(it => '🛡️ ولك ضمان على ' + esc(it.name) + ' لمدة ' + Number(m[warrantyKey_(it)]) + ' يوم').join('<br>') : '<span style="color:var(--muted);">علّم على أي صنف واضبط مدته لو له ضمان.</span>';
  }
  function warrantyApply_(sold) {
    const m = warrantyMap_();
    sold.forEach(x => { if (x.isGift) return; const d = Number(m[warrantyKey_(x)]) || 0; if (d > 0) x.wDays = d; });
    return sold;
  }

  function askOverride_(cb) {
    openModal('⚠️ موافقة المدير مطلوبة', `<div style="font-size:13px;margin-bottom:10px;">الضمان خلص على الصنف ده. المرتجع أو الاستبدال بعد كده لازم موافقة المدير: باسورد المدير + سبب مكتوب، والاتنين بيتسجلوا في سجل الإدارة.</div><div class="form-row"><label>سبب الاسترجاع (مكتوب)</label><input type="text" id="ovReason" placeholder="مثال: العميل جاب الجهاز معطل بعد 40 يوم"></div><div class="form-row"><label>باسورد المدير</label><input type="password" id="ovPass" autocomplete="off"></div><button class="btn btn-gold w-100" onclick="ovGo_()">تأكيد بموافقة المدير</button>`);
    window.__ovCb = cb;
  }
  async function ovGo_() { const r = ($('ovReason').value || '').trim(), p = $('ovPass').value || ''; if (r.length < 3) return toast('اكتب سبب مكتوب', true); if (!p) return toast('اكتب باسورد المدير', true); const cb = window.__ovCb; window.__ovCb = null; closeModal(); if (cb) cb(p, r); }
  async function doRefund(idx, op, rs, cond) {
    if (!cond) return openRefundCond_(idx);
    showLoader('جاري تسجيل المرتجع...'); const r = await runServer('refundSale', idx, op || STATE.password || '', { condition: cond });
    STATE._invCache = {}; hideLoader();
    if (r && r.needOverride) return askOverride_((a, b) => doRefund(idx, a, b, cond));
    toast(r.message, !r.success);
    if (r.success) { STATE.allSalesCache = null; loadSalesData(true); loadProducts(); loadCustomers(); vch(r); }
  }
  function openRefundCond_(idx) {
    openModal('↩️ مرتجع صنف', `<div style="font-size:13px;margin-bottom:10px;">الصنف رجع إيه؟ ده اللي بيحدد يروح فين في المخزن.</div>
      <button class="btn btn-primary w-100" style="margin-bottom:8px;" onclick="refundCondGo_(${idx},'ok')">✅ سليم — يرجع للمتاح للبيع</button>
      <button class="btn btn-danger w-100" onclick="refundCondGo_(${idx},'damaged')">🛠️ تالف / ضمان — يروح التوالف</button>
      <div style="font-size:11px;color:var(--muted);margin-top:8px;">الاتنين بيرجعوا فلوس العميل من الدرج زي بعض. الفرق بس في مكان الصنف.</div>`);
  }
  function refundCondGo_(idx, cond) { closeModal(); doRefund(idx, '', null, cond); }
  function openExchangeModal(idx) {
    window.__exSel = null;
    const opts = (STATE.products || []).slice(0, 900).map(p => `<option value="${esc(p.code)}">${esc(p.name)} — ${p.retailPrice} ج</option>`).join('');
    openModal('🔄 استبدال صنف', `<div style="font-size:12px;color:var(--muted);margin-bottom:10px;">بيتم أولاً إرجاع الصنف القديم (بنفس قواعد الضمان)، وبعدها الصنف البديل بيتحط في سلة البيع — كمّل البيع عادي والفرق بيتحسب لوحده.</div><div class="form-row" data-scan-host><label>الصنف البديل</label><button type="button" class="btn btn-sm" onclick="POS_SCAN.scan('exchange',this)">📷 امسح</button><input list="exProdList" id="exProd" placeholder="اكتب كود أو اسم الصنف" autocomplete="off"><datalist id="exProdList">${opts}</datalist></div><div class="form-row"><label>الكمية</label><input type="number" id="exQty" value="1" min="1"></div><button class="btn btn-gold w-100" onclick="confirmExchange(${idx})">تنفيذ الاستبدال</button>`);
  }
  async function confirmExchange(idx, op, rs, cond) {
    let sel = window.__exSel;
    if (!op) {
      const raw = ($('exProd') ? $('exProd').value : '').trim(); if (!raw) return toast('اختار الصنف البديل', true);
      const pr = (STATE.products || []).find(x => x.code === raw) || (STATE.products || []).find(x => String(x.name).trim() === raw) || (STATE.products || []).find(x => String(x.name).indexOf(raw) >= 0);
      if (!pr) return toast('الصنف البديل مش موجود في المخزن', true);
      const qq = Math.max(1, parseInt(($('exQty') ? $('exQty').value : 1), 10) || 1);
      if (!stkUnlim_(pr) && pr.stock < qq) return toast('⛔ رصيد [' + pr.name + '] في المحل ' + pr.stock + ' بس، مش كفاية للاستبدال', true);
      sel = { code: pr.code, name: pr.name, qty: qq };
      window.__exSel = sel;
    }
    if (!sel) return toast('اختار الصنف البديل تاني', true);
    if (!cond) {
      return openModal('🔄 الاستبدال — حالة الصنف القديم', `<div style="font-size:13px;margin-bottom:10px;">الصنف القديم رجع إيه؟ (البديل: ${esc(sel.name)} × ${sel.qty})</div>
        <button class="btn btn-primary w-100" style="margin-bottom:8px;" onclick="exCondGo_(${idx},'ok')">✅ سليم — يرجع للمتاح للبيع</button>
        <button class="btn btn-danger w-100" onclick="exCondGo_(${idx},'damaged')">🛠️ تالف / ضمان — يروح التوالف</button>`);
    }
    const exInv_ = ((STATE.allSalesCache || []).find(s => s.rowIndex === idx) || {}).invoiceId || '';
    showLoader('جاري تنفيذ الاستبدال...'); const r = await runServer('refundSale', idx, op || STATE.password || '', { condition: cond }); hideLoader();
    if (r && r.needOverride) { closeModal(); return askOverride_((a, b) => confirmExchange(idx, a, b, cond)); }
    if (!r.success) return toast(r.message, true);
    closeModal(); switchTab('pos'); STATE._exFrom = exInv_ || '';
    for (let k = 0; k < sel.qty; k++) addToCart(sel.code);
    window.__exSel = null;
    STATE._invCache = {}; STATE.allSalesCache = null; loadProducts(); loadSalesData(true);
    toast('تم إرجاع الصنف القديم ✅ والبديل (' + sel.name + ' × ' + sel.qty + ') في السلة — كمّل البيع', false);
  }

  function exCondGo_(idx, cond) { closeModal(); confirmExchange(idx, '', null, cond); }

  async function loadDamagedTab() {
    const body = $('damagedTableBody'); if (!body) return;
    body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);">جاري التحميل...</td></tr>';
    let r = null; try { r = await runServer('getDamagedData'); } catch (_) {}
    if (!r || !r.success) { body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--danger);">' + esc((r && r.message) || 'تعذر التحميل') + '</td></tr>'; return; }
    const items = r.items || [];
    if ($('dmgCount')) $('dmgCount').innerText = items.length + ' صنف';
    if (!items.length) { body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);">مفيش توالف دلوقتي ✅</td></tr>'; return; }
    body.innerHTML = items.map(p => `<tr><td><b>${esc(fmtSku(p.code))}</b></td><td>${esc(p.name)}</td><td>${esc(p.cat)}</td><td><span class="badge badge-err">${p.qty}</span></td><td>${p.available}</td><td class="flex-gap"><button class="btn btn-sm btn-gold" onclick="openDamagedMove_('${jsAttr(p.code)}','${jsAttr(p.name)}',${p.qty})">نقل للمتاح</button></td></tr>`).join('');
  }
  function openDamagedMove_(code, name, bal) {
    openModal('↔️ نقل من التوالف للمتاح', `<div style="font-size:13px;margin-bottom:8px;">${esc(name)} — رصيد التوالف: <b>${bal}</b></div>
      <div class="form-row"><label>الكمية</label><input type="number" id="dmQty" value="1" min="1" max="${bal}"></div>
      <div class="form-row"><label>السبب</label><input type="text" id="dmReason" placeholder="مثال: اتصلح / اترجع سليم"></div>
      <div class="form-row"><label>باسورد المدير</label><input type="password" id="dmPass" autocomplete="off"></div>
      <button class="btn btn-gold w-100" onclick="moveDamagedGo_('${jsAttr(code)}')">تحويل للمتاح</button>`);
  }
  async function moveDamagedGo_(code) {
    const q = Math.max(1, parseInt((($('dmQty') || {}).value), 10) || 1), rs = (($('dmReason') || {}).value) || '', ps = (($('dmPass') || {}).value) || '';
    showLoader('جاري النقل...'); let r = null; try { r = await runServer('moveDamagedData', code, q, 'toSale', rs, ps, STATE.user); } catch (_) {} hideLoader();
    toast((r && r.message) || (r && r.success ? 'تم النقل ✅' : 'تعذر النقل'), !(r && r.success));
    if (r && r.success) { closeModal(); loadDamagedTab(); loadProducts(); }
  }

  function renderInventoryTable() {
    const q = ($('invSearch').value || '').toLowerCase().trim();
    const list = STATE.products.filter(p => !q || p.name.toLowerCase().includes(q) || String(p.code).toLowerCase().includes(q) || String(p.desc || '').toLowerCase().includes(q)); const ps = ($('invSort') || {}).value; if (ps) list.sort((a, b) => ps === 'asc' ? (a.retailPrice - b.retailPrice) : (b.retailPrice - a.retailPrice));
    $('inventoryTableBody').innerHTML = list.map(p => `
      <tr>
        <td style="width:26px;"><input type="checkbox" class="invChk" value="${jsAttr(p.code)}"></td>
        <td><b>${esc(fmtSku(p.code))}</b>${reqTag_(p)}${STATE.isMaster ? ` <button class="btn btn-sm" title="تغيير SKU" onclick="changeSku('${jsAttr(p.code)}')">✏️</button>` : ''}</td><td>${esc(p.category)}</td><td>${esc(p.name)}${p.desc ? `<div style="font-size:11px;color:var(--muted);">${esc(p.desc)}</div>` : ''}${p.serial ? `<div style="font-size:11px;color:var(--muted);" dir="ltr">س: ${esc(p.serial)}</div>` : ''}</td>${STATE.isMaster ? `<td>${p.buyPrice ?? '-'}</td>` : ''}
        <td style="color:var(--success);font-weight:700;">${p.retailPrice}</td><td>${stkUnlim_(p) ? '<span class="badge badge-ok" title="ستوك غير محدود لغاية أول جرد">∞ غير محدود</span>' : `<span class="badge ${p.stock <= p.reorderLevel ? 'badge-err' : 'badge-ok'}">${p.stock}</span>`}</td><td>${p.warehouseStock}</td>
        <td class="flex-gap"><button class="btn btn-sm" onclick="openProductModal('${jsAttr(p.code)}')">تعديل</button><button class="btn btn-sm btn-primary" onclick="openTransferStockModal('${jsAttr(p.code)}')">مستودع</button><button class="btn btn-sm btn-danger" onclick="openDamageModal('${jsAttr(p.code)}')">تالف</button></td>
      </tr>`).join('');
  }

  function invTickAll(el) { document.querySelectorAll('.invChk').forEach(c => { c.checked = !!el.checked; }); }
  function invSetUnlim(on) {
    const codes = [].slice.call(document.querySelectorAll('.invChk')).filter(c => c.checked).map(c => c.value);
    if (!codes.length) return toast('علّم على الأصناف الأول (المربع اللي جنب الكود)', true);
    if (!STATE.isMaster) return toast('للأدمن بس', true);
    if (!confirm((on ? 'يتعلّم ' : 'يتشال عن ') + codes.length + ' صنف ستوك غير محدود؟')) return;
    bgSave('ستوك غير محدود', 'setUnlimitedStockData', [codes, on], { retry: true, ok: () => { document.querySelectorAll('.invChk').forEach(c => { c.checked = false; }); const al = $('invAll'); if (al) al.checked = false; loadProducts(); } });
  }

  function openProductModal(code = '', scanned = '') {
    const p = STATE.products.find(x => x.code === code) || {};
    const isNew_ = !code, unlimDef_ = isNew_ ? true : !!p.unlimited;
    openModal(code ? `تعديل الصنف (${p.name})` : '+ إضافة صنف جديد', `
      <div class="form-row" data-scan-host><label>كود الصنف (أو امسح بالكاميرا)</label><div class="flex-gap"><input type="text" id="prCode" value="${esc(p.code || scanned || '')}" ${code ? 'disabled' : ''} placeholder="اتركه فارغاً للتوليد التلقائي" ${!code ? 'oninput="prSuggest(\'code\')" autocomplete="off"' : ''}>${!code ? '<button class="btn btn-sm btn-gold" onclick="POS_SCAN.scan(\'productModal\',this)">📷 كاميرا</button>' : ''}</div></div>
      <div class="form-row"><label>السيريال (الرقم اللي على المنتج نفسه)</label><input type="text" id="prSerial" dir="ltr" maxlength="60" value="${esc(p.serial || '')}" placeholder="مثال: SN-4821-A"><div style="font-size:11px;color:var(--muted);margin-top:3px;">حاجة منفصلة عن الكود. السيريال بيتحفظ مع الصنف والبحث بيلاقيه بيه.</div></div>
      <div class="form-row"><label>القسم</label><input type="text" id="prCat" value="${esc(p.category || 'اسكرينات')}"></div>
      <div class="form-row"><label>اسم الصنف</label><input type="text" id="prName" value="${esc(p.name || '')}" ${!code ? 'oninput="prSuggest(\'name\')" autocomplete="off"' : ''}>${!code ? '<div class="ac-list" id="prSug"></div><div id="prPickNote" style="font-size:12px;color:var(--gold);margin-top:4px;"></div>' : ''}</div>
      <div class="flex-gap form-row"><div style="flex:1;"><label>سعر الشراء</label><input type="number" id="prBuy" value="${p.buyPrice || 0}"></div><div style="flex:1;"><label>سعر البيع</label><input type="number" id="prSell" value="${p.retailPrice || 0}"></div><div style="flex:1;"><label>حد سعر العرض</label><input type="number" id="prMinOffer" value="${p.minOfferPrice ?? ''}"></div></div>
      <div class="flex-gap form-row"><div style="flex:1;"><label>كمية المحل</label><input type="number" id="prStock" value="${isNew_ ? '' : (p.stock || 0)}" placeholder="${isNew_ ? 'فاضي = غير محدود' : ''}" ${unlimDef_ ? 'disabled' : ''}></div><div style="flex:1;"><label>كمية المستودع</label><input type="number" id="prWh" value="${p.warehouseStock || 0}"></div><div style="flex:1;"><label>حد الطلب</label><input type="number" id="prRe" value="${p.reorderLevel || 3}"></div></div>
      <div class="form-row"><label style="display:flex;align-items:center;gap:8px;"><input type="checkbox" id="prUnlim" ${unlimDef_ ? 'checked' : ''} onchange="prUnlimToggle_()" style="width:auto;"> ستوك غير محدود (يتبيع برصيد مفتوح)</label><div style="font-size:11px;color:var(--muted);line-height:1.7;">${isNew_ ? 'الصنف الجديد بيتعلّم «غير محدود» لوحده لو ما كتبتش كمية — تقدر تشيل العلامة وتكتب الرقم.' : 'لو مفعّل: الصنف مش هيقف عند صفر والكمية مش هتتخصم بالبيع.'} أول جرد فعلي للصنف بيثبّت الكمية الحقيقية ويشيل العلامة لوحده.</div></div>
      <div class="form-row"><label>الضمان بالأيام (فاضي = مفيش ضمان)</label><input type="number" id="prWarranty" min="0" value="${(p.warrantyDays || '')}" placeholder="مثال: 30"><div style="font-size:11px;color:var(--muted);margin-top:3px;">لو الخانة فاضية مفيش ضمان ومش هيظهر أي حاجة عن الضمان. لو كتبت رقم هيظهر \"ضمان N يوم\".</div></div>
      <div class="form-row"><label>كلمات مفتاحية للبحث (افصل بفاصلة)</label><input type="text" id="prKw" maxlength="300" value="${esc(p.kw || '')}" placeholder="مثال: باك, شفاف, كفر"></div>
      <div class="form-row"><label>موديلات متوافقة (افصل بفاصلة)</label><input type="text" id="prMd" maxlength="500" value="${esc(p.models || '')}" placeholder="مثال: ريدمي نوت 13, نوت 13 برو"></div>
      <button class="btn btn-gold w-100" onclick="saveProductForm()">حفظ الصنف</button>`);
  }
  function prUnlimToggle_() { const c = $('prUnlim'), s = $('prStock'); if (!s) return; s.disabled = !!(c && c.checked); }
  function prSuggest(from) {
    const box = $('prSug'); if (!box) return; if ($('prCode').disabled) { box.style.display = 'none'; return; }
    const q = String($(from === 'code' ? 'prCode' : 'prName').value || '').trim().toLowerCase();
    if (q.length < 2) { box.style.display = 'none'; return; }
    const m = STATE.products.filter(p => String(p.name).toLowerCase().includes(q) || String(p.code).toLowerCase().includes(q)).slice(0, 8);
    if (!m.length) { box.style.display = 'none'; return; }
    box.innerHTML = m.map(p => `<div class="ac-item" onclick="prPick('${jsAttr(p.code)}')"><span>${esc(p.name)}</span><small style="color:var(--gold);">#${esc(p.code)} • مخزون ${p.stock || 0}</small></div>`).join(''); box.style.display = 'block';
  }
  

  /* ==== إضافة صنف جديد من شاشة الباركود (الكود مش موجود) ==== */
  window.NafeAddFromScan = function (rawCode) {
    const code = String(rawCode || '').trim(); if (!code) return;
    openModal('إضافة صنف جديد',
      '<div style="font-size:12px;color:var(--muted);line-height:1.8;margin-bottom:10px;">الكود <bdi dir="ltr" style="color:var(--gold);">' + esc(code) + '</bdi> مش موجود في الأصناف. اكتب الاسم والسعر والكمية، والصنف هيتسجل في المخزن ويتحط في السلة على طول.</div>' +
      '<div class="form-row"><label>الكود / الباركود</label><input type="text" id="naCode" dir="ltr" readonly value="' + jsAttr(code) + '" style="background:rgba(255,255,255,.06);"></div>' +
      '<div class="form-row"><label>اسم الصنف *</label><input type="text" id="naName" maxlength="60" placeholder="مثال: شاحن سريع 25 وات"></div>' +
      '<div class="form-row"><label>سعر البيع للوحدة *</label><input type="number" id="naSell" min="0" step="0.01" dir="ltr" inputmode="decimal"></div>' +
      '<div class="form-row"><label>سعر الشراء / التكلفة (اختياري)</label><input type="number" id="naBuy" min="0" step="0.01" dir="ltr" inputmode="decimal"></div>' +
      '<div class="form-row"><label>الكمية اللي عندك في المحل (سيبها فاضية = غير محدود)</label><input type="number" id="naQty" min="0" step="1" dir="ltr" inputmode="numeric" placeholder="فاضي = غير محدود"></div>' +
      '<div class="form-row"><label>السيريال (الرقم اللي على المنتج، اختياري)</label><input type="text" id="naSerial" dir="ltr" maxlength="60" placeholder="مثال: SN-4821-A"></div>' +
      '<div class="form-row"><label>القسم (اختياري)</label><input type="text" id="naCat" maxlength="30" placeholder="عام"></div>' +
      '<div id="naMsg" role="status" style="font-size:12px;line-height:1.8;margin:6px 0;color:var(--muted);"></div>' +
      '<button class="btn btn-gold w-100" id="naSave" onclick="nafeAddFromScanSave_()">تسجيل في المخزن وإضافة للسلة</button>');
    ['naName','naSell','naBuy','naQty','naCat','naSerial'].forEach(id => { const el = $(id); if (el) el.addEventListener('input', () => { const m = $('naMsg'); if (m) m.textContent = ''; }); });
    setTimeout(() => { const el = $('naName'); if (el) el.focus(); }, 60);
  };
  async function nafeAddFromScanSave_() {
    const g = id => { const el = $(id); return el ? el.value : ''; };
    const code = String(g('naCode')).trim();
    const name = String(g('naName')).trim();
    const sell = parseFloat(g('naSell'));
    const buy = parseFloat(g('naBuy'));
    const qtyRaw = String(g('naQty')).trim(), qty = qtyRaw === '' ? 0 : parseInt(qtyRaw, 10);
    const cat = String(g('naCat')).trim() || 'عام';
    const serial = String(g('naSerial')).trim();
    const msg = $('naMsg'), btn = $('naSave');
    const say = t => { if (msg) msg.textContent = t; };
    if (!code) return say('الكود ناقص.');
    if (name.length < 2) return say('اكتب اسم الصنف (حرفين على الأقل).');
    if (!(sell > 0)) return say('اكتب سعر بيع أكبر من صفر.');
    if (qtyRaw !== '' && !(qty >= 1)) return say('الكمية لازم تكون 1 أو أكتر، أو سيبها فاضية تبقى غير محدود.');
    const ex = (STATE.products || []).find(x => String(x.code) === code);
    if (ex) return say('الكود ده مسجل بالفعل باسم «' + ex.name + '». ابحث عنه بالاسم.');
    if (btn) btn.disabled = true;
    try {
      /* Local and instant: the item exists on the phone now, the server copy is queued. */
      const prod = { code: code, category: cat, name: name, buyPrice: (buy > 0 ? buy : 0), retailPrice: sell, minOfferPrice: 0, floor: 0,
        stock: qty, unlimited: !(qty >= 1), warehouseStock: 0, reorderLevel: 3, kw: '', models: '', warrantyDays: '', serial: serial };
      STATE.products = (STATE.products || []).filter(x => String(x.code) !== code).concat([prod]);
      try { POS_SCAN.update(STATE.products, STATE.products); } catch (e) {}
      try { nfCacheSet_('products', STATE.products); } catch (e) {}
      try { renderInventoryTable(); renderPosProducts(); } catch (e) {}
      closeModal();
      if (!addToCart(code)) { toast('اتسجل على الجهاز، بس ماتضافش للسلة. راجع الرصيد.', true); return; }
      const line = STATE.cart.find(c => c.code === code && !c.isCustom && !c.isGift);
      if (line) { line.qty = (qty >= 1) ? Math.min(qty, Math.max(1, Number(prod.stock) || qty)) : Math.max(1, line.qty); renderCart(); }
      const args = [code, cat, name, prod.buyPrice, sell, '', qty, '', '', STATE.password, '', '', '', ''];
      while (args.length <= window.NF_SERIAL_ARG) args.push('');
      if (serial) args[window.NF_SERIAL_ARG] = serial;
      while (args.length < 16) args.push('');
      args[15] = (qty >= 1) ? 0 : 1;
      try { sqAdd('saveOrUpdateProduct', args, 'إضافة صنف ' + name, { opId: 'prod-' + code + '-' + Date.now(), kind: 'product' }); } catch (e) {}
      if (window.POS_SCAN && POS_SCAN.done) POS_SCAN.done('اتسجل على الجهاز واتضاف للفاتورة');
      toast(sqOffline_() ? 'اتسجل على الجهاز واتضاف للسلة — هيتزامن لما النت يرجع' : 'اتسجل على الجهاز واتضاف للسلة');
    } catch (e) {
      say((e && e.message) || 'التسجيل ما تمش. جرّب تاني.');
    } finally { if (btn) btn.disabled = false; }
  }
