(function () {
  var QR = 'https://nafe3store1.github.io/QrNafe3/', ov = null;
  /* الأصول المسموح لها بالكلام مع التطبيق: نفس الصفحة، أو صفحة كيو آر نافع نفسها.
     جوه التطبيق الصفحة على nafe12.local والـiframe على github.io — عشان كده الرسائل
     (إغلاق / كود متسجل) كانت بتترمي وما كانتش بتوصل. */
  var TRUST = ['https://nafe3store1.github.io'];
  function okOrigin(o) { try { return o === location.origin || TRUST.indexOf(o) >= 0; } catch (e) { return false; } }
  function closeOv(fromPop) { if (ov) { ov.remove(); ov = null; if (fromPop !== true) { try { if (history.state && history.state.qrov) { skip = true; history.back(); } } catch (_) {} } } }
  var skip = false;
  async function addByCode(code, name, ex) {
    code = String(code);
    var has = function () { return (STATE.products || []).some(function (x) { return String(x.code) === code; }); };
    var ok = has();
    if (!ok) { try { await loadProducts(); } catch (e) {} ok = has(); }
    if (!ok && ex && Number(ex.qty) > 0) {
      STATE.products = (STATE.products || []).concat([{ code: code, name: name || code, category: ex.cat || 'عام', retailPrice: Number(ex.price) || 0, minOfferPrice: 0, floor: 0, stock: Number(ex.qty) || 0, warehouseStock: 0, kw: '', models: '', serial: '' }]);
      ok = true;
    }
    if (ok) { addToCart(code); toast('اتضاف: ' + (name || code)); } else toast('الصنف اتسجل بس مش ظاهر في القائمة. حدّث القائمة', true);
  }
  window.addEventListener('message', function (e) {
    if (!okOrigin(e.origin) || !e.data || e.data.qrnafe !== 1 || !ov) return;
    var d = e.data;
    if (d.type === 'scanned' && d.code) {
      var c = String(d.code).trim(), lc = c.toLowerCase();
      var l = (STATE.products || []).find(function (x) { return String(x.code) === c || String(x.kw || '').trim().toLowerCase() === lc || (x.serial && String(x.serial).trim().toLowerCase() === lc); });
      if (l) { closeOv(); addByCode(l.code, l.name); }
    } else if (d.type === 'close') closeOv();
    else if ((d.type === 'found' || d.type === 'registered') && d.item && d.item.code) { closeOv(); addByCode(d.item.code, d.item.name, d.type === 'registered' ? d.item : null).catch(function (err) { toast('تعذر الإضافة: ' + (err && err.message || err), true); }); }
  });
  /* زر الرجوع في الموبايل: يقفل بانل الكيو آر ويرجع للبيع */
  window.__nfBack = function () { try { if (ov) { closeOv(false); return true; } } catch (e) {} return false; };
  window.openQrNafe = function (regCode) {
    if (ov) return;
    ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b0b0b';
    var f = document.createElement('iframe'); f.setAttribute('allow', 'camera; microphone');
    f.src = QR + '?embed=1&v=43' + (regCode ? '&reg=' + encodeURIComponent(regCode) : '');
    f.style.cssText = 'width:100%;height:100%;border:0;background:#0b0b0b';
    ov.appendChild(f); document.body.appendChild(ov); try { history.pushState({ qrov: 1 }, ''); } catch (_) {}
  };
  window.addEventListener('popstate', function () { if (skip) { skip = false; return; } closeOv(true); });
})();
