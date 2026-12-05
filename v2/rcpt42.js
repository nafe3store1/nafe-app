/* Nafe12 receipt templates - shared layout config + drawing (v42 draft)
   All coordinates are in 440-space; canvases render at SCALE=2 (880 wide). */
(function(){
  var NAVY='#0b1220', MUT='#334155', LIGHT='#94a3b8', GOLD='#8a6508', GREEN='#065f46', BLUE='#1e3a8a', BAND='#f1f5f9';
  var FONT="'Noto Kufi Arabic','Noto Sans Arabic',Tahoma,Arial,sans-serif";

  function layout(rows,hasCpn,hasNote){
    var L={ W:440, rows:rows };
    L.logo={x:196,y:16,w:48,h:48};
    L.storeName={x:220,y:88,align:'center',font:'bold 19px',color:NAVY};
    L.storeSub={x:220,y:108,align:'center',font:'bold 12.5px',color:'#334155'};
    L.storePhone={x:220,y:126,align:'center',font:'bold 12.5px',color:'#334155'};
    L.rule1={y:138};
    L.fields=[
      {key:'invoiceId',label:'رقم الفاتورة',   cell:[236,416], y:158},
      {key:'dateTime', label:'التاريخ والوقت', cell:[24,204],  y:158},
      {key:'customer', label:'العميل',         cell:[236,416], y:194},
      {key:'phone',    label:'الموبايل',       cell:[24,204],  y:194},
      {key:'cashier',  label:'الكاشير',        cell:[236,416], y:230},
      {key:'pay',      label:'طريقة الدفع',    cell:[24,204],  y:230}
    ];
    L.table={top:262,h:24,x1:24,x2:416,cols:{name:{x:408,align:'right'},qty:{x:212,align:'center'},price:{x:158,align:'center'},disc:{x:100,align:'center'},total:{x:30,align:'left'}}};
    L.rowsBox={top:286,h:34};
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
    L.note={x1:24,x2:416,top:t+140,h:hasNote?58:0};
    var sqW=128, sqX=(L.W-sqW)/2;
    L.sqr={x:sqX,y:L.note.top+L.note.h+16,w:sqW,h:sqW};
    L.sqrCap=L.sqr.y+sqW+16;
    var cy=L.sqrCap+30;
    L.cpn=null;
    if(hasCpn){
      var cq=176;
      L.cpn={top:cy, x1:24, x2:416, textTop:cy+42, qr:{x:(L.W-cq)/2,y:0,w:cq,h:cq}};
      L.cpn.qr.y=L.cpn.textTop+40;
      L.cpn.bottom=L.cpn.qr.y+cq+14;
    }
    L.footer={y:(hasCpn? L.cpn.bottom+18 : cy+2)};
    L.H=L.footer.y+22;
    return L;
  }

  function watermark(ctx,L){
    try{
      ctx.save();
      ctx.globalAlpha=0.09; ctx.fillStyle=NAVY;
      ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.direction='rtl';
      var dx=240, dy=158, i=0, top=L.rule1.y+10, bottom=L.H-8;
      var sq=L.sqr, cq=L.cpn&&L.cpn.qr;
      function blocked(x,y){
        var pad=14;
        if(sq&&x>sq.x-pad&&x<sq.x+sq.w+pad&&y>sq.y-pad&&y<sq.y+sq.h+pad) return true;
        if(cq&&x>cq.x-pad&&x<cq.x+cq.w+pad&&y>cq.y-pad&&y<cq.y+cq.h+pad) return true;
        return false;
      }
      for(var y=top;y<=bottom;y+=dy){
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
    ctx.font=L.storeSub.font+' '+FONT; ctx.fillStyle=L.storeSub.color; ctx.fillText(o.storeSub||'',L.storeSub.x,L.storeSub.y);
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
window.NF_STORE_SUB='المراغة - شارع اسيوط سوهاج - بجوار مخبز الاسراء - قبلي فرع فودافون';

/* ---- renderer: template image + dynamic overlay ---- */
(function(){
  var T=window.NF_TPL, F=T.FONT, C=T.COLORS;
  var IMG={};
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
      var gross=Number(o.sumLines!=null?o.sumLines:0);
      var net=Number(inv.netPaid!=null?inv.netPaid:gross);
      var disc=Math.max(0,Number((gross-net).toFixed(2)));
      if(!(disc>0.004)) disc=0;
      L.totals.lines.forEach(function(l){
        var v='';
        if(l.key==='gross'){ v=money(gross)+' ج.م'; }
        else if(l.key==='disc'){ v=(disc<=0.004)?'-':(money(disc)+' ج.م'+(inv.couponCode?('  ·  '+inv.couponCode):'')); }
        else if(l.key==='net'){ v=money(net)+' ج.م'; }
        else if(l.key==='cash'){ v=money(inv.actualCashCollected!=null?inv.actualCashCollected:net)+' ج.م'; }
        else if(l.key==='points'){ v=(inv.newTotalPoints==null)?'-':('الرصيد '+Number(inv.newTotalPoints)+' نقطة'+(inv.earnedPoints!=null?('  ·  مكتسب '+inv.earnedPoints):'')); }
        else return;
        ctx.font=(l.key==='net'?'bold 20px':(l.key==='gross'?'bold 13px':l.font))+' '+F;
        ctx.fillStyle=(l.key==='net')?C.NAVY:(l.color||C.NAVY); ctx.textAlign='left';
        ctx.fillText(v,24,l.y);
      });

      var noteTxt=String(inv.receiptComment||o.noteText||'').trim();
      if(noteTxt){
        var cx1=L.note.x1, cy1=L.note.top, cw=L.note.x2-L.note.x1, ch=L.note.h;
        ctx.save();
        ctx.fillStyle='#ffffff'; ctx.fillRect(cx1,cy1,cw,ch);
        ctx.strokeStyle='#000000'; ctx.lineWidth=2; ctx.beginPath();
        if(ctx.roundRect){ ctx.roundRect(cx1,cy1,cw,ch,8); } else { ctx.rect(cx1,cy1,cw,ch); }
        ctx.stroke();
        ctx.textAlign='right'; ctx.font='bold 12px '+F; ctx.fillStyle='#000000';
        var words=String(noteTxt).split(/\s+/), lines=[''], k=0;
        words.forEach(function(w){
          var test=lines[k]?(lines[k]+' '+w):w;
          if(ctx.measureText(test).width>370 && k<1){ k++; lines[k]=w; } else lines[k]=test;
        });
        lines.forEach(function(t,i){ if(t) ctx.fillText(t,L.note.x2-12,cy1+24+i*18); });
        ctx.restore();
      }
      if(p.qr){
        var qb=L.sqr, pad=1;
        ctx.save(); ctx.imageSmoothingEnabled=false;
        ctx.drawImage(p.qr,qb.x+pad,qb.y+pad,qb.w-pad*2,qb.h-pad*2);
        ctx.restore();
        ctx.font='bold 11px '+F; ctx.fillStyle='#334155'; ctx.textAlign='center';
        ctx.fillText('امسح لفتح الفاتورة',220,L.sqrCap);
      }
      if(p.cpnBig&&L.cpn){
        var C2=L.cpn;
        ctx.save(); ctx.strokeStyle='#334155'; ctx.lineWidth=1; ctx.setLineDash([6,5]);
        ctx.beginPath(); ctx.moveTo(C2.x1,C2.top-12); ctx.lineTo(C2.x2,C2.top-12); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle='#fff'; ctx.fillRect(220-56,C2.top-22,112,19);
        ctx.fillStyle='#334155'; ctx.font='bold 11px '+F; ctx.textAlign='center';
        ctx.fillText('اقطع هنا',220,C2.top-8);
        ctx.restore();
        var cbh=C2.bottom-C2.top;
        ctx.save(); ctx.fillStyle='#fff'; ctx.fillRect(C2.x1,C2.top,C2.x2-C2.x1,cbh);
        ctx.strokeStyle='#000000'; ctx.lineWidth=2; ctx.beginPath();
        if(ctx.roundRect){ ctx.roundRect(C2.x1,C2.top,C2.x2-C2.x1,cbh,8); } else { ctx.rect(C2.x1,C2.top,C2.x2-C2.x1,cbh); }
        ctx.stroke();
        ctx.fillStyle='#facc15'; ctx.fillRect(C2.x1+2,C2.top+2,C2.x2-C2.x1-4,20);
        ctx.fillStyle='#000000'; ctx.font='bold 12.5px '+F; ctx.textAlign='center';
        ctx.fillText('كوبون هدية',220,C2.top+17);
        var ctxt=String(o.nice||'').trim();
        if(ctxt){
          ctx.textAlign='right'; ctx.font='bold 12px '+F; ctx.fillStyle='#000000';
          var cw2=String(ctxt).split(/\s+/), cl=[''], ck=0;
          cw2.forEach(function(w){ var t2=cl[ck]?(cl[ck]+' '+w):w; if(ctx.measureText(t2).width>370&&ck<1){ck++;cl[ck]=w;} else cl[ck]=t2; });
          cl.forEach(function(t2,i){ if(t2) ctx.fillText(t2,C2.x2-12,C2.textTop+i*18); });
        }
        var cq2=C2.qr, cpad=2;
        ctx.save(); ctx.imageSmoothingEnabled=false;
        ctx.drawImage(p.cpnBig,cq2.x+cpad,cq2.y+cpad,cq2.w-cpad*2,cq2.h-cpad*2);
        ctx.restore();
        ctx.restore();
      }
      ctx.font='bold 11.5px '+F; ctx.fillStyle='#334155'; ctx.textAlign='center';
      ctx.fillText(o.footer||'شكراً لزيارتكم · نافــع ستور · 01050805027',220,L.footer.y+8);
    }
    ctx.restore();
  }

  function render(inv,items,o,S0){
    o=o||{}; inv=inv||{}; items=items||[];
    var per=5, n=items.length, pages=Math.max(1,Math.ceil(n/per)), rowsPer=(n<=1?1:5);
    var hasCpn=!!(String(o.nice||'').trim()||inv.couponCode||o.cpnUrl);
    var hasNote=!!String(inv.receiptComment||o.noteText||'').trim();
    var L=T.layout(rowsPer,hasCpn,hasNote), S=(S0>0?S0:(576/440)); /* default: printer width for 80mm paper; pass 2 for a screen-size preview */
    var cv=document.createElement('canvas'); cv.width=L.W*S; cv.height=L.H*S*pages;
    var ctx=cv.getContext('2d'); ctx.scale(S,S);
    var sumLines=0; items.forEach(function(it){ sumLines+=window.NF_LINE.disc(it).total; });
    sumLines=Number(sumLines.toFixed(2)); o.sumLines=sumLines;
    var img=ensureImg(rowsPer<=1?'T1':'T5');
    var qr=o.qrCanvas||null, cpnBig=o.cpnCanvas||null;
    for(var p=0;p<pages;p++){
      var last=(p===pages-1);
      if(last){
        if(!qr) qr=qrCanvasFor(o.qrUrl||'');
        if(hasCpn&&!cpnBig) cpnBig=qrCanvasFor(o.cpnUrl||inv.couponCode||'');
      }
      ctx.save(); ctx.translate(0,p*L.H);
      drawPage(ctx,L,{img:img,tpl:o.tpl,inv:inv,o:o,items:items.slice(p*per,(p+1)*per),first:(p===0),last:last,qr:qr,cpnBig:cpnBig});
      ctx.restore();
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
