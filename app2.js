  function prPick(code) {
    const p = STATE.products.find(x => x.code === code); if (!p) return;
    $('prCode').value = p.code; $('prCode').disabled = true; $('prCat').value = p.category || ''; $('prName').value = p.name || ''; $('prBuy').value = p.buyPrice || 0; $('prSell').value = p.retailPrice || 0; $('prMinOffer').value = p.minOfferPrice ?? ''; $('prStock').value = p.stock || 0; $('prWh').value = p.warehouseStock || 0; if ($('prKw')) { $('prKw').value = p.kw || ''; $('prMd').value = p.models || ''; } $('prRe').value = p.reorderLevel || 3;
    $('prSug').style.display = 'none'; $('prPickNote').innerHTML = `✏️ بتعدّل صنف موجود (#${esc(p.code)}). <a href="#" onclick="prUnpick();return false;" style="color:var(--gold);text-decoration:underline;">إلغاء وإضافته كصنف جديد</a>`;
  }
  function prUnpick() { $('prCode').disabled = false; $('prCode').value = ''; $('prPickNote').textContent = ''; }
  async function saveProductForm() { const a = [$('prCode').value, $('prCat').value, $('prName').value, $('prBuy').value, $('prSell').value, $('prMinOffer').value, $('prStock').value, $('prRe').value, '', STATE.password, $('prWh').value, $('prKw').value, $('prMd').value]; const wCode = String($('prCode').value || '').trim(), wName = String($('prName').value || '').trim(), wVal = $('prWarranty') ? $('prWarranty').value : '';
    /* ربط التكلفة: لو الصنف داخل مجموعة «نفس التكلفة» والتكلفة اتغيرت — تأكيد قبل ما تتغير في الباقي */
    if (wCode) { try { const chk = await runServerQuiet('prodCostCheckData', wCode, $('prBuy').value); if (chk && chk.needsConfirm) { const msg = 'التكلفة هتتغير من ' + chk.oldCost + ' لـ ' + chk.newCost + ' ج.م في المجموعة كلها، ومعاهم ' + chk.others.length + ' صنف:\n' + chk.others.map(o => '• ' + o.name + ' (كود ' + o.code + ') — تكلفة ' + (o.cost === null ? '—' : o.cost)).join('\n') + '\n\nموافق على تغييرهم كلهم؟'; if (!confirm(msg)) return; const ap = await runServer('prodCostApplyData', wCode, Number($('prBuy').value)); if (!ap || !ap.success) return toast((ap && ap.message) || 'تعذر تغيير التكلفة', true); toast(ap.message); } } catch (e) {} }
    closeModal(); bgSave('الصنف', 'saveOrUpdateProduct', a, { retry: true, ok: () => loadProducts() }); if ($('prWarranty')) saveWarranty_(wCode, wName, wVal); }
  function openTransferStockModal(code) { const p = STATE.products.find(x => x.code === code); openModal(`نقل مخزون: ${p?.name || code}`, `<div class="form-row"><label>الاتجاه</label><select id="trStDir"><option value="to_shop">سحب من المستودع إلى المحل 📤</option><option value="to_warehouse">تخزين من المحل إلى المستودع 📥</option></select></div><div class="form-row"><label>الكمية</label><input type="number" id="trStQty" value="1" min="1"></div><button class="btn btn-primary w-100" onclick="confirmTransferStock('${jsAttr(code)}')">تنفيذ النقل</button>`); }
  async function confirmTransferStock(c) { showLoader('جاري النقل...'); const r = await runServer('transferWarehouseStockData', c, $('trStQty').value, $('trStDir').value, '', STATE.user); hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadProducts(); } }
  function openDamageModal(code) { const p = STATE.products.find(x => x.code === code); openModal(`تسجيل تالف: ${p?.name || code}`, `<div class="form-row"><label>الكمية التالفة</label><input type="number" id="dmgQty" value="1" min="1"></div><div class="form-row"><label>السبب</label><input type="text" id="dmgReason"></div><button class="btn btn-danger w-100" onclick="confirmDamage('${jsAttr(code)}')">خصم من المخزن</button>`); }
  async function confirmDamage(c) { showLoader('جاري التسجيل...'); const r = await runServer('recordDamagedItem', c, $('dmgQty').value, $('dmgReason').value, STATE.user); hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadProducts(); } }

  function suggestPurchaseProduct() {
    const q = (($('purItemName').value || '').trim() || ($('purItemCode').value || '').trim()).toLowerCase(), box = $('purProdSuggestions');
    if (q.length < 2) { box.style.display = 'none'; return; }
    const m = STATE.products.filter(p => p.name.toLowerCase().includes(q) || p.code.includes(q)).slice(0, 6);
    const h = (STATE.hist || []).map((x, i) => ({ x, i })).filter(o => o.x.name.toLowerCase().includes(q)).slice(0, 4);
    if (!m.length && !h.length) { box.style.display = 'none'; return; }
    box.innerHTML = m.map(p => `<div class="ac-item" onclick="pickPurProd('${jsAttr(p.code)}')"><span>${esc(p.name)}</span><small style="color:var(--gold);">#${esc(p.code)}</small></div>`).join('') + h.map(o => `<div class="ac-item" onclick="pickPurHist(${o.i})"><span>${esc(o.x.name)}</span><small style="color:var(--gold);">من السجل${o.x.buy ? ' • شراء ' + o.x.buy : ''}${o.x.sell ? ' • بيع ' + o.x.sell : ''}</small></div>`).join('');
    box.style.display = 'block';
  }
  function pickPurHist(i) { const x = (STATE.hist || [])[i]; if (x) { $('purItemCode').value = ''; $('purItemName').value = x.name; $('purItemCat').value = x.category || ''; $('purItemBuy').value = x.buy || ''; $('purItemSell').value = x.sell || ''; } $('purProdSuggestions').style.display = 'none'; }
  function pickPurProd(code) { const p = STATE.products.find(x => x.code === code); if (p) { $('purItemCode').value = p.code; $('purItemName').value = p.name; $('purItemCat').value = p.category; $('purItemBuy').value = p.buyPrice || 0; $('purItemSell').value = p.retailPrice || 0; } $('purProdSuggestions').style.display = 'none'; }
  function addPurchaseItem() {
    const n = $('purItemName').value.trim(); if (!n) return toast('اكتب اسم الصنف', true);
    STATE.purItems.push({ code: $('purItemCode').value.trim(), name: n, category: ($('purItemCat').value || '').trim() || 'عام', qty: parseInt($('purItemQty').value, 10) || 1, buyPrice: parseFloat($('purItemBuy').value) || 0, retailPrice: parseFloat($('purItemSell').value) || 0 });
    $('purItemCode').value = ''; $('purItemName').value = ''; $('purItemCat').value = ''; renderPurchaseItems();
  }
  function renderPurchaseItems() { if ($('purPayHint')) setTimeout(purPayChange, 0); $('purItemsBody').innerHTML = STATE.purItems.map((it, i) => `<tr><td>${esc(it.name)}</td><td>${it.qty}</td><td>${it.buyPrice}</td><td>${it.retailPrice}</td><td><button class="btn btn-sm btn-danger" onclick="STATE.purItems.splice(${i},1);renderPurchaseItems();">✕</button></td></tr>`).join(''); }
  function purPayChange() {
    const t = $('purPayType').value, tot = (STATE.purItems || []).reduce((a, it) => a + it.qty * it.buyPrice, 0), paid = t === 'cash' ? tot : (t === 'credit' ? 0 : (parseFloat($('purPaidAmt').value) || 0));
    $('purPaidRow').style.display = t === 'partial' ? 'block' : 'none'; $('purSrcRow').style.display = t === 'credit' ? 'none' : 'block';
    $('purPayHint').innerText = t === 'cash' ? '' : `إجمالي الفاتورة ${tot} ج.م | مدفوع ${paid} | يتسجل دين على المورد ${Math.max(0, tot - paid)} ج.م (لازم تختار مورد مسجل)`;
  }
  async function savePurchase() {
    if (!STATE.purItems.length) return toast('أضف أصنافاً للفاتورة', true);
    showLoader('جاري حفظ المشتريات...');
    const r = await runServer('savePurchaseInvoiceData', { supplierName: $('purSupplierInput').value, destination: $('purDest').value, notes: $('purNotes').value, payType: $('purPayType').value, paidAmount: $('purPaidAmt').value, paySrc: $('purPaySrc').value, items: STATE.purItems }, STATE.user, STATE.password);
    hideLoader(); toast(r.message, !r.success); if (r.success) { STATE.purItems = []; renderPurchaseItems(); $('purPayType').value = 'cash'; $('purPaidAmt').value = ''; purPayChange(); loadProducts(); loadPurchasesArchive(); loadSuppliers(); vch(r); }
  }
  async function loadPurchasesArchive() { const r = await runServer('getPurchasesArchiveData', STATE.password); if (r.success) $('purArchiveBody').innerHTML = (r.invoices || []).map(x => `<tr><td><b>${esc(x.invoiceId)}</b></td><td>${esc(x.date)}</td><td>${esc(x.supplier)}</td><td>${esc(x.destination)}</td><td>${x.totalCost} ج.م <button class="btn btn-sm btn-primary" onclick="openVoucher('${jsAttr(x.invoiceId)}')">🧾</button></td></tr>`).join(''); }

  async function loadNoteMoney() {
    const el = $('nmList'); if (!el) return;
    const r = await runServerQuiet('getNoteMoneyData'); if (!r || !r.success) { el.textContent = ''; return; }
    STATE.nmList = r.list || [];
    el.innerHTML = (r.list || []).map(x => '<div style="padding:4px 0;border-top:1px solid var(--border);"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><label style="display:flex;align-items:center;gap:6px;flex:1;"><input type="checkbox" id="nmChk' + x.row + '" ' + (x.included ? 'checked ' : '') + 'onchange="toggleNmIncl(' + x.row + ', this.checked)"><span><b>' + Number(x.amount).toLocaleString('en-US') + ' ج.م</b> | ' + esc(x.name || '') + (x.number ? ' (' + esc(x.number) + ')' : '') + ' <span style="color:var(--muted);font-size:11px;">' + esc(x.date) + '</span></span></label><button class="btn btn-sm btn-gold" onclick="editNoteMoney(' + x.row + ')">✏️ تعديل</button><button class="btn btn-sm" onclick="hideNoteMoney(' + x.row + ')">🗑️ حذف</button></div>' + (x.hist ? '<div style="color:var(--muted);font-size:10px;white-space:pre-line;">' + esc(x.hist.split('\n').slice(-2).join('\n')) + '</div>' : '') + '</div>').join('') || '<div style="color:var(--muted);">مفيش فلوس مكتوبة</div>';
    el.innerHTML += (r.hidden || []).length ? '<div style="margin-top:8px;color:var(--muted);font-size:12px;">🗑️ محذوفة (بتتسترجع):</div>' + r.hidden.map(x => '<div style="display:flex;justify-content:space-between;align-items:center;padding:3px 0;font-size:12px;opacity:.7;"><span>' + Number(x.amount).toLocaleString('en-US') + ' ج.م | ' + esc(x.name || '') + (x.number ? ' (' + esc(x.number) + ')' : '') + '</span><button class="btn btn-sm" onclick="restoreNoteMoney(' + x.row + ')">↩️ استرجاع</button></div>').join('') : '';
    nmSync_();
  }
  function nmSync_() {
    const l = STATE.nmList || [], ti = $('nmTotalIn'), to2 = $('nmTotalOut');
    const inc = Math.round(l.filter(z => z.included).reduce((a, z) => a + (Number(z.amount) || 0), 0) * 100) / 100, out = Math.round(l.filter(z => !z.included).reduce((a, z) => a + (Number(z.amount) || 0), 0) * 100) / 100;
    window.__nmI = inc; if (ti) ti.innerText = inc.toLocaleString('en-US'); if (to2) to2.innerText = out.toLocaleString('en-US');
    try { paintCashTiles(); } catch (_) {}
  }
  async function toggleNmIncl(row, on) {
    const it = (STATE.nmList || []).find(z => z.row === row); if (it) { it.included = !!on; nmSync_(); }
    const r = await runServerQuiet('setNoteMoneyIncludedData', row, on ? 1 : 0);
    if (!r || !r.success) { toast((r && r.message) || 'تعذر الحفظ', true); loadNoteMoney(); return; }
    toast(r.message);
  }
  async function editNoteMoney(row) {
    const it = (STATE.nmList || []).find(z => z.row === row); if (!it) return toast('حدّث الصفحة', true);
    const a = prompt('المبلغ', it.amount); if (a === null) return; const n = prompt('الاسم', it.name || ''); if (n === null) return; const ph = prompt('رقم الموبايل', it.number || ''); if (ph === null) return;
    showLoader('جاري الحفظ...'); const r = await runServer('editNoteMoneyData', row, numAr(a), n, ph); hideLoader(); toast(r.message, !r.success); loadNoteMoney();
  }
  async function restoreNoteMoney(row) {
    showLoader('جاري الاسترجاع...'); const r = await runServer('restoreNoteMoneyData', row); hideLoader(); toast(r.message, !r.success); loadNoteMoney();
  }
  async function pinNoteMoney(row) {
    const chk = $('nmChk' + row); if (!chk) return;
    showLoader('جاري التثبيت...'); const r = await runServer('setNoteMoneyIncludedData', row, chk.checked ? 1 : 0); hideLoader(); toast(r.success ? 'اتثبت وتحفظ على وضعه ✅' : r.message, !r.success); loadNoteMoney();
  }
  async function saveNoteMoney() {
    const amt = Number($('nmAmt').value); if (!(amt > 0)) return toast('اكتب المبلغ', true);
    const nm = $('nmName').value.trim(); if (!nm) return toast('اكتب الاسم', true);
    showLoader('جاري الحفظ...'); const r = await runServer('addNoteMoneyData', amt, nm, $('nmNum').value.trim(), $('nmIncl').checked ? 1 : 0); hideLoader(); toast(r.message, !r.success);
    if (r.success) { $('nmAmt').value = ''; $('nmName').value = ''; $('nmNum').value = ''; $('nmIncl').checked = false; loadNoteMoney(); }
  }
  async function hideNoteMoney(row) {
    if (!confirm('حذف البند ده من الحساب؟ (بيتخفى ومش بيتمسح نهائي، وتقدر تسترجعه من تحت)')) return;
    showLoader('جاري الإخفاء...'); const r = await runServer('hideNoteMoneyData', row); hideLoader(); toast(r.message, !r.success); if (r.success) loadNoteMoney();
  }
  async function loadCashDashboard(pre) {
    try { loadNoteMoney(); } catch (_) {}
    if (!STATE.suppliers || !STATE.suppliers.length) runServer('getSuppliersData').then(sr => { if (sr && sr.success) { STATE.suppliers = sr.suppliers || []; try { populateDynamicWalletDropdowns(); } catch (_) {} } }).catch(() => {});
    const res = pre || await runServer('getCashDashboardData', STATE.password); if (!res?.success) return;
    $('cwFawryTotal').innerText = `${Number((res.fawry||{}).totalActual||0).toFixed(2)} ج.م`; $('cwWalletsTotal').innerText = `${Number((res.wallets||{}).totalActual||0).toFixed(2)} ج.م`;
    $('cwComBal').innerText = `${Number((res.commissions||{}).currentBalance||0).toFixed(2)} ج.م`;
    if ($('cwComMonth')) $('cwComMonth').innerText = `${Number((res.commissions||{}).monthTotalEarned || 0).toFixed(2)} ج.م`; $('cwFawryProfit').innerText = `${Number(res.totalInShopNow || 0).toFixed(2)} ج.م`;
    $('fawryCash').value = res.fawry.machineCash; $('fawryAir').value = res.fawry.airtime; $('fawryMain').value = res.fawry.mainBalance; $('fawryCap').value = res.fawry.capital;
    if ($('fawryExpectedNow')) $('fawryExpectedNow').innerText = Number(res.fawry.expectedFawryNow || 0).toFixed(2);
    STATE.fawryNet = Number(res.fawry.expectedFawryNow || 0) - Number(res.fawry.capital || 0); if ($('cwComBal2')) $('cwComBal2').innerText = Number(res.commissions.currentBalance || 0).toFixed(2) + ' ج.م'; setTimeout(() => { try { fawryLive_(); } catch (e) {} }, 0);
    if ($('fawryDiffBadge')) {
      const fd = Number(res.fawry.fawryDiff || 0), b = $('fawryDiffBadge');
      b.className = `badge ${Math.abs(fd) < 0.05 ? 'badge-ok' : (fd > 0 ? 'badge-warn' : 'badge-err')}`;
      b.innerText = Math.abs(fd) < 0.05 ? 'مطابق ✅' : (fd > 0 ? `أعلى (+${fd.toFixed(2)} ج.م)` : `أقل (${fd.toFixed(2)} ج.م)`);
    }
    $('cashPhys').value = res.wallets.physicalCash; $('cashCap').value = res.wallets.capital; if ($('cashCap')) $('cashCap').disabled = !STATE.isMaster; if ($('fawryCap')) $('fawryCap').disabled = !STATE.isMaster;
    STATE.dynamicWallets = res.wallets.list || []; STATE.cashBase = { p: Number(res.wallets.physicalCash) || 0, w: (res.wallets.list || []).map(w => [w.id, Number(w.balance) || 0]) }; STATE.fawryCurrentTotal = Number(res.fawry.totalActual || 0); STATE.cashBal = { drawer: res.drawerBalance != null ? res.drawerBalance : (STATE.shift || {}).drawerCash, phys: res.wallets.physicalCash, fm: res.fawry.machineCash, fmain: res.fawry.mainBalance, fair: res.fawry.airtime, w: null };
    renderDynamicWallets(); populateDynamicWalletDropdowns(); renderCashExpected();
    if ($('walletsAuditHistoryBody')) {
      STATE.cntHist = res.walletsAuditHistory || []; cntLogRender();
    }
  }

  function cntLogRender() {
    const el = $('walletsAuditHistoryBody'); if (!el) return; const all = STATE.cntHist || [], per = $('cntPer') ? $('cntPer').value : 'all';
    if ($('cntCustom')) $('cntCustom').style.display = per === 'custom' ? 'flex' : 'none';
    const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), now = new Date(), today = iso(now);
    let from = '', to = '9999-12-31';
    if (per === 'day') from = today; else if (per === 'week') from = iso(new Date(now.getTime() - 6 * 86400000)); else if (per === 'month') from = iso(new Date(now.getTime() - 29 * 86400000));
    else if (per === 'custom') { from = ($('cntFrom') && $('cntFrom').value) || ''; to = ($('cntTo') && $('cntTo').value) || '9999-12-31'; }
    const list = all.filter(h => per === 'all' || ((!from || h.iso >= from) && h.iso <= to)), f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
    el.innerHTML = list.map((h, ix) => {
      const hasE = h.expected !== null && h.expected !== undefined, d = hasE ? Math.round((h.totalAmount - h.expected) * 100) / 100 : 0;
      const col = !hasE ? 'var(--muted)' : (Math.abs(d) < 0.05 ? 'var(--success)' : (d > 0 ? '#f59e0b' : 'var(--danger)')), lbl = !hasE ? 'المفترض غير مسجل (جرد قديم)' : (Math.abs(d) < 0.05 ? 'مطابق ✅' : (d > 0 ? 'زيادة +' + f(d) + ' ج.م' : 'عجز ' + f(d) + ' ج.م'));
      return `<article style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px;overflow-wrap:anywhere;">
          <div style="font-weight:800;color:var(--gold);">${ix === 0 && per === 'all' ? 'أحدث جرد محفوظ' : 'جرد'} | ${esc(h.date)} · ${esc(h.time)}</div>
          <div style="font-size:12px;color:var(--muted);margin:4px 0 10px;">لقطة وقت التثبيت · المسؤول: ${esc(h.cashier)}</div>
          <div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;"><span>الإجمالي الفعلي (رأس المال الحالي)</span><b>${hasE ? f(h.expected) + ' ج.م' : '—'}</b></div>
          <div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;"><span>المبلغ المعدود</span><b>${f(h.totalAmount)} ج.م</b></div>
          <div style="display:flex;justify-content:space-between;gap:8px;padding:6px 8px;margin:4px 0 8px;border-radius:8px;border:1px solid ${col};color:${col};font-weight:800;"><span>الفرق</span><span>${lbl}</span></div>
          ${h.physicalCash !== null ? `<div style="padding:8px 0;border-top:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;align-items:center;"><span>نقدي</span><b style="white-space:nowrap;color:var(--success);">${f(h.physicalCash)} ج.م</b></div>` : ''}
          ${h.wallets && h.wallets.length ? h.wallets.map(w => `<div style="padding:8px 0;border-top:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;align-items:center;"><span>${esc(w.name)}${w.number ? `<br><small dir="ltr" style="color:var(--muted);">${esc(w.number)}</small>` : ''}</span><b style="white-space:nowrap;color:var(--success);">${Number(w.balance).toLocaleString('en-US')} ج.م</b></div>`).join('') : `<div>${esc(h.rawSummary)}</div>`}
          ${h.nm && h.nm.length ? '<div style="padding:8px 0 2px;border-top:1px solid var(--border);color:var(--gold);font-weight:700;">📝 فلوس مكتوبة</div>' + h.nm.map(w => `<div style="padding:6px 0;border-top:1px dashed var(--border);display:flex;justify-content:space-between;gap:8px;align-items:center;${w.included ? '' : 'opacity:.55;'}"><span>${esc(w.name || '')}${w.number ? `<br><small dir="ltr" style="color:var(--muted);">${esc(w.number)}</small>` : ''}<br><small style="color:var(--muted);">${w.included ? 'متحسبة في المعدود ✅' : 'بره المعدود (للعلم)'}</small></span><b style="white-space:nowrap;color:var(--gold);">${Number(w.amount).toLocaleString('en-US')} ج.م</b></div>`).join('') : ''}
          <div style="display:flex;gap:8px;margin-top:10px;"><button class="btn btn-primary btn-sm" style="flex:1;padding:9px;" onclick="fawryVoucher('${esc(h.id || '')}')">🧾 سند اليوم (صورة)</button></div>
        </article>`;
    }).join('') || '<p>لا يوجد جرد في الفترة دي</p>';
  }

  function renderDynamicWallets() {
    if (!$('dynamicWalletsList')) return;
    $('dynamicWalletsList').innerHTML = STATE.dynamicWallets.map((w, i) => `
      <div style="background:var(--surface-2);padding:8px;border-radius:8px;border:1px solid var(--border);display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
        <input type="text" value="${esc(w.name)}" placeholder="نوع المحفظة (فودافون/اتصالات..)" style="flex:1.2;min-width:110px;padding:7px;" onchange="updateDynWallet(${i},'name',this.value)">
        <input type="text" value="${esc(w.number || '')}" placeholder="رقم الخط (01xxxxxxxxx)" style="flex:1.2;min-width:115px;padding:7px;" onchange="updateDynWallet(${i},'number',this.value)">
        <input type="text" inputmode="decimal" value="${w.balance}" placeholder="الرصيد" style="flex:1;min-width:85px;padding:7px;font-weight:700;color:var(--success);" oninput="updateDynWallet(${i},'balance',this.value)" onkeyup="updateDynWallet(${i},'balance',this.value)" onchange="updateDynWallet(${i},'balance',this.value)">
        <button class="btn btn-sm btn-danger" onclick="removeDynamicWallet(${i})">✕</button>
      </div>`).join('');
    recalcDynamicWalletsLive();
  }
  function addDynamicWalletRow() { STATE.dynamicWallets.push({ id: 'W_' + Date.now().toString(36).toUpperCase(), name: '', number: '', balance: 0 }); renderDynamicWallets(); }
  function updateDynWallet(i, f, v) { if (!STATE.dynamicWallets[i]) return; STATE.dynamicWallets[i][f] = f === 'balance' ? numAr(v) : (f === 'number' ? formatPhoneClient(v) : v.trim()); recalcDynamicWalletsLive(); populateDynamicWalletDropdowns(); }
  function removeDynamicWallet(i) { if (!confirm('حذف هذه المحفظة من القائمة؟')) return; STATE.dynamicWallets.splice(i, 1); renderDynamicWallets(); populateDynamicWalletDropdowns(); }
  function recalcDynamicWalletsLive() {
    paintCashTiles();
    const phys = numAr($('cashPhys') ? $('cashPhys').value : 0), ws = STATE.dynamicWallets.reduce((s, w) => s + numAr(w.balance), 0), cw = Number((phys + ws).toFixed(2));
    if ($('dynWalletsOnlySum')) $('dynWalletsOnlySum').innerText = ws.toFixed(2);
    if ($('dynWalletsGrandSum')) $('dynWalletsGrandSum').innerText = cw.toFixed(2);
    if ($('totalInShopNowVal')) $('totalInShopNowVal').innerText = (cw + (STATE.fawryCurrentTotal || 0)).toFixed(2);
  }
  function populateDynamicWalletDropdowns() {
    const opts = [
      { v: 'drawer', l: 'درج المبيعات' }, { v: 'physicalCash', l: 'فلوس الكاش (باليد)' },
      ...STATE.dynamicWallets.map(w => ({ v: `WALLET:${w.id}`, l: `📱 ${w.name || 'محفظة'}${w.number ? ` (${w.number})` : ''} [${w.balance} ج.م]` })),
      { v: 'fawryMachineCash', l: 'فوري - فلوس المكنة' }, { v: 'fawryMainBalance', l: 'فوري - رصيد أساسي' }, { v: 'fawryAirtime', l: 'فوري - رصيد هواء' },
      { v: 'CUSTOM', l: '✍️ أخرى (اكتب يدوي)' }
    ].map(o => `<option value="${esc(o.v)}">${esc(o.l)}</option>`).join('');
    if ($('purPaySrc')) { const keep = $('purPaySrc').value; $('purPaySrc').innerHTML = `<option value="none">بدون خصم من الحسابات (تسجيل فقط)</option>` + opts.replace(/<option value="CUSTOM">[^<]*<\/option>/, '').replace(/<option value="fawry[A-Za-z]*">[^<]*<\/option>/g, ''); if (keep) $('purPaySrc').value = keep; }
    if ($('trFrom')) $('trFrom').innerHTML = opts;
    const supOpts = (STATE.suppliers || []).filter(x => x.remainingDebt > 0).map(x => `<option value="SUPPLIER:${esc(x.id)}">🏢 سداد مورد: ${esc(x.name)} [متبقي ${x.remainingDebt}]</option>`).join('');
    if ($('trTo')) { $('trTo').innerHTML = opts + supOpts; if ($('trTo').options.length > 1) $('trTo').selectedIndex = 1; }
    toggleTrOther();
  }
  function trBalOf_(v) { const B = STATE.cashBal || {}, f = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); if (!v) return null; if (v === 'CUSTOM') return { txt: 'حساب خارجي، مفيش رصيد', n: null }; if (v === 'drawer') return B.drawer == null ? null : { txt: B.drawer, n: Number(B.drawer), lbl: 'رصيد الدرج' }; if (v === 'physicalCash') return B.phys == null ? null : { n: Number(B.phys), lbl: 'رصيد الكاش' }; if (v === 'fawryMachineCash') return B.fm == null ? null : { n: Number(B.fm), lbl: 'رصيد فلوس المكنة' }; if (v === 'fawryMainBalance') return B.fmain == null ? null : { n: Number(B.fmain), lbl: 'رصيد فوري الأساسي' }; if (v === 'fawryAirtime') return B.fair == null ? null : { n: Number(B.fair), lbl: 'رصيد الهواء' }; if (v.indexOf('WALLET:') === 0) { const id = v.slice(7), w = (B.w && B.w[id] != null) ? B.w[id] : ((STATE.dynamicWallets || []).find(x => x.id === id) || {}).balance; return w == null ? null : { n: Number(w), lbl: 'رصيد المحفظة' }; } if (v.indexOf('SUPPLIER:') === 0) { const s = (STATE.suppliers || []).find(x => 'SUPPLIER:' + x.id === v); return s ? { n: Number(s.remainingDebt), lbl: 'المتبقي على المورد', debt: true } : null; } return null; }
  function trShowBal_() { const amt = numAr(($('trAmt') || {}).value || 0); [['trFrom', 'trFromBal', -1], ['trTo', 'trToBal', 1]].forEach(([s, d, sign]) => { const el = $(d); if (!el || !$(s)) return; const r = trBalOf_($(s).value); if (!r) { el.innerHTML = ''; return; } if (r.n == null) { el.innerHTML = '<span style="color:var(--muted);">' + r.txt + '</span>'; return; } const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); let h = r.lbl + ' دلوقتي: <b style="color:var(--gold);">' + f(r.n) + ' ج.م</b>'; if (amt > 0) { const after = r.debt ? r.n - amt : r.n + sign * amt, bad = !r.debt && sign < 0 && after < 0; h += ' | بعد التحويل: <b style="color:' + (bad ? 'var(--danger)' : 'var(--success)') + ';">' + f(after) + ' ج.م</b>' + (bad ? ' ⚠️ الرصيد مش كفاية' : ''); } el.innerHTML = h; }); }
  async function trRefreshBal_() { const r = await runServerQuiet('getCashDashboardData', STATE.password); if (!r || !r.success) return; const w = {}; ((r.wallets && r.wallets.list) || []).forEach(x => { w[x.id] = Number(x.balance); }); STATE.cashBal = { drawer: r.drawerBalance != null ? r.drawerBalance : (STATE.shift || {}).drawerCash, phys: r.wallets.physicalCash, fm: r.fawry.machineCash, fmain: r.fawry.mainBalance, fair: r.fawry.airtime, w: w }; trShowBal_(); }
  async function loadEntries_() { const el = $('edList'); if (!el || !STATE.isMaster) return; if ($('edDate') && !$('edDate').value) { const d = new Date(Date.now() - 86400000 + 2 * 3600000); $('edDate').value = d.toISOString().slice(0, 10); } const r = await runServerQuiet('getRecentEntriesData', STATE.password); if (!r || !r.success) { el.textContent = 'تعذر التحميل'; return; } STATE.edList = r.list; const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); el.innerHTML = r.list.map((m, ix) => '<div style="border-bottom:1px solid #334155;padding:6px 0;display:flex;justify-content:space-between;gap:6px;align-items:center;"><span style="font-size:12px;"><b>' + esc(m.type) + '</b> ' + esc(m.customer) + '<br><small style="color:var(--muted);">' + esc(m.date) + ' | ' + esc(m.wallet) + ' | ' + f(m.amount) + ' ج.م' + (m.rows > 1 ? ' (' + m.rows + ' سطر)' : '') + '</small></span><button class="btn btn-sm btn-gold" onclick="doChangeEntryDate_(' + ix + ')">نقل لليوم ده</button></div>').join('') || 'لا يوجد'; }
  async function doChangeEntryDate_(ix) { const m = (STATE.edList || [])[ix], nd = ($('edDate') || {}).value; if (!m) return; if (!nd) return toast('اختار التاريخ الجديد الأول', true); if (!confirm('نقل القيد (' + m.type + ' ' + m.customer + ' ' + m.amount + ' ج.م) من ' + m.date + ' إلى ' + nd + ' 23:59 ؟\nالمبلغ ما بيتغيرش، والتغيير بيتسجل في سجل الإدارة.')) return; showLoader('جاري نقل التاريخ...'); const r = await runServer('changeEntryDate', m.id, nd, STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return; toast('تم نقل القيد' + ((r.opening && r.opening.length) ? ' | ' + r.opening.join(' ; ') : '')); loadEntries_(); loadCashDashboard(); loadSalesData(true); }
  function toggleTrOther() {
    [['trFrom', 'trFromOther'], ['trTo', 'trToOther']].forEach(([s, i]) => { if ($(s) && $(i)) $(i).style.display = $(s).value === 'CUSTOM' ? 'block' : 'none'; });
    trShowBal_();
  }

  function fawryLive_() {
    const g = id => { const v = Number(String(($(id) || {}).value || '').replace(/[^0-9.\-]/g, '')); return isFinite(v) ? v : 0; };
    const tot = Number((g('fawryCash') + g('fawryAir') + g('fawryMain')).toFixed(2)), exp = Number((g('fawryCap') + (STATE.fawryNet || 0)).toFixed(2)), d = Number((tot - exp).toFixed(2)), b = $('fawryDiffBadge');
    if ($('fawryTypedTotal')) $('fawryTypedTotal').innerText = tot.toFixed(2); if ($('fawryExpectedNow')) $('fawryExpectedNow').innerText = exp.toFixed(2);
    if (b) { b.className = 'badge ' + (Math.abs(d) < 0.05 ? 'badge-ok' : (d > 0 ? 'badge-warn' : 'badge-err')); b.innerText = Math.abs(d) < 0.05 ? 'مطابق ✅' : (d > 0 ? 'زايد ' + d.toFixed(2) + ' ج.م' : 'ناقص ' + Math.abs(d).toFixed(2) + ' ج.م'); }
  }
  async function saveFawryAudit() { if (!nfBusy_('fawry')) return; showLoader('جاري الحفظ...'); try { const r = await runServer('saveFawryAuditData', { fawryCash: numAr($('fawryCash').value), fawryAir: numAr($('fawryAir').value), fawryMain: numAr($('fawryMain').value), fawryCap: numAr($('fawryCap').value) }, STATE.user); hideLoader(); toast(r.message, !r.success); if (r.success) { loadCashDashboard(); vch(r); } } catch (e) { hideLoader(); toast((e && e.message) || 'تعذر الحفظ', true); } finally { nfBusyDone_('fawry'); } }
  async function saveCashTol() { const r = await runServer('saveStoreSettings', { cashTolerance: $('cashTol').value }, STATE.password); toast(r.success ? 'تم حفظ الحد ✅' : r.message, !r.success); if (r.success) renderCashExpected(); }
  function numAr(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; let t = String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 1632)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 1776)).replace(/\u066B|\u060C/g, '.').replace(/\u066C/g, '').replace(/,/g, '.').replace(/\s/g, ''); const n = parseFloat(t); return isFinite(n) ? n : 0; }
  function paintCashTiles() {
    const r = window.__cx, tb = $('cashTilesBox'); if (!r || !tb) return;
    const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }), cm = r.com;
    const pv = $('cashPhys') ? $('cashPhys').value : '', live = ((pv !== '' || window.__physTouched) && Array.isArray(STATE.dynamicWallets) && STATE.dynamicWallets.length > 0);
    const phys = live ? numAr(pv) : r.physical, ws = live ? STATE.dynamicWallets.reduce((a, w) => a + numAr(w.balance), 0) : r.walletsSum;
    const nmI_ = (typeof window.__nmI === 'number') ? window.__nmI : (Number(r.nmIncluded) || 0), nmP_ = ($('nmIncl') && $('nmIncl').checked && $('nmAmt')) ? numAr($('nmAmt').value) : 0, nmA_ = Math.round((nmI_ + nmP_) * 100) / 100, cnt = Math.round((phys + ws + nmA_) * 100) / 100, diff = Math.round((cnt - r.expected.pool) * 100) / 100, tolOk = Math.abs(diff) <= r.tol;
    const tile = (t, v, c3, sub) => '<div class="stat-card"><div class="stat-label">' + t + '</div><div class="stat-val"' + (c3 ? ' style="color:' + c3 + '"' : '') + '>' + v + '</div>' + (sub ? '<div style="font-size:10px;color:var(--muted);margin-top:2px;">' + sub + '</div>' : '') + '</div>';
    const saved = Math.round(r.counted.pool * 100) / 100, dTxt = (diff > 0 ? '+' : '') + f(diff) + ' ج.م' + (tolOk ? ' ✅' : diff > 0 ? ' 🚨 زيادة' : ' 🚨 عجز');
    const row3 = (k, v, c4) => '<div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0;"><span style="color:var(--muted);">' + k + '</span><b' + (c4 ? ' style="color:' + c4 + '"' : '') + '>' + v + '</b></div>';
    const profTile = cm ? '<div class="stat-card" style="grid-column:1/-1;"><div class="stat-label">💰 ربح الشهر (عمولات الكاش) - أدمن فقط</div>' + row3('ربح الشهر', f(cm.earned || 0) + ' ج.م', 'var(--success)') + row3('اللي اتسحب للكاش', f(cm.toCash || 0) + ' ج.م') + row3('المخزّن حاليا', f(cm.balance || 0) + ' ج.م', 'var(--gold)') + '</div>' : '';
    tb.innerHTML = '<div class="grid-4" style="margin-bottom:8px;">' + tile('الإجمالي الحالي (محافظ + كاش' + (nmA_ ? ' + مضمّنة' : '') + ')', f(cnt) + ' ج.م', 'var(--text)', 'محافظ ' + f(ws) + ' + كاش ' + f(phys) + (nmA_ ? ' + مضمّنة ' + f(nmA_) : '') + (nmP_ ? ' (منها ' + f(nmP_) + ' لسه بتتكتب)' : '') + (live && cnt !== saved ? ' | آخر محفوظ: ' + f(saved) : '')) + tile('المتوقع', f(r.expected.pool) + ' ج.م', 'var(--gold)', 'اللي المفروض يكون في المحل دلوقتي (محافظ + كاش)') + tile('الفرق (الحالي − المتوقع)', dTxt, tolOk ? 'var(--success)' : 'var(--danger)') + profTile + '</div>';
  }
  async function renderCashExpected() {
    const box = $('cashExpBox'); if (!box) return; const r = await runServerQuiet('getCashExpectedData', STATE.password); if (!r || !r.success) { box.innerHTML = ''; return; }
    const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }), dc = d => d === 0 ? 'var(--success)' : (d < 0 ? 'var(--danger)' : 'var(--gold)'), dt = d => d === 0 ? 'مظبوط ✅' : (d < 0 ? 'عجز ' + f(-d) : 'زيادة ' + f(d)), dtF = d => d > 0 ? 'أرباح فوري ' + f(d) + ' (تترحّل آخر الشهر للأرباح)' : dt(d);
    const by = Object.keys(r.movement.by).map(k => esc(k) + ': ' + f(r.movement.by[k])).join(' | '), ot = Object.keys(r.movement.other).map(k => esc(k) + ': ' + f(r.movement.other[k])).join(' | ');
    const tolOk = Math.abs(r.diff.pool) <= r.tol, row = (k, v, c2) => '<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:2px 0;"><span style="color:var(--muted);">' + k + '</span><b' + (c2 ? ' style="color:' + c2 + '"' : '') + '>' + v + '</b></div>';
    window.__cx = r; paintCashTiles();
    box.innerHTML = '<div style="border:1px solid #334155;border-radius:10px;padding:8px 10px;">'
      + row('رصيد أول الشهر (كاش+محافظ)', f(r.opening.pool)) + row('رأس المال (مرجع فقط)', f(r.opening.original)) + '<div style="font-size:10px;color:var(--muted);">' + esc(r.opening.src) + '</div>'
      + '<div style="font-size:12px;margin-top:6px;">الفرق المسموح (±ج): <input type="number" id="cashTol" value="' + r.tol + '" style="width:64px;"> <button class="btn btn-sm" onclick="saveCashTol()">حفظ</button></div>'
      + '<details id="cashMovesBox" ontoggle="if(this.open)loadCashMoves()"><summary style="cursor:pointer;color:var(--gold);font-size:13px;margin-top:6px;">📜 سجل الكاش والمحافظ هذا الشهر</summary><div id="cashMovesList" style="font-size:12px;">جاري التحميل...</div></details></div>';
  }
  /* 171: زر «عمولة للكاش وللعمولات مع بعض» — السيرفر addCommissionToCash جاهز (صلاحية cash.commission، ويقبل السالب كقيد عكسي) */
  async function addCommissionToCash_() {
    const amt = numAr(($('comCashAmt') || {}).value), note = String((($('comCashNote') || {}).value) || '').trim();
    if (!amt) return toast('اكتب مبلغ العمولة (تقدر تكتب بالسالب للعكس)', true);
    const cur = (window.__cx && window.__cx.physical != null) ? Number(window.__cx.physical) : null;
    if (!confirm('تسجيل عمولة ' + amt + ' ج في الكاش ولإجمالي عمولات الشهر؟' + (cur != null ? '\nالدرج: ' + cur + ' ← ' + (Math.round((cur + amt) * 100) / 100) + ' ج' : '') + '\n\nمفيش صف جرد — الحركة بتتسجل كإيداع عمولة في سجل الحركات.')) return;
    if (!nfBusy_('comCash')) return;
    showLoader('جاري تسجيل العمولة...');
    try {
      const r = await runServer('addCommissionToCash', amt, note, STATE.user);
      toast((r && r.message) || 'تعذر التسجيل', !(r && r.success));
      if (r && r.success) { if ($('comCashAmt')) $('comCashAmt').value = ''; if ($('comCashNote')) $('comCashNote').value = ''; loadCashDashboard(); try { renderCashExpected(); } catch (e) {} try { vch(r); } catch (e) {} }
    } catch (e) { toast((e && e.message) || 'تعذر التسجيل', true); }
    finally { hideLoader(); nfBusyDone_('comCash'); }
  }
  window.addCommissionToCash = addCommissionToCash_;
  async function addCommissionFromCash() { return addCommissionToCash_(); }
  async function loadCashMoves() { const el = $('cashMovesList'); if (!el) return; const r = await runServerQuiet('getCashLedgerData', STATE.password); if (!r || !r.success) { el.textContent = 'تعذر التحميل'; return; } const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); el.innerHTML = r.list.length ? r.list.map(m => '<div style="border-bottom:1px solid #334155;padding:4px 0;display:flex;justify-content:space-between;gap:6px;"><span><b>' + esc(m.id) + '</b> • ' + esc(m.kind) + '<br><span style="color:var(--muted);">' + esc(m.note) + ' • ' + esc(m.d) + ' ' + esc(m.tm) + '</span></span><b style="color:' + (m.bal ? 'var(--muted)' : (m.amt < 0 ? 'var(--danger)' : 'var(--success)')) + ';white-space:nowrap;">' + (m.bal ? '' : (m.amt > 0 ? '+' : '')) + f(m.amt) + '</b></div>').join('') + (r.total > r.list.length ? '<div style="color:var(--muted);">آخر ' + r.list.length + ' من ' + r.total + '</div>' : '') : 'مفيش حركات'; }
  /* 170: حفظ مباشر للكاش باليد ورأس المال (مفيش صف جرد — التعديل يتسجل في سجل الإدارة) */
  async function saveMainWallet_() {
    try {
      if (!$('cashPhys') || !$('cashCap')) return;
      const ph = numAr($('cashPhys').value), cap = numAr($('cashCap').value);
      const cur = (window.__cx && window.__cx.physical != null) ? Number(window.__cx.physical) : null;
      const curCap = (window.__cx && window.__cx.opening && window.__cx.opening.original != null) ? Number(window.__cx.opening.original) : null;
      const msg = 'حفظ أرقام المحفظة الأساسية؟\nالكاش باليد: ' + (cur != null ? cur + ' ← ' : '') + ph + ' ج\nرأس مال أول الشهر: ' + (curCap != null ? curCap + ' ← ' : '') + cap + ' ج\n\nمفيش صف جرد ومفيش حركة كاش — التعديل بيتسجل في سجل الإدارة.';
      if (!confirm(msg)) return;
      showLoader('جاري حفظ أرقام المحفظة الأساسية...');
      const r = await runServer('saveMainWalletData', { cashPhysical: ph, cashCap: cap });
      hideLoader();
      toast((r && r.message) || 'تعذر الحفظ', !(r && r.success));
      if (r && r.success) { try { if ($('cashCap')) $('cashCap').value = r.cashCap; } catch (e) {} loadCashDashboard(); }
    } catch (e) { hideLoader(); toast('تعذر الحفظ', true); }
  }
  window.saveMainWallet_ = saveMainWallet_;
  async function saveWalletsAudit() { const ph_ = numAr($('cashPhys').value) || 0, ws_ = (STATE.dynamicWallets || []).reduce((a, w) => a + (Number(w.balance) || 0), 0), nm_ = Number(String(($('nmTotalIn') || {}).textContent || '').replace(/[^0-9.]/g, '')) || 0, tot_ = Math.round((ph_ + ws_ + nm_) * 100) / 100, sig_ = ph_ + '|' + (STATE.dynamicWallets || []).map(w => (w.number || w.name) + ':' + w.balance).join(',') + '|' + nm_; if (STATE.lastAuditSig === sig_ && Date.now() - (STATE.lastAuditAt || 0) < 180000) return toast('الجرد ده اتثبت بنفس الأرقام من لحظات. مش هتثبته تاني', true); if (!confirm('تثبيت جرد الكاش والمحافظ؟\nكاش باليد: ' + ph_ + '\nالمحافظ: ' + Math.round(ws_ * 100) / 100 + (nm_ ? '\nفلوس مكتوبة مضمّنة (بتتحسب): ' + nm_ : '') + '\nالمعدود الإجمالي: ' + tot_)) return; STATE.lastAuditSig = sig_; STATE.lastAuditAt = Date.now(); if (!nfBusy_('audit')) return; showLoader('جاري تثبيت جرد الكاش والمحافظ...'); try { const r = await runServer('saveWalletsAuditData', { cashPhysical: numAr($('cashPhys').value), cashCap: numAr($('cashCap').value), walletsList: STATE.dynamicWallets, base: STATE.cashBase }, STATE.user); hideLoader(); toast(r.message, !r.success); if (r.success) { loadCashDashboard(); vch(r); } else { STATE.lastAuditSig = ''; STATE.lastAuditAt = 0; if (r.stale) loadCashDashboard(); } } catch (e) { hideLoader(); STATE.lastAuditSig = ''; STATE.lastAuditAt = 0; toast((e && e.message) || 'تعذر حفظ الجرد — جرّب تاني', true); } finally { nfBusyDone_('audit'); } }
  async function doTransferFunds() { try {
    const pick = (s, i) => { const v = $(s).value; return v === 'CUSTOM' ? 'CUSTOM:' + ($(i).value || '').trim() : v; };
    const fromAcc = pick('trFrom', 'trFromOther'), toAcc = pick('trTo', 'trToOther');
    if (!fromAcc || !toAcc) return toast('اختار «من» و«إلى» الأول', true);
    if (fromAcc === toAcc) return toast('مش ينفع تحوّل لنفس الحساب', true);
    const trAmt_ = numAr($('trAmt').value); if (!(trAmt_ > 0)) return toast('اكتب مبلغ أكبر من صفر', true);
    if (!confirm('تحويل ' + trAmt_ + ' ج؟\nمن: ' + fromAcc + '\nإلى: ' + toAcc + ($('trDesc').value ? '\nالبيان: ' + $('trDesc').value : ''))) return;
    if (!nfBusy_('transfer')) return;
    if (fromAcc === 'CUSTOM:' || toAcc === 'CUSTOM:') return toast('اكتب اسم الحساب اليدوي', true);
    if (toAcc.indexOf('SUPPLIER:') === 0) {
      if (!(fromAcc === 'drawer' || fromAcc === 'physicalCash' || fromAcc.indexOf('WALLET:') === 0)) return toast('سداد المورد يتم من الدرج أو الكاش أو محفظة فقط', true);
      showLoader('جاري سداد المورد...'); const rs = await runServer('paySupplierDebtData', toAcc.slice(9), trAmt_, fromAcc, $('trDesc').value || 'تحويل لسداد مورد', STATE.user); hideLoader(); toast(rs.message, !rs.success);
      if (rs.success) { STATE.suppliers = null; loadCashDashboard(); loadSalesData(true); if (typeof vch === 'function') vch(rs); } return;
    }
    showLoader('جاري التحويل...'); const r = await runServer('transferCashFunds', { fromAcc: fromAcc, toAcc: toAcc, amount: trAmt_, desc: $('trDesc').value }, STATE.user, STATE.password); hideLoader(); toast(r.message, !r.success); if (r.success) { loadCashDashboard(); loadSalesData(true); vch(r); setTimeout(trRefreshBal_, 1500); } } catch (e) { toast((e && e.message) || 'تعذر التحويل', true); } finally { nfBusyDone_('transfer'); } }
  async function addCommission() { const amt_ = numAr($('comAddAmt').value); if (!amt_) return toast('اكتب مبلغ العمولة', true); if (!confirm('تسجيل عمولة ' + amt_ + ' ج في حصالة العمولات؟')) return; if (!nfBusy_('comAdd')) return; showLoader('جاري الإيداع...'); try { const r = await runServer('addCashCommission', amt_, $('comAddNote').value, STATE.user); hideLoader(); toast(r.message, !r.success); if (r.success) { $('comAddAmt').value = ''; loadCashDashboard(); vch(r); } } catch (e) { hideLoader(); toast((e && e.message) || 'تعذر الإيداع', true); } finally { nfBusyDone_('comAdd'); } }
  async function withdrawCommission() { const amt_ = numAr($('comWithAmt').value); if (!amt_) return toast('اكتب مبلغ الصرف', true); if (!confirm('صرف ' + amt_ + ' ج من العمولات إلى: ' + ($('comWithDest').value === 'expenses' ? 'مصاريف المحل' : 'فلوس الكاش') + '؟')) return; if (!nfBusy_('comWith')) return; showLoader('جاري الصرف...'); try { const r = await runServer('withdrawCashCommission', amt_, $('comWithDest').value, '', STATE.user, STATE.password); hideLoader(); toast(r.message, !r.success); if (r.success) { $('comWithAmt').value = ''; loadCashDashboard(); vch(r); } } catch (e) { hideLoader(); toast((e && e.message) || 'تعذر الصرف', true); } finally { nfBusyDone_('comWith'); } }

  async function loadCustomers(pre) { const r = pre || await runServer('getAllCustomers'); if (r.success) { STATE.customers = r.customers || []; renderCustomersTable(); } }
  function renderCustomersTable() {
    const q = ($('custSearch').value || '').toLowerCase().trim();
    const list = STATE.customers.filter(c => custOk_(c, q)); const cs = ($('custSort') || {}).value; if (cs) list.sort((a, b) => cs === 'asc' ? (a.points - b.points) : (b.points - a.points));
    $('customersTableBody').innerHTML = list.map(c => {
      const fp = formatPhoneClient(c.phone);
      return `<tr><td style="cursor:pointer;color:var(--gold);font-weight:700;" onclick="openCustomer360('${jsAttr(fp)}','${jsAttr(c.name)}')">👤 ${esc(c.name)}</td><td>${esc(fp)}</td><td>${esc(c.type)}</td><td><span class="badge ${c.points < 0 ? 'badge-err' : 'badge-ok'}">${c.points} نقطة</span></td><td><div class="clamp">${esc(c.notes)}</div></td><td class="flex-gap"><button class="btn btn-sm btn-primary" onclick="openCustomer360('${jsAttr(fp)}','${jsAttr(c.name)}')">ملف العميل</button><button class="btn btn-sm" onclick="openCustomerModal('${jsAttr(fp)}')">تعديل</button>${STATE.isMaster ? `<button class="btn btn-sm btn-danger" onclick="deleteCustomerRecord('${jsAttr(fp)}')">حذف</button>` : ''}</td></tr>`;
    }).join('');
  }


  async function loadCust360Archive(fp) {
    const box = document.getElementById('c360ArchBox'), cb = document.getElementById('c360Arch'); if (!box) return;
    if (!cb.checked) { box.innerHTML = ''; return; }
    box.innerHTML = '<div style="font-size:12px;color:var(--muted);">جاري فتح الأرشيف...</div>';
    const r = await runServer('getCustomerArchiveData', fp), a = (r && r.archive) || [];
    if (!r || !r.success) { box.innerHTML = '<div style="color:var(--danger);font-size:12px;">' + esc((r && r.message) || 'تعذر فتح الأرشيف') + '</div>'; return; }
    box.innerHTML = a.length ? '<div style="font-weight:700;font-size:13px;margin:10px 0 8px;color:var(--gold);">مشتريات من الأرشيف (' + a.length + '):</div><div style="max-height:240px;overflow-y:auto;">' + a.map(o => '<div style="background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;display:flex;justify-content:space-between;gap:6px;"><span>' + esc(o.item) + '<div style="font-size:11px;color:var(--muted);">' + esc(o.date) + '</div></span><b style="color:var(--success);">' + o.amount + ' ج.م</b></div>').join('') + '</div>' : '<div style="font-size:12px;color:var(--muted);">لا توجد مشتريات قديمة</div>';
  }
  async function openCustomer360(ph, name, ro) {
    showLoader('جاري فتح ملف العميل...'); const res = await runServer('getCustomerProfileData', ph, name); hideLoader();
    if (!res.success) return toast(res.message, true);
    const c = res.customer, fp = formatPhoneClient(c.phone); STATE._profileInvoices = res.invoices || {};
    const html = (res.purchases || []).map(p => `
      <div style="background:var(--surface-2);padding:10px;border-radius:8px;margin-bottom:8px;border-right:3px solid ${p.isReturned ? 'var(--danger)' : 'var(--success)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;"><b>${esc(p.itemName)}</b><span style="font-weight:700;color:${p.isReturned ? 'var(--danger)' : 'var(--success)'};">${p.price} ج.م ${p.isReturned ? '(مرتجع)' : ''}</span></div>
        <div style="font-size:11px;color:var(--muted);margin:4px 0;">فاتورة: ${esc(p.invoiceId)} • ${esc(p.date)} ${esc(p.time)}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-top:6px;">
          <span class="badge ${p.warrantyBadge === 'active' ? 'badge-ok' : (p.warrantyBadge === 'expired' ? 'badge-err' : 'badge-warn')}">${esc(p.warrantyStatus)}</span>
          <div class="flex-gap"><button class="btn btn-sm btn-success" onclick="openProfileInvoicePng('${jsAttr(p.invoiceId)}')">📲 فاتورة PNG واتساب</button>${!p.isReturned ? `<button class="btn btn-sm btn-danger" onclick="refundFromProfile(${p.rowIndex},'${jsAttr(fp)}','${jsAttr(c.name)}')">مرتجع ↩️</button>` : ''}</div>
        </div>
      </div>`).join('') || '<p style="color:var(--muted);font-size:13px;">لا توجد مشتريات مسجلة لهذا العميل بعد.</p>';
    openModal(`👤 ملف العميل: ${c.name}`, `
      <div style="background:var(--bg);padding:10px;border-radius:8px;margin-bottom:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div><b>الهاتف:</b> ${esc(fp)}</div><div><b>النقاط:</b> <span style="color:${c.points < 0 ? 'var(--danger)' : 'var(--gold)'};font-weight:700;">${c.points}</span></div><div><b>إجمالي المشتريات:</b> <span style="color:var(--success);font-weight:700;">${(res.totalSpent + (res.archive || []).reduce((t, x) => t + (x.amount || 0), 0)).toFixed(2)} ج.م</span></div>
        <div><b>عدد الفواتير:</b> <span style="color:var(--gold);font-weight:700;">${Number(res.invoiceCount || Object.keys(res.invoices || {}).length || 0)}</span></div><div><b>آخر زيارة:</b> ${esc(res.lastVisit || "—")}</div>
        ${(Number(res.debt) > 0) ? `<div style="width:100%;margin-top:6px;color:var(--danger);font-weight:700;">⚠️ عليه: ${Number(res.debt).toFixed(2)} ج على الحساب</div>` : ''}
      </div>
      ${c.notes ? `<div style="background:rgba(245,158,11,.1);padding:8px 10px;border-radius:8px;font-size:12px;margin-bottom:12px;color:var(--gold);">📝 ملاحظات: ${esc(c.notes)}</div>` : ''}
      <div style="margin-bottom:12px;"><div style="font-weight:700;font-size:13px;color:var(--gold);">🗒️ ملاحظات داخلية عن العميل (للمحل بس)</div><div id="c360Notes"></div><div class="flex-gap" style="margin-top:6px;"><input type="text" id="c360NoteNew" placeholder="ملاحظة عن تعامل أو ذوق أو تنبيه..." style="flex:1;"><button class="btn btn-sm btn-gold" onclick="addCustNote360('${jsAttr(fp)}','${jsAttr(c.name)}')">+ إضافة</button></div></div>
      <div class="flex-gap" style="margin-bottom:12px;"><button class="btn btn-sm btn-primary" onclick="openCustomerModal('${jsAttr(fp)}')">✏️ تعديل البيانات والنقاط</button>${STATE.isMaster ? `<button class="btn btn-sm btn-danger" onclick="deleteCustomerRecord('${jsAttr(fp)}')">🗑️ حذف العميل</button>` : ''}</div>
      <div id="c360Cpn"></div>
      <div style="font-weight:700;font-size:13px;margin-bottom:8px;color:var(--gold);">سجل المشتريات وحالة الضمان (${res.purchases.length}):</div>
      <div style="max-height:340px;overflow-y:auto;">${html}</div><div style="margin-top:10px;"><label style="font-size:13px;cursor:pointer;"><input type="checkbox" id="c360Arch" class="incArchCb" ${STATE.incArch === true ? 'checked' : ''} onchange="setIncArch(this.checked);loadCust360Archive('${jsAttr(fp)}')"> 🗄️ تضمين الأرشيف القديم</label><div id="c360ArchBox"></div></div>`);
      c360CpnLoad_(fp);
      setTimeout(() => { if (ro) { try { document.querySelectorAll('.modal-body button, .modal button, #modalBody button').forEach(b => { const oc = b.getAttribute('onclick') || ''; if (/refundFromProfile|openCustomerModal|deleteCustomerRecord/.test(oc)) b.style.display = 'none'; }); const ni = $('c360NoteNew'); if (ni && ni.parentElement) ni.parentElement.style.display = 'none'; } catch (e) {} } if (STATE.incArch === true) loadCust360Archive(fp); renderCustNotes_('c360Notes', fp, c.name); }, 60);
  }
  async function c360CpnLoad_(fp) {
    const b = $('c360Cpn'); if (!b) return; const r = await runServerQuiet('getCustomerCouponsAllData', fp, STATE.password); const l = (r && r.list) || []; if (!l.length) { b.innerHTML = ''; return; }
    b.innerHTML = '<div style="font-weight:700;font-size:13px;margin-bottom:6px;color:var(--gold);">🎁 كوبونات العميل (' + l.length + '):</div>' + l.map(c => '<div style="background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;border-right:3px solid ' + (c.ok ? 'var(--success)' : 'var(--muted)') + ';display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;"><span><b>' + esc(c.code) + '</b> • ' + (c.gift ? '🎁 هدية: ' + esc(c.gift.name) + (c.gift.qty > 1 ? ' ×' + c.gift.qty : '') : c.amt > 0 ? c.amt + ' ج' : c.pct + '%' + (c.cap > 0 ? ' (حتى ' + c.cap + ' ج)' : '')) + (c.expiry ? ' • لحد ' + esc(String(c.expiry).slice(0, 10)) : '') + (c.tag ? '<div style="font-size:11px;color:var(--muted);">' + esc(c.tag) + '</div>' : '') + '</span><span class="badge ' + (c.ok ? 'badge-ok' : 'badge-warn') + '">' + esc(c.state) + '</span></div>').join('') + '<div style="margin-bottom:10px;"></div>';
  }
  async function renderCustNotes_(boxId, ph, name) {
    const box = $(boxId); if (!box) return; const fp = formatPhoneClient(ph);
    if (!fp || fp.replace(/\D/g, '').length < 10) { box.innerHTML = ''; return; }
    const r = await runServerQuiet('listCustNotesData', fp, STATE.password); if (!r || !r.success) return;
    STATE.cnotes = STATE.cnotes || {}; (r.notes || []).forEach(n => { STATE.cnotes[n.id] = n; });
    box.innerHTML = (r.notes || []).map(n => `<div style="background:rgba(245,158,11,.1);padding:6px 8px;border-radius:6px;margin-top:4px;font-size:12px;"><div>📝 ${esc(n.text)}</div><div style="font-size:10px;color:var(--muted);display:flex;justify-content:space-between;gap:6px;"><span>${esc(n.by)} • ${esc(n.date)}${n.edited ? ' • معدّلة' : ''}</span><span>${n.delPending ? '⏳ طلب حذف عند المدير' : `<a href="#" onclick="editCustNote('${jsAttr(n.id)}','${jsAttr(boxId)}','${jsAttr(fp)}');return false;">✏️ تعديل</a> &nbsp; <a href="#" onclick="delCustNote('${jsAttr(n.id)}','${jsAttr(boxId)}','${jsAttr(fp)}');return false;">🗑️ طلب حذف</a>`}</span></div></div>`).join('');
  }
  async function editCustNote(id, boxId, fp) { const n = (STATE.cnotes || {})[id]; const t = prompt('تعديل الملاحظة', n ? n.text : ''); if (t === null) return; const r = await runServer('editCustNoteData', id, t, STATE.password); toast(r.message, !r.success); renderCustNotes_(boxId, fp); }
  async function delCustNote(id, boxId, fp) { if (!confirm('هيتبعت طلب حذف للمدير. الملاحظة مش هتتمسح قبل موافقته. متأكد؟')) return; const r = await runServer('requestDelCustNoteData', id, STATE.password); toast(r.message, !r.success); renderCustNotes_(boxId, fp); }
  async function addCustNote360(fp, name) { const el = $('c360NoteNew'); const v = (el.value || '').trim(); if (!v) return toast('اكتب الملاحظة', true); const r = await runServer('addCustNoteData', fp, name, v, STATE.password); toast(r.message, !r.success); if (r.success) { el.value = ''; renderCustNotes_('c360Notes', fp); } }
  function openProfileInvoicePng(id) { const inv = STATE._profileInvoices?.[id]; if (!inv) return toast('بيانات الفاتورة غير متاحة', true); showThermalPngModal(inv, inv.items); }
  async function refundFromProfile(idx, ph, name) { if (!confirm('تأكيد إرجاع هذا الصنف وتعديل نقاط العميل ورصيد الدرج؟')) return; if (!nfBusy_('refund')) return; showLoader('جاري تسجيل المرتجع...'); try { const r = await runServer('refundSale', idx, STATE.password); STATE._invCache = {}; hideLoader(); toast(r.message, !r.success); if (r.success) { STATE.allSalesCache = null; loadProducts(); loadSalesData(true); loadCustomers(); openCustomer360(ph, name); vch(r); } } catch (e) { hideLoader(); toast((e && e.message) || 'تعذر تسجيل المرتجع', true); } finally { nfBusyDone_('refund'); } }

  function openCustomerModal(ph = '') {
    const fp = formatPhoneClient(ph), c = STATE.customers.find(x => formatPhoneClient(x.phone) === fp) || {};
    openModal(ph ? `تعديل العميل (${c.name})` : '+ تسجيل عميل جديد', `
      <div class="form-row"><label>اسم العميل</label><input type="text" id="cmName" value="${esc(c.name || '')}"></div>
      <div class="form-row"><label>رقم الهاتف (01xxxxxxxxx)</label><input type="text" id="cmPhone" value="${fp !== '-' ? esc(fp) : ''}" ${ph ? 'disabled' : ''}></div>
      <div class="form-row"><label>رصيد النقاط (يمكن إدخال قيمة سالبة للمديونية)</label><input type="number" step="0.5" id="cmPts" value="${c.points || 0}"></div>
      <div class="form-row"><label>طلب خاص (يُضاف للنواقص)</label><input type="text" id="cmReq" placeholder="اختياري"></div>
      <div class="form-row"><label>ملاحظات</label><input type="text" id="cmNotes" value="${esc(c.notes || '')}"></div>
      <button class="btn btn-gold w-100" onclick="saveCustomerForm()">حفظ البيانات</button>`);
  }
  async function saveCustomerForm() { const a = [formatPhoneClient($('cmPhone').value), $('cmName').value, $('cmNotes').value, $('cmPts').value, STATE.password, $('cmReq').value, STATE.user, 'عميل مباشر']; closeModal(); bgSave('العميل', 'saveCustomer', a, { retry: true, ok: () => loadCustomers() }); }
  async function deleteCustomerRecord(ph) { if (!confirm('هل أنت متأكد من حذف هذا العميل نهائياً؟')) return; showLoader('جاري الحذف...'); const r = await runServer('deleteCustomer', ph, STATE.password); hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadCustomers(); } }

  async function loadSuppliers(pre) {
    const res = pre || await runServer('getSuppliersData'); if (!res || !res.success) return;
    STATE.suppliers = res.suppliers || []; renderSuppliersTable();
  }
  function renderSuppliersTable() {
    const ss = ($('supSort') || {}).value, ord = STATE.suppliers.map((s, i) => i);
    if (ss) ord.sort((a, b) => ss === 'asc' ? (STATE.suppliers[a].remainingDebt - STATE.suppliers[b].remainingDebt) : (STATE.suppliers[b].remainingDebt - STATE.suppliers[a].remainingDebt));
    $('suppliersTableBody').innerHTML = ord.map(i => { const s = STATE.suppliers[i]; return `<tr><td><b>${esc(s.name)}</b></td><td>${esc(formatPhoneClient(s.phone))}</td><td>${s.totalDebt}</td><td style="color:var(--success);">${s.totalPaid}</td><td style="color:var(--danger);font-weight:700;">${s.remainingDebt}</td><td><div class="flex-gap"><button class="btn btn-sm btn-success" onclick="openPaySupplierModal(${i})">سداد</button><button class="btn btn-sm btn-gold" onclick="openAdjustSupplierModal(${i})">➕ تسوية</button><button class="btn btn-sm" onclick="openSupplierStatement(${i})">📄 كشف</button><button class="btn btn-sm" onclick="openEditSupplierModal(${i})">✏️ تعديل</button></div></td></tr>`; }).join('');
  }
  function suggestSuppliers(inpId, listId) {
    const q = ($(inpId).value || '').toLowerCase().trim(), box = $(listId); if (!q) { box.style.display = 'none'; return; }
    const m = STATE.suppliers.filter(s => s.name.toLowerCase().includes(q)); if (!m.length) { box.style.display = 'none'; return; }
    box.innerHTML = m.map(s => `<div class="ac-item" onclick="$('${inpId}').value='${jsAttr(s.name)}';$('${listId}').style.display='none';"><b>${esc(s.name)}</b><small>متبقي: ${s.remainingDebt}</small></div>`).join(''); box.style.display = 'block';
  }
  function openSupplierModal() { openModal('+ إضافة مورد', '<div class="form-row"><label>اسم المورد</label><input type="text" id="supName"></div><div class="form-row"><label>الهاتف (01xxxxxxxxx)</label><input type="text" id="supPhone"></div><div class="form-row"><label>مديونية افتتاحية</label><input type="number" id="supDebt" value="0"></div><div class="form-row"><label>ملاحظات</label><input type="text" id="supNotes"></div><button class="btn btn-gold w-100" onclick="saveSupplierForm()">حفظ</button>'); }
  async function saveSupplierForm() { const a = ['', $('supName').value, formatPhoneClient($('supPhone').value), $('supDebt').value, $('supNotes').value, STATE.password]; closeModal(); bgSave('المورد', 'saveSupplierData', a, { ok: () => loadSuppliers() }); }
  function openEditSupplierModal(idx) {
    const s = STATE.suppliers[idx]; if (!s) return;
    openModal('تعديل المورد: ' + s.name, '<div class="form-row"><label>الاسم (لا يتغير)</label><input type="text" value="' + esc(s.name) + '" disabled></div><div class="form-row"><label>الهاتف</label><input type="text" id="edSupPhone" value="' + esc(s.phone === '-' ? '' : formatPhoneClient(s.phone)) + '"></div><div class="form-row"><label>المتبقي للمورد (ج.م)</label><input type="number" id="edSupRem" value="' + s.remainingDebt + '"></div><div class="form-row"><label>ملاحظات</label><input type="text" id="edSupNotes" value="' + esc(s.notes || '') + '"></div><div class="form-row"><label>سبب التعديل (إجباري)</label><input type="text" id="edSupWhy"></div><div style="font-size:.8em;opacity:.8;margin:6px 0;">كل تعديل يتسجل في السجل بالقيمة القديمة والجديدة، ولا يمس الدرج أو المحافظ.</div><button class="btn btn-gold w-100" onclick="confirmEditSupplier(\'' + jsAttr(s.id) + '\')">حفظ التعديل</button>');
  }
  async function confirmEditSupplier(id) {
    showLoader('جاري الحفظ...'); const r = await runServer('editSupplierData', id, formatPhoneClient($('edSupPhone').value), $('edSupNotes').value, $('edSupRem').value, $('edSupWhy').value); hideLoader(); toast(r.message, !r.success);
    if (r.success) { closeModal(); loadSuppliers(); if (r.id) openVoucher(r.id); }
  }
  async function loadFreeItems() {
    $('freeItemsBox').innerHTML = 'جاري التحميل...'; const r = await runServer('getFreeItemsData', STATE.password);
    if (!r.success) { $('freeItemsBox').innerHTML = esc(r.message || 'تعذر التحميل'); return; }
    STATE.freeItems = r.items || []; STATE.freeLog = r.log || []; renderFreeItems(); loadSkuGroups();
  }
  function renderFreeItems() {
    const q = ($('frSearch').value || '').toLowerCase().trim(), nc = $('frNoCost').checked, L = STATE.freeItems || [];
    const rows = L.map((o, i) => ({ o: o, i: i })).filter(x => (!q || x.o.name.toLowerCase().includes(q)) && (!nc || (x.o.effCost === null && !x.o.link)));
    const n = v => Number(v).toLocaleString('en-US');
    const body = rows.map(x => { const o = x.o, i = x.i;
      const lk = o.link ? `<div style="font-size:12px;color:var(--gold);">🔗 مرتبط بـ: ${esc(o.linkLabel)} <button class="btn btn-sm" onclick="unlinkFreeItem(${i})">فك الربط</button></div>` : (o.sug || []).map((s, j) => `<div style="font-size:12px;margin-top:3px;">يشبه: <b>${esc(s.label)}</b> <button class="btn btn-sm btn-gold" onclick="linkFreeItem(${i},${j})">🔗 ربط التكلفة</button></div>`).join('');
      const inp = o.link ? `<span style="opacity:.8;">${o._pend ? '⏳' : ((o.effCost == null || isNaN(Number(o.effCost))) ? 'بدون تكلفة' : n(o.effCost) + ' (من الصنف المربوط)')}</span>` : `<input type="number" id="frc${i}" value="${o.ownCost === null ? '' : o.ownCost}" style="width:90px;"> <button class="btn btn-sm btn-success" onclick="saveFreeCost(${i})">حفظ</button>`;
      const skuC = `<td style="white-space:nowrap;"><input type="text" id="frs${i}" value="${esc(fmtSku(o.sku || ''))}" placeholder="12-001" style="width:80px;"> <button class="btn btn-sm" onclick="saveFreeSku(${i})">💾</button></td>`;
      return `<tr><td><b>${esc(o.name)}</b>${o.variants.length > 1 ? '<div style="font-size:11px;opacity:.7;">' + esc(o.variants.join(' / ')) + '</div>' : ''}${lk}</td>${skuC}<td>${o.count}</td><td>${n(o.revenue)}</td><td>${inp}</td></tr>`; }).join('');
    const lg = (STATE.freeLog || []).map(l => `<div style="font-size:11px;opacity:.8;">${esc(l[0])} | ${esc(l[1])} | ${esc(l[2])} | ${esc(l[3])} | ${esc(l[4])} ← ${esc(l[5])} ${esc(l[6])}</div>`).join('');
    $('freeItemsBox').innerHTML = `<div class="table-wrap"><table><thead><tr><th>الصنف الحر</th><th>SKU</th><th>مرات البيع</th><th>المبيعات</th><th>تكلفة الوحدة</th></tr></thead><tbody>${body || '<tr><td colspan="5">لا توجد أصناف</td></tr>'}</tbody></table></div><div style="margin-top:8px;font-weight:700;font-size:12px;">آخر العمليات:</div>${lg}`;
  }
  function fmtSku(x) { x = String(x || ''); return /^\d{5}$/.test(x) ? x.slice(0, 2) + '-' + x.slice(2) : x; }
  async function saveFreeSku(i) { const o = STATE.freeItems[i], v = $('frs' + i).value; if (!v) return toast('اكتب الـ SKU', true); const prev = o.sku; o.sku = String(v).replace(/\D/g, ''); const b = $('frs' + i); b.defaultValue = b.value; bgSave('SKU', 'setFreeSkuData', [o.key, v], { retry: true, ok: frQuiet_, fail: () => { o.sku = prev; renderFreeKeep(); frQuiet_(); } }); }
  async function assignFreeSkus() { if (!confirm('توليد SKU للأصناف الحرة اللي ملهاش كود؟ الأكواد الموجودة مش هتتغير.')) return; bgSave('توليد SKU', 'assignFreeSkusData', [], { ok: () => { frQuiet_(); loadSkuGroups(); } }); }
  async function changeSku(old) { const v = prompt('SKU جديد (5 أرقام، مثال 12-001):', fmtSku(old)); if (!v || v === fmtSku(old)) return; showLoader('جاري الحفظ...'); const r = await runServer('changeProductSkuData', old, v); hideLoader(); toast(r.message, !r.success); if (r.success && typeof loadProducts === 'function') loadProducts(); }
  async function loadSkuGroups() { const b = $('skuGroupsBox'); if (!b) return; const r = await runServer('getSkuGroupsData'); if (!r.success) { b.innerHTML = esc(r.message || ''); return; } b.innerHTML = '<table><thead><tr><th>كود</th><th>الكلمة</th><th>عدد الأصناف</th>' + (STATE.isMaster ? '<th></th>' : '') + '</tr></thead><tbody>' + r.groups.map((g, i) => '<tr><td><b>' + esc(g.code) + '</b></td><td>' + (STATE.isMaster ? '<input type="text" id="sgw' + i + '" value="' + esc(g.words) + '" style="width:120px;">' : esc(g.words)) + '</td><td>' + g.count + '</td>' + (STATE.isMaster ? '<td><button class="btn btn-sm" onclick="saveSkuGroup(\'' + g.code + '\',' + i + ')">💾</button></td>' : '') + '</tr>').join('') + '</tbody></table>' + (STATE.isMaster ? '<div style="margin-top:6px;"><input type="text" id="sgNewC" placeholder="كود 2 رقم" style="width:80px;"> <input type="text" id="sgNewW" placeholder="الكلمة" style="width:120px;"> <button class="btn btn-sm btn-gold" onclick="saveSkuGroup(\'\',-1)">➕ مجموعة</button></div>' : ''); }
  async function saveSkuGroup(code, i) { const c = i < 0 ? $('sgNewC').value : code, w = i < 0 ? $('sgNewW').value : $('sgw' + i).value; bgSave('كود المجموعة', 'saveSkuGroupData', [c, w, ''], { ok: loadSkuGroups, fail: loadSkuGroups }); }
  async function saveFreeCost(i) { const o = STATE.freeItems[i], v = $('frc' + i).value; if (v === '') return toast('اكتب التكلفة', true); const prev = o.ownCost; o.ownCost = Number(v); const b = $('frc' + i); b.defaultValue = b.value; STATE.profStale = true; bgSave('التكلفة', 'saveFreeItemCostData', [o.key, v], { retry: true, ok: frQuiet_, fail: () => { o.ownCost = prev; renderFreeKeep(); frQuiet_(); } }); }
  async function linkFreeItem(i, j) { const o = STATE.freeItems[i], s = o.sug[j]; if (!confirm('ربط تكلفة [' + o.name + '] مع [' + s.label + '] ؟ (الاسمين هيستخدموا نفس التكلفة في الربح فقط، ولا يتغير أي شيء آخر. يمكن فك الربط)')) return; const pl = o.linkLabel, pk = o.link; o.link = s.ref; o.linkLabel = s.label; o._pend = true; STATE.profStale = true; renderFreeKeep(); bgSave('الربط', 'linkFreeItemData', [o.key, s.ref], { retry: true, ok: frQuiet_, fail: () => { o.link = pk; o.linkLabel = pl; o._pend = false; renderFreeKeep(); frQuiet_(); } }); }
  async function unlinkFreeItem(i) { const o = STATE.freeItems[i], pl = o.linkLabel, pk = o.link; o.link = ''; o.linkLabel = ''; STATE.profStale = true; renderFreeKeep(); bgSave('فك الربط', 'unlinkFreeItemData', [o.key], { retry: true, ok: frQuiet_, fail: () => { o.link = pk; o.linkLabel = pl; renderFreeKeep(); frQuiet_(); } }); }
  const PERM_OPTS = ['نعم', 'لا', 'بتأكيد'], PAGE_OPTS = ['كامل', 'عرض فقط', 'لا'];
  async function loadEmp() {
    const [lk, mp] = await Promise.all([runServer('getEmpLookupData', STATE.password), runServer('getMyPermsData', STATE.password)]);
    if (!lk.success) { toast(lk.message || 'تعذر التحميل', true); return; }
    STATE.empLk = lk; const pm = (mp && mp.perms) || {};
    const lab = v => v === 'نعم' ? '✅ مسموح' : v === 'بتأكيد' ? '⏳ بتأكيد المدير' : '⛔ غير مسموح';
    [['Inv', 'purchases.invoice'], ['Gds', 'employee.goods_self'], ['Abs', 'employee.absence']].forEach(p => { const v = STATE.isMaster ? 'نعم' : (pm[p[1]] || 'لا'); $('empPerm' + p[0]).innerText = lab(v); $('empCard' + p[0]).style.display = v === 'لا' ? 'none' : ''; });
    $('empSup').innerHTML = '<option value="">على حساب المحل (بدون مورد)</option>' + lk.suppliers.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    $('empGCode').innerHTML = lk.products.map(p => `<option value="${esc(p.code)}">${esc(p.name)} (متاح ${p.stock}) - ${p.retail} ج.م</option>`).join('');
    $('empAEmp').innerHTML = lk.employees.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join(''); empAbsPreview();
    if (!$('empInvRows').children.length) addEmpInvRow();
  }
  function addEmpInvRow() {
    const lk = STATE.empLk || { products: [] }, d = document.createElement('div'); d.className = 'empInvRow'; d.style.cssText = 'border:1px solid var(--border);border-radius:8px;padding:8px;margin:6px 0;';
    d.innerHTML = `<select class="eiCode" onchange="this.parentNode.querySelector('.eiNew').style.display=this.value?'none':'block'"><option value="">➕ صنف جديد</option>${lk.products.map(p => `<option value="${esc(p.code)}">${esc(p.name)} (متاح ${p.stock})</option>`).join('')}</select>
      <div class="eiNew"><input type="text" class="eiName" placeholder="اسم الصنف الجديد"><input type="number" class="eiRetail" placeholder="سعر البيع"></div>
      <input type="number" class="eiQty" min="1" value="1" placeholder="الكمية"><input type="number" class="eiBuy" placeholder="سعر الشراء من الفاتورة (للقطعة)"><button class="btn btn-sm btn-danger" onclick="this.parentNode.remove()">حذف السطر</button>`;
    $('empInvRows').appendChild(d);
  }
  async function submitEmpInvoice() {
    const lk = STATE.empLk || { products: [] }, items = [];
    document.querySelectorAll('#empInvRows .empInvRow').forEach(r => { const code = r.querySelector('.eiCode').value, p = lk.products.find(x => x.code === code); items.push({ code: code, name: p ? p.name : r.querySelector('.eiName').value, category: p ? p.category : 'عام', qty: r.querySelector('.eiQty').value, buyPrice: r.querySelector('.eiBuy').value, retailPrice: r.querySelector('.eiRetail').value }); });
    showLoader('جاري التسجيل...'); const r = await runServer('empPurchaseData', { supplierName: $('empSup').value, notes: $('empInvNote').value, items: items }, STATE.password); hideLoader(); toast(r.message, !r.success);
    if (r.success) { $('empInvRows').innerHTML = ''; $('empInvNote').value = ''; loadEmp(); }
  }
  async function submitEmpGoods() { showLoader('جاري التسجيل...'); const r = await runServer('empGoodsData', $('empGCode').value, $('empGQty').value, $('empGNote').value, STATE.password); hideLoader(); toast(r.message, !r.success); if (r.success) loadEmp(); }
  async function empAbsPreview() { const el = $('empAbsPrev'); if (!el || !$('empAEmp').value) return; const r = await runServer('empAbsencePreviewData', $('empAEmp').value, $('empADays').value, STATE.password); el.textContent = r && r.success ? `اليومية ${r.dayRate} ج.م (الراتب ${r.salary} ÷ ${r.workDays} يوم) | خصم ${$('empADays').value || 0} يوم = ${r.amount} ج.م` : (r && r.message ? r.message : ''); }
  async function restoreWithKey() { const k = $('rsKey').value; closeModal(); showLoader('جاري استرجاع البيانات...'); const r = await runServer('restoreSmartBackup', STATE.pendingRestore, STATE.password, k); hideLoader(); toast(r.message, !r.success); if (r.success) { STATE.pendingRestore = null; loadInitialData(); } }
  const SMART_ICON = { points: '🎁', idle: '💤', low: '📦', pending: '⏳', drawer: '💰' };
  const AC_SRC = { cmName: 'cust', purSupplierInput: 'sup', supName: 'sup', prCat: 'cat', custItemCat: 'cat', purItemCat: 'cat', custItemName: 'item', purItemName: 'item', shItem: 'item', salGoodsName: 'item', shCust: 'cust', owPayee: 'sup', lkName: 'item', invSearch: 'item', custSearch: 'cust', frSearch: 'item', qSearch: 'item', lkQ: 'item', rgQ: 'item', salesFilterInput: 'ci', archSearch: 'ci' };
  const AC_HIST = ['dmgReason', 'shiftCloseNotes', 'empANote', 'empGNote', 'empInvNote', 'empName', 'expName', 'posNotes', 'purNotes', 'salNote', 'shNotes', 'trDesc', 'cmNotes', 'supNotes', 'comAddNote', 'edSupWhy', 'owNote', 'fxName', 'posCustNote', 'c360NoteNew', 'cmReq', 'adjSupNotes', 'paySupNotes', 'edSupNotes', 'ofTxt'];
  function acList_(id) {
    const k = AC_SRC[id]; let a = [];
    if (k === 'cust') a = (STATE.customers || []).map(x => x.name || x.customerName || '');
    else if (k === 'sup') a = (STATE.suppliers || []).map(x => x.name || '');
    else if (k === 'cat') a = (STATE.products || []).map(x => x.category);
    else if (k === 'item') a = (STATE.products || []).map(x => x.name);
    else if (k === 'ci') a = (STATE.customers || []).map(x => x.name || x.customerName || '').concat((STATE.products || []).map(x => x.name));
    else { try { a = JSON.parse(localStorage.getItem('ac_' + id) || '[]'); } catch (_) { a = []; } }
    return [...new Set(a.map(x => String(x || '').trim()).filter(Boolean))].slice(0, 400);
  }
  document.addEventListener('focusin', e => {
    const t = e.target; if (!t || t.tagName !== 'INPUT' || !t.id || (t.closest && t.closest('.ac-wrap')) || /suggest/i.test(t.getAttribute('oninput') || '') || !(t.id in AC_SRC || AC_HIST.indexOf(t.id) >= 0) || (t.dataset.acOn && !(AC_SRC[t.id] && document.getElementById('dl_' + t.id) && (document.getElementById('dl_' + t.id).innerHTML = acList_(t.id).map(v => '<option value="' + esc(v) + '">').join(''), false)))) return;
    const dl = document.createElement('datalist'); dl.id = 'dl_' + t.id; dl.innerHTML = acList_(t.id).map(v => '<option value="' + esc(v) + '">').join(''); document.body.appendChild(dl); t.setAttribute('list', dl.id); t.setAttribute('autocomplete', 'off'); t.dataset.acOn = '1';
    t.addEventListener('change', () => { if (AC_HIST.indexOf(t.id) < 0) return; const v = t.value.trim(); if (!v) return; let a = []; try { a = JSON.parse(localStorage.getItem('ac_' + t.id) || '[]'); } catch (_) {} a = [v, ...a.filter(x => x !== v)].slice(0, 12); localStorage.setItem('ac_' + t.id, JSON.stringify(a)); });
  });
  async function loadSellersReport(per) { const el = $('sellersBox'); if (!el || !STATE.isMaster) return; per = per || el.dataset.per || 'month'; el.dataset.per = per; const r = await runServerQuiet('getSellersReport', per, STATE.password); if (!r || !r.success) { el.innerHTML = ''; return; } window.SELLERS_USERS = r.users || []; const lbl = { today: 'النهاردة', month: 'الشهر ده', all: 'الكل' }; const tabs = ['today', 'month', 'all'].map(k => '<button class="btn btn-sm' + (k === r.period ? ' btn-gold' : '') + '" onclick="loadSellersReport(\'' + k + '\')">' + lbl[k] + '</button>').join(' '); const sl = r.sellers.map(s => '<details style="background:var(--bg);border:1px solid #334155;border-radius:10px;padding:8px 10px;margin-bottom:6px;"><summary style="cursor:pointer;display:flex;justify-content:space-between;"><b>' + esc(s.name) + '</b><b style="color:var(--gold);">' + s.qty + ' قطعة</b></summary>' + s.items.map(it => '<div style="display:flex;justify-content:space-between;font-size:13px;padding:3px 0;"><span>' + esc(it.name) + '</span><b>' + it.qty + '</b></div>').join('') + '</details>').join('') || '<div style="color:var(--muted);">مفيش مبيعات في الفترة دي</div>'; const iv = r.invoices.map(v => '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px;"><span style="flex:1;">' + esc(v.date) + ' ' + esc(v.time) + ' | ' + esc(v.id) + ' | ' + v.qty + ' قطعة<br><small style="color:var(--muted);">' + v.names.map(esc).join('، ') + '</small></span><b>' + esc(v.seller) + '</b><button class="btn btn-sm" onclick="openChangeSeller(\'' + jsAttr(v.id) + '\',\'' + jsAttr(v.seller) + '\')">تغيير البائع</button></div>').join(''); el.innerHTML = '<div style="font-weight:700;margin-bottom:6px;">👥 مبيعات كل موظف - أدمن فقط</div><div class="flex-gap" style="margin-bottom:8px;">' + tabs + '</div>' + sl + '<details style="margin-top:8px;"><summary style="cursor:pointer;">🧾 فواتير الفترة (لتغيير البائع)</summary>' + iv + '</details>'; }
  function openChangeSeller(id, cur) { const opts = (window.SELLERS_USERS || []).map(u => '<option value="' + esc(u) + '"' + (u === cur ? ' selected' : '') + '>' + esc(u) + '</option>').join(''); openModal('تغيير البائع - ' + esc(id), '<div style="margin-bottom:8px;">البائع الحالي: <b>' + esc(cur) + '</b></div><div class="form-row"><label>البائع الجديد</label><select id="newSellerSel">' + opts + '</select></div><div style="font-size:12px;opacity:.75;margin-bottom:8px;">بيتغير اسم البائع بس. المبالغ والمخزون والنقاط مش بتتغير، وبيتسجل في سجل الإدارة (البائع القديم والجديد ومين غيّر).</div><button class="btn btn-gold w-100" onclick="doChangeSeller(\'' + jsAttr(id) + '\')">حفظ</button>'); }
  async function doChangeSeller(id) { const ns = ($('newSellerSel') || {}).value; if (!ns) return; const r = await runServer('changeSaleSeller', id, ns, STATE.password); if (srvFail_(r, 'خطأ')) return; toast('تم تغيير البائع'); closeModal(); loadSellersReport(); }
  var MYSALES_EXTRAS = [];
  /* ===== كشف الراتب الموحّد: مبيعات + حافز + خصومات بالأسباب + الصافي ===== */
  const PAY_LBL = { percent: 'نسبة من المبيعات', per_sale: 'مبلغ لكل فاتورة', monthly: 'مبلغ شهري ثابت' };
  const LATE_LBL = { off: 'بدون خصم', hour: 'أجر ساعة × ساعات التأخير', block: 'مبلغ لكل فترة تأخير', minute: 'مبلغ لكل دقيقة' };
  async function openPaySlip(month) {
    showLoader('جاري تجهيز الكشف...');
    const r = await runServer('getMyPayrollData', month || '');
    hideLoader();
    if (srvFail_(r, 'تعذر تحميل الكشف')) return;
    if (r.none) return nfScreenOpen('payslip', '💰 كشف راتبي', '<div style="padding:8px;line-height:1.9;">مفيش بيانات راتب لحسابك.</div>');
    const n = v => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const inc = r.incType === 'percent' ? (r.incValue + '% من المبيعات') : r.incType === 'per_sale' ? (n(r.incValue) + ' ج لكل فاتورة (' + r.invoiceCount + ' فاتورة)') : 'مبلغ شهري ثابت';
    const late = r.lateMode === 'hour' ? ('أجر ساعة ' + n(r.hourlyRate) + ' ج × ' + (r.lateMin / 60).toFixed(2) + ' ساعة') : r.lateMode === 'block' ? ('فترات تأخير') : ('دقائق × معدل');
    const deds = (r.manual || []).map(m => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:3px 0;border-bottom:1px solid var(--border);"><span>${esc(m.reason || 'خصم')} <small style="opacity:.6">${esc(m.date)}</small></span><b style="color:var(--danger);"><span dir="ltr">− ${n(m.amount)}</span></b></div>`).join('') || '<div style="font-size:12px;opacity:.6;">مفيش خصومات يدوية</div>';
    nfScreenOpen('payslip', '💰 كشف راتبي — ' + esc(r.name) + ' (' + esc(r.month) + ')',
      `<div style="font-size:13px;line-height:1.9;">
        <div style="background:var(--surface-2);padding:9px;border-radius:8px;margin-bottom:8px;">
          <b>المبيعات:</b> ${n(r.sales)} ج · <b>${r.invoiceCount}</b> فاتورة · حضور <b>${r.presentDays}</b> يوم
        </div>
        <div><b style="color:var(--gold);">الحافز</b> <small style="opacity:.7">(${esc(PAY_LBL[r.incType] || '')})</small></div>
        <div style="display:flex;justify-content:space-between;"><span>${esc(inc)}</span><b style="color:var(--success);"><span dir="ltr">+ ${n(r.incentive)}</span></b></div>
        <div style="margin-top:8px;"><b style="color:var(--gold);">الخصومات</b></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0;border-bottom:1px solid var(--border);"><span>غياب ${r.absences} يوم × ${n(r.daily)}</span><b style="color:var(--danger);"><span dir="ltr">− ${n(r.absenceDed)}</span></b></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0;border-bottom:1px solid var(--border);"><span>تأخير ${r.lateMin} دقيقة <small style="opacity:.6">(${esc(late)})</small></span><b style="color:var(--danger);"><span dir="ltr">− ${n(r.lateDed)}</span></b></div>
        ${deds}
        <div style="margin-top:8px;"><b style="color:var(--gold);">الراتب</b></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;"><span>الأساسي (${n(r.salary)} ÷ ${r.workDays} يوم)</span><b>${n(r.salary)}</b></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;"><span>سلف / بضاعة / مدفوع سابقاً</span><b style="color:var(--danger);"><span dir="ltr">− ${n((r.advances || 0) + (r.goods || 0) + (r.paid || 0))}</span></b></div>
        <div style="margin-top:8px;background:var(--surface-2);padding:10px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:12px;opacity:.8;">الصافي المستحق</span><b style="color:var(--gold);font-size:20px;">${n(r.net)} ج</b></div>
        ${Number(r.salary || 0) <= 0 ? '<div style="margin-top:8px;background:rgba(245,158,11,.10);border:1px solid rgba(245,158,11,.45);border-radius:8px;padding:8px;font-size:11.5px;line-height:1.7;">راتبك مش متسجل في الشيت — كلّم المدير يحدده، وبعدها الحساب هيظهر كامل.</div>' : ''}
        <div style="font-size:11px;opacity:.65;margin-top:6px;">الإجمالي قبل السلف: ${n(r.gross)} ج · كل الأرقام من سجلات الحضور والفواتير</div>
      </div>`);
  }
  window.openPaySlip = openPaySlip;

  /* ===== إعداد الحوافز والخصومات (للمدير) ===== */
  async function openPayrollSettings() {
    showLoader('...'); const r = await runServer('getPayrollSettingsData'); hideLoader();
    if (srvFail_(r, 'تعذر تحميل الإعدادات')) return;
    const s = r.settings || {}, emps = r.employees || [];
    const opt = (v, cur, lbl) => `<option value="${v}"${String(cur) === v ? ' selected' : ''}>${lbl}</option>`;
    const empRows = emps.map(e => `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:8px;margin-bottom:7px;">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:700;"><span>${esc(e.name)}</span><span style="opacity:.65;font-weight:400;font-size:10.5px;">راتب ${Number(e.salary || 0).toLocaleString('en-US')} · ${e.workDays || 0} يوم</span></div>
      <div class="flex-gap" style="margin-top:6px;align-items:center;">
        <select id="pinc_${esc(e.name)}" style="flex:1;font-size:11.5px;padding:6px;">${opt('', e.incType, 'زي العام')}${opt('percent', e.incType, 'نسبة %')}${opt('per_sale', e.incType, 'مبلغ/فاتورة')}${opt('monthly', e.incType, 'شهري')}</select>
        <input type="number" id="pinv_${esc(e.name)}" value="${esc(e.incValue)}" placeholder="—" style="width:70px;font-size:11.5px;padding:6px;">
        <button class="btn btn-sm btn-gold" onclick="saveEmpPayroll('${jsAttr(e.name)}')">حفظ</button>
      </div></div>`).join('') || '<div style="font-size:12px;opacity:.7;">مفيش موظفين</div>';
    nfScreenOpen('payroll', '⚙️ الحوافز والخصومات',
      `<div class="form-row"><label>نوع الحافز العام</label><select id="psType">${opt('percent', s.incentiveType, 'نسبة من المبيعات')}${opt('per_sale', s.incentiveType, 'مبلغ ثابت لكل فاتورة')}${opt('monthly', s.incentiveType, 'مبلغ شهري ثابت')}</select></div>
       <div class="form-row"><label>قيمة الحافز (٪ أو جنيه)</label><input type="number" id="psRate" value="${esc(s.incentiveRate)}"></div>
       <div class="form-row"><label>خصم التأخير</label><select id="psLate">${opt('hour', s.lateDeductMode, 'أجر ساعة × ساعات التأخير')}${opt('block', s.lateDeductMode, 'مبلغ لكل فترة تأخير')}${opt('minute', s.lateDeductMode, 'مبلغ لكل دقيقة')}${opt('off', s.lateDeductMode, 'بدون خصم تأخير')}</select></div>
       <div class="flex-gap form-row"><div style="flex:1;"><label>مدة الفترة (دقيقة)</label><input type="number" id="psBlk" value="${esc(s.lateDeductBlockMin)}"></div>
       <div style="flex:1;"><label>المبلغ لكل فترة</label><input type="number" id="psPer" value="${esc(s.lateDeductPerBlock)}"></div></div>
       <div class="flex-gap form-row"><div style="flex:1;"><label>سماحية التأخير (دقيقة)</label><input type="number" id="psGrace" value="${esc(s.graceMin)}"></div>
       <div style="flex:1;"><label>أيام العمل في الشهر</label><input type="number" id="psDays" value="${esc(s.workDaysPerMonth)}"></div></div>
       <div style="font-size:11px;opacity:.75;margin:6px 0 10px;line-height:1.7;">مثال: راتب 5000 و26 يوم = أجر الساعة 24.04 ج، وكل 15 دقيقة تأخير = 6.01 ج</div>
       <button class="btn btn-gold w-100" onclick="savePayrollSettings()">حفظ الإعداد العام</button>
       <h4 style="margin-top:14px;">تخصيص لموظف (اختياري)</h4>
       <div>${empRows}</div>`);
  }
  window.openPayrollSettings = openPayrollSettings;
  async function savePayrollSettings() {
    const patch = { incentiveType: $('psType').value, incentiveRate: $('psRate').value, lateDeductMode: $('psLate').value, lateDeductBlockMin: $('psBlk').value, lateDeductPerBlock: $('psPer').value, graceMin: $('psGrace').value, workDaysPerMonth: $('psDays').value };
    showLoader('...'); const r = await runServer('savePayrollSettingsData', patch); hideLoader();
    toast((r && r.message) || 'اتحفظ', !(r && r.success));
    if (r && r.success) openPayrollSettings();
  }
  window.savePayrollSettings = savePayrollSettings;
  async function saveEmpPayroll(name) {
    const patch = { incType: ($('pinc_' + name) || {}).value || '', incValue: ($('pinv_' + name) || {}).value || '' };
    showLoader('...'); const r = await runServer('saveEmpPayrollData', name, patch); hideLoader();
    toast((r && r.message) || 'اتحفظ', !(r && r.success));
  }
  window.saveEmpPayroll = saveEmpPayroll;

  async function openMySales(per) { per = per || 'today'; const r = await runServer('getMySalesData', per, '', STATE.password); if (srvFail_(r, 'خطأ')) return; const lbl = { today: 'النهاردة', month: 'الشهر ده', all: 'الكل' }; const tabs = ['today', 'month', 'all'].map(k => '<button class="btn btn-sm' + (k === r.period ? ' btn-gold' : '') + '" onclick="openMySales(\'' + k + '\')">' + lbl[k] + '</button>').join(' '); const rows = r.items.map(it => '<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 4px;border-bottom:1px solid var(--border);font-size:15px;"><span>' + esc(it.name) + '</span><b style="color:var(--gold);">' + it.qty + '</b></div>').join('') || '<div style="text-align:center;color:var(--muted);padding:14px;">مفيش مبيعات مسجلة باسمك في الفترة دي</div>'; let extra = ''; MYSALES_EXTRAS.forEach(f => { try { extra += f(r) || ''; } catch (e) {} }); openModal('📈 مبيعاتي - ' + esc(r.user), '<div class="flex-gap" style="margin-bottom:8px;">' + tabs + '</div><div style="font-size:15px;margin-bottom:8px;">إجمالي القطع: <b style="color:var(--gold);">' + r.totalQty + '</b> | عدد الأصناف: <b>' + r.kinds + '</b></div>' + rows + extra + '<div style="font-size:11px;opacity:.7;margin-top:6px;">بتظهر مبيعاتك أنت بس. المرتجع مش محسوب.</div>'); }
  function openQuick() {
    let el = $('quickPos'); if (!el) { el = document.createElement('div'); el.id = 'quickPos'; el.style.cssText = 'position:fixed;inset:0;z-index:800;background:var(--bg,#0b1220);overflow:auto;padding:10px;'; document.body.appendChild(el); }
    el.style.display = 'block'; if (!$('posGuestCheck').checked) { $('posGuestCheck').checked = true; toggleGuestFields(); }
    el.innerHTML = `<div style="max-width:560px;margin:auto;"><div style="display:flex;gap:6px;margin-bottom:8px;"><button class="btn btn-sm" onclick="closeQuick()">✖ رجوع</button><button class="btn btn-sm btn-gold" onclick="openProductModal()">+ صنف جديد</button><button class="btn btn-sm" onclick="clearCart();quickRender()">تفريغ</button></div><input type="text" id="qSearch" placeholder="ابحث بالاسم أو الكود..." oninput="quickRender()" style="width:100%;font-size:18px;padding:12px;"><div id="qRes"></div><div id="qCart" style="margin-top:10px;"></div><div id="qTot" style="font-size:26px;color:var(--gold);margin:10px 0;text-align:center;"></div><button class="btn btn-success w-100" style="font-size:20px;padding:14px;" onclick="quickPay()">✅ إتمام البيع (كاش)</button></div>`;
    quickRender(); setTimeout(() => $('qSearch') && $('qSearch').focus(), 100);
  }
  function closeQuick() { const el = $('quickPos'); if (el) el.style.display = 'none'; renderCart(); }
  function quickRender() {
    const q = (($('qSearch') || {}).value || '').toLowerCase().trim(), r = $('qRes'); if (!r) return;
    const list = q ? STATE.products.filter(p => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)).slice(0, 8) : [];
    r.innerHTML = list.map(p => `<div onclick="quickAdd('${jsAttr(p.code)}')" style="display:flex;justify-content:space-between;padding:12px;border:1px solid var(--border);border-radius:8px;margin-top:6px;font-size:16px;${p.stock <= 0 ? 'opacity:.4;' : ''}"><span>${esc(p.name)} <small style="color:var(--muted);">#${esc(p.code)}</small></span><b>${p.retailPrice} ج</b></div>`).join('');
    $('qCart').innerHTML = STATE.cart.map((it, i) => `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px;border-bottom:1px solid var(--border);font-size:16px;"><span style="flex:1;">${esc(it.name)}</span><span><button class="btn btn-sm" onclick="quickQty(${i},-1)">−</button> <b>${it.qty}</b> <button class="btn btn-sm" onclick="quickQty(${i},1)">+</button></span><span style="width:70px;text-align:left;">${Math.max(0, it.price - (it.discount || 0)) * it.qty}</span></div>`).join('') || '<div style="text-align:center;color:var(--muted);">السلة فاضية</div>';
    renderCart(); $('qTot').innerText = 'الإجمالي ' + $('cartNetTotal').innerText;
  }
  function quickAdd(code) { addToCart(code); $('qSearch').value = ''; quickRender(); }
  function quickQty(i, d) { const it = STATE.cart[i]; if (!it) return; const n = it.qty + d; if (n < 1) STATE.cart.splice(i, 1); else updateCartItem(i, 'qty', n); quickRender(); }
  async function quickPay() { if (!STATE.cart.length) return toast('السلة فارغة!', true); await submitInvoice(); if (!STATE.cart.length) { const el = $('quickPos'); if (el) { el.style.display = 'none'; } } else quickRender(); }
  function smartSideRender() {
    let el = $('smartSide'); if (!el) { el = document.createElement('div'); el.id = 'smartSide'; el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:900;max-width:280px;font-size:12px;'; document.body.appendChild(el); }
    const items = [], h = STATE.custHint, open = localStorage.getItem('smartSideOpen') !== '0';
    if (!STATE.user || (!items.length && !h)) { el.style.display = 'none'; return; } el.style.display = '';
    const n = items.length + (h ? 1 : 0);
    if (!open) { el.innerHTML = `<div class="shift-pill" style="cursor:pointer;" onclick="smartSideToggle()">💡 ${n}</div>`; return; }
    let body = '';
    if (h) { body += `<div style="border-bottom:1px solid var(--border);padding-bottom:6px;margin-bottom:6px;"><b>👤 ${h.firstTime ? 'عميل أول مرة' : 'بيشتري عادة'}</b> <span>${esc(h.tier || '')} • ${h.pts ?? 0} نقطة</span>${(h.coupons || []).map(k => `<div><button class="btn btn-sm btn-gold" style="margin-top:4px;" onclick="applyPct(${k.pct},'${esc(k.code)}')">🎟️ كوبون ${k.pct}%</button></div>`).join('')}${h.offerAmount > 0 && STATE.cart.reduce((t, it) => t + (it.price > 0 ? it.price * it.qty : 0), 0) >= h.offerAmount ? `<div><button class="btn btn-sm" style="margin-top:4px;" onclick="applyPct(${h.offerPct},'')">عرض الفاتورة ${h.offerPct}%</button></div>` : ''}${h.items.map(x => `<div>${esc(x.name)} ×${x.n}</div>`).join('')}${h.firstTime && h.discountPct > 0 ? `<button class="btn btn-sm btn-gold" style="margin-top:4px;" onclick="applyFirstDiscount()">خصم ${h.discountPct}% (مش تحت حد العرض)</button>` : ''}</div>`; }
    body += items.slice(0, 5).map(x => `<div style="padding:2px 0;">${SMART_ICON[x.type] || '•'} ${esc(x.title)}${x.wa ? ` <a href="${esc(x.wa)}" target="_blank" rel="noopener">📲</a>` : ''}</div>`).join('');
    el.innerHTML = `<div style="background:var(--card,#111827);border:1px solid var(--gold,#f59e0b);border-radius:10px;padding:8px;box-shadow:0 4px 16px #0008;"><div style="display:flex;justify-content:space-between;margin-bottom:4px;"><b>💡 اقتراحات</b><span><a href="#" onclick="openSmartPanel();return false;">الكل</a> | <a href="#" onclick="smartSideToggle();return false;">تصغير</a></span></div>${body}</div>`;
  }
  function smartSideToggle() { localStorage.setItem('smartSideOpen', localStorage.getItem('smartSideOpen') === '0' ? '1' : '0'); smartSideRender(); }
  let _hintT = null;
  /* ===== 133: بند «عميل جديد» دايماً في نتائج البحث + تحذير مش منع ===== */
  window.nfNewCust = function (q) {
    var s_ = String(q || '').trim();
    try { STATE.custSel = false; STATE.selectedCustPoints = 0; } catch (e) {}
    try { custClearAll_(); } catch (e) {}
    var f_ = $('posCustFields'); if (f_) f_.style.display = 'flex';
    ['posCustSug2', 'posCustSuggestions'].forEach(function (id) { var b = $(id); if (b) { b.style.display = 'none'; b.innerHTML = ''; } });
    var dg_ = s_.replace(/\D/g, ''), numOnly_ = /^[\d\s+\-]+$/.test(s_);
    if ($('posCustQ')) $('posCustQ').value = s_;
    if (numOnly_ && dg_.length >= 9) {
      if ($('posCustPhone')) $('posCustPhone').value = formatPhoneClient(s_);
      if ($('posCustName')) $('posCustName').value = '';
      toast('عميل جديد — اكتب اسمه');
      setTimeout(function () { var n_ = $('posCustName'); if (n_) { try { n_.focus(); } catch (e) {} } }, 40);
    } else {
      if ($('posCustName')) $('posCustName').value = s_;
      if ($('posCustPhone')) $('posCustPhone').value = '';
      toast('عميل جديد — اكتب رقمه');
      setTimeout(function () { var p_ = $('posCustPhone'); if (p_) { try { p_.focus(); } catch (e) {} } }, 40);
    }
  };
  (function () {
    var _origSug = window.suggestPosCustomers;
    if (typeof _origSug !== 'function') return;
    window.suggestPosCustomers = function (src, bid) {
      var r_; try { r_ = _origSug.apply(this, arguments); } catch (e) { return; }
      try {
        var q_ = String(typeof src === 'string' ? src : ((($('posCustSearch') || {}).value) || '')).trim();
        if (nrmAr_(q_).length < 2) return r_;
        var phSet_ = formatPhoneClient(String(((($('posCustPhone') || {}).value) || '')).trim()).replace(/\D/g, '');
        if (phSet_.length >= 10) return r_;   /* عميل متسجل بالفعل — مفيش بند عميل جديد */
        var box_ = $(bid || 'posCustSuggestions'); if (!box_) return r_;
        var same_ = (typeof custMatch_ === 'function' ? custMatch_(q_, 8) : []) || [];
        if (!same_.length) box_.innerHTML = '';
        var exact_ = same_.filter(function (c) { return nrmAr_(c.name) === nrmAr_(q_); });
        var html_ = '';
        if (same_.length) {
          var c0_ = (exact_[0] || same_[0]);
          html_ += '<div style="padding:8px 12px;font-size:12px;background:rgba(245,158,11,.14);border-radius:6px;margin:4px 0;line-height:1.7;">⚠️ فيه عميل بنفس الاسم — ده هو ولا عميل جديد؟</div>';
          html_ += '<div class="ac-item" onclick="selectSuggestedCustomer(\'' + jsAttr(formatPhoneClient(c0_.phone)) + '\',\'' + jsAttr(c0_.name) + '\',' + (Number(c0_.points) || 0) + ')"><div><b>✅ ده هو</b><br><small style="color:var(--muted);">' + esc(c0_.name) + ' — ' + esc(formatPhoneClient(c0_.phone)) + '</small></div></div>';
        }
        html_ += '<div class="ac-item" style="border-top:1px solid var(--border);" onclick="nfNewCust(\'' + jsAttr(q_) + '\')"><div><b>➕ عميل جديد (مش تخمين)</b><br><small style="color:var(--muted);">يتسجل بالاسم' + (same_.length ? ' ده' : ' اللي كتبته') + ' ورقمه</small></div></div>';
        box_.innerHTML = String(box_.innerHTML || '') + html_;
        box_.style.display = 'block';
      } catch (e) {}
      return r_;
    };
  })();

  /* ===== 132: تفريغ بيانات العميل فورًا + ملاحظة عميل بدون بيع ===== */
  function custShown_() {
    try {
      if (STATE.custHint) return true;
      var c = $('posCustCard'), f = $('posCustFile'), n = $('posCustNotes');
      if (c && String(c.innerHTML || '').trim()) return true;
      if (f && String(f.innerHTML || '').trim()) return true;
      if (n && String(n.innerHTML || '').trim()) return true;
    } catch (e) {}
    return false;
  }
  function custClearAll_() {
    try { STATE.custHint = null; STATE.custSel = false; } catch (e) {}
    ['posCustCard', 'posCustFile', 'posCustNotes', 'posCustSug2', 'posCustPtsHint', 'posCustArch'].forEach(function (id) {
      try { var e = $(id); if (e) e.innerHTML = ''; } catch (x) {}
    });
    try { var sg = $('posCustSug2'); if (sg) sg.style.display = 'none'; } catch (x) {}
    try { cpnSugLoad_(''); } catch (x) {}
    try { smartSideRender(); } catch (x) {}
    try { tbTick(); } catch (x) {}
  }
  window.nfCustClear = function () {
    try { var q = $('posCustQ'); if (q) q.value = ''; } catch (e) {}
    try { var p = $('posCustPhone'); if (p) p.value = ''; } catch (e) {}
    try { var n = $('posCustName'); if (n) n.value = ''; } catch (e) {}
    try { var f = $('posCustFields'); if (f) f.style.display = 'none'; } catch (e) {}
    try { clearTimeout(_hintT); } catch (e) {}
    custClearAll_();
  };
  window.nfCustNoteSave = async function () {
    var el = $('posCustNote');
    var txt = String((el && el.value) || '').trim();
    var ph = formatPhoneClient(String((($('posCustPhone') || {}).value) || '').trim());
    var nm = String((($('posCustName') || {}).value) || '').trim();
    if (!ph || ph.replace(/\D/g, '').length < 10) return toast('اختار العميل الأول', true);
    if (!txt) return toast('اكتب الملاحظة الأول', true);
    if (window.__nfLastNote === ph + '|' + txt) return toast('الملاحظة دي اتحفظت بالفعل ✅');
    showLoader('جاري حفظ الملاحظة...');
    var r = await runServer('addCustNoteData', ph, nm, txt, STATE.password);
    hideLoader();
    if (!r || !r.success) return toast((r && r.message) || 'تعذر حفظ الملاحظة', true);
    window.__nfLastNote = ph + '|' + txt;   /* الخانة تفضل زي ما هي — الحفظ مش بيمسحها */
    toast('الملاحظة اتحفظت ✅');
    try { renderCustNotes_('posCustNotes', ph, nm); } catch (e) {}
  };

  function custQInput(v) {
    const q = String(v || '').trim(), isNum = /^[\d\s+\-]+$/.test(q), dg = q.replace(/\D/g, ''); STATE.custSel = false; const fl = $('posCustFields');
    /* 132: أي تغيير في الخانة = بيانات العميل القديم تختفي فورًا */
    try {
      var prevPh_ = formatPhoneClient(String((($('posCustPhone') || {}).value) || '').trim()).replace(/\D/g, '');
      var newPh_ = isNum ? dg : '';
      if (custShown_() && (newPh_ !== prevPh_ || !q)) custClearAll_();
    } catch (e) {}
    if (!q) { $('posCustPhone').value = ''; $('posCustName').value = ''; if (fl) fl.style.display = 'none'; const bx = $('posCustSug2'); if (bx) { bx.style.display = 'none'; bx.innerHTML = ''; } custClearAll_(); custHintSoon(); return; }
    if (isNum) {
      $('posCustPhone').value = dg.length >= 10 ? formatPhoneClient(q) : ''; if (fl) fl.style.display = 'none';
      const ex = dg.length >= 11 ? custMatch_(q, 3).filter(c => formatPhoneClient(c.phone).replace(/\D/g, '') === formatPhoneClient(q).replace(/\D/g, '')) : [];
      if (ex.length === 1) { selectSuggestedCustomer(ex[0].phone, ex[0].name, ex[0].points); return; }
      suggestPosCustomersFrom(q, 'posCustSug2'); custHintSoon();
      if (dg.length >= 11) { setTimeout(() => { if ($('posCustQ').value.trim() === q && !STATE.custSel && !custMatch_(q, 1).length) { if (fl) fl.style.display = 'flex'; $('posCustPhone').value = formatPhoneClient(q); const nm = $('posCustName'); if (nm && !nm.value.trim()) nm.focus(); } }, 900); }
    } else {
      $('posCustName').value = q; $('posCustPhone').value = ''; suggestPosCustomersFrom(q, 'posCustSug2');
      setTimeout(() => { if ($('posCustQ').value.trim() === q && !STATE.custSel && nrmAr_(q).length >= 3 && !custMatch_(q, 1).length) { if (fl) fl.style.display = 'flex'; const bx = $('posCustSug2'); if (bx) { bx.style.display = 'none'; bx.innerHTML = ''; } } }, 700);
    }
  }
  function custPhoneIn_() {
    const ph = formatPhoneClient($('posCustPhone').value.trim()), dg = ph.replace(/\D/g, '');
    try { if (custShown_()) custClearAll_(); } catch (e) {}
    if (dg.length >= 11) { const ex = custMatch_(ph, 3).filter(c => formatPhoneClient(c.phone).replace(/\D/g, '') === dg); if (ex.length === 1) { selectSuggestedCustomer(ex[0].phone, ex[0].name, ex[0].points); return; } }
    custHintSoon();
  }
  function custAfterHint_(ph) {
    const h = STATE.custHint; if (!h || formatPhoneClient($('posCustPhone').value.trim()) !== ph) return;
    if (h.typedAlias && h.primary && h.primary !== ph) { const c = (STATE.customers || []).find(x => formatPhoneClient(x.phone) === formatPhoneClient(h.primary)); $('posCustPhone').value = h.primary; if (c) { $('posCustName').value = c.name; if ($('posCustQ')) $('posCustQ').value = c.name + ' (' + h.primary + ')'; } else if ($('posCustQ')) $('posCustQ').value = h.primary; STATE.custSel = true; if ($('posCustFields')) $('posCustFields').style.display = 'none'; toast('الرقم ده رقم تاني للعميل، فتحت ملفه الأساسي (' + h.primary + ')'); custHintSoon(); return; }
    if (h.known) { STATE.custSel = true; if ($('posCustFields')) $('posCustFields').style.display = 'none'; try { const nf = $('posCustName'); if (nf && !nf.value.trim()) { const c = (STATE.customers || []).find(x => formatPhoneClient(x.phone) === ph); if (c) { nf.value = c.name; if ($('posCustQ') && document.activeElement !== $('posCustQ')) $('posCustQ').value = c.name + ' (' + ph + ')'; } } } catch (e) {} }
    custCardLoad_(ph);
  }
  async function custMergeUi_() {
    const p = formatPhoneClient($('posCustPhone').value.trim()); if (!p) return toast('اختار العميل الأساسي الأول', true);
    const a0 = prompt('اكتب الرقم التاني اللي هيتربط بالعميل ده (' + p + ')'); if (!a0) return; const a = formatPhoneClient(a0.trim());
    const pv = await runServer('custMergePreviewData', p, a, STATE.password); if (!pv || !pv.success) return toast((pv && pv.message) || 'تعذر المعاينة', true);
    const msg = 'ربط ' + pv.alias.phone + (pv.alias.name ? ' (' + pv.alias.name + ')' : ' (مفيش ملف ليه)') + ' بـ ' + pv.primary.phone + ' (' + pv.primary.name + ')\n\nنقاط: ' + pv.primary.pts + ' + ' + pv.alias.pts + ' = ' + pv.afterPts + '\nمشتريات: ' + pv.primary.spent + ' + ' + pv.alias.spent + ' = ' + pv.afterSpent + '\nكوبونات هتتنقل: ' + pv.coupons + '\nفواتير الرقم التاني: ' + pv.invoices + ' (بتفضل زي ما هي)\nعلى الحساب: ' + pv.onAccount + ' • ملاحظات: ' + pv.notes + '\n\nمفيش حاجة بتتمسح، ومتاح فك الربط. تأكيد؟';
    if (!confirm(msg)) return; const r = await runServer('custMergeData', p, a, STATE.password); toast((r && r.message) || 'تعذر الدمج', !(r && r.success));
    if (r && r.success) { STATE.customers = (STATE.customers || []).filter(c => formatPhoneClient(c.phone) !== a); STATE.cMergeT = Date.now(); custHintSoon(); }
  }
  async function custUnmergeUi_(a) {
    const p = formatPhoneClient($('posCustPhone').value.trim()); if (!p || !a) return; if (!confirm('فك ربط الرقم ' + a + ' عن ' + p + '؟ النقاط اللي اتنقلت وقت الدمج ترجع للرقم التاني.')) return;
    const r = await runServer('custUnmergeData', p, a, STATE.password); toast((r && r.message) || 'تعذر الفك', !(r && r.success)); if (r && r.success) custHintSoon();
  }
  async function custCardLoad_(ph) {
    const el = $('posCustCard'); if (!el) return; if (sqOffline_()) { el.innerHTML = ''; return; }
    const r = await runServerQuiet('getCustSummaryData', ph, STATE.password); if (formatPhoneClient($('posCustPhone').value.trim()) !== ph) return;
    if (!r || !r.success) {
      /* 174: أوفلاين — نعرض الملخص المحفوظ (إجمالي الفواتير + آخر تعامل + الأرشيف + النقاط) */
      try {
        var offS = (typeof window.__nfCacheAny === 'function') ? window.__nfCacheAny('getCustArchiveSummaryAll') : null;
        var ent = null;
        if (offS && offS.list) { for (var oi = 0; oi < offS.list.length; oi++) { if (formatPhoneClient(offS.list[oi].phone) === ph) { ent = offS.list[oi]; break; } } }
        if (ent) {
          var N2 = function (x) { return Number(x || 0).toLocaleString('en-US'); };
          el.innerHTML = '<div style="background:rgba(245,158,11,.15);border:1px solid #f59e0b;color:#fde68a;padding:5px 8px;border-radius:8px;margin-bottom:6px;font-size:11px;">⚠️ أوفلاين — ملخص محفوظ' + (offS.at ? ' من ' + esc(offS.at) : '') + '</div>'
            + '<div style="background:var(--surface-2);padding:6px 8px;border-radius:8px;margin-bottom:6px;font-size:12px;line-height:1.9;">'
            + '🛒 <b>' + N2(ent.invCount) + '</b> فاتورة • صافي <b>' + N2(ent.invValue) + '</b> ج'
            + (ent.archLines ? '<br>🗄️ أرشيف قديم: <b>' + N2(ent.archLines) + '</b> قطعة • <b>' + N2(ent.archValue) + '</b> ج' : '')
            + (ent.lastAny ? '<br>📅 آخر تعامل: <b>' + esc(ent.lastAny) + '</b>' : '')
            + '<br>⭐ النقاط: <b>' + N2(ent.pts) + '</b></div>';
          return;
        }
      } catch (e) {}
      el.innerHTML = '<div style="background:rgba(245,158,11,.15);border:1px solid #f59e0b;color:#fde68a;padding:5px 8px;border-radius:8px;margin-bottom:6px;font-size:12px;">⚠️ ملخص العميل مش ظاهر — <span style="cursor:pointer;text-decoration:underline;color:var(--gold);" onclick="custCardLoad_(\'' + jsAttr(ph) + '\')">🔄 إعادة المحاولة</span></div>'; return; }
    if (!r.known) { el.innerHTML = ''; return; }
    const N = x => Number(x || 0).toLocaleString('en-US'), alert_ = [];
    if (r.onAccount > 0) alert_.push('⚠️ عليه <b>' + N(r.onAccount) + ' ج</b> على الحساب (' + r.onAccountCount + ')');
    if (r.negPts < 0) alert_.push('⚠️ نقاطه بالسالب: <b>' + N(r.negPts) + '</b>');
    if (r.lastNote) alert_.push('📝 ' + esc(r.lastNote.text) + ' <small>(' + esc(r.lastNote.by) + (r.lastNote.date ? ' ' + esc(r.lastNote.date) : '') + ')</small>' + (r.notesCount > 1 ? ' <small>+' + (r.notesCount - 1) + ' ملاحظة تانية تحت</small>' : ''));
    if (r.custNote) alert_.push('🗒️ ' + esc(r.custNote));
    const al = alert_.length ? '<div style="background:rgba(239,68,68,.15);border:1px solid #ef4444;color:#fecaca;padding:6px 8px;border-radius:8px;margin-bottom:6px;font-size:12px;line-height:1.8;">' + alert_.join('<br>') + '</div>' : '';
    const cd = r.card ? ' • 🎫 كارت ' + esc(r.card.code || '') + (r.card.st && r.card.st !== 'active' ? ' (' + esc(r.card.st) + ')' : '') : '';
    el.innerHTML = al + '<div style="background:var(--surface-2);padding:6px 8px;border-radius:8px;margin-bottom:6px;font-size:12px;line-height:1.9;">🛒 <b>' + r.purchases + '</b> فاتورة • صافي <b>' + N(r.net) + '</b> ج • ↩️ مرتجع <b>' + r.returnsInvoices + '</b>' + (r.returnsValue > 0 ? ' (' + N(r.returnsValue) + ' ج)' : '') + ' • ⭐ نقاط <b>' + N(r.pts) + '</b>' + (r.lastDays >= 0 ? ' • 🕒 آخر شراء ' + (r.lastDays === 0 ? 'النهارده' : 'من ' + r.lastDays + ' يوم') : '') + '<br>🎟️ كوبونات سارية <b>' + r.couponsActive + '</b> • مستخدمة <b>' + r.couponsUsed + '</b>' + (r.giftsActive ? ' • 🎁 هدايا سارية <b>' + r.giftsActive + '</b>' : '') + cd + (r.aliases && r.aliases.length ? ' • 📱 أرقام تانية: ' + r.aliases.map(esc).join(', ') : '') + '<span id="posCustArch"></span>' + (STATE.isMaster ? '<br><button type="button" class="btn btn-sm" onclick="custMergeUi_()">🔗 ربط رقم تاني</button>' + (r.aliases || []).map(x => ' <button type="button" class="btn btn-sm" onclick="custUnmergeUi_(\'' + jsAttr(x) + '\')">↩️ فك ' + esc(x) + '</button>').join('') : '') + '</div>';
    const a = await runServerQuiet('getCustSummaryArchiveData', ph, STATE.password); const ae = $('posCustArch'); if (ae && a && a.success && a.lines > 0 && formatPhoneClient($('posCustPhone').value.trim()) === ph) ae.innerHTML = '<br>🗄️ أرشيف قديم: <b>' + a.lines + '</b> قطعة • <b>' + N(a.amount) + '</b> ج' + (a.last ? ' • آخر ' + esc(String(a.last).slice(0, 10)) : '');
  }
  function custFileRender_() { const el = $('posCustFile'); if (!el) return; const h = STATE.custHint; if ($('posGuestCheck').checked) { el.innerHTML = ''; return; } if (!h) { el.innerHTML = STATE.custHintErr ? '<div style="background:rgba(245,158,11,.15);border:1px solid #f59e0b;color:#fde68a;padding:6px 8px;border-radius:8px;margin-bottom:6px;font-size:12px;line-height:1.8;">⚠️ ملف العميل مش ظاهر — تعذر تحميله (غالبًا النت قطع). <span style="cursor:pointer;text-decoration:underline;color:var(--gold);" onclick="custHintSoon()">🔄 إعادة المحاولة</span></div>' : ''; return; } const nm = ($('posCustName') && $('posCustName').value || '').trim(); const iv_ = h.inv ? '<div style="background:var(--surface-2);padding:6px 8px;border-radius:8px;margin-bottom:6px;">🎫 <b>عضو بكارت دعوة</b> ' + esc(h.inv.code) + (h.inv.name ? ' • ' + esc(h.inv.name) : '') + (h.inv.byName ? '<br>مدعو من: ' + esc(h.inv.byName) + ' (' + esc(h.inv.byCode) + ')' : '') + '<br>سجّل: ' + esc(h.inv.joined) + (h.inv.st && h.inv.st !== 'active' ? ' • الكارت: ' + esc(h.inv.st) : '') + '</div>' : ''; el.innerHTML = iv_ + (h.firstTime ? '<div style="background:var(--surface-2);padding:6px 8px;border-radius:8px;margin-bottom:6px;">🆕 ' + (h.inv ? 'أول فاتورة، مفيش مشتريات قبل كده' : 'عميل جديد، مفيش مشتريات قبل كده') + '</div>' : '<div style="background:var(--surface-2);padding:6px 8px;border-radius:8px;margin-bottom:6px;"><b>📁 ملف العميل' + (nm ? ': ' + esc(nm) : '') + '</b><br>' + esc(h.tier || '') + ' • مشتريات ' + Number(h.spent || 0).toLocaleString('en-US') + ' ج • ' + (h.visits || 0) + ' فاتورة • نقاط ' + (h.pts || 0) + '<br><span onclick="openCustomer360(formatPhoneClient($(\'posCustPhone\').value.trim()), $(\'posCustName\').value.trim(), true)" style="cursor:pointer;text-decoration:underline;color:var(--gold);">📜 آخر شراء: ' + (h.lastDays >= 0 ? (h.lastDays === 0 ? 'النهارده' : 'من ' + h.lastDays + ' يوم') : '-') + ' (اضغط لسجل العميل)</span>' + '<span id="posOaChip"></span>' + (h.coupons && h.coupons.length ? ' • كوبونات: ' + h.coupons.map(k => '<span style="cursor:pointer;text-decoration:underline;color:var(--gold);" onclick="applyCouponCode_(\'' + jsAttr(String(k.code)) + '\')">' + esc(k.code) + ' ' + k.pct + '%</span>').join(', ') : '') + (Number(h.pts || 0) >= Number((STATE.settings && STATE.settings.waPtsThreshold) || 25) ? '<br><button class="btn btn-sm btn-success" onclick="custPtsWA()">💬 رسالة هدية النقاط</button>' : '') + '</div>'); try { oaChip_(formatPhoneClient($('posCustPhone').value.trim())); } catch (e) {} }
  function custHintSoon() { clearTimeout(_hintT); _hintT = setTimeout(async () => { const ph = formatPhoneClient($('posCustPhone').value.trim()); if (!ph || ph.replace(/\D/g, '').length < 10) { cpnSugLoad_(''); STATE.custHint = null; STATE.custHintErr = false; if ($('posCustNotes')) $('posCustNotes').innerHTML = ''; if ($('posCustCard')) $('posCustCard').innerHTML = ''; custFileRender_(); smartSideRender(); return tbTick(); } renderCustNotes_('posCustNotes', ph, ''); cpnSugLoad_(ph); const r = await runServer('getCustomerHint', ph, STATE.password); STATE.custHint = (r && r.success) ? r : null; STATE.custHintErr = !(r && r.success); try { custAfterHint_(ph); } catch (e) {} try { const nf_ = $('posCustName'); if (STATE.custHint && STATE.custHint.inv && STATE.custHint.inv.name && nf_ && !nf_.value.trim()) nf_.value = STATE.custHint.inv.name; } catch (e) {} custFileRender_(); smartSideRender(); tbTick(); }, 600); }
  function applyFirstDiscount() { const h = STATE.custHint; if (!h || !h.firstTime) return; applyPct(h.discountPct, ''); }
  function cartPreTotal_() { let t = 0; (STATE.cart || []).forEach(x => { const p = Number(x.price) || 0; t += (p - Math.min(p, Math.max(0, Number(x.discount) || 0))) * Math.max(1, parseInt(x.qty, 10) || 1); }); return Math.round(t * 100) / 100; }
  function applyAmt(amt, coupon) {
    amt = Number(amt) || 0; if (!(amt > 0)) return; if (!STATE.cart.length) return toast('السلة فاضية', true);
    const rows = []; let H = 0;
    STATE.cart.forEach(it => { if (it.isCustom || !(it.price > 0)) return; const p = STATE.products.find(x => x.code === it.code), floor = p ? (Number(p.floor) || Number(p.minOfferPrice) || 0) : 0, q = Math.max(1, parseInt(it.qty, 10) || 1), room = Math.max(0, it.price - (it.discount || 0) - floor); if (room > 0) { rows.push({ it, q, room }); H += room * q; } });
    if (!(H > 0)) return toast('مفيش خصم ينفع (الأسعار عند حد العرض)', true);
    const use = Math.min(amt, H); let given = 0;
    rows.forEach(rw => { const share = use * (rw.room * rw.q / H), per = Math.min(rw.room, Math.floor(share / rw.q * 100) / 100); rw.it.cpnD = Math.round(((rw.it.cpnD || 0) + per) * 100) / 100; rw.it.discount = Math.round(((rw.it.discount || 0) + per) * 100) / 100; given += per * rw.q; });
    STATE.couponUsed = coupon; renderCart(); toast('✅ اتطبق خصم ' + (Math.round(given * 100) / 100) + ' ج من ' + amt + ' ج' + (given + 0.5 < amt ? ' (الباقي هيقلل السعر عن حد العرض)' : ''), given + 0.5 < amt);
  }
  function applyPct(pct, coupon) {
    const h = { discountPct: Number(pct) || 0 }; if (!(h.discountPct > 0)) return; if (!STATE.cart.length) { if (coupon && !STATE.couponUsed) { STATE.couponUsed = coupon; STATE.cpnPct = h.discountPct; STATE.cpnPend = true; STATE.cpnSimple = true; STATE.cpnCap = 0; STATE.cpnMin = 0; STATE.cpnSig = ''; STATE.cpnVSig = ''; renderCart(); return toast('✅ الكوبون اتسجل على الفاتورة. ضيف الأصناف والخصم هيتحسب لوحده'); } return toast('السلة فاضية', true); }
    let n = 0; STATE.cart.forEach(it => { if (it.isCustom || !(it.price > 0)) return; const p = STATE.products.find(x => x.code === it.code), floor = p ? (Number(p.floor) || Number(p.minOfferPrice) || 0) : 0, d = Math.min(Math.round(it.price * h.discountPct) / 100, Math.max(0, it.price - floor)); if (d > (it.discount || 0)) { it.cpnD = Math.max(0, Math.round(d * 100) / 100 - (it.discount || 0)); it.discount = Math.round(d * 100) / 100; n++; } });
    if (coupon && n) { STATE.couponUsed = coupon; STATE.cpnPct = h.discountPct; STATE.cpnPend = true; STATE.cpnSimple = true; STATE.cpnCap = 0; STATE.cpnMin = 0; STATE.cpnSig = cpnSig_(); } renderCart(); toast(n ? `✅ اتطبق خصم ${h.discountPct}% على ${n} صنف (مش تحت حد العرض)` : 'مفيش خصم ينفع (الأسعار عند حد العرض)');
  }
  async function loadSmart(float) {
    if (!STATE.isMaster) return; const r = await runServer('getSmartSuggestions', STATE.password); if (!r || !r.success) return;
    STATE.smart = r; smartSideRender(); $('smartBell').style.display = ''; $('smartCnt').textContent = r.total;
    if (false && float && r.items.length) { const top = r.items.slice(0, 3).map(x => (SMART_ICON[x.type] || '•') + ' ' + x.title).join('\n'); toast('🔔 اقتراحات (' + r.total + '):\n' + top); }
  }
  function openCouponForm() { const d = new Date(Date.now() + 30 * 86400000), ds = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    openModal('🎟️ إنشاء كوبون', '<div class="form-row"><label>عدد الكوبونات (1 إلى 40)</label><input type="number" id="cfN" value="1" min="1" max="40"></div><div class="form-row"><label>نسبة الخصم % (حتى 50)</label><input type="number" id="cfPct" value="10"></div><div class="form-row"><label>أقصى خصم بالجنيه (0 = بدون حد)</label><input type="number" id="cfCap" value="0" min="0"></div><div class="form-row"><label>أقل فاتورة لاستخدام الكوبون (0 = بدون شرط)</label><input type="number" id="cfMin" value="0" min="0"></div>' + cfGiftHtml_() + '<div class="form-row"><label>تاريخ الانتهاء</label><input type="date" id="cfExp" value="' + ds + '"></div><div class="form-row"><label>عدد مرات استخدام الخصم في البيع لكل كود</label><input type="number" id="cfMax" value="1" min="1"></div><div class="form-row"><label>رقم عميل معيّن (اختياري). فاضي = الكوبون يشتغل لأي حد. لو كتبت رقم = يشتغل للعميل ده بس (كوبون واحد)</label><input type="text" id="cfPh" inputmode="tel"></div><div class="form-row"><label>عدد الدعوات لكل كوبون (5 افتراضي)</label><input type="number" id="cfInv" value="5" min="1" max="50"></div><div class="form-row"><label>ملاحظة (اختياري)</label><input type="text" id="cfNote" maxlength="80"></div><button class="btn btn-gold w-100" onclick="makeCouponFull()">إنشاء</button><div style="font-size:12px;color:var(--muted);margin-top:6px;">كل كوبون جديد معاه دعوات منفصلة عن مرات استخدام الخصم (5 افتراضي). بيطلع لك صورة + لينك لكل كوبون. اللينك والصورة بيتقروا من السكانر في الفاتورة ويطبقوا الخصم لو الكوبون شغال، والعميل لو فتحه بيشوف تفاصيل الكوبون.</div>'); }
  function cfGiftHtml_() { const op = (STATE.products || []).map(p => '<option value="' + esc(p.code) + '">' + esc(p.name) + ' (مخزون ' + p.stock + ')</option>').join(''); return '<div class="form-row"><label>🎁 كوبون هدية (اختياري): اختار منتج الهدية. لو اخترت منتج، الكوبون بيبقى هدية مجانية مش خصم (نسبة الخصم والحد وأقل فاتورة بيتجاهلوا، وبيشتغل مرة واحدة)</label>' + cfBox_('Gift', 'اكتب اسم الهدية أو كودها (فاضي = كوبون خصم عادي)') + '</div><div class="form-row"><label>كمية الهدية (لو اخترت منتج هدية)</label><input type="number" id="cfGiftQty" value="1" min="1" max="20"></div>'; }
  function cfBox_(w, ph) { return '<div class="ac-wrap"><input type="text" id="cf' + w + 'S" placeholder="' + ph + '" oninput="cfSug_(\'' + w + '\')" autocomplete="off"><input type="hidden" id="cf' + w + '" value=""><div class="ac-list" id="cf' + w + 'L"></div></div>'; }
  function cfSug_(w) {
    $('cf' + w).value = ''; const q = ($('cf' + w + 'S').value || '').trim(), box = $('cf' + w + 'L');
    if (q.length < 1) { box.style.display = 'none'; return; }
    const m = STATE.products.filter(p => String(p.code).toLowerCase() === q.toLowerCase() || prodMatch_(p, q)).slice(0, 10);
    if (!m.length) { box.innerHTML = '<div class="ac-item"><small>مفيش منتج بالاسم ده</small></div>'; box.style.display = 'block'; return; }
    box.innerHTML = m.map(p => '<div class="ac-item" onclick="cfPick_(\'' + w + '\',\'' + jsAttr(p.code) + '\')"><div><b>' + esc(p.name) + '</b> <small style="color:var(--gold);">#' + esc(p.code) + '</small></div><span class="badge ' + (p.stock > 0 ? 'badge-ok' : 'badge-err') + '">' + (p.stock > 0 ? 'متاح: ' + p.stock : 'نفد') + '</span></div>').join(''); box.style.display = 'block';
  }
  function cfPick_(w, code) { const p = STATE.products.find(x => String(x.code) === String(code)); if (!p) return; $('cf' + w).value = p.code; $('cf' + w + 'S').value = p.name + ' (#' + p.code + ')'; $('cf' + w + 'L').style.display = 'none'; }
  function cfRes_(w) { const h = $('cf' + w), s = $('cf' + w + 'S'); if (!h || !s) return ''; if (h.value) return h.value; const q = (s.value || '').trim(); if (!q) return ''; const m = STATE.products.filter(p => String(p.code).toLowerCase() === q.toLowerCase()); if (m.length === 1) return m[0].code; return null; }
  function openCouponBatch() { openCouponForm(); }
  async function makeCouponFull() {
    const gcR_ = cfRes_('Gift'), bcR_ = cfRes_('Buy'); const ph = $('cfPh').value.trim(), o = { count: $('cfN').value, pct: $('cfPct').value, cap: $('cfCap').value, useMin: $('cfMin').value, expiry: $('cfExp').value, maxUses: $('cfMax').value, phone: ph ? formatPhoneClient(ph) : '', note: $('cfNote').value.trim(), invites: ($('cfInv') && $('cfInv').value) || 5, giftCode: gcR_ || '', giftQty: ($('cfGiftQty') && $('cfGiftQty').value) || 1, buyCode: bcR_ || '', buyQty: ($('cfBuyQty') && $('cfBuyQty').value) || 1 };
    if (!o.expiry) return toast('اكتب تاريخ الانتهاء', true); if (gcR_ === null) return toast('منتج الهدية: اختار منتج من القائمة', true); if (bcR_ === null) return toast('منتج الشرط: اختار منتج من القائمة', true); const r = await runServer('createCouponFull', o, STATE.password); if (srvFail_(r, 'خطأ')) return;
    STATE.cpBatch = r; const links = r.codes.map(cd => 'https://nafe3-offers.github.io/?c=' + encodeURIComponent(cd)); STATE.cpLinks = links;
    const cvs = r.codes.map(cd => buildCouponCanvas({ code: cd, pct: r.pct, cap: r.cap, use: r.use, days: r.days, expiry: r.expiry, created: r.created, store: r.store, phone: r.phone, maxUses: r.maxUses, gift: r.gift, inv: r.gift ? 0 : (Number(r.invites) || 0) })); STATE.cpBatchCv = cvs;
    openModal('🎟️ ' + r.codes.length + ' كوبون', '<div style="font-size:13px;margin-bottom:6px;">' + (r.gift ? 'هدية: ' + esc(r.gift.name) + (r.gift.qty > 1 ? ' × ' + r.gift.qty : '') + (r.gift.buyCode ? ' · بشرط شراء ' + r.gift.buyQty + ' × ' + esc(r.gift.buyName) : '') : 'خصم ' + r.pct + '%' + (r.cap > 0 ? ' حتى ' + r.cap + ' ج' : '')) + (r.use > 0 ? ' · فاتورة أكبر من ' + r.use + ' ج' : '') + ' · ينتهي ' + r.expiry + ' · ' + r.maxUses + ' استخدام' + (r.phone ? ' · للرقم ' + esc(r.phone) : '') + '</div><div style="display:grid;grid-template-columns:repeat(' + (cvs.length > 1 ? 2 : 1) + ',1fr);gap:6px;background:#1e293b;padding:8px;border-radius:10px;max-height:38vh;overflow:auto;">' + cvs.map(cv => '<img src="' + cv.toDataURL('image/png') + '" style="width:100%;background:#fff;">').join('') + '</div><div style="margin-top:8px;max-height:18vh;overflow:auto;font-size:12px;direction:ltr;text-align:left;word-break:break-all;">' + links.map((u, k) => '<div style="margin-bottom:4px;"><b>' + esc(r.codes[k]) + '</b> ' + esc(u) + '</div>').join('') + '</div><div class="flex-gap" style="margin-top:8px;flex-wrap:wrap;"><button class="btn btn-gold" style="flex:1;" onclick="cpCopyLinks_()">🔗 نسخ اللينكات</button><button class="btn" style="flex:1;" onclick="dlCouponPngs()">⬇️ صور PNG</button><button class="btn btn-success" style="flex:1;" onclick="dlCouponPdf()">📄 PDF A4</button></div>');
  }
  function cpCopyLinks_() { const t = (STATE.cpLinks || []).map((u, k) => ((STATE.cpBatch || {}).codes || [])[k] + ' ' + u).join('\n'); try { navigator.clipboard.writeText(t).then(() => toast('اتنسخ ' + (STATE.cpLinks || []).length + ' لينك'), () => prompt('انسخ اللينكات', t)); } catch (e) { prompt('انسخ اللينكات', t); } }
  async function makeCouponBatch() { const r = await runServer('createCouponBatch', $('cbN').value, $('cbPct').value, $('cbDays').value, $('cbMax').value, STATE.password); if (srvFail_(r, 'خطأ')) return; STATE.cpBatch = r; const cvs = r.codes.map(cd => buildCouponCanvas({ code: cd, pct: r.pct, days: r.days, expiry: r.expiry, created: r.created, store: r.store, phone: '', maxUses: Number($('cbMax').value) || 1 })); STATE.cpBatchCv = cvs;
    openModal('🎟️ ' + r.codes.length + ' كوبون', '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px;background:#1e293b;padding:8px;border-radius:10px;max-height:40vh;overflow:auto;">' + cvs.map(cv => '<img src="' + cv.toDataURL('image/png') + '" style="width:100%;background:#fff;">').join('') + '</div><div class="flex-gap" style="margin-top:8px;"><button class="btn btn-gold" style="flex:1;" onclick="dlCouponPngs()">⬇️ صور PNG (حراري)</button><button class="btn btn-success" style="flex:1;" onclick="dlCouponPdf()">📄 PDF A4</button></div>'); }
  function dlBlob_(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  async function dlCouponPngs() { const cvs = STATE.cpBatchCv || [], codes = (STATE.cpBatch || {}).codes || []; for (let k = 0; k < cvs.length; k++) { const bl = await new Promise(res => cvs[k].toBlob(res, 'image/png')); dlBlob_(bl, 'coupon-' + codes[k] + '.png'); await new Promise(res => setTimeout(res, 400)); } toast('تم تنزيل ' + cvs.length + ' صورة'); }
  function dlCouponPdf() { const cvs = STATE.cpBatchCv || []; if (!cvs.length) return; const enc = new TextEncoder(), parts = [], offs = []; let len = 0; const push = u => { parts.push(u); len += u.length; }, str = s => push(enc.encode(s));
    const imgs = cvs.map(cv => { const bin = atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]), u = new Uint8Array(bin.length); for (let q = 0; q < bin.length; q++) u[q] = bin.charCodeAt(q); return { u: u, w: cv.width, h: cv.height }; });
    const n = imgs.length, per = 8, np = Math.ceil(n / per), tot = 2 + n + 2 * np;
    str('%PDF-1.4\n'); const obj = (id, f) => { offs[id] = len; str(id + ' 0 obj\n'); f(); str('\nendobj\n'); };
    obj(1, () => str('<< /Type /Catalog /Pages 2 0 R >>'));
    const kids = []; for (let p = 0; p < np; p++) kids.push((3 + n + 2 * p) + ' 0 R'); obj(2, () => str('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + np + ' >>'));
    imgs.forEach((im, k) => obj(3 + k, () => { str('<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.u.length + ' >>\nstream\n'); push(im.u); str('\nendstream'); }));
    for (let p = 0; p < np; p++) { let cs = '', xo = ''; for (let k = 0; k < per && p * per + k < n; k++) { const idx = p * per + k, col = k % 2, row = Math.floor(k / 2), x = 57 + col * 240, y = 842 - 17 - (row + 1) * 202; cs += 'q 240 0 0 202 ' + x + ' ' + y + ' cm /I' + idx + ' Do Q\n'; xo += '/I' + idx + ' ' + (3 + idx) + ' 0 R '; }
      obj(3 + n + 2 * p, () => str('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << ' + xo + '>> >> /Contents ' + (4 + n + 2 * p) + ' 0 R >>'));
      obj(4 + n + 2 * p, () => str('<< /Length ' + cs.length + ' >>\nstream\n' + cs + 'endstream')); }
    const xr = len; str('xref\n0 ' + (tot + 1) + '\n0000000000 65535 f \n'); for (let id = 1; id <= tot; id++) str(String(offs[id]).padStart(10, '0') + ' 00000 n \n'); str('trailer\n<< /Size ' + (tot + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF');
    dlBlob_(new Blob(parts, { type: 'application/pdf' }), 'coupons-A4.pdf'); toast('تم تنزيل PDF (' + n + ' كوبون)'); }
  async function makeCoupon() { const ph = $('cpPh').value.trim(), r = await runServer('createCoupon', ph ? formatPhoneClient(ph) : '', $('cpPct').value, $('cpDays').value, $('cpMax').value, STATE.password); if (!r.success) return toast(r.message, true); STATE.lastCoupon = r; const cv = buildCouponCanvas(r); openModal('🎟️ ' + r.code, '<div style="text-align:center;background:#1e293b;padding:12px;border-radius:10px;"><img id="cpImg" src="' + cv.toDataURL('image/png') + '" style="max-width:100%;background:#fff;"></div><button class="btn btn-gold w-100" style="margin-top:8px;" onclick="downloadCouponPng()">⬇️ تحميل PNG للطباعة</button>'); cv.width = cv.height = 0; }
  function cpBaseUrl_() { return window.NAFE_API || STATE.appUrl || ''; }
  function buildCouponCanvas(k) {
    let q0 = null; try { if (typeof qrcode !== 'undefined') { const base = cpBaseUrl_(); q0 = qrcode(0, 'L'); q0.addData('https://nafe3-offers.github.io/?c=' + encodeURIComponent(k.code)); q0.make(); } } catch (e) { q0 = null; }
    const qn = q0 ? q0.getModuleCount() : 0, qcell = q0 ? Math.max(3, Math.floor(392 / (qn + 2))) : 0, qsize = q0 ? (qn + 2) * qcell : 0, isNx = !!k.nx || k.amt > 0 || (k.cap > 0 && k.pct > 0), capT = !(k.amt > 0) && k.cap > 0 && k.pct > 0, own = k.owner ? 30 : 0, off0 = (capT ? 28 : 0) + (Number(k.use) > 0 ? (capT ? 28 : 30) : 0) + (k.gift && k.gift.buyCode ? 34 : 0), off = off0 + own, W = 440, H = off + 222 + (q0 ? qsize + 20 + 26 : 74) + 22 + (k.days ? 22 : 0) + 30, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.direction = 'rtl'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.strokeStyle = '#000'; x.lineWidth = 4; x.strokeRect(10, 10, W - 20, H - 20); x.lineWidth = 1.5; x.setLineDash([8, 5]); x.strokeRect(20, 20, W - 40, H - 40); x.setLineDash([]);
    x.textAlign = 'center'; x.fillStyle = '#000'; x.font = 'bold 26px Tahoma,Arial'; x.fillText(k.store || (STATE.settings && STATE.settings.storeName) || 'نافع ستور', W / 2, 54);
    x.font = 'bold 28px Tahoma,Arial'; x.fillText(k.offer ? 'عرض هدية' : k.gift ? 'كوبون هدية' : (isNx ? 'كوبون الزيارة الجاية' : 'كوبون خصم'), W / 2, 92); if (capT) { const dl_ = 'خصم ' + k.pct + '% يصل إلى ' + k.cap + ' ج'; let fs_ = 40; x.font = 'bold ' + fs_ + 'px Tahoma,Arial'; while (fs_ > 24 && x.measureText(dl_).width > W - 60) { fs_ -= 2; x.font = 'bold ' + fs_ + 'px Tahoma,Arial'; } x.fillText(dl_, W / 2, 136); x.font = 'bold 20px Tahoma,Arial'; x.fillText('وهو ' + k.pct + '% من الفاتورة الحالية', W / 2, 166); } else if (k.gift) { const gt_ = 'هدية: ' + k.gift.name + (k.gift.qty > 1 ? ' × ' + k.gift.qty : ''); let gf_ = 36; x.font = 'bold ' + gf_ + 'px Tahoma,Arial'; while (gf_ > 18 && x.measureText(gt_).width > W - 60) { gf_ -= 2; x.font = 'bold ' + gf_ + 'px Tahoma,Arial'; } x.fillText(gt_, W / 2, 140); if (k.gift.buyCode) { const bt_ = 'بشرط شراء ' + k.gift.buyQty + ' × ' + k.gift.buyName; let bf_ = 20; x.font = 'bold ' + bf_ + 'px Tahoma,Arial'; while (bf_ > 12 && x.measureText(bt_).width > W - 60) { bf_ -= 1; x.font = 'bold ' + bf_ + 'px Tahoma,Arial'; } x.fillText(bt_, W / 2, 172); } } else { x.font = 'bold ' + (k.amt > 0 ? 50 : 58) + 'px Tahoma,Arial'; x.fillText(k.amt > 0 ? 'خصم ' + k.amt + ' ج' : k.pct + '%', W / 2, 152); }
    if (off0 && !k.gift) { x.font = 'bold 16px Tahoma,Arial'; x.fillText('بشرط أن تزيد الفاتورة عن ' + k.use + ' ج', W / 2, capT ? 204 : 186); } if (own) { x.font = 'bold 17px Tahoma,Arial'; let ot_ = 'خاص بالعميل: ' + String(k.owner); while (ot_.length > 8 && x.measureText(ot_).width > W - 60) ot_ = ot_.slice(0, -2); x.fillText(ot_, W / 2, 166 + off - 12); } x.lineWidth = 3; x.strokeRect(70, 166 + off, W - 140, 46); x.font = 'bold 30px Courier New,monospace'; x.fillText(k.code, W / 2, 200 + off);
    let qrOk = false;
    try { if (q0) { const n = qn, cell = qcell, size = qsize, ox = Math.round((W - size) / 2), oy = 222 + off, q = q0; x.fillStyle = '#fff'; x.fillRect(ox, oy, size, size); x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let c2 = 0; c2 < n; c2++) if (q.isDark(r, c2)) x.fillRect(ox + (c2 + 1) * cell, oy + (r + 1) * cell, cell, cell); qrOk = size; } } catch (e) {}
    let yy = 222 + off + (qrOk || 0) + 20;
    if (!qrOk) { try { if (window.JsBarcode) { const bc = document.createElement('canvas'); JsBarcode(bc, String(k.code), { format: 'CODE128', displayValue: false, width: 2, height: 50, margin: 0 }); const bw = Math.min(280, bc.width), bh = 50; x.drawImage(bc, (W - bw) / 2, 222 + off, bw, bh); yy = 222 + off + bh + 24; } } catch (e) {} }
    x.font = '14px Tahoma,Arial'; if (qrOk) { x.fillText(k.inv ? ('امسح الكود واعزم ' + k.inv + ' من أصحابك') : (k.offer ? 'اعرض الكود أو الـ QR للكاشير' : 'امسح للتحقق من الكوبون'), W / 2, yy); yy += 26; }
    x.font = 'bold 17px Tahoma,Arial'; x.fillText('تاريخ الانتهاء: ' + k.expiry, W / 2, yy); yy += 22;
    if (k.days) x.fillText('صالح لمدة ' + k.days + ' يوم', W / 2, yy);
    return cv;
  }
  function cpCanvasOf_(i) { const c = (STATE.cpListData || [])[i]; if (!c) return null; return buildCouponCanvas({ code: c.code, pct: c.pct, amt: Number(c.amt) || 0, cap: Number(c.cap) || 0, use: Number(c.use) || 0, expiry: c.expiry, maxUses: Number(c.max) || 0, gift: c.gift || null, inv: c.gift ? 0 : (Number(c.invMax) || 0) }); }
  function cpViewClose() { const o = document.getElementById('cpViewOv'); if (o) o.remove(); }
  function cpView(i) { const cv = cpCanvasOf_(i); if (!cv) return; const u = cv.toDataURL('image/png'); cv.width = cv.height = 0; cpViewClose(); const o = document.createElement('div'); o.id = 'cpViewOv'; o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;overflow:auto;'; o.onclick = e => { if (e.target === o) cpViewClose(); }; const im = document.createElement('img'); im.src = u; im.alt = 'coupon'; im.style.cssText = 'width:100%;max-width:440px;height:auto;background:#fff;border-radius:6px;-webkit-touch-callout:default;user-select:auto;'; const t = document.createElement('div'); t.textContent = 'اضغط مطوّلاً على الكوبون واختار حفظ الصورة'; t.style.cssText = 'color:#fff;font-size:14px;margin-top:12px;text-align:center;'; const b = document.createElement('button'); b.textContent = '✕ إغلاق'; b.className = 'btn'; b.style.cssText = 'margin-top:12px;'; b.onclick = cpViewClose; o.appendChild(im); o.appendChild(t); o.appendChild(b); document.body.appendChild(o); }
  function cpSaveImg(i) { const cv = cpCanvasOf_(i); if (!cv) return; const c = STATE.cpListData[i]; cv.toBlob(bl => { try { dlBlob_(bl, 'coupon-' + c.code + '.png'); toast('اتنزل صورة الكوبون ' + c.code); } catch (e) { toast('تعذر التنزيل', true); } cv.width = cv.height = 0; }, 'image/png'); }
  function cpShareImg(i) { const cv = cpCanvasOf_(i); if (!cv) return; const c = STATE.cpListData[i]; cv.toBlob(async bl => { const f = new File([bl], 'coupon-' + c.code + '.png', { type: 'image/png' }); const u_ = c.phone ? waLink_(c.phone, '🎁 كوبون من نافع ستور. الكود: ' + c.code + (c.expiry ? ' (صالح لحد ' + String(c.expiry).slice(0, 10) + ')' : '')) : ''; if (u_) { try { if (navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': bl })]); toast('اتنسخت صورة الكوبون ✅ الصقها في شات العميل'); } } catch (_) {} window.open(u_, '_blank'); cv.width = cv.height = 0; return; } if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'كوبون ' + c.code }).catch(() => {}); else { dlBlob_(bl, 'coupon-' + c.code + '.png'); toast('المشاركة مش متاحة هنا، اتنزلت الصورة'); } cv.width = cv.height = 0; }, 'image/png'); }
  function cpPrintHtml_(urls, perRow) {
    const iff = document.createElement('iframe'); iff.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'; document.body.appendChild(iff);
    const d = iff.contentWindow.document; d.open(); d.write('<html dir="rtl"><head><style>@page{margin:8mm}body{margin:0;text-align:center}img{width:' + (perRow > 1 ? '90mm' : '80mm') + ';margin:2mm;break-inside:avoid}</style></head><body>' + urls.map(u => '<img src="' + u + '">').join('') + '</body></html>'); d.close();
    setTimeout(() => { try { iff.contentWindow.focus(); iff.contentWindow.print(); } catch (e) { toast('الطباعة مش متاحة من هنا. نزّل الصورة واطبعها', true); } setTimeout(() => iff.remove(), 60000); }, 700);
  }
  function cpPrint(i) { const cv = cpCanvasOf_(i); if (!cv) return; cpPrintHtml_([cv.toDataURL('image/png')], 1); cv.width = cv.height = 0; }
  function cpActiveIdx_() { const t = new Date().toISOString().slice(0, 10); return (STATE.cpListData || []).map((c, i) => i).filter(i => { const c = STATE.cpListData[i]; return !c.off && Number(c.used) < Number(c.max) && String(c.expiry).replace(/\//g, '-') >= t; }); }
  function cpPrintAll() { const ix = cpActiveIdx_(); if (!ix.length) return toast('مفيش كوبونات شغالة', true); const urls = ix.map(i => { const cv = cpCanvasOf_(i), u = cv.toDataURL('image/png'); cv.width = cv.height = 0; return u; }); cpPrintHtml_(urls, 2); }
  function cpPdfAll() { const ix = cpActiveIdx_(); if (!ix.length) return toast('مفيش كوبونات شغالة', true); STATE.cpBatchCv = ix.map(i => cpCanvasOf_(i)); STATE.cpBatch = { codes: ix.map(i => STATE.cpListData[i].code) }; dlCouponPdf(); }
  async function cpPngAll() { const ix = cpActiveIdx_(); if (!ix.length) return toast('مفيش كوبونات شغالة', true); for (const i of ix) { cpSaveImg(i); await new Promise(r => setTimeout(r, 500)); } }
  function downloadCouponPng() { const k = STATE.lastCoupon; if (!k) return; const cv = buildCouponCanvas(k), a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'coupon_' + k.code + '.png'; a.click(); cv.width = cv.height = 0; }
  async function redeemInputCheck() {
    const el = $('posRedeemPts'); let v = String(el.value || '').trim(); if (!/[A-Za-z]/.test(v)) { renderCart(); return; }
    el.value = ''; toast('الكوبون له خانة لوحده فوق (🎟️ كود كوبون). هنا نقاط بس', true); renderCart(); }
  function couponFromScan_(raw) { return String(raw == null ? '' : raw).trim(); }
  async function cpnSugLoad_(ph) {
    const el = $('posCpnSug'); if (!el) return; if (!ph || sqOffline_()) { el.innerHTML = ''; return; }
    try { const r = await runServer('getCustomerCouponsData', ph, STATE.password); if (formatPhoneClient($('posCustPhone').value.trim()) !== ph) return; const l = (r && r.list) || []; el.innerHTML = l.length ? '<div style="font-size:13px;margin:4px 0;font-weight:bold;">🎁 عروض العميل (اضغط على العرض يتطبق):</div>' + l.map(c => { const cd_ = String(c.code), on_ = STATE.couponUsed === cd_; return '<button type="button" class="btn btn-sm btn-gold" style="margin:2px;' + (on_ ? 'outline:2px solid #22c55e;' : (STATE.couponUsed ? 'opacity:.45;' : '')) + '" onclick="applyCouponCode_(\'' + jsAttr(cd_) + '\')">' + (on_ ? '✅ ' : '') + cd_ + ' • ' + (c.gift ? '🎁 هدية: ' + c.gift.name + (c.gift.qty > 1 ? ' ×' + c.gift.qty : '') + (c.gift.buyName ? ' (عند شراء ' + c.gift.buyName + (c.gift.buyQty > 1 ? ' ×' + c.gift.buyQty : '') + ')' : '') : c.amt > 0 ? c.amt + ' ج' : c.pct + '%' + (c.cap > 0 ? ' (حتى ' + c.cap + ' ج)' : '')) + (c.expiry ? ' • لحد ' + String(c.expiry).slice(0, 10) : '') + '</button>'; }).join('') : ''; } catch (e) { el.innerHTML = ''; }
  }
  async function applyCouponCode_(raw, fromScan) {
    let v = couponFromScan_(raw); const box = $('posCouponCode'); if (box) box.value = v;
    if (!v) return toast('اكتب كود الكوبون', true);
    if (sqOffline_()) return toast('الكوبون محتاج إنترنت (بيتأكد من الشيت إنه لسه صالح). كمّل البيع من غيره أو استنى النت', true);
    if (STATE.couponUsed && !STATE.cart.some(x => x.isGift && !x.giftOffer && x.giftCpn)) return toast('فيه عرض متطبق على الفاتورة دي (' + STATE.couponUsed + '). عرض واحد بس للفاتورة. فضّي السلة لو عايز تغيّره', true);
    let ph = formatPhoneClient($('posCustPhone').value.trim()); if (ph && ph.replace(/\D/g, '').length < 10) ph = '';
    const lines = STATE.cart.map(it => ({ code: it.code, qty: it.qty, price: it.price, discount: it.discount || 0, isCustom: !!it.isCustom, isGift: !!it.isGift, giftOffer: it.giftOffer || '' })), pl = await runServer('applyCodeFast', v, ph, lines, cartPreTotal_(), STATE.password);
    if (fromScan && pl && pl.found === false) return scanUnknown_(String(raw));
    if (fromScan && pl && pl.found) { $('posSearch').value = ''; renderPosProducts(); }
    if (pl && pl.phone && !ph) { const g = $('posGuestCheck'); if (g && g.checked) { g.checked = false; try { toggleGuestFields(); } catch (e) {} } $('posCustPhone').value = formatPhoneClient(pl.phone); ph = formatPhoneClient(pl.phone); if ($('posCustName') && !$('posCustName').value.trim() && pl.name) $('posCustName').value = pl.name; try { custHintSoon(); } catch (e) {} }
    if (pl && pl.code) { v = pl.code; if (box) box.value = v; }
    if (!pl || !pl.success) { if (box && !(pl && pl.code)) box.value = ''; return toast((pl && pl.message) || 'كود غير صحيح', true); }
    if (pl.giftOffer) { if (box) box.value = ''; addGiftOffer_(pl.giftOffer); return; }
    if (STATE.couponUsed && !(pl.gift && STATE.cart.some(x => x.isGift && !x.giftOffer && x.giftCpn))) return toast('فيه عرض متطبق بالفعل. عرض واحد بس للفاتورة', true);
    if (pl.gift && STATE.cart.some(x => x.giftCpn === v)) return toast('الكوبون ده متضاف بالفعل', true);
    if (pl.gift) { const gp_ = STATE.products.find(x => x.code === pl.gift.code); STATE.cart.push({ code: pl.gift.code, name: '🎁 هدية: ' + pl.gift.name, category: gp_ ? gp_.category : '', price: 0, maxStock: gp_ ? gp_.stock : 0, qty: pl.gift.qty, discount: 0, isCustom: false, isGift: true, giftCpn: v }); STATE.couponUsed = v; STATE.cpnPct = 0; STATE.cpnPend = false; STATE.cpnSimple = false; STATE.cpnCap = 0; STATE.cpnMin = 0; STATE.cpnMsg = ''; STATE.cpnSig = cpnSig_(); STATE.cpnVSig = STATE.cpnSig; renderCart(); toast('🎁 اتضافت الهدية: ' + pl.gift.name + (pl.gift.qty > 1 ? ' × ' + pl.gift.qty : '') + ' بسعر صفر (التكلفة مصاريف عروض)'); if (box) box.value = v + ' ✅'; return; }
    if (pl.pending && STATE.cart.length) return toast('تعذر تطبيق الكوبون', true);
    pl.discounts.forEach((d, k) => { if (STATE.cart[k]) { STATE.cart[k].cpnD = Math.max(0, d - (STATE.cart[k].discount || 0)); STATE.cart[k].discount = d; } }); STATE.couponUsed = v; STATE.cpnPct = Number(pl.pct) || 0; STATE.cpnPend = !!pl.pend; STATE.cpnSimple = !!pl.pend; STATE.cpnCap = Number(pl.cap) || 0; STATE.cpnMin = Number(pl.minUse) || 0; STATE.cpnMsg = ''; STATE.cpnSig = cpnSig_(); STATE.cpnVSig = STATE.cpnSig; if (pl.pending) { renderCart(); try { cpnSugLoad_(ph); } catch (e) {} return toast('✅ الكوبون اتسجل على الفاتورة (خصم ' + pl.pct + '%). ضيف الأصناف والخصم هيتحسب لوحده'); } renderCart(); try { cpnSugLoad_(ph); } catch (e) {} toast('✅ اتطبق خصم عرض ' + pl.given + ' ج (حد العرض = الأشد من حد الصنف وسعر الشراء +10%)');
    if (STATE.couponUsed && box) box.value = v + ' ✅'; }
  function openCountForm() { STATE.count = {}; openModal('🧮 جرد بالباركود', '<div class="form-row"><label>الكود أو الباركود (Enter يزود 1)</label><input type="text" id="ctCode" onkeydown="if(event.key===\'Enter\'){countAdd();}"></div><div id="ctList"></div><div id="ctBtn"></div><div style="font-size:12px;color:var(--muted);margin-top:6px;">الجرد مش بيغير حاجة إلا لما تضغط تطبيق الفروقات (للأدمن). كل تعديل بيتسجل في شيت سجل الجرد.</div>'); setTimeout(() => $('ctCode') && $('ctCode').focus(), 100); }
  function countAdd() { const code = $('ctCode').value.trim(); if (!code) return; const p = STATE.products.find(x => x.code.toLowerCase() === code.toLowerCase()); if (!p) { toast('كود غير موجود', true); } else { STATE.count[p.code] = (STATE.count[p.code] || 0) + 1; } $('ctCode').value = ''; countRender(); }
  function countSet(k, v) { STATE.count[k] = Math.max(0, parseInt(v, 10) || 0); countRender(); }
  function countRender() { const ks = Object.keys(STATE.count); $('ctList').innerHTML = ks.map((k, ix) => { const p = STATE.products.find(x => x.code === k), d = STATE.count[k] - p.stock; return `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);padding:4px;gap:6px;"><span>${esc(p.name)}</span><span>عدّ <input type="number" min="0" value="${STATE.count[k]}" style="width:60px;" onchange="countSet('${jsAttr(k)}',this.value)"> / نظام ${p.stock} <b style="color:${d === 0 ? 'var(--gold)' : 'var(--danger)'};">${d > 0 ? '+' : ''}${d}</b></span></div>`; }).join(''); const df = ks.filter(k => STATE.count[k] !== STATE.products.find(x => x.code === k).stock).length; $('ctBtn').innerHTML = (STATE.isMaster && df) ? `<button class="btn btn-gold w-100" style="margin-top:8px;" onclick="countApply()">تطبيق الفروقات (${df} صنف)</button>` : ''; }
  function countApply() { const it = Object.keys(STATE.count).map(k => { const p = STATE.products.find(x => x.code === k); return { code: k, counted: STATE.count[k], sys: p.stock, name: p.name }; }).filter(x => x.counted !== x.sys); if (!it.length) return; if (!confirm('هيتعدل مخزون ' + it.length + ' صنف ليطابق العدّ، وهيتسجل في سجل الجرد. متأكد؟')) return; closeModal(); bgSave('الجرد', 'applyStockCountData', [it.map(x => ({ code: x.code, counted: x.counted, sys: x.sys }))], { ok: r => { if (r.skipped && r.skipped.length) alert('اتخطى:\n' + r.skipped.join('\n')); loadProducts(); } }); }
  async function openMyReqs() { showLoader('جاري التحميل...'); const r = await runServer('myPendingSaleRequests', STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return; STATE.myReqs = r.list; openModal('📝 طلباتي المعلقة (' + r.list.length + ')', r.list.map((x, k) => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;">${esc(x.note)} - <b>${esc(x.amount)}</b> ج.م <button class="btn btn-sm btn-danger" onclick="delMyReq(${k})">حذف</button></div>`).join('') || 'مفيش طلبات معلقة'); }
  async function delMyReq(k) { const x = (STATE.myReqs || [])[k]; if (!x || !confirm('حذف الطلب؟')) return; const r = await runServer('deleteMySaleRequest', x.id, STATE.password); toast(r.message, !r.success); if (r.success) openMyReqs(); }
  async function openDevices() { showLoader('جاري التحميل...'); const r = await runServer('listDevices', STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return; STATE.devs = r.list; openModal('📱 الأجهزة (' + r.list.length + ')', '<div style="font-size:12px;opacity:.8;margin-bottom:6px;">الجهاز المسجل بيدخل تلقائي من غير كلمة سر. لو موبايل ضاع اضغط إيقاف. ولو عايز تطلّع كل الأجهزة: <button class="btn btn-sm btn-danger" onclick="devKickAll()">طرد كل الأجهزة التانية</button><br>تقدر كمان تغيّر الحالة من تبويب الأجهزة في الشيت (امسح صف = يخرج الجهاز).</div>' + r.list.map((x, k) => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;">${esc(x.user)} · ${esc(x.label || '')} · ${esc(x.last)} · ${esc(x.status)} · <small>${esc(x.short)}</small> ${x.id === getDeviceId() ? '<b style="color:var(--gold);">📍 جهازك الحالي</b>' : `<button id="devB${k}" class="btn btn-sm ${x.status === 'نشط' ? 'btn-danger' : ''}" onclick="devSet(${k})">${x.status === 'نشط' ? 'إيقاف' : 'تفعيل'}</button>`}</div>`).join('')); }
  async function devKickAll() { if (!confirm('تطلّع كل الأجهزة التانية؟ كل واحد هيدخل تاني بالـPIN.')) return; const r = await runServer('revokeAllDevices', getDeviceId(), STATE.password); toast(r.message, !r.success); if (r.success) openDevices(); }
  async function devSet(k) { const x = (STATE.devs || [])[k]; if (!x) return; const st = x.status === 'نشط' ? 'موقوف' : 'نشط'; if (st === 'موقوف' && x.id === getDeviceId()) return toast('مينفعش توقف الجهاز اللي شغال عليه دلوقتي', true); if (st === 'موقوف' && window.__devArm !== k) { window.__devArm = k; const b = document.getElementById('devB' + k); if (b) { b.textContent = 'متأكد؟ اضغط تاني للإيقاف'; b.style.background = '#b91c1c'; } setTimeout(() => { if (window.__devArm === k) { window.__devArm = -1; const b2 = document.getElementById('devB' + k); if (b2) { b2.textContent = 'إيقاف'; b2.style.background = ''; } } }, 4000); return; } window.__devArm = -1; const r = await runServer('setDeviceStatus', x.id, st, STATE.password); toast(r.message, !r.success); if (r.success) openDevices(); }
  async function sendDayReport() { showLoader('جاري إعداد التقرير...'); const r = await runServer('sendDailyReportNow', STATE.password); hideLoader(); if (!r) return; openModal(r.success ? '✅ ' + r.message : '⚠️ ' + r.message, '<pre style="white-space:pre-wrap;font-size:13px;">' + esc(r.text || '') + '</pre>'); }
  async function loadReqMatch() { if (!STATE.password) return; try { const r = await runServerQuiet('getRequestMatchesData'); if (!r || !r.success) return; STATE.reqMatch = r.list || []; STATE.reqByCode = {}; STATE.reqMatch.forEach(m => m.products.forEach(q => { (STATE.reqByCode[q.code] = STATE.reqByCode[q.code] || []).push(m); })); const b = $('reqBell'); if (b) { b.style.display = STATE.reqMatch.length ? '' : 'none'; $('reqCnt').textContent = STATE.reqMatch.length; } try { renderPosProducts(); renderInventoryTable(); } catch (e) {} } catch (e) {} }
  function reqTag_(p) { const a = STATE.reqByCode && STATE.reqByCode[p.code]; if (!a || !a.length) return ''; return '<span title="طلب عميل" style="background:#7c3aed;color:#fff;border-radius:8px;padding:0 5px;font-size:10px;margin-left:4px;">🙋 ' + esc(a[0].cust || 'عميل') + (a.length > 1 ? ' +' + (a.length - 1) : '') + '</span>'; }
  function openReqMatches() { const L = STATE.reqMatch || []; if (!L.length) return toast('مفيش طلبات عملاء وصلت'); openModal('🙋 طلبات عملاء الصنف وصل', L.map((m, k) => '<div style="border-bottom:1px solid #334155;padding:8px 0;"><b>' + esc(m.item) + '</b><div style="font-size:12px;opacity:.85;">' + esc(m.cust) + ' ' + esc(m.phone) + ' • ' + esc(m.date) + '</div><div style="font-size:12px;color:#10b981;">متوفر: ' + m.products.map(q => esc(q.name) + ' (' + q.stock + ')').join('، ') + '</div><div class="flex-gap" style="margin-top:4px;">' + (waLink_(m.phone, 'أهلاً ' + (m.cust || '') + '، الصنف اللي طلبته (' + m.item + ') وصل عندنا 🌟') ? '<button class="btn btn-sm btn-primary" onclick="reqNotifyGo(' + k + ')">📲 ابعت واتساب</button>' : '') + '<button class="btn btn-sm" onclick="reqMark(' + k + ')">تم إبلاغ العميل</button></div></div>').join('')); }
  function reqNotifyGo(k) { const m = (STATE.reqMatch || [])[k]; if (!m) return; const u = waLink_(m.phone, 'أهلاً ' + (m.cust || '') + '، الصنف اللي طلبته (' + m.item + ') وصل عندنا 🌟'); if (u) window.open(u, '_blank'); }
  async function reqMark(k) { const m = (STATE.reqMatch || [])[k]; if (!m) return; const r = await runServer('updateShortageStatus', m.id, 'تم إبلاغ العميل بالتوافر 📲'); toast(r.message, !r.success); closeModal(); STATE.reqMatch.splice(k, 1); loadReqMatch(); }
  async function loadOwed() { if (!STATE.password) return; const r = await runServerQuiet('listOwedData'); if (!r || !r.success) return; STATE.owed = r.list; STATE.owedSrc = r.sources; const b = $('owedBell'); if (b) { b.style.display = r.list.length ? '' : 'none'; $('owedCnt').textContent = r.list.length; } }
  function owedSrcOpts_() { return (STATE.owedSrc || []).map(s => `<option value="${esc(s.v)}">${esc(s.l)}</option>`).join(''); }
  function openOwed() { const L = STATE.owed || []; openModal('💸 فلوس معلقة (' + L.length + ')', '<button class="btn btn-gold w-100" style="margin-bottom:8px;" onclick="owedForm()">➕ مبلغ معلق جديد</button>' + (L.map((x, k) => `<div style="border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;font-size:13px;"><div><b>${esc(x.payee)}</b> - ${esc(x.amount)} ج.م</div><div style="color:var(--muted);">${esc(x.note)} · سجّله ${esc(x.by)} ${esc(x.time)}</div>${x.paid ? `<div style="color:var(--gold);">✔ اتسجل سداده بواسطة ${esc(x.paidBy)} ${esc(x.paidAt)} - بانتظار اعتماد المدير</div>` : ''}<div class="flex-gap" style="margin-top:6px;">${x.paid ? '' : `<button class="btn btn-sm btn-success" onclick="owedPay(${k})">سجّل السداد</button>`}${STATE.isMaster ? `<button class="btn btn-sm btn-gold" onclick="owedApprove(${k})">اعتماد السداد</button>` : ''}</div></div>`).join('') || 'مفيش فلوس معلقة')); }
  function owedForm() { openModal('➕ مبلغ معلق جديد', '<div class="form-row"><label>لمين</label><input type="text" id="owPayee"></div><div class="form-row"><label>المبلغ (ج.م)</label><input type="number" id="owAmt"></div><div class="form-row"><label>ملاحظة</label><input type="text" id="owNote"></div><button class="btn btn-primary w-100" onclick="owedSave()">حفظ</button>'); }
  async function owedSave() { const a = [$('owPayee').value, $('owAmt').value, $('owNote').value]; closeModal(); bgSave('المبلغ المعلق', 'addOwedData', a, { ok: () => { loadOwed(); } }); }
  function owedPay(k) { const x = (STATE.owed || [])[k]; if (!x) return; openModal('سجّل سداد: ' + x.payee + ' - ' + x.amount + ' ج.م', '<div class="form-row"><label>سددت منين؟</label><select id="owSrc">' + owedSrcOpts_() + '</select></div><div style="font-size:12px;color:var(--muted);margin-bottom:6px;">ده تسجيل بس، الخصم من الحسابات بيتم لما المدير يعتمد.</div><button class="btn btn-success w-100" onclick="owedPayGo(' + k + ')">تأكيد إني سددت</button>'); }
  async function owedPayGo(k) { const x = (STATE.owed || [])[k]; if (!x) return; const s = $('owSrc').value; closeModal(); showLoader('جاري الحفظ...'); const r = await runServer('markOwedPaidData', x.id, s); hideLoader(); toast(r.message, !r.success); loadOwed(); }
  function owedApprove(k) { const x = (STATE.owed || [])[k]; if (!x) return; if (x.paid) { if (!confirm('اعتماد سداد ' + x.payee + ' ' + x.amount + ' ج.م وخصمه من الحسابات؟')) return; owedApproveGo(k, ''); return; } openModal('اعتماد سداد: ' + x.payee + ' - ' + x.amount + ' ج.م', '<div class="form-row"><label>الدفع من</label><select id="owSrc">' + owedSrcOpts_() + '</select></div><button class="btn btn-gold w-100" onclick="owedApproveGo(' + k + ',$(\'owSrc\').value)">اعتماد وخصم</button>'); }
  async function owedApproveGo(k, s) { const x = (STATE.owed || [])[k]; if (!x) return; closeModal(); showLoader('جاري الحفظ...'); const r = await runServer('approveOwedData', x.id, s); hideLoader(); toast(r.message, !r.success); loadOwed(); if (r.success) { loadCashDashboard(); loadSalesData(true); if (typeof vch === 'function') vch(r); } }
  async function openFixedExp() { const r = await runServer('getFixedExpensesData', STATE.password); if (srvFail_(r, 'خطأ')) return; STATE.fixedExp = r.list; openModal('🧾 مصاريف ثابتة شهرية (إجمالي ' + Number(r.total).toLocaleString('en-US') + ' ج)', '<div style="font-size:12px;opacity:.8;margin-bottom:6px;">كل مصروف نشط بيتخصم من صافي الربح عن كل شهر في شاشة الأرباح (إيجار، كهرباء، إنترنت...). مش بيمس الدرج.</div>' + (r.list.map((x, k) => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;">${esc(x.name)} - <b>${esc(x.amount)}</b> ج ${x.active ? '' : '(موقوف)'} ${STATE.isMaster ? `<button class="btn btn-sm" onclick="fixedEdit(${k})">تعديل</button>` : ''}</div>`).join('') || 'مفيش') + (STATE.isMaster ? '<div class="form-row" style="margin-top:8px;"><label>الاسم</label><input type="text" id="fxName"></div><div class="form-row"><label>المبلغ الشهري</label><input type="number" id="fxAmt"></div><div class="form-row"><label><input type="checkbox" id="fxAct" checked> نشط</label></div><button class="btn btn-gold w-100" onclick="fixedSave()">حفظ</button>' : '')); }
  function fixedEdit(k) { const x = (STATE.fixedExp || [])[k]; if (!x) return; $('fxName').value = x.name; $('fxAmt').value = x.amount; $('fxAct').checked = x.active; }
  async function fixedSave() { const a = [$('fxName').value, $('fxAmt').value, $('fxAct').checked]; const r = await runServer('saveFixedExpenseData', a[0], a[1], a[2], STATE.password); toast(r.message, !r.success); if (r.success) { closeModal(); openFixedExp(); } }
  async function loadItemStats() { const f = $('prFrom').value, t = $('prTo').value || f; if (!f) { toast('اختر الشهر', true); return; } $('itemStatsBox').innerHTML = 'جاري الحساب...'; const r = await runServer('getItemStatsData', f, t, STATE.password); if (!r || !r.success) { $('itemStatsBox').innerHTML = esc((r && r.message) || 'تعذر'); return; } const n = v => Number(v).toLocaleString('en-US'); $('itemStatsBox').innerHTML = '<h4>📈 ربح كل صنف (الأعلى ربح أولاً)</h4><div class="table-wrap"><table><thead><tr><th>الصنف</th><th>مرات</th><th>مبيعات</th><th>تكلفة</th><th>الربح</th></tr></thead><tbody>' + (r.profit.map(x => `<tr><td>${esc(x.name)}${x.unk ? ' <small title="بدون تكلفة معروفة">⚠️</small>' : ''}</td><td>${x.n}</td><td>${n(x.rev)}</td><td>${n(x.cost)}</td><td style="font-weight:700;color:${x.profit >= 0 ? 'var(--success)' : 'var(--danger)'};">${n(x.profit)}</td></tr>`).join('') || '<tr><td colspan="5">لا مبيعات</td></tr>') + '</tbody></table></div><div style="font-size:.8em;opacity:.8;">⚠️ = فيه مبيعات للصنف بدون تكلفة معروفة (الربح هنا أعلى من الحقيقي)</div><h4>🐌 الأصناف الراكدة (عندك مخزون ومش بتتباع)</h4><div class="table-wrap"><table><thead><tr><th>الصنف</th><th>المخزون</th><th>قيمته</th><th>من آخر بيع</th></tr></thead><tbody>' + (r.slow.map(x => `<tr><td>${esc(x.name)}</td><td>${x.stock}</td><td>${n(x.value)}</td><td>${x.days >= 9999 ? 'ما اتباعش' : x.days + ' يوم'}</td></tr>`).join('') || '<tr><td colspan="4">لا شيء</td></tr>') + '</tbody></table></div>'; }
  function tbTick() { offersRender(); const u = $('tbUrgent'); const ur = STATE.tbUrgent || []; if (u) { if (!ur.length) u.style.display = 'none'; else { const x = ur[0]; u.style.display = ''; u.onclick = null; u.innerHTML = '<div>' + esc(x.title) + (ur.length > 1 ? ' <small>(+' + (ur.length - 1) + ' كمان)</small>' : '') + '</div><div style="margin-top:4px;" class="flex-gap"><button class="btn btn-sm btn-success" onclick="tbAct(\'ok\')">✅ تأكيد</button><button class="btn btn-sm" onclick="tbAct(\'snooze\')">⏰ تأجيل</button><button class="btn btn-sm" onclick="tbAct(\'ignore\')">✖ تجاهل</button></div>'; } } const b = $('topBar'); if (b) b.style.display = ((STATE.offCards || []).length || ur.length) ? '' : 'none'; }
  async function loadTopBar() { if (!STATE.password) return; const r = await runServerQuiet('getTopBarData'); if (!r || !r.success) return; STATE.tbOffers = r.offers || []; STATE.myDeds = r.myDeds || []; STATE.tbUrgent = STATE.isMaster ? (r.urgent || []) : []; STATE.absList = r.absList || []; STATE.absMeta = r.absMeta || {}; tbTick(); try { if (typeof absCard_ === 'function') absCard_(); } catch (e) {} try { nfPrefetch_(); } catch (e) {} }
  /* 172: تحميل مسبق لكل اللي الشاشات بتقراه — يتخزن محليًا وتفتح بيه أوفلاين */
  var _prefAt = 0, _prefBusy = false;
  async function nfPrefetch_(force) {
    try {
      if (_prefBusy) return; if (!force && Date.now() - _prefAt < 15 * 60000) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!STATE.password) return;
      _prefBusy = true;
      /* 173: كل القراءات ما عدا الأرشيف — الأرشيف بيفضل بيتقري عند الطلب بس */
      var fns = ['getProductsData','getAllCustomers','getCashDashboardData','getCashExpectedData','getCashLedgerData','getSuppliersData','getMyPermsData','getPermissionsData','getFixedExpensesData','getMoneySectionsData','getItemHistoryData','getProductScoresData','getFreeItemsData','getSkuGroupsData','getSharedSkuGroupsData','getDamagedData','getRequestsData','getRequestsBadgeData','getRequestMatchesData','getRecentEntriesData','getRecentInvoicesBundle','getRecentVouchersData','getNoteMoneyData','getMyPayData','getPayrollSettingsData','getTopBarData','getAutoOffersInfoData','getSmartInsights','getSmartSuggestions','getExternalLinksData','getEmpLookupData','getAdminLog','getTelegramConfigData','getCustArchiveSummaryAll'];
      var map = {}, i;
      /* 3 في نفس الوقت — أسرع من واحد ورا التاني، وأخف من الكل مرة واحدة */
      for (i = 0; i < fns.length; i += 3) {
        var grp = fns.slice(i, i + 3);
        await Promise.all(grp.map(function (fn) {
          return Promise.resolve(runServerQuiet(fn)).then(function (r) { map[fn] = !!(r && r.success !== false); }, function () { map[fn] = false; });
        }));
      }
      _prefAt = Date.now();
      try { localStorage.setItem('nf_pref', JSON.stringify({ at: _prefAt, map: map })); } catch (e) {}
    } finally { _prefBusy = false; }
  }
  window.nfPrefetch_ = nfPrefetch_;
  async function offerMgr() { if (!STATE.isMaster) return; const L = STATE.tbOffers || []; openModal('🔥 عروض الشريط', (L.map(o => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;">${esc(o.text)} ${o.endMs ? '(لحد ' + new Date(o.endMs).toLocaleString('ar-EG') + ')' : ''} <button class="btn btn-sm btn-danger" onclick="offerStop(${o.row})">إيقاف</button></div>`).join('') || 'مفيش عروض') + '<div class="form-row" style="margin-top:8px;"><label>نص العرض</label><input type="text" id="ofTxt" maxlength="140"></div><div class="form-row"><label>مدته بالساعات (فاضي = بدون عد تنازلي)</label><input type="number" id="ofHrs"></div><button class="btn btn-gold w-100" onclick="offerSave()">إضافة</button><div class="form-row" style="margin-top:10px;"><label>⭐ كود الصنف المميز (فاضي = لا شيء)</label><input type="text" id="ofFeat"></div><button class="btn w-100" onclick="featuredSet()">حفظ الصنف المميز</button>'); }
  async function giftOfferMgr() { if (!STATE.isMaster) return; const r = await runServer('listGiftOffersData', STATE.password); const L = STATE.goList = (r && r.offers) || []; const op = (STATE.products || []).map(p => '<option value="' + esc(p.code) + '">' + esc(p.name) + ' (مخزون ' + p.stock + ')</option>').join('');
    openModal('🎁 عروض الهدايا', (L.map((o, gi) => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;">🎁 ${esc(o.giftName)} × ${o.qty} • كود <b style="font-family:monospace;">${esc(o.code || '-')}</b> <button class="btn btn-sm" onclick="giftOfferImg(${gi})">🖼️ صورة QR</button> • ${o.trig.length ? 'مع ' + esc(o.trigNames.join('، ')) + ' (' + o.minQty + ' على الأقل)' : 'على أي فاتورة'} • ${o.startMs ? 'من ' + new Date(o.startMs).toLocaleString('ar-EG') + ' ' : ''}لحد ${new Date(o.endMs).toLocaleString('ar-EG')} <button class="btn btn-sm btn-danger" onclick="giftOfferStop('${esc(o.id)}')">إيقاف</button></div>`).join('') || 'مفيش عروض هدايا شغالة') +
    '<div class="form-row" style="margin-top:8px;"><label>منتج الهدية: الصنف اللي هيتحط في الفاتورة مجاناً (سعر صفر وتكلفته مصاريف عروض)</label><select id="goGift"><option value="">اختار</option>' + op + '</select></div>' +
    '<div class="form-row"><label>كمية الهدية: كام قطعة هدية في الفاتورة</label><input type="number" id="goQty" value="1" min="1"></div>' +
    '<div class="form-row"><label>المنتجات المرتبطة (اختياري): أكواد منتجات مفصولة بفاصلة. لو فاضي العرض بيظهر على أي فاتورة. لو مكتوبة، العرض بيظهر بس لما واحد منها يبقى في السلة</label><input type="text" id="goTrig" placeholder="مثال: 1001,1002"></div>' +
    '<div class="form-row"><label>أقل عدد من المنتجات المرتبطة في السلة عشان العرض يظهر (بيتحسب لو كتبت منتجات مرتبطة)</label><input type="number" id="goMin" value="1" min="1"></div>' +
    '<div class="form-row"><label>بداية العرض (اختياري). فاضي = من دلوقتي</label><input type="datetime-local" id="goStart"></div>' +
    '<div class="form-row"><label>نهاية العرض (مطلوب). بعدها العرض بيختفي من الشريط لوحده</label><input type="datetime-local" id="goEnd"></div>' +
    '<button class="btn btn-gold w-100" onclick="giftOfferSave()">إضافة عرض هدية</button>'); }
  function giftOfferImg(i) { const o = (STATE.goList || [])[i]; if (!o || !o.code) return toast('العرض ده من غير كود', true); const cv = buildCouponCanvas({ code: o.code, offer: 1, store: '', expiry: new Date(o.endMs).toLocaleString('en-GB', { hour12: false }).slice(0, 17).replace(',', ''), gift: { name: o.giftName, qty: o.qty, buyCode: o.trig.length ? 'x' : '', buyName: (o.trigNames || []).join(' أو '), buyQty: o.minQty } }); const u = cv.toDataURL('image/png'); cv.width = cv.height = 0; cpViewClose(); const ov = document.createElement('div'); ov.id = 'cpViewOv'; ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;overflow:auto;'; ov.onclick = e => { if (e.target === ov) cpViewClose(); }; const im = document.createElement('img'); im.src = u; im.alt = 'gift offer'; im.style.cssText = 'width:100%;max-width:440px;height:auto;background:#fff;border-radius:6px;'; const t = document.createElement('div'); t.textContent = 'اضغط مطوّلاً على الصورة واختار حفظ الصورة'; t.style.cssText = 'color:#fff;font-size:14px;margin-top:12px;text-align:center;'; const b = document.createElement('button'); b.textContent = '✕ إغلاق'; b.className = 'btn'; b.style.cssText = 'margin-top:12px;'; b.onclick = cpViewClose; ov.appendChild(im); ov.appendChild(t); ov.appendChild(b); document.body.appendChild(ov); }
  async function giftOfferSave() { const ms = id => { const v = $(id).value; return v ? new Date(v).getTime() : 0; }; const r = await runServer('saveGiftOfferData', $('goGift').value, $('goQty').value, $('goTrig').value, $('goMin').value, ms('goStart'), ms('goEnd'), STATE.password); toast(r.message + (r.code ? ' • الكود: ' + r.code : ''), !r.success); if (r.success) { closeModal(); STATE.offCodes = null; offersSoon(); giftOfferMgr(); } }
  async function giftOfferStop(id) { const r = await runServer('stopGiftOfferData', id, STATE.password); toast(r.message, !r.success); if (r.success) { closeModal(); STATE.offCodes = null; offersSoon(); } }
  async function offerSave() { const r = await runServer('saveOfferData', $('ofTxt').value, $('ofHrs').value, STATE.password); toast(r.message, !r.success); if (r.success) { closeModal(); await loadTopBar(); } }
  async function offerStop(row) { const r = await runServer('stopOfferData', row, STATE.password); toast(r.message, !r.success); if (r.success) { closeModal(); await loadTopBar(); } }
  async function tbAct(a) { const x = (STATE.tbUrgent || [])[0]; if (!x) return; if (a === 'ok') { if (/^att:/.test(x.key)) { const pr = x.key.split(':'); const r0 = await runServer('decideAttendanceData', pr[1], pr.slice(2).join(':'), true, STATE.password); toast(r0.message, !r0.success); if (r0.success) { STATE.tbUrgent.shift(); tbTick(); loadTopBar(); } return; } if (/سداد/.test(x.title)) { await loadOwed(); openOwed(); } else if (x.type === 'drawer') openSmartPanel(); else { switchTab('requests', $('navReq')); } return; } const r = await runServer('smartAction', x.key, a, STATE.password); if (r && r.success) { STATE.tbUrgent.shift(); tbTick(); loadTopBar(); } else toast((r && r.message) || 'خطأ', true); }
  function offerKey(k) { return STATE.offDis && STATE.offDis[k] && STATE.offDis[k] > Date.now(); }
  function offerBuild() {
    const L = [], h = STATE.custHint, cart = STATE.cart || [], gross = cart.reduce((a, it) => a + (it.price > 0 ? it.price * it.qty : 0), 0), now = Date.now();
    (STATE.myDeds || []).forEach(d => L.push({ k: 'ded:' + d.id, icon: '💸', title: 'اتخصم منك ' + d.amount + ' ج (' + d.type + ')', sub: d.time + (d.note ? ' | ' + d.note : ''), btns: [['علمت ✅', () => dedAck(d.id, 'ok')], ['🔁 أطلب إعادة نظر', () => dedAck(d.id, 'resubmit')]] }));
    const phOk_ = String($('posCustPhone') ? $('posCustPhone').value : '').replace(/\D/g, '').length >= 10 && !($('posGuestCheck') && $('posGuestCheck').checked && false);
    (STATE.tbOffers || []).filter(o => (!o.endMs || o.endMs > now) && !(o.kind === 'cust' && !phOk_) && !(o.kind === 'adm' && !STATE.isMaster)).forEach(o => { let c = ''; if (o.endMs) { const m = Math.max(0, Math.floor((o.endMs - now) / 60000)), d = Math.floor(m / 1440), hh = Math.floor((m % 1440) / 60); c = '⏳ باقي ' + (d ? d + ' يوم ' : '') + hh + ' س ' + (m % 60) + ' د'; } if (o.kind === 'cust') { if (o.first) return; const gr_ = (STATE.cart || []).reduce((a, c) => a + Math.max(0, Number(c.price) || 0) * (c.qty || 1), 0); if (o.amt && gr_ < o.amt) return; L.push({ k: 'st:c:' + o.pct + ':' + o.amt, icon: '🔥', title: o.text, sub: 'قبول يطبق الخصم على السلة (مش تحت حد سعر العرض)', ok: () => applyPct(o.pct, '') }); } else if (o.code) L.push({ k: 'st:a:' + o.code + ':' + o.disc, icon: '🔥', title: o.text, sub: 'اضغط قبول يضيفه للسلة بسعر العرض', ok: () => offerAddCart(o.code, o.disc) }); else L.push({ k: 'st:' + o.row, icon: '🔥', title: o.text, sub: c, store: 1 }); });
    if (h && h.firstTime && h.discountPct > 0 && cart.length && !($('posGuestCheck') && $('posGuestCheck').checked)) L.push({ k: 'firstinfo:' + h.discountPct, icon: '🎟️', title: 'عميل جديد: أول فاتورة من غير خصم', sub: 'بعد البيع بيتولد له كوبون ' + h.discountPct + '% للفاتورة الجاية (بيتبعت واتساب)', store: 1 });
    if (h && !h.firstTime) {
      (h.coupons || []).filter(k => !k.gift).forEach(k => { if (cart.length) L.push({ k: 'cp:' + k.code, icon: '🎟️', title: 'كوبون ' + k.pct + '%', sub: 'كود ' + k.code, ok: () => applyPct(k.pct, k.code) }); });
      const rate = h.redeem || 1, maxP = Math.min(Math.max(0, STATE.selectedCustPoints || h.pts || 0), Math.floor((h.giftMax || 0) / rate), Math.floor(gross / rate));
      if (cart.length && maxP >= 1) L.push({ k: 'pts:' + maxP, icon: '⭐', title: 'يستبدل ' + maxP + ' نقطة', sub: '= خصم ' + Math.round(maxP * rate) + ' ج (حد الهدية ' + (h.giftMax || 0) + ' ج)', ok: () => { const e = $('posRedeemPts'); if (e) { e.value = maxP; renderCart(); toast('اتطبق استبدال ' + maxP + ' نقطة'); } } });
      if (h.offerAmount > 0 && gross >= h.offerAmount) L.push({ k: 'inv:' + h.offerPct, icon: '🏷️', title: 'عرض الفاتورة ' + h.offerPct + '%', sub: 'الفاتورة وصلت ' + h.offerAmount + ' ج', ok: () => applyPct(h.offerPct, '') });
    }
    if (h && !STATE.couponUsed) (h.coupons || []).filter(k => k.gift).forEach(k => L.push({ k: 'cg:' + k.code, icon: '🎁', title: 'هدية في محفظة العميل: ' + k.gift.name + (k.gift.qty > 1 ? ' × ' + k.gift.qty : ''), sub: 'كود ' + k.code + (k.gift.buyCode ? ' • بشرط شراء ' + k.gift.buyQty + ' × ' + k.gift.buyName : ''), ok: () => applyCouponCode_(k.code) }));
    (STATE.offGifts || []).filter(g => !(g.endMs && g.endMs <= now) && !cart.some(c => c.isGift && c.giftOffer === g.id)).forEach(g => L.push({ k: 'gf:' + g.id, icon: '🎁', title: 'هدية مجانية: ' + g.name + (g.qty > 1 ? ' × ' + g.qty : ''), sub: (g.trig ? 'مع المنتجات المرتبطة' : 'على أي فاتورة') + ' • لحد ' + new Date(g.endMs).toLocaleString('ar-EG') + ' • سعر صفر (مصاريف عروض)', ok: () => addGiftOffer_(g) }));
    (STATE.offTogether || []).forEach(x => L.push({ k: 'tg:' + x.code, icon: '🛒', title: 'بيتباع غالباً مع السلة: ' + x.name, sub: x.price + ' ج ' + (x.grp ? '(مرتبط بالسلة)' : '(اتباع معاها ' + x.n + ' مرة)') + (x.pct ? ' • اعرضه بخصم ' + x.pct + '% = ' + x.to + ' ج' : ''), ok: () => addToCart(x.code) }));
    if (STATE.offFeatured && !cart.some(c => c.code === STATE.offFeatured.code)) L.push({ k: 'ft:' + STATE.offFeatured.code, icon: '⭐', title: 'صنف مميز: ' + STATE.offFeatured.name, sub: STATE.offFeatured.price + ' ج', ok: () => addToCart(STATE.offFeatured.code) });
    return L.filter(c => !offerKey(c.k));
  }
  function offersRender() {
    const el = $('tbCards'); if (!el) return; const L = STATE.offCards = (STATE.user && $('tab-pos') && $('tab-pos').classList.contains('active')) ? offerBuild() : []; STATE.offFn = L;
    if (!L.length) { el.style.display = 'none'; return; } el.style.display = 'flex';
    const hh_ = L.map(c => c.k + c.title + c.sub).join('|'); if (el._h === hh_) return; el._h = hh_;
    el.innerHTML = L.map((c, i) => `<div style="flex:0 0 auto;min-width:210px;max-width:260px;background:var(--card,#111827);border:1px solid var(--gold,#f59e0b);border-radius:10px;padding:8px;display:flex;flex-direction:column;justify-content:space-between;text-align:right;"><div style="font-size:13px;font-weight:800;">${c.icon} ${esc(c.title)}</div><div style="font-size:11px;color:var(--muted);margin:2px 0;">${esc(c.sub || '')}</div>${c.store ? '' : c.btns ? `<div class="flex-gap">${c.btns.map((b, j) => `<button class="btn btn-sm ${j ? '' : 'btn-success'}" onclick="offerBtn(${i},${j})">${b[0]}</button>`).join('')}</div>` : `<div class="flex-gap"><button class="btn btn-sm btn-success" onclick="offerAct(${i},'ok')">✅ قبول</button><button class="btn btn-sm" onclick="offerAct(${i},'snooze')">⏰ تأجيل</button><button class="btn btn-sm btn-danger" onclick="offerAct(${i},'no')">✖ رفض</button></div>`}</div>`).join('');
  }
  function offerAct(i, a) { const c = (STATE.offFn || [])[i]; if (!c) return; STATE.offDis = STATE.offDis || {}; if (a === 'ok') { try { c.ok(); } catch (e) { toast('تعذر التطبيق', true); } STATE.offDis[c.k] = Date.now() + 3600000; } else STATE.offDis[c.k] = Date.now() + (a === 'snooze' ? 600000 : 8 * 3600000); tbTick(); }
  let _offT = null;
  function addGiftOffer_(g) { if ((STATE.cart || []).some(c => c.isGift && c.giftOffer === g.id)) return; const gp_ = STATE.products.find(x => x.code === g.code); STATE.cart.push({ code: g.code, name: '🎁 هدية: ' + g.name, category: gp_ ? gp_.category : '', price: 0, maxStock: gp_ ? gp_.stock : g.stock, qty: g.qty, discount: 0, isCustom: false, isGift: true, giftOffer: g.id }); renderCart(); toast('🎁 اتضافت الهدية: ' + g.name + ' بسعر صفر (التكلفة مصاريف عروض)'); }
  function removeGiftOffer_(i) { const it = STATE.cart[i]; if (!it || !it.giftOffer) return; if (STATE.offDis) delete STATE.offDis['gf:' + it.giftOffer]; STATE.cart.splice(i, 1); renderCart(); tbTick(); }
  function offersSoon() { clearTimeout(_offT); _offT = setTimeout(async () => { const codes = (STATE.cart || []).filter(c => !c.isCustom && !c.isGift).map(c => c.code + '*' + c.qty).join(','); if (codes !== STATE.offCodes) { STATE.offCodes = codes; const r = await runServerQuiet('getOfferCardsData', codes); STATE.offTogether = (r && r.success) ? r.together : []; STATE.offFeatured = (r && r.success) ? r.featured : null; STATE.offGifts = (r && r.success) ? (r.gifts || []) : []; if (r && r.success) { const ids_ = {}; STATE.offGifts.forEach(g => { ids_[g.id] = 1; }); const n0_ = STATE.cart.length; STATE.cart = STATE.cart.filter(c => !(c.isGift && c.giftOffer) || ids_[c.giftOffer]); if (STATE.cart.length !== n0_) { toast('اتشالت هدية عرض لأن الشرط مبقاش متحقق', true); renderCart(); } } } if (!STATE.offFetched) { STATE.offFetched = 1; const r2 = await runServerQuiet('getOfferCardsData', ''); STATE.offFeatured = (r2 && r2.success) ? r2.featured : null; } tbTick(); }, 500); }
  async function featuredSet() { const r = await runServer('saveFeaturedData', $('ofFeat').value, STATE.password); toast(r.message, !r.success); }
  function offerBtn(i, j) { const c = (STATE.offFn || [])[i]; if (c && c.btns && c.btns[j]) c.btns[j][1](); }
  async function dedAck(id, ch) { let note = ''; if (ch === 'resubmit') { note = prompt('اكتب سبب طلب إعادة النظر (اختياري):') || ''; } const r = await runServer('ackDeductionData', id, ch, note, STATE.password); toast(r.message, !r.success); if (r.success) { STATE.myDeds = (STATE.myDeds || []).filter(d => d.id !== id); tbTick(); loadTopBar(); } }
  async function openMyPay() { const r = await runServer('getMyPayData', STATE.password); if (srvFail_(r, 'خطأ')) return; if (r.none) return openModal('💰 راتبي', 'مفيش بيانات راتب لحسابك.'); const n = v => Number(v).toLocaleString('en-US'), s = r.stats; openModal('💰 راتبي - ' + esc(r.name) + ' (' + r.month + ')', `<div style="line-height:1.9;font-size:14px;"><div>الراتب الأساسي: <b>${n(r.base)}</b> ج (اليوم ${n(r.daily)} ج، ${r.workDays} يوم)</div><div>خصومات: <b>${n(s.deductions)}</b> | سلف: <b>${n(s.advances)}</b> | بضاعة: <b>${n(s.goods)}</b> | مدفوع: <b>${n(s.paid)}</b></div><div style="font-size:16px;">المتبقي: <b style="color:var(--gold);">${n(s.remaining)}</b> ج</div><div>حضور مؤكد: <b>${r.attendance.present}</b> من ${r.attendance.expectedDays} يوم عمل فات ${r.attendance.pending ? '(وفيه ' + r.attendance.pending + ' بانتظار تأكيد المدير)' : ''}</div><div>أيام الغياب (بدون وردية مؤكدة): <b>${r.absences}</b> ${r.attendance.absentDates.length ? '<small>' + r.attendance.absentDates.join(' ، ') + '</small>' : ''}</div><div style="font-size:11px;opacity:.7;">الحضور = فتحك للوردية بنفسك وتأكيد المدير. محسوب من ${r.attendance.trackingSince}، والإجازة الأسبوعية مستثناة.</div></div><h4>آخر الحركات</h4>` + (r.events.map(e => `<div style="border-bottom:1px solid var(--border);padding:4px 0;font-size:12px;">${esc(e.date)} - ${esc(e.type)} <b>${n(e.amount)}</b> ج ${esc(e.notes)}</div>`).join('') || 'لا حركات')); }
  async function openAutoOffers() {
    showLoader('جاري الحساب...'); const r = await runServer('getAutoOffersInfoData', STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return;
    const S = r.s, v = (k, d) => (S[k] === '' || S[k] === undefined) ? d : S[k], on = k => !/^(0|false|off)$/i.test(String(v(k, '1'))), inp = (k, d, lb) => `<div class="form-row"><label>${lb}</label><input type="number" id="ao_${k}" value="${esc(String(v(k, d)))}"></div>`, chk = (k, lb) => `<label style="display:block;margin-top:8px;font-weight:700;"><input type="checkbox" id="ao_${k}" ${on(k) ? 'checked' : ''}> ${lb}</label>`;
    const i = r.info, L = r.learn, dn = ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
    const lh = L ? `<div style="font-size:12px;margin-top:6px;">اللي اتعلمه من الفواتير: ${L.pairs.length ? L.pairs.map(x => esc(x.a) + ' + ' + esc(x.b) + ' (' + x.n + ' مرة)').join(' | ') : 'مفيش أزواج متكررة لسه'}<br>أيام الأسبوع (مبيعات): ${L.weekdays.map((x, k) => dn[k] + ' ' + x).join(' • ')}<br>الأكتر مبيعاً: ${L.top.map(x => esc(x.n) + ' ' + x.c).join(' | ')}</div>` : '<div style="font-size:12px;">التعلم مقفول</div>';
    openModal('🤖 عروض تلقائية ذكية', `<div style="font-size:12px;line-height:1.8;background:var(--surface-2);padding:8px;border-radius:8px;">متوسط هامش الربح (${esc(i.avgSrc || '')}): <b>${i.avgMargin}%</b> • أقل هامش مسموح: <b>${i.minMargin}%</b> • أقصى خصم آمن: <b>${i.safePct}%</b><br>خصومات النهارده: <b>${i.todayDisc}</b> من <b>${i.dailyCap}</b> ج ${i.capHit ? '⛔ السقف خلص' : ''}</div>
    <div style="margin:8px 0;font-size:13px;"><b>العروض الشغالة دلوقتي:</b><br>${r.offers.length ? r.offers.map(esc).join('<br>') : 'مفيش'}${r.notes.length ? '<br><small>' + r.notes.map(esc).join(' • ') + '</small>' : ''}</div>
    ${inp('aoMinMargin', 10, 'أقل هامش ربح مسموح بعد أي عرض (%)')}${inp('aoDailyCap', 300, 'سقف الخصم اليومي (ج) 0 = من غير سقف')}${inp('smartGiftMax', 50, 'سقف الهدية (ج)')}
    ${chk('aoNewOn', '🆕 عميل جديد (كوبون على الفاتورة التانية)')}${inp('aoNewPct', 10, 'نسبة كوبون الفاتورة التانية %')}${inp('cpNewDays', 30, 'صلاحية الكوبون (يوم)')}
    ${chk('aoInvOn', '🧾 حجم الفاتورة')}${inp('aoInvAmt', 1000, 'لما الفاتورة تعدي (ج)')}${inp('aoInvPct', 5, 'الخصم %')}
    ${chk('aoAbsOn', '👋 عميل قديم غايب')}${inp('aoAbsDays', 30, 'غايب كام يوم')}${inp('aoAbsPct', 5, 'الخصم %')}
    ${chk('aoPtsOn', '⏳ قرب انتهاء النقاط')}${inp('aoPtsDays', 14, 'قبل الانتهاء بكام يوم')}${inp('aoPtsGift', 20, 'قيمة الهدية (ج)')}
    ${chk('aoBunOn', '🤝 منتجين بيتباعوا سوا')}${inp('aoBunGift', 10, 'خصم على الأرخص (ج)')}${inp('aoBunPct', 20, 'أقصى خصم % على المنتج المقترح في السلة (يتقلل تلقائي لحد الهامش)')}
    ${chk('aoDeadOn', '🧹 تصفية راكد')}${inp('aoDeadDays', 60, 'راكد من كام يوم')}${inp('aoDeadPct', 15, 'الخصم %')}
    <div style="margin-top:10px;font-weight:800;">⭐ درجة المنتج (0-100)</div><div style="font-size:12px;opacity:.85;line-height:1.7;">الدرجة = متوسط مرجّح لأربع حاجات، كل واحدة من 0 لـ 1: الكمية (المخزون ÷ المرجع)، الأقدمية (أيام من آخر بيع ÷ المرجع)، الربح (هامش الصنف ÷ المرجع)، الارتباط (عدد المنتجات اللي بيتباع معاها ÷ المرجع). الأعلى = يستاهل يتدفع في العروض. اللي مخزونه صفر = 0.</div>
    ${inp('psWStock', 30, 'وزن الكمية')}${inp('psWAge', 30, 'وزن الأقدمية')}${inp('psWProfit', 25, 'وزن الربح')}${inp('psWLink', 15, 'وزن الارتباط')}
    ${inp('psStockRef', 10, 'مرجع الكمية (قطعة تاخد 100%)')}${inp('psAgeRef', 60, 'مرجع الأقدمية (يوم)')}${inp('psProfitRef', 30, 'مرجع الربح (هامش %)')}${inp('psLinkRef', 3, 'مرجع الارتباط (عدد منتجات)')}
    ${chk('aoLearnOn', '📈 التعلم التلقائي (إحصاءات بس، بيقترح ومبيغيرش حاجة)')}${lh}
    <div class="flex-gap" style="margin-top:10px;"><button class="btn btn-gold" onclick="saveAutoOffers()">حفظ</button><button class="btn btn-sm" onclick="resetAutoLearn()">إعادة ضبط التعلم</button></div>`);
  }
  async function saveAutoOffers() { const o = {}; document.querySelectorAll('[id^="ao_"]').forEach(e => { o[e.id.slice(3)] = e.type === 'checkbox' ? (e.checked ? '1' : '0') : e.value; }); const r = await runServer('saveStoreSettings', o, STATE.password); toast(r.success ? 'اتحفظت الإعدادات ✅' : r.message, !r.success); if (r.success) { await openAutoOffers(); try { loadTopBar(); loadScores_(); } catch (_) {} } }
  async function resetAutoLearn() { if (!confirm('تصفير التعلم؟ مفيش بيانات هتتمسح.')) return; const r = await runServer('resetAutoLearnData', STATE.password); toast(r.message, !r.success); openAutoOffers(); }
  async function openSheetsArchive() {
    showLoader('جاري الحساب...'); const r = await runServer('sheetsArchivePreviewData', STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return;
    const rows = r.list.map(x => `<div style="padding:4px 0;border-bottom:1px solid var(--border);"><b>${esc(x.label)}</b> (${esc(x.sheet)}): ${x.total} سطر، هيتأرشف ${x.toMove} (الأقدم من ${x.keepMonths} شهور)</div>`).join('');
    const arch = (r.archives || []).map(a => `<div class="flex-gap" style="padding:3px 0;"><span style="flex:1;">${esc(a.tab)} (${a.rows})</span><button class="btn btn-sm" onclick="restoreSheetsArchive('${jsAttr(a.tab)}')">↩️ رجّع</button></div>`).join('') || '<div style="color:var(--muted);">لسه مفيش أرشيف</div>';
    openModal('🗄️ أرشفة السجلات القديمة', `<div style="font-size:13px;line-height:1.7;">بتنقل السجلات القديمة (طلبات محسومة، سجل الأصناف الحرة، سجل الجرد) لشيت الأرشيف، تاب لكل شهر، بعد نسخ والتأكد من كل سطر. المبيعات والعملاء والمخزن والكاش مش بتتلمس هنا (دي ليها زر النقل الشهري بتاعها).</div>${rows}<button class="btn btn-gold w-100" style="margin:8px 0;" onclick="runSheetsArchive()">انقل دلوقتي</button><div style="font-weight:700;color:var(--gold);">الأرشيف الحالي</div>${arch}`);
  }
  async function runSheetsArchive() { if (!confirm('هتنقل السجلات القديمة للأرشيف بعد التأكد. متأكد؟')) return; showLoader('جاري النقل والتحقق...'); const r = await runServer('sheetsArchiveRunData', STATE.password); hideLoader(); toast(r.message, !r.success); openSheetsArchive(); }
  async function restoreSheetsArchive(tab) { if (!confirm('هترجّع سطور ' + tab + ' للشيت الأصلي؟ (الأرشيف هيفضل زي ما هو)')) return; showLoader('جاري الاسترجاع...'); const r = await runServer('sheetsArchiveRestoreData', tab, STATE.password); hideLoader(); toast(r.message, !r.success); }
  async function loadCouponsTab() { if (!window.NAFE_API && !STATE.appUrl) { try { const u_ = await runServer('getAppUrlData'); if (u_ && u_.url) STATE.appUrl = u_.url; } catch (_) {} } const r = await runServer('listCouponsData', STATE.password); if (srvFail_(r, 'خطأ')) return; renderCouponList_(r.list || []); if (STATE.isMaster) { try { const g_ = await runServerQuiet('listGiftOffersData', STATE.password), L_ = (g_ && g_.offers) || []; if (L_.length && $('cpList')) $('cpList').insertAdjacentHTML('beforeend', '<div style="margin-top:8px;font-size:13px;">' + L_.map(o => '<div style="border-top:1px solid var(--border);padding:5px 0;">🎁 <b>هدية</b>: ' + esc(o.giftName) + ' × ' + o.qty + ' • كود <b style="font-family:monospace;">' + esc(o.code || '-') + '</b>' + (o.endMs ? ' • ينتهي ' + new Date(o.endMs).toLocaleDateString('en-GB') : '') + '</div>').join('') + '</div>'); } catch (_) {} } }
  function renderCouponList_(list) {
    STATE.cpListData = list; const act = list.filter(c => !c.off).length;
    $('cpList').innerHTML = list.length ? '<button class="btn btn-gold" style="width:100%;" onclick="openCpPage()">🎟️ الكوبونات وكروت الدعوات (' + act + ' شغّال' + (list.length > act ? ' + ' + (list.length - act) + ' معطّل' : '') + ')</button>' : 'مفيش كوبونات';
    if ($('cpPageOv')) cpPageRender_();
  }
  function cpPageClose() { const o = $('cpPageOv'); if (o) o.remove(); try { if (history.state && history.state.cpp) { STATE.cpSkipPop = true; history.back(); } } catch (_) {} }
  function openCpPage() {
    if ($('cpPageOv')) return; const o = document.createElement('div'); o.id = 'cpPageOv'; o.style.cssText = 'position:fixed;inset:0;z-index:9000;background:var(--bg,#0b1220);overflow:auto;padding:10px;'; document.body.appendChild(o); STATE.cpShowOff = (STATE.cpListData || []).filter(c => !c.off && !c.hidden).length === 0; cpPageRender_();
    try { history.pushState({ cpp: 1 }, ''); window.addEventListener('popstate', cpPop_); } catch (_) {}
  }
  function cpPop_() { window.removeEventListener('popstate', cpPop_); if (STATE.cpSkipPop) { STATE.cpSkipPop = false; return; } const o = $('cpPageOv'); if (o) o.remove(); }
  function cdLink_(b, code) { return String(b || '') + '?j=' + code; }
  function cdQr_(link, sz) { try { const q = qrcode(0, 'M'); q.addData(link); q.make(); return q.createImgTag(sz || 5, 2); } catch (e) { return ''; } }
  async function openCardsAdmin() { return openCpPage(); }
  async function cdLoad_() {
    const box = $('cdList'); if (!box) return; const r = await runServer('adminCardsList', STATE.password);
    if (!r || !r.success) { box.innerHTML = '<div style="color:var(--danger);">' + esc((r && r.message) || 'تعذر التحميل') + '</div>'; return; }
    STATE.cdBase = r.base; STATE.cdRows = r.list;
    const l = r.list.slice().sort((a, b) => (a.root === b.root ? a.depth - b.depth : (a.root < b.root ? 1 : -1)));
    box.innerHTML = l.length ? l.map(x => { const lk = cdLink_(r.base, x.code), off = x.st !== 'active', ind = Math.min(x.depth, 3) * 14;
      return '<div style="border:1px solid var(--border,#334);border-radius:10px;padding:8px;margin:6px 0;margin-right:' + ind + 'px;' + (off ? 'opacity:.6;' : '') + '"><div><b style="font-size:17px;letter-spacing:1px;">' + esc(x.code) + '</b> • ' + esc(x.name) + (x.byName ? ' (مدعو من ' + esc(x.byName) + ')' : '') + '</div><div style="font-size:12px;opacity:.85;">باقي ' + x.left + ' من ' + x.max + ' • لحد ' + esc(x.exp) + ' • ' + (x.st === 'active' ? 'شغّال' : (x.st === 'expired' ? 'منتهي' : 'معطّل')) + '</div><div style="font-size:12px;word-break:break-all;direction:ltr;text-align:left;">' + esc(lk) + '</div><div class="flex-gap" style="flex-wrap:wrap;margin-top:4px;"><button class="btn btn-sm" onclick="cdCopy(\'' + x.code + '\')">📋 نسخ اللينك</button><button class="btn btn-sm" onclick="cdShowQr(\'' + x.code + '\')">QR</button><button class="btn btn-sm" onclick="cdPrint(\'' + x.code + '\')">🖨️ طباعة</button><button class="btn btn-sm" onclick="cdSet(\'' + x.code + '\',\'' + (off ? 'enable' : 'disable') + '\')">' + (off ? '✅ تفعيل' : '⏸️ تعطيل') + '</button><button class="btn btn-sm btn-danger" onclick="cdHide(\'' + x.code + '\')">🗑️ حذف</button></div></div>'; }).join('') : '<div style="opacity:.7;">مفيش كروت لسه</div>'; }
  async function cdCreate() {
    const m = $('cdMsg'); m.textContent = '...'; const r = await runServer('adminCardsCreate', Number($('cdCnt').value) || 1, $('cdName').value, Number($('cdUses').value) || 5, Number($('cdDays').value) || 90, STATE.password);
    if (!r || !r.success) { m.textContent = (r && r.message) || 'حصلت مشكلة'; return; } m.textContent = '✅ اتعمل ' + r.codes.length + ' كارت: ' + r.codes.join(' ، '); cdLoad_(); }
  async function cdCopy(code) { const lk = cdLink_(STATE.cdBase, code); try { await navigator.clipboard.writeText(lk); toast('اتنسخ ✅'); } catch (e) { toast(lk); } }
  function cdShowQr(code) { const lk = cdLink_(STATE.cdBase, code); openModal('QR ' + code, '<div style="text-align:center;"><div style="background:#fff;padding:10px;border-radius:10px;display:inline-block;">' + cdQr_(lk, 7) + '</div><div style="font-size:26px;font-weight:bold;letter-spacing:3px;margin:8px 0;">' + esc(code) + '</div><div style="font-size:12px;word-break:break-all;direction:ltr;">' + esc(lk) + '</div><button class="btn btn-sm" style="margin-top:8px;" onclick="openCardsAdmin()">↩ رجوع للكروت</button></div>'); }
  function cdPrint(code) { const lk = cdLink_(STATE.cdBase, code), w = window.open('', '_blank'); if (!w) return toast('اسمح بالنوافذ المنبثقة للطباعة', true);
    w.document.write('<html dir="rtl"><head><meta charset="utf-8"><title>' + code + '</title><style>body{font-family:Tahoma,Arial;text-align:center;padding:30px}h1{font-size:34px}.c{font-size:44px;font-weight:bold;letter-spacing:6px;margin:14px}img{width:70%;max-width:420px;height:auto}</style></head><body><h1>نافع ستور</h1><h2>امسح الكود وانضم واستلم خصم 10%</h2>' + cdQr_(lk, 10) + '<div class="c">' + code + '</div><script>setTimeout(function(){window.print()},400)<\/script></body></html>'); w.document.close(); }
  async function cdSet(code, act) { const r = await runServer('adminCardSet', code, act, STATE.password); toast(r && r.success ? 'تم ✅' : ((r && r.message) || 'حصلت مشكلة'), !(r && r.success)); cdLoad_(); }
  async function cdHide(code) { if (!confirm('تأكيد: الكارت ' + code + ' هيتخفي من الشاشة ويتعطّل. الصف هيفضل محفوظ في الشيت (مش هيتمسح نهائي). تكمل؟')) return; const r = await runServer('adminCardSet', code, 'hide', STATE.password); toast(r && r.success ? 'اتخفى واتعطّل ✅' : ((r && r.message) || 'حصلت مشكلة'), !(r && r.success)); cdLoad_(); }
  function cpToggleOff() { STATE.cpShowOff = !STATE.cpShowOff; cpPageRender_(); }
   function cpMatch_(c) { const q = String(STATE.cpQ || '').trim().toLowerCase(); if (!q) return true; const dq = q.replace(/\D/g, '').replace(/^0+/, ''), pd = String(c.phone || '').replace(/\D/g, ''); return String(c.code || '').toLowerCase().indexOf(q) >= 0 || String(c.name || '').toLowerCase().indexOf(q) >= 0 || (dq.length >= 3 && pd.indexOf(dq) >= 0); }
  let _cpQT = 0; function cpSearch(el) { STATE.cpQ = el.value; clearTimeout(_cpQT); _cpQT = setTimeout(() => { cpPageRender_(); const n = $('cpQ'); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) {} } }, 250); }
  function cpPageRender_() {
    const o = $('cpPageOv'); if (!o) return; const list = STATE.cpListData || [], hid = list.filter(c => c.hidden).length, off = list.filter(c => c.off && !c.hidden).length, st = o.scrollTop;
    const head = '<div style="position:sticky;top:0;background:var(--bg,#0b1220);padding:6px 0;z-index:2;"><div class="flex-gap" style="flex-wrap:wrap;"><button class="btn btn-sm btn-danger" onclick="cpPageClose()">✕ رجوع</button><button class="btn btn-sm btn-gold" onclick="cpPrintAll()">🖨️ طباعة كل الشغّال</button><button class="btn btn-sm btn-success" onclick="cpPdfAll()">📄 PDF A4</button><button class="btn btn-sm" onclick="cpPngAll()">⬇️ كل الصور</button>' + ((off + hid) ? '<button class="btn btn-sm" onclick="cpToggleOff()">' + (STATE.cpShowOff ? 'إخفاء المعطّل' : 'إظهار المعطّل (' + (off + hid) + ')') + '</button>' : '') + '</div><input type="text" id="cpQ" value="' + esc(STATE.cpQ || '') + '" placeholder="🔍 بحث برقم العميل أو اسمه أو كود الكوبون" oninput="cpSearch(this)" style="width:100%;margin-top:6px;"><div style="font-size:12px;opacity:.8;margin-top:4px;">اضغط مطوّلاً على أي كوبون واختار حفظ الصورة</div></div>';
    const items = list.map((c, i) => ({ c, i })).filter(x => (STATE.cpQ || STATE.cpShowOff || (!x.c.off && !x.c.hidden)) && cpMatch_(x.c));
    const cardsBox = '<div style="border:1px solid var(--border,#334);border-radius:12px;padding:10px;margin:6px 0 12px;">'+ '<div style="font-weight:800;margin-bottom:4px;">🎴 كروت الدعوات</div>'+ '<div style="font-size:12px;opacity:.85;margin-bottom:6px;">اعمل كارت جذر للمحل. كل كارت ليه كود ولينك وQR. اللي يسجل بيستلم كارته الشخصي وكوبون 10%.</div>'+ '<div class="form-row"><label>اسم الكارت (بيظهر للعميل: ... بيدعوك)</label><input type="text" id="cdName" value="نافع ستور"></div>'+ '<div class="form-row"><label>عدد الكروت</label><input type="number" id="cdCnt" value="1" min="1" max="20"></div>'+ '<div class="form-row"><label>عدد الدعوات لكل كارت (فاضي = 5)</label><input type="number" id="cdUses" placeholder="5" min="1"></div>'+ '<div class="form-row"><label>صلاحية بالأيام (فاضي = 90)</label><input type="number" id="cdDays" placeholder="90" min="1"></div>'+ '<button class="btn btn-success w-100" onclick="cdCreate()">➕ إنشاء كارت</button>'+ '<div id="cdMsg" style="margin:6px 0;font-size:13px;"></div><div id="cdList"></div></div>'; o.innerHTML = head + cardsBox + (items.map(({ c, i }) => { const cv = cpCanvasOf_(i), u = cv ? cv.toDataURL('image/png') : ''; if (cv) cv.width = cv.height = 0; const nm = c.name ? '👤' + esc(c.name) + ' · ' : '', by = c.invitedBy ? 'مدعو من ' + esc(c.invitedBy) + ' · ' : '', iv = c.hasInv ? '🎴 دعوات ' + Number(c.invLeft) + ' من ' + Number(c.invMax) + ' · ' : '', adm = !!STATE.isMaster; return `<div style="margin:14px 0;padding-bottom:12px;border-bottom:1px solid var(--border);${c.off ? 'opacity:.55;' : ''}"><img src="${u}" alt="${esc(c.code)}" style="width:100%;max-width:440px;display:block;margin:0 auto;background:#fff;border-radius:6px;-webkit-touch-callout:default;"><div style="font-size:13px;text-align:center;margin:6px 0;">${nm}${c.phone ? '📞' + esc(c.phone) + ' · ' : ''}${by}${iv}استُخدم ${c.used}/${c.max}${c.joined ? ' · انضم ' + Number(c.joined) : ''}${c.hidden ? ' · <b style="color:var(--danger,#ef4444);">مخفي</b>' : (c.off ? ' · <b style="color:var(--danger,#ef4444);">معطّل</b>' : '')}</div><div class="flex-gap" style="justify-content:center;flex-wrap:wrap;">${adm ? `<button class="btn btn-sm btn-gold" onclick="cpEdit(${i})">✏️ تعديل</button>` : ''}${adm ? (c.hidden ? `<button class="btn btn-sm btn-success" onclick="cpRestore(${i})">♻️ استرجاع</button>` : (c.off ? `<button class="btn btn-sm btn-success" onclick="cpSetActive(${i},true)">♻️ استرجاع</button>` : `<button class="btn btn-sm btn-danger" onclick="cpSetActive(${i},false)">🚫 تعطيل</button><button class="btn btn-sm btn-danger" onclick="cpHide(${i})">🗑️ حذف</button>`)) : ''}<button class="btn btn-sm" onclick="cpCopyLink(${i})">🔗 نسخ اللينك</button>${(adm && c.hasInv) ? `<button class="btn btn-sm" onclick="cpInvitees(${i})">👥 المنضمين${c.joined ? ' (' + Number(c.joined) + ')' : ''}</button>` : ''}<button class="btn btn-sm" onclick="cpSaveImg(${i})">🖼️ تحميل</button><button class="btn btn-sm" onclick="cpPrint(${i})">🖨️ طباعة</button><button class="btn btn-sm" onclick="cpShareImg(${i})">📤 مشاركة</button></div><div id="cpEd${i}" style="display:none;margin-top:8px;"></div></div>`; }).join('') || '<div style="text-align:center;padding:26px 10px;font-size:14px;">' + ((off + hid) ? ('مفيش كوبونات شغالة دلوقتي — فيه ' + (off + hid) + ' معطّل. اضغط "إظهار المعطّل" فوق.') : 'مفيش كوبونات لسه.') + '</div>');
    try { cdLoad_(); } catch (_) {}
    o.scrollTop = st;
  }
  function cpEdit(i) { if (!STATE.isMaster) return toast('التعديل للأدمن بس', true);
    const c = STATE.cpListData[i], b = $('cpEd' + i); if (!b) return; if (b.style.display === 'block') { b.style.display = 'none'; return; }
    b.style.display = 'block'; const isAmt = Number(c.amt) > 0, ivF = c.hasInv ? `<label style="font-size:12px;">عدد الدعوات (المستخدم ${Math.max(0, Number(c.invMax) - Number(c.invLeft))} من ${Number(c.invMax)})</label><input type="number" id="cpEi${i}" value="${Number(c.invMax)}" min="0" max="50">` : '<div style="font-size:12px;color:var(--muted);margin-top:6px;">الكوبون ده قديم من غير دعوات.</div>';
    b.innerHTML = `<div style="max-width:440px;margin:0 auto;"><label style="font-size:12px;">${isAmt ? 'قيمة الخصم (جنيه)' : 'نسبة الخصم % (1 إلى 50)'}</label><input type="number" id="cpEp${i}" value="${isAmt ? Number(c.amt) : Number(c.pct)}" min="1" max="${isAmt ? 1000 : 50}"><label style="font-size:12px;">تاريخ الانتهاء</label><input type="date" id="cpEd_${i}" value="${esc(String(c.expiry).replace(/\//g, '-'))}"><label style="font-size:12px;">مرات استخدام الخصم في البيع (المستخدم ${Number(c.used)})</label><input type="number" id="cpEm${i}" value="${Number(c.max)}" min="${Math.max(1, Number(c.used))}" max="1000"><label style="font-size:12px;">الاسم اللي يظهر للعميل (اختياري)</label><input type="text" id="cpEn${i}" value="${esc(String(c.name || ''))}" maxlength="40" placeholder="نافع ستور">${ivF}<button class="btn btn-gold" style="width:100%;margin-top:8px;" onclick="cpEditSave(${i})">💾 حفظ التعديل</button><div style="font-size:11px;color:var(--muted);margin-top:4px;">مفيش حذف هنا. لو عايز توقفه استخدم تعطيل.</div></div>`;
  }
  async function cpEditSave(i) { if (!STATE.isMaster) return toast('التعديل للأدمن بس', true);
    const c = STATE.cpListData[i], val = Number($('cpEp' + i).value), d = $('cpEd_' + i).value, mx = Number($('cpEm' + i).value), nm = (($('cpEn' + i) && $('cpEn' + i).value) || '').trim(), ivEl = $('cpEi' + i), iv = ivEl ? ivEl.value : '';
    if (!(val > 0 && val <= (Number(c.amt) > 0 ? 1000 : 50))) return toast(Number(c.amt) > 0 ? 'المبلغ من 1 إلى 1000' : 'النسبة من 1 إلى 50', true); if (!d) return toast('اكتب تاريخ الانتهاء', true); if (!(mx >= 1 && mx <= 1000)) return toast('عدد الاستخدام من 1 إلى 1000', true); if (mx < Number(c.used)) return toast('عدد الاستخدام أقل من المستخدم (' + Number(c.used) + ')', true);
    showLoader('جاري الحفظ...'); const r = await runServer('couponEditData', c.code, { value: val, expiry: d, maxUses: mx, name: nm, invites: iv }, STATE.password); hideLoader(); toast((r && r.message) || 'خطأ', !(r && r.success)); if (r && r.success) loadCouponsTab();
  }
  function cpLink_(code) { return 'https://nafe3-offers.github.io/?c=' + encodeURIComponent(code); }
  async function cpCopyLink(i) { const c = (STATE.cpListData || [])[i]; if (!c) return; const lk = cpLink_(c.code); try { await navigator.clipboard.writeText(lk); toast('اتنسخ اللينك ✅'); } catch (e) { prompt('انسخ اللينك', lk); } }
  async function cpInvitees(i) { if (!STATE.isMaster) return toast('للأدمن بس', true); const c = (STATE.cpListData || [])[i]; if (!c) return; showLoader('جاري التحميل...'); const r = await runServer('couponInviteesData', c.code, STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return; const L = r.list || []; openModal('👥 المنضمين من ' + c.code + ' (' + L.length + ')', L.length ? L.map(x => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;"><b>${esc(x.name)}</b> · ${esc(x.phone)}<div style="font-size:12px;opacity:.8;">كوده ${esc(x.code)} · انضم ${esc(x.joined)} · فاضل دعوات ${Number(x.left)} من ${Number(x.max)}${x.st && x.st !== 'active' ? ' · ' + esc(x.st) : ''}</div></div>`).join('') : '<div style="opacity:.7;">لسه محدش انضم</div>'); }
  async function cpHide(i) { if (!STATE.isMaster) return toast('الحذف للأدمن بس', true); const c = (STATE.cpListData || [])[i]; if (!c) return; if (!confirm('تأكيد: الكوبون ' + c.code + ' هيتخفي من الشاشة ويتعطّل. الصف هيفضل محفوظ في الشيت (مش هيتمسح نهائي). تكمل؟')) return; showLoader('جاري الحفظ...'); const r = await runServer('couponHideData', c.code, STATE.password); hideLoader(); toast((r && r.message) || 'خطأ', !(r && r.success)); if (r && r.success) loadCouponsTab(); }
  async function cpRestore(i) { if (!STATE.isMaster) return toast('الاسترجاع للأدمن بس', true); const c = (STATE.cpListData || [])[i]; if (!c) return; showLoader('جاري الاسترجاع...'); const r = await runServer('couponUnhideData', c.code, STATE.password); hideLoader(); toast((r && r.message) || 'خطأ', !(r && r.success)); if (r && r.success) loadCouponsTab(); }
  async function cpSetActive(i, on) { if (!STATE.isMaster) return toast('للأدمن بس', true);
    const c = STATE.cpListData[i]; if (!on && !confirm('تعطيل الكوبون ' + c.code + '؟ مش هيتحذف، تقدر ترجّعه.')) return;
    const r = await runServer('setCouponActiveData', c.code, on, STATE.password); toast((r && r.message) || 'خطأ', !(r && r.success)); if (r && r.success) loadCouponsTab();
  }
  function openCoupons() { switchTab('coupons', null); }
  async function saveCouponExp(code, i) { const r = await runServer('updateCouponExpiryData', code, $('cpx' + i).value, STATE.password); toast(r.message, !r.success); }
  async function openRelGroups() { const r = await runServer('listRelGroupsData', STATE.password); if (srvFail_(r, 'خطأ')) return; STATE.relSel = {}; const P = (STATE.products || []).filter(x => x.stock > 0).slice(0, 400); openModal('🔗 منتجات مرتبطة', '<div style="font-size:12px;opacity:.85;margin-bottom:6px;">علّم على الأصناف اللي بتتباع مع بعض واضغط ربط. لما صنف منهم يبقى في السلة، الباقي يتقترح (لو متوفر في المحل).</div><input type="text" id="rgQ" placeholder="بحث..." oninput="rgFilter()" style="margin-bottom:6px;"><div id="rgList" style="max-height:34vh;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:4px;">' + P.map(x => `<label class="rgi" data-n="${esc(x.name.toLowerCase())} ${esc(x.code)}" style="display:flex;gap:6px;padding:3px 4px;font-size:13px;"><input type="checkbox" value="${esc(x.code)}" onchange="rgTick(this)"> ${esc(x.name)} <small style="opacity:.6;">#${esc(x.code)}</small></label>`).join('') + '</div><button class="btn btn-gold w-100" style="margin:8px 0;" onclick="rgLink()">🔗 ربط المحدد</button><h4>المجموعات</h4>' + (r.list.map(g => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;${g.active ? '' : 'opacity:.5;'}">${g.names.map(esc).join(' + ')}<div class="flex-gap"><button class="btn btn-sm" onclick="rgToggle('${esc(g.id)}',${!g.active})">${g.active ? 'إيقاف (فك الربط)' : 'تفعيل'}</button></div></div>`).join('') || 'لسه مفيش مجموعات')); }
  function rgFilter() { const q = $('rgQ').value.trim().toLowerCase(); document.querySelectorAll('#rgList .rgi').forEach(e => { e.style.display = !q || e.dataset.n.indexOf(q) >= 0 ? 'flex' : 'none'; }); }
  function rgTick(el) { STATE.relSel[el.value] = el.checked; }
  async function rgLink() { const c = Object.keys(STATE.relSel || {}).filter(k => STATE.relSel[k]); const r = await runServer('saveRelGroupData', c.join(','), '', STATE.password); toast(r.message, !r.success); if (r.success) { closeModal(); openRelGroups(); } }
  async function rgToggle(id, on) { const r = await runServer('setRelGroupActiveData', id, on, STATE.password); toast(r.message, !r.success); if (r.success) { closeModal(); openRelGroups(); } }
  async function empAbsFromAtt() { const n = $('empAEmp').value; if (!n) return toast('اختار الموظف', true); const r = await runServer('getAttendanceSummaryData', n, '', STATE.password); if (srvFail_(r, 'خطأ')) return; $('empADays').value = r.absent; empAbsPreview(); toast('غياب محسوب من الحضور: ' + r.absent + ' يوم (حضور مؤكد ' + r.present + ' من ' + r.expectedDays + ')'); }
  async function openTrash() { showLoader('جاري التحميل...'); const r = await runServer('listTrashData', STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return; STATE.trash = r.list; openModal('🗑️ المحذوفات (' + r.list.length + ')', '<div style="font-size:12px;opacity:.8;margin-bottom:6px;">أي صنف أو عميل بيتحذف بيتحفظ هنا ويتسترجع بضغطة.</div>' + (r.list.map((x, k) => `<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:13px;">${esc(x.type)} · <b>${esc(x.name)}</b> · <small>${esc(x.t)}</small> <button class="btn btn-sm btn-gold" onclick="restoreTrash(${k})">استرجاع</button></div>`).join('') || 'السلة فاضية')); }
  async function restoreTrash(k) { const x = (STATE.trash || [])[k]; if (!x) return; closeModal(); bgSave('الاسترجاع', 'restoreTrashData', [x.id], { ok: () => { loadProducts(); loadCustomers(); } }); }
  /* 166: شاشة «السجل» كاملة من القائمة — قبل كده مكانها كان جوه «اقتراحات النظام» بس */
  window.nfAdminLogScreen = async function () {
    try { var n = document.getElementById('mainNav'); if (n) n.classList.remove('open'); } catch (e) {}
    if (typeof nfScreenOpen !== 'function') return;
    nfScreenOpen('adminlog', '📜 سجل الإدارة', '<div id="nfLogBody" style="padding:12px;font-size:13px;">⏳ جاري تحميل السجل...</div>');
    var body = document.getElementById('nfLogBody');
    try {
      var r = await runServer('getAdminLog', STATE.password);
      if (!r || r.success === false) {
        body.innerHTML = '<div style="color:var(--danger);line-height:1.8;">تعذر تحميل السجل: ' + esc((r && (r.message || r.__err)) || 'مفيش رد من السيرفر') + '</div>'
          + '<button class="btn w-100" style="margin-top:10px;" onclick="nfAdminLogScreen()">🔄 جرّب تاني</button>';
        return;
      }
      var rows = Array.isArray(r.rows) ? r.rows : (Array.isArray(r.list) ? r.list : []);
      var head = '<div style="background:var(--surface-2);border-radius:8px;padding:10px;margin-bottom:10px;line-height:1.9;">'
        + 'عدد العمليات: <b>' + esc(String(r.total != null ? r.total : rows.length)) + '</b><br>'
        + (r.ok ? '<span style="color:var(--success);">✅ السجل سليم ومتسلسل (بصمة لكل سطر)</span>' : '<span style="color:var(--danger);">⚠️ تم العبث بالسجل عند السطر ' + esc(String(r.badAt || '')) + '</span>')
        + '</div>'
        + '<input type="text" id="nfLogQ" placeholder="🔎 دوّر في السجل (اسم، عملية، تفاصيل)" style="width:100%;margin-bottom:8px;padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);" oninput="nfAdminLogFilter()">';
      var list = rows.slice(-300).reverse().map(function (x) {
        return '<div class="nf-log-row" style="border-bottom:1px solid var(--border);padding:6px 0;font-size:12px;">'
          + '<b>' + esc(String(x.u || '')) + '</b> • ' + esc(String(x.a || '')) + ' ' + esc(String(x.d || ''))
          + '<div style="color:var(--muted);font-size:11px;" dir="ltr">' + esc(String(x.t || '')) + '</div></div>';
      }).join('');
      body.innerHTML = head + '<div id="nfLogList">' + (list || '<div style="opacity:.7;">مفيش عمليات مسجلة</div>') + '</div>';
    } catch (e) {
      body.innerHTML = '<div style="color:var(--danger);">تعذر تحميل السجل: ' + esc((e && e.message) || 'خطأ') + '</div>';
    }
  };
  window.nfAdminLogFilter = function () {
    var q = String((document.getElementById('nfLogQ') || {}).value || '').trim().toLowerCase();
    var box = document.getElementById('nfLogList'); if (!box) return;
    var rows = box.querySelectorAll('.nf-log-row');
    for (var i = 0; i < rows.length; i++) rows[i].style.display = (!q || rows[i].textContent.toLowerCase().indexOf(q) >= 0) ? '' : 'none';
  };

  async function openAdminLog() { showLoader('جاري التحميل...'); const r = await runServer('getAdminLog', STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return; openModal('📜 سجل الإدارة (' + r.total + ')', `<div style="font-size:12px;margin-bottom:6px;color:${r.ok ? 'var(--gold)' : 'var(--danger)'};">${r.ok ? '✅ السجل سليم ومتسلسل (بصمة لكل سطر)' : '⚠️ تم العبث بالسجل عند السطر ' + r.badAt}</div>` + (r.rows.map(x => `<div style="font-size:12px;border-bottom:1px solid var(--border);padding:3px 0;"><b>${esc(x.u)}</b> • ${esc(x.a)} ${esc(x.d)}<div style="color:var(--muted);">${esc(x.t)}</div></div>`).join('') || 'لا يوجد')); }
  async function openInsights() {
    showLoader('جاري التحليل...'); const r = await runServer('getSmartInsights', STATE.password); hideLoader(); if (srvFail_(r, 'خطأ')) return;
    const w = r.week, ch = w.prev7 > 0 ? Math.round((w.last7 - w.prev7) / w.prev7 * 100) + '%' : '-';
    const li = (a, f) => a.length ? a.map(f).join('') : '<div style="color:var(--muted);">لا شيء</div>', row = t => `<div style="font-size:13px;border-bottom:1px solid var(--border);padding:3px 0;">${t}</div>`;
    openModal('📊 ملخص ذكي', `<div><b>مبيعات آخر 7 أيام:</b> ${w.last7} ج (السابق ${w.prev7} ج، التغيير ${ch})</div><div>أحسن يوم: ${w.best ? w.best.day + ' ' + w.best.total + ' ج' : '-'} | أضعف: ${w.worst ? w.worst.day + ' ' + w.worst.total + ' ج' : '-'}</div><h4>🔔 عملاء المفروض يرجعوا</h4>${li(r.repeat || [], x => row(`${esc(x.name)}: بيجي كل ~${x.avgGap} يوم وغايب ${x.since} يوم ${x.wa ? `<a href="${esc(x.wa)}" target="_blank" rel="noopener">📲</a>` : ''}`))}<h4>🔁 إعادة شراء مقترحة</h4>${li(r.reorder, x => row(`${esc(x.name)}: متبقي ${x.stock} (${x.daysLeft} يوم) اشتري ${x.suggest}`))}<h4>🧊 أصناف راكدة (راس مال واقف ${r.deadTied} ج)</h4>${li(r.dead, x => row(`${esc(x.name)}: ${x.stock} قطعة، ${x.idleDays < 0 ? 'ما اتباعتش' : x.idleDays + ' يوم'}`))}<h4>⚠️ بيع بأقل من التكلفة (آخر 30 يوم: ${r.belowCount})</h4>${li(r.below, x => row(`${esc(x.name)}: بيع ${x.price} والتكلفة ${x.cost} (${esc(x.inv)})`))}<h4>👥 الموظفين (30 يوم)</h4>${li(r.staff, x => row(`${esc(x.user)}: ${x.invoices} فاتورة، ${x.items} قطعة`))}`);
  }
  function openSmartPanel() {
    const r = STATE.smart || { items: [], settings: {} }, st = r.settings || {};
    const rows = r.items.map((x, i) => `<div style="border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;"><div><b>${SMART_ICON[x.type] || '•'} ${esc(x.title)}</b></div><div style="font-size:12px;color:var(--muted);margin:4px 0;">${esc(x.detail || '')}</div><div class="flex-gap">${x.wa ? `<a class="btn btn-sm btn-success" href="${esc(x.wa)}" target="_blank" rel="noopener">واتساب</a>` : ''}<button class="btn btn-sm" onclick="smartAct(${i},'snooze')">أجّل 7 أيام</button><button class="btn btn-sm" onclick="smartAct(${i},'ignore')">تجاهل</button></div></div>`).join('') || '<div style="text-align:center;color:var(--muted);">لا اقتراحات دلوقتي 👌</div>';
    openModal('🔔 اقتراحات النظام (' + r.total + ')', '<button class="btn btn-gold w-100" style="margin-bottom:8px;" onclick="openInsights()">📊 ملخص ذكي</button><div class="flex-gap" style="margin-bottom:8px;"><button class="btn btn-sm" onclick="openCoupons()">🎟️ الكوبونات</button><button class="btn btn-sm" onclick="openRelGroups()">🔗 منتجات مرتبطة</button><button class="btn btn-sm" onclick="openCountForm()">🧮 جرد بالباركود</button><button class="btn btn-sm" onclick="openAdminLog()">📜 سجل الإدارة</button> <button class="btn btn-sm" onclick="openDevices()">📱 الأجهزة</button> <button class="btn btn-sm" onclick="openSheetsArchive()">🗄️ أرشفة السجلات</button> <button class="btn btn-sm" onclick="openAutoOffers()">🤖 عروض تلقائية</button> <button class="btn btn-sm" onclick="openWaTpl()">💬 رسائل واتساب</button> <button class="btn btn-sm" onclick="openTrash()">🗑️ المحذوفات</button> <button class="btn btn-sm" onclick="sendDayReport()">📤 تقرير اليوم</button></div>' + rows + `<details style="margin-top:8px;"><summary>⚙️ إعدادات الاقتراحات</summary><div class="form-row"><label>حد النقاط للتنبيه</label><input type="number" id="smThr" value="${st.smartPointsThreshold ?? 10}"></div><div class="form-row"><label>عميل غايب من كام يوم</label><input type="number" id="smIdle" value="${st.smartInactiveDays ?? 30}"></div><div class="form-row"><label>طلب معلق من كام يوم</label><input type="number" id="smPend" value="${st.smartPendingDays ?? 3}"></div><div class="form-row"><label>أقصى تكلفة هدية (ج)</label><input type="number" id="smGift" value="${st.smartGiftMax ?? 50}"></div><div class="form-row"><label>خصم أول مرة % (يتطبق بالضغط)</label><input type="number" id="smFirst" value="${st.smartFirstDiscount ?? 10}"></div><div class="form-row"><label>فضي من مشتريات (ج)</label><input type="number" id="smTs" value="${st.smartTierSilver ?? 2000}"></div><div class="form-row"><label>ذهبي من مشتريات (ج)</label><input type="number" id="smTg" value="${st.smartTierGold ?? 5000}"></div><div class="form-row"><label>نبّهني لو عميل عنده نقاط وغاب كام يوم؟ (0 = مقفل، مجرد تنبيه ومفيش نقاط بتتمسح)</label><input type="number" id="smExp" value="${st.smartExpireDays ?? 0}"></div><div class="form-row"><label>عرض خصم الفاتورة: يظهر لما إجمالي الفاتورة يوصل (ج.م) (0 = مقفل)</label><input type="number" id="smOa" value="${st.smartOfferAmount ?? 0}"></div><div class="form-row"><label>نسبة خصم العرض % (من إجمالي الفاتورة، بالضغط فقط)</label><input type="number" id="smOp" value="${st.smartOfferPct ?? 5}"></div><div class="form-row"><label>🎁 كوبون الزيارة الجاية: شغّال؟ (1 = شغّال، 0 = مقفول)</label><input type="number" id="nxOn" value="${(STATE.settings || {}).nxtOn ?? 1}"></div><div class="form-row"><label>النسبة الافتراضية %</label><input type="number" id="nxPct" value="${(STATE.settings || {}).nxtPct ?? 10}"></div><div class="form-row"><label>أقل نسبة يختارها الكاشير %</label><input type="number" id="nxPMin" value="${(STATE.settings || {}).nxtPctMin ?? 1}"></div><div class="form-row"><label>أعلى نسبة يختارها الكاشير %</label><input type="number" id="nxPMax" value="${(STATE.settings || {}).nxtPctMax ?? 10}"></div><div class="form-row"><label>سقف إضافي بالجنيه (0 = بدون، السقف الأساسي = نسبة الكاشير من فاتورة الإصدار)</label><input type="number" id="nxCap" value="${(STATE.settings || {}).nxtCap ?? 0}"></div><div class="form-row"><label>صالح كام يوم</label><input type="number" id="nxDays" value="${(STATE.settings || {}).nxtDays ?? 30}"></div><div class="form-row"><label>أقل فاتورة تطلّع كوبون (جنيه)</label><input type="number" id="nxMin" value="${(STATE.settings || {}).nxtMin ?? 0}"></div><div class="form-row"><label>الكوبون ينفع لفاتورة أكبر من (جنيه). فاضي = نفس أقل فاتورة، 0 = من غير شرط</label><input type="number" id="nxUse" value="${(STATE.settings || {}).nxtUseMin ?? ''}"></div><div class="form-row"><label>🔔 إشعارات المدير على تليجرام (1 = شغّال، 0 = مقفول)</label><input type="number" id="nxTg" value="${(STATE.settings || {}).tgNotifyOn ?? 0}"></div><button class="btn btn-gold w-100" onclick="saveSmartSettings()">حفظ</button></details>`);
  }
  async function smartAct(i, action) { const x = (STATE.smart.items || [])[i]; if (!x) return; const r = await runServer('smartAction', x.key, action, STATE.password); if (r.success) { await loadSmart(false); openSmartPanel(); } else toast(r.message, true); }
  async function saveSmartSettings() { const r = await runServer('saveStoreSettings', { smartPointsThreshold: $('smThr').value, smartInactiveDays: $('smIdle').value, smartPendingDays: $('smPend').value, smartGiftMax: $('smGift').value, smartFirstDiscount: $('smFirst').value, smartTierSilver: $('smTs').value, smartTierGold: $('smTg').value, smartExpireDays: $('smExp').value, smartOfferAmount: $('smOa').value, smartOfferPct: $('smOp').value, nxtOn: $('nxOn').value, nxtPct: $('nxPct').value, nxtPctMin: $('nxPMin').value, nxtPctMax: $('nxPMax').value, nxtCap: $('nxCap').value, nxtDays: $('nxDays').value, nxtMin: $('nxMin').value, nxtUseMin: $('nxUse').value, tgNotifyOn: $('nxTg').value }, STATE.password); toast(r.message, !r.success); if (r.success) { STATE.settings = Object.assign(STATE.settings || {}, { nxtOn: $('nxOn').value, nxtPct: $('nxPct').value, nxtPctMin: $('nxPMin').value, nxtPctMax: $('nxPMax').value, nxtCap: $('nxCap').value, nxtDays: $('nxDays').value, nxtMin: $('nxMin').value, nxtUseMin: $('nxUse').value, tgNotifyOn: $('nxTg').value }); await loadSmart(false); openSmartPanel(); } }
  async function showBackupKey() { const r = await runServer('getBackupKeyData', STATE.password); if (!r.success) { toast(r.message, true); return; } openModal('🔑 مفتاح تشفير النسخ الاحتياطية', `<div style="font-size:13px;margin-bottom:8px;">النسخ بتخزن كلمات السر والتوكن مشفّرة بالمفتاح ده. من غيره ما تقدرش تسترجع الأسرار. انسخه واحفظه في مكان آمن (مدير كلمات سر) وماتبعتوش في الشات.</div><input type="text" readonly id="bkKeyBox" value="${esc(r.key)}" onclick="this.select()" style="direction:ltr;width:100%;">`); }
  async function submitEmpAbsence() { showLoader('جاري التسجيل...'); const r = await runServer('empAbsenceData', $('empAEmp').value, $('empADays').value, $('empANote').value, STATE.password); hideLoader(); toast(r.message, !r.success); }
  const PERM_BTN = { doRefund: 'sales.refund', refundFromProfile: 'sales.refund', openDamageModal: 'stock.damaged', openTransferStockModal: 'stock.transfer', deleteNote: 'notes.delete', openEditNoteModal: 'note.edit', openNoteModal: 'note.add', sendNoteReply: 'note.add', openShortageModal: 'shortages.add', saveFawryAudit: 'cash.audit', saveWalletsAudit: 'cash.audit', addCommission: 'cash.commission', addCommissionFromCash: 'cash.commission', addCommissionToCash: 'cash.commission', confirmOpenShift: 'shift.open', confirmCloseShift: 'shift.close', quickBackup: 'backup.quick', submitInvoice: 'pos.sell' };
  /* ===== شاشة كاملة بدل المودال: هيدر بعنوان وزرار رجوع، مفيش ✕ ومفيش خلفية معتمة ===== */
  function nfScreenOpen(id, title, html) {
    let el = document.getElementById('nfScreen_' + id);
    if (!el) { el = document.createElement('div'); el.id = 'nfScreen_' + id; document.body.appendChild(el); }
    el.style.cssText = 'position:fixed;inset:0;z-index:2100;background:var(--bg);display:flex;flex-direction:column;';
    el.innerHTML = '<div style="position:sticky;top:0;background:var(--surface);border-bottom:1px solid var(--border);padding:10px 12px;display:flex;align-items:center;gap:10px;z-index:2;">'
      + '<button class="btn btn-sm" onclick="nfScreenClose(\'' + id + '\')">↩ رجوع</button>'
      + '<b style="color:var(--gold);font-size:15px;">' + title + '</b></div>'
      + '<div style="flex:1;overflow-y:auto;padding:12px;">' + html + '</div>';
    el.style.display = 'flex';
    return el;
  }
  window.nfScreenOpen = nfScreenOpen;
  function nfScreenClose(id) { const el = document.getElementById('nfScreen_' + id); if (el) { el.style.display = 'none'; } }
  window.nfScreenClose = nfScreenClose;

  function applyPermsDom() {
    try { const rb = $('repBtn'); if (rb) rb.style.display = (STATE.isMaster || (STATE.myPerms && STATE.myPerms['page.profits'] && STATE.myPerms['page.profits'] !== 'عرض فقط')) ? '' : 'none'; } catch (_) {}
    const pm = STATE.myPerms; if (!pm || STATE.isMaster) return; try { applyViewOnly(); } catch (e) {}
    document.querySelectorAll('.nav-btn').forEach(b => { const m = (b.getAttribute('onclick') || '').match(/switchTab\('(\w+)'/); if (m) { const lv = pm['page.' + m[1]]; b.style.display = (lv && lv !== 'لا') ? '' : 'none'; return; }
      const dp = b.getAttribute('data-perm'); if (dp) { const lv2 = pm['page.' + dp]; b.style.display = (!lv2 || lv2 !== 'لا') ? '' : 'none'; } });
    document.querySelectorAll('[onclick]').forEach(b => { const oc = b.getAttribute('onclick') || '', m = oc.match(/^(\w+)\(/); if (!m) return; const k = PERM_BTN[m[1]]; if (k && pm[k] === 'لا') b.style.display = 'none'; if (/^openProductModal\('./.test(oc) && pm['product.edit'] === 'لا') b.style.display = 'none'; if (/^openCustomerModal\('./.test(oc) && pm['customer.edit'] === 'لا') b.style.display = 'none'; });
  }
  function applyViewOnly() {
    const pm = STATE.myPerms; if (!pm || STATE.isMaster) return;
    document.querySelectorAll('.tab-pane').forEach(p => { const id = (p.id || '').replace('tab-', ''); if (pm['page.' + id] !== 'عرض فقط') return; p.querySelectorAll('button, input[type=checkbox], select.perm-edit').forEach(b => { const oc = b.getAttribute('onclick') || ''; if (b.tagName === 'BUTTON' && /^(load|refresh|search|show|print|switch|filter|toggle|view|export|download|close|sq)/i.test(oc.replace(/^(\w+)\(.*/, '$1'))) return; if (b.tagName === 'BUTTON' && /(btn-primary|btn-success|btn-danger|btn-gold|btn-sm)/.test(b.className) || /^(save|add|delete|remove|submit|confirm|do|update|set|create|approve|decide|apply|edit|open(?!Insight|Admin|Devices))/i.test(oc.replace(/^(\w+)\(.*/, '$1'))) b.style.display = 'none'; }); });
  }
  async function applyMyPerms() { try { const r = await runServer('getMyPermsData', STATE.password); if (r && r.success) { STATE.myPerms = r.perms; applyPermsDom(); if (!STATE.permObs) { STATE.permObs = new MutationObserver(() => { clearTimeout(STATE.permT); STATE.permT = setTimeout(applyPermsDom, 150); }); STATE.permObs.observe(document.body, { childList: true, subtree: true }); } } } catch (_) {} }
  async function loadPerms() {
    const r = await runServer('getPermissionsData', STATE.password); if (!r.success) { $('permBox').innerHTML = esc(r.message || 'تعذر التحميل'); return; }
    STATE.perm = r;
    const sel = (i, j, v) => `<select onchange="setPermCell(${i},${j},this.value)">${(r.rows[i].kind === 'page' ? PAGE_OPTS : (r.rows[i].adm ? ['نعم', 'لا'] : PERM_OPTS)).map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    const head = '<th>الشاشة</th><th>الزر / الحقل</th><th>مدير</th>' + r.groups.map((g, j) => `<th>${esc(g)} <button class="btn btn-sm btn-danger" style="padding:0 6px" title="حذف المجموعة" onclick="delPermGroup(${j})">✖</button></th>`).join('');
    const body = r.rows.map((x, i) => `<tr><td>${esc(x.screen)}</td><td>${esc(x.control)}</td><td>${x.kind === 'page' ? 'كامل' : '✅ دائماً'}</td>${r.groups.map((g, j) => `<td>${sel(i, j, x.vals[g])}</td>`).join('')}</tr>`).join('');
    const us = r.users.map((u, i) => `<tr><td>${esc(u.name)}</td><td><select onchange="setUserGroup(${i},this.value)">${r.groups.map(g => `<option ${g === u.group ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></td></tr>`).join('') || '<tr><td colspan="2">لا يوجد موظفون</td></tr>';
    $('permBox').innerHTML = `<div style="font-size:.85em;opacity:.8;margin-bottom:6px;">الصفحات: كامل / عرض فقط (مشاهدة بدون أي زر) / لا (مخفية وممنوعة). الأزرار: نعم = مسموح فوراً | بتأكيد = مسموح ويظهر طلب للمدير | لا = ممنوع (ممنوع في السيرفر كمان، مش بس مخفي). الجدول متخزن في شيت Permissions ويمكن تعديله منه.</div><div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
      <div class="flex-gap" style="margin:10px 0;"><input type="text" id="permNewGrp" placeholder="اسم مجموعة جديدة"><button class="btn btn-sm" onclick="addPermGroup()">➕ إضافة مجموعة</button></div>
      <h4>مجموعة كل موظف</h4><div class="table-wrap"><table><thead><tr><th>الموظف</th><th>المجموعة</th></tr></thead><tbody>${us}</tbody></table></div>`;
  }
  async function setPermCell(i, j, v) { const x = STATE.perm.rows[i], g = STATE.perm.groups[j]; const r = await runServer('setPermissionCellData', x.key, g, v, STATE.password); toast(r.message, !r.success); }
  async function setUserGroup(i, g) { const u = STATE.perm.users[i]; const r = await runServer('setUserGroupData', u.name, g, STATE.password); toast(r.message, !r.success); }
  async function addPermGroup() { const r = await runServer('addPermissionGroupData', $('permNewGrp').value, STATE.password); toast(r.message, !r.success); if (r.success) loadPerms(); }
  async function delPermGroup(j) { const g = STATE.perm.groups[j]; if (!confirm('حذف مجموعة "' + g + '"؟ الموظفين اللي عليها هيتنقلوا لمجموعة افتراضية.')) return; const r = await runServer('deletePermissionGroupData', g, STATE.password); toast(r.message, !r.success); if (r.success) loadPerms(); }
  function setReqBadge(n) { const b = $('reqBadge'); if (!b) return; b.innerText = n; b.style.display = n > 0 ? 'inline-block' : 'none'; }
  async function refreshReqBadge() { try { const r = await runServer('getRequestsBadgeData', STATE.password); if (r && r.success) setReqBadge(r.n); } catch (_) {} }
  async function loadRequests() {
    $('reqBox').innerHTML = 'جاري التحميل...'; loadPerms();
    const r = await runServer('getRequestsData', STATE.password);
    if (!r.success) { $('reqBox').innerHTML = esc(r.message || 'تعذر التحميل'); return; }
    STATE.reqSug = r.suggestions || []; STATE.reqPend = r.pending || [];
    setReqBadge(STATE.reqPend.length + STATE.reqSug.length);
    const stl = { pending: 'قيد الانتظار', confirmed: 'مؤكد ✅', rejected: 'مرفوض ↩️', deducted: 'خصم من الموظف 💸' };
    const pr = STATE.reqPend.map((x, i) => `<tr><td>${esc(x.time)}</td><td>${esc(x.type)}</td><td>${esc(x.note)}</td><td>${esc(x.amount)}</td><td>${esc(x.by)}</td><td><button class="btn btn-sm btn-primary" onclick="decideReq(${i},1)">تأكيد ✅</button> <button class="btn btn-sm btn-danger" onclick="decideReq(${i},0)">رفض (عكس) ↩️</button> <button class="btn btn-sm" onclick="deductReq(${i})">خصم من الموظف 💸</button>${x.type === 'هدية' ? ` <button class="btn btn-sm" onclick="deficitReq(${i})">عجز 📉</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" style="text-align:center;opacity:.7;">لا توجد طلبات معلقة ✅</td></tr>';
    const sg = STATE.reqSug.map((x, i) => `<tr><td>${esc(x.name)} <small>(${x.count} مرة)</small></td><td>${esc(x.label)} <small>${x.kind === 'cat' ? '[من المخزن]' : '[صنف حر]'}</small></td><td>${x.score}%</td><td><button class="btn btn-sm btn-primary" onclick="decideMerge(${i},1)">ربط التكلفة ✅</button> <button class="btn btn-sm" onclick="decideMerge(${i},0)">تجاهل</button></td></tr>`).join('') || '<tr><td colspan="4" style="text-align:center;opacity:.7;">لا توجد اقتراحات ربط</td></tr>';
    const hs = (r.history || []).map(x => `<tr><td>${esc(x.time)}</td><td>${esc(x.type)}</td><td>${esc(x.note)}</td><td>${esc(x.amount)}</td><td>${esc(x.by)}</td><td>${stl[x.status] || esc(x.status)}</td><td>${esc(x.decidedBy)} ${esc(x.decidedAt)}</td></tr>`).join('');
    $('reqBox').innerHTML = `<h4>طلبات تحتاج قرارك (${STATE.reqPend.length})</h4><div class="table-wrap"><table><thead><tr><th>الوقت</th><th>النوع</th><th>التفاصيل</th><th>المبلغ</th><th>بواسطة</th><th>إجراء</th></tr></thead><tbody>${pr}</tbody></table></div>
      <h4 style="margin-top:16px;">🔗 ربط التكلفة (باختيارك أنت)</h4>
      <div style="font-size:.85em;opacity:.8;margin-bottom:6px;">ابحث بالاسم أو الـ SKU، علّم الأصناف، اكتب الاسم الجديد والتكلفة (والـ SKU لو عاوزه، وإلا تلقائي) ودوس الزرار. هيتسجل منتج واحد في المخزن بكمية 0 وسعر بيع فاضي، والأصناف المعلّمة تتربط به. المبيعات القديمة محفوظة بأسمائها.</div>
      <div class="flex-gap"><input type="text" id="lkQ" placeholder="ابحث باسم الصنف أو SKU" onkeydown="if(event.key==='Enter')lkSearch()"><button class="btn btn-sm" onclick="lkSearch()">🔍 بحث</button><button class="btn btn-sm" onclick="lkNoCost()">أصناف بدون تكلفة</button></div>
      <div id="lkRes" class="table-wrap"><small style="opacity:.75">اكتب اسم صنف (أو جزء منه) أو SKU واضغط بحث، أو اضغط "أصناف بدون تكلفة" لعرض أول 40 صنف حر بدون تكلفة. مفيش قائمة كاملة بتتحمل عشان السرعة.</small></div>
      <div class="flex-gap" style="margin:8px 0;"><input type="text" id="lkName" placeholder="الاسم الجديد للمنتج (مطلوب)"><input type="text" id="lkSku" placeholder="SKU (فاضي = تلقائي)" onblur="lkSkuInfo()"><input type="number" id="lkCost" placeholder="التكلفة للوحدة"><button class="btn btn-primary" onclick="lkDo()">🔗 تحويل المعلّم لمنتج في المخزن (<span id="lkN">0</span>)</button></div>
      <div id="lkHint" style="font-size:.85em;opacity:.8;"></div>
      <h4 style="margin-top:14px;">المنتجات المسجّلة من الربط</h4><div id="lkGroups" class="table-wrap">...</div>
      <div style="margin:10px 0;">⚠️ أصناف حرة بدون تكلفة: <b>${r.noCost}</b> — اكتب التكلفة من تبويب الأرباح.</div>
      <h4>السجل (آخر 60)</h4><div class="table-wrap"><table><thead><tr><th>الوقت</th><th>النوع</th><th>التفاصيل</th><th>المبلغ</th><th>بواسطة</th><th>الحالة</th><th>القرار</th></tr></thead><tbody>${hs}</tbody></table></div>`;
    lkGroups();
  }
  function lkSel() { return [...document.querySelectorAll('#lkRes .lkChk:checked')].map(x => STATE.lkItems[+x.dataset.i]); }
  function lkTick() { const s = lkSel(); $('lkN').innerText = s.length; if (s.length && !STATE.lkFilled) { STATE.lkFilled = 1; if (s[0].sku) $('lkSku').value = s[0].sku;  if (s[0].cost !== null && s[0].cost !== undefined) $('lkCost').value = s[0].cost; lkSkuInfo(); } if (!s.length) STATE.lkFilled = 0; }
  async function lkSearch(nc) { STATE.lkNc = !!nc; const q = $('lkQ').value.trim(); if (!q && !nc) { toast('اكتب اسم صنف أو SKU الأول', true); return; } $('lkRes').innerHTML = 'جاري البحث...'; const r = nc ? await runServer('noCostFreeItemsData', STATE.password) : await runServer('searchFreeItemsData', q, STATE.password); if (!r.success) { $('lkRes').innerHTML = esc(r.message || 'تعذر البحث'); return; } STATE.lkItems = r.items; STATE.lkFilled = 0; $('lkN').innerText = 0;
    $('lkRes').innerHTML = r.items.length ? `<table><thead><tr><th></th><th>الصنف</th><th>الاسم الجديد</th><th>SKU</th><th>التكلفة</th><th>مرات البيع</th></tr></thead><tbody>${r.items.map((x, i) => `<tr><td><input type="checkbox" class="lkChk" data-i="${i}" onchange="lkTick()"></td><td>${esc(x.name)}</td><td>${esc(x.nn || '')}</td><td>${esc(x.sku)}</td><td>${x.cost === null || x.cost === undefined ? '—' : esc(x.cost)}</td><td>${x.count}</td></tr>`).join('')}</tbody></table>${r.total > r.items.length ? '<small>فيه ' + r.total + ' نتيجة، اكتب بحث أدق</small>' : ''}` : 'مفيش نتائج'; }
  function lkNoCost() { lkSearch(true); }
  async function lkSkuInfo() { const sk = $('lkSku').value.trim(); if (!sk) { $('lkHint').innerText = ''; return; } const r = await runServer('skuInfoData', sk, STATE.password); if (!r.success || !r.valid) { $('lkHint').innerText = 'SKU لازم 5 أرقام'; return; } let h = 'SKU ' + r.sku + ': '; if (r.product) { h += 'منتج في المخزن (' + r.product.name + ') سعر شرائه ' + r.product.cost; if (!$('lkCost').value) $('lkCost').value = r.product.cost; } else if (r.shared !== null) { h += 'تكلفة مشتركة حالياً ' + r.shared + ' (' + r.members + ' صنف)'; if (!$('lkCost').value) $('lkCost').value = r.shared; } else h += 'جديد'; if (!r.groupOk) h += ' | كود المجموعة ' + r.sku.slice(0, 2) + ' غير موجود'; $('lkHint').innerText = h; }
  async function lkDo() { const s = lkSel(); if (!s.length) { toast('علّم صنف واحد على الأقل', true); return; } const sk = $('lkSku').value.trim(), co = $('lkCost').value, nm = $('lkName').value.trim(); if (!nm) { toast('اكتب الاسم الجديد للمنتج', true); return; } if (!co) { toast('اكتب التكلفة', true); return; } showLoader('جاري الفحص...'); const pv = await runServer('previewLinkData', s.map(x => x.key), STATE.password); hideLoader(); if (!pv.success) { toast(pv.message, true); return; }
    const where = pv.places.map(p => '   - ' + p.label + ': ' + p.rows + ' سطر').join('\n') || '   - مفيش مبيعات'; if (!confirm('هيتعمل كده:\n• تسجيل منتج واحد في المخزن باسم \"' + nm + '\" (SKU: ' + (sk || 'تلقائي') + '، تكلفة ' + co + ' ج.م، كمية 0، سعر البيع فاضي)\n• تغيير اسم ' + s.length + ' صنف (' + s.slice(0, 4).map(x => x.name).join(' ، ') + (s.length > 4 ? ' ...' : '') + ') للاسم الجديد في كل الأماكن دي:\n' + where + '\n• المبالغ والكميات والأرصدة ما بتتغيرش (بيتحقق منها بعد التنفيذ)\n• الأسماء القديمة كلها محفوظة سطر بسطر في سجل الأصناف\nتأكيد؟')) return; showLoader('جاري الربط...'); const r = await runServer('bulkLinkSkuData', s.map(x => x.key), sk, co, nm, STATE.password); hideLoader(); toast(r.message, !r.success); if (r.success) { lkSearch(STATE.lkNc); lkGroups(); } }
  async function lkGroups() { const b = $('lkGroups'); if (!b) return; const r = await runServer('getSharedSkuGroupsData', STATE.password); if (!r.success) { b.innerHTML = esc(r.message || ''); return; } STATE.lkG = r.groups;
    b.innerHTML = r.groups.length ? `<table><thead><tr><th>SKU</th><th>المنتج</th><th>التكلفة</th><th>الكمية</th><th>الأصناف الأصلية</th></tr></thead><tbody>${r.groups.map((g, gi) => `<tr><td><b>${esc(g.sku)}</b></td><td>${esc(g.name)}</td><td>${g.cost === null ? '—' : esc(g.cost)}</td><td>${g.qty === null ? '—' : esc(g.qty)}</td><td>${g.members.map((m, mi) => esc(m.name) + ' <button class="btn btn-sm" title="فك" onclick="lkUnlink(${gi},${mi})">فك</button>').join('<br>')}</td></tr>`).join('')}</tbody></table>` : 'لسه مفيش منتجات مربوطة'; }
  async function lkSetName(gi, v) { const g = STATE.lkG[gi]; const r = await runServer('setSkuNameData', g.sku, v, STATE.password); toast(r.message, !r.success); }
  async function lkSetCost(gi, v) { const g = STATE.lkG[gi]; const r = await runServer('setSkuCostData', g.sku, v, STATE.password); toast(r.message, !r.success); }
  async function lkUnlink(gi, mi) { const m = STATE.lkG[gi].members[mi]; if (!confirm('فك الصنف "' + m.name + '" من المجموعة؟ هياخد SKU جديد وتكلفته بتفضل زي ما هي.')) return; const r = await runServer('unlinkSkuItemData', m.key, STATE.password); toast(r.message, !r.success); lkGroups(); }
  async function deficitReq(i) { const x = STATE.reqPend[i]; if (!x) return; if (!confirm('تسجيل الهدية كعجز ' + x.amount + ' ج.م؟ هتتشال من مصاريف العروض وتتخصم من الأرباح كعجز.')) return; showLoader('جاري التنفيذ...'); const r = await runServer('deficitRequestData', x.id, '', STATE.password); hideLoader(); toast(r.message, !r.success); loadRequests(); }
  async function deductReq(i) { const x = STATE.reqPend[i]; if (!x) return; if (!confirm('تأكيد الطلب وخصم ' + x.amount + ' ج.م من ' + x.by + '؟ هيتسجل سطر خصم جديد.')) return; showLoader('جاري التنفيذ...'); const r = await runServer('deductRequestData', x.id, '', STATE.password); hideLoader(); toast(r.message, !r.success); loadRequests(); }
  async function decideReq(i, ok) {
    const x = STATE.reqPend[i]; if (!x) return;
    if (!ok && x.type === 'طلب بيع') { if (!confirm('رفض طلب البيع؟ مفيش تغيير في الأرصدة.')) return; } else if (!ok && !confirm('رفض الطلب؟ هيتسجل سطر عكسي جديد ويرجع المبلغ/المخزن/النقاط. الأصل لا يُحذف.')) return;
    showLoader('جاري التنفيذ...'); const r = await runServer(ok ? (x.type === 'طلب بيع' ? 'approveSaleRequest' : 'confirmRequestData') : 'rejectRequestData', x.id, ...(ok && x.type === 'طلب بيع' ? [] : ['']), STATE.password); hideLoader(); toast(r.message, !r.success); loadRequests(); if (!ok) { try { loadSalesData(false); } catch (_) {} }
  }
  async function decideMerge(i, ok) {
    const x = STATE.reqSug[i]; if (!x) return;
    if (ok && !confirm('ربط تكلفة [' + x.name + '] مع [' + x.label + '] ؟ (نفس التكلفة في الربح فقط، لا يتغير شيء آخر. يمكن فك الربط)')) return;
    showLoader('جاري الحفظ...'); const r = await runServer(ok ? 'approveMergeData' : 'dismissMergeData', x.key, x.target, STATE.password); hideLoader(); toast(r.message, !r.success); loadRequests();
  }
  /* ===== تقرير الأسبوع (السبت → الجمعة) — متاح في التطبيق في أي وقت، وبيتبعت تلقائي كل جمعة بالليل ===== */
  function wkAddDay(day, n) { const p = String(day).split('-'); const d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); d.setUTCDate(d.getUTCDate() + Number(n || 0)); return d.toISOString().slice(0, 10); }
  function wkFriOf(day) { const dow = new Date(day + 'T12:00:00Z').getUTCDay(); return wkAddDay(day, -((dow + 2) % 7)); }
  function wkTodayCairo() { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  async function openWeeklyReport(friDay) {
    const lastFri = wkFriOf(wkTodayCairo());
    const fri = friDay || lastFri, sat = wkAddDay(fri, -6);
    openModal('📅 تقرير الأسبوع', '<div id="wkBody" style="padding:6px;">جاري الحساب...</div>');
    const r = await runServer('getWeeklyProfitsData', sat, fri, STATE.password);
    const box = $('wkBody'); if (!box) return;
    if (!r || !r.success) { box.innerHTML = '<div style="padding:10px;">' + esc((r && r.message) || 'تعذر حساب التقرير') + '</div>'; return; }
    const n = v => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const dd = s => String(s).slice(8, 10) + '/' + String(s).slice(5, 7);
    const row = (t, v, b) => `<tr><td>${t}</td><td style="text-align:left;font-weight:${b ? 800 : 400};${b ? 'color:var(--gold);' : ''}">${v}</td></tr>`;
    let h = `<h4 style="margin:2px 0 8px;">من السبت ${dd(r.from)} إلى الجمعة ${dd(r.to)}</h4><div class="table-wrap"><table><tbody>`;
    h += row('💵 المبيعات' + (r.nInv ? ` — ${r.nInv} فاتورة` : ''), n(r.sales), true);
    h += row('📦 تكلفة البضاعة', n(r.cost));
    h += row('✅ مجمل الربح', n(r.gross), true);
    if (r.offers) h += row('🎁 عروض وهدايا', n(r.offers));
    if (r.deficit) h += row('📉 عجز هدايا', n(r.deficit));
    h += row('💸 مصروفات', n(r.expenses));
    h += row('👷 مرتبات مدفوعة', n(r.salaries));
    h += row(`🏠 مصاريف ثابتة (حصة ${r.days} يوم)`, n(r.fixed));
    h += row('💰 صافي ربح الأسبوع', n(r.net), true);
    h += '</tbody></table></div>';
    h += '<div style="font-size:.9em;line-height:1.9;padding:6px 2px;">';
    if (r.topItem) h += `🏆 أكثر صنف: <b>${esc(r.topItem.name)}</b> (${r.topItem.n})<br>`;
    if (r.topSeller) h += `🧑‍💼 أكثر بائع: <b>${esc(r.topSeller.name)}</b> — ${n(r.topSeller.sales)}<br>`;
    if (r.topDay) h += `📈 أعلى يوم: <b>${esc(r.topDay.name)} ${dd(r.topDay.day)}</b> — ${n(r.topDay.sales)}<br>`;
    if (r.prev) h += `📊 الأسبوع اللي فات: مبيعات ${n(r.prev.sales)} — صافي ${n(r.prev.net)}<br>`;
    h += '</div>';
    if (r.noCostSales) h += `<div style="background:rgba(255,193,7,.12);border:1px solid rgba(255,193,7,.5);border-radius:8px;padding:8px;font-size:.85em;line-height:1.7;">⚠️ مبيعات بتكلفة مش معروفة: <b>${n(r.noCostSales)}</b> ج.م (${Math.round(r.noCostSales / (r.sales || 1) * 100)}% من مبيعات الأسبوع). الربح فوق الحقيقي بالمبلغ ده — سجّل سعر شراء الأصناف دي في المخزون.</div>`;
    const nextOn = wkAddDay(fri, 7) <= lastFri;
    h += `<div class="flex-gap" style="margin-top:10px;justify-content:space-between;"><button class="btn btn-sm" onclick="openWeeklyReport('${wkAddDay(fri, -7)}')">‹ الأسبوع اللي فات</button>${nextOn ? `<button class="btn btn-sm" onclick="openWeeklyReport('${wkAddDay(fri, 7)}')">الأسبوع اللي بعده ›</button>` : ''}</div>`;
    h += '<div style="font-size:.78em;opacity:.7;margin-top:8px;">بيتبعت تلقائي على تليجرام كل جمعة بالليل، والتقرير ده متاح في أي وقت.</div>';
    box.innerHTML = h;
  }
  function initProfits() { const d = new Date(), m = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); if (!$('prFrom').value) { $('prFrom').value = m; $('prTo').value = m; loadProfits(); } loadFreeItems(); }
  async function loadMoneySections() { const el = $('moneySecBox'); if (!el || !STATE.isMaster) return; const r = await runServerQuiet('getMoneySectionsData', STATE.password); if (!r || !r.success) { el.innerHTML = ''; return; } const f = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }), row = (k, v, c) => '<div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0;"><span style="color:var(--muted);">' + k + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b></div>', b = r.by || {}, cm = r.com || {}, fw = r.fawry || {}, box = (t, body) => '<div style="background:var(--bg);border:1px solid #334155;border-radius:10px;padding:8px 10px;margin-bottom:6px;"><div style="font-weight:700;color:var(--gold);margin-bottom:4px;">' + t + '</div>' + body + '</div>'; el.innerHTML = '<div style="font-weight:700;margin-bottom:6px;">أقسام الفلوس (شهر ' + esc(r.month) + ') - أدمن فقط</div>' + box('🛒 المبيعات', row('مبيعات المنتجات', f(b['بيع منتج'] || 0), 'var(--success)') + row('مرتجعات', f((b['مرتجع'] || 0) + (b['عكس مرتجع'] || 0))) + row('مصروفات وصادر', f((b['مصروفات وصادر'] || 0) + (b['عكس مصروف'] || 0))) + row('سداد موردين', f(b['سداد مورد'] || 0)) + row('صافي الحركة', f(r.salesPool), 'var(--gold)') + '') + box('⚡ فوري', row('أول الشهر', f(fw.open)) + row('المتوقع', f(fw.exp)) + row('المعدود', f(fw.cnt)) + row(fw.diff > 0 ? 'أرباح فوري (تترحّل آخر الشهر)' : 'الفرق', (fw.diff > 0 ? '+' : '') + f(fw.diff), fw.diff > 0 ? 'var(--success)' : (fw.diff < 0 ? 'var(--danger)' : 'var(--success)')) + '<div style="font-size:10px;color:var(--muted);">⚠️ افتراض: زيادة فوري عن المتوقع = ربح للمحل.</div>') + box('💰 ربح الكاش (عمولات الإيداع)', row('عمولات هذا الشهر', f(cm.earned || 0), 'var(--success)') + row('اتسحب للكاش', f(cm.toCash || 0)) + row('اتصرف مصاريف', f(cm.toExp || 0)) + row('رصيد العمولات المتبقي', f(cm.balance || 0), 'var(--gold)') + '<div style="font-size:10px;color:var(--muted);">⚠️ افتراض: ربح الكاش = إيداعات العمولة، خارج المتوقع، منفصل عن المبيعات وفوري.</div>'); }
  async function loadProfits() { loadMoneySections(); loadSellersReport(); try { loadAdjBox_(); loadWholesaleBox_(); } catch (e) {}
    const f = $('prFrom').value, t = $('prTo').value || f; if (!f) { toast('اختر الشهر', true); return; }
    showLoader('جاري حساب الأرباح...'); const r = await runServer('getProfitsData', f, t, STATE.password); hideLoader();
    if (!r.success) { $('profitsBox').innerHTML = esc(r.message || 'تعذر الحساب'); return; }
    const n = v => Number(v).toLocaleString('en-US'), T = r.total, row = (o, b) => `<tr${b ? ' style="font-weight:800;color:var(--gold);"' : ''}><td>${esc(o.month || 'الإجمالي')}</td><td>${n(o.sales)}</td><td>${n(o.cost)}</td><td style="color:var(--success);font-weight:700;">${n(o.gross)}</td><td style="color:var(--danger);">${n(o.offers || 0)}</td><td style="color:var(--danger);">${n(o.deficit || 0)}</td><td>${n(o.expenses)}</td><td>${n(o.salaries)}</td><td>${n(o.fixed || 0)}</td><td style="font-weight:800;color:${o.net >= 0 ? 'var(--success)' : 'var(--danger)'};">${n(o.net)}</td></tr>`;
    $('profitsBox').innerHTML = `<div class="table-wrap"><table><thead><tr><th>الشهر</th><th>المبيعات</th><th>تكلفة البضاعة</th><th>مجمل الربح</th><th>🎁 مصاريف عروض (هدايا)</th><th>📉 عجز هدايا</th><th>مصروفات</th><th>مرتبات</th><th>مصاريف ثابتة</th><th>صافي الربح</th></tr></thead><tbody>${r.months.map(o => row(o)).join('')}${r.months.length > 1 ? row(T, true) : ''}</tbody></table></div><div style="font-size:.8em;opacity:.85;margin-top:8px;">مبيعات بدون سعر جملة (مش محسوبة في الربح خالص): ${n(T.noCostSales)} ج.م<br>سلف موظفين (غير محسوبة كمصروف): ${n(T.advances)} ج.م<br>${esc(r.note)}</div>`;
  }
  /* ===== 179: زيادة/عجز + تحديد أسعار الجملة (للمدير فقط) ===== */
  async function loadAdjBox_() {
    const el = $('adjBox'); if (!el) return;
    if (!STATE.isMaster) { el.innerHTML = ''; return; }
    const r = await runServerQuiet('getAdjData', STATE.password);
    if (!r || !r.success) { el.innerHTML = ''; return; }
    const t = r.totals || {}, n = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
    const box = (k, v, o, c) => '<div style="flex:1;min-width:140px;background:var(--bg);border:1px solid #334155;border-radius:10px;padding:8px 10px;"><div style="font-weight:700;color:var(--gold);">' + k + '</div><div style="font-size:18px;font-weight:800;color:' + c + ';">' + n(v) + ' ج.م</div><div style="font-size:11px;color:var(--muted);">لسه مش متسوى: ' + n(o) + ' ج.م</div></div>';
    el.innerHTML = '<div style="font-weight:700;margin-bottom:6px;">زيادة / عجز</div><div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      box('⬆️ زيادة', t.up, t.openUp, 'var(--success)') + box('⬇️ عجز', t.down, t.openDown, 'var(--danger)') + '</div>' +
      '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;"><input type="number" id="adjAmt" min="1" placeholder="المبلغ" style="flex:1;min-width:90px;"><input type="text" id="adjNote" placeholder="ملاحظة (اختياري)" style="flex:2;min-width:120px;"><button class="btn btn-sm btn-gold" onclick="addAdj_(\'زيادة\')">تسجيل زيادة</button><button class="btn btn-sm btn-danger" onclick="addAdj_(\'عجز\')">تسجيل عجز</button></div>' +
      (r.list && r.list.length ? '<div style="margin-top:8px;font-size:12px;">' + r.list.slice(-12).reverse().map(x => '<div style="display:flex;justify-content:space-between;gap:6px;border-top:1px solid #1f2937;padding:4px 0;"><span>' + esc(x.kind) + ' ' + n(x.amount) + ' ج.م' + (x.note ? ' — ' + esc(x.note) : '') + '</span><span>' + (x.status === 'تمت التسوية' ? '✅ متسوى' : '<button class="btn btn-sm" onclick="settleAdj_(\'' + esc(x.id) + '\')">تسوية</button>') + '</span></div>').join('') + '</div>' : '');
  }
  async function addAdj_(kind) {
    const a = $('adjAmt').value, nt = $('adjNote').value;
    if (!(Number(a) > 0)) return toast('اكتب المبلغ', true);
    showLoader('جاري الحفظ...'); const r = await runServer('addAdjData', kind, a, nt, STATE.password); hideLoader();
    toast((r && r.message) || 'تم', !(r && r.success));
    if (r && r.success) { $('adjAmt').value = ''; $('adjNote').value = ''; loadAdjBox_(); }
  }
  async function settleAdj_(id) {
    showLoader('جاري الحفظ...'); const r = await runServer('settleAdjData', id, STATE.password); hideLoader();
    toast((r && r.message) || 'تم', !(r && r.success)); if (r && r.success) loadAdjBox_();
  }
  async function loadWholesaleBox_() {
    const el = $('wpBox'); if (!el) return;
    if (!STATE.isMaster) { el.innerHTML = ''; return; }
    const r = await runServerQuiet('getWholesaleListData', STATE.password);
    if (!r || !r.success) { el.innerHTML = ''; return; }
    const items = r.items || [];
    if (!items.length) { el.innerHTML = '<div style="font-weight:700;color:var(--success);">✅ كل المنتجات ليها سعر جملة</div>'; return; }
    el.innerHTML = '<div style="font-weight:700;margin-bottom:6px;">تحديد أسعار الجملة <span style="color:var(--muted);font-size:12px;">(' + items.length + ' منتج بدون سعر جملة — مش محسوبين في الربح)</span></div>' +
      items.map(x => '<div style="display:flex;gap:6px;align-items:center;border-top:1px solid #1f2937;padding:5px 0;"><span style="flex:1;font-size:13px;">' + esc(x.name) + '<br><small style="color:var(--muted);">' + esc(String(x.code || '')) + ' · سعر البيع ' + (Number(x.price) || 0) + ' ج · اتباع ' + (Number(x.sales) || 0) + ' مرة</small></span><input type="number" id="wp_' + esc(String(x.code)) + '" min="0" placeholder="تكلفة الوحدة" style="width:95px;"><button class="btn btn-sm btn-gold" onclick="saveWholesale_(\'' + esc(String(x.code)) + '\')">حفظ</button></div>').join('');
  }
  async function saveWholesale_(code) {
    const inp = $('wp_' + code); if (!inp) return;
    const v = Number(inp.value); if (!(v > 0)) return toast('اكتب سعر الجملة', true);
    showLoader('جاري الحفظ...'); const r = await runServer('setWholesalePriceData', code, v, STATE.password); hideLoader();
    toast((r && r.message) || (r && r.success ? 'اتحفظ ✅' : 'تعذر الحفظ'), !(r && r.success));
    if (r && r.success) { loadWholesaleBox_(); loadProfits(); }
  }
  function openAdjustSupplierModal(idx) {
    const s = STATE.suppliers[idx]; if (!s) return;
    openModal('تسوية رصيد المورد: ' + s.name, '<div class="form-row"><label>المتبقي له الآن</label><input type="text" value="' + s.remainingDebt + ' ج.م" disabled></div><div class="form-row"><label>نوع التسوية (لا تمس الدرج أو المحافظ)</label><select id="adjSupKind"><option value="inc">زيادة رصيد المورد (دين إضافي بدون فاتورة)</option><option value="dec">تخفيض رصيد المورد (بدون دفع نقدي)</option></select></div><div class="form-row"><label>المبلغ</label><input type="number" id="adjSupAmt" min="0"></div><div class="form-row"><label>السبب (إجباري)</label><input type="text" id="adjSupNotes" placeholder="مثال: فرق حساب / بضاعة قديمة"></div><button class="btn btn-gold" style="width:100%;" onclick="confirmAdjustSupplier(\'' + jsAttr(s.id) + '\')">حفظ التسوية</button>');
  }
  async function confirmAdjustSupplier(id) {
    const amt = $('adjSupAmt').value, kind = $('adjSupKind').value, note = $('adjSupNotes').value;
    showLoader('جاري الحفظ...'); const r = await runServer('adjustSupplierBalanceData', id, amt, kind, note); hideLoader(); toast(r.message, !r.success);
    if (r.success) { closeModal(); loadSuppliers(); if (r.id) openVoucher(r.id); }
  }
  async function openSupplierStatement(idx) {
    const s = STATE.suppliers[idx]; if (!s) return;
    showLoader('جاري تجهيز الكشف...'); const r = await runServer('getSupplierStatementData', s.id); hideLoader();
    if (srvFail_(r, 'تعذر التحميل')) return;
    STATE.curStmt = { id: 'STMT-' + String(r.supplier.name).replace(/\s+/g, '').slice(0, 12), title: 'كشف حساب مورد', label: 'المورد', party: r.supplier.name, s: r.s, kv: [['إجمالي الديون', r.supplier.totalDebt], ['المسدد', r.supplier.totalPaid]], rows: (r.rows || []).map(x => [x.date + ' ' + x.type, x.amount]), total: r.supplier.remainingDebt, totalLabel: 'المتبقي للمورد' };
    const body = (r.rows || []).map(x => '<tr><td style="font-size:11px;">' + esc(x.date) + '<div style="color:var(--muted);">' + esc(x.id) + '</div></td><td>' + esc(x.type) + '<div class="clamp" style="font-size:11px;color:var(--muted);">' + esc(x.notes) + '</div></td><td>' + x.amount + '</td><td>' + (x.id.indexOf('INV-') === 0 ? '' : '<button class="btn btn-sm" onclick="closeModal();openVoucher(\'' + jsAttr(x.id) + '\')">🧾</button>') + '</td></tr>').join('');
    openModal('📄 كشف حساب: ' + r.supplier.name, '<div style="font-size:13px;line-height:1.8;">إجمالي الديون: <b>' + r.supplier.totalDebt + '</b> • المسدد: <b>' + r.supplier.totalPaid + '</b> • المتبقي: <b style="color:var(--danger);">' + r.supplier.remainingDebt + '</b></div><div class="table-wrap" style="max-height:380px;overflow-y:auto;"><table><thead><tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th></th></tr></thead><tbody>' + (body || '<tr><td colspan="4">لا توجد حركات</td></tr>') + '</tbody></table></div><div class="flex-gap" style="margin-top:8px;"><button class="btn btn-primary" style="flex:1;" onclick="stmtDoc()">⬇️ تحميل / 📤 إرسال الكشف</button></div>');
  }
  function openPaySupplierModal(idx) {
    const s = STATE.suppliers[idx]; if (!s) return;
    const opts = STATE.dynamicWallets.map(w => `<option value="WALLET:${esc(w.id)}">📱 ${esc(w.name)}${w.number ? ` (${esc(w.number)})` : ''} - المتاح: ${w.balance} ج.م</option>`).join('');
    openModal(`سداد للمورد: ${s.name}`, `<div class="form-row"><label>المتبقي له</label><input type="text" value="${s.remainingDebt} ج.م" disabled></div><div class="form-row"><label>المبلغ المدفوع</label><input type="number" id="paySupAmt" max="${s.remainingDebt}"></div><div class="form-row"><label>جهة الدفع</label><select id="paySupSrc"><option value="drawer">درج المبيعات</option><option value="physicalCash">فلوس الكاش (باليد)</option>${opts}</select></div><div class="form-row"><input type="text" id="paySupNotes" placeholder="ملاحظات..."></div><button class="btn btn-success w-100" onclick="confirmPaySupplier('${jsAttr(s.id)}')">تأكيد السداد</button>`);
  }
  async function confirmPaySupplier(id) { const amt_ = numAr($('paySupAmt').value); if (!(amt_ > 0)) return toast('اكتب مبلغ السداد', true); if (!nfBusy_('paySup')) return; showLoader('جاري السداد...'); try { const r = await runServer('paySupplierDebtData', id, amt_, $('paySupSrc').value, $('paySupNotes').value, STATE.user, STATE.password); hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadSuppliers(); loadSalesData(true); loadCashDashboard(); vch(r); } } catch (e) { hideLoader(); toast((e && e.message) || 'تعذر السداد', true); } finally { nfBusyDone_('paySup'); } }

  const WA_BASE = 'https:' + String.fromCharCode(47, 47) + 'wa.me/';
  function waTpl_(k, d, o) { let x = String((STATE.settings && STATE.settings[k]) || '').trim() || d; Object.keys(o || {}).forEach(n => { x = x.split('{' + n + '}').join(o[n]); }); return x; }
  function waLink_(phone, msg) { const d = String(phone || '').replace(/\D/g, ''); if (d.length < 10) return ''; return WA_BASE + '20' + d.slice(-10) + '?text=' + encodeURIComponent(msg); }
  function shWA(i) { const it = (STATE.shList || [])[i]; if (!it) return; const msg = waTpl_('waTplAvail', 'أهلاً {name} 👋 الصنف اللي طلبته ({item}) وصل عندنا في نافع ستور وجاهز تستلمه. في انتظارك 🌟', { name: it.customerName || '', item: it.itemName || '' }), u = waLink_(it.customerPhone, msg); if (!u) return toast('رقم العميل غير صحيح', true); window.open(u, '_blank'); STATE.shWaId = it.id; openModal('تم فتح الواتساب', '<div style="margin-bottom:8px;">بعد ما تبعت الرسالة، تسجّل إن العميل اتبلغ؟</div><div class="flex-gap"><button class="btn btn-success" onclick="shWaDone()">آه، سجّل: تم إبلاغ العميل 📲</button><button class="btn btn-sm" onclick="closeModal()">لا</button></div>'); }
  async function shWaDone() { closeModal(); await changeShortageStatus(STATE.shWaId, 'تم إبلاغ العميل بالتوافر 📲'); }
  function custPtsWA() { const h = STATE.custHint || {}, ph = ($('posCustPhone').value || '').trim(), nm = ($('posCustName') && $('posCustName').value || '').trim(); const msg = waTpl_('waTplPts', 'أهلاً {name} 🎁 رصيد نقاطك عندنا {pts} نقطة، وعندك هدية تستبدلها في نافع ستور. في انتظارك!', { name: nm, pts: h.pts || 0 }), u = waLink_(ph, msg); if (!u) return toast('رقم العميل غير صحيح', true); window.open(u, '_blank'); }
  async function openWaTpl() { const S = STATE.settings || {}, v = (k, d) => esc(String(S[k] || d)); openModal('💬 رسائل الواتساب (بتفتح للإرسال بالضغط بس)', `<div style="font-size:12px;margin-bottom:6px;">المتغيرات: {name} الاسم، {item} الصنف، {pts} النقاط. متكتبش أسعار شراء.</div><div class="form-row"><label>رسالة وصول صنف مطلوب</label><textarea id="waTplAvail" rows="3">${v('waTplAvail', 'أهلاً {name} 👋 الصنف اللي طلبته ({item}) وصل عندنا في نافع ستور وجاهز تستلمه. في انتظارك 🌟')}</textarea></div><div class="form-row"><label>رسالة الفاتورة بعد البيع ({inv} رقم الفاتورة، {items} الأصناف، {total} الإجمالي)</label><textarea id="waTplInv" rows="3">${v('waTplInv', 'أهلاً {name}، فاتورتك {inv} الإجمالي {total} ج. شكراً لتعاملك مع نافع ستور.')}</textarea></div><label style="display:block;margin:6px 0;"><input type="checkbox" id="waInvOn" ${/^(0|false|off)$/i.test(String(S.waInvOn || '1')) ? '' : 'checked'}> إظهار زر واتساب بعد كل فاتورة لعميل</label><div class="form-row"><label>جملة الكوبون (بتتضاف للفاتورة لو العميل جديد: {cpct} {coupon} {cexp})</label><textarea id="waTplCpn" rows="2">${v('waTplCpn', '🎁 هديتنا ليك: كوبون خصم {cpct}% على فاتورتك الجاية، الكود {coupon} (صالح لحد {cexp}).')}</textarea></div><div class="form-row"><label>رسالة النقاط والهدية</label><textarea id="waTplPts" rows="3">${v('waTplPts', 'أهلاً {name} 🎁 رصيد نقاطك عندنا {pts} نقطة، وعندك هدية تستبدلها في نافع ستور. في انتظارك!')}</textarea></div><div class="form-row"><label>أقل نقاط يظهر عندها زر الهدية</label><input type="number" id="waPtsThreshold" value="${v('waPtsThreshold', 25)}"></div><button class="btn btn-gold w-100" onclick="saveWaTpl()">حفظ</button>`); }
  async function saveWaTpl() { const o = { waTplAvail: $('waTplAvail').value, waTplPts: $('waTplPts').value, waTplInv: $('waTplInv').value, waTplCpn: $('waTplCpn').value, waInvOn: $('waInvOn').checked ? '1' : '0', waPtsThreshold: $('waPtsThreshold').value }; const r = await runServer('saveStoreSettings', o, STATE.password); toast(r.success ? 'اتحفظت الرسائل ✅' : r.message, !r.success); if (r.success) { STATE.settings = Object.assign(STATE.settings || {}, o); closeModal(); } }
  async function loadShortages() {
    const r = await runServer('getShortagesData', $('shortFilter').value, ''); if (!r.success) return;
    STATE.shList = r.items || [];
    $('shortagesTableBody').innerHTML = (r.items || []).map(it => `
      <tr>
        <td>${esc(it.date)}</td><td>${esc(it.orderType)}</td><td><b>${esc(it.itemName)}</b></td><td>${it.qty}</td><td>${esc(it.customerName)}</td><td>${esc(formatPhoneClient(it.customerPhone))}</td>
        <td><span class="badge ${it.status.includes('تم') ? 'badge-ok' : 'badge-warn'}">${esc(it.status)}</span></td>
        <td><select onchange="changeShortageStatus('${jsAttr(it.id)}',this.value)" style="width:auto;padding:4px;"><option value="قيد الانتظار ⏳" ${it.status.includes('انتظار')?'selected':''}>قيد الانتظار ⏳</option><option value="تم التوفير ✅" ${it.status.includes('التوفير')?'selected':''}>تم التوفير ✅</option><option value="تم إبلاغ العميل بالتوافر 📲" ${it.status.includes('إبلاغ')?'selected':''}>تم إبلاغ العميل بالتوافر 📲</option><option value="تم تسليمها للعميل ✅" ${it.status.includes('تسليمها')?'selected':''}>تم تسليمها للعميل ✅</option><option value="تم التسليم 🤝" ${it.status.includes('التسليم') && !it.status.includes('تسليمها')?'selected':''}>تم التسليم 🤝</option></select>${(it.status.includes('التوفير') || it.status.includes('إبلاغ')) && String(it.customerPhone || '').replace(/\D/g, '').length >= 10 ? ` <button class="btn btn-sm btn-success" onclick="shWA(${(r.items || []).indexOf(it)})">💬 واتساب</button>` : ''}</td>
      </tr>`).join('');
  }
  function openShortageModal() { openModal('+ تسجيل ناقص أو طلب عميل', '<div class="form-row"><label>النوع</label><select id="shType"><option value="نواقص محل">نواقص محل</option><option value="طلب عميل">طلب عميل</option></select></div><div class="form-row"><label>الصنف المطلوب</label><input type="text" id="shItem"></div><div class="form-row"><label>الكمية</label><input type="number" id="shQty" value="1" min="1"></div><div class="form-row"><label>اسم العميل</label><input type="text" id="shCust"></div><div class="form-row"><label>هاتف العميل</label><input type="text" id="shPhone"></div><div class="form-row"><label>ملاحظات</label><input type="text" id="shNotes"></div><button class="btn btn-gold w-100" onclick="saveShortageForm()">حفظ</button>'); }
  async function saveShortageForm() { const a = ['', $('shType').value, $('shItem').value, $('shQty').value, $('shCust').value, formatPhoneClient($('shPhone').value), $('shNotes').value, STATE.user]; closeModal(); bgSave('النقص', 'saveShortageData', a, { ok: () => loadShortages() }); }
  async function changeShortageStatus(id, st) { const r = await runServer('updateShortageStatus', id, st); toast(r.message, !r.success); loadShortages(); }

  async function loadNotes() {
    const r = await runServer('getNotesData', STATE.user); if (!r.success) return;
    STATE.notesList = r.notes || [];
    $('notesContainer').innerHTML = STATE.notesList.map((n, i) => `
      <div class="card" style="margin-bottom:0;border-right:3px solid var(--gold);">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--muted);margin-bottom:8px;flex-wrap:wrap;gap:4px;">
          <span>👥 الظهور: <b style="color:var(--gold);">${esc(n.visibility === 'all' ? 'الجميع' : n.visibility)}</b></span>
          ${STATE.isMaster || n.author === STATE.user ? `<div class="flex-gap"><button class="btn btn-sm" onclick="openEditNoteModal(${i})">تعديل</button><button class="btn btn-sm btn-danger" onclick="deleteNote('${jsAttr(n.id)}')">حذف</button></div>` : ''}
        </div>
        <div class="chat-box">${(n.thread || []).map(m => `<div class="chat-msg ${m.sender === STATE.user ? 'mine' : ''}"><div style="display:flex;justify-content:space-between;font-size:11px;color:var(--gold);margin-bottom:3px;"><b>${esc(m.sender)}</b><span>${esc(m.time || '')}</span></div><div style="white-space:pre-wrap;">${esc(m.text)}</div></div>`).join('')}</div>
        <div class="flex-gap"><input type="text" id="replyInp_${esc(n.id)}" placeholder="اكتب رداً في المحادثة..." onkeydown="if(event.key==='Enter') sendNoteReply('${jsAttr(n.id)}')"><button class="btn btn-sm btn-primary" onclick="sendNoteReply('${jsAttr(n.id)}')">إرسال 💬</button></div>
      </div>`).join('') || '<p style="color:var(--muted);">لا توجد محادثات أو ملاحظات حالياً</p>';
  }
  function openNoteModal() {
    const chks = (STATE.usersList || []).map(u => `<label style="display:inline-flex;align-items:center;gap:5px;margin-left:12px;cursor:pointer;color:var(--text);"><input type="checkbox" class="ntUserChk" value="${esc(u.name)}" style="width:auto;" checked> ${esc(u.name)}</label>`).join('');
    openModal('+ محادثة / ملاحظة جديدة', `<div class="form-row"><label>حدد الموظفين الذين تظهر لهم هذه الملاحظة:</label><div style="background:var(--bg);padding:8px;border-radius:8px;border:1px solid var(--border);">${chks}</div></div><div class="form-row"><label>نص الرسالة / الملاحظة</label><textarea id="ntText" rows="3"></textarea></div><button class="btn btn-gold w-100" onclick="saveNoteForm()">إرسال وبدء المحادثة 💬</button>`);
  }
  async function saveNoteForm() {
    const sel = [...document.querySelectorAll('.ntUserChk:checked')].map(c => c.value);
    const vis = sel.length === STATE.usersList.length ? 'all' : (sel.join(',') || STATE.user);
    showLoader('جاري الإرسال...'); const r = await runServer('saveNoteData', '', $('ntText').value, vis, true, STATE.user); hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadNotes(); }
  }
  function openEditNoteModal(idx) { const n = STATE.notesList[idx]; if (!n) return; openModal('✏️ تعديل نص الملاحظة الأساسية', `<div class="form-row"><textarea id="editNtText" rows="3">${esc(n.thread?.[0]?.text || '')}</textarea></div><button class="btn btn-primary w-100" onclick="confirmEditNote('${jsAttr(n.id)}')">حفظ التعديل</button>`); }
  async function confirmEditNote(id) { showLoader('جاري التعديل...'); const r = await runServer('saveNoteData', id, $('editNtText').value, '', true, STATE.user); hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadNotes(); } }
  async function sendNoteReply(id) { const inp = $('replyInp_' + id), txt = inp.value.trim(); if (!txt) return; inp.value = ''; const r = await runServer('replyToNoteData', id, txt, STATE.user); if (r.success) loadNotes(); else toast(r.message, true); }
  async function deleteNote(id) { if (!confirm('حذف هذه المحادثة؟')) return; const r = await runServer('deleteNoteData', id); toast(r.message); loadNotes(); }

  async function loadAdminTab() {
    const s = STATE.settings;
    $('setStoreName').value = s.storeName || ''; $('setStoreSub').value = s.storeSubTitle || '';
    $('setStorePhone').value = formatPhoneClient(s.storePhone || ''); $('setEarnRate').value = s.pointsEarnRate || 50;
    $('setExtraQr').value = s.receiptExtraQr || ''; $('setQrCustom').checked = s.receiptQrMode === 'custom'; $('setQrSaveName').value = ''; $('setRedeemRate').value = s.pointsRedeemRate || 1; $('setPointsDays').value = s.pointsValidityDays ?? 365;
    $('setNiceComment').value = s.niceComment || ''; $('setMasterPass').value = '';
    const [tg, us, lnks] = await Promise.all([runServer('getTelegramConfigData', STATE.password), runServer('getAllUsers', STATE.password), runServer('getExternalLinksData')]);
    if (tg?.success) { $('tgTokenInput').value = tg.tgBotToken || ''; $('tgChatInput').value = tg.tgChatId || ''; }
    if (us?.success) { STATE.usersList = us.users || []; loadEmployees(); loadRecentVouchers(); loadArchiveIndex(); }
    if (lnks?.success) { STATE.externalLinks = lnks.links || []; renderExternalLinks(); }
  }


  function pickQrLink() { const v = $('setQrLinkSel').value; if (v) $('setExtraQr').value = v; }
  function fillQrLinkSelect() {
    const sel = $('setQrLinkSel'); if (!sel) return;
    sel.innerHTML = '<option value="">- اختر رابطاً محفوظاً -</option>' + (STATE.externalLinks || []).map(l => `<option value="${esc(l.url)}">${esc(l.title)}</option>`).join('');
  }
  async function saveQrLinkToApps(txt) {
    const nm = ($('setQrSaveName') ? $('setQrSaveName').value : '').trim(); if (!nm || !txt || !/^https?:[/][/]/i.test(txt)) return;
    const cur = STATE.externalLinks || []; if (cur.some(l => l.url === txt)) return;
    const upd = [...cur, { id: 'LNK_' + Date.now().toString(36).toUpperCase(), title: nm, url: txt }];
    const r = await runServer('saveExternalLinksData', upd, STATE.password);
    if (r && r.success) { STATE.externalLinks = upd; renderExternalLinks(); toast('تم حفظ الرابط ضمن التطبيقات المحفوظة ✅'); }
  }

  function renderExternalLinks() {
    fillQrLinkSelect();
    const c = $('externalLinksContainer'); if (!c) return;
    if (!STATE.externalLinks.length) { c.innerHTML = '<div style="color:var(--muted);font-size:13px;text-align:center;padding:10px;">لا توجد روابط تطبيقات أو مواقع مضافة بعد. اضغط على "+ إضافة موقع / تطبيق" لإنشاء اختصاراتك.</div>'; return; }
    c.innerHTML = STATE.externalLinks.map((l, i) => {
      const url = /^https?:[/][/]/i.test(l.url) ? l.url : ('https:' + '/' + '/' + l.url);
      return `<div class="ext-link-row"><div style="flex:1;min-width:180px;"><div style="font-weight:700;font-size:14px;color:var(--text);">🌐 ${esc(l.title)}</div><div style="font-size:11px;color:var(--muted);direction:ltr;text-align:right;overflow:hidden;text-overflow:ellipsis;">${esc(url)}</div></div><div class="flex-gap"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-success">🚀 دخول (${esc(l.title)})</a><button class="btn btn-sm btn-primary" onclick="openExternalLinkModal(${i})">✏️ تعديل</button><button class="btn btn-sm btn-danger" onclick="deleteExternalLink(${i})">🗑️ حذف</button></div></div>`;
    }).join('');
  }
  function openExternalLinkModal(i = -1) {
    const it = (i >= 0 && STATE.externalLinks[i]) ? STATE.externalLinks[i] : { title: '', url: '' };
    openModal(i >= 0 ? `✏️ تعديل رابط: ${it.title}` : '+ إضافة موقع / تطبيق خارجي', `<div class="form-row"><label>اسم التطبيق أو الموقع (سيظهر على زر الدخول)</label><input type="text" id="extLnkTitle" value="${esc(it.title)}" placeholder="مثلاً: لوحة شحن فوري / نظام الحسابات"></div><div class="form-row"><label>الرابط (URL)</label><input type="url" id="extLnkUrl" value="${esc(it.url)}" placeholder="https:&#47;&#47;..." dir="ltr"></div><button class="btn btn-gold w-100" onclick="saveExternalLinkItem(${i})">حفظ في شيت الإدارة 🔗</button>`);
  }
  async function saveExternalLinkItem(i) {
    const title = $('extLnkTitle').value.trim(), url = $('extLnkUrl').value.trim(); if (!title || !url) return toast('يرجى إدخال اسم التطبيق والرابط!', true);
    const upd = [...STATE.externalLinks]; if (i >= 0 && upd[i]) upd[i] = { ...upd[i], title, url }; else upd.push({ id: 'LNK_' + Date.now().toString(36).toUpperCase(), title, url });
    showLoader('جاري حفظ الروابط في شيت Admin...'); const r = await runServer('saveExternalLinksData', upd, STATE.password); hideLoader(); toast(r.message, !r.success);
    if (r.success) { STATE.externalLinks = r.links || upd; closeModal(); renderExternalLinks(); }
  }
  async function deleteExternalLink(i) {
    if (!confirm('حذف هذا الاختصار من لوحة الإدارة؟')) return;
    const upd = STATE.externalLinks.filter((_, idx) => idx !== i);
    showLoader('جاري الحذف...'); const r = await runServer('saveExternalLinksData', upd, STATE.password); hideLoader(); toast(r.message, !r.success);
    if (r.success) { STATE.externalLinks = r.links || upd; renderExternalLinks(); }
  }

  async function saveSettingsForm() {
    showLoader('جاري الحفظ وتحديث الهوية...');
    const cp = formatPhoneClient($('setStorePhone').value.trim()), sName = $('setStoreName').value.trim();
    const ns = {
      storeName: sName, storeSubTitle: $('setStoreSub').value.trim(), storePhone: cp,
      pointsEarnRate: parseFloat($('setEarnRate').value) || 50, pointsRedeemRate: parseFloat($('setRedeemRate').value) || 1,
      pointsValidityDays: parseInt($('setPointsDays').value, 10) || 0, niceComment: $('setNiceComment').value.trim(), receiptExtraQr: $('setExtraQr').value.trim(), receiptQrMode: $('setQrCustom').checked ? 'custom' : 'off',
      receiptFooter: `شكراً لزيارتكم - ${sName}`
    };
    const np = $('setMasterPass').value.trim(); if (np) ns.masterPassword = np;
    const r = await runServer('saveStoreSettings', ns, STATE.password); hideLoader(); toast(r.message, !r.success);
    if (r.success) { saveQrLinkToApps(ns.receiptExtraQr); } if (r.success) { if (np) STATE.password = np; Object.assign(STATE.settings, ns); $('setStorePhone').value = cp; applyBrandingToUI(STATE.settings); }
  }

  async function addTelegramChatId() { const v = ($('tgChatAddInput').value || '').trim(); if (!/^-?\d{5,20}$/.test(v)) return toast('اكتب أرقام فقط', true); showLoader('جاري الإضافة...'); const r = await runServer('addTelegramChatIdData', v, STATE.password); hideLoader(); toast(r.message, !r.success); if (r.success) { $('tgChatInput').value = r.chatId || ''; $('tgChatAddInput').value = ''; } }
  async function saveTelegramSettings() { showLoader('جاري ربط تليجرام وحفظ البيانات في Admin...'); const r = await runServer('saveTelegramConfigData', $('tgTokenInput').value, $('tgChatInput').value, STATE.password); hideLoader(); toast(r.message, !r.success); }

  function curMonthStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function empRoleLabel(t) { t = t || []; return t.includes('أدمن') ? 'مدير' : (t.includes('تعديل_مخزن') ? 'مشرف مخزن وبيع' : 'كاشير'); }
  async function loadEmployees() {
    const mi = $('empMonth'); if (!mi) return; if (!mi.value) mi.value = curMonthStr();
    const r = await runServer('getEmployeesData', mi.value), tb = $('empTableBody');
    if (!r || !r.success) { tb.innerHTML = `<tr><td colspan="9">${esc((r && r.message) || 'تعذر التحميل')}</td></tr>`; return; }
    STATE.employees = r.employees || [];
    tb.innerHTML = STATE.employees.map((e, i) => `<tr><td><b>${esc(e.name)}</b><div style="font-size:11px;color:var(--muted);">${esc(e.phone || '-')}${e.active ? '' : ' | موقوف'}</div></td><td>${esc(empRoleLabel(e.roleTokens))}</td><td>${e.baseSalary}<div style="font-size:11px;color:var(--muted);">يومية ${e.dailyRate} (${e.workDays} يوم)</div></td><td>${e.advances}</td><td>${e.deductions}</td><td>${e.goods || 0}</td><td>${e.paid}</td><td><b>${e.remaining}</b></td><td style="white-space:nowrap;"><button class="btn btn-sm btn-primary" onclick="openEmployeeModal(${i})">✏️</button> <button class="btn btn-sm btn-success" onclick="openSalaryModal(${i})">💰</button> <button class="btn btn-sm" onclick="openEmpStatement(${i})">📒</button></td></tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:var(--muted);">لا يوجد موظفون</td></tr>';
  }
  function openEmployeeModal(i) {
    const e = i >= 0 ? STATE.employees[i] : { name: '', phone: '', roleTokens: ['بيع'], active: true, baseSalary: 0, workDays: 30 }, ed = i >= 0, t = e.roleTokens || [];
    const lvl = t.includes('أدمن') ? 'admin' : (t.includes('تعديل_مخزن') ? 'stock' : 'cashier');
    openModal(ed ? `✏️ تعديل الموظف: ${e.name}` : '+ موظف جديد', `<div class="form-row"><label>الاسم</label><input type="text" id="empName" value="${esc(e.name)}" ${ed ? 'disabled' : ''}></div><div class="form-row"><label>رقم الهاتف</label><input type="tel" id="empPhone" value="${esc(e.phone || '')}" placeholder="01xxxxxxxxx"></div><div class="form-row"><label>الصلاحيات</label><select id="empRole"><option value="cashier" ${lvl === 'cashier' ? 'selected' : ''}>كاشير: البيع والعملاء والمبيعات والنواقص والملاحظات</option><option value="stock" ${lvl === 'stock' ? 'selected' : ''}>مشرف مخزن: كاشير + تعديل المخزون</option><option value="admin" ${lvl === 'admin' ? 'selected' : ''}>مدير: كل الصلاحيات (المشتريات والموردين والإدارة)</option></select></div><div class="form-row"><label>الحالة</label><select id="empActive"><option value="1" ${e.active ? 'selected' : ''}>نشط</option><option value="0" ${e.active ? '' : 'selected'}>موقوف (لا يستطيع الدخول)</option></select></div><div class="form-row"><label>الراتب الأساسي الشهري (ج.م)</label><input type="number" id="empBase" value="${e.baseSalary || 0}"></div><div class="form-row"><label>أيام العمل في الشهر (اليومية = الراتب ÷ الأيام)</label><input type="number" id="empDays" min="1" max="31" step="1" value="${e.workDays || 26}"></div><div class="form-row"><label>${ed ? 'رقم سري جديد (اتركه فارغاً بدون تغيير)' : 'الرقم السري (4 إلى 8 أرقام)'}</label><input type="password" id="empPin" inputmode="numeric" autocomplete="new-password" placeholder="${ed ? 'بدون تغيير' : ''}"></div><button class="btn btn-gold w-100" onclick="saveEmployeeForm(${ed ? 'true' : 'false'})">حفظ</button>`);
  }
  async function saveEmployeeForm(isEdit) {
    const lv = $('empRole').value, roleTokens = lv === 'admin' ? ['أدمن'] : (lv === 'stock' ? ['بيع', 'تعديل_مخزن'] : ['بيع']);
    showLoader('جاري الحفظ...');
    const r = await runServer('saveEmployeeData', { isEdit: isEdit, name: $('empName').value, phone: $('empPhone').value, roleTokens: roleTokens, active: $('empActive').value === '1', baseSalary: $('empBase').value, workDays: $('empDays').value, newPin: $('empPin').value });
    hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadEmployees(); }
  }
  function openSalaryModal(i) {
    const e = STATE.employees[i]; if (!e) return;
    const opts = (STATE.dynamicWallets || []).map(w => `<option value="WALLET:${esc(w.id)}">📱 ${esc(w.name)}${w.number ? ` (${esc(w.number)})` : ''} - المتاح: ${w.balance} ج.م</option>`).join('');
    openModal(`💰 ${e.name} - ${$('empMonth').value}`, `<div class="form-row"><label>الراتب الأساسي / المتبقي هذا الشهر</label><input type="text" value="${e.baseSalary} / ${e.remaining} ج.م | اليومية ${e.dailyRate} (÷ ${e.workDays} يوم)" disabled></div><div class="form-row"><label>نوع العملية</label><select id="salKind" onchange="salKindChange()"><option value="salary">دفع راتب</option><option value="advance">سلفة</option><option value="deduction">خصم من الراتب</option><option value="goods">بضاعة على الموظف</option></select></div><div class="form-row" id="salGoodsRow" style="display:none;"><label>الصنف (اكتب الاسم أو الكود)</label><input type="text" id="salGoodsName" list="salGoodsList" oninput="salGoodsPick()" autocomplete="off"><datalist id="salGoodsList">${(STATE.products || []).map(p => `<option value="${esc(p.name)}"></option>`).join('')}</datalist><div class="flex-gap" style="margin-top:6px;"><input type="number" id="salGoodsQty" value="1" min="1" placeholder="الكمية" style="flex:1;"><input type="number" id="salGoodsPrice" placeholder="سعر الوحدة" style="flex:1;"></div><div id="salGoodsHint" style="font-size:12px;color:var(--gold);margin-top:4px;"></div></div><div class="form-row" id="salAmtRow"><label>المبلغ</label><input type="number" id="salAmt"></div><div class="form-row"><label>عن شهر</label><input type="month" id="salMonth" value="${esc($('empMonth').value)}"></div><div class="form-row" id="salSrcRow"><label>الدفع من</label><select id="salSrc"><option value="none">تسجيل فقط (بدون خصم من الحسابات)</option><option value="drawer">درج المبيعات</option><option value="physicalCash">فلوس الكاش (باليد)</option>${opts}</select></div><div class="form-row"><input type="text" id="salNote" placeholder="ملاحظات / سبب الخصم..."></div><button class="btn btn-success w-100" onclick="confirmSalaryEvent(${i})">تسجيل</button><div id="salEvents" style="margin-top:12px;font-size:12px;color:var(--muted);"></div>`);
    loadSalaryEvents(e.name);
  }
  function salKindChange() {
    const k = $('salKind').value; $('salSrcRow').style.display = (k === 'deduction' || k === 'goods') ? 'none' : ''; $('salGoodsRow').style.display = k === 'goods' ? '' : 'none'; $('salAmtRow').style.display = k === 'goods' ? 'none' : '';
  }
  function salGoodsFind() { const v = ($('salGoodsName').value || '').trim().toLowerCase(); return (STATE.products || []).find(p => p.name.toLowerCase() === v || p.code.toLowerCase() === v) || null; }
  function salGoodsPick() { const p = salGoodsFind(), h = $('salGoodsHint'); if (!p) { h.innerText = ''; return; } if (!$('salGoodsPrice').value) $('salGoodsPrice').value = p.retailPrice; h.innerText = 'المتاح في المحل: ' + p.stock + ' | سعر البيع: ' + p.retailPrice + (p.minOfferPrice ? ' | حد سعر العرض: ' + p.minOfferPrice : '') + ' (يقدر يغيره)'; }
  async function openEmpStatement(i) {
    const e = STATE.employees[i]; if (!e) return; showLoader('جاري التحميل...'); const r = await runServer('getEmployeeStatementData', e.name, STATE.password); hideLoader();
    if (srvFail_(r, 'تعذر التحميل')) return;
    const t = r.totals; STATE.curStmt = { id: 'STMT-' + String(e.name).replace(/\s+/g, '').slice(0, 12), title: 'كشف حساب موظف', label: 'الموظف', party: e.name, s: r.s, kv: [['إجمالي السلف', t.advances], ['إجمالي الخصم', t.deductions], ['إجمالي البضاعة', t.goods]], rows: [].concat.apply([], r.months.map(m => m.events.map(x => [x.date + ' ' + ({ salary: 'راتب', advance: 'سلفة', deduction: 'خصم', goods: 'بضاعة' }[x.kind] || x.kind), x.amount]))), total: t.paid, totalLabel: 'إجمالي المدفوع' };
    const kl = { salary: 'راتب', advance: 'سلفة', deduction: 'خصم', goods: 'بضاعة' };
    const body = r.months.map(m => `<div style="border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;"><b>${esc(m.month)}</b> | الراتب ${m.base} | سلف ${m.advances} | خصم ${m.deductions} | بضاعة ${m.goods} | مدفوع ${m.paid} | <b>المتبقي ${m.remaining}</b><div style="font-size:11px;color:var(--muted);margin-top:4px;">${m.events.map(x => '<a style="cursor:pointer;color:var(--gold);" onclick="openVoucher(\'' + jsAttr(x.id) + '\')">🧾</a> ' + esc(x.date) + ' | ' + (kl[x.kind] || '') + ' | ' + x.amount + ' ج.م | ' + esc(String(x.notes || '').replace(/شهر:\s*\d{4}-\d{2}\s*[|]?\s*/, '').replace(/[|]\s*المتبقي.*$/, ''))).join('<br>')}</div></div>`).join('');
    openModal('📒 سجل الموظف: ' + e.name, `<div style="font-size:13px;margin-bottom:8px;">الإجمالي: سلف ${t.advances} | خصم ${t.deductions} | بضاعة ${t.goods} | مدفوع ${t.paid}</div>` + (body || '<div style="color:var(--muted);">لا توجد حركات بعد.</div>') + '<div class="flex-gap" style="margin-top:8px;"><button class="btn btn-primary" style="flex:1;" onclick="stmtDoc()">⬇️ تحميل / 📤 إرسال الكشف</button></div>');
  }
  async function loadSalaryEvents(name) {
    const r = await runServer('getEmployeeEventsData', name, $('empMonth').value), box = $('salEvents'); if (!box) return;
    const ev = (r && r.events) || [];
    box.innerHTML = ev.length ? '<b>حركات الشهر:</b><br>' + ev.map(x => `${esc(x.date)} | ${esc(x.type)} | ${x.amount} ج.م | ${esc(x.wallet)}`).join('<br>') : 'لا توجد حركات لهذا الشهر.';
  }
  async function confirmSalaryEvent(i) {
    const e = STATE.employees[i]; showLoader('جاري التسجيل...');
    const gp = $('salKind').value === 'goods' ? salGoodsFind() : null; if ($('salKind').value === 'goods' && !gp) { hideLoader(); return toast('اختر صنفاً من المخزن', true); }
    const r = await runServer('addEmployeeSalaryEvent', { code: gp ? gp.code : '', qty: $('salGoodsQty') ? $('salGoodsQty').value : '', unitPrice: $('salGoodsPrice') ? $('salGoodsPrice').value : '', name: e.name, kind: $('salKind').value, amount: $('salAmt').value, month: $('salMonth').value, source: $('salSrc').value, note: $('salNote').value });
    hideLoader(); toast(r.message, !r.success); if (r.success) { closeModal(); loadEmployees(); loadSalesData(true); loadCashDashboard(); loadProducts(); vch(r); }
  }

  function openUserModal() { openModal('+ إضافة / تعديل حساب دخول', '<div class="form-row"><label>الاسم</label><input type="text" id="usrName"></div><div class="form-row"><label>كلمة المرور</label><input type="text" id="usrPass"></div><div class="form-row"><label>الصلاحيات</label><select id="usrRole"><option value="بيع">كاشير (بيع فقط)</option><option value="بيع,تعديل_مخزن">مشرف مخزن وبيع</option><option value="أدمن,كل_الصلاحيات">مدير (كل الصلاحيات)</option></select></div><button class="btn btn-gold w-100" onclick="saveUserForm()">حفظ</button>'); }
  async function saveUserForm() { const a = [$('usrName').value, $('usrPass').value, $('usrRole').value, 'نشط', '', '', STATE.password]; closeModal(); bgSave('الحساب', 'saveUser', a, { ok: () => loadAdminTab() }); }
  async function deleteUserRow(name) { if (!confirm(`حذف الحساب ${name}؟`)) return; const r = await runServer('deleteUser', name, STATE.password); toast(r.message, !r.success); loadAdminTab(); }
  async function quickBackup() { showLoader('جاري أخذ نسخة احتياطية وإرسالها لتليجرام...'); const r = await runServer('triggerQuickBackup', STATE.user || 'يدوي'); hideLoader(); toast(r.message, !r.success); }
  function restoreBackupFile() {
    const f = $('restoreFile').files[0]; if (!f) return toast('اختر ملف JSON أولاً', true);
    const rd = new FileReader();
    rd.onload = async e => { showLoader('جاري استرجاع البيانات...'); const r = await runServer('restoreSmartBackup', e.target.result, STATE.password); hideLoader(); if (r.needKey) { STATE.pendingRestore = e.target.result; openModal('🔑 مفتاح فك التشفير', `<div style="font-size:13px;margin-bottom:8px;">${esc(r.message)}</div><input type="text" id="rsKey" style="direction:ltr;width:100%;" autocomplete="off"><button class="btn btn-gold w-100" style="margin-top:8px;" onclick="restoreWithKey()">استرجاع</button>`); return; } toast(r.message, !r.success); if (r.success) loadInitialData(); };
    rd.readAsText(f);
  }

  function openModal(title, html) { $('modalTitle').innerText = title; $('modalBody').innerHTML = html; $('modalBackdrop').style.display = 'flex'; }
  function closeModal() { stopBarcodeScanner(); STATE.currentReceiptData = null; STATE.currentReceiptItems = []; $('modalBody').innerHTML = ''; $('modalBackdrop').style.display = 'none'; try { $('modalBackdrop').style.zIndex = ''; } catch (e) {} }




/* ===== v2-test: بيع صنف رصيده صفر + تسجيله في النواقص مع مكان لسعر الجملة =====
   - الصنف اللي رصيده صفر بيتضاف للسلة (بدل ما كان يترفض) ويتعلّم oos.
   - بعد البيعة الناجحة بيتسجل في «النواقص» بنوع «مباع بدون رصيد» بالكمية والعميل.
   - في صفحة النواقص بيظهر زرار «💰 سعر الجملة» بيفتح كارت الصنف عشان يسجل سعر الشراء.
   - الصنف «غير محدود» زي ما هو (مش بيتسجل في النواقص).
*/
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var OOS_KEY = 'nf_oos_q';

  function q_() { try { return JSON.parse(localStorage.getItem(OOS_KEY) || '[]'); } catch (e) { return []; } }
  function qSet_(l) { try { localStorage.setItem(OOS_KEY, JSON.stringify((l || []).slice(0, 200))); } catch (e) {} }

  /* 1) السماح بإضافة صنف رصيده صفر */
  var _add = window.addToCart;
  if (typeof _add === 'function') {
    window.addToCart = function (code, scanProduct) {
      var p = null;
      try { p = (STATE.products || []).find(function (x) { return String(x.code) === String(code); }) || scanProduct; } catch (e) {}
      if (p && !stkUnlim_(p) && (Number(p.stock) || 0) <= 0) {
        var ex = (STATE.cart || []).find(function (c) { return c.code === p.code && !c.isCustom && !c.isGift; });
        if (ex) { ex.qty += 1; ex.oos = true; }
        else STATE.cart.push({ code: p.code, name: p.name, category: p.category, price: p.retailPrice, maxStock: stkFree_(p), qty: 1, discount: 0, isCustom: false, oos: true });
        try { csOp_({ op: 'add', code: p.code, q: 1 }); } catch (e) {}
        try { renderCart(); } catch (e) {}
        try { toast('⚠️ [' + p.name + '] رصيده صفر — البيعة هتتسجل، والصنف هيتحط في النواقص عشان تسجل سعر الجملة', true); } catch (e) {}
        return true;
      }
      return _add.apply(this, arguments);
    };
  }

  /* 2) بعد بيعة ناجحة: احفظ سطور الرصيد الصفر في طابور */
  var _reset = window.saleReset_;
  if (typeof _reset === 'function') {
    window.saleReset_ = function () {
      try {
        var inv = (STATE.currentReceiptData && STATE.currentReceiptData.invoiceId) || '';
        var lines = (STATE.cart || []).filter(function (x) { return x && x.oos; });
        if (lines.length) {
          var l = q_();
          lines.forEach(function (x) { l.push({ code: x.code, name: x.name, qty: x.qty, inv: inv, at: Date.now() }); });
          qSet_(l);
        }
      } catch (e) {}
      var r = _reset.apply(this, arguments);
      setTimeout(function () { flushOos_(); }, 800);
      return r;
    };
  }

  /* 3) إرسالها للنواقص */
  var flushing = false;
  async function flushOos_() {
    if (flushing) return;
    var l = q_(); if (!l.length) return;
    flushing = true;
    try {
      for (var i = 0; i < l.length; i++) {
        var x = l[i];
        var note = (x.inv ? 'فاتورة ' + x.inv + ' | ' : '') + '[كود:' + x.code + '] | سجل سعر الجملة';
        var r = null;
        try { r = await runServer('saveShortageData', '', 'مباع بدون رصيد', x.name, x.qty, '', '', note, STATE.user); } catch (e) { r = null; }
        if (r && r.success) { l.splice(i, 1); i--; qSet_(l); }
        else break;
      }
    } finally { flushing = false; }
  }
  window.nfFlushOos_ = flushOos_;

  /* 4) صفحة النواقص: زرار «سعر الجملة» */
  function decorate_() {
    var tb = $('shortagesTableBody'); if (!tb) return;
    [].forEach.call(tb.querySelectorAll('tr'), function (tr) {
      if (tr.getAttribute('data-oos') === '1') return;
      var tds = tr.querySelectorAll('td'); if (tds.length < 8) return;
      if (String(tds[1].innerText || '').indexOf('مباع بدون رصيد') < 0) return;
      tr.setAttribute('data-oos', '1');
      var name = (tds[2].innerText || '').trim();
      var b = document.createElement('button');
      b.className = 'btn btn-sm btn-gold';
      b.style.marginTop = '4px';
      b.textContent = '💰 سعر الجملة';
      b.onclick = function () {
        var p = (STATE.products || []).find(function (x) { return String(x.name).trim() === name; });
        if (!p) return toast('الصنف مش موجود في المخزون', true);
        openProductModal(p.code);
      };
      tds[7].appendChild(document.createElement('br'));
      tds[7].appendChild(b);
    });
  }
  var _loadSh = window.loadShortages;
  if (typeof _loadSh === 'function') {
    window.loadShortages = async function () {
      var r = null;
      try { r = await _loadSh.apply(this, arguments); } catch (e) {}
      setTimeout(decorate_, 60); setTimeout(decorate_, 400);
      return r;
    };
  }
  window.nfDecorateOos_ = decorate_;

  /* 5) فلتر النواقص */
  function addFilter_() {
    var s = $('shortFilter'); if (!s) return;
    if ([].some.call(s.options, function (o) { return o.value === 'مباع بدون رصيد'; })) return;
    var o = document.createElement('option');
    o.value = 'مباع بدون رصيد'; o.textContent = 'مباع بدون رصيد';
    s.appendChild(o);
  }

  function boot_() { addFilter_(); decorate_(); flushOos_(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot_);
  else boot_();
  setTimeout(boot_, 1500);
})();
/* ===== إصلاح: فلوس المندوب مش بتدخل في حساب جرد فوري =====
   المشكلة: خانة «فلوس للمندوب (دين عليه، يتحصل بعدين)» موجودة في index.html بمعرّف fawryRep
   وبتنادي fawryLive_() عند الكتابة، لكن الدالة نفسها عمرها ما قرأت الخانة دي —
   المعادلة كانت: المتوقع = رأس المال + صافي فوري، بدون خصم فلوس المندوب.
   وكمان زرار «اتحصلت من المندوب» (settleFawryRep_) مش متعرّف في أي ملف،
   و saveFawryAudit بيبعت 4 خانات بس (كاش/هواء/أساسي/رأس مال) من غير المندوب.

   الإصلاح: المتوقع = رأس المال + صافي فوري + فلوس المندوب، وإظهار زرار التحصيل لما تكون فيه قيمة،
   وبعت القيمة مع الجرد. إضافة فقط — نفس شكل ومحتوى الشاشة. */
(function () {
  'use strict';
  function g_(id) {
    var el = document.getElementById(id);
    var v = Number(String((el || {}).value || '').replace(/[^0-9.\-]/g, ''));
    return isFinite(v) ? v : 0;
  }

  window.fawryLive_ = function () {
    var rep = g_('fawryRep');
    var tot = Number((g_('fawryCash') + g_('fawryAir') + g_('fawryMain')).toFixed(2));
    var exp = Number((g_('fawryCap') + (window.STATE && STATE.fawryNet || 0) + rep).toFixed(2));
    var d = Number((tot - exp).toFixed(2));
    var tEl = document.getElementById('fawryTypedTotal'); if (tEl) tEl.innerText = tot.toFixed(2);
    var eEl = document.getElementById('fawryExpectedNow'); if (eEl) eEl.innerText = exp.toFixed(2);
    var b = document.getElementById('fawryDiffBadge');
    if (b) {
      b.className = 'badge ' + (Math.abs(d) < 0.05 ? 'badge-ok' : (d > 0 ? 'badge-warn' : 'badge-err'));
      b.innerText = Math.abs(d) < 0.05 ? 'مطابق ✅' : (d > 0 ? 'زايد ' + d.toFixed(2) + ' ج.م' : 'ناقص ' + Math.abs(d).toFixed(2) + ' ج.م');
    }
    var sb = document.getElementById('fawryRepSettle');
    if (sb) sb.style.display = rep > 0 ? '' : 'none';
  };

  // تسجيل التحصيل من المندوب (الزرار اللي كان مش متعرّف)
  window.settleFawryRep_ = function () {
    var el = document.getElementById('fawryRep');
    if (!el) return;
    if (!Number(String(el.value).replace(/[^0-9.\-]/g, ''))) return;
    if (typeof toast === 'function') toast('اتصفّرت خانة المندوب — لو المبلغ اتحصل فعلاً ضيفه على الكاش اللي معاك واحفظ الجرد');
    el.value = '';
    try { window.fawryLive_(); } catch (e) {}
  };

  // الجرد يبعت قيمة المندوب كمان (لو السيرفر بيقراها هيحفظها، ولو لأ مفيش ضرر)
  window.saveFawryAudit = async function () {
    if (typeof showLoader === 'function') showLoader('جاري الحفظ...');
    var r = await runServer('saveFawryAuditData', {
      fawryCash: document.getElementById('fawryCash').value,
      fawryAir: document.getElementById('fawryAir').value,
      fawryMain: document.getElementById('fawryMain').value,
      fawryCap: document.getElementById('fawryCap').value,
      fawryRep: (document.getElementById('fawryRep') || {}).value
    }, (window.STATE && window.STATE.user) || '');
    if (typeof hideLoader === 'function') hideLoader();
    toast(r.message, !r.success);
    if (r.success) { loadCashDashboard(); vch(r); }
  };

  /* ===== v144: تعريف الدالتين اللي الـHTML بينادي عليهم ومكانوش موجودين ===== */
  window.loadCashDashboard = loadCashDashboard;

  window.loadFawryLog = async function (force) {
    var el = document.getElementById('fawryLogBody');
    if (el) el.innerHTML = '<div style="color:var(--muted);font-size:13px;">\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0633\u062c\u0644...</div>';
    try {
      var r = await runServer('getFawryLogData', '');
      if (!r || !r.success) {
        if (el) el.innerHTML = '<div style="color:var(--danger);font-size:13px;">' + esc((r && r.message) || '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0633\u062c\u0644 \u0627\u0644\u0641\u0648\u0631\u064a') + '</div>';
        return;
      }
      STATE.fawryHist = r.list || [];
      window.fawryLogRender();
    } catch (e) {
      if (el) el.innerHTML = '<div style="color:var(--danger);font-size:13px;">' + esc((e && e.message) || '\u062e\u0637\u0623 \u0641\u064a \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0633\u062c\u0644') + '</div>';
    }
  };

  window.fawryVoucher = function (id) {
    try {
      if (!id) return toast('\u0645\u0641\u064a\u0634 \u0631\u0642\u0645 \u062c\u0631\u062f \u0644\u0644\u064a\u0648\u0645 \u062f\u0647', true);
      if (typeof openVoucher === 'function') return openVoucher(String(id));
      return toast('\u062a\u0639\u0630\u0631 \u0641\u062a\u062d \u0627\u0644\u0633\u0646\u062f', true);
    } catch (e) { toast('\u062a\u0639\u0630\u0631 \u0641\u062a\u062d \u0627\u0644\u0633\u0646\u062f: ' + ((e && e.message) || ''), true); }
  };

  window.fawryLogRender = function () {
    var el = document.getElementById('fawryLogBody'); if (!el) return;
    var all = STATE.fawryHist || [], per = (document.getElementById('fwPer') || {}).value || 'all';
    var cw = document.getElementById('fwCustom'); if (cw) cw.style.display = per === 'custom' ? 'flex' : 'none';
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var now = new Date(), today = iso(now), from = '', to = '9999-12-31';
    if (per === 'day') from = today;
    else if (per === 'week') from = iso(new Date(now.getTime() - 6 * 86400000));
    else if (per === 'month') from = iso(new Date(now.getTime() - 29 * 86400000));
    else if (per === 'custom') { from = (document.getElementById('fwFrom') || {}).value || ''; to = (document.getElementById('fwTo') || {}).value || '9999-12-31'; }
    var list = all.filter(function (h) { return per === 'all' || ((!from || h.iso >= from) && h.iso <= to); });
    var f = function (n) { return Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
    if (!list.length) { el.innerHTML = '<div style="color:var(--muted);font-size:13px;">\u0645\u0641\u064a\u0634 \u062c\u0631\u062f \u0641\u0648\u0631\u064a \u0645\u062a\u0633\u062c\u0644 \u0641\u064a \u0627\u0644\u0641\u062a\u0631\u0629 \u062f\u064a.</div>'; return; }
    el.innerHTML = list.map(function (h, ix) {
      var hasE = h.expected !== null && h.expected !== undefined;
      var d = hasE ? Math.round((h.total - h.expected) * 100) / 100 : 0;
      var col = !hasE ? 'var(--muted)' : (Math.abs(d) < 0.05 ? 'var(--success)' : (d > 0 ? '#f59e0b' : 'var(--danger)'));
      var lbl = !hasE ? '\u0627\u0644\u0645\u0641\u062a\u0631\u0636 \u063a\u064a\u0631 \u0645\u0633\u062c\u0644' : (Math.abs(d) < 0.05 ? '\u0645\u0637\u0627\u0628\u0642 \u2705' : (d > 0 ? '\u0632\u064a\u0627\u062f\u0629 +' + f(d) : '\u0639\u062c\u0632 ' + f(Math.abs(d))));
      return '<article style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px;overflow-wrap:anywhere;">' +
        '<div style="font-weight:800;color:var(--gold);">' + (ix === 0 && per === 'all' ? '\u0623\u062d\u062f\u062b \u062c\u0631\u062f \u0641\u0648\u0631\u064a' : '\u062c\u0631\u062f \u0641\u0648\u0631\u064a') + ' | ' + esc(h.date) + ' \u00b7 ' + esc(h.time) + '</div>' +
        '<div style="font-size:12px;color:var(--muted);margin:4px 0 10px;">' + esc(h.auditId || '') + ' \u00b7 \u0627\u0644\u0645\u0633\u0624\u0648\u0644: ' + esc(h.cashier || '') + '</div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;"><span>\u0645\u0643\u0646\u0629</span><b>' + f(h.machine) + ' \u062c.\u0645</b></div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;"><span>\u0647\u0648\u0627\u0621</span><b>' + f(h.air) + ' \u062c.\u0645</b></div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;"><span>\u0623\u0633\u0627\u0633\u064a</span><b>' + f(h.main) + ' \u062c.\u0645</b></div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-top:1px solid var(--border);"><span>\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a</span><b>' + f(h.total) + ' \u062c.\u0645</b></div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;"><span>\u0627\u0644\u0645\u0641\u062a\u0631\u0636</span><b>' + (hasE ? f(h.expected) + ' \u062c.\u0645' : '\u2014') + '</b></div>' +
        '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 8px;margin:4px 0 0;border-radius:8px;border:1px solid ' + col + ';color:' + col + ';font-weight:800;"><span>\u0627\u0644\u0641\u0631\u0642</span><span>' + lbl + '</span></div>' +
        '<div style="display:flex;gap:8px;margin-top:10px;">' +
        '<button class="btn btn-primary btn-sm" style="flex:1;padding:9px;" onclick="fawryVoucher(\'' + esc(h.auditId || '') + '\')">\ud83e\uddfe \u0633\u0646\u062f \u0627\u0644\u064a\u0648\u0645 (\u0635\u0648\u0631\u0629)</button>' +
        '</div>' +
        '</article>';
    }).join('');
  };
})();
/* ===== إصلاح نافذة «فتح المحل وبدء اليومية» =====
   المشكلة (من فيديو المستخدم 25/12):
   - الضغط على «فتح المحل الآن» بينادي السيرفر، والسيرفر بيفتح المحل فعلًا (اتسجل صف OPN-261225-150923)،
     لكن لو الرد ما وصلش (شبكة بطيئة/قطعت) الكود بيرجع قبل closeModal → النافذة تفضل مفتوحة
     والشارة فوق بتتحدث بعدين من تحديث خلفي → المستخدم يشوف «مفتوح» ونافذة فتح مفتوحة.
   - مفيش أي إعادة قراءة لحالة المحل بعد المحاولة، فالحالة على الشاشة تفضل قديمة.
   - الضغط بره النافذة: فيه معالج في الـHTML (`onclick="if(event.target===this) closeModal()"`)
     بس أي طبقة فوقه (زي شريط الرسائل) بتسرق الضغطة — بنضيف مستمع احتياطي.

   الإصلاح: النافذة بتتقفل دايمًا، والحالة بتتقرأ من السيرفر تاني لو الرد ضاع، والرسالة بتقول الحقيقة. */
(function () {
  'use strict';
  if (typeof window.confirmOpenShift !== 'function') return;
  if (window.__nfShiftFix) return;
  window.__nfShiftFix = 1;

  window.confirmOpenShift = async function () {
    var el = document.getElementById('shiftOpenCount');
    var counted = el ? el.value : '';
    try { showLoader('جاري فتح المحل...'); } catch (e) {}
    var r = null;
    try { r = await runServer('openNewShift', STATE.user, counted); } catch (e) { r = null; }
    try { hideLoader(); } catch (e) {}

    var ok = !!(r && r.success);
    if (ok) { try { STATE.shift = r.shiftData || { isOpen: true }; } catch (e) {} }

    // لو الرد ضاع أو فشل: اقرأ حالة المحل الحقيقية قبل ما تقرر
    if (!ok) { try { await loadTopBar(); } catch (e) {} }
    var open = !!(STATE && STATE.shift && STATE.shift.isOpen);

    try { updateShiftBadge(); } catch (e) {}
    try { closeModal(); } catch (e) {}     // ← النافذة بتتقفل في كل الحالات

    var msg = ok
      ? ((r && r.message) || 'تم فتح المحل ✅')
      : (open ? 'المحل مفتوح فعلًا ✅ — تقدر تبيع عادي' : ((r && r.message) || 'تعذر فتح المحل — جرّب تاني'));
    try { toast(msg, !(ok || open)); } catch (e) {}
    if (ok || open) { try { sqResumeShift_(); } catch (e) {} }
  };

  // مستمع احتياطي: الضغط بره النافذة يقفلها (لو الضغطة وصلت للخلفية)
  document.addEventListener('click', function (e) {
    var bd = document.getElementById('modalBackdrop');
    if (!bd || bd.style.display === 'none') return;
    if (e.target === bd) { try { closeModal(); } catch (x) {} }
  }, true);

  // لو النافذة اترسمت وهي بتقول «فتح المحل» والمحل مفتوح فعلًا، المستخدم يقدر يقفلها من ✕ أو من بره.
})();
/* ===== نافع ١٢ — نافذة «سجّله في المخزن» (تسجيل سريع) =====
   بتظهر مكان التحذير القديم: بيع على الحساب لصنف حر أو مش مسجل.
   إضافة فقط: بتلفّ oaCreate وتضيف نافذة. مفيش تغيير في أي منطق بيع.
   ملاحظة: خيار «غير محدود» بيتفعّل لما NF_QR_UNLIM تبقى true (بعد v187). */
(function () {
  'use strict';
  if (window.__nfQR) return; window.__nfQR = 1;

  var NF_QR_UNLIM = true;   /* 165: خالد طلب الميزة — السيرفر جاهز (setUnlimitedStockData + عمود «ستوك غير محدود») */
  var _orig = window.oaCreate;
  var _item = null, _warned = false;

  function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bad_() { try { return (STATE.cart || []).filter(function (x) { return x && (x.isCustom === true || !(Number(x.price) > 0)); }); } catch (e) { return []; } }
  function val_(id) { var el = document.getElementById(id); return el ? String(el.value == null ? '' : el.value).trim() : ''; }

  function openQR_(list) {
    if (!list || !list.length) return;
    if (list.length > 1) {
      var rows = list.map(function (x, i) {
        return '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;">' +
          '<div><b>' + esc_(x.name) + '</b><div style="font-size:12px;opacity:.75;">' + (Number(x.price) > 0 ? Number(x.price) + ' ج' : 'من غير سعر') + ' × ' + (x.qty || 1) + '</div></div>' +
          '<button class="btn btn-sm btn-gold" onclick="nfQRPick(' + i + ')">سجّله</button></div>';
      }).join('');
      return openModal('📦 أصناف محتاجة تسجيل (' + list.length + ')', '<div style="font-size:13px;opacity:.8;margin-bottom:8px;">البيع على الحساب للأصناف المسجلة بس. سجّل كل صنف مرة واحدة وهيفضل في المخزن بعد كده.</div>' + rows);
    }
    _item = list[0]; _warned = false;
    var it = _item, p = Number(it.price) > 0 ? Number(it.price) : '';
    openModal('📦 سجّله في المخزن',
      '<div style="font-size:13px;opacity:.8;margin-bottom:8px;">الصنف ده مش مسجل في المخزن. سجّله مرة واحدة وكمّل البيع عادي.</div>' +
      '<div class="form-row"><label>اسم الصنف</label><input type="text" id="qrName" value="' + esc_(it.name || '') + '"></div>' +
      '<div class="form-row"><label>القسم (اختياري)</label><input type="text" id="qrCat" value="' + esc_(it.category || 'مبيعات') + '"></div>' +
      '<div class="flex-gap form-row"><div style="flex:1;"><label>سعر البيع</label><input type="number" id="qrPrice" value="' + (p || '') + '"></div>' +
      '<div style="flex:1;"><label>سعر الشراء (التكلفة)</label><input type="number" id="qrCost" value=""></div></div>' +
      '<div class="flex-gap form-row"><div style="flex:1;"><label>الكمية في المخزن</label><input type="number" id="qrQty" value="' + Math.max(1, parseInt(it.qty, 10) || 1) + '" min="1"></div></div>' +
      (NF_QR_UNLIM ? '<label style="display:flex;gap:8px;align-items:center;margin:6px 0;"><input type="checkbox" id="qrUnlim" onchange="nfQRToggleUnlim()"> <span>غير محدود (لغاية الجرد)</span></label>' : '') +
      '<div id="qrWarn" style="font-size:12px;color:#f59e0b;margin:4px 0;min-height:16px;"></div>' +
      '<button class="btn btn-gold w-100" onclick="nfQuickRegSave()">📦 سجّله في المخزن وكمّل</button>');
  }

  window.nfQRPick = function (i) { var l = bad_(); if (l[i]) openQR_([l[i]]); };
  window.nfQRToggleUnlim = function () { var c = document.getElementById('qrUnlim'), q = document.getElementById('qrQty'); if (q) q.disabled = !!(c && c.checked); };

  window.nfQuickRegSave = async function () {
    var name = val_('qrName'), cat = val_('qrCat') || 'مبيعات', price = parseFloat(val_('qrPrice'));
    var costRaw = val_('qrCost'), cost = costRaw === '' ? 0 : parseFloat(costRaw);
    var unlimEl = document.getElementById('qrUnlim'), unlim = !!(NF_QR_UNLIM && unlimEl && unlimEl.checked);
    var qty = unlim ? 0 : (parseInt(val_('qrQty'), 10) || 1);
    if (!name) return toast('اكتب اسم الصنف', true);
    if (!(price > 0)) return toast('سعر البيع لازم يكون أكبر من صفر', true);
    if (!unlim && qty < 1) return toast('الكمية لازم ١ على الأقل', true);
    if (costRaw === '' && !_warned) {
      _warned = true;
      var w = document.getElementById('qrWarn');
      if (w) w.textContent = '⚠️ التكلفة فاضية — الأرباح هتتحسب «غير معروفة». اضغط تاني لو موافق.';
      return;
    }
    var code = 'QR' + Date.now().toString(36).toUpperCase();
    var it = _item;
    closeModal(); showLoader('جاري تسجيل الصنف في المخزن...');
    var r = null;
    /* 165: «غير محدود» هو الوسيط الـ16 (unlimited) — قبل كده كان بيتبعت في خانة «الموديلات» فالخيار ماكانش بيوصل للسيرفر */
    var _qrArgs = [code, cat, name, cost || 0, price, '', qty, 0, '', STATE.password, 0, '', '', '', '', unlim ? 'نعم' : ''];
    try { r = await runServer.apply(null, ['saveOrUpdateProduct'].concat(_qrArgs)); } catch (e) { r = null; }
    hideLoader();
    if (!r || !r.success) { toast('تعذر تسجيل الصنف' + (r && r.message ? ' — ' + r.message : ''), true); return openQR_(it ? [it] : bad_()); }
    try { await loadProducts(); } catch (e) {}
    var p = (STATE.products || []).find(function (x) { return String(x.code).trim() === code; });
    var ni = { code: code, name: name, category: cat, price: price, maxStock: p ? p.stock : (unlim ? 999999 : qty), qty: (it && it.qty) || 1, discount: 0, isCustom: false };
    if (unlim) ni.unlimited = true;
    var idx = it ? STATE.cart.indexOf(it) : -1;
    if (idx >= 0) STATE.cart[idx] = ni; else STATE.cart.push(ni);
    try { renderCart(); } catch (e) {}
    toast('✅ اتسجل في المخزن: ' + name);
    var rest = bad_();
    if (rest.length) return openQR_(rest);
    openModal('✅ تم التسجيل',
      '<div style="margin-bottom:10px;">الصنف اتسجل في المخزن والسلة اتعدلت.</div>' +
      '<button class="btn btn-primary w-100" style="margin-bottom:6px;" onclick="nfQRContinue()">تسجيل البيعة على الحساب دلوقتي</button>' +
      '<button class="btn w-100" onclick="closeModal()">رجوع للسلة</button>');
  };

  window.nfQRContinue = function () { closeModal(); try { if (typeof window.oaCreate === 'function') window.oaCreate(); } catch (e) {} };

  window.oaCreate = async function () {
    try {
      if (typeof oaOff_ === 'function' && oaOff_()) return;
      if (!(STATE.cart || []).length) return _orig.apply(this, arguments);
      if (STATE.oaPay) return _orig.apply(this, arguments);
      var g = document.getElementById('posGuestCheck'); if (g && g.checked) return _orig.apply(this, arguments);
      var phEl = document.getElementById('posCustPhone');
      var ph = phEl ? formatPhoneClient(String(phEl.value || '').trim()) : '';
      if (!ph || String(ph).replace(/\D/g, '').length < 11) return _orig.apply(this, arguments);
      var bad = bad_();
      if (bad.length) { openQR_(bad); return; }
    } catch (e) {}
    return _orig.apply(this, arguments);
  };

  window.NF_QR = { open: openQR_, bad: bad_, setUnlim: function (v) { NF_QR_UNLIM = !!v; } };
})();
/* ===== نافع ١٢ — شبكة أمان للدوال الناقصة =====
   السبب: نسخة الـAPK فيها app2.js بينادي دوال مش موجودة في app1.js
   (stopBarcodeScanner، scanUnknown_، saveWarranty_، loadInitialData) — فأي إغلاق مودال بيرمي
   ReferenceError والمودال بيفضل مفتوح.
   البلوك ده بيعرّف الناقص فقط لو مش موجود. مفيش أي تغيير في اللي موجود. */
(function () {
  'use strict';
  function need(n) { try { return typeof window[n] !== 'function'; } catch (e) { return true; } }

  // ١) إيقاف ماسح الباركود (نسخة app1 الأصلية)
  if (need('stopBarcodeScanner')) {
    window.stopBarcodeScanner = function () {
      var q = null;
      try { q = window.STATE && STATE.scannerInstance; } catch (e) {}
      try { if (window.STATE) STATE.scannerInstance = null; } catch (e) {}
      if (!q) return;
      try { if (typeof q.stop === 'function') { var r = q.stop(); if (r && r.catch) r.catch(function () {}); } else if (typeof q.clear === 'function') q.clear(); } catch (e) {}
    };
  }

  // ٢) كود غير مسجل — نفس بانر app1
  if (need('scanUnknown_')) {
    window.scanUnknown_ = function (v) {
      try {
        var val = String(v == null ? '' : v).trim();
        if (window.STATE) STATE.scanUnknownValue = val;
        try { var s = document.getElementById('posSearch'); if (s) s.value = val; } catch (e) {}
        try { if (typeof renderPosProducts === 'function') renderPosProducts(); } catch (e) {}
        if (typeof openModal !== 'function') return;
        openModal('منتج جديد / كود غير مسجل',
          '<div style="word-break:break-all;margin-bottom:10px;">' + String(val).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }) + '</div>' +
          '<div>مش موجود في المنتجات ولا الأكواد المحفوظة. مفيش منتج اتسجل تلقائي.</div>' +
          '<button class="btn btn-gold w-100" onclick="openProductModal(STATE.scanUnknownValue, true)">➕ سجّله صنف جديد بالكود ده</button>');
      } catch (e) {}
    };
  }

  // ٣) حفظ الضمان (اختياري) — مفيش دالة سيرفر مؤكدة، فمش بنكسر الحفظ
  if (need('saveWarranty_')) {
    window.saveWarranty_ = function () { try { if (window.console) console.warn('saveWarranty_ مش موجودة في النسخة دي — الضمان ماتسجلش'); } catch (e) {} };
  }

  // ٤) تحميل البيانات بعد استرجاع نسخة احتياطية
  if (need('loadInitialData')) {
    window.loadInitialData = function () {
      try { if (typeof loadProducts === 'function') loadProducts(); } catch (e) {}
      try { if (typeof loadSalesData === 'function') loadSalesData(true); } catch (e) {}
      try { if (typeof loadTopBar === 'function') loadTopBar(); } catch (e) {}
    };
  }

  // ٥) closeModal مضمونة: لو الدالة الأصلية رمت، بنقفل يدوي
  if (!window.__nfSafeClose && typeof window.closeModal === 'function') {
    window.__nfSafeClose = 1;
    var _cm = window.closeModal;
    window.closeModal = function () {
      try { return _cm.apply(this, arguments); }
      catch (e) {
        try { var b = document.getElementById('modalBody'); if (b) b.innerHTML = ''; } catch (x) {}
        try { var d = document.getElementById('modalBackdrop'); if (d) d.style.display = 'none'; } catch (x) {}
        try { if (window.STATE) { STATE.currentReceiptData = null; STATE.currentReceiptItems = []; } } catch (x) {}
      }
    };
  }
})();
/* ===== بلوك التحصين: مفيش شاشة تتجمّد تاني =====
   الفكرة: أي عملية بتحصل، لازم الشاشة ترجع تشتغل لوحدها حتى لو حصل استثناء أو الوعد ما رجعش.
   إضافة فقط — مفيش أي تغيير في منطق البيع أو الحساب أو الشكل.

   1) مؤقت أمان على اللودر (45 ث) + زر إغلاق على الطبقة نفسها.
   2) عدّاد عمليات + watchdog بينضّف كلاس saving لو تعلّق.
   3) try/finally (بمعنى: تنظيف مضمون) على: submitInvoice, confirmCloseShift, openShift, saveFawryAudit.
   4) معالج أخطاء عام: window.onerror + unhandledrejection → ينضّف ويطلّع رسالة ويحفظ آخر 10 أخطاء.
   5) زر «🔍 تشخيص» في شاشة الإدارة. */
(function () {
  'use strict';
  if (window.__nfHardened) return;
  window.__nfHardened = 1;
  window.nfLoaderTimeoutMs = 45000;   // مؤقت أمان اللودر
  window.nfBusyMaxMs = 60000;         // أقصى مدة يقعد فيها saving متعلق

  var busy = 0, lastActivity = Date.now(), timer = null, seq = 0;
  var errs = [];
  window.__nfErrs = errs;

  function logErr(kind, msg) {
    try {
      errs.push({ at: new Date().toLocaleString('en-GB', { hour12: false }), kind: kind, msg: String(msg || '').slice(0, 300) });
      if (errs.length > 10) errs.shift();
    } catch (e) {}
  }
  window.nfLogErr_ = logErr;

  function loaderEl() { return document.getElementById('loader'); }
  function loaderVisible() { var l = loaderEl(); return !!(l && l.style.display && l.style.display !== 'none'); }

  // ---- تنظيف مضمون ----
  function clean(reason) {
    try { if (typeof window.__nfRawHide === 'function') window.__nfRawHide(); } catch (e) {}
    busy = 0; lastActivity = Date.now();
    try { document.body.classList.remove('saving'); } catch (e) {}
    var c = document.getElementById('saveChip'); if (c) c.style.display = 'none';
    if (reason) logErr('clean', reason);
  }
  window.nfClean_ = clean;

  // ---- 1) لودر بمؤقت أمان + زر إغلاق ----
  if (typeof window.showLoader === 'function' && !window.__nfRawShow) {
    window.__nfRawShow = window.showLoader;
    window.__nfRawHide = window.hideLoader;
    window.showLoader = function (t) {
      busy++; lastActivity = Date.now();
      var my = ++seq;
      try { clearTimeout(timer); } catch (e) {}
      timer = setTimeout(function () {
        if (my !== seq) return;
        if (loaderVisible() || document.body.classList.contains('saving')) {
          logErr('loader-timeout', 'اللودر عدّى ' + Math.round(window.nfLoaderTimeoutMs / 1000) + ' ث — اتقفل قسريًا');
          clean('loader-timeout');
        }
      }, window.nfLoaderTimeoutMs);
      return window.__nfRawShow.apply(this, arguments);
    };
    window.hideLoader = function () {
      busy = Math.max(0, busy - 1); lastActivity = Date.now();
      try { clearTimeout(timer); } catch (e) {}
      return window.__nfRawHide.apply(this, arguments);
    };
  }

  // زر إغلاق على طبقة اللودر
  function ensureLoaderClose() {
    var l = loaderEl(); if (!l || document.getElementById('nfLoaderClose')) return;
    var b = document.createElement('button');
    b.id = 'nfLoaderClose';
    b.className = 'btn btn-sm';
    b.textContent = '✕ إغلاق الرسالة';
    b.style.cssText = 'margin-top:14px;background:#334155;color:#fff;border:0;padding:10px 16px;border-radius:10px;font-size:14px;';
    b.onclick = function () { logErr('loader-manual-close', 'المستخدم قفل اللودر بنفسه'); clean('manual'); };
    l.appendChild(b);
  }

  // ---- 2) watchdog ----
  setInterval(function () {
    ensureLoaderClose();
    var now = Date.now();
    if (document.body.classList.contains('saving') && now - lastActivity > window.nfBusyMaxMs) {
      logErr('saving-watchdog', 'كلاس saving قعد أكتر من ' + Math.round(window.nfBusyMaxMs / 1000) + ' ث — اتشال');
      clean('saving-watchdog');
    }
    if (loaderVisible() && now - lastActivity > window.nfLoaderTimeoutMs + 5000) {
      logErr('loader-watchdog', 'اللودر ظاهر من غير نشاط — اتقفل');
      clean('loader-watchdog');
    }
  }, 3000);

  // ---- 3) تنظيف مضمون على المسارات الحرجة ----
  function wrapAsync(name) {
    var fn = window[name];
    if (typeof fn !== 'function' || fn.__nfWrapped) return false;
    var w = function () {
      var self = this, args = arguments, done = false;
      function fin(why) { if (done) return; done = true; clean(why); }
      try {
        var r = fn.apply(self, args);
        if (r && typeof r.then === 'function') return r.then(function (v) { fin(); return v; }, function (e) { fin('reject:' + name); throw e; });
        fin(); return r;
      } catch (e) { fin('throw:' + name); throw e; }
    };
    w.__nfWrapped = 1;
    window[name] = w;
    return true;
  }
  window.nfWrapAsync_ = wrapAsync;
  var wrapped = {};
  ['submitInvoice', 'confirmCloseShift', 'confirmOpenShift', 'sqOpenShift', 'saveFawryAudit', 'submitPos'].forEach(function (n) { wrapped[n] = wrapAsync(n); });

  // ---- 4) معالج أخطاء عام ----
  window.addEventListener('error', function (e) {
    // فشل تحميل سكربت أو صورة (CDN/نت ضعيف) مش خطأ في البرنامج — متقلقش المستخدم
    try { var tg = e && e.target; if (tg && tg !== window && tg.tagName && !(e && e.message)) return; } catch (x) {}
    var msg_ = (e && e.message) || 'خطأ غير معروف';
    try { if (e && e.filename) msg_ += ' @ ' + String(e.filename).split('/').pop() + ':' + (e.lineno || 0); } catch (x) {}
    try { if (e && e.error && e.error.stack) msg_ += ' | ' + String(e.error.stack).split('\n').slice(0, 2).join(' '); } catch (x) {}
    logErr('error', msg_);
    try { clean('window-error'); } catch (x) {}
    try { toast('حصل خطأ — الصفحة اترجعت تشتغل', true); } catch (x) {}
  });
  window.addEventListener('unhandledrejection', function (e) {
    var m = e && e.reason && (e.reason.message || e.reason) || 'وعد مرفوض';
    logErr('rejection', m);
    try { clean('unhandled-rejection'); } catch (x) {}
  });

  // ---- 5) زر التشخيص في شاشة الإدارة ----
  function diagText() {
    var l = loaderEl();
    var ov = [];
    ['loader', 'modalBackdrop', 'saveChip', 'sqBox', 'waInvChip', 'nxtChip'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var d = getComputedStyle(el).display;
      if (d && d !== 'none') ov.push(id + '=' + d + ' (z=' + getComputedStyle(el).zIndex + ')');
    });
    var t = [];
    t.push('النسخة: ' + (window.NF_BUILD || window.APP_BUILD || '—'));
    t.push('اللودر: ' + (l ? (l.style.display || 'none') : 'مش موجود'));
    t.push('saving متعلق: ' + (document.body.classList.contains('saving') ? 'نعم ⚠️' : 'لا'));
    t.push('عمليات شغالة (العدّاد): ' + busy);
    t.push('آخر نشاط: ' + Math.round((Date.now() - lastActivity) / 1000) + ' ث');
    t.push('طبقات ظاهرة: ' + (ov.length ? ov.join(' • ') : 'مفيش'));
    t.push('أخطاء محفوظة: ' + errs.length);
    errs.slice(-10).forEach(function (e, i) { t.push((i + 1) + ') ' + e.at + ' — ' + e.kind + ': ' + e.msg); });
    return t.join('\n');
  }
  window.nfDiag_ = diagText;

  function addDiagBtn() {
    var admin = document.getElementById('tab-admin');
    if (!admin || document.getElementById('nfDiagBtn')) return;
    var b = document.createElement('button');
    b.id = 'nfDiagBtn';
    b.className = 'btn btn-sm';
    b.textContent = '🔍 تشخيص';
    b.style.cssText = 'margin:8px;';
    b.onclick = function () {
      var html = '<div style="white-space:pre-wrap;direction:rtl;text-align:right;font-size:13px;line-height:1.9;max-height:60vh;overflow:auto;">' + String(diagText()).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }) + '</div>';
      try { openModal('🔍 تشخيص الشاشة', html); } catch (e) { alert(diagText()); }
    };
    admin.insertBefore(b, admin.firstChild);
  }
  setInterval(addDiagBtn, 3000);
  addDiagBtn();

  window.__nfDiag = { wrapped: wrapped, version: 1 };
})();
/* ===== نافع ١٢ — 124: تفضية كاملة للسلة والعميل بعد بيعة ناجحة =====
   saleReset_ موجودة أصلًا وبتفضّي الأصناف والعميل والكوبون والنقاط.
   البلوك ده بيكمّل اللي ناقص فيها + بيستخدمها في مسار «على الحساب».
   إضافة فقط — مفيش أي سطر قديم اتغيّر. */
(function () {
  'use strict';
  if (window.__nfReset124) return; window.__nfReset124 = 1;

  // حالة «بيع سريع» وقت تحميل الصفحة — نرجّعها زي ما هي، مش نفرض قيمة
  var guestDefault = null;
  try { var _g0 = document.getElementById('posGuestCheck'); guestDefault = _g0 ? !!_g0.checked : null; } catch (x) {}

  function val0(id) { try { var e = document.getElementById(id); if (e) e.value = ''; } catch (x) {} }
  function hideEl(id) { try { var e = document.getElementById(id); if (e) e.style.display = 'none'; } catch (x) {} }
  function clearEl(id) { try { var e = document.getElementById(id); if (e) e.innerHTML = ''; } catch (x) {} }

  function extra() {
    // حقول موجودة في الشاشة ومش بتتفضى في saleReset_
    val0('posCustNote'); val0('posCustSearch'); val0('posGiftPct'); val0('posSearch'); val0('posScanCode');
    /* 132: بعد البيع/الخروج — بيانات العميل تختفي من الشاشة */
    val0('posCustQ'); val0('posCustPhone'); val0('posCustName');
    clearEl('posCustCard'); clearEl('posCustFile'); clearEl('posCustNotes'); clearEl('posCustSug2');
    hideEl('posCustFields');
    try { STATE.custHint = null; STATE.custSel = false; } catch (x) {}
    clearEl('posCustPtsHint'); clearEl('posPaymentCalcHint');
    hideEl('posGiftPctBox'); hideEl('posGiftRow');
    // حالة مشتركة
    try { STATE.srvQ = ''; } catch (x) {}
    try { STATE.custSug = []; } catch (x) {}
    try { STATE._oaPh = ''; } catch (x) {}
    try { STATE._exFrom = ''; } catch (x) {}
    // «بيع سريع»: ترجع لحالتها وقت تحميل الصفحة (مش true مفروضة)
    try { var g = document.getElementById('posGuestCheck'); if (g && guestDefault !== null) g.checked = guestDefault; } catch (x) {}
    try { if (typeof toggleGuestFields === 'function') toggleGuestFields(); } catch (x) {}
    try { if (typeof renderCart === 'function') renderCart(); } catch (x) {}
  }
  window.nfSaleResetExtra_ = extra;

  // ١) المسار العادي: saleReset_ بتتنادى بعد نجاح الفاتورة (طابور البيع) — نكمّل عليها
  var _prev = window.saleReset_;
  if (typeof _prev === 'function') {
    window.saleReset_ = function () {
      var r;
      try { r = _prev.apply(this, arguments); } catch (e) {}
      try { extra(); } catch (e) {}
      return r;
    };
  }

  // ٢) «على الحساب»: الدالة بترجع بس لما تنجح (هي اللي بتفضّي السلة) — نكمّل التفضية
  var _oa = window.oaCreate;
  if (typeof _oa === 'function') {
    window.oaCreate = async function () {
      var had = 0;
      try { had = (STATE.cart || []).length; } catch (e) {}
      var r = await _oa.apply(this, arguments);
      try {
        if (had > 0 && (STATE.cart || []).length === 0) {
          try { if (typeof saleReset_ === 'function') saleReset_(); else extra(); } catch (e) { extra(); }
        }
      } catch (e) {}
      return r;
    };
  }
})();
/* ===== نافع ١٢ — 126: تنبيه «لينا فلوس عند عملاء» + تذكير واتساب =====
   إضافة فقط: شريط في أول شاشة البيع بيتحدّث من بيانات السيرفر كل 5 دقايق.
   بيظهر بس للعملاء اللي عليهم رصيد > 0، وبيختفي لوحده لما الرصيد يتسدد.
   التذكير بيفتح واتساب بنفس دالة waLink_ المستخدمة في «على الحساب». */
(function () {
  'use strict';
  if (window.__nfDues) return; window.__nfDues = 1;

  var ROWS = [], LAST = 0, BUSY = false;

  function money_(n) { var v = Number(n) || 0; return (Math.round(v * 100) / 100).toFixed(2); }
  function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* 156: صف فيه كارتين مربعين جنب بعض — «لينا فلوس» + «عميل غايبين» */
  function row_() {
    var tab = document.getElementById('tab-pos');
    if (!tab) return null;
    var r = document.getElementById('nfCardRow');
    if (!r) {
      r = document.createElement('div');
      r.id = 'nfCardRow';
      r.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 8px;align-items:stretch;';
      var layout = tab.querySelector('.pos-layout');
      if (layout) tab.insertBefore(r, layout); else tab.insertBefore(r, tab.firstChild);
    }
    return r;
  }
  var CARD_CSS = 'flex:1 1 0;min-width:0;aspect-ratio:1/1;display:flex;flex-direction:column;align-items:center;justify-content:center;'
    + 'gap:4px;padding:8px 6px;border-radius:12px;color:#fff;cursor:pointer;text-align:center;line-height:1.35;overflow:hidden;'
    + 'box-shadow:0 3px 10px rgba(0,0,0,.35);';
  function bar_() {
    var r = row_(); if (!r) return null;
    var b = document.getElementById('nfDues');
    if (!b) {
      b = document.createElement('div');
      b.id = 'nfDues';
      b.style.cssText = CARD_CSS + 'display:none;border:1px solid #b45309;background:linear-gradient(160deg,#7c2d12,#92400e);';
      b.onclick = function () { openList_(); };
      r.appendChild(b);
    }
    return b;
  }
  function absOffer_() {
    var L = (typeof STATE !== 'undefined' && STATE && STATE.tbOffers) || [];
    for (var i = 0; i < L.length; i++) {
      var t = String((L[i] && (L[i].text || L[i].title || L[i])) || '');
      if (t.indexOf('غايبين') >= 0) return t;
    }
    return '';
  }
  function absCard_() {
    var r = row_(); if (!r) return null;
    var txt = absOffer_();
    var b = document.getElementById('nfAbsCard');
    if (!txt) { if (b) b.remove(); return null; }
    if (!b) {
      b = document.createElement('div');
      b.id = 'nfAbsCard';
      b.style.cssText = CARD_CSS + 'border:1px solid #ea580c;background:linear-gradient(160deg,#c2410c,#9a3412);';
      b.onclick = function () { openAbs_(); };
      r.insertBefore(b, r.firstChild);
    }
    try {
      var strip = document.getElementById('tbCards');
      if (strip) Array.prototype.forEach.call(strip.children, function (ch) {
        if ((ch.textContent || '').indexOf('غايبين') >= 0) ch.style.display = 'none';
      });
    } catch (e) {}
    var m = txt.match(/(\d+)\s*عميل/), p = txt.match(/خصم\s*(\d+)\s*%/), d = txt.match(/\+(\d+)\s*يوم/);
    b.innerHTML = '<div style="font-size:20px;font-weight:900;">🔥 ' + (m ? m[1] : '') + '</div>'
      + '<div style="font-size:12px;font-weight:800;">عميل غايبين</div>'
      + '<div style="font-size:11px;opacity:.92;">' + (d ? '+' + d[1] + ' يوم' : '') + (p ? ' • خصم ' + p[1] + '%' : '') + '</div>'
      + '<div style="font-size:10px;opacity:.85;">اضغط للتفاصيل</div>';
    return b;
  }
  function escA_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function openAbs_() {
    if (typeof openModal !== 'function') return;
    var txt = absOffer_();
    if (!txt && !((typeof STATE !== 'undefined' && STATE && STATE.absList || []).length)) return;
    var m = txt.match(/(\d+)\s*عميل/), p = txt.match(/خصم\s*(\d+)\s*%/), d = txt.match(/\+(\d+)\s*يوم/);
    var meta = (typeof STATE !== 'undefined' && STATE && STATE.absMeta) || {};
    var L = (typeof STATE !== 'undefined' && STATE && STATE.absList) || [];
    var rows = L.map(function (x, i) {
      var nm = x.name || 'عميل';
      var ph = String(x.phone || '');
      var wa = '';
      try { wa = (typeof waLink_ === 'function') ? waLink_(ph, 'أهلاً ' + nm + ' 👋 وحشتنا في نافع ستور — عندك خصم ' + (meta.pct || (p ? p[1] : 5)) + '% لما ترجع. كود العميل: ' + ph) : ''; } catch (e) { wa = ''; }
      return '<div style="background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;">'
        + '<div style="display:flex;justify-content:space-between;gap:6px;"><b>' + escA_(nm) + '</b><b style="color:var(--gold);">غايب ' + escA_(x.days) + ' يوم</b></div>'
        + '<div style="font-size:12px;opacity:.8;" dir="ltr">' + escA_(ph) + '</div>'
        + (x.reason ? '<div style="font-size:11px;color:var(--gold);margin-top:2px;">' + escA_(x.reason) + '</div>' : '')
        + '<div class="flex-gap" style="margin-top:6px;flex-wrap:wrap;">'
        + (wa ? '<a class="btn btn-sm btn-success" href="' + wa + '" target="_blank" rel="noopener">📱 ذكّره واتساب</a>' : '')
        + '<button class="btn btn-sm btn-gold" onclick="absSendCode(\'' + ph.replace(/'/g, '') + '\')">🎟️ كود الخصم ' + escA_(meta.pct || (p ? p[1] : 15)) + '%</button>'
        + (typeof oaOpen === 'function' ? '<button class="btn btn-sm" onclick="closeModal();oaOpen(\'' + ph.replace(/'/g, '') + '\')">🧾 حسابه</button>' : '')
        + '</div></div>';
    }).join('');
    var body = '<div>'
      + '<div style="background:var(--surface-2);padding:10px;border-radius:8px;margin-bottom:8px;text-align:center;">'
      + '<div style="font-size:30px;font-weight:900;">' + (L.length || (m ? m[1] : 0)) + '</div>'
      + '<div>عميل مش جاي من أكتر من ' + (meta.days || (d ? d[1] : '30')) + ' يوم</div>'
      + '<div style="margin-top:6px;color:var(--gold);font-weight:800;">خصم ' + (meta.pct || (p ? p[1] : '5')) + '% لما يرجعوا</div>'
      + '</div>'
      + (rows || '<div style="font-size:12px;opacity:.85;">القائمة لسه بتتحمّل — اقفل وافتح تاني.</div>')
      + '</div>';
    nfScreenOpen('absent', '🔥 عملاء غايبين +' + (meta.days || (d ? d[1] : '30')) + ' يوم', body);
  }
  /* كود خصم الرجوع: كوبون حقيقي بيتصدر من السيرفر بالطلب، وبيتبعت في رسالة الواتساب */
  async function absSendCode(ph) {
    ph = String(ph || '').replace(/\D/g, '');
    if (!ph) return;
    const row = ((STATE.absList || []).find(x => String(x.phone || '').replace(/\D/g, '') === ph)) || {};
    const nm = row.name || 'عميل';
    showLoader('جاري تجهيز كود الخصم...');
    let r = null;
    try { r = await runServer('absCouponData', ph, STATE.password); } finally { hideLoader(); }
    if (!r || !r.success) return toast((r && r.message) || 'تعذر إصدار الكود', true);
    const st = (STATE.settings && (STATE.settings.storeName || STATE.settings.store)) || 'نافع ستور';
    const txt = 'أهلاً ' + nm + ' 👋 وحشتنا في ' + st + ' — عندك خصم ' + r.pct + '% لما ترجع. كودك: ' + r.code + ' (يستخدم مرة واحدة)' + (r.expiry ? ' · صالح لحد ' + r.expiry : '');
    try { window.open(waLink_(ph, txt), '_blank'); } catch (e) {}
    toast('✅ الكود ' + r.code + ' اتبعت في واتساب' + (r.reuse ? ' (كان متصدر قبل كده)' : ''), false);
  }
  window.absSendCode = absSendCode;
  window.nfAbsOpen_ = openAbs_;

  function paint_() {
    var b = bar_(); if (!b) return;
    var sum = 0; ROWS.forEach(function (x) { sum += Number(x.total) || 0; });
    if (!ROWS.length) b.style.display = 'none';
    else {
      b.style.display = 'flex';
      b.innerHTML = '<div style="font-size:20px;font-weight:900;">💰 ' + ROWS.length + '</div>'
        + '<div style="font-size:12px;font-weight:800;">لينا فلوس عند</div>'
        + '<div style="font-size:11px;opacity:.95;">' + money_(sum) + ' ج</div>'
        + '<div style="font-size:10px;opacity:.85;">اضغط للتفاصيل</div>';
    }
    try { absCard_(); } catch (e) {}
  }

  function refresh_(force) {
    if (BUSY) return; if (!force && Date.now() - LAST < 60000) return;
    if (typeof runServerQuiet !== 'function' || !STATE || !STATE.password) return;
    BUSY = true;
    Promise.resolve(runServerQuiet('onAcctListData', '', true, STATE.password)).then(function (r) {
      BUSY = false; LAST = Date.now();
      if (!r || !r.success) return;
      ROWS = (r.list || []).filter(function (x) { return x && String(x.status) === 'open' && Number(x.total) > 0; })
        .sort(function (a, b) { return (Number(b.total) || 0) - (Number(a.total) || 0); });
      paint_();
    }, function () { BUSY = false; });
  }
  window.nfDuesRefresh_ = refresh_;

  function openList_() {
    if (typeof openModal !== 'function') return;
    if (!ROWS.length) return;
    var sum = 0; ROWS.forEach(function (x) { sum += Number(x.total) || 0; });
    var rows = ROWS.map(function (x, i) {
      var items = (x.items || []).map(function (it) { return esc_(it.name) + ' ×' + (it.qty || 1); }).join('، ');
      return '<div style="background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;">'
        + '<div style="display:flex;justify-content:space-between;gap:6px;"><b>' + esc_(x.name || x.phone) + '</b><b style="color:var(--gold);">' + money_(x.total) + ' ج</b></div>'
        + '<div style="font-size:12px;opacity:.8;">' + esc_(x.phone) + ' • ' + esc_(x.ts || '') + '</div>'
        + (items ? '<div style="font-size:12px;">' + items + '</div>' : '')
        + '<div class="flex-gap" style="margin-top:6px;flex-wrap:wrap;">'
        + '<button class="btn btn-sm btn-success" onclick="nfDuesRemind(' + i + ')">📲 ذكّره</button>'
        + (typeof oaOpen === 'function' ? '<button class="btn btn-sm" onclick="closeModal();oaOpen(\'' + String(x.phone || '').replace(/'/g, '') + '\')">🧾 حسابه</button>' : '')
        + '</div></div>';
    }).join('');
    openModal('💰 لينا فلوس عند عملاء (' + ROWS.length + ') — إجمالي ' + money_(sum) + ' ج',
      '<div style="max-height:60vh;overflow-y:auto;">' + rows + '</div>');
  }
  window.nfDuesOpen_ = openList_;

  window.nfDuesRemind = function (i) {
    var x = ROWS[i]; if (!x) return;
    var items = (x.items || []).map(function (it) { return it.name + ' ×' + (it.qty || 1); }).join('، ');
    var txt = 'أهلاً ' + (x.name || '') + ' 👋 تذكير بسيط: عليك ' + money_(x.total) + ' ج على الحساب في نافع ستور'
      + (items ? ' (' + items + ')' : '') + '. في انتظارك 🌟';
    try {
      if (typeof waLink_ === 'function') { var u = waLink_(x.phone, txt); if (u) window.open(u, '_blank'); }
    } catch (e) {}
  };

  // تحديث أول مرة بعد الدخول + كل 5 دقايق + عند الرجوع للصفحة
  try { setTimeout(function () { refresh_(true); }, 4000); } catch (e) {}
  try { setInterval(function () { refresh_(false); }, 5 * 60 * 1000); } catch (e) {}
  try { document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh_(false); }); } catch (e) {}
})();
/* ===== 134: خانة «اسم العميل» + خانة «رقم الهاتف» منفصلين، وتخمين بقواعد =====
   القواعد: تخمين بس لو كتب في خانة واحدة. الاسم من تاني حرف. الرقم من رابع رقم.
   لو اختار «عميل جديد» التخمين يتوقف خالص والبيانات تفضل زي ما هي. */
(function () {
  'use strict';
  if (window.__nfCust134) return; window.__nfCust134 = 1;

  function hideSug_() {
    ['posCustSug2', 'posCustSuggestions'].forEach(function (id) {
      try { var b = document.getElementById(id); if (b) { b.style.display = 'none'; b.innerHTML = ''; } } catch (e) {}
    });
  }
  function val_(id) { try { var e = document.getElementById(id); return e ? String(e.value || '') : ''; } catch (e) { return ''; } }
  function digits_(v) { return String(v || '').replace(/\D/g, ''); }

  window.nfHideSug_ = hideSug_;

  window.nfCustNameInput_ = function (v) {
    var s_ = String(v || '').trim(), other_ = val_('posCustPhone').trim();
    if (!s_ && !other_) STATE.custNewMode = false;
    if (STATE.custNewMode) { hideSug_(); return; }          /* عميل جديد: مفيش تخمين */
    if (other_ !== '') { hideSug_(); return; }              /* الخانة التانية فيها أي حاجة (ولو «0»): مفيش تخمين */
    if (typeof nrmAr_ === 'function' ? nrmAr_(s_).length < 2 : s_.length < 2) { hideSug_(); return; }
    try { suggestPosCustomers(s_, 'posCustSug2'); } catch (e) {}
  };

  window.custPhoneIn_ = function () {
    var dg_ = digits_(val_('posCustPhone')), nm_ = val_('posCustName').trim();
    if (!dg_ && !nm_) STATE.custNewMode = false;
    if (STATE.custNewMode) { hideSug_(); return; }
    if (nm_ !== '') { hideSug_(); return; }                 /* الاسم فيه أي حاجة: مفيش تخمين في الرقم */
    if (dg_.length >= 10) {                                 /* رقم كامل: ده اختيار مش تخمين */
      var hit_ = (STATE.customers || []).filter(function (c) {
        return digits_(formatPhoneClient(c.phone)) === dg_;
      })[0];
      if (hit_) { try { selectSuggestedCustomer(hit_.phone, hit_.name, hit_.points); } catch (e) {} return; }
      hideSug_();
      try { if (custShown_()) custClearAll_(); } catch (e) {}
      try { custHintSoon(); } catch (e) {}
      return;
    }
    if (dg_.length >= 2) {                                  /* من تاني رقم */
      try { suggestPosCustomers(dg_, 'posCustSug2'); } catch (e) {}
      try { custHintSoon(); } catch (e) {}
      return;
    }
    hideSug_();
    try { if (custShown_()) custClearAll_(); } catch (e) {}
  };

  /* «عميل جديد» = أوقف التخمين، سيب البيانات زي ما هي، مفيش كارت عميل */
  window.nfNewCust = function () {
    STATE.custNewMode = true;
    try { STATE.custSel = false; STATE.selectedCustPoints = 0; } catch (e) {}
    try { custClearAll_(); } catch (e) {}
    hideSug_();
    try { toast('عميل جديد — البيانات زي ما هي، مفيش تخمين'); } catch (e) {}
  };

  /* ✕ يفضّي الخانتين ويوقف التخمين */
  window.nfCustClear = function () {
    try { var q = document.getElementById('posCustQ'); if (q) q.value = ''; } catch (e) {}
    try { var p = document.getElementById('posCustPhone'); if (p) p.value = ''; } catch (e) {}
    try { var n = document.getElementById('posCustName'); if (n) n.value = ''; } catch (e) {}
    STATE.custNewMode = false;
    try { custClearAll_(); } catch (e) {}
    hideSug_();
  };

  /* Enter: اختيار بس لما الرقم كامل. في خانة الاسم مفيش اختيار تلقائي */
  window.posCustEnter = function (ev) {
    if (!ev || ev.key !== 'Enter') return;
    try { ev.preventDefault(); } catch (e) {}
    if (digits_(val_('posCustPhone')).length >= 10) { try { custPhoneIn_(); } catch (e) {} }
  };
})();


/* ===== 137: قائمة التخمين — حد أقصى ١٥ نتيجة + «فيه X كمان» + رقم من تاني رقم =====
   بتحل محل رسم القائمة القديم بالكامل (نفس الشكل، بس بعدد أكبر وسطر إضافي). */
(function () {
  'use strict';
  if (window.__nfSug137) return; window.__nfSug137 = 1;
  var MAX = 15;

  function el_(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function hide_(id) { var b = el_(id); if (b) { b.style.display = 'none'; b.innerHTML = ''; } }

  window.suggestPosCustomers = function (src, bid) {
    var q = String(typeof src === 'string' ? src : ((el_('posCustSearch') || {}).value || '')).trim();
    var box = el_(bid || 'posCustSuggestions');
    hide_(bid === 'posCustSug2' ? 'posCustSuggestions' : 'posCustSug2');
    if (!box) return;
    if (typeof nrmAr_ !== 'function' || nrmAr_(q).length < 2) { hide_(box.id); return; }
    var isNum = /^[\d\s+\-]+$/.test(q);
    var dg = q.replace(/\D/g, '');
    var all = [];
    try { all = (STATE.customers || []).filter(function (c) { return custOk_(c, q); }); } catch (e) { all = []; }
    var html = '';
    if (!all.length) {
      if (isNum) { hide_(box.id); return; }
      html = '<div class="ac-item" onclick="nfNewCust()"><div><b>➕ عميل جديد (مش تخمين)</b><br><small style="color:var(--muted);">مفيش عميل بالاسم ده — اكتب رقمه</small></div></div>';
      box.innerHTML = html; box.style.display = 'block'; return;
    }
    var shown = all.slice(0, MAX), extra = all.length - shown.length;
    html = shown.map(function (c) {
      var fp = formatPhoneClient(c.phone);
      return '<div class="ac-item" onclick="selectSuggestedCustomer(\'' + jsAttr(fp) + '\',\'' + jsAttr(c.name) + '\',' + (Number(c.points) || 0) + ')"><div><b>' + esc(c.name) + '</b><br><small style="color:var(--muted);">' + esc(fp) + '</small></div><span class="badge ' + (c.points < 0 ? 'badge-err' : 'badge-ok') + '">' + (Number(c.points) || 0) + ' نقطة</span></div>';
    }).join('');
    if (extra > 0) {
      html += '<div style="padding:8px 12px;font-size:12px;color:var(--muted);border-top:1px solid var(--border);">فيه <b>' + extra + '</b> كمان — كمّل الرقم عشان توصّل لللي انت عايزه</div>';
    }
    if (!isNum) {
      var c0 = all[0];
      html += '<div style="padding:8px 12px;font-size:12px;background:rgba(245,158,11,.14);border-radius:6px;margin:4px 0;line-height:1.7;">⚠️ فيه عميل بنفس الاسم — ده هو ولا عميل جديد؟</div>';
      html += '<div class="ac-item" onclick="selectSuggestedCustomer(\'' + jsAttr(formatPhoneClient(c0.phone)) + '\',\'' + jsAttr(c0.name) + '\',' + (Number(c0.points) || 0) + ')"><div><b>✅ ده هو</b><br><small style="color:var(--muted);">' + esc(c0.name) + ' — ' + esc(formatPhoneClient(c0.phone)) + '</small></div></div>';
      html += '<div class="ac-item" style="border-top:1px solid var(--border);" onclick="nfNewCust()"><div><b>➕ عميل جديد (مش تخمين)</b><br><small style="color:var(--muted);">يتسجل بالاسم اللي كتبته ورقمه</small></div></div>';
    } else if (dg.length >= 10) {
      html += '<div class="ac-item" style="border-top:1px solid var(--border);" onclick="nfNewCust()"><div><b>➕ عميل جديد (مش تخمين)</b><br><small style="color:var(--muted);">يتسجل بالرقم ده</small></div></div>';
    }
    box.innerHTML = html;
    box.style.display = 'block';
  };
})();


/* ===== 138: صلاحيات الصفحات في الواجهة (القائمة + منع الفتح) =====
   شبكة الصلاحيات في الشيت هي المرجع: كامل / عرض فقط / لا.
   «لا» = البند يختفي من القائمة وأي محاولة فتح بتترفض. */
(function () {
  'use strict';
  if (window.__nfPerm138) return; window.__nfPerm138 = 1;

  function permOf_(tab) {
    try {
      var pm = STATE.myPerms;
      if (!pm || STATE.isMaster) return 'كامل';
      var k = 'page.' + tab;
      if (!(k in pm)) return 'كامل';   /* مفيش مفتاح للصفحة = مسموح (زي تبويب التالف) */
      return pm[k] || 'كامل';
    } catch (e) { return 'كامل'; }
  }

  /* إعادة كتابة إخفاء البنود: أي صفحة مالهاش مفتاح في الشبكة تفضل ظاهرة */
  window.applyPermsDom = function () {
    var pm = STATE.myPerms; if (!pm || STATE.isMaster) return;
    try { if (typeof applyViewOnly === 'function') applyViewOnly(); } catch (e) {}
    document.querySelectorAll('.nav-btn').forEach(function (b) {
      var m = (b.getAttribute('onclick') || '').match(/switchTab\('(\w+)'/);
      if (!m) return;                                  /* بند الحضور وغيره مالوش switchTab */
      b.style.display = (permOf_(m[1]) === 'لا') ? 'none' : '';
    });
    document.querySelectorAll('[onclick]').forEach(function (b) {
      var oc = b.getAttribute('onclick') || '', m = oc.match(/^(\w+)\(/); if (!m) return;
      try {
        var k = PERM_BTN[m[1]];
        if (k && pm[k] === 'لا') b.style.display = 'none';
        if (/^openProductModal\(/.test(oc) && pm['product.edit'] === 'لا') b.style.display = 'none';
        if (/^openCustomerModal\(/.test(oc) && pm['customer.edit'] === 'لا') b.style.display = 'none';
      } catch (e) {}
    });
  };

  /* بعد أي دخول أو استرجاع جلسة: طبّق الصلاحيات */
  var _auth = window.applyAuthSession;
  if (typeof _auth === 'function') {
    window.applyAuthSession = function () {
      var r = _auth.apply(this, arguments);
      setTimeout(function () { try { applyMyPerms(); } catch (e) {} }, 300);
      return r;
    };
  }

  /* منع فتح أي صفحة «لا» حتى لو اتنادت من زر أو رابط */
  var _sw = window.switchTab;
  if (typeof _sw === 'function') {
    window.switchTab = function (tab) {
      try {
        if (permOf_(tab) === 'لا') { toast('الصفحة دي مش مسموحة لحسابك — كلّم المدير', true); return; }
      } catch (e) {}
      return _sw.apply(this, arguments);
    };
  }

  /* لو الجلسة موجودة من غير دخول جديد */
  window.addEventListener('load', function () {
    setTimeout(function () { try { if (STATE && STATE.password) applyMyPerms(); } catch (e) {} }, 1500);
  });
  window.nfPermRefresh = function () { try { applyMyPerms(); } catch (e) {} };
})();


/* ===== نافع ١٢ — 152: تحميل وحدة الحضور عند الطلب (Lazy) =====
   ملف الحضور بقى مستقل: js/sections/attendance.js — بيتحمّل أول مرة المستخدم يفتح الحضور بس. */
(function () {
  if (window.__nfAttLazy) return; window.__nfAttLazy = 1;
  var P = null, MAN = null, MAN_AT = 0;
  function manifest() {
    if (MAN && Date.now() - MAN_AT < 300000) return Promise.resolve(MAN);
    return fetch('js/manifest.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { MAN = j || {}; MAN_AT = Date.now(); return MAN; })
      .catch(function () { MAN = {}; MAN_AT = Date.now(); return MAN; });
  }
  window.nfAttEnsure = function () {
    if (window.__nfAttModuleReady) return Promise.resolve(true);
    if (P) return P;
    P = manifest().then(function (man) {
      var bad = (man && man.bad) || [];
      var sec = (man && man.sections && man.sections.attendance) || {};
      var isFb = bad.indexOf('attendance') >= 0;
      var file = isFb ? 'js/sections/attendance.fallback.js' : 'js/sections/attendance.js';
      /* العلامة هنا في المحمّل مش جوه الملف — عشان الملفين يبقوا نسخة واحدة بالحرف */
      try { document.documentElement.setAttribute('data-att-file', isFb ? 'fallback' : 'main'); } catch (e) {}
      var v = (sec.version || '1');
      return new Promise(function (res) {
        try {
          var s = document.createElement('script');
          s.src = file + '?v=' + v + '-' + (window.NF_BUILD || '152');
          s.async = true;
          s.onload = function () { res(!!window.__nfAttModuleReady); };
          s.onerror = function () { P = null; res(false); };
          document.head.appendChild(s);
        } catch (e) { res(false); }
      });
    });
    return P;
  };
  window.__nfAttUnused_ = function () {
    return new Promise(function (res) {
      try {
        var s = document.createElement('script');
        s.src = 'js/sections/attendance.js?v=' + (window.NF_BUILD || '152');
        s.async = true;
        s.onload = function () { res(!!window.__nfAttModuleReady); };
        s.onerror = function () { P = null; res(false); };
        document.head.appendChild(s);
      } catch (e) { res(false); }
    });
  };
  window.nfAttOpenLazy = function () {
    return window.nfAttEnsure().then(function (ok) {
      if (!ok) {
        try { openModal('🕒 الحضور', '<div style="padding:12px;line-height:1.9;">تعذر تحميل وحدة الحضور — تأكد من النت وجرّب تاني.<div style="margin-top:10px;"><button class="btn btn-primary" onclick="nfAttOpenLazy()">🔄 جرّب تاني</button></div></div>'); } catch (e) {}
        return;
      }
      try { return window.attOpen ? window.attOpen() : null; } catch (e) {}
    });
  };
})();

/* ===== نافع ١٢ — 147b: زرار الحضور الكبير على شاشة البيع + قائمة انصراف (حضور/انصراف) =====
   إضافة فقط: بيظهر زرار أخضر كبير طول ما المحل مفتوح واليوزر الحالي مش مسجل حضور.
   وبعد الحضور بيختفي، والانصراف من قائمة «انصراف» اللي فيها الاتنين. */
(function () {
  'use strict';
  if (window.__nfAtt147b) return; window.__nfAtt147b = 1;

  function $i(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  var SYNC = { tok: '', me: null, at: 0, busy: false, tried: 0 };

  /* نداء سيرفر بمهلة — نفس أسلوب بلوك الحضور */
  function call(name) {
    var a = [].slice.call(arguments, 1);
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res({ __err: 'مفيش رد خلال ١٢ ثانية' }); } }, 12000);
      function fin(v) { if (done) return; done = true; clearTimeout(t); res(v); }
      try {
        if (typeof runServerQuiet !== 'function') return fin({ __err: 'الاتصال بالسيرفر مش جاهز' });
        var pr = runServerQuiet.apply(null, [name].concat(a));
        if (pr && typeof pr.then === 'function') pr.then(fin, function (e) { fin({ __err: (e && e.message) || 'خطأ اتصال' }); });
        else fin(pr);
      } catch (e) { fin({ __err: (e && e.message) || 'خطأ في النداء' }); }
    });
  }

  /* ---------- الزرار الكبير ---------- */
  function bigBtn() {
    var pos = $i('tab-pos'); if (!pos) return null;
    var b = $i('attBigIn');
    if (!b) {
      b = document.createElement('button');
      b.id = 'attBigIn'; b.type = 'button';
      b.style.cssText = 'display:none;width:100%;margin:0 0 10px;padding:18px 14px;border:0;border-radius:14px;'
        + 'background:linear-gradient(180deg,#22c55e,#15803d);color:#fff;font-size:20px;font-weight:900;'
        + 'letter-spacing:.2px;box-shadow:0 4px 14px rgba(21,128,61,.45);cursor:pointer;';
      b.innerHTML = '✅ تسجيل حضور';
      b.onclick = function () { bigPunch(); };
      var layout = pos.querySelector('.pos-layout');
      try { if (layout) pos.insertBefore(b, layout); else pos.insertBefore(b, pos.firstChild); } catch (e) { return null; }
    }
    return b;
  }
  function shopOpen() { try { return !!(STATE.shift && STATE.shift.isOpen); } catch (e) { return false; } }
  /* 166: «معلّق للموافقة» يعتبر مسجّل — الزرار مايفضلش ظاهر بعد ما يبصم والطلب مستني موافقة */
  function pendKey_() { var d = new Date(); var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); return 'nf_attpend_' + k; }
  function pendToday_() { try { return !!localStorage.getItem(pendKey_()); } catch (e) { return false; } }
  /* 172: حالة حضور اليوم محفوظة على الجهاز — الشاشة ترسم منها فورًا، والسيرفر يراجع لما النت يبقى موجود */
  function attDayStr_() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function attLSKey_() { var u = ''; try { u = (STATE && STATE.user) || ''; } catch (e) {} return 'nf_attstate_' + u + '_' + attDayStr_(); }
  function attLocalGet_() { try { var o = JSON.parse(localStorage.getItem(attLSKey_()) || 'null'); if (!o || o.date !== attDayStr_()) return null; return o; } catch (e) { return null; } }
  function attLocalSet_(open, since, out) {
    try {
      localStorage.setItem(attLSKey_(), JSON.stringify({ date: attDayStr_(), open: !!open, since: since || '', out: out || '', at: Date.now() }));
      var today = attDayStr_(), i, k, del = [];
      for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (k && k.indexOf('nf_attstate_') === 0 && k.indexOf(today) < 0) del.push(k); }
      del.forEach(function (x) { try { localStorage.removeItem(x); } catch (e) {} });
    } catch (e) {}
  }
  function attLocalClear_() { try { localStorage.removeItem(attLSKey_()); } catch (e) {} }
  function punchedIn() {
    var L = attLocalGet_();
    if (L && L.open) return true;
    if (SYNC.me && (SYNC.me.open || SYNC.me.pending)) return true;
    return pendToday_();
  }
  function paint() {
    var b = bigBtn(); if (!b) return;
    var show = shopOpen() && !punchedIn();
    b.style.display = show ? 'block' : 'none';
    /* 173: «مش مسجل؟ بلّغ» — لو الزرار ظاهر وهو متأكد إنه سجل، يبلّغ المدير بدل ما يفضل يدوس */
    try {
      var rb = document.getElementById('attBigReport');
      if (!show) { if (rb) rb.style.display = 'none'; }
      else {
        if (!rb) {
          rb = document.createElement('div'); rb.id = 'attBigReport';
          rb.style.cssText = 'margin:-4px 0 10px;text-align:center;';
          rb.innerHTML = '<a href="javascript:void(0)" style="font-size:12px;color:var(--gold);text-decoration:underline;">مش مسجل؟ بلّغ المدير</a>';
          rb.onclick = function () { nfAttReport_(); };
          if (b.parentNode) b.parentNode.insertBefore(rb, b.nextSibling);
        }
        rb.style.display = 'block';
      }
    } catch (e) {}
    function nfAttReport_() {
      var note = '';
      try { note = prompt('اكتب ملاحظتك (اختياري) — هتوصل للمدير:') || ''; } catch (e) { note = ''; }
      try { runServerQuiet('attPunchIssueReport', note).then(function (r) { toast((r && r.message) || 'اتسجل البلاغ', !(r && r.success)); }, function () { toast('تعذر إرسال البلاغ — جرّب تاني', true); }); } catch (e) { toast('تعذر إرسال البلاغ', true); }
    }
    try {
      var old = document.getElementById('attBigNote');
      if (!show && shopOpen() && pendToday_() && !(SYNC.me && SYNC.me.open)) {
        if (!old) {
          old = document.createElement('div'); old.id = 'attBigNote';
          old.style.cssText = 'margin:0 0 10px;padding:10px 12px;border-radius:12px;background:rgba(245,158,11,.15);border:1px solid #f59e0b;color:#fbbf24;font-size:13px;font-weight:700;';
          if (b.parentNode) b.parentNode.insertBefore(old, b.nextSibling);
        }
        old.textContent = '⏳ حضورك اتسجل ومستني موافقة المدير';
        old.style.display = 'block';
      } else if (old) old.style.display = 'none';
    } catch (e) {}
  }

  /* ---------- مزامنة حالة الحضور (خفيفة: مرة كل دقيقة) ---------- */
  function sync(force) {
    if (SYNC.busy) return;
    var u = '', p = '';
    try { u = (STATE && STATE.user) || ''; p = (STATE && STATE.password) || ''; } catch (e) {}
    if (!u || !p) { SYNC.me = null; paint(); return; }
    if (!force && Date.now() - SYNC.at < 60000) { paint(); return; }
    if (!force && SYNC.tried > 0 && !SYNC.tok) { paint(); return; }   /* جرب مرة وفشل — مش بنكرر */
    SYNC.busy = true; SYNC.tried++;
    (async function () {
      try {
        if (!SYNC.tok) {
          var r = await call('attLogin', u, p);
          if (r && r.ok && r.token) SYNC.tok = r.token;
          else { SYNC.me = null; return; }
        }
        var me = await call('attMe', SYNC.tok);
        if (me && me.ok) { SYNC.me = me.today || {}; if (pendToday_()) SYNC.me.pending = true; SYNC.at = Date.now();
          /* 172: السيرفر هو الحكم لما يرد بنجاح — نظبط المحفوظ على كلامه */
          attLocalSet_(!!SYNC.me.open, SYNC.me.since || '', SYNC.me.out || ''); }
        else if (me && (me.code === 'AUTH' || me.code === 'EXPIRED')) { SYNC.tok = ''; SYNC.me = null; }
      } catch (e) {}
      finally { SYNC.busy = false; paint(); }
    })();
  }
  window.nfAttBigSync = function () { sync(true); };

  /* ---------- دوس الزرار الكبير ---------- */
  function afterPunch_(kind) {
    /* 156: الإخفاء فورًا بعد نجاح التسجيل، وبعدها مزامنة تأكيد من السيرفر */
    /* 172: ونحفظ الحالة على الجهاز فورًا — الزرار يختفي حتى لو النت قطع بعد كده */
    var isOut_ = String(kind || '') === 'out';
    try { SYNC.me = { open: !isOut_ }; SYNC.at = Date.now(); } catch (e) {}
    try { attLocalSet_(!isOut_, isOut_ ? '' : new Date().toTimeString().slice(0, 5), isOut_ ? new Date().toTimeString().slice(0, 5) : ''); } catch (e) {}
    try { paint(); } catch (e) {}
    try { setTimeout(function () { sync(true); }, 1200); } catch (e) {}
  }
  window.nfAttBigHide = afterPunch_;
  async function bigPunch() {
    try {
      await window.nfAttOpenLazy();                 /* بيحمّل وحدة الحضور عند الطلب وبعدها يفتحها */
      if (window.__nfAttSession && typeof window.nfAttPunchNow === 'function') {
        var r_ = window.nfAttPunchNow();
        if (r_ && typeof r_.then === 'function') r_.then(function () { afterPunch_(); }, function () {});
        else afterPunch_();
      }
    } catch (e) {}
  }
  window.nfAttBigPunch = bigPunch;

  /* ---------- قائمة انصراف: حضور + انصراف ---------- */
  function bar(html) {
    var isIn = /🟢 حاضر من/.test(html) || /⏳ عندك تسجيل/.test(html);
    var base = 'flex:1;font-size:17px;padding:14px;color:#fff;font-weight:800;border-radius:10px;border:0;';
    return '<div style="display:flex;gap:8px;margin:0 0 8px;">'
      + '<button class="btn btn-lg" style="' + base + 'background:#16a34a;' + (isIn ? 'opacity:.45;' : '') + '" '
      + (isIn ? 'disabled' : 'onclick="nfAttPunchNow(\'in\')"') + '>✅ حضور</button>'
      + '<button class="btn btn-lg" style="' + base + 'background:#dc2626;' + (isIn ? '' : 'opacity:.45;') + '" '
      + (isIn ? 'onclick="nfAttPunchNow(\'out\')"' : 'disabled') + '>⏹️ انصراف</button>'
      + '</div>';
  }
  var _om = window.openModal;
  window.openModal = function (title, html) {
    var t = String(title == null ? '' : title);
    var h = String(html == null ? '' : html);
    if (t.indexOf('الحضور') >= 0 && /onclick="nfAttPunchNow\(\)"/.test(h)) {
      try {
        h = h.replace(/<button class="btn btn-lg w-100"[^>]*onclick="nfAttPunchNow\(\)"[^>]*>[\s\S]*?<\/button>/, bar(h));
      } catch (e) {}
    }
    if (typeof _om === 'function') return _om.call(this, title, h);
  };

  /* بعد أي بصمة: نحدّث الحالة (الزرار الكبير يختفي بعد الحضور) */
  try {
    var _pn = window.nfAttPunchNow;
    if (typeof _pn === 'function') {
      window.nfAttPunchNow = function () {
        var k_ = arguments[0];
        var r = _pn.apply(this, arguments);
        try { if (r && typeof r.then === 'function') r.then(function () { afterPunch_(k_); SYNC.at = 0; setTimeout(function () { sync(true); }, 1200); }, function () {}); else { afterPunch_(k_); SYNC.at = 0; setTimeout(function () { sync(true); }, 1200); } } catch (e) {}
        return r;
      };
    }
  } catch (e) {}

  /* ---------- بند «انصراف» في القائمة ---------- */
  function nav() {
    try {
      var navEl = $i('mainNav'); if (!navEl) return;
      if (!$i('navAtt2')) {
        var b = document.createElement('button');
        b.id = 'navAtt2'; b.className = 'nav-btn'; b.textContent = '🚪 انصراف';
        b.onclick = function () { try { navEl.classList.remove('open'); } catch (e) {} window.nfAttOpenLazy(); };
        var a1 = $i('navAtt');
        if (a1 && a1.nextSibling) navEl.insertBefore(b, a1.nextSibling); else navEl.appendChild(b);
      }
    } catch (e) {}
  }

  /* حالة الحضور متاحة لباقي البلوكات (149) */
  window.nfAttState147 = function () { return { me: SYNC.me, tok: SYNC.tok }; };

  /* ---------- تشغيل ---------- */
  function tick() { try { bigBtn(); paint(); nav(); } catch (e) {} }
  setInterval(tick, 5000); tick();
  setTimeout(function () { sync(true); }, 3000);
  setInterval(function () { sync(false); }, 60000);
  try { document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(false); }); } catch (e) {}
})();

/* ===== نافع ١٢ — 148: صفحة «صحة النظام» (للإدارة فقط) =====
   إضافة فقط. بتقرا فحص جاهز من السيرفر (systemHealthData) وبتعرضه بشكل واضح. */
(function () {
  'use strict';
  if (window.__nfHealth148) return; window.__nfHealth148 = 1;
  function $i(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isAdmin() { try { return !!STATE.isMaster; } catch (e) { return false; } }

  function call(name) {
    var a = [].slice.call(arguments, 1);
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res({ __err: 'مفيش رد خلال ٢٥ ثانية — يمكن النت ضعيف أو السيرفر مشغول' }); } }, 25000);
      function fin(v) { if (done) return; done = true; clearTimeout(t); res(v); }
      try {
        if (typeof runServerQuiet !== 'function') return fin({ __err: 'الاتصال مش جاهز' });
        var pr = runServerQuiet.apply(null, [name].concat(a));
        if (pr && typeof pr.then === 'function') pr.then(fin, function (e) { fin({ __err: (e && e.message) || 'خطأ اتصال' }); });
        else fin(pr);
      } catch (e) { fin({ __err: (e && e.message) || 'خطأ في النداء' }); }
    });
  }

  function ensurePage() {
    var sec = $i('tab-health'); if (sec) return sec;
    var pos = $i('tab-pos'); if (!pos || !pos.parentNode) return null;
    sec = document.createElement('section');
    sec.id = 'tab-health'; sec.className = 'tab-pane';
    sec.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin:0 0 10px;">'
      + '<button class="btn btn-sm" onclick="nfHealthBack()">⬅️ رجوع</button>'
      + '<strong style="flex:1;text-align:center;color:var(--gold);font-size:15px;">🩺 صحة النظام</strong>'
      + '<button class="btn btn-sm btn-primary" onclick="nfHealthRun()">🔄 فحص</button>'
      + '</div>'
      + '<div id="healthBody" style="font-size:13px;line-height:1.8;"></div>'
      + '<div id="healthCache" style="font-size:12px;line-height:1.7;margin-top:10px;"></div>';
    pos.parentNode.appendChild(sec);
    return sec;
  }
  function show() {
    var sec = ensurePage(); if (!sec) return;
    try { if (typeof switchTab === 'function') switchTab('health'); } catch (e) {}
    try {
      var all = document.querySelectorAll('.tab-pane');
      for (var i = 0; i < all.length; i++) if (all[i].id !== 'tab-health') all[i].classList.remove('active');
      sec.classList.add('active');
    } catch (e2) {}
    setTimeout(function () {
      try {
        var all2 = document.querySelectorAll('.tab-pane');
        for (var i = 0; i < all2.length; i++) if (all2[i].id !== 'tab-health') all2[i].classList.remove('active');
        sec.classList.add('active');
      } catch (e) {}
    }, 250);
  }
  window.nfHealthBack = function () { try { var s = $i('tab-health'); if (s) s.classList.remove('active'); } catch (e) {} try { switchTab('pos'); } catch (e2) {} };

  var COL = { ok: '#16a34a', warn: '#d97706', bad: '#dc2626' };
  var ICO = { ok: '✅', warn: '⚠️', bad: '🔴' };

  function render(d) {
    var b = $i('healthBody'); if (!b) return;
    if (!d || d.__err || d.success === false) {
      var why = (d && (d.message || d.__err)) || 'مفيش رد من السيرفر';
      b.innerHTML = '<div style="background:rgba(239,68,68,.12);border:1px solid var(--danger);border-radius:8px;padding:12px;">'
        + '<b>تعذر الفحص</b><br>' + esc(why)
        + (d === null ? '<br><br>الدالة <code dir="ltr">systemHealthData</code> مش موجودة على السيرفر — محتاجة نشر <code dir="ltr">Health.gs</code> و<code dir="ltr">Code.gs</code>.' : '')
        + '<div style="margin-top:8px;"><button class="btn btn-sm btn-primary" onclick="nfHealthRun()">🔄 جرّب تاني</button></div></div>';
      return;
    }
    var checks = d.checks || [];
    var head = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">'
      + '<span style="background:' + (d.bad ? COL.bad : COL.ok) + ';color:#fff;border-radius:8px;padding:4px 10px;font-weight:700;">واقف: ' + (d.bad || 0) + '</span>'
      + '<span style="background:' + COL.warn + ';color:#fff;border-radius:8px;padding:4px 10px;font-weight:700;">تحذير: ' + (d.warn || 0) + '</span>'
      + '<span style="background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:4px 10px;">البناء: ' + esc(d.build || '—') + '</span>'
      + '<span style="opacity:.7;padding:4px 0;">' + esc(d.at || '') + '</span></div>';
    var rows = checks.map(function (c) {
      var col = COL[c.state] || '#666';
      return '<div style="border:1px solid var(--border);border-right:4px solid ' + col + ';border-radius:8px;padding:8px 10px;margin-bottom:8px;background:var(--surface-2);">'
        + '<div style="display:flex;gap:8px;align-items:center;"><b>' + (ICO[c.state] || '•') + ' ' + esc(c.label) + '</b></div>'
        + '<div style="opacity:.9;">' + esc(c.detail) + '</div>'
        + (c.fix ? '<div style="opacity:.75;font-size:12px;">↳ ' + esc(c.fix) + '</div>' : '')
        + '</div>';
    }).join('');
    b.innerHTML = head + rows
      + '<div style="opacity:.65;font-size:11px;margin-top:6px;">الفحص اليومي بيبعت رسالة على تليجرام <b>بس لو فيه حاجة واقفة</b>. الفحص قراءة فقط — مش بيكتب أي حاجة على الشيت.</div>';
  }

  window.nfHealthRun = async function () {
    if (!isAdmin()) return;
    show();
    var b = $i('healthBody'); if (b) b.innerHTML = '<div style="padding:16px;text-align:center;opacity:.85;">⏳ بيفحص…</div>';
    var d = null;
    try { d = await call('systemHealthData', String(window.NF_BUILD || ''), (function () { try { return STATE.password; } catch (e) { return ''; } })()); }
    catch (e) { d = { __err: (e && e.message) || 'خطأ' }; }
    render(d);
    try { paintCache_(); } catch (e) {}
  };
  function paintCache_() {
    var box = $i('healthCache'); if (!box) return;
    var st = (typeof window.__nfCacheStats === 'function') ? window.__nfCacheStats() : [];
    var pref = null; try { pref = JSON.parse(localStorage.getItem('nf_pref') || 'null'); } catch (e) { pref = null; }
    var kb = 0; st.forEach(function (x) { kb += x.bytes; });
    var rows = st.slice(0, 8).map(function (x) {
      var mins = x.t ? Math.round((Date.now() - x.t) / 60000) : -1;
      var ago = mins < 0 ? 'مش معروف' : (mins < 1 ? 'دلوقتي' : (mins < 60 ? mins + ' دقيقة' : Math.round(mins / 60) + ' ساعة'));
      return '<div style="display:flex;justify-content:space-between;gap:6px;border-bottom:1px solid var(--border);padding:3px 0;"><span>' + esc(x.fn) + '</span><span style="opacity:.8;">' + ago + ' · ' + Math.round(x.bytes / 1024) + ' ك</span></div>';
    }).join('');
    box.innerHTML = '<div style="background:var(--surface-2);padding:8px;border-radius:8px;">'
      + '<div style="font-weight:800;margin-bottom:4px;">💾 البيانات المحفوظة (' + st.length + ' مجموعة · ' + Math.round(kb / 1024) + ' ك)</div>'
      + (rows || '<div style="opacity:.85;">مفيش حاجة محفوظة لسه — افتح التطبيق والنت شغال مرة.</div>')
      + '<div style="opacity:.8;margin-top:6px;">آخر تحميل مسبق: ' + (pref && pref.at ? new Date(pref.at).toLocaleString('ar-EG') : 'لسه ماحصلش') + '</div>'
      + (pref && pref.map ? '<div style="opacity:.8;">ناقص: ' + (Object.keys(pref.map).filter(function (k) { return !pref.map[k]; }).join('، ') || 'مفيش') + '</div>' : '')
      + '</div>';
  }
  window.nfHealthOpen = function () { if (!isAdmin()) return; show(); window.nfHealthRun(); };

  /* بند القائمة — للإدارة بس */
  function nav() {
    try {
      var navEl = $i('mainNav'); if (!navEl) return;
      var b = $i('navHealth');
      if (!b) {
        b = document.createElement('button');
        b.id = 'navHealth'; b.className = 'nav-btn'; b.textContent = '🩺 صحة النظام';
        b.onclick = function () { try { navEl.classList.remove('open'); } catch (e) {} window.nfHealthOpen(); };
        var a2 = $i('navAtt2');
        if (a2 && a2.nextSibling) navEl.insertBefore(b, a2.nextSibling); else navEl.appendChild(b);
      }
      b.style.display = isAdmin() ? '' : 'none';
    } catch (e) {}
  }
  setInterval(nav, 5000); nav();
  try { ensurePage(); } catch (e) {}
})();

/* ===== نافع ١٢ — 150: منع تعليق شاشة البيع بلودر + شيل زر «إغلاق الرسالة» من البيع =====
   إضافة فقط: اللودر بعد الدخول كان بيرجع يظهر مع أي تحميل في الخلفية ويفضل فوق الشاشة.
   دلوقتي: بعد ما نقطة البيع تجهز، أي تحميل في الخلفية بيقفل نفسه أوتوماتيك في أقل من ثانية،
   والزر اليدوي مش بيظهر على شاشة البيع خالص. */
(function () {
  'use strict';
  if (window.__nfLoader150) return; window.__nfLoader150 = 1;

  /* الأنواع اللي مسموح لها تغطي الشاشة فعلاً (عمليات المستخدم نفسه) */
  var BLOCK = /الدخول|فتح المحل|قفل اليومية|الأرشيف|النقل والتحقق|حساب ما سيتم|استرجاع|نسخة احتياطية|جاري الحفظ|جاري التسجيل|بيع/;

  var _show = window.showLoader, _hide = window.hideLoader;
  if (typeof _show === 'function') {
    window.showLoader = function (t) {
      var msg = String(t == null ? '' : t);
      var r;
      try { r = _show.apply(this, arguments); } catch (e) { return; }
      if (window.__nfPosReady && !BLOCK.test(msg)) {
        /* تحميل في الخلفية بعد ما الشاشة جهزت — ميغطيش الشاشة أكتر من لمحة */
        setTimeout(function () {
          try {
            var l = document.getElementById('loader');
            if (l && !BLOCK.test(String((document.getElementById('loaderText') || {}).innerText || ''))) l.style.display = 'none';
            document.body.classList.remove('saving');
          } catch (e) {}
        }, 900);
      }
      return r;
    };
  }
  if (typeof _hide === 'function') window.hideLoader = function () { return _hide.apply(this, arguments); };

  /* علامة «نقطة البيع جاهزة» = شاشة الدخول اختفت */
  function ready() {
    try {
      var ls = document.getElementById('loginScreen');
      if (!ls) return;
      var vis = ls.style.display !== 'none' && getComputedStyle(ls).display !== 'none';
      if (!vis && !window.__nfPosReady) {
        window.__nfPosReady = 1;
        document.body.classList.add('pos-ready');
        /* اقفل أي لودر عالق من مرحلة الدخول */
        try {
          var l = document.getElementById('loader');
          var txt = String((document.getElementById('loaderText') || {}).innerText || '');
          if (l && !BLOCK.test(txt)) l.style.display = 'none';
        } catch (e) {}
      }
    } catch (e) {}
  }
  setInterval(ready, 400); ready();

  /* زر «✕ إغلاق الرسالة» ميظهرش على شاشة البيع */
  try {
    var st = document.createElement('style');
    st.textContent = 'body.pos-ready #nfLoaderClose{display:none !important;}';
    document.head.appendChild(st);
  } catch (e) {}

  /* شبكة أمان: لو اللودر فضل ظاهر أكتر من ٧ ثواني ونقطة البيع جاهزة → يتقفل */
  setInterval(function () {
    try {
      if (!window.__nfPosReady) return;
      var l = document.getElementById('loader');
      if (!l || getComputedStyle(l).display === 'none') return;
      var txt = String((document.getElementById('loaderText') || {}).innerText || '');
      if (BLOCK.test(txt)) return;
      l.style.display = 'none'; document.body.classList.remove('saving');
    } catch (e) {}
  }, 2500);
})();

/* ===== نافع ١٢ — 150: فتح سريع من الكاش (أول رسم فورًا بدون انتظار السيرفر) =====
   لو فيه جلسة محفوظة وبيانات مخزّنة، الشاشة ترسم على طول من الكاش،
   والسيرفر يزامن في الخلفية. البيع مقفول بشريط واضح لحد ما التحقق يخلص. */
(function () {
  'use strict';
  if (window.__nfFast150) return; window.__nfFast150 = 1;
  function $(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function cache(k) { try { var r = JSON.parse(localStorage.getItem('nf_c_' + k) || 'null'); return r ? r.v : null; } catch (e) { return null; } }

  var BANNER = 'nfFastBanner';
  /* 156: شريط رفيع في أعلى الصفحة وبيزحّ الصفحة تحته — مش overlay. سطر واحد + مؤشر رفيع. */
  function barCss() {
    if (document.getElementById('nfBarCss')) return;
    var st = document.createElement('style'); st.id = 'nfBarCss';
    st.textContent = '#nfFastBanner{position:sticky;top:0;z-index:99991;display:flex;align-items:center;justify-content:center;gap:8px;height:24px;padding:0 8px;font-size:11px;font-weight:600;color:#fff;background:#b45309;overflow:hidden;transition:height .2s ease,opacity .2s ease;}' +
      '#nfFastBanner .nf-b-l{position:relative;flex:0 0 54px;height:2px;border-radius:2px;background:rgba(255,255,255,.28);overflow:hidden;}' +
      '#nfFastBanner .nf-b-l i{position:absolute;top:0;left:0;height:2px;width:22px;border-radius:2px;background:#fff;animation:nfB 1.1s linear infinite;}' +
      '@keyframes nfB{0%{transform:translateX(-24px)}100%{transform:translateX(54px)}}' +
      'body.authbar-on header{top:24px;transition:top .2s ease}' +
      'body.authbar-on #offBar{top:24px}';
    document.head.appendChild(st);
  }
  function barEl() {
    var b = $(BANNER);
    if (b) return b;
    if (!document.body) return null;
    barCss();
    b = document.createElement('div'); b.id = BANNER; b.setAttribute('role', 'status');
    b.innerHTML = '<span class="nf-b-t"></span><span class="nf-b-l"><i></i></span>';
    document.body.insertBefore(b, document.body.firstChild);
    document.body.classList.add('authbar-on');
    return b;
  }
  var _lastTouch = 0;
  try {
    ['touchstart', 'mousedown', 'keydown', 'wheel'].forEach(function (ev) {
      document.addEventListener(ev, function () { _lastTouch = Date.now(); }, { passive: true });
    });
  } catch (e) {}
  function barHideWhenIdle() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      var b = $(BANNER); if (!b) { clearInterval(t); return; }
      var mb = $('modalBackdrop');
      var modalOpen = !!(mb && mb.style && mb.style.display && mb.style.display !== 'none');
      var busy = (Date.now() - _lastTouch) < 1600;
      if (modalOpen || busy) { if (tries > 120) clearInterval(t); return; }
      clearInterval(t);
      b.style.height = '0px'; b.style.opacity = '0';
      try { document.body.classList.remove('authbar-on'); } catch (e) {}
      setTimeout(function () { try { b.parentNode && b.parentNode.removeChild(b); } catch (e) {} }, 260);
    }, 400);
  }
  function banner(txt, ok, fail) {
    var b = barEl(); if (!b) return;
    b.style.background = fail ? '#b91c1c' : (ok ? '#15803d' : '#b45309');
    var t = b.querySelector('.nf-b-t'); if (t) t.textContent = txt;
    var l = b.querySelector('.nf-b-l'); if (l) l.style.display = fail ? 'none' : '';
    if (ok) { barHideWhenIdle(); }
  }

  /* 163: الشريط الأحمر كان بيفضل ظاهر بعد الدخول — لازم يتشال أول ما الجلسة تتأكد */
  window.nfBar = banner;
  function fastOpen() {
    if (window.__nfFastOpened) return;
    var snap = null;
    try { snap = JSON.parse(localStorage.getItem('nf_auth_snap') || 'null'); } catch (e) { snap = null; }
    if (!snap || !snap.u) return;
    var prods = cache('products');
    if (!Array.isArray(prods) || !prods.length) return;   /* مفيش كاش كفاية — نسيب شاشة الدخول زي ما هي */
    window.__nfFastOpened = 1;
    try {
      var ls = $('loginScreen'); if (ls) ls.style.display = 'none';
      if (window.STATE) {
        STATE.user = snap.u;
        STATE.isMaster = !!snap.master;
        if (!(STATE.products || []).length) STATE.products = prods.map(function (p) { return Object.assign({}, p); });
        var cs = cache('settings'); if (cs && (!STATE.settings || !Object.keys(STATE.settings).length)) STATE.settings = cs;
        var cu = cache('customers'); if (Array.isArray(cu) && cu.length && !(STATE.customers || []).length) STATE.customers = cu;
      }
      try { if (typeof renderPosProducts === 'function') renderPosProducts(); } catch (e) {}
      try { if (typeof renderInventoryTable === 'function') renderInventoryTable(); } catch (e) {}
      try { if (typeof updateShiftBadge === 'function') updateShiftBadge(); } catch (e) {}
      try { var h = $('hdrUserInfo'); if (h && snap.u) h.innerText = snap.u + (snap.master ? ' (مدير)' : ''); } catch (e) {}
      var soft_ = String(window.NF_SELL_WHILE_AUTH || '0') === '1';
      window.__nfSoftAuth = soft_;
      banner(soft_ ? '⏳ بتحقق من الجلسة… البيع شغال من الكاش' : '⏳ بتحقق من الجلسة… البيع مقفول', false);
    } catch (e) {}
  }

  /* أول ما الصفحة تجهز */
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(fastOpen, 60);
  else document.addEventListener('DOMContentLoaded', function () { setTimeout(fastOpen, 60); });
  setTimeout(fastOpen, 400);

  /* 162: محاولة تأكيد في الخلفية — من غير ما نلمس البيع */
  function startRetry() {
    if (window.__nfRetryT) return;
    window.__nfRetryT = setInterval(function () {
      if (typeof window.nfReVerify !== 'function') return;
      window.nfReVerify().then(function (ok) {
        if (ok) { window.__nfSoft = 0; clearInterval(window.__nfRetryT); window.__nfRetryT = 0; }
      });
    }, 30000);
  }

  /* لما التحقق يخلص (شاشة الدخول تفضل مخفية بعد الدخول الحقيقي) */
  var t = setInterval(function () {
    if (!window.__nfFastOpened) { clearInterval(t); return; }
    var ls = $('loginScreen');
    var loggedIn = ls && getComputedStyle(ls).display === 'none';
    var hasPass = false;
    try { hasPass = !!(STATE && STATE.password); } catch (e) {}
    var ast = String(window.__nfAuth || '');
    var waited = Date.now() - (window.__nfFastAt || (window.__nfFastAt = Date.now()));
    /* 166: الجلسة اتأكدت — من STATE.password أو من تأكيد السيرفر نفسه */
    if ((hasPass || ast === 'ok') && ast !== 'auth') {
      if (window.__nfSoft) {
        banner('📴 أوفلاين — البيع شغال من الكاش، بنحاول نتأكد…', false);
        startRetry();
        return;
      }
      banner('✅ الجلسة اتأكدت', true);
      clearInterval(t);
      if (window.__nfRetryT) { clearInterval(window.__nfRetryT); window.__nfRetryT = 0; }
      return;
    }
    /* 166: الشريط الأحمر للرفض الصريح بس — مش للانتظار ولا للشبكة */
    if (ast === 'auth' || ast === 'none') {
      if (waited < 5000) return;
      try { if (ls) ls.style.display = 'flex'; } catch (e) {}
      banner('تعذر التحقق — سجّل دخول من جديد', false, true);
      clearInterval(t);
      return;
    }
    /* لسه بيتحقق (ast فاضي) أو الشبكة بايظة — مفيش قفل للبيع ومفيش شاشة دخول */
    if (waited > 6000) {
      if (waited > 20000) { banner('📴 مفيش تأكيد من السيرفر — البيع شغال من الكاش، بنحاول تاني…', false); startRetry(); }
      else banner('⏳ بتحقق من الجلسة… البيع شغال', false);
    }
  }, 700);
})();

/* ===== نافع ١٢ — تنبيه تلقائي على تليجرام لأي خطأ في التطبيق (بيتلمّ في بناء ١٥١) =====
   إضافة فقط: أي خطأ JS في الواجهة بيتبعت للسيرفر (appErrorReport) اللي بيحوّله تليجرام،
   ومعاه اسم الملف ورقم السطر والرسالة ورقم البناء والمستخدم. مفيش أي كتابة على الشيت. */
(function () {
  'use strict';
  if (window.__nfErrRep) return; window.__nfErrRep = 1;

  var BUF = [], LAST = {}, SENT = 0, WINDOW_AT = Date.now();

  function api(name) {
    var a = [].slice.call(arguments, 1);
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res({ __err: 'timeout' }); } }, 8000);
      function fin(v) { if (done) return; done = true; clearTimeout(t); res(v); }
      try {
        if (typeof runServerQuiet !== 'function') return fin({ __err: 'no-runner' });
        var pr = runServerQuiet.apply(null, [name].concat(a));
        if (pr && typeof pr.then === 'function') pr.then(fin, function () { fin({ __err: 'fail' }); });
        else fin(pr);
      } catch (e) { fin({ __err: 'throw' }); }
    });
  }

  function user() { try { return STATE.user || ''; } catch (e) { return ''; } }
  function build() { return String(window.NF_BUILD || ''); }

  function send(item) {
    /* حد أقصى ٥ أخطاء في الدقيقة، ونفس الخطأ مرة كل ٥ دقايق */
    var now = Date.now();
    if (now - WINDOW_AT > 60000) { WINDOW_AT = now; SENT = 0; }
    if (SENT >= 5) return;
    var k = item.msg + '|' + item.file + '|' + item.line;
    if (LAST[k] && now - LAST[k] < 300000) return;
    LAST[k] = now; SENT++;
    try {
      api('appErrorReport', {
        msg: item.msg, file: item.file, line: item.line, col: item.col,
        stack: item.stack, build: build(), user: user(), page: (location.hash || location.pathname || '')
      }, (function () { try { return STATE.password || ''; } catch (e) { return ''; } })());
    } catch (e) {}
  }

  function add(msg, file, line, col, stack) {
    try {
      var m = String(msg || '').slice(0, 300);
      if (!m) return;
      /* أخطاء الشبكة/السكربتات الخارجية مش مفيدة — بنسيبها */
      if (/Script error\.?$/i.test(m)) return;
      if (/Failed to fetch|NetworkError|Load failed|net::ERR/i.test(m)) return;
      /* 167: أحداث الأوفلاين مش أخطاء — تتسجل محليًا بس ومش تتبعت تليجرام */
      if (/أوفلاين|مفيش بيانات محفوظة|مفيش نت|OFFLINE_(NOCACHE|WRITE)/.test(m)) { try { console.info('[nf-offline]', m); } catch (x) {} return; }
      send({ msg: m, file: String(file || '').replace(/^.*\//, ''), line: line || '', col: col || '', stack: String(stack || '').slice(0, 600) });
    } catch (e) {}
  }

  window.addEventListener('error', function (e) {
    try {
      if (e && e.target && e.target.tagName && e.target.tagName !== 'SCRIPT' && !e.message) return; /* فشل تحميل صورة/سكربت */
      add(e && e.message, e && e.filename, e && e.lineno, e && e.colno, e && e.error && e.error.stack);
    } catch (x) {}
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    try {
      var r = e && e.reason;
      add((r && (r.message || r)) || 'Unhandled promise rejection', '', '', '', (r && r.stack) || '');
    } catch (x) {}
  });

  /* تقرير يدوي للاختبار: window.nfErrTest() */
  window.nfErrTest = function () { add('اختبار تنبيه الأخطاء من التطبيق', 'app2.js', '1', '1', ''); };
  /* ---- سجل العملاء والعملاء المهمين (قسم الإدارة) — قراءة فقط ---- */
  async function admLoadTopCustomers(sort, force) {
    const box = $('admTopBox'); if (!box) return;
    STATE._topSort = (sort === 'cnt' || sort === 'reg' || sort === 'amt') ? sort : (STATE._topSort || 'amt');
    [['amt', 'admTopAmt'], ['cnt', 'admTopCnt'], ['reg', 'admTopReg']].forEach(function (p) {
      const b = $(p[1]); if (!b) return; if (STATE._topSort === p[0]) b.classList.add('btn-gold'); else b.classList.remove('btn-gold');
    });
    box.innerHTML = '<div style="color:var(--muted);">جاري الحساب من السيرفر...</div>';
    const r = await runServer('getTopCustomersData', STATE._topSort, 12);
    if (!r || !r.success) { box.innerHTML = '<div style="color:var(--danger);">' + esc((r && r.message) || 'تعذر الحساب') + '</div>'; return; }
    if (!r.list || !r.list.length) { box.innerHTML = '<div style="color:var(--muted);">مفيش عملاء بفواتير لسه.</div>'; return; }
    const when = r.updatedAt ? new Date(r.updatedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '';
    box.innerHTML = '<div style="font-size:11px;color:var(--muted);margin-bottom:6px;">' + Number(r.customers || 0) + ' عميل بفواتير · محسوب ' + when + (r.partial ? ' · أعلى 300 عميل' : '') + ' · قراءة فقط</div>' +
      r.list.map(function (x, i) {
        return '<div style="display:flex;gap:8px;align-items:center;background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;cursor:pointer;" onclick="admCustOpen(\'' + jsAttr(x.phone) + '\')">' +
          '<b style="color:var(--gold);min-width:20px;">' + (i + 1) + '</b>' +
          '<div style="flex:1;"><div><b>' + esc(x.name) + '</b> · ' + esc(x.phone) + '</div><div style="font-size:11px;color:var(--muted);">' + esc(x.reason) + '</div></div>' +
          '<div style="text-align:left;font-size:11px;white-space:nowrap;"><div style="color:var(--gold);font-weight:700;">' + x.amount + ' ج</div><div style="color:var(--muted);">' + x.points + ' نقطة</div></div></div>';
      }).join('');
  }
  async function admCustOpen(q) {
    let v = String(q || ($('admCustQ') || {}).value || '').trim();
    if (!v) return toast('اكتب رقم أو اسم العميل', true);
    const dig = v.replace(/[^0-9]/g, '');
    if (dig.length >= 10) return openCustomer360(formatPhoneClient(dig), '');
    if (!STATE.customers || !STATE.customers.length) { const r0 = await runServer('getAllCustomers'); if (r0 && r0.success) STATE.customers = r0.customers || []; }
    const nq = v.toLowerCase();
    const hit = (STATE.customers || []).filter(function (c) { return String(c.name || '').toLowerCase().indexOf(nq) >= 0 || String(c.phone || '').indexOf(dig) >= 0; });
    if (!hit.length) return toast('مفيش عميل بالاسم/الرقم ده', true);
    if (hit.length > 1) return openModal('نتيجة البحث', hit.slice(0, 20).map(function (c) {
      return '<div style="background:var(--surface-2);padding:8px;border-radius:8px;margin-bottom:6px;cursor:pointer;" onclick="closeModal();admCustOpen(\'' + jsAttr(formatPhoneClient(c.phone)) + '\')"><b>' + esc(c.name) + '</b> · ' + esc(formatPhoneClient(c.phone)) + ' · ' + esc(c.points) + ' نقطة</div>';
    }).join(''));
    return openCustomer360(hit[0].phone, hit[0].name);
  }
  window.admLoadTopCustomers = admLoadTopCustomers;
  window.admCustOpen = admCustOpen;
  /* إصلاح: أزرار ملف العميل بتنادي أسماء من onclick في HTML، فلازم تكون على window */
  window.closeModal = closeModal;
  window.openCustomer360 = openCustomer360;
  /* 168: زرار «📁 ملف العميل» في شاشة البيع — يفتح ملف العميل وسجله على طول */
  window.nfCustFileOpen_ = function () {
    try {
      const ph = formatPhoneClient((($('posCustPhone') || {}).value || '').trim());
      const nm = ((($('posCustName') || {}).value) || '').trim();
      if (ph.replace(/\D/g, '').length < 10) return toast('اكتب رقم العميل الأول (١١ رقم)', true);
      openCustomer360(ph, nm, true);
    } catch (e) { toast('تعذر فتح ملف العميل', true); }
  };
  /* 171: حارس تطابق البناء — لو الصفحة جت من الشبكة والملفات من الكاش، امسح الكاش وحدّث مرة واحدة */
  window.NF_APP2_BUILD = '179';
  (function () {
    try {
      var pageB = String(window.NF_BUILD || ''), appB = String(window.NF_APP2_BUILD || '');
      if (!pageB || !appB || pageB === appB) return;
      var key = pageB + '>' + appB;
      try { if (sessionStorage.getItem('nf_skew') === key) return; sessionStorage.setItem('nf_skew', key); } catch (_) {}
      var go = function () { try { location.reload(); } catch (_) {} };
      try {
        if (window.caches && caches.keys) caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return String(k).indexOf('nafe-') === 0; }).map(function (k) { return caches.delete(k); })); }).then(go, go);
        else go();
      } catch (_) { go(); }
    } catch (_) {}
  })();
  window.openProfileInvoicePng = openProfileInvoicePng;
  window.refundFromProfile = refundFromProfile;

  /* ================= التقارير (للمدير فقط) — إضافة ================= */
  function repOv_() { return $('repPageOv'); }
  function repNum_(v) { return Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function repToday_() { const d = new Date(), p = x => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function repOpen_() {
    if (repOv_()) return;
    try { const lv = STATE.myPerms && STATE.myPerms['page.profits']; if (!STATE.isMaster && (!lv || lv === 'عرض فقط')) { toast('التقارير للمدير فقط', true); return; } } catch (_) {}
    const o = document.createElement('div');
    o.id = 'repPageOv';
    o.style.cssText = 'position:fixed;inset:0;z-index:9200;background:var(--bg,#0b1120);color:var(--text,#f8fafc);overflow:auto;';
    o.innerHTML =
      '<div style="position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:12px 12px;background:var(--surface,#111827);border-bottom:1px solid #334155;">' +
      '<button class="btn btn-sm" onclick="repClose_()" style="font-size:18px;line-height:1;">‹</button>' +
      '<div style="flex:1;"><div style="font-weight:800;font-size:17px;">التقارير</div><div style="font-size:11px;color:var(--muted);">أرباح الفترة · للمدير فقط</div></div>' +
      '<button class="btn btn-sm" onclick="repCsv_()">⬇️ CSV</button>' +
      '<button class="btn btn-sm btn-gold" onclick="repImg_()">🖼️ صورة</button>' +
      '</div>' +
      '<div style="padding:12px;">' +
      '<div id="repChips" style="display:flex;gap:8px;margin-bottom:10px;">' +
      '<button class="btn btn-sm" data-k="custom" onclick="repSet_(\'custom\')">مدة مخصصة</button>' +
      '<button class="btn btn-sm" data-k="day" onclick="repSet_(\'day\')">اليوم</button>' +
      '<button class="btn btn-sm" data-k="week" onclick="repSet_(\'week\')">الأسبوع</button>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-bottom:10px;">' +
      '<div style="flex:1;background:var(--surface,#111827);border:1px solid #334155;border-radius:12px;padding:8px 10px;"><div style="font-size:11px;color:var(--muted);">من</div><input type="date" id="repFrom" style="width:100%;background:transparent;border:0;color:inherit;font-size:14px;font-weight:700;" onchange="repLoad_()"></div>' +
      '<div style="flex:1;background:var(--surface,#111827);border:1px solid #334155;border-radius:12px;padding:8px 10px;"><div style="font-size:11px;color:var(--muted);">إلى</div><input type="date" id="repTo" style="width:100%;background:transparent;border:0;color:inherit;font-size:14px;font-weight:700;" onchange="repLoad_()"></div>' +
      '</div>' +
      '<div id="repBox" style="min-height:120px;"></div>' +
      '</div>';
    document.body.appendChild(o);
    try { history.pushState({ rep: 1 }, ''); window.addEventListener('popstate', repPop_); } catch (_) {}
    STATE.repKind = 'custom'; STATE.repLast = null;
    repSet_('custom', true);
  }
  function repPop_() { window.removeEventListener('popstate', repPop_); const o = repOv_(); if (o) o.remove(); }
  function repClose_() { const o = repOv_(); if (o) o.remove(); try { history.back(); } catch (_) {} }
  function repSet_(k, silent) {
    STATE.repKind = k;
    const f = $('repFrom'), t = $('repTo'), d = new Date();
    const p = x => String(x).padStart(2, '0');
    const fmt = x => x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
    if (k === 'day') { f.value = repToday_(); t.value = repToday_(); }
    else if (k === 'week') { const st = new Date(d.getTime() - ((d.getDay() + 1) % 7) * 86400000); f.value = fmt(st); t.value = repToday_(); }
    else if (!f.value) { f.value = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-01'; t.value = repToday_(); }
    document.querySelectorAll('#repChips button').forEach(b => { const on = b.getAttribute('data-k') === k; b.className = 'btn btn-sm' + (on ? ' btn-gold' : ''); });
    if (!silent) repLoad_();
  }
  async function repLoad_() {
    const f = $('repFrom').value, t = $('repTo').value || f; if (!f) return;
    const box = $('repBox'); box.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);">جاري الحساب...</div>';
    const r = await runServer('getReportsData', f, t, STATE.password);
    if (!r || !r.success) { box.innerHTML = '<div style="padding:16px;color:var(--danger);">' + esc((r && r.message) || 'تعذر الحساب') + '</div>'; return; }
    STATE.repLast = r; repRender_(r);
  }
  function repCard_(k, v, d, gold) {
    return '<div style="background:' + (gold ? 'linear-gradient(160deg,rgba(245,158,11,.18),rgba(245,158,11,.05))' : 'var(--surface,#111827)') + ';border:1px solid ' + (gold ? 'rgba(245,158,11,.5)' : '#334155') + ';border-radius:14px;padding:10px 12px;">' +
      '<div style="font-size:11px;color:var(--muted);">' + esc(k) + '</div>' +
      '<div style="font-size:20px;font-weight:800;margin-top:3px;' + (gold ? 'color:var(--gold);' : '') + '">' + v + '</div>' +
      (d ? '<div style="font-size:10px;color:var(--muted);margin-top:2px;">' + esc(d) + '</div>' : '') + '</div>';
  }
  function repRender_(r) {
    const T = r.totals, n = repNum_;
    let h = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
      repCard_('صافي المبيعات', n(T.sales - T.returns), n(T.sales) + ' − ' + n(T.returns) + ' مرتجع') +
      repCard_('صافي الربح', n(T.profitWithFixed), 'هامش ' + n(T.margin) + '%', true) +
      repCard_('الفواتير', n(T.invoices), n(T.items) + ' صنف') +
      repCard_('المرتجعات', n(T.returns), '') +
      repCard_('التكلفة', n(T.cost), T.noCostSales > 0 ? n(T.noCostSales) + ' بدون تكلفة' : 'كل الأصناف لها تكلفة') +
      repCard_('المصروفات', n(T.expenses + T.salaries), T.fixed > 0 ? 'ثابتة ' + n(T.fixed) : 'من غير الثابتة') +
      '</div>';
    if (r.days.length) {
      const mx = Math.max.apply(null, r.days.map(d => d.sales)) || 1;
      h += '<div style="margin-top:12px;background:var(--surface,#111827);border:1px solid #334155;border-radius:14px;padding:10px 12px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-bottom:8px;"><span>المبيعات اليومية</span><span>أعلى يوم ' + n(mx) + '</span></div>' +
        '<div style="display:flex;align-items:flex-end;gap:3px;height:70px;">' +
        r.days.map(d => '<div title="' + d.d + '" style="flex:1;height:' + Math.max(3, Math.round(d.sales / mx * 100)) + '%;background:linear-gradient(180deg,' + (d.sales === mx ? '#fbbf24,#f59e0b' : '#3b82f6,#1d4ed8') + ');border-radius:3px 3px 1px 1px;"></div>').join('') +
        '</div></div>';
      h += '<div style="margin-top:12px;font-size:13px;font-weight:800;margin-bottom:6px;">تفصيل الأيام</div><div style="background:var(--surface,#111827);border:1px solid #334155;border-radius:14px;overflow:hidden;">';
      h += r.days.slice().reverse().map(d => '<div onclick="repDay_(\'' + d.d + '\')" style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid rgba(51,65,85,.6);cursor:pointer;font-size:13px;">' +
        '<span style="color:var(--muted);font-size:12px;min-width:74px;">' + d.d.slice(5).replace('-', '/') + '</span>' +
        '<span style="flex:1;color:var(--muted);font-size:11.5px;text-align:left;padding:0 8px;">' + d.invoices + ' فاتورة · ربح ' + n(d.profit) + '</span>' +
        '<b style="font-size:13.5px;">' + n(d.sales) + '</b><span style="color:var(--muted);margin-inline-start:6px;">›</span></div>').join('');
      h += '</div>';
    } else h += '<div style="padding:16px;color:var(--muted);">مفيش حركة في المدة دي.</div>';
    if (r.topItems && r.topItems.length) {
      h += '<div style="margin-top:12px;font-size:13px;font-weight:800;margin-bottom:6px;">أعلى الأصناف ربحًا</div><div style="background:var(--surface,#111827);border:1px solid #334155;border-radius:14px;overflow:hidden;">' +
        r.topItems.slice(0, 6).map(i => '<div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid rgba(51,65,85,.55);font-size:12.5px;"><span>' + esc(i.n) + ' <span style="color:var(--muted);font-size:11px;">' + i.qty + ' قطعة</span></span><b style="color:var(--gold);">' + n(i.profit) + '</b></div>').join('') + '</div>';
    }
    if (T.noCostSales > 0) h += '<div style="margin-top:12px;background:rgba(245,158,11,.10);border:1px solid rgba(245,158,11,.4);border-radius:12px;padding:10px 12px;font-size:11.5px;line-height:1.6;color:#fde3ad;">تنبيه: ' + n(T.noCostSales) + ' ج من المبيعات أصنافها من غير تكلفة مسجلة، فالربح أعلى من الحقيقي.</div>';
    $('repBox').innerHTML = h;
  }
  async function repDay_(d) {
    const box = $('repBox'); box.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);">جاري التحميل...</div>';
    const r = await runServer('getReportDayData', d, STATE.password);
    if (!r || !r.success) { box.innerHTML = '<div style="padding:16px;color:var(--danger);">' + esc((r && r.message) || 'تعذر التحميل') + '</div>'; return; }
    const o = r.day, n = repNum_;
    let h = '<button class="btn btn-sm" onclick="repRender_(STATE.repLast)">› رجوع للفترة</button>' +
      '<div style="margin-top:10px;font-size:15px;font-weight:800;">تقرير ' + esc(String(d).slice(8, 10) + '/' + String(d).slice(5, 7) + '/' + String(d).slice(0, 4)) + '</div>' +
      '<div style="display:flex;margin-top:8px;background:var(--surface,#111827);border:1px solid #334155;border-radius:14px;overflow:hidden;">' +
      [['مبيعات', n(o.sales)], ['مرتجعات', n(o.returns)], ['تكلفة', n(o.cost)], ['مصروفات', n(o.expenses + o.salaries)], ['ربح', n(o.profit)]].map((x, i) =>
        '<div style="flex:1;padding:10px 4px;text-align:center;' + (i ? 'border-inline-start:1px solid rgba(51,65,85,.7);' : '') + '"><div style="font-size:10px;color:var(--muted);">' + x[0] + '</div><div style="font-size:16px;font-weight:800;' + (i === 4 ? 'color:var(--gold);' : '') + '">' + x[1] + '</div></div>').join('') +
      '</div>';
    if (r.items.length) {
      h += '<div style="margin-top:12px;font-size:13px;font-weight:800;margin-bottom:6px;">الأصناف المباعة (' + r.items.length + ')</div><div style="background:var(--surface,#111827);border:1px solid #334155;border-radius:14px;overflow:hidden;">' +
        r.items.map(i => '<div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid rgba(51,65,85,.55);font-size:12.5px;"><span>' + esc(i.n) + ' <span style="color:var(--muted);font-size:11px;">×' + i.qty + '</span></span><span><b>' + n(i.sales) + '</b> <span style="color:var(--muted);font-size:11px;">ربح ' + n(i.profit) + '</span></span></div>').join('') + '</div>';
    }
    if (r.invoices.length) {
      h += '<div style="margin-top:12px;font-size:13px;font-weight:800;margin-bottom:6px;">الفواتير (' + r.invoices.length + ')</div><div style="background:var(--surface,#111827);border:1px solid #334155;border-radius:14px;overflow:hidden;">' +
        r.invoices.map(v => '<div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid rgba(51,65,85,.55);font-size:12.5px;"><span>' + esc(v.id) + ' <span style="color:var(--muted);font-size:11px;">' + esc(v.cust || '') + '</span></span><span><b>' + n(v.amt) + '</b> <span style="font-size:10.5px;color:' + (String(v.st).indexOf('مرتجع') > -1 ? '#fca5a5' : '#6ee7b7') + ';">' + esc(v.st) + '</span></span></div>').join('') + '</div>';
    }
    box.innerHTML = h;
  }
  function repCsv_() {
    const r = STATE.repLast; if (!r) { toast('اعرض تقرير الأول', true); return; }
    const head = ['التاريخ', 'فواتير', 'أصناف', 'مبيعات', 'مرتجعات', 'صافي', 'تكلفة', 'مصروفات', 'ربح'];
    const rows = [head].concat(r.days.map(d => [d.d, d.invoices, d.items, d.sales, d.returns, d.net, d.cost - d.costBack, d.expenses + d.salaries, d.profit]));
    rows.push(['الإجمالي', r.totals.invoices, r.totals.items, r.totals.sales, r.totals.returns, r.totals.net, r.totals.cost - r.totals.costBack, r.totals.expenses + r.totals.salaries, r.totals.profit]);
    const csv = '\ufeff' + rows.map(x => x.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = 'تقرير-' + r.from + '-' + r.to + '.csv'; a.click();
  }
  function repImg_() {
    const r = STATE.repLast; if (!r) { toast('اعرض تقرير الأول', true); return; }
    const T = r.totals, n = repNum_, W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b1220'); g.addColorStop(1, '#13233a');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = '#f8fafc';
    x.font = 'bold 58px "Noto Sans Arabic UI",sans-serif'; x.fillText('تقرير الأرباح', W - 60, 110);
    x.font = '30px "Noto Sans Arabic UI",sans-serif'; x.fillStyle = '#94a3b8'; x.fillText(r.from + ' ← ' + r.to, W - 60, 165);
    const cards = [['صافي المبيعات', n(T.sales - T.returns)], ['صافي الربح', n(T.profitWithFixed)], ['الفواتير', n(T.invoices)], ['المرتجعات', n(T.returns)], ['التكلفة', n(T.cost - T.costBack)], ['المصروفات', n(T.expenses + T.salaries)]];
    cards.forEach((c, i) => {
      const col = i % 2, row = Math.floor(i / 2), cw = (W - 150) / 2, cx = W - 60 - col * (cw + 30) - cw, cy = 230 + row * 190;
      x.fillStyle = i === 1 ? 'rgba(245,158,11,.16)' : 'rgba(255,255,255,.06)'; x.fillRect(cx, cy, cw, 160);
      x.strokeStyle = i === 1 ? 'rgba(245,158,11,.55)' : 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.strokeRect(cx, cy, cw, 160);
      x.fillStyle = '#94a3b8'; x.font = '28px "Noto Sans Arabic UI",sans-serif'; x.fillText(c[0], cx + cw - 24, cy + 50);
      x.fillStyle = i === 1 ? '#f2cf72' : '#f8fafc'; x.font = 'bold 60px "Noto Sans Arabic UI",sans-serif'; x.fillText(c[1], cx + cw - 24, cy + 122);
    });
    x.fillStyle = '#94a3b8'; x.font = '26px "Noto Sans Arabic UI",sans-serif';
    x.fillText('نافع 12 · الأرقام من الشيت مباشرة', W - 60, H - 110);
    if (T.noCostSales > 0) { x.fillStyle = '#ffd9d2'; x.font = '24px "Noto Sans Arabic UI",sans-serif'; x.fillText('تنبيه: ' + n(T.noCostSales) + ' ج مبيعات من غير تكلفة مسجلة', W - 60, H - 60); }
    cv.toBlob(b => {
      const f = new File([b], 'تقرير-' + r.from + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: 'تقرير الأرباح' }).catch(() => {}); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'تقرير-' + r.from + '.png'; a.click(); }
    }, 'image/png');
  }

  window.repOpen_ = repOpen_; window.repClose_ = repClose_; window.repSet_ = repSet_; window.repLoad_ = repLoad_; window.repDay_ = repDay_; window.repCsv_ = repCsv_; window.repImg_ = repImg_; window.repRender_ = repRender_;
})();


/* ===== ربط المنتجات: نظامين — نفس المنتج / نفس التكلفة (2027-01-01) ===== */
function openProdLink(mode) {
  STATE.plMode = mode === 'C' ? 'C' : 'I'; STATE.plSel = [];
  openModal('🔗 ربط المنتجات', `<div style="display:flex;gap:6px;margin-bottom:6px;">
      <button class="btn btn-sm" id="plTabI" onclick="plMode('I')">① نفس المنتج</button>
      <button class="btn btn-sm" id="plTabC" onclick="plMode('C')">② نفس التكلفة بس</button></div>
    <div id="plHint" style="font-size:12px;opacity:.85;margin-bottom:6px;"></div>
    <input type="text" id="plQ" placeholder="ابحث بالاسم أو الكود..." oninput="plFilter()" style="width:100%;margin-bottom:6px;">
    <div id="plList" style="max-height:32vh;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:4px;"></div>
    <div id="plSel" style="font-size:13px;margin:8px 0;"></div>
    <div id="plPrev" style="font-size:12px;opacity:.9;margin:6px 0;line-height:1.7;"></div>
    <div id="plCostRow" class="form-row" style="display:none;"><label>التكلفة اللي هتتنسخ على المجموعة (سعر الجملة)</label><input type="number" id="plCost" min="0" placeholder="سعر الشراء للوحدة"></div>
    <button class="btn btn-gold w-100" id="plGo" onclick="plGo()">🔗 ربط المحدد</button>
    <h4 style="margin-top:14px;">المجموعات المربوطة</h4><div id="plGroups" style="font-size:13px;">جاري التحميل...</div>`);
  plMode(STATE.plMode);
}
function plMode(m) {
  STATE.plMode = m === 'C' ? 'C' : 'I'; STATE.plSel = [];
  const I = STATE.plMode === 'I';
  const ti = $('plTabI'), tc = $('plTabC');
  if (ti) ti.className = 'btn btn-sm' + (I ? ' btn-gold' : '');
  if (tc) tc.className = 'btn btn-sm' + (I ? '' : ' btn-gold');
  const h = $('plHint');
  if (h) h.innerHTML = I
    ? 'الأصناف اللي هي نفس المنتج: أول صنف بتعلّمه هو الأساسي (اسمه وكوده هما اللي يفضلوا)، وأسماء الباقي تتحول لوصف على المنتج، والكمية تتجمع عليه. مفيش حذف — كله ينفك ويرجع زي ما كان.'
    : 'أصناف مختلفة بنفس سعر الجملة (زي كبل الشحن بأنواعه): التكلفة تتنسخ عليهم كلهم، ولو التكلفة اتغيرت في واحد التطبيق يطلب تأكيد قبل ما يغير الباقي. الأسماء والكود والكمية زي ما هي.';
  const cr = $('plCostRow'); if (cr) cr.style.display = I ? 'none' : 'flex';
  plList_(); plSel_(); plGroups();
}
function plList_() {
  const box = $('plList'); if (!box) return;
  const P = (STATE.products || []).filter(p => !(p.mergedInto) && String(p.code || '').trim());
  if (!P.length) { box.innerHTML = '<div style="padding:8px;opacity:.7;">مفيش منتجات</div>'; return; }
  box.innerHTML = P.slice(0, 600).map(p => {
    const n = srchNrm_([p.name, p.code, p.category, p.kw, p.models, p.serial, p.desc].join(' '));
    return `<label class="pli" data-n="${esc(n)}" style="display:block;padding:6px 4px;font-size:13px;border-bottom:1px solid #1f2937;cursor:pointer;"><input type="checkbox" style="float:right;margin:4px 0 0 8px;" value="${esc(p.code)}" onchange="plTick(this)"><div style="overflow-wrap:anywhere;"><b style="font-weight:600;">${esc(p.name)}</b> <small style="opacity:.6;">#${esc(p.code)}</small></div><div style="font-size:11px;opacity:.7;margin-top:2px;clear:none;">شراء ${p.buyPrice || 0} · متاح ${p.stock || 0}${p.desc ? ' · ' + esc(p.desc) : ''}</div></label>`;
  }).join('');
  plFilter();
}
function plFilter() { const q = (($('plQ') || {}).value || '').trim().toLowerCase(); document.querySelectorAll('#plList .pli').forEach(e => { e.style.display = !q || (e.dataset.n || '').indexOf(q) >= 0 ? 'flex' : 'none'; }); }
function plTick(el) {
  const c = String(el.value), s = STATE.plSel || (STATE.plSel = []);
  const i = s.indexOf(c); if (el.checked && i < 0) s.push(c); else if (!el.checked && i >= 0) s.splice(i, 1);
  plSel_();
}
function plSel_() {
  const s = STATE.plSel || [], box = $('plSel'); if (!box) return;
  if (!s.length) { box.innerHTML = '<span style="opacity:.7;">علّم صنفين على الأقل — أول واحد تعلّمه يبقى الأساسي.</span>'; const cr = $('plCost'); if (cr) cr.value = ''; const pv = $('plPrev'); if (pv) pv.innerText = ''; return; }
  const nm = c => { const p = (STATE.products || []).find(x => x.code === c); return p ? p.name : c; };
  box.innerHTML = s.map((c, i) => `<span style="display:inline-block;background:${i === 0 ? '#b8860b' : '#1f2937'};color:${i === 0 ? '#111' : '#fff'};border-radius:12px;padding:2px 8px;margin:2px;">${i === 0 ? '★ الأساسي: ' : (i + 1) + ') '}${esc(nm(c))} <a href="javascript:void(0)" onclick="plDrop('${esc(c)}')" style="color:${i === 0 ? '#111' : '#f87171'};font-weight:700;">×</a></span>`).join(' ');
  if (STATE.plMode === 'C') { const p0 = (STATE.products || []).find(x => x.code === s[0]), cr = $('plCost'); if (cr && !cr.value && p0) cr.value = Number(p0.buyPrice) > 0 ? p0.buyPrice : ''; }
  plPreview();
}
function plDrop(c) { STATE.plSel = (STATE.plSel || []).filter(x => x !== c); document.querySelectorAll('#plList .pli input').forEach(i => { if (i.value === c) i.checked = false; }); plSel_(); }
async function plPreview() {
  const s = STATE.plSel || [], pv = $('plPrev'); if (!pv) return;
  if (s.length < 2) { pv.innerText = ''; return; }
  pv.innerText = 'جاري الفحص...';
  const r = await runServerQuiet('prodLinkPreviewData', s, STATE.plMode);
  if (!r || !r.success) { pv.innerText = (r && r.message) || 'تعذر الفحص'; return; }
  if (STATE.plMode === 'I') pv.innerHTML = '<b>هيتعمل منتج واحد:</b> ' + esc(r.primary.name) + ' <small style="opacity:.7;">(كود ' + esc(r.primary.code) + ')</small><br>'
    + '<b>الكمية بعد الربط:</b> ' + (Number(r.after.qty) || 0) + (Number(r.after.wh) ? ' + مستودع ' + r.after.wh : '') + '<br>'
    + '<b>الوصف:</b> ' + esc(r.after.desc || '-') + '<br>'
    + '<b>بيدخل معاه (' + r.members.length + '):</b> ' + r.members.map(m => esc(m.name) + ' <small style="opacity:.7;">[متاح ' + (Number(m.qty) || 0) + ']</small>').join(' ، ');
  else pv.innerHTML = '<b>التكلفة هتتنسخ على ' + (r.members.length + 1) + ' أصناف:</b> ' + [r.primary].concat(r.members).map(m => esc(m.name) + ' <small style="opacity:.7;">(' + (Number(m.cost) || 0) + ')</small>').join(' ، ');
}
async function plGo() {
  const s = STATE.plSel || [];
  if (s.length < 2) return toast('علّم صنفين على الأقل', true);
  const I = STATE.plMode === 'I';
  const cost = I ? '' : (($('plCost') || {}).value || '');
  if (!I && !(Number(cost) >= 0 && String(cost) !== '')) return toast('اكتب التكلفة', true);
  showLoader('جاري الربط...');
  const r = await runServer(I ? 'prodLinkMergeData' : 'prodLinkCostData', ...(I ? [s] : [s, Number(cost)]));
  hideLoader();
  if (!r || !r.success) return toast((r && r.message) || 'تعذر الربط', true);
  toast(r.message); STATE.plSel = [];
  try { await loadProducts(); } catch (e) {}
  plList_(); plSel_(); plGroups();
}
async function plGroups() {
  const box = $('plGroups'); if (!box) return;
  const r = await runServerQuiet('prodLinkGroupsData');
  if (!r || !r.success) { box.innerHTML = esc((r && r.message) || 'تعذر التحميل'); return; }
  if (!r.groups.length) { box.innerHTML = '<div style="opacity:.7;">مفيش أصناف مربوطة</div>'; return; }
  box.innerHTML = r.groups.map(g => `<div style="border-bottom:1px solid #1f2937;padding:6px 0;">
      <b>${g.type === 'I' ? '① نفس المنتج' : '② نفس التكلفة'}</b> — ${esc(g.name)} <small style="opacity:.6;">#${esc(g.primary)}</small>
      <div style="font-size:12px;opacity:.85;">تكلفة ${g.cost === null ? '—' : g.cost} · متاح ${g.qty} · ${g.members.map(m => esc(m.name) + (m.code === g.primary ? ' ★' : '')).join(' ، ')}</div>
      <button class="btn btn-sm" onclick="plUnlink('${esc(g.id)}')">فك الربط</button></div>`).join('');
}
async function plUnlink(gid) {
  if (!confirm('فك الربط؟ كل صنف يرجع بكميته وتكلفته واسمه زي ما كان، والكمية اللي اتجمعت على الأساسي ترجع لأصحابها.')) return;
  showLoader('جاري فك الربط...'); const r = await runServer('prodLinkUnlinkData', gid); hideLoader();
  toast((r && r.message) || 'تعذر فك الربط', !(r && r.success));
  if (r && r.success) { try { await loadProducts(); } catch (e) {} plList_(); plSel_(); plGroups(); }
}
