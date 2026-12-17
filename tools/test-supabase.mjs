import {execFileSync} from 'node:child_process';
import {createHmac,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';

// Only the ephemeral CLI stack is allowed. No hosted account is used.
const env=JSON.parse(execFileSync(process.env.RUNNER_TEMP+'/supabase',['status','-o','json'],{encoding:'utf8'}));
assert.equal(env.API_URL,'http://127.0.0.1:54321');
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const client=()=>createClient(env.API_URL,env.PUBLISHABLE_KEY||env.ANON_KEY,options);
const provisioning=createClient(env.API_URL,env.SECRET_KEY||env.SERVICE_ROLE_KEY,options);
const visitor=client(),operator=client();
function check(result){
  if(result.error)throw new Error(result.error.message);
  return result.data;
}
function totp(secret){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits=Array.from(secret.replace(/=+$/,''),letter=>alphabet.indexOf(letter).toString(2).padStart(5,'0')).join('');
  const key=Buffer.from(bits.match(/.{8}/g).map(group=>parseInt(group,2)));
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const digest=createHmac('sha1',key).update(counter).digest();
  const number=digest.readUInt32BE(digest[19]&15)&0x7fffffff;
  return String(number%1000000).padStart(6,'0');
}
const credentials={email:randomUUID()+'@example.com',password:randomUUID()};
const signup=await visitor.auth.signUp(credentials);
assert.ok(signup.error);
const before=check(await visitor.rpc('get_public_catalog'));
assert.equal(before.menu.products.length,102);
const args={payload:before,expected_head:before.revision,expected_draft:null,publish:true};
assert.ok((await visitor.rpc('admin_save_catalog',args)).error);
const {user}=check(await provisioning.auth.admin.createUser({...credentials,email_confirm:true}));
check(await operator.auth.signInWithPassword(credentials));
assert.equal(check(await operator.rpc('admin_can_enroll')),false);
assert.ok((await operator.rpc('admin_save_catalog',args)).error);
assert.match(user.id,/^[a-f0-9-]{36}$/);
execFileSync('docker',['exec','supabase_db_la-sfinge-2','psql','-U','postgres','-v','ON_ERROR_STOP=1','-c',
  "insert into catalog.admin_profiles(user_id,role) values ('"+user.id+"','owner')"]);
assert.equal(check(await operator.rpc('admin_can_enroll')),true);
assert.ok((await operator.rpc('admin_get_catalog')).error);
assert.ok((await operator.rpc('admin_save_catalog',args)).error);
const factor=check(await operator.auth.mfa.enroll({factorType:'totp'}));
check(await operator.auth.mfa.challengeAndVerify({factorId:factor.id,code:totp(factor.totp.secret)}));
const current=check(await operator.rpc('admin_get_catalog'));
current.data.offers.push({id:'test',name:'Test',description:'Verifica',active:true,priority:1,
  type:'percent',value:10,products:['tacos-m'],stackWith:[],bundle:[]});
const draft=check(await operator.rpc('admin_save_catalog',{...args,payload:current.data,publish:false}));
assert.equal(check(await visitor.rpc('get_public_catalog')).offers.length,0);
check(await operator.rpc('admin_save_catalog',{...args,payload:draft.data,expected_draft:draft.draft}));
assert.equal(check(await visitor.rpc('get_public_catalog')).offers[0].id,'test');
const edge=randomUUID();
execFileSync('docker',['exec','supabase_db_la-sfinge-2','psql','-U','postgres','-v','ON_ERROR_STOP=1','-c',
  "update catalog.module_config set reward_threshold=10,edge_hash=sha256(convert_to('"+edge+"','UTF8'))"]);
const {onRequest}=await import('../functions/api/card.js');
const service=async(payload,cookie='')=>{
  const body=JSON.stringify(payload);
  return onRequest({request:new Request('https://local.invalid/api/card',{method:'POST',headers:{
    Origin:'https://local.invalid','Content-Type':'application/json','CF-Connecting-IP':'127.0.0.1',
    'Content-Length':String(body.length),Cookie:cookie},body}),env:{EDGE_SECRET:edge,SFINGE_CARD:'true',
    SFINGE_SUPABASE_URL:env.API_URL,SFINGE_SUPABASE_PUBLISHABLE_KEY:env.PUBLISHABLE_KEY||env.ANON_KEY}});
};
const issued=await service({action:'create'});
assert.equal(issued.status,200);
const {id,recovery}=await issued.json();
assert.ok(id&&recovery);
const cookie=issued.headers.get('set-cookie').split(';')[0];
assert.ok((await visitor.rpc('admin_card',{operation:'lookup',token:id})).error);
const change=(operation,expected,purchase)=>operator.rpc('admin_card',{operation,token:id,expected,purchase,
  ...(operation==='stamp'?{amount_cents:550,paid:true}:{prize:'Tacos L'})});
for(let i=0;i<10;i++)assert.equal(check(await change('stamp',i,'TILL-'+i)).stamps,i+1);
const race=await Promise.all([change('redeem',10,'SALE-10'),change('redeem',10,'SALE-11')]);
assert.equal(race.filter(r=>!r.error).length,1);
const balance=await (await service({action:'recover',recovery})).json();
assert.equal(balance.stamps,0);
assert.equal(balance.id,id);
assert.equal(balance.history.filter(h=>h.action==='redeem').length,1);
assert.deepEqual(await (await service({action:'read'},cookie)).json(),balance);
console.log('Tessera, recupero, concorrenza e MFA su Supabase locale verificati.');
check(await operator.auth.signOut());
assert.ok((await operator.rpc('admin_get_catalog')).error);
console.log('Supabase locale verificato con Auth, TOTP, PostgREST, bozza privata e pubblicazione.');
