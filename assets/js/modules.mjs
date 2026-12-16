const active=kind=>document.querySelector('meta[name="sfinge-'+kind+'"]');
async function post(kind,data){
  const response=await fetch('/api/'+kind,{method:'POST',credentials:'omit',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error();
  return response.json();
}
let last,token;
export async function pending(rows,revision,zone,total,loyalty){
  if(!active('orders')||total.partial)return null;
  try{
    const items=rows.map(({id,person,quantity,options})=>({id,person,quantity,
      options:{...options.choices,flavors:options.flavors,extras:options.extras}}));
    const order={items,loyalty,revision,zone:zone?.id??null,amount:total.total};
    const signature=JSON.stringify(order);
    if(signature!==last){token=crypto.randomUUID();last=signature;}
    const result=await post('orders',{token,...order});
    return result.id===token?token:null;
  }catch{return null;}
}
