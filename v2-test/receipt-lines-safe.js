/* Separate returned and live units without assigning status from the first grouped row. */
const ReceiptLinesSafe = (() => {
  const cents = v => Number.isFinite(Number(v)) && v != null && v !== '' ? Math.round(Number(v)*100) : NaN;
  const unit = l => cents(l.finalUnitPrice ?? (Number(l.price)-Number(l.discount||0)));
  const number = l => Number(l.qty);
  const valid = l => !!l && typeof l.name === 'string' && Number.isSafeInteger(number(l)) && number(l)>0 && Number.isSafeInteger(unit(l));
  const needsCheck = (inv, items) => !inv?false:(!inv._pending && (Number(inv.returned)>0 || items.some(l=>l.isReturned===true)) && items.some(l=>Number(l.qty)>1));
  function observed(image, id) {
    if (image?.success !== true || image.inv?.invoiceId !== id || !Array.isArray(image.items) || !image.items.length || !image.items.every(valid)) return null;
    const items=image.items.map(l=>{const suffix=l.name.endsWith(' (مرتجع)'); const returned=typeof l.isReturned==='boolean'?l.isReturned:suffix; return {...l,name:returned&&suffix?l.name.slice(0,-' (مرتجع)'.length):l.name,isReturned:returned};});
    const live=items.filter(l=>!l.isReturned), returns=items.filter(l=>l.isReturned);
    const paid=live.reduce((n,l)=>n+number(l)*unit(l),0), returned=returns.reduce((n,l)=>n+number(l)*Math.abs(unit(l)),0);
    if (cents(image.inv.netPaid)!==paid) return null;
    return {items,paid,returned,count:live.reduce((n,l)=>n+number(l),0)};
  }
  function reconcile(inv, grouped, image) {
    const actual=observed(image,inv.invoiceId);
    if (!actual || !grouped.every(valid) || actual.paid!==cents(inv.netPaid) || actual.returned!==cents(inv.returned||0)) return null;
    if (inv.itemCount!=null && Number(inv.itemCount)!==actual.count) return null;
    const map=new Map();
    for(let i=0;i<grouped.length;i++) {
      const l=grouped[i], k=JSON.stringify([l.name,unit(l)]);
      if(map.has(k)) return null;
      map.set(k,{i,live:0,returned:0});
    }
    for(const r of actual.items) {
      const match=map.get(JSON.stringify([r.name,unit(r)]));
      if(!match) return null;
      // Legacy image data uses a suffix instead of a boolean. Reject the rare literal-name collision.
      if(r.isReturned && map.has(JSON.stringify([r.name+' (مرتجع)',unit(r)]))) return null;
      match[r.isReturned?'returned':'live']+=number(r);
    }
    const result=[];
    for(const counts of map.values()) {
      const item=grouped[counts.i], mixed=counts.live>0&&counts.returned>0;
      if(counts.live+counts.returned!==number(item)) return null;
      if (typeof item.isReturned==='boolean' && counts[item.isReturned?'returned':'live']===0) return null;
      for(const isReturned of [true,false]) {
        const qty=counts[isReturned?'returned':'live']; if(!qty) continue;
        const row={...item,qty,total:qty*unit(item)/100,isReturned};
        // Same suffix the server's own receipt grouping uses: keeps warranty entries (keyed by code/name) off a returned unit.
        if (isReturned && !/ \(مرتجع\)$/.test(row.name)) row.name += ' (مرتجع)';
        if(mixed) {
          // An archive's first note isn't evidence that both returned and replaced units have the same warranty.
          // Preserve only fields whose row identity is proved by the original first status and a single unit.
          if(item.isReturned!==isReturned || qty!==1) for(const key of ['note','_row','row','wDays','warrantyDays','warrantyEnd','warrantyText']) delete row[key];
        }
        result.push(row);
      }
    }
    return {inv:{...inv,_returnsReconciled:true},items:result};
  }
  function directPng(ov) {
    if (!ov?.inv || !Array.isArray(ov.items) || !ov.items.some(it=>it.isReturned || String(it.name||'').endsWith(' (مرتجع)'))) return ov;
    const a=observed({...ov,success:true},ov.inv.invoiceId);
    if(!a) return null;
    return {...ov,inv:{...ov.inv,returned:a.returned/100,_returnsReconciled:true},items:a.items};
  }
  let generation=0;
  async function show(inv,items,done,env) {
    const g=++generation;
    if (!needsCheck(inv,items)) return done(inv,items);
    const owner=env && env.owner;
    try {
      const image=await env.read(inv.invoiceId);
      if(g!==generation || owner!==env.owner) return;
      const safe=reconcile(inv,items,image);
      if(!safe) throw new Error('mismatch');
      done(safe.inv,safe.items);
    } catch (_) {
      if(g===generation && owner===env.owner) env.block();
    }
  }
  return {needsCheck,reconcile,directPng,show,cancel(){generation++;}};
})();
