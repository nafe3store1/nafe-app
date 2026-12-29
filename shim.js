(function(){
  var API = window.NAFE_API, LS = window.localStorage;
  var NOAUTH = { loginEmployee:1, checkAutoLogin:1 };
  function dev(){ var d = LS.getItem('nf_dev'); if(!d){ d = 'D' + Math.random().toString(36).slice(2,12); LS.setItem('nf_dev', d);} return d; }
  function sess(){ try { return JSON.parse(LS.getItem('nafe_sess')||'null'); } catch(_) { return null; } }
  var NETOFF = false;
  function setNet(o){ if (NETOFF !== o) { NETOFF = o; window.NAFE_OFFLINE = o; try { window.dispatchEvent(new Event('nafe-net')); } catch(_){} } }
  /* 162: مفتاح الجهاز (dtk) بيتبعت مع كل طلب — بيه السيرفر يجدّد الجلسة صامت لما التوكن يخلص، من غير PIN */
  function devKey(){ var s = sess(); return (s && s.dtk) ? String(s.dtk) : ''; }
  function post(body){
    var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function(){ ctl.abort(); }, 40000) : null;
    return fetch(API, { method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, signal: ctl ? ctl.signal : undefined, body: JSON.stringify(Object.assign({api:'nafe', device: dev(), dtk: devKey()}, body)) }).then(function(r){ return r.json(); }).then(function(j){ if (t) clearTimeout(t); setNet(false); return j; }, function(e){ if (t) clearTimeout(t); setNet(true); var er = new Error('أوفلاين: مفيش اتصال بالنت'); er.offline = true; throw er; });
  }
  function rcKey(fn, a){ var s = fn + '|' + JSON.stringify(a || []), h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'nf_rc_' + fn + '_' + (h >>> 0).toString(36); }
  function rcPut(fn, a, r){ try { var j = JSON.stringify({ t: Date.now(), r: r }); if (j.length < 900000) { LS.setItem(rcKey(fn, a), j); if (fn === 'getProductsData') LS.setItem('nf_lastsync', String(Date.now())); } } catch(_){} }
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
      if (e && e.offline) { if (isRead) { var c = rcGet(fn, a); if (c !== null) return c; var er = new Error('أوفلاين: مفيش بيانات محفوظة للشاشة دي'); er.offline = true; throw er; } var er2 = new Error('أوفلاين: العملية دي محتاجة إنترنت'); er2.offline = true; throw er2; }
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
  try { var q = new URLSearchParams(location.search); var qr = q.get('qr'), st = q.get('st'); if (qr) window.__QR = qr; if (st) window.__ST = st; if (qr || st) history.replaceState(null, '', location.pathname); } catch(_) {}
})();
