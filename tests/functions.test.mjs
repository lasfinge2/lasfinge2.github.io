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
