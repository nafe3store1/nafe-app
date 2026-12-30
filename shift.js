(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = Number(String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); return isFinite(n) ? n : NaN; };
  const r2 = n => Math.round(n * 100) / 100;
  const mo = (title, html) => { const m = document.createElement('div'); m.className = 'mo'; m.innerHTML = '<div class="mb"><div class="ch"><span class="ct">' + title + '</span><button class="btn sec sm" data-x="1">✕</button></div>' + html + '</div>'; document.body.appendChild(m); m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-x]')) m.remove(); }); return m; };
  const pill = document.getElementById('shiftP');
  if (!pill) return;
  pill.style.cursor = 'pointer';
  pill.title = 'فتح / قفل اليومية';
  const refreshBadge = () => { try { window.shiftBadge ? window.shiftBadge() : shiftBadge(); } catch (e) {} };
  async function status() {
    const r = await call('getShiftStatus', []);
    if (r && r.success) { S.shift = Object.assign({}, S.shift || {}, r); refreshBadge(); }
    return r;
  }
  function render(m, st) {
    const body = m.querySelector('.mb');
    const drawer = Number(st.drawerCash || 0);
    if (!st.isOpen) {
      body.innerHTML = '<div class="ch"><span class="ct">🟢 فتح المحل وبدء اليومية</span><button class="btn sec sm" data-x="1">✕</button></div>' +
        '<label class="lb">الرصيد المرحل بالدرج</label><input value="' + drawer + ' ج.م" disabled>' +
        '<label class="lb">المبلغ المعدود فعلياً (اختياري، اتركه فارغاً للمطابقة التلقائية)</label><input id="shOC" inputmode="decimal" placeholder="اتركه فارغاً للمطابقة">' +
        '<div id="shOD" style="margin:6px 0;font-size:13px"></div><div id="shMsg" class="mu" style="margin-bottom:6px"></div>' +
        '<button class="btn" id="shOpen" style="width:100%;background:#16a34a">فتح المحل الآن</button>';
      const oc = body.querySelector('#shOC'), od = body.querySelector('#shOD');
      oc.oninput = () => { if (oc.value.trim() === '') { od.textContent = ''; return; } const d = r2(num(oc.value) - drawer); if (isNaN(d)) { od.textContent = ''; return; } od.style.color = Math.abs(d) < 0.05 ? '#16a34a' : '#dc2626'; od.textContent = Math.abs(d) < 0.05 ? 'مطابق للرصيد ✅' : 'الفرق: ' + (d > 0 ? '+' : '') + d + ' ج.م'; };
      body.querySelector('#shOpen').onclick = async function () {
        const b = this, msg = body.querySelector('#shMsg'); const v = oc.value.trim();
        if (v !== '' && isNaN(num(v))) { msg.textContent = 'اكتب رقم صحيح'; return; }
        b.disabled = true; msg.textContent = 'جاري الفتح...';
        try {
          const r = await call('openNewShift', [S.name || 'المدير العام', v === '' ? '' : String(num(v))]);
          if (r && r.success) { S.shift = Object.assign({}, S.shift || {}, r.shiftData || {}, { isOpen: true }); refreshBadge(); toast(r.message || 'تم فتح المحل'); m.remove(); return; }
          msg.textContent = (r && r.message) || 'فشل الفتح'; b.disabled = false;
        } catch (e) {
          msg.textContent = 'الاتصال قطع، بنراجع الحالة...';
          try { const s2 = await status(); if (s2 && s2.success && s2.isOpen) { toast('المحل اتفتح'); m.remove(); return; } msg.textContent = 'مفتحش. اتأكد من النت وجرب تاني.'; } catch (e2) { msg.textContent = 'مش قادر أتأكد، افحص من الزر لما النت يرجع قبل ما تعيد.'; }
          b.disabled = false;
        }
      };
    } else {
      body.innerHTML = '<div class="ch"><span class="ct">🔒 قفل المحل وتصفية اليومية</span><button class="btn sec sm" data-x="1">✕</button></div>' +
        '<div class="mu" style="margin-bottom:6px">فاتح اليومية: ' + esc(st.cashier || '') + (st.startTime ? ' • من ' + esc(st.startTime) : '') + (st.shiftDate ? ' • ' + esc(st.shiftDate) : '') + '</div>' +
        '<label class="lb">الرصيد المتوقع بالدرج</label><input value="' + drawer + ' ج.م" disabled>' +
        '<label class="lb">المبلغ المعدود فعلياً عند الإغلاق</label><input id="shCC" inputmode="decimal" value="' + drawer + '">' +
        '<div id="shCD" style="margin:6px 0;font-size:13px"></div>' +
        '<label class="lb">ملاحظات الإغلاق / سبب الفرق (إجباري لو فيه فرق)</label><input id="shCN" placeholder="سبب الفرق إن وجد">' +
        '<div id="shMsg" class="mu" style="margin:6px 0"></div>' +
        '<button class="btn" id="shClose" style="width:100%;background:#dc2626">تأكيد قفل اليومية والنسخ الاحتياطي</button>';
      const cc = body.querySelector('#shCC'), cd = body.querySelector('#shCD'), cn = body.querySelector('#shCN');
      const upd = () => { const v = cc.value.trim(); const d = r2((v === '' ? drawer : num(v)) - drawer); if (isNaN(d)) { cd.textContent = ''; return d; } cd.style.color = Math.abs(d) < 0.05 ? '#16a34a' : '#dc2626'; cd.textContent = Math.abs(d) < 0.05 ? 'مطابق للمتوقع ✅' : 'الفرق: ' + (d > 0 ? '+' : '') + d + ' ج.م (' + (d > 0 ? 'زيادة' : 'عجز') + ') - لازم تكتب السبب'; return d; };
      cc.oninput = upd; upd();
      body.querySelector('#shClose').onclick = async function () {
        const b = this, msg = body.querySelector('#shMsg'); const v = cc.value.trim();
        if (v !== '' && isNaN(num(v))) { msg.textContent = 'اكتب رقم صحيح'; return; }
        const d = upd();
        if (Math.abs(d) > 0.05 && !cn.value.trim()) { msg.textContent = 'اكتب سبب الفرق في الملاحظات الأول'; return; }
        if (!confirm('تأكيد قفل اليومية؟ بعد القفل لازم تفتح المحل من جديد للبيع.')) return;
        b.disabled = true; msg.textContent = 'جاري القفل...';
        try {
          const r = await call('closeCurrentShift', [v === '' ? '' : String(num(v)), S.name || 'المدير العام', cn.value.trim()]);
          if (r && r.success) { S.shift = Object.assign({}, S.shift || {}, { isOpen: false }); refreshBadge(); toast(r.message || 'تم القفل'); body.innerHTML = '<div class="ch"><span class="ct">🔒 تم القفل</span><button class="btn sec sm" data-x="1">✕</button></div><div style="line-height:1.8">' + esc(r.message || '') + '<br>المتوقع: ' + esc(r.expectedCash) + ' ج • المعدود: ' + esc(r.countedCash) + ' ج' + (r.closeDiff ? ' • الفرق: ' + esc(r.closeDiff) + ' ج' : '') + '</div>'; try { if (window.SL) SL.loaded = false; } catch (e) {} return; }
          msg.textContent = (r && r.message) || 'فشل القفل'; b.disabled = false;
        } catch (e) {
          msg.textContent = 'الاتصال قطع، بنراجع الحالة...';
          try { const s2 = await status(); if (s2 && s2.success && !s2.isOpen) { toast('اليومية اتقفلت'); m.remove(); return; } msg.textContent = 'لسه مفتوحة. اتأكد من النت وجرب تاني.'; } catch (e2) { msg.textContent = 'مش قادر أتأكد، افحص من الزر لما النت يرجع قبل ما تعيد.'; }
          b.disabled = false;
        }
      };
    }
  }
  pill.onclick = async () => {
    if (!navigator.onLine) { toast('فتح وقفل اليومية محتاج نت'); return; }
    const m = mo('اليومية', '<div class="mu">جاري التحميل...</div>');
    try { const st = await status(); if (!st || !st.success) { m.querySelector('.mb').innerHTML += '<div class="mu">' + esc((st && st.message) || 'تعذر التحميل') + '</div>'; return; } render(m, st); } catch (e) { m.querySelector('.mb').innerHTML += '<div class="mu">تعذر الاتصال</div>'; }
  };
})();
