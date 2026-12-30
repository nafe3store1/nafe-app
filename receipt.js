(function () {
  function formatPhoneClient(p) {
    if (!p || p === '-') return '-';
    let s = String(p).replace(/^'/, '').trim().replace(/\s+/g, '');
    if (s.startsWith('+20')) s = '0' + s.slice(3);
    else if (s.startsWith('201') && s.length === 12) s = '0' + s.slice(2);
    else if (/^1[0125]\d{8}$/.test(s)) s = '0' + s;
    return s;
  }
  function wrapArabicText(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/), lines = []; let cur = '';
    for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width <= maxW) cur = t; else { if (cur) lines.push(cur); cur = w; } }
    if (cur) lines.push(cur); return lines;
  }
function buildReceiptCanvasElement(ov) {
  const inv = ov.inv, items = ov.items || []; if (!inv) return null;
  let nice = ov.nice || ''; const s = ov.s || {};
  const sPh = formatPhoneClient(s.storePhone || '01050805027'), cPh = formatPhoneClient(inv.customerPhone || '-'), vDays = Number(s.pointsValidityDays || 0);
  const W = 440, maxW = W - 48, tc = document.createElement('canvas').getContext('2d');
  tc.font = 'bold 13px Tahoma,Arial'; const niceL = nice ? wrapArabicText(tc, nice, maxW) : [];
  tc.font = '12px Tahoma,Arial'; const footL = wrapArabicText(tc, s.receiptFooter || 'شكراً لزيارتكم!', maxW), accL = inv.accountingNote ? wrapArabicText(tc, inv.accountingNote, maxW) : [];
  const hasPts = !inv.isGuestCustomer && cPh !== '-', hasGross = inv.grossTotal && Number(inv.grossTotal) > Number(inv.netPaid), hasDiff = inv.actualCashCollected !== undefined && Number(inv.actualCashCollected) !== Number(inv.netPaid);
  const exQr = s.receiptQrMode === 'custom' ? String(s.receiptExtraQr || '').trim() : '', H = 660 + (items.length * 38) + (hasGross ? 24 : 0) + (hasDiff ? 24 : 0) + (hasPts ? (vDays > 0 ? 54 : 34) : 0) + (accL.length * 20) + (niceL.length * 22) + (footL.length * 20);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); ctx.direction = 'rtl'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const dash = y => { ctx.save(); ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(W - 22, y); ctx.stroke(); ctx.restore(); };
  ctx.textAlign = 'center'; ctx.fillStyle = '#0f172a'; ctx.font = 'bold 24px Tahoma,Arial'; ctx.fillText(s.storeName || 'نافــع ستور - NAFE3.STORE', W / 2, 42);
  ctx.font = '14px Tahoma,Arial'; ctx.fillStyle = '#334155'; ctx.fillText(s.storeSubTitle || '', W / 2, 66); if (sPh && sPh !== '-') ctx.fillText(`هاتف: ${sPh}`, W / 2, 88);
  dash(104);
  ctx.textAlign = 'right'; ctx.fillStyle = '#0f172a'; ctx.font = 'bold 14px Tahoma,Arial'; ctx.fillText(`رقم الفاتورة: ${inv.invoiceId}`, W - 24, 128);
  ctx.font = '13px Tahoma,Arial'; ctx.fillText(`التاريخ: ${inv.dateFormatted}  |  ${inv.timeFormatted || ''}`, W - 24, 150);
  ctx.fillText(`العميل: ${inv.customerName} (${cPh})`, W - 24, 172); ctx.fillText(`الكاشير: ${inv.cashierName || ''}`, W - 24, 194);
  dash(210);
  ctx.font = 'bold 13px Tahoma,Arial'; ctx.textAlign = 'right'; ctx.fillText('الصنف', W - 24, 232); ctx.textAlign = 'center'; ctx.fillText('الكمية', 175, 232); ctx.textAlign = 'left'; ctx.fillText('السعر', 24, 232); dash(244);

  let y = 270;
  items.forEach(it => {
    const q = it.qty || 1, oTot = Number((it.price * q).toFixed(2)), fu = it.finalUnitPrice !== undefined ? it.finalUnitPrice : (it.price - (it.discount || 0)), fTot = Number((fu * q).toFixed(2));
    ctx.font = '13px Tahoma,Arial'; ctx.fillStyle = '#0f172a'; ctx.textAlign = 'right'; ctx.fillText(it.name.length > 24 ? it.name.slice(0, 24) + '..' : it.name, W - 24, y);
    ctx.textAlign = 'center'; ctx.fillText(String(q), 175, y);
    const isDisc = it.price > 0 && fTot < oTot;
    ctx.textAlign = 'left'; ctx.font = (isDisc ? 'bold 15px' : 'bold 13px') + ' Tahoma,Arial'; ctx.fillStyle = isDisc ? '#047857' : '#0f172a'; const fStr = fTot.toFixed(2); ctx.fillText(fStr, 24, y);
    if (isDisc) {
      const fw = ctx.measureText(fStr).width, oStr = oTot.toFixed(2), ox = 24 + fw + 10;
      ctx.font = '12px Tahoma,Arial'; ctx.fillStyle = '#64748b'; ctx.fillText(oStr, ox, y);
      const ow = ctx.measureText(oStr).width; ctx.save(); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ox, y - 4); ctx.lineTo(ox + ow, y - 4); ctx.stroke(); ctx.restore();
    }
    y += 38;
  });
  dash(y - 12); y += 16; ctx.textAlign = 'right';
  if (hasGross) { ctx.font = '13px Tahoma,Arial'; ctx.fillStyle = '#475569'; ctx.fillText(`الإجمالي قبل الخصم: ${Number(inv.grossTotal).toFixed(2)} ج.م`, W - 24, y); y += 22; }
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 18px Tahoma,Arial'; ctx.fillText(`الصافي المطلوب: ${Number(inv.netPaid).toFixed(2)} ج.م`, W - 24, y); y += 24;
  if (hasDiff) { ctx.font = 'bold 14px Tahoma,Arial'; ctx.fillStyle = '#1d4ed8'; ctx.fillText(`المدفوع نقداً: ${Number(inv.actualCashCollected).toFixed(2)} ج.م`, W - 24, y); y += 22; }
  if (hasPts) {
    ctx.font = 'bold 12px Tahoma,Arial'; ctx.fillStyle = Number(inv.newTotalPoints) < 0 ? '#dc2626' : '#1e3a8a';
    ctx.fillText(`⭐ ${inv.earnedPoints !== undefined ? `نقاط الفاتورة: +${inv.earnedPoints}  |  ` : ''}رصيدك الحالي: ${inv.newTotalPoints ?? 0} نقطة`, W - 24, y); y += 20;
    if (vDays > 0 && Number(inv.newTotalPoints) > 0) { ctx.font = '11px Tahoma,Arial'; ctx.fillStyle = '#64748b'; ctx.fillText(`صلاحية النقاط: ${vDays} يوماً من تاريخ آخر عملية`, W - 24, y); y += 20; }
  }
  if (accL.length) { ctx.font = 'bold 11px Tahoma,Arial'; ctx.fillStyle = '#b45309'; accL.forEach(l => { ctx.fillText(l, W - 24, y); y += 18; }); }
  if (niceL.length) { dash(y - 4); y += 18; ctx.textAlign = 'center'; ctx.font = 'bold 13px Tahoma,Arial'; ctx.fillStyle = '#0f172a'; niceL.forEach(l => { ctx.fillText(l, W / 2, y); y += 22; }); }
  y += 6; ctx.textAlign = 'center'; ctx.font = '12px Tahoma,Arial'; ctx.fillStyle = '#475569'; footL.forEach(l => { ctx.fillText(l, W / 2, y); y += 20; }); y += 6;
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
      const q = qrcode(0, 'M'); q.addData(exQr || String(inv._qrUrl || inv.invoiceId).trim()); q.make();
      const n = q.getModuleCount(), cell = Math.max(3, Math.floor(190 / (n + 8))), size = (n + 8) * cell;
      ctx.fillStyle = '#fff'; ctx.fillRect((W - size) / 2, y, size, size); ctx.fillStyle = '#0f172a';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect((W - size) / 2 + (c + 4) * cell, y + (r + 4) * cell, cell, cell);
      y += size + 6;
    }
  } catch (_) {}
  return cv;
}

  window.__buildReceipt = buildReceiptCanvasElement;
})();
