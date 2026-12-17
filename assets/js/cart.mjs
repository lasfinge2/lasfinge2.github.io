import {track} from './metrics.mjs';
import {catalogTime,LIMIT,money,configurations,hydrate,opening,quote} from './core.mjs';
import {byId,el,notice} from './dom.mjs';

const KEY='la-sfinge-2-cart-v2';
const clean=(value,n=180)=>String(value??'').trim().slice(0,n).replace(/[\r\n\t]+/g,' ');
import {pending} from './modules.mjs';
export function createCart(initial,readFresh,changed){
  let data=initial, online=!initial.offline, selected=0, working=false;
  const dialog=byId('cart'), fields=byId('checkout'), summary=byId('totals');
  const selector=byId('person-select'), rename=byId('person-name'), out=byId('cart-lines');
  const send=byId('checkout-button'), feedback=byId('checkout-status'), zoneNotice=byId('zone-notice');
  let saved=[];
  try{saved=JSON.parse(localStorage.getItem(KEY)||'[]');}catch{}
  let rows=hydrate(saved,data.menu.products).map(row=>({...row,review:row.changed,notes:'',drink:''}));
  const names=Array.from({length:Math.max(1,...rows.map(row=>row.person+1))},(_,i)=>'Persona '+(i+1));
  function label(i){return clean(names[i],50)||'Persona '+(i+1);}
  function zone(){
    return fields.elements.fulfilment.value==='delivery'
      ? data.settings.delivery.find(z=>z.id===fields.elements.zone.value) : null;
  }
  function persist(){
    const config=(row)=>!row.available||row.optionsChanged ? row.rawOptions : {...row.options.choices,extras:row.options.extras,flavors:row.options.flavors};
    try{
      localStorage.setItem(KEY, JSON.stringify(rows.map(r=>({
        id:r.id,person:r.person,quantity:r.quantity,options:config(r),seen:r.review&&r.previousSeen!==undefined?r.previousSeen:r.unit
      }))));
    }catch{}
  }
  function orderTotal(){
    const timeRequired=!!data.settings.preorders&&!opening(data.hours,catalogTime(data)).open;
    fields.elements.time.required=timeRequired;
    byId('time-star').hidden=!timeRequired;
    const total=quote(rows,data.offers,zone(),catalogTime(data));
    const parts=[['Subtotale prodotti',total.subtotal],['Supplementi',total.supplements],['Sconti',total.discount?-total.discount:0],['Consegna',total.delivery],['Totale '+(total.partial?'indicativo':'finale'),total.total]];
    summary.replaceChildren(...parts.flatMap(([label,value],i)=>[
      el('dt',{text:label,class:i===4?'total':null}),
      el('dd',{text:money(value),class:i===4?'total':null})
    ]),...total.discounts.flatMap(d=>[el('dt',{text:d.name}),el('dd',{text:money(-d.cents)})]));
    const count=rows.reduce((sum,row)=>sum+row.quantity,0);
    byId('cart-launch').textContent='Il tuo ordine · '+count+(count?' · '+(total.partial?'≈ ':'')+money(total.total):'');
    return total;
  }
  function showPeople(){
    selector.replaceChildren(...names.map((_,i)=>el('option',{value:i,text:label(i)})));
    selector.value=selected;
    rename.value=names[selected];
    byId('remove-person').disabled=names.length===1;
    byId('add-person').disabled=names.length>=30;
  }
  function detail(row){
    const choices=(row.product?.groups||[]).flatMap(g=>row.options.choices[g.id]?.length?[g.name+': '+row.options.choices[g.id].join(', ')]:[]);
    if(row.options.flavors.length)choices.push('Gusti: '+row.options.flavors.map(id=>data.menu.products.find(p=>p.id===id)?.name||id).join(', '));
    if(row.drink)choices.push('Bibita richiesta: '+row.drink);
    for(const extra of row.product?.extras||[]){
      if(row.options.extras.includes(extra.id))choices.push(extra.name+' (+'+money(extra.priceCents)+')');
    }
    return choices.join(' · ');
  }
  function consume(index, value){
    const row=rows[index];
    if(!row||(value>0&&rows.reduce((sum,r)=>sum+r.quantity,0)>=500))return;
    row.quantity+=value;
    if(row.quantity<=0)rows.splice(index,1);
    persist();render();
    if(!dialog.open)return;
    const target=row.quantity>0?out.querySelector('[data-qty="'+index+':'+value+'"]'):null;
    (target||selector).focus();
  }
  function render() {
    orderTotal();
    const busy=rows.some(r=>!r.available||r.review||r.optionsChanged);
    send.disabled=working||!online||!rows.length||busy;
    byId('clear-cart').disabled=!rows.length;

    out.replaceChildren();
    if(!rows.length)out.append(el('p',{class:'subtle',text:'Il carrello è vuoto.'}));
    names.forEach((_,person)=>{
      const personRows=rows.map((row,index)=>({row,index})).filter(v=>v.row.person===person);
      if(!personRows.length)return;
      const group=el('div',{class:'cart-person'},el('h3',{text:label(person)}));
      for(const {row,index} of personRows){
        const name=row.product?.name||'Prodotto rimosso dal menù';
        const note=el('input',{value:row.notes,maxlength:150,oninput:e=>row.notes=e.target.value});
        const controls=el('div',{class:'quantity'},
          el('button',{type:'button','aria-label':'Togli una porzione di '+name,'data-qty':index+':-1',onclick:()=>consume(index,-1)},'−'),
          el('span',{text:row.quantity}),
          el('button',{type:'button','aria-label':'Aggiungi una porzione di '+name,disabled:row.quantity>=LIMIT||!row.available,'data-qty':index+':1',onclick:()=>consume(index,1)},'+'));
        const details=el('div',{},el('strong',{text:name}),el('p',{class:'subtle',text:detail(row)}),
          el('p',{text:row.unit===null?'Prezzo da confermare':money((row.unit+row.supplement)*row.quantity)}));
        const entry=el('div',{class:'cart-row'},details,controls);
        if(!row.available||row.optionsChanged){entry.append(el('p',{class:'notice',text:'Prodotto o personalizzazione non più disponibile. Rimuovi la voce e scegli dal menù aggiornato.'}));}
        if(row.review)entry.append(el('button',{type:'button',onclick:()=>{row.review=false;persist();render();}},'Accetta il nuovo prezzo'));
        if(row.available)entry.append(el('label',{},'Nota per '+name,note));
        group.append(entry);
      }
      out.append(group);
    });
    const suggestions=byId('complement');
    suggestions.replaceChildren();
    if(rows.length&&!rows.some(r=>r.product?.category==='bevande'||r.product?.drink)){
      const drink=data.menu.products.find(p=>p.available&&p.category==='bevande'&&p.priceCents!==null);
      if(drink)suggestions.append(el('button',{type:'button',onclick:()=>add(drink)},'Aggiungi '+drink.name.toLowerCase()+' · '+money(drink.priceCents)));
    }
  }
  function add(product,options={},drink='',note=''){
    const notes=clean(note,150);
    const config=configurations(product,options,data.menu.products);
    if(!product.available||!config.complete||rows.reduce((sum,r)=>sum+r.quantity,0)>=500)return false;
    const first=!rows.length;
    const existing=rows.find(r=>r.id===product.id&&r.person===selected&&r.drink===drink&&r.notes===notes&&r.available&&
      JSON.stringify(r.options)===JSON.stringify(config));
    if(existing){
      if(existing.quantity===LIMIT)return false;
      existing.quantity+=1;
    }else{
      if(rows.length>=200)return false;
      const [row]=hydrate([{id:product.id,person:selected,quantity:1,options,seen:product.priceCents}],data.menu.products);
      rows.push({...row,notes,drink});
    }
    if(first)track('cart');
    track('add',product.id);
    persist();render();notice(feedback);

    return true;
  }
  function selectedRows(id){
    return rows.filter(row=>row.person===selected&&row.id===id);
  }
  function quantity(id){
    return selectedRows(id).reduce((sum,row)=>sum+row.quantity,0);
  }
  function removeOne(id){
    const matches=selectedRows(id);
    if(!matches.length)return false;
    const index=rows.indexOf(matches[0]);
    if(matches.length>1){
      render();
      dialog.showModal();
      out.querySelector('[data-qty="'+index+':-1"]').focus();
      notice(feedback,'Scegli da quale variante togliere una porzione.');
      return false;
    }
    consume(index,-1);
    return true;
  }
  function useData(next){
    const old=rows;
    rows=old.map(row=>{
      const options=!row.available||row.optionsChanged?row.rawOptions:{...row.options.choices,extras:row.options.extras,flavors:row.options.flavors};
      const [fresh]=hydrate([{id:row.id,person:row.person,quantity:row.quantity,options,seen:row.unit}],next.menu.products);
      return {...fresh,notes:row.notes,drink:row.drink,previousSeen:row.previousSeen===undefined?row.unit:row.previousSeen,
        review:row.review||fresh.changed,optionsChanged:row.optionsChanged||fresh.optionsChanged};
    });
    data=next;online=!next.offline;
    zones();persist();render();
  }
  function zones(){
    const suspended=data.settings.deliveryPaused||!data.settings.delivery.length;
    fields.querySelector('[value="delivery"]').disabled=suspended;
    byId('delivery-paused').hidden=!suspended;
    const select=fields.elements.zone;
    const previous=select.value||'lanzo';
    select.replaceChildren(...data.settings.delivery.map(z=>el('option',{value:z.id,text:z.label+' · '+money(z.cents)})));
    if(data.settings.delivery.some(z=>z.id===previous))select.value=previous;
    delivery();
  }
  function delivery(){
    const city=clean(fields.elements.city.value).toLocaleLowerCase('it-IT');
    if(city){
      const match=data.settings.delivery.find(z=>z.city?.toLocaleLowerCase('it-IT')===city);
      if(match)fields.elements.zone.value=match.id;
      else if(zone()?.city){
        const outside=data.settings.delivery.find(z=>!z.confirmed);
        fields.elements.zone.value=outside?.id??'';
      }
    }
    const selectedZone=zone();
    if(fields.querySelector('[value="delivery"]').disabled&&fields.elements.fulfilment.value==='delivery'){
      fields.elements.fulfilment.value='';
    }
    const wantsDelivery=fields.elements.fulfilment.value==='delivery';
    byId('delivery-fields').hidden=!wantsDelivery;
    for(const k of ['address','number','city','zone'])fields.elements[k].required=wantsDelivery;
    zoneNotice.hidden=!wantsDelivery||selectedZone?.confirmed===true;
    orderTotal();
  }
  selector.addEventListener('change',()=>{selected=Number(selector.value);rename.value=names[selected];});
  rename.addEventListener('change',()=>{names[selected]=clean(rename.value,50)||'Persona '+(selected+1);showPeople();render();});
  byId('add-person').onclick=()=>{if(names.length>=30)return;names.push('Persona '+(names.length+1));selected=names.length-1;showPeople();rename.focus();};
  byId('remove-person').onclick=()=>{
    if(names.length<=1)return;
    if(rows.some(r=>r.person===selected)&&!confirm('Eliminare questa persona e i suoi piatti?'))return;
    rows=rows.filter(r=>r.person!==selected).map(r=>r.person>selected?{...r,person:r.person-1}:r);
    names.splice(selected,1);selected=Math.min(selected,names.length-1);showPeople();persist();render();
  };
  byId('clear-cart').onclick=()=>{if(rows.length&&confirm('Svuotare il carrello?')){rows=[];persist();render();}};
  fields.addEventListener('change',delivery);
  fields.addEventListener('submit',async e=>{
    e.preventDefault();if(working||!online||!rows.length)return;
    let values=new FormData(fields);
    if(!clean(values.get('name'),80)){notice(feedback,'Inserisci il nome del cliente.');fields.elements.name.focus();return;}
    if(!values.get('fulfilment')){notice(feedback,'Seleziona ritiro o consegna.');return;}
    if(values.get('fulfilment')==='delivery'&&['address','number','city'].some(k=>!clean(values.get(k)))){
      notice(feedback,'Completa indirizzo, numero civico e comune.');return;
    }
    const shown=orderTotal();
    working=true;render();notice(feedback,'Verifica del menù in corso…');
    try{
      const latest=await readFresh();
      useData(latest);changed(latest);
      if(latest.offline)throw new Error('Menù di emergenza. Contatta il negozio per ordinare.');
      if(values.get('fulfilment')==='delivery'&&(latest.settings.deliveryPaused||!latest.settings.delivery.length)){
        fields.elements.fulfilment.value='';
        delivery();
        notice(feedback,'Consegne sospese. Conferma se desideri il ritiro in negozio.');return;
      }
      values=new FormData(fields);
      if(rows.some(r=>!r.available||r.review||r.optionsChanged)){notice(feedback,'Il menù è stato aggiornato. Controlla prezzi e disponibilità prima di continuare.');return;}
      if(!opening(data.hours,catalogTime(data)).open&&(!data.settings.preorders||!values.get('time'))){
        notice(feedback,data.settings.preorders?'Indica l’orario desiderato per il preordine.':'Il locale è chiuso. Potrai inviare l’ordine all’apertura.');return;
      }
      const total=orderTotal();
      if(total.total!==shown.total||total.delivery!==shown.delivery||total.discount!==shown.discount){
        notice(feedback,'Totale aggiornato. Controlla il riepilogo prima di continuare.');return;
      }
      const mode=values.get('fulfilment')==='delivery';
      const z=zone();
      if(mode&&!z){notice(feedback,'Seleziona una zona disponibile.');return;}
      const lines=['Ciao, vorrei ordinare da La Sfinge 2.','Nome: '+clean(values.get('name')),mode?'Consegna a domicilio':'Ritiro in negozio'];
      if(mode){
        lines.push('Indirizzo: '+['address','number','city'].map(k=>clean(values.get(k))).join(', '));
        if(values.get('intercom'))lines.push('Citofono: '+clean(values.get('intercom')));
        if(z&&!z.confirmed)lines.push('Zona e costo di consegna da confermare: '+z.label);
      }
      if(values.get('time'))lines.push('Orario richiesto: '+clean(values.get('time')));
      names.forEach((_,person)=>{
        const items=rows.filter(r=>r.person===person);
        if(!items.length)return;
        lines.push('',label(person));
        items.forEach(r=>{
        const unit=r.unit===null?'prezzo da confermare':money(r.unit)+' cad.';
          const extra=[detail(r),r.notes?'Nota: '+clean(r.notes,150):''].filter(Boolean).join(' · ');
          lines.push(r.quantity+' × '+r.product.name+' — '+unit+(extra?' ('+extra+')':''));
        });
      });
      if(values.get('notes'))lines.push('Note: '+clean(values.get('notes')));
      total.discounts.forEach(o=>lines.push('Offerta '+o.name+': −'+money(o.cents)));
      lines.push('', 'Subtotale prodotti: '+money(total.subtotal),'Supplementi: '+money(total.supplements),
        'Sconti: '+money(total.discount),'Consegna: '+money(total.delivery),
        (total.partial?'Totale indicativo: ':'Totale finale: ')+money(total.total));
      const loyalty=values.get('loyalty')?.trim().toLowerCase()||null;
      if(loyalty){
        if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(loyalty)){
          notice(feedback,'Usa il codice della tessera mostrato sotto il QR. Tieni privato il codice di recupero.');return;
        }
        lines.push('Tessera fedeltà · '+loyalty);
      }
      const reference=await pending(rows,data.revision,z,total,loyalty);
      if(reference)lines.splice(1,0,'Richiesta da confermare · '+reference);
      const url=new URL('https://wa.me/'+data.settings.whatsapp);
      url.searchParams.set('text',lines.join('\n'));
      notice(feedback,'Riepilogo pronto per WhatsApp. Il carrello resta disponibile.');
      track('whatsapp');
      location.assign(url.href);
    }catch(error){notice(feedback,error.message||'Verifica dei dati non riuscita. Riprova.');}
    finally{working=false;render();}
  });
  document.querySelectorAll('[data-open-cart]').forEach(b=>b.onclick=()=>{render();dialog.showModal();});
  showPeople();zones();render();
  return {add,quantity,removeOne,person:()=>names.length>1?label(selected):'',refreshTotals:orderTotal,setOnline(value){if(online!==value){online=value;render();}},useData};
}
