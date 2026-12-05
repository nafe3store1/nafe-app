(function(){
  var API = window.NAFE_API, LS = window.localStorage;

  function sha256hex(str){
    var utf8=unescape(encodeURIComponent(String(str)));
    var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
           0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
           0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
           0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
           0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
           0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
           0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
           0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes=[];for(var i=0;i<utf8.length;i++)bytes.push(utf8.charCodeAt(i)&255);
    var l=bytes.length*8;bytes.push(0x80);
    while(bytes.length%64!==56)bytes.push(0);
    for(var sh=56;sh>=0;sh-=8)bytes.push((l/Math.pow(2,sh))&255);
    function rr(v,n){return (v>>>n)|(v<<(32-n));}
    for(var off=0;off<bytes.length;off+=64){
      var w=new Array(64),i2;
      for(i2=0;i2<16;i2++)w[i2]=(bytes[off+i2*4]<<24)|(bytes[off+i2*4+1]<<16)|(bytes[off+i2*4+2]<<8)|bytes[off+i2*4+3];
      for(i2=16;i2<64;i2++){
        var s0=rr(w[i2-15],7)^rr(w[i2-15],18)^(w[i2-15]>>>3);
        var s1=rr(w[i2-2],17)^rr(w[i2-2],19)^(w[i2-2]>>>10);
        w[i2]=(w[i2-16]+s0+w[i2-7]+s1)|0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for(i2=0;i2<64;i2++){
        var S1=rr(e,6)^rr(e,11)^rr(e,25),ch=(e&f)^((~e)&g),t1=(h+S1+ch+K[i2]+w[i2])|0;
        var S0=rr(a,2)^rr(a,13)^rr(a,22),mj=(a&b)^(a&c)^(b&c),t2=(S0+mj)|0;
        h=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;
      }
      H[0]=(H[0]+a)|0;H[1]=(H[1]+b)|0;H[2]=(H[2]+c)|0;H[3]=(H[3]+d)|0;H[4]=(H[4]+e)|0;H[5]=(H[5]+f)|0;H[6]=(H[6]+g)|0;H[7]=(H[7]+h)|0;
    }
    var out='';for(var k=0;k<8;k++){var v=H[k];for(var j=3;j>=0;j--){out+=('0'+(((v>>>(j*8))&255).toString(16))).slice(-2);}}
    return out;
  }
  function hashPin(pin){ var salt=dev(), x=sha256hex(salt+':'+String(pin||'')); for(var i=0;i<4000;i++)x=sha256hex(x+':'+salt); return x; }
  function sessObj(sv){ return { success:true, userName:sv.userName, password:sv.password||'__PW__', isMaster:!!sv.isMaster, storeSettings:sv.storeSettings||{}, shiftStatus:sv.shiftStatus||{}, token:sv.token, role:sv.role, __off:true }; }
  var NOAUTH = { loginEmployee:1, checkAutoLogin:1 };
  function dev(){ var d = LS.getItem('nf_dev'); if(!d){ d = 'D' + Math.random().toString(36).slice(2,12); LS.setItem('nf_dev', d);} return d; }
  function sess(){ try { return JSON.parse(LS.getItem('nafe_sess')||'null'); } catch(_) { return null; } }
  var NETOFF = false;
  function setNet(o){ if (NETOFF !== o) { NETOFF = o; window.NAFE_OFFLINE = o; try { window.dispatchEvent(new Event('nafe-net')); } catch(_){} } }
  function post(body){
    var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function(){ ctl.abort(); }, 40000) : null;
    return fetch(API, { method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, signal: ctl ? ctl.signal : undefined, body: JSON.stringify(Object.assign({api:'nafe', device: dev(), dtk: LS.getItem('nf_dtk')||''}, body)) }).then(function(r){ return r.json(); }).then(function(j){ if (t) clearTimeout(t); setNet(false); return j; }, function(e){ if (t) clearTimeout(t); setNet(true); var er = new Error('أوفلاين: مفيش اتصال بالنت'); er.offline = true; throw er; });
  }
  function rcKey(fn, a){ var s = fn + '|' + JSON.stringify(a || []), h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'nf_rc_' + fn + '_' + (h >>> 0).toString(36); }
  function rcPut(fn, a, r){ try { var j = JSON.stringify({ t: Date.now(), r: r }); if (j.length < 900000) { LS.setItem(rcKey(fn, a), j); if (fn === 'getProductsData') LS.setItem('nf_lastsync', String(Date.now())); } } catch(_){} }
  function rcGet(fn, a){ try { var o = JSON.parse(LS.getItem(rcKey(fn, a)) || 'null'); return o ? o.r : null; } catch(_) { return null; } }
  window.addEventListener('online', function(){ NETOFF = false; });
  function authFail(){ LS.removeItem('nafe_sess'); LS.removeItem('nf_tok'); LS.removeItem('nf_dtk'); setTimeout(function(){ location.reload(); }, 400); }
  function run(fn, args){
    var s = sess();
    if (fn === 'loginEmployee') {
      var lUser = String(args[0]||''), lPin = String(args[1]||'');
      return post({ fn:'login', pin:lPin, name:lUser, ua:String(navigator.userAgent||'').slice(0,200) }).then(function(r){
        if(!r || !r.success) return { success:false, message: (r&&r.message)||'فشل الدخول' };
        var o = { success:true, userName:r.name, password:'__PW__', isMaster:!!r.isMaster, storeSettings:r.settings||{}, shiftStatus:r.shift||{}, token:r.token, role:r.role };
        LS.setItem('nafe_sess', JSON.stringify(o)); try { if (r.dtk) LS.setItem('nf_dtk', r.dtk); } catch(_){} try { LS.setItem('nf_tok', r.token); LS.setItem('nf_name', r.name); } catch(_){}
        try { LS.setItem('nf_pinhash', hashPin(lPin)); LS.setItem('nf_pinuser', String(r.name||lUser)); } catch(_){}
        return o;
      }, function(e){
        var sv = sess();
        if (!sv || !sv.token) { var er0 = new Error('أوفلاين: مفيش حساب محفوظ على الجهاز — سجّل دخول أول مرة وانت متصل'); er0.offline = true; throw er0; }
        var want = ''; try { want = LS.getItem('nf_pinhash') || ''; } catch(_){}
        if (want && hashPin(lPin) !== want) return { success:false, message:'كلمة المرور غير صحيحة (داخل التطبيق بدون إنترنت)' };
        return sessObj(sv);
      });
    }
    if (fn === 'checkAutoLogin') {
      if(!s || !s.token) return Promise.resolve({ success:false });
      return post({ fn:'shift', token:s.token }).catch(function(e){ return { success:true, __off:true }; }).then(function(r){
        if(r && r.__off){ try { s.__off = true; } catch(_){} return s; }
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
  window.google = { script: { run: mk(null, null), host: { close: function(){}, setHeight: function(){}, setWidth: function(){} } } };
  try { var q = new URLSearchParams(location.search); var qr = q.get('qr'), st = q.get('st'); if (qr) window.__QR = qr; if (st) window.__ST = st; if (qr || st) history.replaceState(null, '', location.pathname); } catch(_) {}
})();
