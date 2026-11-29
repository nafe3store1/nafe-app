(function(){
  var API = window.NAFE_API, LS = window.localStorage;
  var NOAUTH = { loginEmployee:1, checkAutoLogin:1 };
  function dev(){ var d = LS.getItem('nf_dev'); if(!d){ d = 'D' + Math.random().toString(36).slice(2,12); LS.setItem('nf_dev', d);} return d; }
  function sess(){ try { return JSON.parse(LS.getItem('nafe_sess')||'null'); } catch(_) { return null; } }
  function post(body){
    return fetch(API, { method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify(Object.assign({api:'nafe', device: dev()}, body)) }).then(function(r){ return r.json(); });
  }
  function authFail(){ LS.removeItem('nafe_sess'); LS.removeItem('nf_tok'); setTimeout(function(){ location.reload(); }, 400); }
  function run(fn, args){
    var s = sess();
    if (fn === 'loginEmployee') {
      return post({ fn:'login', pin:String(args[1]||''), name:String(args[0]||'') }).then(function(r){
        if(!r || !r.success) return { success:false, message: (r&&r.message)||'فشل الدخول' };
        var o = { success:true, userName:r.name, password:'__PW__', isMaster:!!r.isMaster, storeSettings:r.settings||{}, shiftStatus:r.shift||{}, token:r.token, role:r.role };
        LS.setItem('nafe_sess', JSON.stringify(o)); try { LS.setItem('nf_tok', r.token); LS.setItem('nf_name', r.name); } catch(_){} return o;
      });
    }
    if (fn === 'checkAutoLogin') {
      if(!s || !s.token) return Promise.resolve({ success:false });
      return post({ fn:'shift', token:s.token }).then(function(r){
        if(r && r.success){ try { LS.setItem('nf_tok', s.token); LS.setItem('nf_name', s.userName||''); } catch(_){} s.shiftStatus = r.shift || s.shiftStatus; s.storeSettings = r.settings || s.storeSettings; return s; }
        LS.removeItem('nafe_sess'); return { success:false };
      });
    }
    if (fn === 'getAppUrlData') return Promise.resolve({ url: location.origin + location.pathname });
    if (!s || !s.token) {
      if (fn === 'getAllUsers') return post({ fn:'users' }).then(function(r){ return (r && r.users && r.users.length) ? { success:true, users:r.users } : { success:true, users:[{name:''}] }; }, function(){ return { success:true, users:[{name:''}] }; });
      if (fn === 'getPublicStoreBranding') { try { return Promise.resolve(JSON.parse(LS.getItem('nafe_brand')||'{}')); } catch(_) { return Promise.resolve({}); } }
      return Promise.reject(new Error('سجّل دخول الأول'));
    }
    var a = args.slice(0, args.length - 1);
    return post({ fn:'call', token:s.token, name:fn, args:a }).then(function(r){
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
  window.google = { script: { run: mk(null, null), host: { close: function(){}, setHeight: function(){}, setWidth: function(){} } } };
  try { var q = new URLSearchParams(location.search); var qr = q.get('qr'), st = q.get('st'); if (qr) window.__QR = qr; if (st) window.__ST = st; if (qr || st) history.replaceState(null, '', location.pathname); } catch(_) {}
})();
