const active=kind=>document.querySelector('meta[name="sfinge-'+kind+'"]');
async function post(kind,data){
  const response=await fetch('/api/'+kind,{method:'POST',credentials:'omit',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error();
  return response.json();
}
let last,token;
export async function pending(rows,revision,zone,total){
  if(!active('orders')||total.partial)return null;
  try{
    const items=rows.map(({id,person,quantity,options})=>({id,person,quantity,
      options:{...options.choices,flavors:options.flavors,extras:options.extras}}));
    const order={items,revision,zone:zone?.id??null,amount:total.total};
    const signature=JSON.stringify(order);
    if(signature!==last){token=crypto.randomUUID();last=signature;}
    const result=await post('orders',{token,...order});
    return result.id===token?token:null;
  }catch{return null;}
}
export async function customerCard(){
  if(!active('card')||!location.hash.startsWith('#tessera='))return;
  const token=location.hash.slice(9);
  const area=document.getElementById('fedelta');
  const label=document.createElement('p');
  label.textContent='Verifica dei timbri…';
  area.append(label);
  area.scrollIntoView();
  try{
    const {stamps,threshold}=await post('card',{token});
    const {draw}=await import('./qr.mjs');
    const canvas=document.createElement('canvas');
    await draw(canvas,location.origin+'/#tessera='+token);
    label.textContent='Timbri '+stamps+' / '+threshold+' · Mostra il QR alla cassa. Conserva il link privato.';
    area.append(canvas);
  }catch{label.textContent='Tessera non disponibile. Riprova o chiedi alla cassa.';}
}
