const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const encoder=new TextEncoder();
const cookieName='__Secure-sfinge-card';
function reply(status,data=null,code,remember=false){
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  if(code!==undefined)headers['Set-Cookie']=cookieName+'='+code+'; Path=/api/card; Secure; HttpOnly; SameSite=Strict'+
    (!code?'; Max-Age=0':remember?'; Max-Age=15552000':'');
  return Response.json(data,{status,headers});
}
export async function onRequest({request,env}){
  if(env.SFINGE_CARD!=='true')return reply(404);
  if(request.method!=='POST'||request.headers.get('Origin')!==new URL(request.url).origin)return reply(403);
  const size=Number(request.headers.get('Content-Length'));
  if(!size||size>512||request.headers.get('Content-Type')!=='application/json')return reply(400);
  const ip=request.headers.get('CF-Connecting-IP'),secret=env.EDGE_SECRET;
  try{
    const {action,recovery,remember,prior}=await request.json();
    if(action==='forget')return reply(200,{},'');
    if(!['create','recover','read','rules','save'].includes(action))return reply(400);
    if(!ip||!secret||secret.length<32)return reply(503);
    const stored=request.headers.get('Cookie')?.split(/;\s*/).find(s=>s.startsWith(cookieName+'='))?.split('=')[1];
    const operation=['create','rules'].includes(action)?action:action==='read'&&!stored?'rules':'read';
    const code=action==='create'?hex(crypto.getRandomValues(new Uint8Array(20))):action==='recover'?recovery:stored;
    if(operation!=='rules'&&(typeof code!=='string'||!/^([a-f0-9]{40})$/.test(code)))return reply(401);
    const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const source_hash=hex(await crypto.subtle.sign('HMAC',key,encoder.encode('card|'+Math.floor(Date.now()/3600000)+'|'+ip)));
    const digest_hex=operation==='rules'?null:hex(await crypto.subtle.digest('SHA-256',encoder.encode(code)));
    const res=await fetch(env.SFINGE_SUPABASE_URL+'/rest/v1/rpc/loyalty_access',{
      method:'POST',redirect:'manual',headers:{apikey:env.SFINGE_SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({secret,source_hash,operation,digest_hex,prior:action==='read'&&Number.isSafeInteger(prior)?prior:null})
    });
    if(!res.ok)return reply(503);
    const value=await res.json();
    if(!value)return reply(operation==='read'?401:503);
    if(value.limited)return reply(429);
    if(action==='create')value.recovery=code;
    return reply(200,value,['create','recover','save'].includes(action)?code:undefined,remember===true);
  }catch{return reply(503);}
}
