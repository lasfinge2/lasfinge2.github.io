import {orders,cards} from './modules.mjs';
import {statistics} from './stats.mjs';
import {activeOffers,money,opening,rome,validate} from '../assets/js/core.mjs';
import {byId,el} from '../assets/js/dom.mjs';

import {connect} from './auth.mjs';

const files={menu:'menu.json',settings:'settings.json',hours:'opening-hours.json',offers:'offers.json'};
const status=byId('status'), workspace=byId('workspace');
const slug=v=>v.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75);
const list=v=>v.split(/[\n,]/).map(s=>s.trim()).filter(Boolean);
const asLines=v=>v.split('\n').map(s=>s.trim()).filter(Boolean);
const cents=v=>{
  if(!v.trim())return null;
  if(!/^\d+(?:[,.]\d{1,2})?$/.test(v.trim()))throw new Error('Inserisci un prezzo in euro con al massimo due decimali.');
  const [whole,fraction='']=v.trim().replace(',','.').split('.');
  return Number(whole)*100+Number(fraction.padEnd(2,'0'));
};
const price=v=>v==null?'':(v/100).toFixed(2);
const debug=(text='')=>status.textContent=text;
const label=(name,field)=>el('label',{},name,field);
const input=(name,value='',type='text',props={})=>el('input',{name,value,type,...props});
const text=(name,value='')=>el('textarea',{name,rows:2},value??'');
const check=(name,title,checked=false)=>el('label',{class:'check'},el('input',{name,type:'checkbox',checked}),title);
const btn=(value,onclick)=>el('button',{type:'button',onclick},value);
const opt=(values,selected,multiple=false)=>values.map(([id,n])=>el('option',{value:id,selected:multiple?selected.includes(id):selected===id,text:n}));
const select=(name,values,selected='',multiple=false)=>el('select',{name,multiple,size:multiple?6:null},opt(values,selected,multiple));
const options=(array)=>array.map(x=>[x.id,x.name]);
let data,state,rpc,dirty=false,busy=false,editPending=false,view='dashboard';
let itemIndex=0;
function save(work,success){
  try{const copy=structuredClone(data);work(copy);data=validate(copy);dirty=true;editPending=false;debug(success);render();}
  catch(error){debug(error.message);}
}
function pending(){
  editPending=true;
  syncControls();
}
function form(title,fields,submit){
  const node=el('form',{onsubmit:e=>{e.preventDefault();submit(new FormData(e.target));}},
    el('h2',{text:title}),fields,el('button',{class:'primary',type:'submit'},'Applica modifiche alla scheda'));
  node.addEventListener('input',event=>{
    if(event.target.name==='pick')return;
    pending();
  });
  workspace.replaceChildren(node);
  return node;
}
function picker(records, newLabel){
  const chosen=select('pick',records.map((p,i)=>[String(i),p.name]),String(itemIndex));
  chosen.onchange=()=>{
    if(!leaveForm()){chosen.value=String(itemIndex);return;}
    itemIndex=Number(chosen.value);render();
  };
  return el('div',{class:'actions'},...(records.length?[label('Seleziona',chosen)]:[]),btn(newLabel,()=>{if(leaveForm()){itemIndex=-1;render();}}));
}
function uniqueId(name, records){
  const value=slug(name)||'nuovo';
  let id=value, i=2;
  while(records.some(r=>r.id===id))id=value+'-'+i++;
  return id;
}
function products(){
  const product=data.menu.products[itemIndex]||{groups:[],extras:[],available:true,allergens:null,ingredients:[]};
  const formEl=form(product.id?'Modifica prodotto':'Nuovo prodotto',[
    picker(data.menu.products,'Nuovo prodotto'),
    el('div',{class:'controls'},label('Nome',input('name',product.name)),label('Categoria',select('category',options(data.menu.categories),product.category)),
      label('Prezzo in euro (vuoto se da confermare)',input('price',price(product.priceCents))),
      label('Immagine nel sito (percorso img/…)',input('image',product.image))),
    label('Descrizione',text('description',product.description)),label('Ingredienti (uno per riga)',text('ingredients',product.ingredients.join('\n'))),
    check('available','Disponibile',product.available),check('verified','Allergeni verificati dal titolare',product.allergens!==null),
    label('Allergeni verificati (uno per riga)',text('allergens',(product.allergens||[]).join('\n'))),
    check('drink','Consenti al cliente di indicare una bibita',product.drink),
    label('Numero di gusti per pizza maxi',input('flavors',product.pizzaFlavors??0,'number',{min:0,max:4})),
    el('details',{},el('summary',{text:'Personalizzazioni e supplementi'}),
      label('Varianti: nome | minimo | massimo | scelte separate da virgola',text('groups',product.groups.map(g=>[g.name,g.min,g.max,g.options.join(', ')].join(' | ')).join('\n'))),
      label('Supplementi: nome | prezzo in euro',text('extras',(product.extras||[]).map(e=>[e.name,price(e.priceCents)].join(' | ')).join('\n'))))
  ],v=>save(d=>{
    const groups=asLines(v.get('groups')).map(row=>{
      const [name,min,max,choices]=row.split('|').map(s=>s.trim());
      if(choices===undefined)throw new Error('Controlla il formato delle varianti.');
      return {id:product.groups.find(g=>g.name===name)?.id||slug(name),name,min:Number(min),max:Number(max),options:list(choices)};
    });
    const extras=asLines(v.get('extras')).map(row=>{
      const [name,p]=row.split('|').map(s=>s.trim());
      if(!p)throw new Error('Inserisci il prezzo per ogni supplemento.');
      return {id:product.extras?.find(e=>e.name===name)?.id||slug(name),name,priceCents:cents(p)};
    });
    const record={...product,id:product.id||uniqueId(v.get('name'),d.menu.products),name:v.get('name').trim(),
      category:v.get('category'),priceCents:cents(v.get('price')),image:v.get('image').trim()||undefined,
      description:v.get('description').trim(),ingredients:asLines(v.get('ingredients')),allergens:v.has('verified')?asLines(v.get('allergens')):null,
      available:v.has('available'),drink:v.has('drink'),pizzaFlavors:Number(v.get('flavors')),groups,extras};
    if(itemIndex<0){d.menu.products.push(record);itemIndex=d.menu.products.length-1;}else d.menu.products[itemIndex]=record;
  },'Prodotto salvato in memoria.'));
  if(product.id)formEl.append(btn('Elimina prodotto',()=>{
    if(!confirm('Eliminare questo prodotto?'))return;
    save(d=>{
      if(d.offers.some(o=>o.products.includes(product.id)||o.bundle.some(b=>b.productId===product.id)))throw new Error('Rimuovi prima il prodotto dalle promozioni che lo usano.');
      d.menu.products.splice(itemIndex,1);d.settings.recommended=d.settings.recommended.filter(i=>i!==product.id);itemIndex=0;
    },'Prodotto eliminato.');
  }));
}
function categories(){
  const category=data.menu.categories[itemIndex]||{};
  const formEl=form(category.id?'Modifica categoria':'Nuova categoria',[
    picker(data.menu.categories,'Nuova categoria'),label('Nome',input('name',category.name)),label('Nota',text('note',category.note)),
    label('Immagine nel sito (percorso img/…)',input('image',category.image)),check('compact','Immagine compatta',category.compact)
  ],v=>save(d=>{
    const record={id:category.id||uniqueId(v.get('name'),d.menu.categories),name:v.get('name').trim(),note:v.get('note').trim(),image:v.get('image').trim()||undefined,compact:v.has('compact')};
    if(itemIndex<0){d.menu.categories.push(record);itemIndex=d.menu.categories.length-1;}else d.menu.categories[itemIndex]=record;
  },'Categoria salvata in memoria.'));
  if(category.id)formEl.append(btn('Elimina categoria',()=>{
    if(!confirm('Eliminare questa categoria?'))return;
    save(d=>{
      if(d.menu.products.some(p=>p.category===category.id)||d.offers.some(o=>o.category===category.id))throw new Error('Sposta i prodotti e le offerte della categoria prima di eliminarla.');
      d.menu.categories.splice(itemIndex,1);itemIndex=0;
    },'Categoria eliminata.');
  }));
}
const weekdays=['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
function slots(value){return list(value).map(row=>row.split('-').map(x=>x.trim()));}
function slotText(items){return (items||[]).map(times=>times.join('-')).join(', ');}
function offers(){
  const o=data.offers[itemIndex]||{products:[],bundle:[],stackWith:[],days:[],slots:[],type:'fixed'};
  const bundle=el('div',{});const bundleRows=[];
  function addBundle(id='',qty=1){
    const selectProduct=select('bundle-product',options(data.menu.products),id);
    const quantity=input('bundle-quantity',qty,'number',{min:1,max:50});
    const row=el('div',{class:'controls'},label('Prodotto incluso',selectProduct),label('Quantità',quantity));
    const selected={row,selectProduct,quantity};
    row.append(btn('Rimuovi',()=>{bundleRows.splice(bundleRows.indexOf(selected),1);row.remove();pending();}));bundleRows.push(selected);bundle.append(row);
  }
  o.bundle.forEach(b=>addBundle(b.productId,b.quantity));
  const types=[['fixed','Prezzo fisso'],['percent','Percentuale'],['amount','Sconto in euro'],['delivery','Consegna gratuita']];
  const schedule=days=>{
    const start=rome().day;
    const end=new Date(start);
    end.setUTCDate(end.getUTCDate()+days);
    f.elements.start.value=start+'T00:00';
    f.elements.end.value=end.toISOString().slice(0,10)+'T00:00';
    pending();
  };
  const f=form('Promozione',[
    el('div',{class:'actions'},btn('Solo oggi',()=>schedule(1)),btn('Sette giorni',()=>schedule(7))),
    picker(data.offers,'Nuova promozione'),label('Nome',input('name',o.name)),label('Descrizione',text('description',o.description)),
    label('Condizioni',text('conditions',o.conditions)),check('active','Attiva',o.active),
    el('p',{text:o.id?'Stato · '+offerStatus(o):''}),
    el('div',{class:'controls'},label('Tipo',select('type',types,o.type)),label('Valore in euro o percentuale',input('value',o.type==='percent'?o.value:o.value!=null?price(o.value):'')),
      label('Priorità (valore più alto per prima)',input('priority',o.priority??0,'number',{min:0,max:10000})),
      label('Spesa minima in euro',input('minimum',price(o.minimumCents)))),
    el('div',{class:'controls'},label('Inizio (ora di Roma)',input('start',o.start,'datetime-local')),label('Fine (ora di Roma)',input('end',o.end,'datetime-local'))),
    el('fieldset',{},el('legend',{text:'Giorni validi (nessuno selezionato = tutti)'}),weekdays.map((day,i)=>check('day-'+i,day,o.days?.includes(i)))),
    label('Fasce orarie (es. 18:00-20:30, 22:00-01:00)',input('slots',slotText(o.slots))),
    check('all','Applica a tutto il menù',o.productScope==='all'),
    label('Oppure categoria',select('category',[['','Nessuna'],...options(data.menu.categories)],o.category||'')),
    label('E/o prodotti (selezione multipla)',select('products',options(data.menu.products),o.products,true)),
    el('fieldset',{},el('legend',{text:'Prodotti del menù combinato'}),bundle,btn('Aggiungi prodotto al menù',()=>{addBundle();pending();})),
    label('Cumulabile con (serve consenso reciproco)',select('stack',options(data.offers.filter(x=>x.id!==o.id)),o.stackWith,true)),
    label('Immagine nel sito (percorso img/…)',input('image',o.image))
  ],v=>save(d=>{
    const type=v.get('type');
    const record={id:o.id||uniqueId(v.get('name'),d.offers),name:v.get('name').trim(),description:v.get('description').trim(),
      conditions:v.get('conditions').trim(),image:v.get('image').trim()||undefined,type,
      value:type==='delivery'?0:type==='percent'?(v.get('value').trim()?Number(v.get('value')):NaN):cents(v.get('value')),
      priority:Number(v.get('priority')),minimumCents:cents(v.get('minimum'))??0,
      start:v.get('start')||undefined,end:v.get('end')||undefined,archived:!!o.archived,active:!o.archived&&v.has('active'),
      days:weekdays.flatMap((_,i)=>v.has('day-'+i)?[i]:[]),slots:slots(v.get('slots')),
      productScope:v.has('all')?'all':undefined,category:v.get('category')||undefined,products:v.getAll('products'),
      bundle:bundleRows.map(b=>({productId:b.selectProduct.value,quantity:Number(b.quantity.value)})),stackWith:v.getAll('stack')};
    if(itemIndex<0){d.offers.push(record);itemIndex=d.offers.length-1;}else d.offers[itemIndex]=record;
  },'Promozione salvata in memoria.'));
  if(o.id)f.append(
    btn('Duplica',()=>{
      if(!leaveForm())return;
      save(d=>{
        const name=o.name+' (copia)';
        d.offers.push({...structuredClone(o),id:uniqueId(name,d.offers),name,active:false,archived:false,stackWith:[]});
        itemIndex=d.offers.length-1;
      },'Copia creata e pronta per le modifiche.');
    }),
    btn(o.archived?'Ripristina':'Archivia',()=>{
      if(!leaveForm())return;
      save(d=>{
        d.offers[itemIndex].archived=!o.archived;
        d.offers[itemIndex].active=false;
      },o.archived?'Offerta ripristinata come disattivata.':'Offerta archiviata.');
    })
  );
}
function offerStatus(o){
  const now=rome().stamp;
  if(o.archived)return 'Archiviata';
  if(o.end&&now>=o.end)return 'Scaduta';
  if(!o.active)return 'Disattivata';
  return activeOffers([o]).length?'Attiva':'Programmata';
}
function dashboard(){
  const live=opening(data.hours).open;
  const groups=['Attiva','Programmata','Scaduta','Disattivata','Archiviata'].map(label=>{
    const offersByStatus=data.offers.filter(o=>offerStatus(o)===label);
    return el('section',{class:'card'},el('h3',{text:label+' · '+offersByStatus.length}),
      ...offersByStatus.map(o=>el('div',{class:'actions'},btn(o.name,()=>openOffer(o)),
        o.archived?null:btn(o.active?'Disattiva':'Attiva',()=>save(d=>{
          d.offers.find(x=>x.id===o.id).active=!o.active;
        },'Stato aggiornato. Premi Salva e pubblica.')))));
  });
  workspace.replaceChildren(el('h2',{text:'Dashboard'}),
    el('p',{text:data.menu.products.filter(p=>p.available).length+' prodotti disponibili su '+data.menu.products.length+' · '+(live?'Aperto':'Chiuso')}),
    el('div',{class:'actions'},
      btn('Modifica orari',()=>{view='hours';render();}),
      btn('Modifica prezzi e disponibilità',()=>{view='prices';render();}),
      btn(data.settings.deliveryPaused?'Riattiva consegne':'Sospendi consegne',()=>save(d=>{
        d.settings.deliveryPaused=!d.settings.deliveryPaused;
      },'Consegne aggiornate nella scheda. Premi Salva e pubblica.')),
      btn('Chiudi oggi',()=>{
        if(confirm('Impostare la chiusura per oggi fino a mezzanotte?'))save(d=>{
          d.hours.exceptions[rome().day]=[];
        },'Chiusura impostata. Premi Salva e pubblica.');
      })),
    el('div',{class:'controls'},groups));
}
function dayEditor(title,initial){
  const closed=input('closed','','checkbox',{checked:!initial.length});
  const rows=el('div',{class:'time-rows'});
  const add=btn('Aggiungi fascia',()=>{append();pending();});
  const fields=el('div',{},rows,add);
  const card=el('fieldset',{class:'schedule'},el('legend',{text:title}),
    el('label',{class:'check'},closed,'Chiuso'),fields);
  function append([start,end]=['','']){
    const from=input('from',start,'time',{required:true});
    const to=input('to',end==='24:00'?'00:00':end,'time',{required:true});
    const row=el('div',{class:'time-row'},label('Apertura',from),label('Chiusura',to));
    const remove=btn('Rimuovi',()=>{
      row.remove();
      if(!rows.childElementCount)closed.checked=true;
      update();pending();
    });
    row.append(remove);rows.append(row);
    add.disabled=rows.childElementCount>=12;
  }
  function update(){
    if(!closed.checked&&!rows.childElementCount)append();
    fields.hidden=closed.checked;
    for(const field of rows.querySelectorAll('input'))field.disabled=closed.checked;
    add.disabled=rows.childElementCount>=12;
  }
  initial.forEach(append);
  closed.onchange=update;
  update();
  function read(){
    if(closed.checked)return [];
    return Array.from(rows.children,row=>{
      const [from,to]=row.querySelectorAll('input');
      const end=to.value==='00:00'?'24:00':to.value;
      if(from.value===end){
        from.focus();
        throw new Error(title+' · Scegli orari diversi per apertura e chiusura.');
      }
      return [from.value,end];
    }).sort(([a],[b])=>a.localeCompare(b));
  }
  return {card,read};
}
function hours(){
  const week=weekdays.map((day,i)=>dayEditor(day,data.hours.week[i]));
  const exceptions=el('div',{class:'week'});
  const entries=new Set();
  function addDate(date='',ranges=[]){
    const day=input('date',date,'date',{required:true});
    const {card,read}=dayEditor('Orario straordinario',ranges);
    const entry={day,read};
    entries.add(entry);
    card.querySelector('legend').after(label('Data',day));
    card.append(btn('Rimuovi eccezione',()=>{
      entries.delete(entry);card.remove();pending();
    }));
    exceptions.append(card);
    return day;
  }
  for(const [date,ranges] of Object.entries(data.hours.exceptions))addDate(date,ranges);
  const editor=form('Orari di apertura',[
    el('p',{text:'Ora di Roma. Per chiudere a mezzanotte scegli 00:00. Se la chiusura precede l’apertura, la fascia termina il giorno dopo.'}),
    el('div',{class:'week'},[1,2,3,4,5,6,0].map(i=>week[i].card)),
    el('h3',{text:'Festività e orari straordinari'}),
    el('p',{text:'Per queste date vale l’orario speciale al posto di quello settimanale.'}),
    exceptions,btn('Aggiungi data',()=>{addDate().focus();pending();})
  ],()=>save(d=>{
    d.hours.week=week.map(day=>day.read());
    d.hours.exceptions={};
    for(const {day,read} of entries){
      if(Object.hasOwn(d.hours.exceptions,day.value)){
        day.focus();
        throw new Error('Hai inserito due volte la stessa data.');
      }
      d.hours.exceptions[day.value]=read();
    }
  },'Orari pronti. Premi Salva e pubblica per aggiornare il menù.'));
  editor.append(btn('Salva e pubblica tutte le modifiche',()=>{
    if(editPending||dirty||state.draft)commit(true);
    else debug('Gli orari sono già aggiornati.');
  }));
}
function shop(){
  const s=data.settings;
  const zones=el('div',{}), zoneDraft=[];
  function addZone(value={}){
    const name=input('label',value.label),amount=input('cents',price(value.cents)),city=input('city',value.city);
    const checked=el('input',{type:'checkbox',checked:value.confirmed});
    const row=el('fieldset',{},label('Nome zona',name),label('Costo in euro',amount),label('Comune associato (facoltativo)',city),el('label',{class:'check'},checked,'Zona verificata'));
    const record={value,row,name,amount,city,checked};zoneDraft.push(record);
    row.append(btn('Rimuovi zona',()=>{zoneDraft.splice(zoneDraft.indexOf(record),1);row.remove();pending();}));zones.append(row);
  }
  s.delivery.forEach(addZone);
  form('Negozio e consegna',[
    check('paused','Sospendi le consegne',s.deliveryPaused),
    check('preorders','Abilita i preordini quando il locale è chiuso',s.preorders),
    label('Prodotti consigliati',select('recommended',options(data.menu.products),s.recommended,true)),
    label('Tessera fedeltà cartacea (condizioni approvate)',text('loyalty',s.loyalty)),
    label('Link ufficiale recensioni Google',input('reviews',s.googleReviews??'')),
    label('Social ufficiali (nome | indirizzo HTTPS, uno per riga)',text('social',s.social.map(a=>a.name+' | '+a.url).join('\n'))),
    label('Recapito per la privacy (da verificare)',input('privacy',s.privacyContact??'')),zones,btn('Aggiungi zona',()=>{addZone();pending();})
  ],v=>save(d=>{
    Object.assign(d.settings,{deliveryPaused:v.has('paused'),preorders:v.has('preorders'),recommended:v.getAll('recommended'),loyalty:v.get('loyalty').trim()||null,
      googleReviews:v.get('reviews').trim()||null,privacyContact:v.get('privacy').trim()||null,
      social:asLines(v.get('social')).map(line=>{const [name,url]=line.split('|').map(x=>x.trim());return {name,url};}),
      delivery:zoneDraft.map(z=>({id:z.value.id||slug(z.name.value),label:z.name.value.trim(),cents:cents(z.amount.value),
        city:z.city.value.trim()||undefined,confirmed:z.checked.checked}))});
  },'Impostazioni salvate in memoria.'));
}
function preview(){
  const s=opening(data.hours);
  workspace.replaceChildren(el('h2',{text:'Anteprima'}),el('p',{text:s.open?'Aperto ora':'Chiuso'}),
    el('h3',{text:'Promozioni attive'}),...activeOffers(data.offers).map(offerCard),
    ...data.menu.categories.map(category=>el('div',{class:'card'},el('h3',{text:category.name}),data.menu.products.filter(p=>p.category===category.id&&p.available)
      .map(p=>el('p',{text:p.name+' · '+(p.priceCents===null?'Prezzo da confermare':money(p.priceCents))})))));
}
function download(name, value){
  const blob=new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=el('a',{href:url,download:name});
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function exchange(){
  const file=el('input',{type:'file',multiple:true,accept:'.json,application/json'});
  workspace.replaceChildren(el('h2',{text:'Importa ed esporta'}),el('p',{text:'Esporta una copia oppure importa un backup da rivedere prima di pubblicare.'}),
    label('Seleziona i file JSON o il backup',file),el('div',{class:'actions'},btn('Importa',async()=>{
      try{
        const next=structuredClone(data);
        if(!file.files.length)throw new Error('Seleziona almeno un file JSON.');
        for(const entry of file.files){
          if(entry.size>1000000)throw new Error('File troppo grande.');
          const value=JSON.parse(await entry.text());
          if(entry.name==='backup-sfinge2.json'){
            const backup=validate(value);Object.keys(files).forEach(k=>next[k]=backup[k]);continue;
          }
          const key=Object.keys(files).find(k=>files[k]===entry.name);
          if(!key)throw new Error('Nome file non riconosciuto: '+entry.name);
          next[key]=value;
        }
        data=validate(next);dirty=true;debug('Backup caricato nella scheda. Puoi visualizzare l’anteprima.');file.value='';syncControls();
      }catch(error){debug(error.message);}
    })),el('div',{class:'actions'},
      ...Object.entries(files).map(([k,name])=>btn('Esporta '+name,()=>{validate(data);download(name,data[k]);})),
      btn('Esporta backup',()=>{validate(data);download('backup-sfinge2.json',data);})));
}
function render(){
  syncControls();
  const views={orders:()=>orders(workspace,rpc,row=>{
    view='cards';
    document.querySelectorAll('[data-view]').forEach(b=>b.dataset.view===view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
    cards(workspace,rpc,row);
  }),cards:()=>cards(workspace,rpc),stats:()=>statistics(workspace,rpc,data),dashboard,prices,calendar,products,categories,offers,hours,shop,preview,history,files:exchange};
  document.querySelectorAll('nav button').forEach(button=>{
    if(button.dataset.view===view)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  });
  views[view]();
}
function leaveForm(){
  if(editPending&&!confirm('Lasciare la scheda senza applicare le modifiche inserite?'))return false;
  editPending=false;
  return true;
}
function syncControls(){
  if(!state)return;
  byId('save-draft').disabled=busy||(!dirty&&!editPending);
  byId('publish').disabled=busy||(!dirty&&!state.draft&&!editPending);
  byId('discard').disabled=busy||(!dirty&&!state.draft&&!editPending);
  byId('revision').textContent=dirty?'Modifiche da salvare':state.draft?'Bozza salvata':'Catalogo pubblicato';
}
function load(next){
  const catalog=validate(next.data);
  state=next;data=catalog;dirty=false;editPending=false;itemIndex=0;
  render();
}
function friendly(error){
  if(error.code==='40001')return 'Il catalogo è cambiato. Esporta la tua copia prima di ricaricare il pannello.';
  if(['22023','23503','23505','23514'].includes(error.code))return 'Dati rifiutati dal database. '+error.message;
  return 'Operazione non confermata dal server. Controlla la connessione e verifica lo storico prima di riprovare.';
}
async function commit(publish){
  if(busy)return;
  if(editPending){
    workspace.querySelector('form').requestSubmit();
    if(editPending)return;
  }
  if(publish&&!confirm('Pubblicare subito le modifiche sul sito?'))return;
  busy=true;syncControls();workspace.inert=true;
  const previous=state;
  try{
    const next=await rpc('admin_save_catalog',{
      payload:data,expected_head:state.base,expected_draft:state.draft,publish
    });
    if(state!==previous)return;
    load(next);debug(publish?'Catalogo pubblicato.':'Bozza salvata.');
  }catch(error){if(state===previous)debug(friendly(error));}
  finally{busy=false;workspace.inert=false;syncControls();}
}
byId('save-draft').onclick=()=>commit(false);
byId('publish').onclick=()=>commit(true);
byId('discard').onclick=async()=>{
  if(busy||!confirm('Scartare la bozza e tornare al catalogo pubblicato?'))return;
  busy=true;workspace.inert=true;syncControls();
  const previous=state;
  try{
    const next=state.draft?await rpc('admin_discard_draft',{expected_draft:state.draft}):await rpc('admin_get_catalog');
    if(state===previous){load(next);debug('Bozza scartata.');}
  }catch(error){if(state===previous)debug(friendly(error));}
  finally{busy=false;workspace.inert=false;syncControls();}
};
const historyLabels={seed:'Importazione iniziale',draft:'Bozza salvata',discard:'Bozza scartata',publish:'Pubblicazione',
  'role-granted':'Accesso assegnato','role-updated':'Accesso aggiornato','role-revoked':'Accesso revocato'};
async function history(){
  const title=el('h2',{text:'Storico delle modifiche'});
  const results=el('div',{},'Caricamento…');
  workspace.replaceChildren(title,results);
  const auditDate=new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Rome'});
  try{
    const rows=await rpc('admin_history');
    results.replaceChildren(...rows.map(row=>{
      const card=el('article',{class:'card'},el('h3',{text:historyLabels[row.action]||row.action}),
        el('p',{text:auditDate.format(new Date(row.at))+(row.actor?' · Operatore '+row.actor:'')}));
      if(row.action==='publish'||row.action==='seed'){
        const snapshot=()=>rpc('admin_history_snapshot',{revision:row.revision_id});
        card.append(el('div',{class:'actions'},
          btn('Esporta versione',async()=>{
            try{download('backup-sfinge2.json',validate(await snapshot()));}catch(error){debug(friendly(error));}
          }),
          btn('Carica versione nella scheda',async()=>{
            if(!confirm('Sostituire il contenuto della scheda con questa versione?'))return;
            const previous=state;
            try{
              const copy=validate(await snapshot());
              if(state!==previous||view!=='history')return;
              data=copy;dirty=true;view='preview';render();debug('Versione caricata in anteprima.');
            }catch(error){debug(friendly(error));}
          })
        ));
      }
      return card;
    }));
  }catch(error){results.textContent=friendly(error);}
}
document.querySelectorAll('nav button').forEach(button=>button.onclick=()=>{
  if(busy||!leaveForm())return;
  view=button.dataset.view;itemIndex=0;debug();render();
});
window.addEventListener('beforeunload',event=>{
  if(dirty||editPending){event.preventDefault();event.returnValue='';}
});
connect(next=>{
  load(next);byId('access').hidden=true;byId('admin').hidden=false;
},()=>{
  data=null;state=null;dirty=false;editPending=false;view='dashboard';itemIndex=0;
  workspace.replaceChildren();debug();byId('revision').textContent='';
  byId('admin').hidden=true;byId('access').hidden=false;
}).then(call=>{rpc=call;}).catch(error=>{byId('auth-status').textContent=error.message;});

function prices(){
  const search=input('filter','','search',{placeholder:'Cerca per nome o categoria'});
  const rows=el('div',{class:'quick-list'});
  const products=data.menu.products.map(product=>{
    const amount=input('price',price(product.priceCents),'text',{inputmode:'decimal','aria-label':'Prezzo di '+product.name});
    const available=check('stock','Disponibile',product.available);
    const category=data.menu.categories.find(c=>c.id===product.category).name;
    const row=el('div',{class:'quick-row'},el('strong',{text:product.name}),amount,available);
    rows.append(row);
    return {row,amount,available,match:(category+' '+product.name).toLowerCase()};
  });
  search.oninput=()=>{
    for(const entry of products)entry.row.hidden=!entry.match.includes(search.value.trim().toLowerCase());
  };
  form('Prezzi e disponibilità',[el('p',{text:'Prezzi in euro. Lascia vuoto per richiedere conferma.'}),rows],()=>save(d=>{
    products.forEach(({amount,available},i)=>{
      const product=d.menu.products[i];
      product.priceCents=cents(amount.value);
      product.available=available.querySelector('input').checked;
    });
  },'Modifiche applicate. Verifica e pubblica.'));
  workspace.prepend(label('Filtra prodotti',search));
}
function openOffer(offer){
  itemIndex=data.offers.indexOf(offer);
  view='offers';render();
}
function offerCard(o){
  const value=o.type==='delivery'?'Consegna gratuita':o.type==='percent'?'−'+o.value+'%':(o.type==='amount'?'−':'')+money(o.value);
  return el('article',{class:'card'},o.image?el('img',{src:'../'+o.image,alt:'',loading:'lazy'}):null,
    el('h3',{text:o.name}),el('strong',{text:value}),el('p',{text:o.description}),
    el('p',{text:o.conditions||''}),el('p',{text:slotText(o.slots)}));
}
function calendar(){
  const month=input('month',rome().day.slice(0,7),'month');
  const list=el('div',{class:'calendar'});
  function draw(){
    list.replaceChildren();
    if(!month.value)return;
    const first=new Date(month.value+'-01T00:00:00Z');
    const days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    for(let i=1;i<=days;i++){
      const date=month.value+'-'+String(i).padStart(2,'0');
      const weekday=new Date(date).getUTCDay();
      const scheduled=data.offers.filter(o=>{
        if(!o.active||o.archived)return false;
        const slots=o.slots?.length?o.slots:[['00:00','24:00']];
        return slots.some(([a,b])=>{
          const allowed=d=>!o.days?.length||o.days.includes(d);
          const overlaps=(start,end)=>start<end&&(!o.end||date+'T'+start<o.end)&&(!o.start||date+'T'+end>o.start);
          if(a<b)return allowed(weekday)&&overlaps(a,b);
          return (allowed(weekday)&&overlaps(a,'24:00'))||(allowed((weekday+6)%7)&&overlaps('00:00',b));
        });
      });
      list.append(el('div',{class:'card'},el('strong',{text:weekdays[weekday]+' '+i}),
        scheduled.map(o=>btn(o.name,()=>openOffer(o)))));
    }
  }
  month.onchange=draw;
  workspace.replaceChildren(el('h2',{text:'Calendario promozioni'}),label('Mese',month),list);
  draw();
}
