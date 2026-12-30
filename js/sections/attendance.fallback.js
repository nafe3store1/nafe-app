/* ===== نافع ١٢ — 152: وحدة الحضور والانصراف (ملف مستقل) =====
   بتتحمّل أول مرة المستخدم يفتح الحضور بس — الكود منقول حرفيًا من app2.js (بناء ١٥١) من غير أي تغيير في السلوك. */
/* ===== نافع ١٢ — نظام الحضور (واجهة) =====
   بيتكلم مع دوال att* في السيرفر. إضافة فقط، مفيش لمس لأي كود قديم. */
(function () {
  'use strict';
  if (window.__nfAtt) return; window.__nfAtt = 1;

  var EMP = null, ADM = null, LASTCODE = '', LASTLINK = '', PENDING = '';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { var v = Number(n) || 0; return (Math.round(v * 100) / 100).toFixed(2); }
  /* نداء سيرفر محصّن: مفيش promise بيفضل معلّق، ومفيش خطأ بيضيع.
     بيرجع دايماً كائن: إما رد السيرفر، أو {__err:'رسالة'} لو فشل/اتأخر. */
  function api(name) {
    var a = [].slice.call(arguments, 1);
    var p = new Promise(function (res) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; res({ __err: 'السيرفر مردّش خلال ١٥ ثانية — يمكن النت ضعيف أو السيرفر مشغول' }); } }, 15000);
      function fin(v) { if (done) return; done = true; clearTimeout(t); res(v); }
      try {
        var pr = runServerQuiet.apply(null, [name].concat(a));
        if (pr && typeof pr.then === 'function') pr.then(fin, function (e) { fin({ __err: (e && e.message) || 'خطأ اتصال' }); });
        else fin(pr);
      } catch (e) { fin({ __err: (e && e.message) || 'خطأ في النداء' }); }
    });
    return p.then(function (r) {
      if (r === null || r === undefined) return { __err: 'مفيش رد من السيرفر على «' + name + '» — غالباً الدالة دي مش مضافة في قائمة الصلاحيات (WL_) على السيرفر' };
      if (r && typeof r === 'object') {
        if (r.__err) return r;
        if (r.ok === undefined && r.success !== undefined) r.ok = !!r.success;
        if (!r.ok && !r.msg) r.msg = r.message || r.err || '';
        if (!r.ok && !r.msg) r.msg = 'رفض السيرفر الطلب (' + name + ')';
      }
      return r;
    });
  }
  function rawShort_(r) {
    try { var j = JSON.stringify(r); return j.length > 400 ? j.slice(0, 400) + '…' : j; } catch (e) { return String(r); }
  }
  function errBox_(title, r) {
    /* 163: التفاصيل الخام للمدير بس — الموظف/الكاشير يشوف السبب بكلام مفهوم من غير JSON */
    var dev = '';
    try {
      var isAdm = !!(window.STATE && STATE.isMaster);
      if (isAdm) dev = '<details style="margin-top:4px;"><summary style="cursor:pointer;opacity:.8;">التفاصيل (للمدير)</summary>'
        + '<div dir="ltr" style="font-family:monospace;font-size:11px;word-break:break-all;opacity:.85;">' + esc(rawShort_(r)) + '</div></details>';
    } catch (e) {}
    return '<div style="background:rgba(239,68,68,.12);border:1px solid var(--danger);border-radius:8px;padding:8px;margin-bottom:10px;font-size:12px;line-height:1.7;">'
      + '<b>' + esc(title) + '</b>' + dev + '</div>';
  }
  function box(html) { openModal('🕒 الحضور', '<div style="max-height:70vh;overflow-y:auto;">' + html + '</div>'); }

  /* ---------- الدخول ---------- */
  async function attOpen() {
    /* الشاشة بتفتح فورًا — كل نداءات السيرفر بتحصل جوه الشاشة، مش قبلها.
       (الشيل بينادي window.attOpen من قائمة ☰) */
    box('<div style="padding:16px;text-align:center;opacity:.85;">⏳ جاري فتح الحضور...</div>');
    var r = null;
    try { r = await api('attLogin', STATE.user, STATE.password); }
    catch (e) { r = { __err: (e && e.message) || 'خطأ غير متوقع' }; }
    try {
      if (!r || r.__err || !r.ok) {
        var why = (r && (r.msg || r.__err)) || 'مفيش رد';
        return box(errBox_('تعذر فتح الحضور: ' + why, r)
          + '<div class="form-row"><label>الاسم</label><input type="text" id="attN" value="' + esc(STATE.user || '') + '"></div>'
          + '<div class="form-row"><label>الرقم السري (لو عندك واحد للحضور)</label><input type="password" id="attP"></div>'
          + '<button class="btn btn-primary w-100" onclick="nfAttLoginManual()">دخول</button>'
          + '<button class="btn w-100" style="margin-top:6px;" onclick="attOpen()">🔄 جرّب تاني</button>');
      }
      EMP = r.token || r.tk || r.session || '';
      var isAdm = !!(r.admin || r.isAdmin || r.adm || r.admin === 1);
      /* 175: لو الصفحة عملت reload بعد المسح بالكاميرا العادية، التوكن محفوظ في sessionStorage */
      if (!window.__QR) { try { var _sq = sessionStorage.getItem('nf_qr_pending'); if (_sq) window.__QR = _sq; } catch (e0) {} }
      if (window.__QR) {
        var _q = String(window.__QR); window.__QR = '';
        try { sessionStorage.removeItem('nf_qr_pending'); } catch (e3) {}
        try { await attQrPunch_(_q); } catch (e2) {}
        return;
      }
      if (isAdm) { ADM = EMP; return attAdminScreen(); }
      return attEmpScreen('');
    } catch (e) {
      return box(errBox_('خطأ في شاشة الحضور', { msg: String((e && e.message) || e) }));
    }
  }
  /* 140: تصدير الأدوات الداخلية عشان بلوك جهاز المحل يستخدمها (كانت غير متاحة بره البلوك) */
  window.nfAttHelpers = {
    box: function (html) { return box(html); },
    errBox: function (t, r) { return errBox_(t, r); },
    devId: function () { return attDevId_(); },
    dev: function () { return nfDevice_(); },
    ip: function () { return nfIp_(); },
    shot: function (f) { return attShot_(f); },
    upload: function (id, w, b64, tries) { return attSelfieUpload_(id, w, b64, tries); }
  };
  window.attOpen = attOpen;          /* ← الشيل بينادي الاسم ده بالظبط من قائمة ☰ */
  window.nfAttOpen = attOpen;
  window.nfAttLoginManual = async function () {
    var n = (document.getElementById('attN') || {}).value || '', p = (document.getElementById('attP') || {}).value || '';
    showLoader('...'); var r = await api('attLogin', n.trim(), p); hideLoader();
    if (!r || !r.ok) return toast((r && r.msg) || 'تعذر الدخول', true);
    EMP = r.token; if (r.admin) { ADM = r.token; return attAdminScreen(); } attEmpScreen();
  };

  /* ---------- بوابة الجهاز: محظور = التطبيق ما يفتحش ---------- */
  function attBlockScreen_(msg) {
    try {
      var ls = document.getElementById('loginScreen');
      if (ls) {
        ls.style.display = 'flex';
        ls.innerHTML = '<div class="login-card" style="border-top-color:var(--danger);">'
          + '<h1 style="color:var(--danger);">⛔ الجهاز محظور</h1>'
          + '<p style="line-height:1.9;">' + esc(msg || 'الجهاز ده محظور من فتح التطبيق. كلّم مدير المحل.') + '</p>'
          + '<div style="font-size:11px;opacity:.6;" dir="ltr">device: ' + esc(attDevId_()) + '</div>'
          + '<button class="btn w-100" style="margin-top:10px;" onclick="location.reload()">🔄 جرّب تاني</button></div>';
      }
      try { var m = document.getElementById('modal'); if (m) m.style.display = 'none'; } catch (e) {}
      try { document.body.classList.remove('saving'); } catch (e2) {}
    } catch (e3) {}
  }
  async function attDevGateBoot_() {
    try {
      var d = attDevId_(); if (!d) return null;
      var ip = '';
      try { ip = await Promise.race([nfIp_(), new Promise(function (r) { setTimeout(function () { r(''); }, 1500); })]); } catch (e) { ip = ''; }
      var r = await api('attDeviceLoginData', d, (STATE.user || ''), nfDevice_(), (window.NF_BUILD || ''), ip);
      if (r && r.ok === false && r.blocked) { attBlockScreen_(r.msg); return r; }
      return r;
    } catch (e) { return null; }
  }
  window.nfAttDevCheck = attDevGateBoot_;
  try {
    var _nfDoLogin0 = window.doLogin;
    if (typeof _nfDoLogin0 === 'function') {
      window.doLogin = async function () {
        var g = await attDevGateBoot_();
        if (g && g.blocked) return;
        return _nfDoLogin0.apply(this, arguments);
      };
    }
  } catch (e) {}
  try { window.addEventListener('load', function () { setTimeout(function () { attDevGateBoot_(); }, 3000); }); } catch (e) {}

  /* ---------- شاشة الموظف ---------- */
  async function attEmpScreen(msgHtml) {
    showLoader('...');
    var me = null;
    try { me = await api('attMe', EMP); } catch (e) { me = { __err: (e && e.message) || 'خطأ' }; }
    hideLoader();
    var pendFlag_ = false;
    /* 163: النداء ده مش مسموح على السيرفر (بيرجع «غير مدعوم» وبياكل ثانيتين كل مرة) — بنجربه مرة واحدة بس */
    try {
      if (me && me.ok && window.__nfAttPend !== 0) {
        var pp_ = await api('attMyPendingData', EMP);
        if (pp_ && pp_.ok && pp_.pending) pendFlag_ = true;
        else if (pp_ && String(pp_.msg || '').indexOf('غير مدعوم') >= 0) window.__nfAttPend = 0;
      }
    } catch (e) {}
    var t = {}, nm = STATE.user || '', warn = '';
    if (me && me.ok) { nm = me.name || nm; t = me.today || {}; }
    else {
      var why = (me && (me.msg || me.__err)) || 'مفيش رد';
      warn = errBox_('بيانات يومك مش جاية من السيرفر — لسه تقدر تسجل من تحت. السبب: ' + why, me);
    }
    var open = !!t.open, inT_ = t.since || '', outT_ = t.out || '';
    var pend_ = !!pendFlag_;
    var state = pend_ ? '<div style="color:var(--gold);font-weight:700;">⏳ عندك تسجيل مستني موافقة المدير</div>'
      : (open
        ? '<div style="color:var(--success);font-weight:700;">🟢 حاضر من ' + esc(inT_) + (t.late > 0 ? ' — متأخر ' + t.late + ' دقيقة' : '') + '</div>'
        : (outT_ ? '<div style="color:var(--muted);">⚪ حضور ' + esc(inT_) + ' — انصراف ' + esc(outT_) + ' (شغلت ' + money(t.hoursToday) + ' ساعة)</div>'
          : (me && me.ok ? '<div style="color:var(--muted);">⚪ لسه ما سجلتش النهارده</div>' : '')));
    box(
      warn
      + '<div style="font-weight:700;margin-bottom:4px;">👤 ' + esc(nm) + '</div>'
      + '<div style="font-size:13px;margin-bottom:8px;">' + state + '</div>'
      + (msgHtml ? '<div style="background:var(--surface-2);padding:10px;border-radius:8px;margin-bottom:10px;font-weight:700;">' + msgHtml + '</div>' : '')
      + (function () {
        if (pend_) return '<button class="btn btn-lg w-100" disabled style="font-size:17px;padding:14px;background:var(--muted);color:#fff;font-weight:800;opacity:.85;">⏳ معلّق للموافقة</button>';
        if (outT_ && !open) return '<button class="btn btn-lg w-100" disabled style="font-size:16px;padding:14px;background:var(--surface-2);color:var(--success);font-weight:800;border:1px solid var(--success);">✅ حضور ' + esc(inT_) + ' — انصراف ' + esc(outT_) + '</button>';
        return '<button class="btn btn-lg w-100" style="font-size:18px;padding:14px;' + (open ? 'background:var(--danger);' : 'background:var(--success);') + 'color:#fff;font-weight:800;" onclick="nfAttPunchNow()">'
          + (open ? '⏹️ تسجيل انصراف' : '✅ تسجيل حضور') + '</button>';
      })()
      + '<div class="form-row" style="margin:8px 0 0;"><input type="text" id="attNoteIn" maxlength="200" placeholder="✍️ ملاحظة (اختياري) — مثال: جيت متأخر بسبب المواصلات" style="width:100%;"></div>'
      + '<button class="btn w-100" style="margin-top:8px;" onclick="nfAttMyDays()">📅 أيامي وراتبي</button>'
      + '<button class="btn w-100" style="margin-top:6px;opacity:.85;" onclick="nfAttTablet()">📱 تسجيل من جهاز المحل</button>'
      + '<button class="btn w-100" style="margin-top:6px;background:var(--gold);color:#111;font-weight:800;" onclick="nfAttQrScan()">📷 امسح كيو ار المحل</button>'
    );
    PENDING = '';
  }


  /* ---------- 164: كيو ار الحضور (إضافة) ---------- */
  var QR_TIMER = 0, QR_EXP = 0, QR_SKEW = 0;   /* 175: QR_SKEW = فرق وقت السيرفر عن الجهاز */
  function attQrUrl_(tk) { return location.origin + location.pathname + '?qr=' + encodeURIComponent(tk); }
  function attQrImg_(text, sz) {
    try { if (typeof qrcode === 'undefined') return ''; var q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createImgTag(sz || 6, 6); } catch (e) { return ''; }
  }
  function attQrPaint_(tk, exp, ttl, serverNow) {
    /* 175: العدّاد يتحسب بوقت السيرفر — ساعة الجهاز لو غلططة الشاشة كانت بتفضل على كود ميت */
    QR_SKEW = (Number(serverNow) > 0) ? (Number(serverNow) - Date.now()) : 0;
    var el = document.getElementById('attQrBox'); if (!el) return;
    var img = attQrImg_(attQrUrl_(tk), 6);
    el.innerHTML = '<div style="background:#fff;display:inline-block;padding:10px;border-radius:12px;">' + (img || '<div style="color:#111;padding:20px;">مفيش مكتبة كيو ار</div>') + '</div>'
      + '<div style="margin-top:12px;font-size:13px;">الكود بيتجدد لوحده · <b id="attQrLeft">--</b></div>'
      + '<div style="font-size:11px;opacity:.65;margin-top:4px;word-break:break-all;" dir="ltr">' + esc(tk) + '</div>'
      + '<button class="btn w-100" style="margin-top:10px;" onclick="nfAttQrRefresh()">🔄 كود جديد الآن</button>'
      + '<div style="font-size:11.5px;opacity:.75;margin-top:10px;line-height:1.8;">الموظف يفتح التطبيق على تليفونه ← «حضور وانصراف» ← «📷 امسح كيو ار المحل»<br>أو يمسح الكود بكاميرا الموبايل العادية وهيفتح التطبيق لوحده.</div>';
    QR_EXP = Number(exp) || 0;
    if (QR_TIMER) clearInterval(QR_TIMER);
    QR_TIMER = setInterval(function () {
      var left = Math.max(0, Math.round((QR_EXP - (Date.now() + QR_SKEW)) / 1000));
      var b = document.getElementById('attQrLeft'); if (b) b.textContent = left + ' ثانية';
      if (left <= 4) { clearInterval(QR_TIMER); QR_TIMER = 0; attQrRefresh_(); }
    }, 1000);
  }
  async function attQrRefresh_() {
    var el = document.getElementById('attQrBox'); if (!el) return;
    if (!EMP) { el.innerHTML = errBox_('لازم تدخل الحضور الأول', {}); return; }
    var r = await api('attQrIssueData', EMP);
    if (!r || r.__err || !r.ok) { el.innerHTML = errBox_('تعذر توليد الكود: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    attQrPaint_(r.token, r.exp, r.ttl, r.serverNow);
  }
  window.nfAttQrRefresh = function () { attQrRefresh_(); };
  /* 175: لما الشاشة ترجع تبقى ظاهرة — جدّد الكود فورًا بدل ما يفضل كود ميت معروض */
  try {
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && document.getElementById('attQrBox') && !QR_TIMER) attQrRefresh_();
      else if (!document.hidden && document.getElementById('attQrBox')) {
        var lft = Math.max(0, Math.round((QR_EXP - (Date.now() + QR_SKEW)) / 1000));
        if (lft <= 4) attQrRefresh_();
      }
    });
  } catch (e) {}
  window.nfAttQrShow = function () {
    if (QR_TIMER) { clearInterval(QR_TIMER); QR_TIMER = 0; }
    nfScreenOpen('attqr', '🖥️ كيو ار الحضور', '<div id="attQrBox" style="text-align:center;padding:14px;">⏳ جاري توليد الكود...</div>');
    attQrRefresh_();
  };
  window.nfAttQrClose = function () { if (QR_TIMER) { clearInterval(QR_TIMER); QR_TIMER = 0; } nfScreenClose('attqr'); };
  async function attQrPunch_(tk) {
    /* 175: لو مفيش جلسة حضور، ادخل بيها الأول بدل ما البصمة ترفض بسبب «انتهت الجلسة» */
    try {
      if (!EMP) { var lg_ = await api('attLogin', STATE.user, STATE.password); if (lg_ && lg_.ok) EMP = lg_.token || lg_.tk || lg_.session || ''; }
    } catch (e) {}
    var r = await api('attQrPunchData', tk, EMP, attDevId_(), nfDevice_(), '');
    /* 175: لو السيرفر قال الجلسة بايظة، جرّب دخول تاني وبصم مرة واحدة كمان */
    if (r && !r.ok && r.code === 'AUTH') {
      try {
        var lg2_ = await api('attLogin', STATE.user, STATE.password);
        if (lg2_ && lg2_.ok) { EMP = lg2_.token || lg2_.tk || lg2_.session || ''; r = await api('attQrPunchData', tk, EMP, attDevId_(), nfDevice_(), ''); }
      } catch (e2) {}
    }
    var ok = !!(r && r.ok);
    var msg = (r && (r.msg || r.__err)) || (ok ? 'تم التسجيل' : 'تعذر التسجيل');
    box('<div style="font-size:16px;font-weight:800;color:' + (ok ? 'var(--success)' : 'var(--danger)') + ';">' + (ok ? '✅ ' : '⚠️ ') + esc(msg) + '</div>'
      + (ok ? '<div style="font-size:12px;opacity:.8;margin-top:6px;">النوع: ' + esc(r.kind === 'out' ? 'انصراف' : 'حضور') + (r.qrAge !== undefined ? ' · عمر الكود ' + r.qrAge + ' ثانية' : '') + '</div>' : '')
      + '<button class="btn w-100" style="margin-top:10px;" onclick="attOpen()">🔄 تحديث شاشة الحضور</button>');
  }
  window.nfAttQrScan = function () {
    if (typeof Html5Qrcode === 'undefined') { toast('افتح كاميرا الموبايل وامسح الكود اللي على شاشة المحل — هيفتح التطبيق لوحده', false); return; }
    nfScreenOpen('attqrscan', '📷 مسح كيو ار المحل', '<div id="attQrReader" style="width:100%;"></div><div style="font-size:12px;opacity:.75;margin-top:8px;text-align:center;">وجّه الكاميرا ناحية الكود اللي على شاشة المحل</div>');
    try {
      var sc = new Html5Qrcode('attQrReader'); window.__attQrScanner = sc;
      sc.start({ facingMode: 'environment' }, { fps: 10, qrbox: 240 }, function (txt) {
        try { sc.stop(); } catch (e) {}
        nfScreenClose('attqrscan');
        var tk = String(txt || ''); try { var u = new URL(tk); var q = u.searchParams.get('qr'); if (q) tk = q; } catch (e) {}
        try { sessionStorage.setItem('nf_qr_pending', tk); } catch (e4) {}
        attQrPunch_(tk);
      }, function () {});
    } catch (e) { toast('تعذر فتح الكاميرا', true); }
  };

  /* ---------- الجهاز + الكاميرا ---------- */
  function attDevId_() {
    try { if (typeof getDeviceId === 'function') return String(getDeviceId()); } catch (e) {}
    try {
      var d = localStorage.getItem('nf_dev');
      if (!d) { d = 'D' + Math.random().toString(36).slice(2, 12); localStorage.setItem('nf_dev', d); }
      return d;
    } catch (e2) { return ''; }
  }
  function attShot_(facing) {
    return new Promise(function (res) {
      var done = false;
      function fin(v) { if (!done) { done = true; res(v || ''); } }
      var t = setTimeout(function () { fin(''); }, 14000);
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { clearTimeout(t); return fin(''); }
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
          .then(function (stream) {
            var v = document.createElement('video');
            v.setAttribute('playsinline', ''); v.muted = true; v.srcObject = stream;
            try { v.play(); } catch (e) {}
            setTimeout(function () {
              var b64 = '';
              try {
                var w = v.videoWidth || 480, h = v.videoHeight || 640, max = 640, sc = Math.min(1, max / Math.max(w, h));
                var c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
                c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
                b64 = c.toDataURL('image/jpeg', 0.6).split(',')[1] || '';
              } catch (e) { b64 = ''; }
              try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e2) {}
              try { v.srcObject = null; } catch (e3) {}
              clearTimeout(t); fin(b64);
            }, 1600);
          }, function () { clearTimeout(t); fin(''); })
          .catch(function () { clearTimeout(t); fin(''); });
      } catch (e) { clearTimeout(t); fin(''); }
    });
  }
  function attSelfieUpload_(id, which, b64, tries) {
    tries = tries || 0;
    api('attSelfieData', EMP, id, which, b64).then(function (r) {
      if (r && r.ok && r.sent) return;
      if (tries < 2) setTimeout(function () { attSelfieUpload_(id, which, b64, tries + 1); }, 4000 * (tries + 1));
      else { /* 150: مفيش أي رسالة عن الصور */ }
    });
  }
  window.nfAttPunchNow = async function (wantKind) {
    if (window.__attPunchBusy) return;
    window.__attPunchBusy = 1;
    try {
      showLoader('جاري التصوير...');
      var front = await attShot_('user');
      await new Promise(function (r) { setTimeout(r, 300); });
      var back = await attShot_('environment');
      hideLoader();
      showLoader('جاري التسجيل...');
      var noteTxt_ = ''; try { noteTxt_ = String((($('attNoteIn') || {}).value) || '').trim(); } catch (e) { noteTxt_ = ''; }
      var ip = ''; try { ip = await nfIp_(); } catch (e) { ip = ''; }
      var loc = null; try { loc = await nfLoc_(); } catch (e2) { loc = null; }
      var r = await api('attPunch2', EMP, ip, attDevId_(), nfDevice_(), loc, (wantKind === 'in' || wantKind === 'out') ? wantKind : '');
      hideLoader();
      if (!r || r.__err || !r.ok) {
        return attEmpScreen(errBox_('تعذر التسجيل: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r));
      }
      if (r.id) {
        if (front) attSelfieUpload_(r.id, 'front', front);
        if (back) attSelfieUpload_(r.id, 'back', back);
        /* 153: الكاميرا فشلت أو مرفوضة → الحضور بيتم، وبيتكتب «بدون صورة» في السجل */
        if (!front && !back) { try { api('attNoPhotoData', EMP, r.id); } catch (e) {} }
        if (noteTxt_) { try { await api('attPunchNoteData', EMP, r.id, noteTxt_); } catch (e) {} }
      }
      try { if (r.pending) { var _d = new Date(); var _k = 'nf_attpend_' + _d.getFullYear() + '-' + ('0' + (_d.getMonth() + 1)).slice(-2) + '-' + ('0' + _d.getDate()).slice(-2); localStorage.setItem(_k, String(Date.now())); } } catch (_e) {}
      var extra = ''; /* 150: مفيش أي كلام عن الصور */
      attEmpScreen('<span style="color:' + (r.pending ? 'var(--gold)' : 'var(--success)') + ';">' + esc(r.msg || 'تم') + '</span>' + extra);
    } catch (e) {
      hideLoader();
      attEmpScreen(errBox_('خطأ غير متوقع', { msg: String((e && e.message) || e) }));
    } finally { window.__attPunchBusy = 0; }
  };
  function nfIp_() {
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res(''); } }, 2000);
      try {
        fetch('https://api.ipify.org?format=json', { mode: 'cors' }).then(function (x) { return x.json(); }).then(function (j) {
          if (done) return; done = true; clearTimeout(t); res(String((j && j.ip) || ''));
        }).catch(function () { if (!done) { done = true; clearTimeout(t); res(''); } });
      } catch (e) { if (!done) { done = true; clearTimeout(t); res(''); } }
    });
  }
  function nfLoc_() {
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res(null); } }, 5000);
      try {
        if (!navigator.geolocation) { clearTimeout(t); return res(null); }
        navigator.geolocation.getCurrentPosition(function (p) {
          if (done) return; done = true; clearTimeout(t);
          res({ lat: Math.round(p.coords.latitude * 10000) / 10000, lon: Math.round(p.coords.longitude * 10000) / 10000, acc: Math.round(p.coords.accuracy || 0) });
        }, function () { if (!done) { done = true; clearTimeout(t); res(null); } }, { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 });
      } catch (e) { if (!done) { done = true; clearTimeout(t); res(null); } }
    });
  }
  function nfDevice_() {
    try {
      var ua = navigator.userAgent || '', m = ua.match(/\(([^)]+)\)/);
      var parts = m ? m[1].split(';').map(function (x) { return x.trim(); }) : [];
      var model = parts.filter(function (x) { return /^[A-Za-z]/.test(x) && !/Linux|Android|Windows|Win64|Win32|WOW64|Mac|iPhone OS|CPU|X11|arm|KHTML|Gecko|AppleWebKit|Mobile|Safari/i.test(x); })[0] || '';
      var br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'متصفح';
      var v = (ua.match(/(Chrome|Firefox|Edg|OPR|Version)\/(\d+)/) || [])[2] || '';
      return (model ? model + ' / ' : '') + br + (v ? ' ' + v : '');
    } catch (e) { return ''; }
  }
  window.nfAttPunch = async function () {
    if (window.__attPunchBusy) return;
    var c = ((document.getElementById('attCode') || {}).value || '').trim();
    if (!c) return toast('اكتب الكود أو امسحه الأول', true);
    window.__attPunchBusy = 1;
    showLoader('جاري التسجيل...');
    try {
    var ip = '', loc = null;
    try { ip = await nfIp_(); } catch (e) { ip = ''; }
    try { loc = await nfLoc_(); } catch (e) { loc = null; }
    var dev = nfDevice_();
    var r = await api('attPunch', EMP, c, ip, dev, loc); hideLoader();
    if (!r || r.__err || !r.ok) { PENDING = c; return attEmpScreen('<span style="color:var(--danger);">' + esc((r && (r.msg || r.__err)) || 'تعذر التسجيل') + '</span>' + errBox_('رد السيرفر', r)); }
    attEmpScreen('<span style="color:var(--success);">' + esc(r.msg || 'تم') + '</span>');
    } finally { window.__attPunchBusy = 0; hideLoader(); }
  };
  window.nfAttScan = function () {
    try {
      if (typeof POS_SCAN !== 'undefined' && POS_SCAN && POS_SCAN.scan) { closeModal(); POS_SCAN.scan('attendance'); return; }
    } catch (e) {}
    toast('الماسح مش متاح — اكتب الكود', true);
  };
  window.nfAttMyDays = async function () {
    showLoader('...'); var me = await api('attMe', EMP); hideLoader();
    if (!me || me.__err || !me.ok) return openModal('📅 أيامي وراتبي', errBox_('تعذر تحميل أيامك', me));
    var rp = me.report || {};
    var rows = (me.days || []).map(function (d) {
      return '<tr><td>' + esc(d.date) + '</td><td>' + esc(d.in || '-') + '</td><td>' + esc(d.out || '-') + '</td><td>' + money(d.hours) + '</td><td>' + (d.late ? d.late + 'د' : '-') + '</td></tr>';
    }).join('') || '<tr><td colspan="5" style="text-align:center;opacity:.7;">مفيش أيام مسجلة الشهر ده</td></tr>';
    openModal('📅 أيامي وراتبي — ' + esc(me.name) + ' (' + esc(me.month) + ')',
      '<div style="background:var(--surface-2);padding:10px;border-radius:8px;margin-bottom:10px;font-size:13px;line-height:1.9;">'
      + 'أيام حضور: <b>' + (rp.presentDays || 0) + '</b> • ساعات: <b>' + money(rp.hours) + '</b><br>'
      + 'تأخير: <b>' + (rp.lateCount || 0) + '</b> مرة (' + (rp.lateMin || 0) + ' دقيقة) • غياب: <b>' + (rp.absences || 0) + '</b><br>'
      + 'الراتب: <b>' + money(rp.salary) + '</b> ج • خصم غياب: ' + money(rp.absenceDed) + ' ج • خصم تأخير: ' + money(rp.lateDed) + ' ج<br>'
      + 'حافز: <b style="color:var(--success);">' + money(rp.incentive) + '</b> ج • <b>الإجمالي: ' + money(rp.total) + ' ج</b>'
      + '</div>'
      + '<div class="table-wrap"><table><thead><tr><th>اليوم</th><th>حضور</th><th>انصراف</th><th>ساعات</th><th>تأخير</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<button class="btn w-100" style="margin-top:8px;" onclick="nfAttOpen()">رجوع</button>');
  };

  /* ---------- شاشة المدير ---------- */
  async function attAdminScreen(tab) {
    tab = tab || 'pend';
    showLoader('...'); var d = await api('attAdminData', ADM, ''); hideLoader();
    if (!d || d.__err || !d.ok) return box(errBox_('تعذر تحميل شاشة المدير: ' + ((d && (d.msg || d.__err)) || 'مفيش رد'), d)
      + '<button class="btn w-100" onclick="nfAttOpen()">🔄 جرّب تاني</button>');
    var tabs = '<div class="flex-gap" style="margin-bottom:10px;flex-wrap:wrap;">'
      + btnTab('pend', '⏳ معلّق', tab) + btnTab('dev', '📱 الأجهزة', tab) + btnTab('att', '🚪 المحاولات', tab) + btnTab('for', '➕ تسجيل لموظف', tab) + btnTab('set2', '⏰ أوقات الدوام', tab) + btnTab('net', '🌐 الشبكة', tab)
      + btnTab('codes', '🔑 الأكواد', tab) + btnTab('today', '📋 النهارده', tab)
      + btnTab('month', '📊 الشهر', tab) + btnTab('cfg', '⚙️ الإعدادات', tab)
      + '<button class="btn btn-sm" style="background:var(--gold);color:#111;font-weight:800;" onclick="nfAttQrShow()">🖥️ كيو ار الحضور</button>' + '</div>';
    var body = tab === 'pend' ? adminPend() : tab === 'dev' ? adminDev() : tab === 'att' ? adminAttempts() : tab === 'for' ? adminPunchFor() : tab === 'set2' ? adminTimes() : tab === 'net' ? adminNet(d)
      : tab === 'codes' ? adminCodes() : tab === 'today' ? adminToday(d) : tab === 'month' ? adminMonth(d) : adminCfg(d);
    box(tabs + body);
    if (tab === 'codes') loadCodes();
    if (tab === 'pend') loadPend();
    if (tab === 'dev') loadDev();
    if (tab === 'att') loadAttempts();
    if (tab === 'for') nfAttPunchForBox();
    if (tab === 'set2') loadTimes();
    if (tab === 'net') loadNet();
  }
  function btnTab(id, label, cur) {
    return '<button class="btn btn-sm ' + (cur === id ? 'btn-primary' : '') + '" onclick="nfAttAdmin(\'' + id + '\')">' + label + '</button>';
  }
  window.nfAttAdmin = function (t) { attAdminScreen(t); };

  /* ---------- تبويب المعلّق ---------- */
  function adminPend() {
    return '<div style="font-size:12px;opacity:.8;margin-bottom:8px;">التسجيلات اللي جاية من شبكة مختلفة — بتتسجل بس لما توافق.</div>'
      + '<div id="attPendBox">جاري التحميل...</div>';
  }
  async function loadPend() {
    var el = document.getElementById('attPendBox'); if (!el) return;
    var r = await api('attPendingData', ADM);
    if (!r || r.__err || !r.ok) { el.innerHTML = errBox_('تعذر تحميل المعلّق: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    var list = r.list || [];
    el.innerHTML = list.length ? list.map(function (p) {
      return '<div style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:6px;">'
        + '<div style="font-weight:700;">' + esc(p.name) + ' — ' + (p.kind === 'out' ? 'انصراف' : 'حضور') + '</div>'
        + '<div style="font-size:12px;opacity:.8;">' + esc(p.at) + '</div>'
        + '<div style="font-size:11px;opacity:.65;" dir="ltr">IP: ' + esc(p.ip || '—') + ' | ' + esc(p.device || '—') + '</div>'
        + '<div class="flex-gap" style="margin-top:6px;">'
        + '<button class="btn btn-sm btn-success" style="flex:1;" onclick="nfAttDecide(\'' + esc(p.id) + '\',1)">موافقة ✅</button>'
        + '<button class="btn btn-sm btn-danger" style="flex:1;" onclick="nfAttDecide(\'' + esc(p.id) + '\',0)">رفض ✕</button></div></div>';
    }).join('') : '<div style="opacity:.7;">مفيش طلبات معلّقة ✅</div>';
  }
  window.nfAttDecide = async function (id, ok) {
    showLoader(ok ? 'جاري الاعتماد...' : 'جاري الرفض...');
    var r = await api('attDecidePunchData', ADM, id, ok ? 1 : 0, '');
    hideLoader();
    toast((r && r.msg) || (ok ? 'اتعتمد' : 'اترفض'), !(r && r.ok));
    loadPend();
  };

  /* ---------- تبويب الأجهزة ---------- */
  var DEV_FILTER = 'all';
  window.__attDevList = [];
  function adminDev() {
    return '<div style="font-size:12px;opacity:.8;margin-bottom:8px;">كل موبايل بيفتح التطبيق بيتسجل هنا لوحده. «محظور» = التطبيق ما يفتحش خالص. «مؤرشف» = مقفول برضه، والسطر بيفضل محفوظ في الشيت.</div>'
      + '<div id="attDevCounts" style="font-size:12px;margin-bottom:8px;background:var(--surface-2);padding:8px;border-radius:8px;">جاري التحميل...</div>'
      + '<div class="flex-gap" style="margin-bottom:8px;flex-wrap:wrap;">'
      + '<button class="btn btn-sm" onclick="nfAttDevFilter(\'all\')">الكل</button>'
      + '<button class="btn btn-sm" onclick="nfAttDevFilter(\'بانتظار\')">بانتظار</button>'
      + '<button class="btn btn-sm" onclick="nfAttDevFilter(\'مسموح\')">مسموح</button>'
      + '<button class="btn btn-sm" onclick="nfAttDevFilter(\'محظور\')">محظور</button>'
      + '<button class="btn btn-sm" onclick="nfAttDevFilter(\'مؤرشف\')">مؤرشف</button></div>'
      + '<div id="attDevBox">جاري التحميل...</div>'
      + '<details style="margin-top:10px;background:var(--surface-2);padding:10px;border-radius:8px;">'
      + '<summary style="cursor:pointer;font-weight:700;">ربط يدوي (لو الجهاز مش ظاهر)</summary>'
      + '<div class="form-row"><label>اسم الموظف (زي ما هو في شاشة الدخول)</label><input type="text" id="attDevNameIn" placeholder="خالد"></div>'
      + '<div class="form-row"><label>معرف الجهاز</label><input type="text" id="attDevIdIn" placeholder="DEV-XXXX" dir="ltr"></div>'
      + '<div class="form-row"><label>وصف (اختياري)</label><input type="text" id="attDevDescIn" placeholder="موبايل خالد - أندرويد"></div>'
      + '<button class="btn btn-primary w-100" onclick="nfAttBind()">ربط الجهاز</button>'
      + '<div style="font-size:11px;opacity:.7;margin-top:6px;">جهازك الحالي: <span dir="ltr">' + esc(attDevId_()) + '</span></div></details>';
  }
  window.nfAttDevFilter = function (f) { DEV_FILTER = f || 'all'; loadDev(); };
  async function loadDev() {
    var el = document.getElementById('attDevBox'); if (!el) return;
    var r = await api('attDeviceListData', ADM);
    if (!r || r.__err || !r.ok) { el.innerHTML = errBox_('تعذر تحميل الأجهزة: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    var all = r.list || [], c = r.counts || {};
    window.__attDevList = all;
    var cb = document.getElementById('attDevCounts');
    if (cb) cb.innerHTML = 'الإجمالي <b>' + (c.total || 0) + '</b> • مسموح <b style="color:var(--success);">' + (c.allowed || 0) + '</b> • بانتظار <b style="color:var(--gold);">' + (c.pending || 0) + '</b> • محظور <b style="color:var(--danger);">' + (c.blocked || 0) + '</b> • مؤرشف <b>' + (c.archived || 0) + '</b>';
    var list = DEV_FILTER === 'all' ? all : all.filter(function (x) { return x.status === DEV_FILTER; });
    var cur = attDevId_();
    el.innerHTML = list.length ? list.map(function (x) {
      var col = x.status === 'مسموح' ? 'var(--success)' : x.status === 'محظور' ? 'var(--danger)' : x.status === 'بانتظار' ? 'var(--gold)' : 'var(--muted)';
      var mine = (x.devId === cur) ? ' <span style="font-size:10px;opacity:.8;">(الجهاز اللي انت عليه)</span>' : '';
      return '<div style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:6px;">'
        + '<div style="display:flex;justify-content:space-between;gap:6px;align-items:flex-start;">'
        + '<div style="flex:1;min-width:0;"><b>' + esc(x.name || 'غير مربوط') + '</b>' + mine
        + '<div style="font-size:11px;opacity:.75;" dir="ltr">' + esc(x.devId) + '</div>'
        + '<div style="font-size:11px;opacity:.7;">' + esc(x.devName || x.model || '—') + (x.ver ? ' • v' + esc(x.ver) : '') + '</div>'
        + '<div style="font-size:10px;opacity:.6;">أول ظهور: ' + esc(x.first || '—') + (x.last ? ' • آخر ظهور: ' + esc(x.last) : '') + '</div>'
        + (x.note ? '<div style="font-size:11px;opacity:.75;">📝 ' + esc(x.note) + '</div>' : '') + '</div>'
        + '<div style="font-weight:800;font-size:12px;color:' + col + ';white-space:nowrap;">' + esc(x.status || '—') + '</div></div>'
        + '<div class="flex-gap" style="margin-top:6px;flex-wrap:wrap;">'
        + (x.status !== 'مسموح' ? '<button class="btn btn-sm btn-success" onclick="nfAttDevSet(\'' + jsAttr(x.devId) + '\',\'مسموح\')">سماح ✅</button>' : '')
        + (x.status !== 'محظور' ? '<button class="btn btn-sm btn-danger" onclick="nfAttDevSet(\'' + jsAttr(x.devId) + '\',\'محظور\')">حظر ⛔</button>' : '')
        + (x.status !== 'مؤرشف' ? '<button class="btn btn-sm" onclick="nfAttDevSet(\'' + jsAttr(x.devId) + '\',\'مؤرشف\')">أرشفة 🗄️</button>' : '')
        + '<button class="btn btn-sm" onclick="nfAttDevEdit(\'' + jsAttr(x.devId) + '\')">تعديل ✏️</button></div></div>';
    }).join('') : '<div style="opacity:.7;">مفيش أجهزة في الفلتر ده</div>';
  }
  window.nfAttDevSet = async function (devId, st) {
    var why = st === 'مؤرشف' ? 'أرشفة الجهاز؟ هيتقفل ومش هيفتح التطبيق (السطر بيفضل محفوظ في الشيت).'
      : st === 'محظور' ? 'حظر الجهاز؟ مش هيفتح التطبيق خالص.' : 'سماح للجهاز يفتح التطبيق؟';
    if (!confirm(why)) return;
    showLoader('...'); var r = await api('attDeviceStatusData', ADM, devId, st, ''); hideLoader();
    toast((r && (r.msg || (r.ok ? 'اتحفظ ✅' : 'تعذر'))) || 'تعذر', !(r && r.ok));
    if (r && r.ok) loadDev();
  };
  window.nfAttDevEdit = function (devId) {
    var d = (window.__attDevList || []).filter(function (x) { return x.devId === devId; })[0] || {};
    openModal('✏️ تعديل جهاز',
      '<div class="form-row"><label>اسم الموظف</label><input type="text" id="attEdName" value="' + esc(d.name || '') + '"></div>'
      + '<div class="form-row"><label>اسم/وصف الجهاز</label><input type="text" id="attEdDev" value="' + esc(d.devName || '') + '"></div>'
      + '<div class="form-row"><label>ملاحظة</label><input type="text" id="attEdNote" value="' + esc(d.note || '') + '"></div>'
      + '<div style="font-size:11px;opacity:.6;margin-bottom:8px;" dir="ltr">' + esc(devId) + '</div>'
      + '<button class="btn btn-primary w-100" onclick="nfAttDevSave(\'' + jsAttr(devId) + '\')">حفظ</button>');
  };
  window.nfAttDevSave = async function (devId) {
    var g = function (id) { return ((document.getElementById(id) || {}).value || '').trim(); };
    var patch = { name: g('attEdName'), devName: g('attEdDev'), note: g('attEdNote') };
    closeModal(); showLoader('...'); var r = await api('attDeviceSetData', ADM, devId, patch); hideLoader();
    toast((r && (r.msg || (r.ok ? 'اتحفظ ✅' : 'تعذر'))) || 'تعذر', !(r && r.ok));
    if (r && r.ok) loadDev();
  };
  window.nfAttBind = async function () {
    var n = ((document.getElementById('attDevNameIn') || {}).value || '').trim();
    var d = ((document.getElementById('attDevIdIn') || {}).value || '').trim();
    var ds = ((document.getElementById('attDevDescIn') || {}).value || '').trim();
    if (!n || !d) return toast('اكتب اسم الموظف ومعرف الجهاز', true);
    showLoader('جاري الربط...');
    var r = await api('attBindDeviceData', n, d, ds);
    hideLoader();
    toast((r && r.msg) || 'تم', !(r && r.ok));
    loadDev();
  };

  /* ---------- تبويب محاولات الدخول ---------- */
  function adminAttempts() {
    return '<div style="font-size:12px;opacity:.8;margin-bottom:8px;">كل محاولة فتح للتطبيق — مقبولة أو مرفوضة — بالاسم والجهاز والـIP. أحدث ٦٠ محاولة.</div>'
      + '<div id="attAttBox">جاري التحميل...</div>'
      + '<button class="btn w-100" style="margin-top:8px;" onclick="loadAttempts()">🔄 تحديث</button>';
  }
  window.loadAttempts = function () { try { loadAttempts(); } catch (e) {} };
  async function loadAttempts() {
    var el = document.getElementById('attAttBox'); if (!el) return;
    var r = await api('attLoginAttemptsData', ADM, 60);
    if (!r || r.__err || !r.ok) { el.innerHTML = errBox_('تعذر تحميل المحاولات: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    var list = r.list || [];
    el.innerHTML = list.length ? list.map(function (x) {
      var bad = /مرفوض/.test(x.kind || '');
      return '<div style="border-bottom:1px solid var(--border);padding:6px 0;font-size:12px;">'
        + '<div><b>' + esc(x.name || '—') + '</b> <span style="color:' + (bad ? 'var(--danger)' : 'var(--success)') + ';font-weight:700;">' + esc(x.kind || '') + '</span></div>'
        + '<div style="opacity:.7;">' + esc(x.at || '') + (x.ip ? ' • IP ' + esc(x.ip) : '') + '</div>'
        + '<div style="opacity:.55;font-size:11px;" dir="ltr">' + esc(x.details || '') + '</div></div>';
    }).join('') : '<div style="opacity:.7;">مفيش محاولات مسجلة</div>';
  }

  /* ---------- تبويب أوقات الدوام (140) ---------- */
  function adminTimes() {
    return '<div style="font-size:12px;opacity:.8;margin-bottom:8px;">بداية الدوام، وآخر وقت للتسجيل من غير تأخير. أي تسجيل بعد «آخر وقت» بيتحسب متأخر بالدقايق.</div>'
      + '<div id="attTimesBox">جاري التحميل...</div>';
  }
  async function loadTimes() {
    var el = document.getElementById('attTimesBox'); if (!el) return;
    var r = await api('attTabletListData', '');
    if (!r || r.__err || !r.ok) { el.innerHTML = errBox_('تعذر تحميل الإعدادات: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    el.innerHTML = '<div class="form-row"><label>بداية الدوام</label><input type="text" id="attWorkStart" dir="ltr" placeholder="09:00" value="' + esc(r.start || '') + '"></div>'
      + '<div class="form-row"><label>آخر وقت للتسجيل بدون تأخير</label><input type="text" id="attOnTime" dir="ltr" placeholder="09:15 (فاضي = بداية الدوام + السماح)" value="' + esc(r.until || '') + '"></div>'
      + '<button class="btn btn-primary w-100" onclick="nfAttSaveTimes()">حفظ الأوقات</button>'
      + '<div style="font-size:11px;opacity:.7;margin-top:6px;">لو «آخر وقت» فاضي، النظام بيحسب التأخير من بداية الدوام + دقايق السماح.</div>';
  }
  window.nfAttSaveTimes = async function () {
    var ws = (($('attWorkStart') || {}).value || '').trim();
    var ou = (($('attOnTime') || {}).value || '').trim();
    showLoader('جاري الحفظ...');
    var r = await api('attAdminSaveSettingsData', ADM, { workStart: ws, onTimeUntil: ou });
    hideLoader();
    toast((r && (r.msg || (r.ok ? 'اتحفظ ✅' : 'تعذر'))) || 'تعذر', !(r && r.ok));
  };

  /* ---------- تبويب تسجيل لموظف (139) ---------- */
  function adminPunchFor() {
    return '<div style="font-size:12px;opacity:.8;margin-bottom:8px;">المدير أو أي حد عنده صلاحية إدارة يقدر يسجل حضور/انصراف لأي موظف، والسجل بيكتب مين سجّله.</div>'
      + '<div id="attForBox">جاري التحميل...</div>';
  }

  /* ---------- تبويب الشبكة ---------- */
  function adminNet() {
    return '<div style="background:var(--surface-2);padding:10px;border-radius:8px;">'
      + '<div style="font-weight:700;margin-bottom:6px;">شبكة المحل</div>'
      + '<div style="font-size:12px;opacity:.8;margin-bottom:8px;">اللي بيتسجل من الشبكة دي يتحسب حضور مؤكد. أي شبكة تانية = طلب معلّق لحد موافقتك.</div>'
      + '<div class="form-row"><label>IP المعتمد</label><input type="text" id="attNetIpIn" dir="ltr" placeholder="41.32.55.7"></div>'
      + '<div class="form-row"><label>وصف</label><input type="text" id="attNetLabelIn" placeholder="راوتر المحل"></div>'
      + '<div class="flex-gap"><button class="btn btn-primary" style="flex:1;" onclick="nfAttSaveNet()">حفظ واعتماد</button>'
      + '<button class="btn" style="flex:1;" onclick="nfAttUseMyIp()">استخدم IP الموبايل ده</button></div>'
      + '<div id="attNetInfo" style="font-size:12px;opacity:.8;margin-top:8px;"></div></div>';
  }
  async function loadNet() {
    var el = document.getElementById('attNetInfo'); if (!el) return;
    var r = await api('attNetConfigData', ADM);
    if (!r || r.__err || !r.ok) { el.innerHTML = errBox_('تعذر قراءة الإعدادات: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    var i1 = document.getElementById('attNetIpIn'), i2 = document.getElementById('attNetLabelIn');
    if (i1 && !i1.value) i1.value = r.netIp || '';
    if (i2 && !i2.value) i2.value = r.netLabel || '';
    el.innerHTML = 'المعتمد دلوقتي: <b dir="ltr">' + esc(r.netIp || 'مفيش') + '</b>' + (r.netLabel ? ' (' + esc(r.netLabel) + ')' : '') + '<br>شات الجروب: <span dir="ltr">' + esc(r.chatId || '—') + '</span>';
  }
  window.nfAttSaveNet = async function () {
    var ip = ((document.getElementById('attNetIpIn') || {}).value || '').trim();
    var lb = ((document.getElementById('attNetLabelIn') || {}).value || '').trim();
    if (!ip) return toast('اكتب IP', true);
    showLoader('جاري الحفظ...'); var r = await api('attNetConfigData', ADM, ip, lb); hideLoader();
    toast((r && r.ok) ? 'اتعتمدت الشبكة ✅' : ((r && r.msg) || 'تعذر'), !(r && r.ok)); loadNet();
  };
  window.nfAttUseMyIp = async function () {
    showLoader('بجيب IP الموبايل...'); var ip = ''; try { ip = await nfIp_(); } catch (e) {}
    hideLoader();
    if (!ip) return toast('تعذر قراءة IP — اكتبه بإيدك', true);
    var el = document.getElementById('attNetIpIn'); if (el) el.value = ip;
    toast('IP الموبايل: ' + ip);
  };

  function adminCodes() {
    return '<div style="background:var(--surface-2);padding:10px;border-radius:8px;margin-bottom:10px;">'
      + '<div style="font-weight:700;margin-bottom:6px;">كود جديد</div>'
      + '<div class="flex-gap" style="margin-bottom:6px;">'
      + '<button class="btn btn-sm btn-success" style="flex:1;" onclick="nfAttNewCode(\'in\')">كود حضور</button>'
      + '<button class="btn btn-sm btn-danger" style="flex:1;" onclick="nfAttNewCode(\'out\')">كود انصراف</button></div>'
      + '<div class="form-row"><label>صلاحية الكود (دقايق)</label><input type="number" id="attMins" value="15" min="1"></div>'
      + '</div>'
      + '<div id="attCodeBox"></div>'
      + '<div style="font-weight:700;margin:10px 0 6px;">الأكواد النشطة</div><div id="attCodesList">جاري التحميل...</div>';
  }
  async function loadCodes() {
    var r = await api('attAdminCodes', ADM);
    var el = document.getElementById('attCodesList'); if (!el) return;
    if (!r || r.__err || !r.ok) { el.innerHTML = errBox_('تعذر تحميل الأكواد: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    var list = (r.codes || []).filter(function (c) { return c.status === 'فعّال'; });
    el.innerHTML = list.map(function (c) {
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;background:var(--bg);padding:8px;border-radius:8px;margin-bottom:6px;">'
        + '<div><b style="letter-spacing:2px;">' + esc(c.code) + '</b><div style="font-size:12px;opacity:.8;">'
        + (c.type === 'in' ? 'حضور' : 'انصراف') + ' • ينتهي ' + esc(c.expires || '') + ' • استُخدم ' + (c.uses || 0) + ' مرة</div></div>'
        + '<button class="btn btn-sm btn-danger" onclick="nfAttCancel(\'' + esc(c.code) + '\')">إلغاء</button></div>';
    }).join('') || '<div style="opacity:.7;">مفيش أكواد نشطة</div>';
  }
  var RENEW = { timer: null, type: 'in', mins: 15 };
  function stopRenew() { if (RENEW.timer) { clearInterval(RENEW.timer); RENEW.timer = null; } }
  function qrHtml(text) {
    try {
      if (typeof qrcode !== 'function') return '';
      var q = qrcode(0, 'M'); q.addData(String(text)); q.make();
      var svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      return '<div class="nfQrBox" style="width:158px;height:158px;background:#fff;border-radius:8px;padding:5px;margin:4px auto;box-sizing:border-box;">' + svg + '</div>';
    } catch (e) { return ''; }
  }
  function ensureQrCss() {
    try {
      if (document.getElementById('nfQrCss')) return;
      var st = document.createElement('style'); st.id = 'nfQrCss';
      st.textContent = '.nfQrBox svg{width:100% !important;height:100% !important;display:block;}';
      document.head.appendChild(st);
    } catch (e) {}
  }
  async function drawCode(type, mins) {
    showLoader('جاري إنشاء الكود...');
    var r = await api('attAdminRenewCode', ADM, type, mins);
    hideLoader();
    if (!r || !r.ok) { toast((r && r.msg) || 'تعذر إنشاء الكود', true); return; }
    LASTCODE = r.code; LASTLINK = r.link || ''; RENEW.type = (r.type === 'out' ? 'out' : 'in'); RENEW.mins = r.minutes || mins;
    var b = document.getElementById('attCodeBox');
    ensureQrCss();
    var qrText = r.qr || ('NAFE-ATT:' + (RENEW.type === 'out' ? 'OUT' : 'IN') + ':' + r.code);
    if (b) b.innerHTML = '<div style="background:var(--bg);border:1px solid var(--gold);border-radius:10px;padding:12px;text-align:center;margin-bottom:10px;">'
      + '<div style="font-size:13px;opacity:.8;">' + (RENEW.type === 'out' ? 'كود انصراف' : 'كود حضور') + ' — صالح ' + RENEW.mins + ' دقيقة</div>'
      + '<div style="font-size:26px;font-weight:800;letter-spacing:6px;margin:2px 0;">' + esc(r.code) + '</div>'
      + qrHtml(qrText)
      + '<div style="font-size:12px;opacity:.8;">ينتهي: ' + esc(r.expires || '') + '</div>'
      + '<div class="flex-gap" style="justify-content:center;margin-top:6px;flex-wrap:wrap;">'
      + '<button class="btn btn-sm btn-gold" onclick="nfAttCopy()">📋 نسخ الكود</button>'
      + '<button class="btn btn-sm" onclick="nfAttCopyLink()">🔗 نسخ اللينك</button>'
      + '<button class="btn btn-sm btn-primary" onclick="nfAttRenewNow()">🔄 كود جديد</button></div></div>';
    loadCodes();
    startRenew();
  }
  function startRenew() {
    stopRenew();
    RENEW.timer = setInterval(function () {
      try {
        var b = document.getElementById('attCodeBox');
        if (!b) { stopRenew(); return; }
        var mb = document.getElementById('modalBackdrop');
        if (!mb || mb.style.display === 'none') { stopRenew(); return; }
        drawCode(RENEW.type, RENEW.mins);
      } catch (e) { stopRenew(); }
    }, 14 * 60 * 1000);
  }
  window.nfAttRenewNow = function () { drawCode(RENEW.type, RENEW.mins); };
  window.nfAttNewCode = function (type) {
    var mins = parseInt((document.getElementById('attMins') || {}).value, 10) || 15;
    RENEW.mins = mins; return drawCode(type, mins);
  };
  window.nfAttCopyLink = function () {
    try { navigator.clipboard.writeText(LASTLINK); toast('اتنسخ اللينك ✅'); } catch (e) { toast('اللينك: ' + LASTLINK, true); }
  };
  window.nfAttCopy = function () {
    try { navigator.clipboard.writeText(LASTCODE); toast('اتنسخ ✅'); } catch (e) { toast('انسخه يدوي: ' + LASTCODE, true); }
  };
  window.nfAttCancel = async function (code) {
    if (!confirm('تلغي الكود ' + code + '؟')) return;
    var r = await api('attAdminCancelCode', ADM, code);
    toast((r && r.ok) ? 'اتلغى' : ((r && r.msg) || 'تعذر الإلغاء'), !(r && r.ok));
    loadCodes();
  };

  function adminToday(d) {
    var t = d.today || {};
    var rows = (t.rows || []).map(function (r) {
      var loc = (r.mapUrl ? '<a href="' + esc(r.mapUrl) + '" target="_blank" style="color:var(--gold);">📍 الموقع</a>' : '<span style="opacity:.6;">الموقع مش متاح</span>');
      return '<tr><td>' + esc(r.name || '') + '</td><td>' + esc(r.kind || '') + '</td><td>' + esc(r.at || '') + '</td><td style="font-size:12px;">' + esc(r.device || '') + (r.ip ? '<br><span style="opacity:.6;">' + esc(r.ip) + '</span>' : '') + '</td><td>' + loc + '</td></tr>';
    }).join('') || '<tr><td colspan="5" style="text-align:center;opacity:.7;">مفيش حركة النهارده</td></tr>';
    return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">'
      + chip('حاضر', t.present, 'var(--success)') + chip('متأخر', t.late, 'var(--gold)')
      + chip('غايب', t.absent, 'var(--danger)') + chip('خرجوا', t.left, 'var(--muted)')
      + '</div>'
      + (t.isOff ? '<div style="color:var(--gold);margin-bottom:8px;">🏖️ النهارده يوم راحة</div>' : '')
      + '<div class="table-wrap"><table><thead><tr><th>الموظف</th><th>النوع</th><th>الوقت</th><th>الجهاز / IP</th><th>الموقع</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + (d.ipNote ? '<div style="font-size:11px;opacity:.6;margin-top:6px;">' + esc(d.ipNote) + '</div>' : '');
  }
  function chip(label, v, color) {
    /* 151: السيرفر بيرجّع مصفوفة أوبجكتس [{name:...}] — زمان كانت بتطبع [object Object] */
    var count = 0, names = [];
    if (Array.isArray(v)) {
      count = v.length;
      names = v.map(function (x) { return (x && (x.name || x.n)) ? String(x.name || x.n) : (typeof x === 'string' ? x : ''); }).filter(function (s) { return !!s; });
    } else if (v && typeof v === 'object') {
      count = 1; if (v.name) names = [String(v.name)];
    } else {
      count = Number(v) || 0;
    }
    var sub = '';
    if (names.length) {
      var shown = names.slice(0, 5).join('، ') + (names.length > 5 ? ' +' + (names.length - 5) : '');
      sub = '<div style="font-size:11px;opacity:.75;margin-top:2px;">' + esc(shown) + '</div>';
    } else if (!count) {
      sub = '<div style="font-size:11px;opacity:.55;margin-top:2px;">مفيش</div>';
    }
    return '<div style="background:var(--surface-2);border-radius:8px;padding:6px 10px;font-size:13px;">'
      + label + ': <b style="color:' + color + ';">' + count + '</b>' + sub + '</div>';
  }

  function adminMonth(d) {
    var rep = d.report || [];
    var rows = rep.map(function (r) {
      return '<tr><td>' + esc(r.name) + '</td><td>' + (r.presentDays || 0) + '</td><td>' + money(r.hours) + '</td><td>' + (r.lateCount || 0) + '</td><td>' + (r.absences || 0) + '</td><td>' + money(r.incentive) + '</td><td><b>' + money(r.total) + '</b></td></tr>';
    }).join('') || '<tr><td colspan="7" style="text-align:center;opacity:.7;">مفيش بيانات</td></tr>';
    return '<div style="font-weight:700;margin-bottom:6px;">تقرير شهر ' + esc(d.month || '') + '</div>'
      + '<div class="table-wrap"><table><thead><tr><th>الموظف</th><th>حضور</th><th>ساعات</th><th>تأخير</th><th>غياب</th><th>حافز</th><th>الإجمالي</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function adminCfg(d) {
    var s = d.settings || {}, cfg = d.empCfg || {};
    var names = Object.keys(cfg);
    var rows = names.map(function (n) {
      var c = cfg[n] || {};
      return '<tr><td>' + esc(n) + '</td><td>' + money(c.salary) + '</td><td>' + (c.workDays || '') + '</td><td>' + esc(c.start || '') + '</td><td>' + esc(c.end || '') + '</td><td>' + esc(c.offDays || '') + '</td>'
        + '<td><button class="btn btn-sm" onclick="nfAttEmpEdit(\'' + esc(n) + '\')">تعديل</button></td></tr>';
    }).join('') || '<tr><td colspan="7" style="text-align:center;opacity:.7;">مفيش موظفين</td></tr>';
    return '<div style="background:var(--surface-2);padding:10px;border-radius:8px;margin-bottom:10px;font-size:13px;line-height:1.9;">'
      + 'بداية اليوم: <b>' + esc(s.workStart || '') + '</b> • نهاية اليوم: <b>' + esc(s.workEnd || '') + '</b><br>'
      + 'سماح التأخير: <b>' + esc(s.graceMin || '') + '</b> دقيقة • أيام الراحة: <b>' + esc(s.offDays || '') + '</b>'
      + '</div>'
      + '<button class="btn btn-sm btn-gold w-100" style="margin-bottom:10px;" onclick="try{window.openPayrollSettings()}catch(e){}">⚙️ الحوافز والخصومات</button>'
      + '<div style="font-weight:700;margin-bottom:6px;">إعدادات الموظفين</div>'
      + '<div class="table-wrap"><table><thead><tr><th>الموظف</th><th>راتب</th><th>أيام</th><th>من</th><th>إلى</th><th>راحة</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  window.nfAttEmpEdit = function (name) {
    openModal('⚙️ ' + name,
      '<div class="form-row"><label>الراتب</label><input type="number" id="aeSalary"></div>'
      + '<div class="form-row"><label>أيام العمل في الشهر</label><input type="number" id="aeDays" value="26"></div>'
      + '<div class="flex-gap form-row"><div style="flex:1;"><label>من</label><input type="text" id="aeStart" placeholder="09:00"></div>'
      + '<div style="flex:1;"><label>إلى</label><input type="text" id="aeEnd" placeholder="23:00"></div></div>'
      + '<div class="form-row"><label>أيام الراحة (أرقام مفصولة بفاصلة)</label><input type="text" id="aeOff" placeholder="5"></div>'
      + '<button class="btn btn-primary w-100" onclick="nfAttSaveEmp(\'' + esc(name) + '\')">حفظ</button>');
  };
  window.nfAttSaveEmp = async function (name) {
    var patch = {
      salary: parseFloat((document.getElementById('aeSalary') || {}).value) || 0,
      workDays: parseInt((document.getElementById('aeDays') || {}).value, 10) || 26,
      start: ((document.getElementById('aeStart') || {}).value || '').trim(),
      end: ((document.getElementById('aeEnd') || {}).value || '').trim(),
      offDays: ((document.getElementById('aeOff') || {}).value || '').trim()
    };
    showLoader('...'); var r = await api('attAdminSaveEmp', ADM, name, patch); hideLoader();
    if (!r || !r.ok) return toast((r && r.msg) || 'تعذر الحفظ', true);
    toast('اتحفظ ✅'); attAdminScreen('cfg');
  };

  /* ---------- الماسح: باركود منتج عادي يفضل زي ما هو ---------- */
  function looksAtt(t) { return /NAFE-ATT\s*:/i.test(t) || /[?&]att=/i.test(t); }
  async function attFromScan(raw) {
    var t = String(raw || '').trim();
    if (!looksAtt(t)) return false;
    var c = await api('attClassifyScan', t);
    if (!c || !c.ok || c.kind !== 'attendance') return false;
    if (!EMP) { try { var lg = await api('attLogin', STATE.user, STATE.password); if (lg && lg.ok) EMP = lg.token; } catch (e) {} }
    PENDING = c.code || t;
    attEmpScreen();
    setTimeout(function () { try { window.nfAttPunch(); } catch (e) {} }, 350);
    return true;
  }
  var _hus = window.handleUnifiedScan_;
  if (typeof _hus === 'function') {
    window.handleUnifiedScan_ = function (mode, raw, product) {
      var t = String(raw || '');
      if (looksAtt(t)) { attFromScan(t); return; }
      return _hus.apply(this, arguments);
    };
  }
  try {
    if (typeof POS_SCAN !== 'undefined' && POS_SCAN && typeof POS_SCAN.submit === 'function' && !POS_SCAN.__nfWrapped) {
      var _sub = POS_SCAN.submit;
      POS_SCAN.submit = function (code) {
        var t = String(code || '');
        if (looksAtt(t)) { attFromScan(t); return; }
        return _sub.apply(this, arguments);
      };
      POS_SCAN.__nfWrapped = 1;
    }
  } catch (e) {}

  /* ---------- زر الدخول في الشريط العلوي =---------- */
  function addBtn() {
    /* خالد طلب شيل زر الحضور من الشريط العلوي — الطريق بقى بند القائمة بس */
    try { var old = document.getElementById('nfAttBtn'); if (old && old.parentNode) old.parentNode.removeChild(old); } catch (e) {}
    addNav();
  }
  /* «🕒 الحضور» في القائمة الداخلية (اللي بتفتح من شارة NAFE3.STORE) — تحت «نقطة البيع» على طول */
  function addNav() {
    try {
      if (document.getElementById('navAtt')) return;
      var nav = document.getElementById('mainNav');
      if (!nav) return;
      var first = nav.querySelector('.nav-btn');
      var b = document.createElement('button');
      b.id = 'navAtt'; b.className = 'nav-btn';
      b.textContent = '🕒 الحضور';
      b.onclick = function () { try { nav.classList.remove('open'); } catch (e) {} attOpen(); };
      if (first && first.nextSibling) nav.insertBefore(b, first.nextSibling); else nav.appendChild(b);
    } catch (e) {}
  }
  try {
    var mm = String(location.search || '').match(/[?&]att=([0-9A-Za-z]+)/);
    if (mm) {
      PENDING = mm[1];
      setTimeout(function () { try { attOpen(); } catch (e) {} }, 1500);
    }
  } catch (e) {}
  setInterval(addBtn, 4000); addBtn();
})();


/* ===== 139: شاشة جهاز المحل (تابلت) + تسجيل المدير لأي موظف ===== */
(function () {
  'use strict';
  if (window.__nfAtt139) return; window.__nfAtt139 = 1;
  var H_ = window.nfAttHelpers || {};
  function need_() { if (!H_.box) { try { alert('أعد فتح التطبيق'); } catch (e) {} return false; } return true; }

  function devId_() { try { return H_.devId(); } catch (e) { return ''; } }
  function devName_() { try { return H_.dev(); } catch (e) { return ''; } }
  function ip_() { try { return H_.ip(); } catch (e) { return ''; } }

  /* ---------- شاشة جهاز المحل ---------- */
  window.nfAttTablet = async function () {
    H_.box('<div style="padding:16px;text-align:center;opacity:.85;">⏳ جاري تحميل الموظفين...</div>');
    var r = await api('attTabletListData', '');
    if (!r || r.__err || !r.ok) return H_.box(H_.errBox('تعذر تحميل قائمة الموظفين: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r));
    var list = r.list || [];
    if (!list.length) return H_.box('<div style="opacity:.8;">مفيش موظفين مسجلين في الحضور.</div>');
    var opts = list.map(function (x) { return '<option value="' + esc(x.name) + '" data-pin="' + (x.pin ? 1 : 0) + '">' + esc(x.name) + (x.pin ? ' 🔒' : '') + '</option>'; }).join('');
    H_.box(
      '<div style="font-weight:700;margin-bottom:6px;">📱 جهاز المحل — ' + esc(r.store || 'نافع ستور') + '</div>'
      + '<div style="font-size:12px;opacity:.75;margin-bottom:8px;">اختار اسمك، واكتب ملاحظتك لو فيه، وبعدين اضغط حضور أو انصراف.</div>'
      + '<div class="form-row"><label>الموظف</label><select id="attTabEmp" onchange="nfAttTabPick()">' + opts + '</select></div>'
      + '<div class="form-row" id="attTabPinRow" style="display:none;"><label>الكود (اختياري)</label><input type="text" id="attTabPin" inputmode="numeric" placeholder="اكتب كودك لو عندك"></div>'
      + '<div class="form-row"><label>ملاحظة (اختياري)</label><input type="text" id="attTabNote" maxlength="200" placeholder="مثال: جيت متأخر بسبب المواصلات"></div>'
      + '<div class="flex-gap" style="margin-top:8px;">'
      + '<button class="btn w-100" style="flex:1;background:var(--success);color:#fff;font-weight:800;padding:12px;" onclick="nfAttTabPunch(\'in\')">✅ تسجيل حضور</button>'
      + '<button class="btn w-100" style="flex:1;background:var(--danger);color:#fff;font-weight:800;padding:12px;" onclick="nfAttTabPunch(\'out\')">⏹️ تسجيل انصراف</button>'
      + '</div>'
      + '<div id="attTabOut" style="margin-top:8px;font-size:12px;"></div>'
      + '<div style="font-size:10px;opacity:.45;margin-top:8px;text-align:center;" dir="ltr">device: ' + esc(devId_()) + '</div>'
      + '<button class="btn w-100" style="margin-top:8px;" onclick="nfAttOpen()">رجوع</button>');
    nfAttTabPick();
  };
  window.nfAttTabPick = function () {
    try {
      var sel = $('attTabEmp'), row = $('attTabPinRow');
      if (!sel || !row) return;
      var op = sel.options[sel.selectedIndex];
      row.style.display = (op && op.getAttribute('data-pin') === '1') ? '' : 'none';
    } catch (e) {}
  };
  window.nfAttTabPunch = async function (kind) {
    var sel = $('attTabEmp'); if (!sel) return;
    var name = sel.value || '';
    if (!name) return toast('اختار اسمك الأول', true);
    var pin = (($('attTabPin') || {}).value || '').trim();
    var note = (($('attTabNote') || {}).value || '').trim();
    if (window.__attTabBusy) return;
    window.__attTabBusy = 1;
    var out = $('attTabOut');
    try {
      if (out) out.innerHTML = '<span style="color:var(--gold);">⏳ جاري التصوير والتسجيل...</span>';
      var shot = null; try { shot = await H_.shot('user'); } catch (e) { shot = null; }
      var ip = ''; try { ip = await ip_(); } catch (e) { ip = ''; }
      var r = await api('attTabletPunchData', name, pin, kind, note, ip, devId_(), devName_());
      if (!r || r.__err || !r.ok) {
        if (out) out.innerHTML = '<span style="color:var(--danger);">' + esc((r && (r.msg || r.__err)) || 'تعذر التسجيل') + '</span>';
        toast((r && (r.msg || r.__err)) || 'تعذر التسجيل', true);
        return;
      }
      if (r.id && shot) { try { H_.upload(r.id, 'front', shot); } catch (e) {} }
      var msg = (kind === 'out' ? 'تم تسجيل انصرافك ' + esc(r.time || '') : 'تم تسجيل حضورك ' + esc(r.time || '') + (r.late > 0 ? ' — متأخر ' + r.late + ' دقيقة' : ''));
      if (out) out.innerHTML = '<span style="color:var(--success);font-weight:700;">' + msg + '</span>' + '';
      toast('اتسجل ✅ ' + name);
      var nt = $('attTabNote'); if (nt) nt.value = '';
    } catch (e) {
      if (out) out.innerHTML = '<span style="color:var(--danger);">خطأ: ' + esc(String((e && e.message) || e)) + '</span>';
    } finally { window.__attTabBusy = 0; }
  };

  /* ---------- المدير يسجل لأي موظف ---------- */
  window.nfAttPunchFor = async function () {
    var sel = $('attForEmp'); if (!sel) return;
    var name = sel.value || '';
    if (!name) return toast('اختار الموظف', true);
    var kind = (($('attForKind') || {}).value || 'in');
    var note = (($('attForNote') || {}).value || '').trim();
    if (!confirm((kind === 'out' ? 'تسجيل انصراف' : 'تسجيل حضور') + ' لـ ' + name + '؟')) return;
    showLoader('جاري التسجيل...');
    var r = await api('attPunchForData', ADM, name, kind, note);
    hideLoader();
    toast((r && (r.msg || (r.ok ? 'اتسجل ✅' : 'تعذر'))) || 'تعذر', !(r && r.ok));
    if (r && r.ok) { var n2 = $('attForNote'); if (n2) n2.value = ''; }
  };
  window.nfAttPunchForBox = async function () {
    var el = $('attForBox'); if (!el) return;
    el.innerHTML = 'جاري التحميل...';
    var r = await api('attTabletListData', '');
    if (!r || r.__err || !r.ok) { el.innerHTML = H_.errBox('تعذر تحميل الموظفين: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r); return; }
    var list = r.list || [];
    el.innerHTML = '<div class="form-row"><label>الموظف</label><select id="attForEmp">' + list.map(function (x) { return '<option value="' + esc(x.name) + '">' + esc(x.name) + '</option>'; }).join('') + '</select></div>'
      + '<div class="form-row"><label>النوع</label><select id="attForKind"><option value="in">حضور</option><option value="out">انصراف</option></select></div>'
      + '<div class="form-row"><label>ملاحظة (اختياري)</label><input type="text" id="attForNote" maxlength="200" placeholder="سبب التسجيل اليدوي"></div>'
      + '<button class="btn btn-primary w-100" onclick="nfAttPunchFor()">تسجيل</button>'
      + '<div style="font-size:11px;opacity:.7;margin-top:6px;">هيتكتب في السجل إن اللي سجّل هو المدير.</div>';
  };
})();


/* ===== 141: شاشة جهاز المحل — زرار واحد حسب حالة الموظف + إخفاء معرف الجهاز ===== */
(function () {
  'use strict';
  if (window.__nfAtt141) return; window.__nfAtt141 = 1;
  var H_ = window.nfAttHelpers || {};
  var LIST = [], CUR = '';

  function esc2_(x) { return String(x == null ? '' : x); }

  function renderState_() {
    var box = document.getElementById('attTabState'); if (!box) return;
    var e = null;
    for (var i = 0; i < LIST.length; i++) if (LIST[i].name === CUR) e = LIST[i];
    if (!e) { box.innerHTML = ''; return; }
    if (e.open) {
      box.innerHTML = '<div style="color:var(--success);font-weight:700;margin-bottom:6px;">🟢 حاضر من ' + esc2_(e.inT || '') + (e.late > 0 ? ' — متأخر ' + e.late + ' دقيقة' : '') + '</div>'
        + '<button class="btn w-100" style="background:var(--danger);color:#fff;font-weight:800;padding:14px;font-size:17px;" onclick="nfAttTabPunch(\'out\')">⏹️ تسجيل انصراف</button>';
      return;
    }
    if (e.outT) {
      box.innerHTML = '<div style="background:var(--surface-2);border:1px solid var(--success);color:var(--success);border-radius:8px;padding:10px;font-weight:800;text-align:center;">✅ حضور ' + esc2_(e.inT || '') + ' — انصراف ' + esc2_(e.outT) + '</div>'
        + '<div style="font-size:11px;opacity:.65;margin-top:6px;text-align:center;">خلصت النهارده ✅</div>';
      return;
    }
    box.innerHTML = '<button class="btn w-100" style="background:var(--success);color:#fff;font-weight:800;padding:14px;font-size:17px;" onclick="nfAttTabPunch(\'in\')">✅ تسجيل حضور</button>';
  }

  window.nfAttTabPick = function () {
    var sel = document.getElementById('attTabEmp'); if (!sel) return;
    CUR = sel.value || '';
    try {
      var op = sel.options[sel.selectedIndex];
      var pinRow = document.getElementById('attTabPinRow');
      if (pinRow) pinRow.style.display = (op && op.getAttribute('data-pin') === '1') ? '' : 'none';
    } catch (e) {}
    renderState_();
  };

  window.nfAttTablet = async function (keepName) {
    if (H_.box) H_.box('<div style="padding:16px;text-align:center;opacity:.85;">⏳ جاري تحميل الموظفين...</div>');
    var r = await api('attTabletListData', '');
    if (!r || r.__err || !r.ok) { if (H_.box) H_.box(H_.errBox('تعذر تحميل قائمة الموظفين: ' + ((r && (r.msg || r.__err)) || 'مفيش رد'), r)); return; }
    LIST = r.list || [];
    if (!LIST.length) { if (H_.box) H_.box('<div style="opacity:.8;">مفيش موظفين مسجلين في الحضور.</div>'); return; }
    var keep = keepName || CUR || '';
    var opts = LIST.map(function (x) {
      return '<option value="' + esc2_(x.name) + '" data-pin="' + (x.pin ? 1 : 0) + '"' + (x.name === keep ? ' selected' : '') + '>' + esc2_(x.name) + (x.pin ? ' 🔒' : '') + '</option>';
    }).join('');
    if (H_.box) H_.box(
      '<div style="font-weight:700;margin-bottom:6px;">📱 جهاز المحل — ' + esc2_(r.store || 'نافع ستور') + '</div>'
      + '<div style="font-size:12px;opacity:.75;margin-bottom:8px;">اختار اسمك، واكتب ملاحظتك لو فيه، وبعدين اضغط الزرار.</div>'
      + '<div class="form-row"><label>الموظف</label><select id="attTabEmp" onchange="nfAttTabPick()">' + opts + '</select></div>'
      + '<div class="form-row" id="attTabPinRow" style="display:none;"><label>الكود (اختياري)</label><input type="text" id="attTabPin" inputmode="numeric" placeholder="اكتب كودك لو عندك"></div>'
      + '<div class="form-row"><label>ملاحظة (اختياري)</label><input type="text" id="attTabNote" maxlength="200" placeholder="مثال: جيت متأخر بسبب المواصلات"></div>'
      + '<div id="attTabState" style="margin-top:4px;"></div>'
      + '<div id="attTabOut" style="margin-top:8px;font-size:12px;"></div>'
      + '<button class="btn w-100" style="margin-top:10px;" onclick="nfAttOpen()">رجوع</button>');
    CUR = keep;
    nfAttTabPick();
  };

  window.nfAttTabPunch = async function (kind) {
    var sel = document.getElementById('attTabEmp'); if (!sel) return;
    var name = sel.value || '';
    if (!name) return toast('اختار اسمك الأول', true);
    var pin = ((document.getElementById('attTabPin') || {}).value || '').trim();
    var note = ((document.getElementById('attTabNote') || {}).value || '').trim();
    if (window.__attTabBusy) return;
    window.__attTabBusy = 1;
    var out = document.getElementById('attTabOut');
    try {
      if (out) out.innerHTML = '<span style="color:var(--gold);">⏳ جاري التصوير والتسجيل...</span>';
      var shot = null; try { shot = await H_.shot('user'); } catch (e) { shot = null; }
      var ip = ''; try { ip = await H_.ip(); } catch (e) { ip = ''; }
      var r = await api('attTabletPunchData', name, pin, kind, note, ip, H_.devId(), H_.dev());
      if (!r || r.__err || !r.ok) {
        if (out) out.innerHTML = '<span style="color:var(--danger);">' + esc2_((r && (r.msg || r.__err)) || 'تعذر التسجيل') + '</span>';
        toast((r && (r.msg || r.__err)) || 'تعذر التسجيل', true);
        return;
      }
      if (r.id && shot) { try { H_.upload(r.id, 'front', shot); } catch (e) {} }
      toast((kind === 'out' ? 'تم تسجيل انصرافك ' : 'تم تسجيل حضورك ') + (r.time || '') + ' ✅');
      await window.nfAttTablet(name);
      var o2 = document.getElementById('attTabOut');
      if (o2) o2.innerHTML = '<span style="color:var(--success);">' + esc2_((kind === 'out' ? 'انصراف ' : 'حضور ') + (r.time || '')) + ' ✅</span>' + '';
    } catch (e) {
      if (out) out.innerHTML = '<span style="color:var(--danger);">خطأ: ' + esc2_((e && e.message) || e) + '</span>';
    } finally { window.__attTabBusy = 0; }
  };
})();

/* ===== نافع ١٢ — 147: الحضور صفحة حقيقية بدل المودال + بصمة المدير + نطاق CIDR =====
   إضافة فقط: مفيش أي سطر قديم اتغيّر. البلوك ده بيبني تاب «الحضور» ويحوّل شاشات الحضور
   من مودال لصفحة، وبيضيف زرار «بصمة» في الصفحة، وبيوضّح صيغ نطاق الشبكة. */
(function () {
  'use strict';
  if (window.__nfAtt147) return; window.__nfAtt147 = 1;

  function $i(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- ١) التاب ---------- */
  function ensurePage() {
    var sec = $i('tab-att'); if (sec) return sec;
    var pos = $i('tab-pos'); if (!pos || !pos.parentNode) return null;
    sec = document.createElement('section');
    sec.id = 'tab-att'; sec.className = 'tab-pane';
    sec.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin:0 0 10px;">'
      + '<button class="btn btn-sm" onclick="nfAttBack()">⬅️ رجوع</button>'
      + '<strong style="flex:1;text-align:center;color:var(--gold);font-size:15px;">🕒 الحضور</strong>'
      + '<button class="btn btn-sm btn-primary" onclick="nfAttSelfPunch()">🖐️ بصمة</button>'
      + '</div>'
      + '<div id="attNetWarn"></div>'
      + '<div id="attPageBody"></div>';
    pos.parentNode.appendChild(sec);
    return sec;
  }
  function showPage() {
    var sec = ensurePage(); if (!sec) return false;
    try { if (typeof switchTab === 'function') switchTab('att'); } catch (e) {}
    try {
      var all = document.querySelectorAll('.tab-pane');
      for (var i = 0; i < all.length; i++) if (all[i].id !== 'tab-att') all[i].classList.remove('active');
      sec.classList.add('active');
    } catch (e2) {}
    return true;
  }
  function render(html) {
    showPage();
    setTimeout(showPage, 250);
    var b = $i('attPageBody');
    if (b) b.innerHTML = '<div style="font-size:13px;line-height:1.8;">' + String(html == null ? '' : html) + '</div>';
  }
  window.nfAttBack = function () {
    try { var a = $i('tab-att'); if (a) a.classList.remove('active'); } catch (e) {}
    try { switchTab('pos'); } catch (e2) {}
  };

  /* ---------- ٢) تحويل شاشات الحضور من مودال لصفحة ---------- */
  var _openModal = window.openModal;
  window.openModal = function (title, html) {
    var t = String(title == null ? '' : title);
    if (t.indexOf('الحضور') >= 0) {
      var h = String(html == null ? '' : html);
      /* علامة الجلسة: شاشة الموظف أو شاشة المدير = داخل */
      try {
        if (/nfAttPunchNow|nfAttAdmin|nfAttPunch\(/.test(h)) window.__nfAttSession = 1;
        if (/nfAttLoginManual/.test(h)) window.__nfAttSession = 0;
      } catch (e) {}
      /* تبويب الشبكة: صيغ النطاق + تحذير النطاق الفاضي */
      try {
        if (h.indexOf('attNetIpIn') >= 0) {
          h = h.replace('placeholder="41.32.55.7"', 'placeholder="41.32.55.7 أو 41.32.55. أو 192.168.1.0/24"');
          h = h.replace('اللي بيتسجل من الشبكة دي يتحسب حضور مؤكد. أي شبكة تانية = طلب معلّق لحد موافقتك.',
            'اللي بيتسجل من الشبكة دي يتحسب حضور مؤكد. أي شبكة تانية = طلب معلّق لحد موافقتك.'
            + '<div style="margin-top:6px;background:var(--surface);border:1px dashed var(--border);border-radius:6px;padding:6px 8px;">'
            + '<b>٣ صيغ مقبولة:</b><br>• IP كامل: <code dir="ltr">41.32.55.7</code><br>'
            + '• بادئة بنقطة (نفس الشبكة /24): <code dir="ltr">41.32.55.</code><br>'
            + '• نطاق CIDR: <code dir="ltr">192.168.1.0/24</code></div>');
        }
      } catch (e2) {}
      render(h);
      try { if (h.indexOf('attNetIpIn') >= 0) setTimeout(watchNet, 60); } catch (e3) {}
      return;
    }
    if (typeof _openModal === 'function') return _openModal.apply(this, arguments);
  };

  /* تحذير واضح لو مفيش نطاق متسجل */
  function watchNet() {
    var info = $i('attNetInfo'); if (!info || info.__w147) return;
    info.__w147 = 1;
    function paint() {
      var empty = /مفيش/.test(info.innerText || '');
      var w = $i('attNetEmptyWarn');
      if (empty && !w) {
        var d = document.createElement('div'); d.id = 'attNetEmptyWarn';
        d.style.cssText = 'background:rgba(239,68,68,.12);border:1px solid var(--danger);border-radius:8px;padding:8px;margin:0 0 8px;font-size:12px;line-height:1.9;';
        d.innerHTML = '⚠️ <b>مفيش نطاق متسجل</b> — كل بصمة هتتحول «طلب للمدير» لحد ما تكتب نطاق الشبكة هنا وتحفظ.';
        try { info.parentNode.insertBefore(d, info.parentNode.firstChild); } catch (e) {}
      } else if (!empty && w) { try { w.parentNode.removeChild(w); } catch (e) {} }
    }
    try { new MutationObserver(paint).observe(info, { childList: true, subtree: true, characterData: true }); } catch (e) {}
    paint();
  }

  /* ---------- ٣) فتح الحضور: صفحة + بوابة جلسة (مفيش سبينر بدون جلسة) ---------- */
  var _attOpen = window.attOpen;
  function noSessionHtml() {
    return '<div style="background:rgba(239,68,68,.12);border:1px solid var(--danger);border-radius:8px;padding:12px;line-height:1.9;">'
      + '<b>سجّل دخول الأول</b><br>شاشة الحضور بتحتاج تكون مسجل دخول في التطبيق (الاسم وكلمة السر). '
      + 'بعد الدخول اضغط «🕒 الحضور» تاني.'
      + '<div style="margin-top:10px;display:flex;gap:8px;">'
      + '<button class="btn btn-primary" style="flex:1;" onclick="nfAttGoLogin()">🔑 شاشة الدخول</button>'
      + '<button class="btn" style="flex:1;" onclick="nfAttOpen()">🔄 جرّب تاني</button></div></div>';
  }
  window.attOpen = function () {
    var u = '', p = '';
    try { u = (STATE && STATE.user) || ''; p = (STATE && STATE.password) || ''; } catch (e) {}
    showPage();
    if (!u || !p) { render(noSessionHtml()); return; }
    if (typeof _attOpen !== 'function') { render('<div style="opacity:.8;">شاشة الحضور مش محمّلة — حدّث الصفحة.</div>'); return; }
    try { return _attOpen.apply(this, arguments); }
    catch (e) { render('<div style="background:rgba(239,68,68,.12);border:1px solid var(--danger);border-radius:8px;padding:10px;">خطأ غير متوقع: ' + esc(e && e.message || e) + '</div>'); }
  };
  window.nfAttOpen = window.attOpen;
  window.nfAttGoLogin = function () {
    try { switchTab('pos'); } catch (e) {}
    try { var ls = $i('loginScreen'); if (ls) { ls.style.display = 'flex'; ls.classList.remove('hidden'); } } catch (e2) {}
  };

  /* ---------- ٤) بصمة المدير (ولأي حد داخل الحضور) ---------- */
  window.nfAttSelfPunch = function () {
    showPage();
    if (!window.__nfAttSession) {
      render('<div style="background:rgba(234,179,8,.14);border:1px solid var(--gold);border-radius:8px;padding:12px;line-height:1.9;">'
        + '<b>افتح الحضور الأول</b><br>اضغط «🕒 الحضور» وسجّل دخول الحضور، وبعدها زرار «🖐️ بصمة» هيشتغل.</div>');
      return;
    }
    if (typeof window.nfAttPunchNow !== 'function') {
      render('<div style="background:rgba(239,68,68,.12);border:1px solid var(--danger);border-radius:8px;padding:10px;">شاشة البصمة مش محمّلة — حدّث الصفحة.</div>');
      return;
    }
    try { return window.nfAttPunchNow(); }
    catch (e) { render('<div style="background:rgba(239,68,68,.12);border:1px solid var(--danger);border-radius:8px;padding:10px;">تعذر بدء البصمة: ' + esc(e && e.message || e) + '</div>'); }
  };

  /* ---------- ٥) ربط بند القائمة بالصفحة ---------- */
  function rebindNav() {
    try {
      var b = $i('navAtt');
      if (b && !b.__nf147) {
        b.__nf147 = 1;
        b.onclick = function () { try { var nav = $i('mainNav'); if (nav) nav.classList.remove('open'); } catch (e) {} window.attOpen(); };
      }
      if (!b) {
        var nav2 = $i('mainNav');
        if (nav2 && !$i('navAtt')) {
          var first = nav2.querySelector('.nav-btn');
          var nb = document.createElement('button');
          nb.id = 'navAtt'; nb.className = 'nav-btn'; nb.textContent = '🕒 الحضور';
          nb.onclick = function () { try { nav2.classList.remove('open'); } catch (e) {} window.attOpen(); };
          if (first && first.nextSibling) nav2.insertBefore(nb, first.nextSibling); else nav2.appendChild(nb);
        }
      }
    } catch (e) {}
  }
  setInterval(rebindNav, 3000); rebindNav();

  /* زر دخول للحضور جوه صفحة الحضور نفسها بعد ما الشيل يحمّل */
  try { ensurePage(); } catch (e) {}
})();

/* ===== نافع ١٢ — 149: توحيد واجهة الحضور للمدير والموظف + شيل نص الكاميرا =====
   إضافة فقط: المدير بيشوف فوق نفس واجهة الحضور/الانصراف بتاعة الموظف،
   وتحتها خط فاصل واضح، وتحته تابات الإدارة. ونص «صورتين أمامية وخلفية» اتشال. */
(function () {
  'use strict';
  if (window.__nfAtt149) return; window.__nfAtt149 = 1;
  var LAST_ADMIN = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function st() { try { return (typeof window.nfAttState147 === 'function') ? window.nfAttState147() : {}; } catch (e) { return {}; } }
  function name() { try { return STATE.user || ''; } catch (e) { return ''; } }

  function punchBlock() {
    var me = (st() || {}).me || null;
    var isIn = !!(me && me.open);
    var line;
    if (!me) line = '<div style="color:var(--muted);">⚪ جاري قراءة حالتك…</div>';
    else if (isIn) line = '<div style="color:var(--success);font-weight:700;">🟢 حاضر من ' + esc(me.since || '') + '</div>';
    else if (me.out) line = '<div style="color:var(--muted);">⚪ حضور ' + esc(me.since || '') + ' — انصراف ' + esc(me.out) + '</div>';
    else line = '<div style="color:var(--muted);">⚪ لسه ما سجلتش النهارده</div>';
    var base = 'flex:1;font-size:17px;padding:14px;color:#fff;font-weight:800;border-radius:10px;border:0;';
    return '<div style="margin-bottom:10px;">'
      + '<div style="font-weight:700;margin-bottom:4px;">👤 ' + esc(name()) + '</div>'
      + '<div style="font-size:13px;margin-bottom:8px;">' + line + '</div>'
      + '<div style="display:flex;gap:8px;">'
      + '<button class="btn btn-lg" style="' + base + 'background:#16a34a;' + (isIn ? 'opacity:.45;' : '') + '" ' + (isIn ? 'disabled' : 'onclick="nfAttPunchNow(\'in\')"') + '>✅ حضور</button>'
      + '<button class="btn btn-lg" style="' + base + 'background:#dc2626;' + (isIn ? '' : 'opacity:.45;') + '" ' + (isIn ? 'onclick="nfAttPunchNow(\'out\')"' : 'disabled') + '>⏹️ انصراف</button>'
      + '</div></div>';
  }
  var DIVIDER = '<div style="margin:16px 0 12px;border-top:2px dashed var(--border);"></div>'
    + '<div style="font-size:12px;opacity:.7;margin-bottom:8px;letter-spacing:.3px;">⚙️ الإدارة</div>';

  var _om = window.openModal;
  window.openModal = function (title, html) {
    var t = String(title == null ? '' : title);
    var h = String(html == null ? '' : html);
    if (t.indexOf('الحضور') >= 0) {
      /* 150: نص الصور اتشال من المصدر نفسه — مفيش regex */
      /* ١٥٢: زرارين «حضور» و«انصراف» لشاشة الموظف (كانت في 147b بالقشرة — اتقالت هنا عشان الترتيب) */
      try {
        if (h.indexOf('nfAttAdmin(') < 0 && /onclick="nfAttPunchNow\(\)"/.test(h)) {
          var isIn = /🟢 حاضر من/.test(h) || /⏳ عندك تسجيل/.test(h);
          var base = 'flex:1;font-size:17px;padding:14px;color:#fff;font-weight:800;border-radius:10px;border:0;';
          var two = '<div style="display:flex;gap:8px;margin:0 0 8px;">'
            + '<button class="btn btn-lg" style="' + base + 'background:#16a34a;' + (isIn ? 'opacity:.45;' : '') + '" ' + (isIn ? 'disabled' : 'onclick="nfAttPunchNow(\'in\')"') + '>✅ حضور</button>'
            + '<button class="btn btn-lg" style="' + base + 'background:#dc2626;' + (isIn ? '' : 'opacity:.45;') + '" ' + (isIn ? 'onclick="nfAttPunchNow(\'out\')"' : 'disabled') + '>⏹️ انصراف</button>'
            + '</div>';
          h = h.replace(/<button class="btn btn-lg w-100"[^>]*onclick="nfAttPunchNow\(\)"[^>]*>[\s\S]*?<\/button>/, two);
        }
      } catch (e0) {}
      /* ٢) شاشة المدير: واجهة الحضور فوق، خط فاصل، وبعدين الإدارة */
      if (h.indexOf('nfAttAdmin(') >= 0 && h.indexOf('id="nfAttPunchWrap149"') < 0) {
        LAST_ADMIN = true;
        h = '<div id="nfAttPunchWrap149">' + punchBlock() + '</div>' + DIVIDER + h;
        setTimeout(function () { try { if (!((st() || {}).me)) window.nfAttBigSync && window.nfAttBigSync(); } catch (e) {} }, 250);
        setTimeout(function () { try { var w = document.getElementById('nfAttPunchWrap149'); if (w) w.innerHTML = punchBlock(); } catch (e) {} }, 2200);
      } else if (h.indexOf('nfAttPunchNow()') >= 0) {
        LAST_ADMIN = false;
      }
    }
    if (typeof _om === 'function') return _om.call(this, title, h);
  };

  /* بعد أي بصمة من شاشة المدير: نرجّع شاشة الإدارة (اللي فوقها واجهة الحضور) */
  try {
    var _p = window.nfAttPunchNow;
    if (typeof _p === 'function') {
      window.nfAttPunchNow = function () {
        var r = _p.apply(this, arguments);
        try {
          var after = function () { if (LAST_ADMIN) setTimeout(function () { try { window.attOpen(); } catch (e) {} }, 1500); };
          if (r && typeof r.then === 'function') r.then(after, after); else after();
        } catch (e) {}
        return r;
      };
    }
  } catch (e) {}
})();


/* تسجيل الوحدة في الراوتر — عشان التحديث والتعديل يبقوا مستقلين */
(function () {
  try {
    window.NF = window.NF || {}; NF.sections = NF.sections || {};
    NF.sections.attendance = { version: '1', loaded: true, open: function () { try { window.attOpen(); } catch (e) {} } };
    window.__nfAttModuleReady = 1;
  } catch (e) {}
})();
