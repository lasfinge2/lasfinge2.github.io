import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/metrics.js';
test('Metriche locali: origine, formato, disattivazione',async()=>{
  const send=(origin,body,env={})=>onRequest({env,request:new Request('https://test.invalid/api/metrics',{method:'POST',headers:{Origin:origin,'Content-Length':String(body.length),'Content-Type':'application/json','CF-Connecting-IP':'127.0.0.1'},body})});
  assert.equal((await send('https://other.invalid','[]')).status,403);
  assert.equal((await send('https://test.invalid','[]')).status,503);
  assert.equal((await send('https://test.invalid','[]',{EDGE_SECRET:'test',SFINGE_SUPABASE_URL:'https://test.invalid',SFINGE_SUPABASE_PUBLISHABLE_KEY:'test'})).status,400);
});
