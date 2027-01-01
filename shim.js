(function(){
  var API = window.NAFE_API, LS = window.localStorage;
  var NOAUTH = { loginEmployee:1, checkAutoLogin:1 };
  function dev(){ var d = LS.getItem('nf_dev'); if(!d){ d = 'D' + Math.random().toString(36).slice(2,12); LS.setItem('nf_dev', d);} return d; }
  function sess(){ try { return JSON.parse(LS.getItem('nafe_sess')||'null'); } catch(_) { return null; } }
  var NETOFF = false;
  function setNet(o){ if (NETOFF !== o) { NETOFF = o; window.NAFE_OFFLINE = o; try { window.dispatchEvent(new Event('nafe-net')); } catch(_){} } }
  /* 162: مفتاح الجهاز (dtk) بيتبعت مع كل طلب — بيه السيرفر يجدّد الجلسة صامت لما التوكن يخلص، من غير PIN */
  function devKey(){ var s = sess(); return (s && s.dtk) ? String(s.dtk) : ''; }
  /* 167: سجل محلي لأحداث الأوفلاين — مش بيتبعت تليجرام ومش بيطلع للمستخدم كخطأ */
  function offLog(fn, why){ try { var k = 'nf_offlog', a = []; try { a = JSON.parse(LS.getItem(k) || '[]'); } catch(_) { a = []; } a.push({ t: Date.now(), fn: String(fn || ''), why: String(why || '').slice(0, 120) }); if (a.length > 20) a = a.slice(-20); LS.setItem(k, JSON.stringify(a)); } catch(_) {} try { console.warn('[nf-offline]', fn, why); } catch(_) {} }
  function postOnce(body){
    var t0 = Date.now();
    var ctl = window.AbortController ? new AbortController() : null, to = false, t = ctl ? setTimeout(function(){ to = true; ctl.abort(); }, 15000) : null;
    return fetch(API, { method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, signal: ctl ? ctl.signal : undefined, body: JSON.stringify(Object.assign({api:'nafe', device: dev(), dtk: devKey()}, body)) }).then(function(r){
      return r.json().then(function(j){ return j; }, function(){ var er = new Error('رد غير متوقع من السيرفر'); er.server = true; throw er; });
    }).then(function(j){ if (t) clearTimeout(t); setNet(false); return j; }, function(e){
      if (t) clearTimeout(t);
      var er;
      /* 178: تلات حالات مختلفة — مهلة / نت / سيرفر — كل واحدة برسالتها */
      if (e && e.server) er = e;
      else if (to) { er = new Error('السيرفر اتأخر في الرد (مهلة)'); er.timeout = true; }
      else { er = new Error('مفيش اتصال بالنت'); er.offline = true; }
      er.elapsed = Date.now() - t0; throw er;
    });
  }
  /* محاولة تانية سريعة لو الفشل جه بسرعة (نت قطع/تقطيع) — من غير ما العميل يستنى دقيقة */
  /* 171: عمليات الفلوس مش بتتعاد لوحدها — لو الرد ضاع بعد ما السيرفر نفّذ، الإعادة بتسجل الحركة مرتين */
  var NO_RETRY = { transferCashFunds:1, withdrawCashCommission:1, addCashCommission:1, addCommissionToCash:1, paySupplierDebtData:1, saveWalletsAuditData:1, saveMainWalletData:1, saveFawryAuditData:1, onAcctCreateData:1, onAcctCancelData:1, onAcctSalaryData:1, savePurchaseInvoiceData:1, recordDamagedItem:1, moveDamagedData:1, transferWarehouseStockData:1, refundSale:1, openNewShift:1, closeCurrentShift:1, couponRedeem:1, applyCodeFast:1, restoreSmartBackup:1, restoreTrashData:1, deleteCustomer:1, adjustSupplierBalanceData:1, markOwedPaidData:1, approveOwedData:1 };
  function post(body){
    /* 178: محاولة تانية صامتة — مرة واحدة بس — للقراءة والكتابة العادية. عمليات الفلوس ما بتتعادش أبدًا. */
    return postOnce(body).catch(function(e){
      if (!e || e.server) throw e;
      var nm = body && body.name, isRead = nm ? /^get[A-Z]/.test(nm) : (body && (body.fn === 'users' || body.fn === 'shift' || body.fn === 'ping'));
      if (nm && NO_RETRY[nm]) { var er2 = new Error(e.timeout ? 'السيرفر اتأخر في الرد — العملية دي مش هتتعاد لوحدها، راجع السجل الأول' : 'الاتصال قطع في نص العملية — مش هينفع نعيدها لوحدنا. راجع السجل/الرصيد الأول وبعدين جرّب تاني'); er2.noRetry = true; throw er2; }
      var slow = e.elapsed && e.elapsed > 8000;
      if (slow && !(e.timeout && isRead)) throw e;
      return new Promise(function(r){ setTimeout(r, 700); }).then(function(){ return postOnce(body); });
    }).catch(function(e){ if (e && e.offline) setNet(true); throw e; });
  }
  function rcKey(fn, a){ var s = fn + '|' + JSON.stringify(a || []), h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'nf_rc_' + fn + '_' + (h >>> 0).toString(36); }
  /* 172: لو مساحة التخزين امتلت — نشيل أقدم النسخ المحفوظة (مش الجلسة ولا الإعدادات) */
  function evict_(){ try { var ks=[], i, k; for (i=0;i<LS.length;i++){ k=LS.key(i); if(!k||k.indexOf('nf_rc_')!==0) continue; var o=null; try{ o=JSON.parse(LS.getItem(k)||'null'); }catch(_){} ks.push({k:k,t:(o&&o.t)||0}); } ks.sort(function(a,b){return a.t-b.t;}); ks.slice(0,Math.max(5,Math.ceil(ks.length/4))).forEach(function(x){ try{ LS.removeItem(x.k); }catch(_){} }); } catch(_){} }
  function rcPut(fn, a, r){ try { var j = JSON.stringify({ t: Date.now(), r: r }); if (j.length < 900000) { try { LS.setItem(rcKey(fn, a), j); } catch(q) { evict_(); try { LS.setItem(rcKey(fn, a), j); } catch(_) {} } if (fn === 'getProductsData') LS.setItem('nf_lastsync', String(Date.now())); } } catch(_){} }
  /* 172: إحصائيات اللي متخزن محليًا — بتتعرض في «صحة النظام» */
  /* 174: بيرجّع آخر نسخة محفوظة لأي دالة (بغض النظر عن الوسائط) — للعرض أوفلاين */
  window.__nfCacheAny = function(fn){ try { var best=null, bt=0, i, k, o; for(i=0;i<LS.length;i++){ k=LS.key(i); if(!k||k.indexOf('nf_rc_'+fn+'_')!==0) continue; try{ o=JSON.parse(LS.getItem(k)||'null'); }catch(_){ continue; } if(o&&o.t>bt){ bt=o.t; best=o.r; } } return best; } catch(_){ return null; } };
  window.__nfCacheStats = function(){ var out=[], i, k; try { for (i=0;i<LS.length;i++){ k=LS.key(i); if(!k||k.indexOf('nf_rc_')!==0) continue; var raw=LS.getItem(k)||'', o=null; try{ o=JSON.parse(raw); }catch(_){} var fn=String(k).slice(6).replace(/_[a-z0-9]+$/,''); out.push({ fn:fn, t:(o&&o.t)||0, bytes:raw.length }); } } catch(_){} out.sort(function(a,b){return b.t-a.t;}); return out; };
  function rcGet(fn, a){ try { var o = JSON.parse(LS.getItem(rcKey(fn, a)) || 'null'); return o ? o.r : null; } catch(_) { return null; } }
  window.addEventListener('online', function(){ NETOFF = false; });
  function authFail(){ LS.removeItem('nafe_sess'); LS.removeItem('nf_tok'); setTimeout(function(){ location.reload(); }, 400); }
  function run(fn, args){
    var s = sess();
    if (fn === 'loginEmployee') {
      return post({ fn:'login', pin:String(args[1]||''), name:String(args[0]||'') }).then(function(r){
        if(!r || !r.success) return { success:false, message: (r&&r.message)||'فشل الدخول' };
        var o = { success:true, userName:r.name, password:'__PW__', isMaster:!!r.isMaster, storeSettings:r.settings||{}, shiftStatus:r.shift||{}, token:r.token, dtk:r.dtk||'', role:r.role };
        LS.setItem('nafe_sess', JSON.stringify(o)); try { LS.setItem('nf_tok', r.token); LS.setItem('nf_name', r.name); } catch(_){} return o;
      });
    }
    if (fn === 'checkAutoLogin') {
      if(!s || !s.token){ window.__nfAuth = 'none'; return Promise.resolve({ success:false }); }
      return post({ fn:'shift', token:s.token }).catch(function(e){
        /* شبكة/قطع: مش سبب لمسح الجلسة */
        if (e && e.offline) return { __off:true };
        return { __net:true, message:String((e && e.message) || '') };
      }).then(function(r){
        if(r && (r.__off || r.__net)){ window.__nfAuth = 'net'; window.__nfSoft = 1; return Object.assign({}, s, { success:true, __soft:true, __off:!!r.__off }); }
        if(r && r.success){ window.__nfAuth = 'ok'; window.__nfSoft = 0; try { LS.setItem('nf_tok', s.token); LS.setItem('nf_name', s.userName||''); } catch(_){} s.shiftStatus = r.shift || s.shiftStatus; s.storeSettings = r.settings || s.storeSettings; return s; }
        /* الجلسة تتمسح بس لما السيرفر يرفضها صراحة */
        if(r && r.code === 'AUTH'){ window.__nfAuth = 'auth'; window.__nfSoft = 0; LS.removeItem('nafe_sess'); return { success:false }; }
        window.__nfAuth = 'net'; window.__nfSoft = 1; return Object.assign({}, s, { success:true, __soft:true });
      });
    }
    if (fn === 'getAppUrlData') return Promise.resolve({ url: location.origin + location.pathname });
    if (!s || !s.token) {
      if (fn === 'getAllUsers') return post({ fn:'users' }).then(function(r){ return (r && r.users && r.users.length) ? { success:true, users:r.users } : { success:true, users:[{name:''}] }; }, function(){ return { success:true, users:[{name:''}] }; });
      if (fn === 'getPublicStoreBranding') { try { return Promise.resolve(JSON.parse(LS.getItem('nafe_brand')||'{}')); } catch(_) { return Promise.resolve({}); } }
      return Promise.reject(new Error('سجّل دخول الأول'));
    }
    var a = args.slice(0, args.length - 1);
    var isRead = /^get[A-Z]/.test(fn) && fn !== 'getAppUrlData';
    return post({ fn:'call', token:s.token, name:fn, args:a }).catch(function(e){
      if (e && (e.offline || e.timeout)) {
        /* 167: مفيش throw للأوفلاين — الشاشة بتشوف حالة واضحة وتقدر تجرب تاني، والحدث يتسجل محليًا */
        var slow_ = !!e.timeout, why_ = slow_ ? 'السيرفر اتأخر في الرد' : 'مفيش اتصال بالنت';
        if (isRead) {
          var c = rcGet(fn, a);
          if (c !== null) { window.__nfStale = 1; try { offLog(fn, slow_ ? 'كاش قديم (مهلة)' : 'كاش قديم'); } catch(_) {} return c; }
          offLog(fn, slow_ ? 'مهلة ومفيش كاش' : 'مفيش كاش');
          return { success:false, soft:true, offline:true, timeout:slow_, code:'OFFLINE_NOCACHE', fn:fn, message: why_ + ' ومفيش نسخة محفوظة للشاشة دي — جرّب تاني' };
        }
        offLog(fn, slow_ ? 'مهلة في عملية محتاجة نت' : 'عملية محتاجة نت');
        return { success:false, soft:true, offline:true, timeout:slow_, code:'OFFLINE_WRITE', fn:fn, message: why_ + ' — العملية دي محتاجة إنترنت، جرّب تاني' };
      }
      throw e;
    }).then(function(r){
      if (isRead && r && r.success !== false && r.code !== 'AUTH') rcPut(fn, a, r);
      if (r && r.code === 'AUTH') { authFail(); throw new Error(r.message || 'سجّل دخول من جديد'); }
      if (r && r.success === false && r.message === 'غير مدعوم') throw new Error('الوظيفة دي مش مدعومة في التطبيق: ' + fn);
      if (fn === 'getPublicStoreBranding' && r) { try { LS.setItem('nafe_brand', JSON.stringify(r)); } catch(_){} }
      return r;
    });
  }
  function mk(ok, bad, ctx){
    return new Proxy({}, { get: function(_, name){
      if (name === 'withSuccessHandler') return function(f){ return mk(f, bad, ctx); };
      if (name === 'withFailureHandler') return function(f){ return mk(ok, f, ctx); };
      if (name === 'withUserObject') return function(){ return mk(ok, bad, ctx); };
      return function(){ var args = Array.prototype.slice.call(arguments);
        run(String(name), args).then(function(r){ if (ok) ok(r); }, function(e){ if (bad) bad(e); else console.error(e); }); };
    }});
  }
  // Cancellable lookup for the dedicated checkout field. No global loader/retry.
  window.NafePosLookup = async function(code, signal) {
    var s = sess();
    if (!s || !s.token) return { success:false, code:'AUTH' };
    var r = await fetch(API, { method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, signal:signal,
      body:JSON.stringify({api:'nafe', fn:'products', token:s.token, device:dev(), bc:code}) });
    if (!r.ok) throw new Error('تعذر البحث');
    return r.json();
  };
  window.google = { script: { run: mk(null, null), host: { close: function(){}, setHeight: function(){}, setWidth: function(){} } } };
  try { var q = new URLSearchParams(location.search); var qr = q.get('qr'), st = q.get('st'); if (qr) { window.__QR = qr; try { sessionStorage.setItem('nf_qr_pending', qr); } catch(_e){} } if (st) window.__ST = st; if (qr || st) history.replaceState(null, '', location.pathname); } catch(_) {}
})();
