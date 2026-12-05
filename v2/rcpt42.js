/* Nafe12 receipt templates - shared layout config + drawing (v42 draft)
   All coordinates are in 440-space; canvases render at SCALE=2 (880 wide). */
(function(){
  var NAVY='#0b1220', MUT='#334155', LIGHT='#94a3b8', GOLD='#8a6508', GREEN='#065f46', BLUE='#1e3a8a', BAND='#f1f5f9';
  var FONT="'Noto Kufi Arabic','Noto Sans Arabic',Tahoma,Arial,sans-serif";

  function layout(rows,hasCpn,noteH){
    var L={ W:440, rows:rows };
    L.logo={x:196,y:16,w:48,h:48};
    L.storeName={x:220,y:88,align:'center',font:'bold 19px',color:NAVY};
    L.storeSub={x:220,y:108,align:'center',font:'bold 12.5px',color:'#334155'};
    L.storeSub2={x:220,y:125,align:'center',font:'bold 12.5px',color:'#334155'};
    L.storePhone={x:220,y:144,align:'center',font:'bold 12.5px',color:'#334155'};
    L.rule1={y:156};
    L.fields=[
      {key:'invoiceId',label:'رقم الفاتورة',   cell:[236,416], y:176},
      {key:'dateTime', label:'التاريخ والوقت', cell:[24,204],  y:176},
      {key:'customer', label:'العميل',         cell:[236,416], y:212},
      {key:'phone',    label:'الموبايل',       cell:[24,204],  y:212},
      {key:'cashier',  label:'الكاشير',        cell:[236,416], y:248},
      {key:'pay',      label:'طريقة الدفع',    cell:[24,204],  y:248}
    ];
    L.table={top:280,h:24,x1:24,x2:416,cols:{name:{x:408,align:'right'},qty:{x:212,align:'center'},price:{x:158,align:'center'},disc:{x:100,align:'center'},total:{x:30,align:'left'}}};
    L.rowsBox={top:304,h:34};
    L.rowsEnd=L.rowsBox.top+rows*L.rowsBox.h;
    var t=L.rowsEnd+16;
    L.totals={ lines:[
        {key:'gross',   label:'الإجمالي قبل الخصم', y:t,      font:'bold 13.5px', color:'#334155'},
        {key:'disc',    label:'الخصم',              y:t+26,   font:'bold 14px',   color:GREEN},
        {key:'rule',    y:t+38},
        {key:'net',     label:'الصافي المطلوب',     y:t+64,   font:'bold 18px',   color:NAVY, band:[t+44,t+80]},
        {key:'cash',    label:'المدفوع نقداً',      y:t+100,  font:'bold 13.5px', color:BLUE},
        {key:'points',  label:'النقاط',             y:t+122,  font:'bold 12.5px', color:'#1e3a8a'}
      ]};
    L.media={top:t+140, qb:{x:24,y:0,w:130,h:130}, nb:{x:166,y:0,w:250,h:Math.max(130,noteH||130)}};
    L.media.qb.y=L.media.top; L.media.nb.y=L.media.top;
    var mediaH=Math.max(L.media.qb.h,L.media.nb.h);
    L.media.capY=L.media.top+mediaH+16;
    L.note={x1:24,x2:416,top:0,h:0};
    L.footer={y:L.media.capY+28};
    L.H=L.footer.y+26;
    return L;
  }

  function watermark(ctx,L){
    try{
      ctx.save();
      ctx.globalAlpha=0.09; ctx.fillStyle=NAVY;
      ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.direction='rtl';
      var dx=240, dy=158, i=0, top=L.rule1.y+10, bottom=L.H-8;
      var qb=L.media&&L.media.qb, bb=L.media&&L.media.nb;
      function blocked(x,y){
        var pad=14;
        if(qb&&x>qb.x-pad&&x<qb.x+qb.w+pad&&y>qb.y-pad&&y<qb.y+qb.h+pad) return true;
        if(bb&&x>bb.x-pad&&x<bb.x+bb.w+pad&&y>bb.y-pad&&y<bb.y+bb.h+pad) return true;
        return false;
      }      for(var y=top;y<=bottom;y+=dy){
        var off=(i%2)?dx/2:0;
        for(var x=70-off;x<=L.W+70;x+=dx){
          if(blocked(x,y)) continue;
          ctx.save(); ctx.translate(x,y); ctx.rotate(-Math.PI/7);
          ctx.font='bold 34px '+FONT; ctx.fillText('NAFE3.STORE',0,-22);
          ctx.font='bold 23px '+FONT; ctx.fillText('نافــع ستور',0,10);
          ctx.font='13px '+FONT; ctx.fillText('01050805027',0,36);
          ctx.restore();
        }
        i++;
      }
      ctx.restore(); ctx.textBaseline='alphabetic';
    }catch(e){}
  }
  function dashed(ctx,x1,y,x2,color){
    if (x2 - x1 < 12) return;
    ctx.save(); ctx.strokeStyle=color||LIGHT; ctx.lineWidth=1; ctx.setLineDash([4,4]);
    ctx.beginPath(); ctx.moveTo(x1,y); ctx.lineTo(x2,y); ctx.stroke(); ctx.restore();
  }
  function dashedOld_(ctx,x1,y,x2,color){
    /* removed for thermal printing: dotted rules under the values blur into the digits */
  }
  function box(ctx,x,y,w,h,r,color){
    ctx.save(); ctx.strokeStyle=color||'#e2e8f0'; ctx.lineWidth=1; ctx.beginPath();
    var rr=r||6;
    ctx.moveTo(x+rr,y); ctx.lineTo(x+w-rr,y); ctx.quadraticCurveTo(x+w,y,x+w,y+rr);
    ctx.lineTo(x+w,y+h-rr); ctx.quadraticCurveTo(x+w,y+h,x+w-rr,y+h);
    ctx.lineTo(x+rr,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-rr);
    ctx.lineTo(x,y+rr); ctx.quadraticCurveTo(x,y,x+rr,y); ctx.closePath(); ctx.stroke(); ctx.restore();
  }

  function drawTemplate(ctx,L,o){
    o=o||{};
    ctx.save(); ctx.direction='rtl';
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,L.W,L.H);
    watermark(ctx,L);

    if(o.logo){ try{ ctx.drawImage(o.logo,L.logo.x,L.logo.y,L.logo.w,L.logo.h); }catch(e){} }
    ctx.textAlign='center'; ctx.fillStyle=L.storeName.color; ctx.font=L.storeName.font+' '+FONT;
    ctx.fillText(o.storeName||'',L.storeName.x,L.storeName.y);
    var sp=String(o.storeSub||'').split(' - '), s1=o.storeSub1||'', s2=o.storeSub2||'';
    if(!s1){
      if(sp.length>=4){ s1=sp[0]+' '+sp[1]; s2=sp[2]+'، '+sp.slice(3).join('، '); }
      else if(sp.length===3){ s1=sp[0]+' '+sp[1]; s2=sp[2]; }
      else if(sp.length===2){ s1=sp[0]; s2=sp[1]; }
      else { s1=sp[0]||''; s2=''; }
    }
    ctx.textAlign='center'; ctx.fillStyle=L.storeSub.color;
    var sfs=12.5; ctx.font='bold '+sfs+'px '+FONT;
    while(sfs>9.5 && (ctx.measureText(s1).width>392 || (s2&&ctx.measureText(s2).width>392))){ sfs-=0.5; ctx.font='bold '+sfs+'px '+FONT; }
    ctx.fillText(s1,L.storeSub.x,L.storeSub.y);
    if(s2) ctx.fillText(s2,L.storeSub2.x,L.storeSub2.y);
    ctx.font=L.storePhone.font+' '+FONT; ctx.fillStyle=L.storePhone.color; ctx.fillText(o.storePhone||'',L.storePhone.x,L.storePhone.y);

    ctx.strokeStyle='#cbd5e1'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(24,L.rule1.y); ctx.lineTo(416,L.rule1.y); ctx.stroke();
    ctx.strokeStyle=GOLD; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(186,L.rule1.y); ctx.lineTo(254,L.rule1.y); ctx.stroke();

    L.fields.forEach(function(f){
      var x2=f.cell[1], x1=f.cell[0];
      ctx.font='bold 11px '+FONT; ctx.fillStyle='#000000'; ctx.textAlign='right';
      ctx.fillText(f.label,x2,f.y);
      dashed(ctx,x1+78,f.y+6,x2-78,'#94a3b8');
    });

    ctx.fillStyle='#facc15'; ctx.fillRect(L.table.x1,L.table.top,L.table.x2-L.table.x1,L.table.h);
    ctx.fillStyle='#000000'; ctx.font='bold 12px '+FONT;
    var c=L.table.cols, hy=L.table.top+16;
    ctx.textAlign='right'; ctx.fillText('الصنف',c.name.x,hy);
    ctx.textAlign='center'; ctx.fillText('الكمية',c.qty.x,hy); ctx.fillText('السعر',c.price.x,hy); ctx.fillText('الخصم',c.disc.x,hy);
    ctx.textAlign='left'; ctx.fillText('الإجمالي',c.total.x,hy);

    for(var i=0;i<L.rows;i++){
      var yb=L.rowsBox.top+(i+1)*L.rowsBox.h;
      dashed(ctx,L.table.x1,yb,L.table.x2,'#cbd5e1');
    }
    ctx.strokeStyle='#000000'; ctx.lineWidth=1.5; ctx.beginPath();
    ctx.moveTo(L.table.x1,L.rowsEnd); ctx.lineTo(L.table.x2,L.rowsEnd); ctx.stroke();

    L.totals.lines.forEach(function(l){
      if(l.band){ ctx.fillStyle='#f8fafc'; ctx.fillRect(24,l.band[0],392,l.band[1]-l.band[0]); }
      if(l.key==='rule'){ ctx.strokeStyle=GOLD; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(24,l.y); ctx.lineTo(416,l.y); ctx.stroke(); return; }

      ctx.font=l.font+' '+FONT; ctx.fillStyle=l.color; ctx.textAlign='right';
      ctx.fillText(l.label,416,l.y);
      if(l.key==='gross') dashed(ctx,150,l.y+7,292,'#cbd5e1');
    });

    if(L.note.h>0) box(ctx,L.note.x1,L.note.top,L.note.x2-L.note.x1,L.note.h,8,'#334155');
    
    

    ctx.restore();
  }

  window.NF_TPL={ layout:layout, drawTemplate:drawTemplate, FONT:FONT, COLORS:{NAVY:NAVY,MUT:MUT,GOLD:GOLD,GREEN:GREEN,BLUE:BLUE} };
})();

/* عنوان المتجر المطبوع على الإيصال (مصدر واحد للتطبيق وللصفحة) */
window.NF_STORE_SUB='المراغة - شارع اسيوط سوهاج - بجوار مخبز الاسراء 2 - قبلي فرع فودافون';

/* ---- renderer: template image + dynamic overlay ---- */
(function(){
  var T=window.NF_TPL, F=T.FONT, C=T.COLORS;
  var IMG={};
  var L_W=440;
  var LOGO_SRC='data:image/png;base64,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';
  var LOGO={ok:false,img:null};
  function ensureLogo(){
    if(LOGO.img) return LOGO.ok?LOGO.img:null;
    var im=new Image(); LOGO.img=im;
    im.onload=function(){ LOGO.ok=true; try{ if(typeof renderReceiptCanvas==='function') renderReceiptCanvas(); }catch(e){} };
    im.onerror=function(){ LOGO.ok=false; };
    im.src=LOGO_SRC; return null;
  }
  function ensureImg(k){
    if(IMG[k]) return IMG[k].ok?IMG[k].img:null;
    var src=(window.NF_TPL_IMG||{})[k];
    if(!src){ IMG[k]={ok:false,img:null}; return null; }
    var im=new Image(); IMG[k]={ok:false,img:im};
    im.onload=function(){ IMG[k].ok=true; try{ if(typeof renderReceiptCanvas==='function') renderReceiptCanvas(); }catch(e){} };
    im.onerror=function(){ IMG[k]={ok:false,img:null}; };
    im.src=src; return null;
  }
  function fit(ctx,txt,maxW){
    txt=String(txt==null?'':txt);
    if(ctx.measureText(txt).width<=maxW) return txt;
    var s=txt;
    while(s.length>1 && ctx.measureText(s+'..').width>maxW) s=s.slice(0,-1);
    return s+'..';
  }
  function money(n){ return (Number(n)||0).toFixed(2); }
  /* سطر الفاتورة: السعر المعروض = سعر القائمة، الخصم = (القائمة - الصافي) x الكمية، الإجمالي = الكمية x القائمة - الخصم */
  window.NF_LINE={
    unit:function(it){
      var list=Number(it.price||0);
      if(it.finalUnitPrice!=null) return Number(it.finalUnitPrice);
      if(it.discount!=null) return list-Number(it.discount||0);
      return list;
    },
    disc:function(it){
      var q=Number(it.qty||1)||1, list=Number(it.price||0), unit=window.NF_LINE.unit(it);
      var d=Math.max(0,Number(((list-unit)*q).toFixed(2)));
      if(!(d>0.004)) d=0;
      return {disc:d,total:Number((list*q-d).toFixed(2))};
    }
  };
  var NOTE_FONT='bold 11.5px ';
  function wrapNote(txt,maxW,limit){
    txt=String(txt==null?'':txt).trim(); if(!txt) return [];
    var cv=document.createElement('canvas'), ctx=cv.getContext('2d');
    ctx.font=NOTE_FONT+F;
    var words=txt.split(/\s+/), lines=[''], k=0;
    words.forEach(function(w){
      var t=lines[k]?(lines[k]+' '+w):w;
      if(ctx.measureText(t).width>maxW && k<limit){ k++; lines[k]=w; } else lines[k]=t;
    });
    return lines.filter(function(x){ return !!x; });
  }
  function warrantyText(it){
    var m=Number(it&&(it.warranty!=null?it.warranty:it.warrantyMonths));
    if(!(m>0)) return '';
    var nm=String((it&&it.name)||'').trim();
    return 'وكمان ليك ضمان عندنا: '+m+' شهر'+(nm?(' على '+nm):'');
  }
  function noteLinesFor(inv,items,o){
    var out=[], courtesy=String(inv.receiptComment||o.noteText||o.nice||'').trim();
    if(courtesy) out=out.concat(wrapNote(courtesy,226,2));
    (items||[]).forEach(function(it){ var w=warrantyText(it); if(w) out=out.concat(wrapNote(w,226,2)); });
    return out;
  }
  function noteBoxH(lines){ var h=22+(lines||[]).length*17+12; return Math.max(130,h); }

  function cleanPhone(p){
    var s=String(p==null?'':p).replace(/^'/,'').replace(/\s+/g,'');
    if(s.indexOf('+20')===0) s='0'+s.slice(3);
    else if(/^201\d{9}$/.test(s)) s='0'+s.slice(2);
    return s||'-';
  }
  function qrCanvasFor(url){
    try{
      if(typeof qrcode!=='function' || !url) return null;
      var q=qrcode(0,'M'); q.addData(String(url)); q.make();
      var n=q.getModuleCount(), cell=10, size=(n+8)*cell;
      var cv=document.createElement('canvas'); cv.width=cv.height=size;
      var x=cv.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,size,size); x.fillStyle='#000000';
      for(var r=0;r<n;r++)for(var c=0;c<n;c++) if(q.isDark(r,c)) x.fillRect((c+4)*cell,(r+4)*cell,cell,cell);
      return cv;
    }catch(e){ return null; }
  }
  function barCanvasFor(id){
    try{
      if(typeof JsBarcode!=='function' || !id) return null;
      var bc=document.createElement('canvas');
      JsBarcode(bc,String(id).trim(),{format:'CODE128',width:3,height:56,displayValue:true,fontSize:14,fontOptions:'bold',font:'Arial',textMargin:3,margin:2,background:'#fff',lineColor:'#000000'});
      return bc;
    }catch(e){ return null; }
  }

  function drawPage(ctx,L,p){
    var inv=p.inv||{}, items=p.items||[], o=p.o||{};
    if(p.img){ var ih=p.img.naturalHeight/p.img.naturalWidth*L.W; ctx.drawImage(p.img,0,0,L.W,ih); } else T.drawTemplate(ctx,L,o.tpl||{});
    ctx.save(); ctx.direction='rtl'; ctx.textBaseline='alphabetic';

    if(p.first){
      var vals={
        invoiceId: inv.invoiceId||'',
        dateTime: (inv.dateFormatted||inv.date||'')+(inv.timeFormatted?('  |  '+inv.timeFormatted):''),
        customer: inv.customerName||'',
        phone: cleanPhone(inv.customerPhone!=null?inv.customerPhone:inv.phone),
        cashier: inv.cashierName||o.user||'',
        pay: o.pay||inv.payMethod||'نقدي'
      };
      L.fields.forEach(function(f){
        var x2=f.cell[1], x1=f.cell[0];
        ctx.font='bold 12.5px '+F; ctx.fillStyle=C.NAVY; ctx.textAlign='right';
        ctx.fillText(fit(ctx,vals[f.key]||'',x2-x1),x2,f.y+16);
      });
    }

    var col=L.table.cols;
    items.forEach(function(it,i){
      if(i>=L.rows) return;
      var base=L.rowsBox.top+i*L.rowsBox.h+22;
      var q=Number(it.qty||1);
      var listUnit=Number(it.price||0), lv=window.NF_LINE.disc(it), ld=lv.disc, lt=lv.total;
      ctx.font='bold 12px '+F; ctx.fillStyle=C.NAVY; ctx.textAlign='right';
      ctx.fillText(fit(ctx,it.name||'',165),col.name.x,base);
      ctx.textAlign='center'; ctx.font='bold 12.5px '+F; ctx.fillText(String(q),col.qty.x,base); ctx.fillText(money(listUnit),col.price.x,base);
      if(ld>0){ ctx.save(); ctx.direction='ltr'; ctx.fillStyle=C.GREEN; ctx.font='bold 12.5px '+F; ctx.textAlign='center'; ctx.fillText('-'+money(ld),col.disc.x,base); ctx.restore(); }
      ctx.textAlign='left'; ctx.font='bold 13px '+F; ctx.fillText(money(lt),col.total.x,base);
    });

    if(p.last){
      var gross=Number(o.sumGross!=null?o.sumGross:(o.sumLines!=null?o.sumLines:0));
      var net=Number(inv.netPaid!=null?inv.netPaid:gross);
      var disc=Number((gross-net).toFixed(2));
      if(!(disc>0.004)) disc=0;
      L.totals.lines.forEach(function(l){
        var v='';
        if(l.key==='gross'){ v=money(gross)+' ج.م'; }
        else if(l.key==='disc'){ v=money(disc)+' ج.م'+(inv.couponCode?('  ·  '+inv.couponCode):''); }
        else if(l.key==='net'){ v=money(net)+' ج.م'; }
        else if(l.key==='cash'){ v=money(inv.actualCashCollected!=null?inv.actualCashCollected:net)+' ج.م'; }
        else if(l.key==='points'){ v=(inv.newTotalPoints==null)?'-':('الرصيد '+Number(inv.newTotalPoints)+' نقطة'+(inv.earnedPoints!=null?('  ·  مكتسب '+inv.earnedPoints):'')); }
        else return;
        ctx.font=(l.key==='net'?'bold 20px':(l.key==='gross'?'bold 13px':l.font))+' '+F;
        ctx.fillStyle=(l.key==='net')?C.NAVY:(l.color||C.NAVY); ctx.textAlign='left';
        ctx.fillText(v,24,l.y);
      });

      var noteLines=o._noteLines||[];
      if(p.qr){
        var qb=L.media.qb, QPAD=10;
        ctx.save(); ctx.strokeStyle='#cbd5e1'; ctx.lineWidth=1.5; ctx.beginPath();
        if(ctx.roundRect){ ctx.roundRect(qb.x,qb.y,qb.w,qb.h,8); } else { ctx.rect(qb.x,qb.y,qb.w,qb.h); }
        ctx.stroke(); ctx.restore();
        var qs=Math.min(qb.w-QPAD*2,qb.h-QPAD*2), qx=qb.x+(qb.w-qs)/2, qy=qb.y+(qb.h-qs)/2;
        ctx.save(); ctx.imageSmoothingEnabled=false;
        ctx.drawImage(p.qr,qx,qy,qs,qs);
        ctx.restore();
      }
      ctx.font='bold 11px '+F; ctx.fillStyle='#334155'; ctx.textAlign='center';
      ctx.fillText('امسح للتحقق',L.media.qb.x+L.media.qb.w/2,L.media.capY);
      if(noteLines.length){
        var nb=L.media.nb;
        ctx.save(); ctx.strokeStyle='#cbd5e1'; ctx.lineWidth=1.5; ctx.beginPath();
        if(ctx.roundRect){ ctx.roundRect(nb.x,nb.y,nb.w,nb.h,6); } else { ctx.rect(nb.x,nb.y,nb.w,nb.h); }
        ctx.stroke();
        ctx.textAlign='center'; ctx.font=NOTE_FONT+F; ctx.fillStyle='#334155';
        var y0=nb.y+(nb.h-noteLines.length*17)/2+13;
        noteLines.forEach(function(t2,i){ if(t2) ctx.fillText(t2,nb.x+nb.w/2,y0+i*17); });
        ctx.restore();
      }
      ctx.font='bold 11.5px '+F; ctx.fillStyle='#334155'; ctx.textAlign='center';
      ctx.fillText(o.footer||'شكراً لزيارتكم · نافــع ستور · 01050805027',220,L.footer.y+8);
    }
    ctx.restore();
  }

  function render(inv,items,o,S0){
    o=o||{}; inv=inv||{}; items=items||[];
    var PER=10, n=items.length, pages=Math.max(1,Math.ceil(n/PER));
    var tpl=o.tpl||{}; if(!tpl.logo){ var lg=ensureLogo(); if(lg) tpl.logo=lg; }
    var noteLines=noteLinesFor(inv,items,o), noteH=noteBoxH(noteLines); o._noteLines=noteLines;
    function rowsFor(p){ var r=n-p*PER; if(r>PER)r=PER; if(r<1)r=1; return r; }
    var S=(S0>0?S0:(576/440)); /* printer width for 80mm paper; pass 2 for a screen preview */
    var totalH=0; for(var pp=0;pp<pages;pp++) totalH+=T.layout(rowsFor(pp),false,noteH).H;
    var cv=document.createElement('canvas'); cv.width=L_W*S; cv.height=totalH*S;
    var ctx=cv.getContext('2d'); ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,cv.width,cv.height); ctx.scale(S,S);
    var sumGross=0, sumLines=0;
    items.forEach(function(it){ sumGross+=Number(it.price||0)*(Number(it.qty||1)||1); sumLines+=window.NF_LINE.disc(it).total; });
    o.sumGross=Number(sumGross.toFixed(2)); o.sumLines=Number(sumLines.toFixed(2));
    var qr=o.qrCanvas||null, y=0;
    for(var p=0;p<pages;p++){
      var L=T.layout(rowsFor(p),false,noteH);
      var last=(p===pages-1);
      if(last && !qr) qr=qrCanvasFor(o.qrUrl||'');
      ctx.save(); ctx.translate(0,y);
      drawPage(ctx,L,{img:null,tpl:tpl,inv:inv,o:o,items:items.slice(p*PER,(p+1)*PER),first:(p===0),last:last,qr:qr});
      ctx.restore();
      y+=L.H;
    }
    return cv;
  }

  window.NF_RCPT={
    render:render,
    preload:function(){ ensureImg('T1'); ensureImg('T5'); },
    ready:function(){ return !!(IMG.T1&&IMG.T1.ok)&&!!(IMG.T5&&IMG.T5.ok); }
  };
})();

try{ setTimeout(function(){ try{ if(window.NF_RCPT) window.NF_RCPT.preload(); }catch(e){} },0); }catch(e){}
