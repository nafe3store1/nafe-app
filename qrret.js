(function () {
  const QR = 'https://nafe3store1.github.io/QrNafe3/';
  const here = () => location.origin + location.pathname;
  const url = () => QR + '?return=' + encodeURIComponent(here());
  const bw = document.querySelector('.bw');
  if (bw && !document.getElementById('pQr')) {
    const b = document.createElement('button'); b.className = 'btn sec'; b.id = 'pQr'; b.textContent = '📷 كيو آر نافع';
    b.onclick = () => { location.href = url(); };
    const sc = document.getElementById('pScan'); if (sc && sc.nextSibling) bw.insertBefore(b, sc.nextSibling); else bw.appendChild(b);
  }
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
