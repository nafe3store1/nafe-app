(function () {
  const QR = 'https://nafe3store1.github.io/QrNafe3/';
  const here = () => location.origin + location.pathname;
  const url = () => QR + '?return=' + encodeURIComponent(here());
  let ov = null;
  const closeOv = () => { if (ov) { ov.remove(); ov = null; } };
  const addByCode = async (code, name, ex) => {
    let ok = (S.products || []).some(x => String(x.code) === String(code));
    if (!ok) { try { await loadProducts(); } catch (e) {} ok = (S.products || []).some(x => String(x.code) === String(code)); }
    if (!ok && ex && Number(ex.qty) > 0) { S.products = (S.products || []).concat([{ code: String(code), name: name || String(code), category: ex.cat || 'عام', retailPrice: Number(ex.price) || 0, stock: Number(ex.qty) || 0 }]); ok = true; }
    if (ok) { addCart(String(code)); toast('اتضاف: ' + (name || code)); } else toast('الصنف اتسجل بس مش ظاهر في القائمة. حدّث القائمة', true);
  };
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.qrnafe !== 1 || !ov) return;
    const d = e.data;
    if (d.type === 'scanned' && d.code) {
      const c = String(d.code).trim(), lc = c.toLowerCase();
      const l = (S.products || []).find(x => String(x.code) === c || String(x.kw || '').trim().toLowerCase() === lc || (x.serial && String(x.serial).trim().toLowerCase() === lc));
      if (l) { closeOv(); addByCode(l.code, l.name); }
    } else if (d.type === 'close') closeOv();
    else if ((d.type === 'found' || d.type === 'registered') && d.item && d.item.code) { closeOv(); addByCode(d.item.code, d.item.name, d.type === 'registered' ? d.item : null).catch(err => toast('تعذر الإضافة: ' + (err && err.message || err), true)); }
  });
  const openOv = () => {
    if (ov) return;
    ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0b0b0b';
    const f = document.createElement('iframe'); f.setAttribute('allow', 'camera; microphone'); f.src = QR + '?embed=1'; f.style.cssText = 'width:100%;height:100%;border:0;background:#0b0b0b';
    ov.appendChild(f); document.body.appendChild(ov);
  };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#pScan'); if (b) { e.preventDefault(); e.stopImmediatePropagation(); openOv(); } }, true);
  const p = new URLSearchParams(location.search), code = (p.get('qr') || '').trim();
  if (!code) return;
  history.replaceState(null, '', here());
  const norm2 = x => String(x || '').trim();
  const wait = async () => { for (let i = 0; i < 80; i++) { if (S.token && S.products && S.products.length && !document.getElementById('appV').classList.contains('hide')) return true; await new Promise(r => setTimeout(r, 500)); } return false; };
  (async () => {
    await wait();
    let hit = null;
    try { const r = await api('products', { bc: code }); if (r && r.success && r.list && r.list.length) hit = r.list[0]; } catch (e) {}
    if (!hit) { const c = norm2(code).toLowerCase(); const l = (S.products || []).find(x => String(x.code) === code || String(x.kw || '').trim().toLowerCase() === c); if (l) hit = { code: l.code, name: l.name }; }
    if (hit && (S.products || []).some(x => String(x.code) === String(hit.code))) { addCart(String(hit.code)); toast('اتضاف: ' + (hit.name || hit.code)); return; }
    const m = document.createElement('div'); m.className = 'mo';
    m.innerHTML = '<div class="mb"><div class="ch"><span class="ct">غير مسجل</span><button class="btn sec sm" data-x="1">✕</button></div><div class="mu" style="word-break:break-all;margin-bottom:8px"></div><button class="btn" id="qrReg" style="width:100%">➕ تسجيل منتج في كيو آر</button></div>';
    m.querySelector('.mu').textContent = code; document.body.appendChild(m);
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-x]')) m.remove(); });
    m.querySelector('#qrReg').onclick = () => { location.href = QR + '?reg=' + encodeURIComponent(code) + '&return=' + encodeURIComponent(here()); };
  })();
})();
