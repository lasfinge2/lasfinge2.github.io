
import {track,startMetrics,observeItems} from './metrics.mjs';
import {isSauce,noSauce,catalogTime,prepareMenu,activeOffers,configurations,money,opening,rome,validate} from './core.mjs';
import {byId,el,notice,picture} from './dom.mjs';
import {createCart} from './cart.mjs';

import {publicCatalog} from './backend.mjs';

const documents={menu:'menu',settings:'settings',hours:'opening-hours'};
async function fetchCatalog(){
  try{
    if(navigator.onLine)return await publicCatalog();
  }catch{
    // The emergency catalog is available even if Supabase cannot be reached.
  }
  const entries=await Promise.all(Object.entries(documents).map(async([key,file])=>{
    const response=await fetch('./data/'+file+'.json',{cache:'no-store'});
    if(!response.ok)throw new Error('Menù di emergenza non disponibile.');
    return [key,await response.json()];
  }));
  return {...prepareMenu(validate({...Object.fromEntries(entries),offers:[]})),offline:true};
}
const normalize=text=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const catalog=byId('menu-list'), categoryNav=byId('categories'), search=byId('search');
let data,cart,sectionNodes=[],lastOffers='',processingScroll=false;

function formatClosed(state){
  if(state.open)return 'Aperto ora';
  const next=state.next;
  if(!next)return 'Chiuso';
  if(next.day===rome(catalogTime(data)).day)return 'Chiuso · riapre oggi alle '+next.time;
  const day=new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(next.day));
  return 'Chiuso · riapre '+day+' alle '+next.time;
}
function status(){
  byId('open-status').textContent=data.offline?'Orari da confermare':formatClosed(opening(data.hours,catalogTime(data)));
  notice(byId('availability'),data.offline||!navigator.onLine?'Menù di emergenza. Prezzi da verificare. Contatta il negozio per ordinare.':'');
  cart?.setOnline(navigator.onLine&&!data.offline);
}

function editProduct(product){
  const dialog=byId('product-dialog'),form=byId('product-form');
  byId('product-title').textContent=product.name;
  const parts=[];
  if(product.groups.some(g=>g.min)||product.pizzaFlavors)parts.push(el('small',{text:'* Scelta obbligatoria'}));
  for(const g of product.groups){
    const group=el('fieldset',{},el('legend',{text:g.name+(g.min?' *':'')}),
      el('p',{class:'subtle',text:isSauce(g)?(g.min?'Scegli':'Puoi scegliere')+(g.max===1?' una salsa':' fino a '+g.max+' salse')+' oppure «Senza salsa».':g.min===g.max?'Scelte richieste: '+g.min:'Scelte da '+g.min+' a '+g.max}),
      el('div',{class:'option-grid'},g.options.map(value=>el('label',{class:'check'},
        el('input',{type:'checkbox',name:'group-'+g.id,value}),value))));
    parts.push(group);
  }
  if(product.extras?.length)parts.push(el('fieldset',{},el('legend',{text:'Supplementi'}),
    product.extras.map(e=>el('label',{class:'check'},el('input',{type:'checkbox',name:'extras',value:e.id}),e.name+' +'+money(e.priceCents)))));
  if(product.pizzaFlavors){
    const options=data.menu.products.filter(p=>p.available&&['pizze','speciali'].includes(p.category)&&p.priceCents!==null);
    const flavors=Array.from({length:product.pizzaFlavors},(_,i)=>el('label',{},'Gusto '+(i+1)+' *',
      el('select',{name:'flavors',required:true},el('option',{value:'',text:'Scegli un gusto'}),
        options.map(p=>el('option',{value:p.id,text:p.name})))));
    parts.push(el('fieldset',{},el('legend',{text:'Gusti della pizza maxi'}),flavors));
  }
  if(product.drink)parts.push(el('label',{},'Bibita desiderata',
    el('input',{name:'drink',maxlength:65,placeholder:'Indica la bibita'})));
  if(product.category==='speciali')parts.push(el('label',{},'Nota per questa pizza (facoltativa)',
    el('textarea',{name:'pizzaNote',rows:2,maxlength:150,placeholder:'Es. senza salsa, senza cipolla'})));
  const warning=el('p',{class:'notice',role:'status',hidden:true});
  const price=el('output',{class:'price','aria-live':'polite'});
  form.replaceChildren(...parts,warning,price,el('button',{class:'primary',type:'submit'},'Aggiungi all’ordine'));
  const config=()=>{
    const fields=new FormData(form);
    const input=Object.fromEntries(product.groups.map(g=>[g.id,fields.getAll('group-'+g.id)]));
    input.extras=fields.getAll('extras');input.flavors=fields.getAll('flavors');
    return [input,String(fields.get('drink')||'').trim()];
  };
  const update=event=>{
    const changed=event?.target;
    if(changed?.checked&&product.groups.some(g=>isSauce(g)&&changed.name==='group-'+g.id)){
      for(const field of form.elements){
        if(field.name===changed.name&&field!==changed&&(changed.value===noSauce||field.value===noSauce))field.checked=false;
      }
    }
    const [selections]=config();
    for(const g of product.groups){
      const count=selections[g.id].length;
      const group=[...form.elements].filter(input=>input.name==='group-'+g.id);
      group.forEach(input=>{input.disabled=!input.checked&&count>=g.max&&
        !(isSauce(g)&&(input.value===noSauce||selections[g.id].includes(noSauce)));});
    }
    const cents=product.priceCents===null?null:product.priceCents+
      (product.extras||[]).filter(e=>selections.extras.includes(e.id)).reduce((acc,e)=>acc+e.priceCents,0);
    price.textContent=cents===null?'Prezzo da confermare':'Prezzo: '+money(cents);
    notice(warning);
  };
  form.onchange=update;
  form.onsubmit=e=>{
    e.preventDefault();
    const [options,drink]=config();
    if(!configurations(product,options,data.menu.products).complete){notice(warning,'Completa tutte le scelte obbligatorie.');return;}
    if(cart.add(product,options,drink,form.elements.pizzaNote?.value)){
      dialog.close();
      confirmQuantity(product);
    }
    else notice(warning,'Quantità massima raggiunta per questa voce.');
  };
  update();dialog.showModal();
}
function customize(product){
  return product.category==='speciali'||product.groups.length||product.pizzaFlavors||product.extras?.length||product.drink;
}
let announcementTimer;
function announce(text){
  const message=byId('announcement');
  clearTimeout(announcementTimer);
  message.textContent=text;
  announcementTimer=setTimeout(()=>{message.textContent='';},1900);
}
function choose(product){
  if(customize(product))editProduct(product);
  else if(cart.add(product))confirmQuantity(product);
  else announce('Quantità massima raggiunta.');
}
function updateAction(container,product){
  const count=cart.quantity(product.id);
  if(container.dataset.count===String(count))return;
  const focused=container.contains(document.activeElement);
  container.dataset.count=count;
  const custom=customize(product);
  if(!count||!product.available){
    const action=custom?'Personalizza':'Aggiungi';
    container.replaceChildren(el('button',{type:'button',disabled:!product.available,
      'aria-label':action+' '+product.name,onclick:()=>choose(product)},
      product.available?action:'Non disponibile'));
  }else if(container.querySelector('output')){
    container.querySelector('output').value=String(count);
    return;
  }else{
    const minus=el('button',{type:'button','aria-label':'Togli '+product.name,onclick:()=>{
      if(cart.removeOne(product.id))confirmQuantity(product);
    }},'−');
    const plus=el('button',{type:'button','aria-label':(custom?'Personalizza ancora ':'Aggiungi ')+product.name,
      onclick:()=>choose(product)},'+');
    const number=el('output',{'aria-label':'Quantità '+product.name,'aria-live':'off',text:count});
    container.replaceChildren(el('div',{class:'stepper'},minus,number,plus));
  }
  if(focused)container.querySelector('button:last-child').focus({preventScroll:true});
}
function confirmQuantity(product){
  const count=cart.quantity(product.id);
  const person=cart.person();
  announce((count?'✓ '+count+' × '+product.name:product.name+' · Rimosso')+(person?' · '+person:''));
  for(const control of document.querySelectorAll('[data-product="'+product.id+'"]')){
    updateAction(control,product);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      control.animate([{transform:'scale(1)'},{transform:'scale(1.09)'},{transform:'scale(1)'}],{duration:270});
    }
  }
}
function syncMenu(){
  const products=new Map(data.menu.products.map(product=>[product.id,product]));
  for(const control of document.querySelectorAll('[data-product]')){
    const product=products.get(control.dataset.product);
    if(product)updateAction(control,product);
  }
}
function item(product,card=false){
  const price=product.priceCents===null?'Prezzo da confermare':money(product.priceCents);
  const title=el('h3',{text:product.name});
  const meat=product.groups.find(g=>g.id==='carne');
  const detail=[product.description,meat?meat.min+(meat.min===1?' tipo di carne':' tipi di carne'):''].filter(Boolean).join(' · ');
  const description=detail?el('p',{text:detail}):null;
  const allergens=product.allergens===null?null:el('p',{text:product.allergens.length?
    'Allergeni verificati: '+product.allergens.join(', '):'Allergeni dichiarati dal negozio: nessuno'});
  const action=el('div',{class:'menu-control','data-product':product.id});
  updateAction(action,product);
  const recommended={'pizze-margherita':'img/margherita.webp','kebab-kebab':'img/kebab.webp','menu-studenti':'img/combo.webp'};
  const photo=product.image||(card&&recommended[product.id]);
  const figure=photo?picture(photo,'Immagine indicativa · '+product.name):null;
  if(card||figure)return el('article',{class:'card'},figure,title,description,allergens,el('p',{class:'price',text:price}),action);
  return el('article',{class:'menu-item'},el('div',{},title,description,allergens),
    el('div',{class:'item-action'},el('span',{class:'price',text:price}),action));
}
function selectOffer(offer){
  track('offer',offer.id);
  if(offer.type==='delivery'){byId('contatti').scrollIntoView();return;}
  const ids=new Set([...offer.products,...offer.bundle.map(item=>item.productId)]);
  const targets=data.menu.products.filter(p=>p.available&&(offer.productScope==='all'||ids.has(p.id)||offer.category===p.category));
  if(!targets.length)return;
  search.value='';
  browse();
  const first=catalog.querySelector('[data-product="'+targets[0].id+'"]');
  first?.closest('article').scrollIntoView({block:'center'});
  first?.querySelector('button')?.focus({preventScroll:true});
}
function offersUI(){
  const eligible=(p)=>p.available&&p.priceCents!==null;
  const active=activeOffers(data.offers,catalogTime(data)).filter(o=>{
    if(o.type==='delivery')return !data.settings.deliveryPaused&&data.settings.delivery.some(z=>z.confirmed&&z.cents>0);
    if(o.bundle.length){
      const members=o.bundle.map(r=>({product:data.menu.products.find(p=>p.id===r.productId),quantity:r.quantity}));
      return members.every(r=>eligible(r.product))&&(o.type!=='fixed'||o.value<members.reduce((sum,r)=>sum+r.product.priceCents*r.quantity,0));
    }
    return data.menu.products.some(p=>eligible(p)&&(o.type!=='fixed'||o.value<p.priceCents)&&
      (o.productScope==='all'||o.products.includes(p.id)||o.category===p.category));
  });
  byId('offers').hidden=!active.length||!!search.value.trim();
  const fingerprint=active.map(o=>o.id).join(',')+':'+JSON.stringify(active);
  if(lastOffers===fingerprint)return;
  lastOffers=fingerprint;
  const target=byId('offer-list');
  target.className='offer-list';
  target.replaceChildren(...active.map(o=>{
    const original=o.bundle.length?o.bundle.reduce((acc,r)=>{
      const p=data.menu.products.find(p=>p.id===r.productId);
      return acc===null||p.priceCents===null?null:acc+p.priceCents*r.quantity;
    },0):o.products.length===1?data.menu.products.find(p=>p.id===o.products[0])?.priceCents:null;
    const value=o.type==='fixed'?money(o.value):o.type==='amount'?'−'+money(o.value):o.type==='percent'?'−'+o.value+'%':'Consegna gratuita';
    const promotional=o.type==='fixed'?o.value:o.type==='amount'?Math.max(0,original-o.value):o.type==='percent'?original-Math.round(original*o.value/100):null;
    return el('article',{class:'offer-card'},picture(o.image,o.name),el('h3',{text:o.name}),el('p',{text:o.description}),
      el('p',{class:'price'},original!==null&&promotional!==null&&promotional<original
        ?[el('del',{text:money(original)}),' ',money(promotional)]:value),
      o.minimumCents?el('p',{text:'Spesa minima '+money(o.minimumCents)}):null,
      o.bundle.length?el('p',{text:o.bundle.map(entry=>entry.quantity+' × '+data.menu.products.find(p=>p.id===entry.productId).name).join(' · ')}):null,
      o.conditions?el('p',{text:o.conditions}):null,
      el('button',{type:'button',onclick:()=>selectOffer(o)},o.type==='delivery'?'Vedi le zone':'Vai ai prodotti'));
  }));

}
function browse(){
  const query=normalize(search.value.trim());
  const sections=[];
  const nav=[];
  let matches=0;
  offersUI();
  byId('recommended').hidden=Boolean(query)||!data.settings.recommended.length;
  if(!query){
    const recommended=data.settings.recommended.map(id=>data.menu.products.find(p=>p.id===id)).filter(p=>p?.available);
    byId('recommended-list').replaceChildren(...recommended.map(p=>item(p,true)));
    byId('recommended').hidden=!recommended.length;
    if(!byId('recommended').hidden)nav.push(['recommended','Consigliati']);
    if(!byId('offers').hidden)nav.push(['offers','Offerte']);
  }
  for(const category of data.menu.categories){
    const list=data.menu.products.filter(p=>p.category===category.id&&
      (!query||normalize([p.name,category.name,p.description,...p.ingredients].join(' ')).includes(query)));
    if(!list.length)continue;
    matches+=list.length;
    if(category.id==='studenti')nav.unshift([category.id,category.name]);
    else nav.push([category.id,category.name]);
    const image=!query&&category.image?picture(category.image,category.name,'category-image'+(category.compact?' compact':'')):null;
    const container=category.id==='menu-tacos'?el('div',{class:'cards'},list.map(p=>item(p,true))):el('div',{},list.map(p=>item(p)));
    sections.push(el('section',{id:category.id,'aria-labelledby':'title-'+category.id},
      el('h2',{id:'title-'+category.id,text:category.name}),category.note?el('p',{text:category.note}):null,image,container));
  }
  catalog.replaceChildren(...sections);
  if(query&&!matches)catalog.append(el('p',{class:'notice',text:'Nessun prodotto corrisponde alla ricerca.'}));
  if(!query)nav.push(['fedelta','Fedeltà'],['allergeni','Allergeni'],['contatti','Contatti']);
  categoryNav.replaceChildren(...nav.map(([key,label])=>el('a',{href:'#'+key,'data-section':key,text:label})));
  sectionNodes=nav.map(([key])=>byId(key)).filter(Boolean).sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
  observeItems();
  byId('search-status').textContent=query?matches+' risultati':'';
  highlight();
}
function highlight(){
  let current=sectionNodes[0]?.id;
  const offset=document.querySelector('.toolbar').getBoundingClientRect().height+12;
  for(const section of sectionNodes)if(section.getBoundingClientRect().top<=offset)current=section.id;
  categoryNav.querySelectorAll('a').forEach(a=>{
    if(a.dataset.section===current)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
function contact(){
  const s=data.settings;
  const whatsapp='https://wa.me/'+s.whatsapp;
  byId('direct-wa').href=whatsapp;byId('qr-link').href=whatsapp;
  byId('qr-link').hidden=s.whatsapp!=='393921269273';
  byId('call').href='tel:'+s.phone;byId('map').href=s.maps;
  const days=['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
  const standard=JSON.stringify(data.hours.week[0]);
  const slots=v=>v.map(([a,b])=>a+'–'+b).join(' · ')||'Chiuso';
  const hours=data.hours.week.every(day=>JSON.stringify(day)===standard)?
    [el('p',{text:'Tutti i giorni '+slots(data.hours.week[0])})]:
    data.hours.week.map((day,i)=>el('p',{text:days[i]+' '+slots(day)}));
  byId('paper-loyalty').textContent=s.loyalty||'Chiedi in negozio come funziona la tessera cartacea.';
  const contact=byId('contacts');
  contact.replaceChildren(el('p',{text:s.address+', '+s.city}),el('p',{},el('a',{href:'tel:'+s.phone,text:s.phoneDisplay}),' · ',el('a',{href:whatsapp,text:s.whatsappDisplay})),...hours,
    ...Object.entries(data.hours.exceptions).map(([d,value])=>el('p',{text:d.split('-').reverse().join('/')+' · '+slots(value)})),
    ...(s.deliveryPaused?[el('p',{text:'Consegne sospese · Ritiro in negozio disponibile'})]:s.delivery.map(z=>el('p',{text:z.label+' '+money(z.cents)+(z.confirmed?'':' · consegna da confermare')}))),

    ...(s.googleReviews?[el('p',{},el('a',{href:s.googleReviews,text:'Recensioni su Google'}))]:[]),
    ...s.social.map(link=>el('p',{},el('a',{href:link.url,text:link.name}))));
  byId('privacy-contact').textContent=s.privacyContact||'';
}
function replaceData(next){
  data=next;lastOffers='';browse();offersUI();contact();status();
}
let refreshing=false;
async function refreshOnline(){
  if(refreshing)return;
  refreshing=true;
  try{
    const current=data;
    const next=await fetchCatalog();
    if(data!==current)return;
    if(!next.offline&&!current.offline&&next.revision===current.revision&&
       JSON.stringify(next.offers)===JSON.stringify(current.offers)){
      current.asOf=next.asOf;current.receivedAt=next.receivedAt;
      status();offersUI();cart.refreshTotals();
      return;
    }
    cart.useData(next);replaceData(next);
  }catch{
    data={...data,offline:true,offers:[]};
    cart.useData(data);replaceData(data);
  }finally{refreshing=false;}
}
async function main(){
  startMetrics();
  const loyalty=document.querySelector('[name="loyalty"]');
  if(loyalty){
    if(location.hash.startsWith('#tessera='))location.replace('/fedelta/');
    document.getElementById('use-card').onclick=async()=>{
      try{
        const res=await fetch('/api/card',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'read'}),signal:AbortSignal.timeout(6000)});
        if(!res.ok)throw Error();
        const {id}=await res.json();
        if(!id)throw Error();
        loyalty.value=id;
        byId('card-status').textContent='Tessera associata. Puoi togliere il codice prima di ordinare.';
      }catch{byId('card-status').textContent='Tessera non disponibile. Inserisci il codice oppure recuperala nella sezione Fedeltà.';}
    };
  }
  data=await fetchCatalog();
  cart=createCart(data,fetchCatalog,replaceData);
  byId('cart').addEventListener('close',syncMenu);
  replaceData(data);
  byId('menu').setAttribute('aria-busy','false');
  search.addEventListener('input',browse);
  window.addEventListener('scroll',()=>{
    if(processingScroll)return;
    processingScroll=true;requestAnimationFrame(()=>{highlight();processingScroll=false;});
  },{passive:true});
  const initial=document.getElementById(location.hash.slice(1));
  initial?.scrollIntoView();
  document.querySelectorAll('dialog [data-close]').forEach(button=>button.onclick=()=>button.closest('dialog').close());
  byId('top-link').onclick=e=>{e.preventDefault();window.scrollTo(0,0);};
  byId('share').onclick=async()=>{
    const link=new URL('./',location.href).href;
    try{
      if(navigator.share)await navigator.share({title:data.settings.name,url:link});
      else {await navigator.clipboard.writeText(link);byId('share-status').textContent='Link copiato.';}
    }catch(error){if(error.name!=='AbortError')byId('share-status').textContent=link;}
  };
  window.addEventListener('offline',()=>{
    data={...data,offline:true,offers:[]};cart.useData(data);replaceData(data);
  });
  window.addEventListener('online',refreshOnline);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!data.receivedAt||performance.now()-data.receivedAt>30000))refreshOnline();});
  setInterval(()=>{if(!document.hidden)refreshOnline();},60000);
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
main().catch(error=>{
  byId('menu').setAttribute('aria-busy','false');
  notice(byId('availability'),(error instanceof SyntaxError?'Il menù contiene dati non validi.':error.message)+' Puoi contattare il negozio dai recapiti indicati.');
  document.querySelectorAll('[data-open-cart]').forEach(button=>button.disabled=true);
});
