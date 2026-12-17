const types=new Set(['visit','view','add','cart','whatsapp','map','phone','offer','js_error']);
const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequest({request,env}){
  if(env.SFINGE_METRICS!=='true')return reply(404);
  if(request.method!=='POST'||request.headers.get('Origin')!==new URL(request.url).origin)return reply(403);
  const size=Number(request.headers.get('content-length'));
  if(!size||size>3000||request.headers.get('content-type')!=='application/json')return reply(400);
  const ip=request.headers.get('CF-Connecting-IP');
  if(!ip||!env.EDGE_SECRET||!env.SFINGE_SUPABASE_URL||!env.SFINGE_SUPABASE_PUBLISHABLE_KEY)return reply(503);
  try{
    const events=await request.json();
    if(!Array.isArray(events)||!events.length||events.length>20||
      events.some(e=>!types.has(e?.kind)||typeof e.id!=='string'||!/^[a-z0-9-]{0,80}$/.test(e.id)))return reply(400);
    const encoder=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',encoder.encode(env.EDGE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const digest=await crypto.subtle.sign('HMAC',key,encoder.encode(Math.floor(Date.now()/3600000)+'|'+ip));
    const hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
    const response=await fetch(env.SFINGE_SUPABASE_URL+'/rest/v1/rpc/collect_metrics',{
      method:'POST',redirect:'manual',headers:{apikey:env.SFINGE_SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.EDGE_SECRET,source_hash:hash,events:events.map(({kind,id})=>({kind,id}))})
    });
    return reply(response.ok?204:503);
  }catch{return reply(400);}
}
