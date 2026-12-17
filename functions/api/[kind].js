import {hydrate,quote,validate,prepareMenu,opening} from '../../assets/js/core.mjs';

export function price(input,raw){
  const data=prepareMenu(validate(raw)), now=new Date(data.asOf);
  if(!Number.isFinite(+now)||(!opening(data.hours,now).open&&!data.settings.preorders)||
     input.revision!==data.revision||!Array.isArray(input.items)||!input.items.length||input.items.length>50)throw Error();
  const products=data.menu.products;
  const rows=hydrate(input.items,products);
  if(rows.length!==input.items.length||rows.some(r=>!r.available||r.optionsChanged||r.unit===null))throw Error();
  const zone=input.zone===null?null:data.settings.delivery.find(z=>z.id===input.zone);
  if(input.zone!==null&&(!zone?.confirmed||data.settings.deliveryPaused))throw Error();
  const bill=quote(rows,data.offers,zone,now);
  if(bill.partial||input.amount!==bill.total)throw Error();
  const lines=rows.map(({product,quantity,person,options})=>[
    'P'+(person+1)+' · '+quantity+' × '+product.name,
    ...product.groups.filter(g=>options.choices[g.id].length).map(g=>g.name+' '+options.choices[g.id].join(', ')),
    ...options.flavors.map(id=>products.find(p=>p.id===id).name),
    ...(product.extras||[]).filter(e=>options.extras.includes(e.id)).map(e=>e.name)
  ].join(' · '));
  const loyalty=input.loyalty??null;
  if(loyalty!==null&&(typeof loyalty!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.test(loyalty)))throw Error();
  return {revision:data.revision,lines,amount:bill.total,merchandise:bill.merchandise,loyalty,fulfillment:zone?'Consegna':'Ritiro',priced_at:data.asOf};
}

const reply=(status,data=null)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,env,params:{kind}}){
  if(kind!=='orders'||env['SFINGE_'+kind.toUpperCase()]!=='true')return reply(404);
  if(request.method!=='POST'||request.headers.get('Origin')!==new URL(request.url).origin)return reply(403);
  const size=Number(request.headers.get('Content-Length')), ip=request.headers.get('CF-Connecting-IP');
  if(!ip||!size||size>(kind==='orders'?24000:128)||request.headers.get('Content-Type')!=='application/json')return reply(400);
  const secret=env.EDGE_SECRET;
  if(!secret||secret.length<32)return reply(503);
  try{
    const input=await request.json(),token=input.token;
    if(typeof token!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token))return reply(400);
    const enc=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const hash=await crypto.subtle.sign('HMAC',key,enc.encode(kind+'|'+Math.floor(Date.now()/3600000)+'|'+ip));
    const source_hash=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    async function call(name,args){
      const res=await fetch(env.SFINGE_SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',
        headers:{apikey:env.SFINGE_SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({secret,token,...args}),redirect:'manual'});
      if(!res.ok)throw Error();
      return res.json();
    }
    const result=await call('module_request',{source_hash,kind});
    if(!result)return reply(429);

    const id=await call('register_order',price(input,result));
    return reply(200,{id});
  }catch{return reply(409);}
}
