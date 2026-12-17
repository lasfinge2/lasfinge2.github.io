import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/metrics.js';
test('Metriche locali: origine, formato, disattivazione',async()=>{
  const send=(origin,body,env={})=>onRequest({env:{SFINGE_METRICS:'true',...env},request:new Request('https://test.invalid/api/metrics',{method:'POST',headers:{Origin:origin,'Content-Length':String(body.length),'Content-Type':'application/json','CF-Connecting-IP':'127.0.0.1'},body})});
  assert.equal((await send('https://other.invalid','[]')).status,403);
  assert.equal((await send('https://test.invalid','[]')).status,503);
  assert.equal((await send('https://test.invalid','[]',{EDGE_SECRET:'test',SFINGE_SUPABASE_URL:'https://test.invalid',SFINGE_SUPABASE_PUBLISHABLE_KEY:'test'})).status,400);
});
import {price} from '../functions/api/[kind].js';
import {readFile} from 'node:fs/promises';
test('Prezzo autorevole, prodotto disponibile, nessuna nota privata',async()=>{
  const read=async n=>JSON.parse(await readFile(new URL('../data/'+n+'.json',import.meta.url)));
  const data={menu:await read('menu'),settings:await read('settings'),offers:[],hours:await read('opening-hours'),asOf:'2026-12-16T12:00:00Z',revision:'test'};
  const p=data.menu.products.find(p=>p.id==='pizze-margherita');
  const input={revision:'test',items:[{id:p.id,quantity:2,person:0,notes:'PRIVATE'}],zone:null,amount:2*p.priceCents};
  assert.ok(!JSON.stringify(price(input,data)).includes('PRIVATE'));
  assert.throws(()=>price({...input,amount:0},data));
  p.available=false;
  assert.throws(()=>price(input,data));
});
import {onRequest as moduleRequest} from '../functions/api/[kind].js';
test('Moduli inattivi senza consenso esplicito',async()=>{
  for(const kind of ['card','orders']){
    assert.equal((await moduleRequest({params:{kind},env:{}})).status,404);
  }
});
import {onRequest as loyalty} from '../functions/api/card.js';
import {onRequest as scanner} from '../functions/admin/scanner/index.js';
test('Tessera: cookie privato, hash separato, rate limit e pagina scanner isolata',async t=>{
  const env={SFINGE_CARD:'true',EDGE_SECRET:crypto.randomUUID(),SFINGE_SUPABASE_URL:'https://test.invalid',
    SFINGE_SUPABASE_PUBLISHABLE_KEY:'test',ASSETS:{fetch:async()=>new Response('test',{headers:{'Permissions-Policy':'camera=()'}})}};
  let payload,limited=false;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    payload=JSON.parse(opts.body);
    return Response.json(limited?{limited:true}:{stamps:0});
  });
  const call=(action,origin='https://test.invalid',cookie='')=>{
    const body=JSON.stringify({action,remember:true});
    return loyalty({env,request:new Request('https://test.invalid/api/card',{method:'POST',headers:{Origin:origin,
      'CF-Connecting-IP':'127.0.0.1','Content-Type':'application/json','Content-Length':String(body.length),Cookie:cookie},body})});
  };
  assert.equal((await call('create','https://other.invalid')).status,403);
  const created=await call('create'),{recovery}=await created.json();
  assert.match(recovery,/^[a-f0-9]{40}$/);
  assert.match(payload.digest_hex,/^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(payload).includes(recovery));
  const cookie=created.headers.get('set-cookie');
  assert.match(cookie,/Secure; HttpOnly; SameSite=Strict; Max-Age=15552000/);
  const digest=payload.digest_hex;
  assert.equal((await call('read')).status,200);
  assert.equal(payload.operation,'rules');
  assert.equal((await call('read',undefined,cookie)).status,200);
  assert.equal(payload.digest_hex,digest);
  limited=true;
  assert.equal((await call('create')).status,429);
  for(const path of ['/admin/scanner/','/admin/','/fedelta/','/']){
    const res=await scanner({env,request:new Request('https://test.invalid'+path)});
    assert.equal(res.headers.get('Permissions-Policy').includes('camera=(self)'),path==='/admin/scanner/');
  }
});
test('Cloudflare Worker: non segue redirect e non inoltra segreti ad altre destinazioni',async t=>{
  const env={SFINGE_CARD:'true',EDGE_SECRET:crypto.randomUUID(),SFINGE_SUPABASE_URL:'https://test.invalid',SFINGE_SUPABASE_PUBLISHABLE_KEY:'test'};
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    calls.push([url,opts.redirect]);
    return Response.redirect('https://other.invalid/',307);
  });
  const body=JSON.stringify({action:'read'});
  const request=new Request('https://test.invalid/api/card',{method:'POST',headers:{Origin:'https://test.invalid',
    'CF-Connecting-IP':'127.0.0.1','Content-Type':'application/json','Content-Length':String(body.length)},body});
  const result=await loyalty({request,env});
  assert.equal(result.status,503);
  assert.deepEqual(calls,[[env.SFINGE_SUPABASE_URL+'/rest/v1/rpc/loyalty_access','manual']]);
});
