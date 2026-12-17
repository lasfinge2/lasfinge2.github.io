export const LIMIT = 50;
export const money = cents => new Intl.NumberFormat('it-IT', {style:'currency',currency:'EUR'}).format(cents / 100);
const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(value);
const str = (v, max=500) => typeof v === 'string' && v.length <= max;
const required = (v, max=500) => str(v,max) && !!v.trim();
const int = (v,min=0,max=500000) => Number.isSafeInteger(v) && v>=min && v<=max;
const array = (v, check, max=500) => Array.isArray(v) && v.length<=max && v.every(check);
const record = v => v!==null && typeof v==='object' && !Array.isArray(v);
const time = (v, end=false) => typeof v==='string' && (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) || (end && v==='24:00'));
const date = v => typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
const dateTime = v => typeof v==='string' && v.length===16 && v[10]==='T' && date(v.slice(0,10)) && time(v.slice(11));
const slots = v => array(v,s=>Array.isArray(s)&&s.length===2&&time(s[0])&&time(s[1],true)&&s[0]!==s[1],12);
const optional = (v,fn) => v==null || fn(v);
const web = v => {
  if (!str(v,350)) return false;
  try {const u=new URL(v); return u.protocol==='https:' && !u.username && !u.password;} catch {return false;}
};
export const imagePath = v => typeof v==='string' && /^img\/[a-zA-Z0-9][a-zA-Z0-9_-]*\.(?:png|webp|jpe?g|avif)$/.test(v);
function unique(items,key) { return new Set(items.map(item=>item[key])).size===items.length; }

export function validate(data) {
  const fail = field => { throw new Error('Dati non validi: '+field); };
  if (!record(data)) fail('catalogo');
  const {menu,settings,hours,offers}=data;
  if (!record(menu) || !array(menu.categories,c=>record(c)&&id(c.id)&&required(c.name,90)&&optional(c.image,imagePath)&&optional(c.note,str),60) ||
      !menu.categories.length || !unique(menu.categories,'id')) fail('categorie');
  const categories=new Set(menu.categories.map(c=>c.id));
  const group=g=>record(g)&&id(g.id)&&!['extras','flavors','constructor','prototype'].includes(g.id)&&required(g.name,80)&&array(g.options,v=>required(v,100),70)&&new Set(g.options).size===g.options.length&&int(g.min,0,10)&&int(g.max,1,10)&&g.min<=g.max&&g.max<=g.options.length;
  const extra=e=>record(e)&&id(e.id)&&required(e.name,80)&&int(e.priceCents,0,10000);
  if (!array(menu.products,p=>record(p)&&id(p.id)&&required(p.name,100)&&categories.has(p.category)&&str(p.description,800)&&
      optional(p.priceCents,int)&&typeof p.available==='boolean'&&array(p.ingredients,v=>required(v,100),50)&&
      (p.allergens===null||array(p.allergens,v=>required(v,100),30))&&optional(p.image,imagePath)&&
      array(p.groups,group,12)&&unique(p.groups,'id')&&optional(p.extras,e=>array(e,extra,20)&&unique(e,'id'))&&
      optional(p.pizzaFlavors,n=>int(n,0,4))&&optional(p.drink,v=>typeof v==='boolean'),500)||
      !menu.products.length||!unique(menu.products,'id')) fail('prodotti');
  const products=new Set(menu.products.map(p=>p.id));
  if (!record(settings)||!['name','activity','tagline','oven','address','city','whatsappDisplay','phoneDisplay'].every(k=>required(settings[k],150))||
      !/^39\d{8,11}$/.test(settings.whatsapp)||!/^\+39\d{7,12}$/.test(settings.phone)||
      !web(settings.maps)||!web(settings.canonical)||!array(settings.recommended,x=>products.has(x),20)||
      !array(settings.delivery,z=>record(z)&&id(z.id)&&required(z.label,100)&&int(z.cents,0,10000)&&typeof z.confirmed==='boolean'&&optional(z.city,v=>required(v,100)),25)||
      !optional(settings.deliveryPaused,v=>typeof v==='boolean')||!unique(settings.delivery,'id')||typeof settings.preorders!=='boolean'||!optional(settings.loyalty,str)||
      !optional(settings.googleReviews,web)||!array(settings.social,v=>record(v)&&required(v.name,80)&&web(v.url),12)||
      !optional(settings.privacyContact,v=>str(v,120))) fail('impostazioni');
  if (!record(hours)||hours.timeZone!=='Europe/Rome'||!array(hours.week,slots,7)||hours.week.length!==7||
      !record(hours.exceptions)||!Object.entries(hours.exceptions).every(([d,v])=>date(d)&&slots(v))) fail('orari');
  const types=['fixed','percent','amount','delivery'];
  const offer=o=>record(o)&&id(o.id)&&required(o.name,100)&&str(o.description,600)&&types.includes(o.type)&&
    int(o.value,0,o.type==='percent'?100:500000)&&typeof o.active==='boolean'&&optional(o.archived,v=>typeof v==='boolean')&&!(o.archived&&o.active)&&int(o.priority,0,10000)&&
    optional(o.start,dateTime)&&optional(o.end,dateTime)&&(!o.start||!o.end||o.start<o.end)&&
    optional(o.days,v=>array(v,x=>int(x,0,6),7))&&optional(o.slots,slots)&&optional(o.image,imagePath)&&
    optional(o.conditions,str)&&optional(o.minimumCents,int)&&array(o.products,x=>products.has(x),100)&&
    optional(o.category,x=>categories.has(x))&&array(o.bundle,r=>record(r)&&products.has(r.productId)&&int(r.quantity,1,LIMIT),30)&&
    unique(o.bundle,'productId')&&array(o.stackWith,id,100)&&
    (o.type==='delivery'||o.productScope==='all'||o.products.length>0||!!o.category||o.bundle.length>0);
  if (!array(offers,offer,150)||!unique(offers,'id')||offers.some(o=>o.stackWith.some(other=>other===o.id||!offers.some(x=>x.id===other)))) fail('promozioni');
  return data;
}

const clock = new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
export function rome(now=new Date()) {
  const p=Object.fromEntries(clock.formatToParts(now).map(({type,value})=>[type,value]));
  const day=`${p.year}-${p.month}-${p.day}`;
  return {day,time:`${p.hour}:${p.minute}`,stamp:`${day}T${p.hour}:${p.minute}`,weekday:new Date(day).getUTCDay()};
}
function addDays(day, offset) {
  const d=new Date(day);d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);
}
const daySlots=(h,d)=>Object.hasOwn(h.exceptions,d)?h.exceptions[d]:h.week[new Date(d).getUTCDay()];
export function opening(hours, now=new Date()) {
  const current=rome(now);
  const yesterday=addDays(current.day,-1);
  const today=daySlots(hours,current.day);
  const carried=(!Object.hasOwn(hours.exceptions,current.day)) &&
    daySlots(hours,yesterday).some(([a,b])=>b<a&&current.time<b);
  if (carried||today.some(([a,b])=>current.time>=a&&(b<a||current.time<b))) return {open:true};
  const max=Object.keys(hours.exceptions).length+8;
  for(let offset=0;offset<max;offset++){
    const day=addDays(current.day,offset);
    const next=daySlots(hours,day).map(([a])=>a).sort().find(a=>offset>0||a>current.time);
    if(next) return {open:false,next:{day,time:next}};
  }
  return {open:false};
}
export function activeOffers(offers,now=new Date()) {
  const r=rome(now);
  return offers.filter(o=>{
    if(!o.active||o.archived||(o.start&&r.stamp<o.start)||(o.end&&r.stamp>=o.end))return false;
    const day=d=>!o.days?.length||o.days.includes(d);
    if(!o.slots?.length)return day(r.weekday);
    return o.slots.some(([a,b])=>b>=a
      ? day(r.weekday)&&r.time>=a&&r.time<b
      : (day(r.weekday)&&r.time>=a)||(day((r.weekday+6)%7)&&r.time<b));
  }).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
export const noSauce='Senza salsa';
export const isSauce=g=>g.id==='salse'||/\bsals[ae]\b/i.test(g.name);
export function configurations(product, saved={}, catalog=[]) {
  const choices=Object.create(null);
  if (!record(saved)) saved={};
  for(const g of product.groups){
    const value=Array.isArray(saved[g.id])?[...new Set(saved[g.id])]:[];
    choices[g.id]=value.filter(x=>g.options.includes(x)).slice(0,g.max);
  }
  const extras=Array.isArray(saved.extras)?[...new Set(saved.extras)].filter(x=>product.extras?.some(e=>e.id===x)):[];
  const allowed=new Set(catalog.filter(p=>p.available&&['pizze','speciali'].includes(p.category)&&p.priceCents!==null).map(p=>p.id));
  const flavors=Array.isArray(saved.flavors)?saved.flavors.filter(x=>allowed.has(x)).slice(0,product.pizzaFlavors||0):[];
  return {choices,extras,flavors,complete:product.groups.every(g=>choices[g.id].length>=g.min&&
    (!isSauce(g)||!choices[g.id].includes(noSauce)||choices[g.id].length===1))&&flavors.length===(product.pizzaFlavors||0)};
}

export function hydrate(saved,products) {
  const lookup=new Map(products.map(p=>[p.id,p]));
  if(!Array.isArray(saved))return [];
  let remaining=500;
  return saved.slice(0,200).flatMap(r=>{
    if(!record(r)||!id(r.id)||!int(r.person,0,29)||!int(r.quantity,1,LIMIT)||r.quantity>remaining)return [];
    remaining-=r.quantity;
    const product=lookup.get(r.id);
    // Unavailable and removed items stay visible until the customer removes them.
    const options=product?configurations(product,r.options,products):{choices:{},extras:[],flavors:[],complete:false};
    const unit=product?.priceCents??null;
    const supplement=product?(product.extras||[]).filter(e=>options.extras.includes(e.id)).reduce((acc,e)=>acc+e.priceCents,0):0;
    const changed=r.seen!==undefined&&r.seen!==unit;
    const savedOptions=record(r.options)?r.options:{};
    const optionsChanged=product&&(
      product.groups.some(g=>Array.isArray(savedOptions[g.id])&&savedOptions[g.id].length!==options.choices[g.id].length)||
      (Array.isArray(savedOptions.extras)&&savedOptions.extras.length!==options.extras.length)||
      (Array.isArray(savedOptions.flavors)&&savedOptions.flavors.length!==options.flavors.length)
    );
    return [{id:r.id,person:r.person,quantity:r.quantity,product,options,unit,supplement,rawOptions:savedOptions,previousSeen:r.seen,
      changed,seen:unit,optionsChanged,available:Boolean(product?.available&&options.complete)}];
  });
}
function reduction(o,base){
  if(o.type==='fixed')return Math.max(0,base-o.value);
  if(o.type==='percent')return Math.round(base*o.value/100);
  return Math.min(base,o.value);
}
export function quote(lines,offers,zone=null,now=new Date()){
  const units=lines.filter(l=>l.available).flatMap(l=>Array.from({length:l.quantity},()=>({
    id:l.id,category:l.product.category,price:l.unit,remaining:l.unit??0,supplement:l.supplement,uses:[]
  })));
  const subtotal=units.reduce((s,u)=>s+(u.price??0),0);
  const supplements=units.reduce((s,u)=>s+u.supplement,0);
  const delivery=zone?.cents??0;
  let deliveryDiscount=0;
  const discounts=[];
  const compatible=(u,o)=>u.uses.every(x=>x.id!==o.id&&x.stackWith.includes(o.id)&&o.stackWith.includes(x.id));
  for(const o of activeOffers(offers,now)){
    if(subtotal+supplements<(o.minimumCents??0))continue;
    if(o.type==='delivery'){
      if(zone?.confirmed&&delivery&&deliveryDiscount===0){deliveryDiscount=delivery;discounts.push({id:o.id,name:o.name,cents:delivery});}
      continue;
    }
    const eligible=()=>units.filter(u=>u.price!==null&&compatible(u,o));
    let discount=0;
    const apply=items=>{
      let value=reduction(o,items.reduce((s,u)=>s+u.remaining,0));
      if(!value)return false;
      discount+=value;
      for(const u of items){const part=Math.min(u.remaining,value);u.remaining-=part;value-=part;u.uses.push(o);}
      return true;
    };
    if(o.bundle.length){
      for(;;){
        const pool=eligible();
        const match=o.bundle.flatMap(r=>pool.filter(u=>u.id===r.productId).slice(0,r.quantity));
        if(match.length!==o.bundle.reduce((s,r)=>s+r.quantity,0))break;
        if(!apply(match))break;
      }
    }else{
      eligible().filter(u=>o.productScope==='all'||o.products.includes(u.id)||o.category===u.category).forEach(u=>apply([u]));
    }
    if(discount)discounts.push({id:o.id,name:o.name,cents:discount});
  }
  const discount=discounts.reduce((s,o)=>s+o.cents,0);
  return {subtotal,supplements,delivery,discount,discounts,merchandise:subtotal+supplements-discount+deliveryDiscount,total:subtotal+supplements+delivery-discount,
    partial:units.some(u=>u.price===null)||Boolean(zone&&!zone.confirmed)};
}

// Use the same Rome clock for the public UI and checkout, including devices with an incorrect date.
export function catalogTime(data){
  if(data.receivedAt==null)return new Date();
  return new Date(Date.parse(data.asOf)+performance.now()-data.receivedAt);
}
export function prepareMenu(data){
  const sauces=data.menu.products.find(p=>p.id==='menu-studenti')?.groups.find(g=>g.id==='salse');
  for(const product of data.menu.products){
    for(const g of product.groups.filter(isSauce)){
      g.min=Math.min(g.min,1);
      g.options=[noSauce,...g.options.filter(x=>!/^senza sals[ae]$/i.test(x))];
    }
    if(product.category!=='kebab')continue;
    if(sauces&&/salse a scelta/i.test(product.description)&&!product.groups.some(g=>g.id==='salse')){
      product.groups.push({...sauces,options:[noSauce,...sauces.options.filter(x=>!/^senza sals[ae]$/i.test(x))],min:0});
    }
    const options=['Insalata','Pomodoro fresco','Cipolla'].filter(name=>product.description.toLowerCase().includes(name.toLowerCase()));
    if(options.length&&!product.groups.some(g=>g.id==='senza')){
      product.groups.push({id:'senza',name:'Senza',options,min:0,max:options.length});
    }
  }
  return data;
}
