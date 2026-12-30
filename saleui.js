(function () {
  const pane = $('tab_sale'); if (!pane || window.__saleui) return; window.__saleui = 1;
  const st = document.createElement('style');
  st.textContent = '.pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:430px;overflow-y:auto}.pi{background:var(--sf2);border:1px solid var(--bd);border-radius:10px;padding:9px;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;min-height:104px}.pi:active{border-color:var(--gold)}.pi.oos{opacity:.48;border-color:var(--bad)}.pc{font-size:10px;color:var(--gold);font-weight:700}.pn{font-size:13px;font-weight:600;margin:4px 0;line-height:1.3}.pp{font-size:14px;font-weight:800;color:var(--ok)}.ps{font-size:11px;color:var(--mu)}.sb{border-radius:8px;padding:0 6px;font-size:11px;font-weight:800;color:#fff;margin-inline-end:4px}.ch{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--bd);flex-wrap:wrap;gap:8px}.ct{font-size:15px;font-weight:700;color:var(--gold)}.bw{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}.bw .btn{flex:1;white-space:nowrap}.btn.ok{background:var(--ok);color:#0b1120}.btn.bd{background:var(--bad);color:#fff}.btn.bl{background:#2549d8;color:#fff}.ctb{width:100%;border-collapse:collapse;font-size:12px}.ctb th,.ctb td{padding:6px 4px;text-align:right;border-bottom:1px solid var(--bd);vertical-align:middle}.ctb th{background:var(--sf2);color:var(--gold);white-space:nowrap}.cb{background:var(--sf2);padding:10px;border-radius:10px;margin:8px 0}.nt{background:var(--bg);padding:10px 14px;border-radius:10px;margin:10px 0;display:flex;justify-content:space-between;align-items:center}.lb{display:block;font-size:12px;color:var(--mu);margin-bottom:4px;font-weight:600}.mo{position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9500;display:flex;align-items:center;justify-content:center;padding:14px}.mb{background:var(--sf);border:1px solid var(--gold);border-radius:14px;padding:14px;width:100%;max-width:420px;max-height:85vh;overflow:auto}';
  document.head.appendChild(st);
  const kids = [...pane.children];
  const doneEl = $('done');
  const mkCard = () => { const d = document.createElement('div'); d.className = 'card'; return d; };
  const pc = mkCard(); pc.id = 'pcard';
  pc.innerHTML = '<div class="ch"><span class="ct">الأصناف والباركود</span><button class="btn sec sm" id="pTg">🔼 إخفاء المنتجات</button></div><div class="bw"><button class="btn sec sm hide" id="pSc">⭐ ترتيب بالدرجة</button><button class="btn" id="pScan">📷 مسح باركود</button><button class="btn bl" id="pFree">+ صنف حر</button><button class="btn bd" id="pExp">- صادر</button></div><div id="pBody"><div class="row" style="margin-bottom:8px" id="pSrch"></div><div id="pRes"></div></div>';
  const ic = mkCard(); ic.id = 'icard';
  ic.innerHTML = '<div class="ch"><span class="ct">فاتورة البيع</span><span id="pClr"></span></div><div id="iGuest"></div><div id="iCust"></div><div class="row" style="margin-bottom:6px;align-items:flex-start" id="iPts"></div><div id="iHint"></div><div id="iCart" style="max-height:300px;overflow-y:auto;margin-bottom:10px"></div><div id="iNotes"></div><div class="nt"><span class="mu" style="font-size:14px">الصافي المطلوب:</span><span id="iTot"></span></div><div id="iBtn"></div><div id="iPend"></div>';
  pane.insertBefore(pc, pane.firstChild); pane.insertBefore(ic, doneEl);
  const mv = (id, to) => { const e = $(id); if (e) $(to).appendChild(e); return e; };
  const q = $('q'), scanBtn = $('scanBtn'), res = $('res'), clr = $('clr'), cartEl = $('cart'), pts = $('pts'), paid = $('paid'), hint = $('hint'), notes = $('notes'), tot = $('tot'), sub = $('submit'), pend = $('pend'), guest = $('guest'), custBox = $('custBox');
  kids.forEach(k => { if (k !== doneEl) k.remove(); });
  const catF = document.createElement('select'); catF.id = 'catF'; catF.style.cssText = 'width:auto;min-width:110px;background:var(--sf2);color:var(--tx);border:1px solid var(--bd);border-radius:10px;padding:10px'; catF.innerHTML = '<option value="all">كل الأقسام</option>';
  $('pSrch').appendChild(q); $('pSrch').appendChild(catF); q.style.flex = '1';
  res.className = 'pg'; $('pRes').appendChild(res); res.style.marginTop = '0';
  scanBtn.remove();
  $('pScan').onclick = () => scanBtn.onclick && scanBtn.onclick();
  clr.className = 'btn bd sm'; $('pClr').appendChild(clr);
  const gl = guest.closest('label'); gl.style.cssText = 'display:flex;align-items:center;gap:6px;color:var(--gold);margin-bottom:8px;cursor:pointer'; $('iGuest').appendChild(gl);
  custBox.className = 'cb'; $('iCust').appendChild(custBox);
  const w1 = document.createElement('div'); w1.style.flex = '1'; w1.innerHTML = '<label class="lb">خصم نقاط أو كود كوبون</label>'; w1.appendChild(pts);
  const w2 = document.createElement('div'); w2.style.flex = '1'; w2.innerHTML = '<label class="lb">المدفوع فعلياً (ج.م)</label>'; w2.appendChild(paid);
  $('iPts').appendChild(w1); $('iPts').appendChild(w2); pts.placeholder = '0 أو كود'; paid.placeholder = 'فارغ = كامل';
  hint.style.cssText = 'font-size:11px;color:var(--gold);margin-bottom:6px'; $('iHint').appendChild(hint);
  $('iCart').appendChild(cartEl); notes.style.marginTop = '0'; notes.placeholder = 'ملاحظة لطيفة أو ضمان (مثلاً: ضمان شهر)...'; $('iNotes').appendChild(notes);
  tot.style.cssText = 'font-size:20px;font-weight:800;color:var(--gold)'; $('iTot').appendChild(tot);
  sub.className = 'btn ok'; sub.style.cssText = 'width:100%;padding:13px;font-size:15px;margin:0'; $('iBtn').appendChild(sub);
  $('iPend').appendChild(pend);

  const SC = { map: null, on: true, tried: false, smart: null };
  const mo = (title, html) => { const m = document.createElement('div'); m.className = 'mo'; m.innerHTML = '<div class="mb"><div class="ch"><span class="ct">' + title + '</span><button class="btn sec sm" data-x="1">✕</button></div>' + html + '</div>'; document.body.appendChild(m); m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-x]')) m.remove(); }); return m; };
  function badge(p) { const x = SC.map && SC.map[p.code]; if (!x || p.stock <= 0) return ''; const col = x.s >= 70 ? '#10b981' : x.s >= 40 ? '#f59e0b' : '#64748b'; return '<span class="sb" style="background:' + col + '">⭐' + x.s + '</span>'; }
  window.search = function () {
    const qq = nrm(q.value), ws = qq.split(' ').filter(Boolean), cat = catF.value;
    const cats = [...new Set(S.products.map(p => p.category).filter(Boolean))].sort();
    if (catF.options.length !== cats.length + 1) { const cur = catF.value; catF.innerHTML = '<option value="all">كل الأقسام</option>' + cats.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join(''); catF.value = cats.includes(cur) ? cur : 'all'; }
    let l = S.products.filter(p => (cat === 'all' || p.category === cat) && (!ws.length || ws.every(w => nrm(p.code + ' ' + p.name + ' ' + p.category + ' ' + (p.kw || '')).includes(w))));
    if (SC.map && SC.on) l = l.map((p, i) => [p, i]).sort((a, b) => ((b[0].stock > 0) - (a[0].stock > 0)) || (((SC.map[b[0].code] || {}).s || 0) - ((SC.map[a[0].code] || {}).s || 0)) || a[1] - b[1]).map(x => x[0]);
    l = l.slice(0, 80);
    res.innerHTML = l.length ? l.map(p => '<div class="pi' + (p.stock <= 0 ? ' oos' : '') + '" data-c="' + esc(p.code) + '"><div><div class="pc">' + badge(p) + '#' + esc(p.code) + ' • ' + esc(p.category) + '</div><div class="pn">' + esc(p.name) + '</div></div><div><div class="pp">' + p.retailPrice + ' ج.م</div><div class="ps" style="color:' + (p.stock <= 0 ? 'var(--bad)' : 'var(--mu)') + '">' + (p.stock > 0 ? 'المتاح: ' + p.stock : 'نفد من المحل (0)') + '</div></div></div>').join('') : '<div class="mu" style="padding:12px">لا توجد أصناف مطابقة</div>';
  };
  res.onclick = e => { const c = e.target.closest('[data-c]'); if (c) addCart(c.dataset.c); };
  q.oninput = window.search; catF.onchange = window.search;
  const tg = $('pTg'); const applyTg = () => { const open = localStorage.getItem('nafe_prod_open') !== '0'; $('pBody').classList.toggle('hide', !open); tg.textContent = open ? '🔼 إخفاء المنتجات' : '🔽 إظهار المنتجات'; };
  tg.onclick = () => { localStorage.setItem('nafe_prod_open', localStorage.getItem('nafe_prod_open') === '0' ? '1' : '0'); applyTg(); }; applyTg();
  $('pSc').onclick = () => { SC.on = !SC.on; $('pSc').textContent = SC.on ? '⭐ ترتيب بالدرجة' : '↕️ ترتيب افتراضي'; window.search(); };

  window.renderCart = function () {
    const money = x => (Math.round((Number(x) || 0) * 100) / 100).toFixed(2);
    cartEl.innerHTML = S.cart.length ? '<table class="ctb"><thead><tr><th>الصنف</th><th>السعر</th><th>كمية</th><th>خصم</th><th>الإجمالي</th><th></th></tr></thead><tbody>' + S.cart.map((c, i) => { const neg = c.price < 0, line = (neg ? c.price : Math.max(0, c.price - (c.discount || 0))) * c.qty; return '<tr><td style="min-width:90px">' + esc(c.name) + '</td><td>' + money(c.price) + '</td><td style="white-space:nowrap"><button class="btn sec sm" data-m="' + i + '">−</button> <b>' + c.qty + '</b> <button class="btn sec sm" data-p="' + i + '">+</button></td><td>' + (neg ? '-' : '<input data-d="' + i + '" inputmode="decimal" value="' + (c.discount || 0) + '" style="width:54px;padding:4px 6px">') + '</td><td><b style="color:' + (neg ? 'var(--bad)' : 'var(--ok)') + '">' + money(line) + '</b></td><td><button class="btn sec sm" data-x="' + i + '">✕</button></td></tr>'; }).join('') + '</tbody></table>' : '<div class="mu" style="padding:8px 0">السلة فاضية</div>';
    cartEl.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const c = S.cart[+b.dataset.m]; c.qty--; if (c.qty <= 0) S.cart.splice(+b.dataset.m, 1); saveCart(); renderCart(); });
    cartEl.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const c = S.cart[+b.dataset.p]; if (c.maxStock && c.qty + 1 > c.maxStock) return toast('⛔ أقصى كمية متاحة ' + c.maxStock); c.qty++; saveCart(); renderCart(); });
    cartEl.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { S.cart.splice(+b.dataset.x, 1); saveCart(); renderCart(); });
    cartEl.querySelectorAll('[data-d]').forEach(b => b.onchange = () => { const c = S.cart[+b.dataset.d]; let n = parseFloat(norm(b.value)) || 0; if (n > c.price) { n = c.price; toast('⚠️ أقصى خصم هو ثمن الصنف'); } c.discount = Math.max(0, n); saveCart(); renderCart(); });
    calc();
  };
  $('pFree').onclick = () => { const m = mo('+ صنف حر / خدمة', '<label class="lb">اسم الصنف أو الخدمة</label><input id="fN" placeholder="مثلاً: صيانة سوكت شحن"><label class="lb" style="margin-top:8px">القسم (اختياري)</label><input id="fC"><div class="row" style="margin-top:8px"><div style="flex:1"><label class="lb">السعر</label><input id="fP" inputmode="decimal"></div><div style="flex:1"><label class="lb">الكمية</label><input id="fQ" inputmode="numeric" value="1"></div></div><button class="btn" style="width:100%;margin-top:12px" id="fOk">إضافة للسلة</button>'); m.querySelector('#fOk').onclick = () => { const n = m.querySelector('#fN').value.trim(), c = m.querySelector('#fC').value.trim(), p = parseFloat(norm(m.querySelector('#fP').value)), qt = parseInt(norm(m.querySelector('#fQ').value), 10) || 1; if (!n || isNaN(p) || p <= 0) return toast('بيانات غير صحيحة'); S.cart.push({ code: 'CUSTOM-' + Date.now(), name: n, category: c, price: p, qty: qt, discount: 0, isCustom: true }); saveCart(); renderCart(); m.remove(); }; };
  $('pExp').onclick = () => { const m = mo('- تسجيل صادر / مصروف', '<label class="lb">سبب الصرف</label><input id="eN" placeholder="ضيافة / كهرباء / فكة..."><label class="lb" style="margin-top:8px">المبلغ المنصرف</label><input id="eA" inputmode="decimal"><button class="btn bd" style="width:100%;margin-top:12px" id="eOk">إضافة كصادر</button>'); m.querySelector('#eOk').onclick = () => { const n = m.querySelector('#eN').value.trim(), a = parseFloat(norm(m.querySelector('#eA').value)); if (!n || isNaN(a) || a <= 0) return toast('أدخل البيان والمبلغ'); S.cart.push({ code: 'EXPENSE-' + Date.now(), name: n, category: 'مصروفات وصادر', price: -Math.abs(a), qty: 1, discount: 0, isCustom: true }); saveCart(); renderCart(); m.remove(); }; };

  async function adminExtras() {
    if (SC.tried || !S.token) return; SC.tried = true;
    try { const r = await call('getProductScoresData', []); if (r && r.success && r.scores) { SC.map = r.scores; $('pSc').classList.remove('hide'); window.search(); } } catch (e) {}
    try {
      const r = await call('getSmartSuggestions', []);
      if (r && r.success && r.items && r.items.length) {
        SC.smart = r; const b = document.createElement('button'); b.className = 'btn sec'; b.textContent = '🔔 اقتراحات (' + (r.total || r.items.length) + ')'; $('pSc').after(b);
        const list = () => r.items.slice(0, 40).map(x => '<div class="item"><div>• ' + esc(x.title) + '</div></div>').join('');
        b.onclick = () => mo('🔔 اقتراحات (' + (r.total || r.items.length) + ')', list());
        const top = r.items.slice(0, 3).map(x => '• ' + esc(x.title)).join('<br>');
        const pop = document.createElement('div'); pop.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;max-width:440px;margin:0 auto;background:var(--sf2);border-right:4px solid var(--gold);padding:12px 14px;border-radius:12px;z-index:9400;box-shadow:0 10px 25px rgba(0,0,0,.6);font-size:13px;line-height:1.7'; pop.innerHTML = '<b>🔔 اقتراحات (' + (r.total || r.items.length) + '):</b><br>' + top; pop.onclick = () => pop.remove(); document.body.appendChild(pop); setTimeout(() => pop.remove(), 9000);
      }
    } catch (e) {}
  }
  const lp = window.loadProducts; window.loadProducts = async function () { await lp(); adminExtras(); };
  renderCart(); window.search();
  if (S.products && S.products.length) adminExtras();
})();
