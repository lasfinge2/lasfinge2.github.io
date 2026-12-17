import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {validate} from '../assets/js/core.mjs';

const read=async n=>JSON.parse(await readFile(new URL('../data/'+n+'.json',import.meta.url),'utf8'));
const original={menu:await read('menu'),settings:await read('settings'),hours:await read('opening-hours'),offers:await read('offers')};
const admin='00000000-0000-4000-8000-000000000001';
const client='00000000-0000-4000-8000-000000000002';
const second='00000000-0000-4000-8000-000000000003';
const fixture=()=>({...structuredClone(original),offers:[{
  id:'test-tacos',name:'Offerta di prova',description:'Dati di test',type:'percent',value:10,priority:1,
  active:true,products:['tacos-m'],bundle:[],stackWith:[]
},{
  id:'futura',name:'Riservata fino alla data prevista',description:'Dati di test',type:'fixed',value:400,priority:1,
  start:'2099-12-01T10:00',active:true,products:['tacos-m'],bundle:[],stackWith:[]
},{
  id:'archiviata',name:'Offerta archiviata',description:'Dati di test',type:'fixed',value:400,priority:1,
  archived:true,active:false,products:['tacos-m'],bundle:[],stackWith:[]
}]});

test('PostgreSQL: migrazione, accesso negato, MFA, bozze, pubblicazione atomica e audit',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.jwt() returns jsonb language sql stable as $$
        select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
      $$;
      create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
      insert into auth.users values('${admin}'),('${client}'),('${second}');
    `);
    for(const file of ['20261215234500_catalog.sql','20261215234600_seed_initial_catalog.sql','20261216010000_operations.sql','20261216020000_metrics.sql','20261216030000_modules.sql']){
      await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
    }
    await db.query("insert into catalog.admin_profiles(user_id,role) values ($1,'owner'),($2,'editor')",[admin,second]);
    const one=async(sql,params=[]) => (await db.query(sql,params)).rows[0].value;
    async function role(name,sub,aal='aal2',exp=4102444800){
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(sub?{sub,aal,exp}:{})]);
      await db.exec('set role '+name);
    }
    const secret='x'.repeat(48);
    await db.query("update catalog.module_config set metrics=true,edge_hash=sha256(convert_to($1,'UTF8'))",[secret]);
    const collect=key=>db.query('select public.collect_metrics($1,$2,$3)',[key,'0'.repeat(64),JSON.stringify([
      {kind:'visit'},{kind:'view',id:'tacos-m'},{kind:'view',id:'unknown'},{kind:'name',id:'invalid'}
    ])]);
    const show=()=>one('select public.get_public_catalog() as value');
    const get=()=>one('select public.admin_get_catalog() as value');
    const save=(value,head,draft,publish)=>one('select public.admin_save_catalog($1,$2,$3,$4) as value',[JSON.stringify(value),head,draft,publish]);
    await role('anon');
    await assert.rejects(collect('bad'),e=>e.code==='42501');
    await collect(secret);
    await assert.rejects(db.exec('select public.admin_metrics()'),e=>e.code==='42501');
    const live=await show();
    validate(live);
    assert.equal(live.menu.products.length,original.menu.products.length);
    assert.deepEqual(live.menu.products.map(p=>[p.id,p.name,p.description,p.priceCents]),original.menu.products.map(p=>[p.id,p.name,p.description,p.priceCents]));
    // The historical seed predates the shop's change of schedule.
    assert.deepEqual(live.hours.week,Array(7).fill([['10:30','15:00'],['17:00','24:00']]));
    assert.equal(await one("select bool_and(relrowsecurity) as value from pg_class where relnamespace='catalog'::regnamespace and relkind='r'"),true);
    await assert.rejects(db.exec('delete from catalog.offers'),e=>e.code==='42501');
    await assert.rejects(save(fixture(),live.revision,null,true),e=>e.code==='42501');
    await assert.rejects(db.exec("update catalog.products set price_cents=0"),e=>e.code==='42501');
    await assert.rejects(db.exec("select * from catalog.admin_profiles"),e=>e.code==='42501');
    await assert.rejects(one('select public.admin_history() as value'),e=>e.code==='42501');

    await role('authenticated',client);
    assert.equal(await one('select public.admin_can_enroll() as value'),false);
    await assert.rejects(save(fixture(),live.revision,null,true),e=>e.code==='42501');
    await assert.rejects(db.exec("insert into catalog.admin_profiles values ('"+client+"','owner')"),e=>e.code==='42501');

    await role('authenticated',admin,'aal1');
    assert.equal(await one('select public.admin_can_enroll() as value'),true);
    await assert.rejects(get(),e=>e.code==='42501');
    await role('authenticated',admin,'aal2',1);
    await assert.rejects(save(fixture(),live.revision,null,true),e=>e.code==='42501');

    await role('authenticated',admin);
    const metrics=await one('select public.admin_metrics() as value');
    assert.equal(metrics.rows.length,2);
    const invalid=fixture();invalid.menu.products[0].priceCents=-1;
    await assert.rejects(save(invalid,live.revision,null,true),e=>e.code==='22023');
    invalid.menu.products[0].priceCents=400;invalid.offers[0].products=['missing-product'];
    await assert.rejects(save(invalid,live.revision,null,true),e=>e.code==='23503');
    const edited=fixture();
    edited.settings.deliveryPaused=true;
    edited.settings.internalNote='private fixture';
    edited.settings.delivery[0].secret='private nested fixture';
    edited.menu.products[0].priceCents=401;
    edited.settings.delivery[0].cents=325;
    const draft=await save(edited,live.revision,null,false);
    assert.ok(draft.draft);
    assert.equal(draft.data.offers.length,3);
    await role('authenticated',second);
    assert.equal((await get()).draft,null);
    await role('anon');
    const whileDraft=await show();
    assert.equal(whileDraft.offers.length,0);
    assert.equal(whileDraft.settings.delivery[0].cents,original.settings.delivery[0].cents);
    await role('authenticated',admin);
    await assert.rejects(save(edited,live.revision,null,true),e=>e.code==='40001');
    const published=await save(edited,live.revision,draft.draft,true);
    assert.notEqual(published.published,live.revision);
    assert.equal(published.draft,null);
    await assert.rejects(save(edited,live.revision,null,true),e=>e.code==='40001');
    const previous=await one('select public.admin_history_snapshot($1) as value',[live.revision]);
    assert.equal(previous.menu.products[0].priceCents,original.menu.products[0].priceCents);
    const audit=await one('select public.admin_history() as value');
    assert.ok(audit.some(entry=>entry.action==='publish'&&entry.actor===admin));
    await assert.rejects(db.exec('delete from catalog.audit_log'),e=>e.code==='42501');

    await role('anon');
    const updated=await show();
    validate(updated);
    assert.deepEqual(updated.offers.map(o=>o.id),['test-tacos']);
    assert.equal(updated.menu.products[0].priceCents,401);
    assert.equal(updated.settings.delivery[0].cents,325);
    assert.equal(updated.settings.deliveryPaused,true);
    assert.equal(updated.settings.internalNote,undefined);
    assert.equal(updated.settings.delivery[0].secret,undefined);
    await role('authenticated',admin);
    const backup=JSON.parse(JSON.stringify(previous));
    const restored=await save(backup,updated.revision,null,true);
    assert.deepEqual(restored.data,previous);
    await role('anon');
    const recovered=await show();
    assert.deepEqual(recovered.menu,live.menu);
    assert.deepEqual(recovered.settings,live.settings);
    assert.deepEqual(recovered.offers,live.offers);
    assert.deepEqual(recovered.hours,live.hours);
    const register=()=>one("select public.register_order($1,$2,$3,$4,500,'Ritiro',now()) as value",[secret,client,recovered.revision,JSON.stringify(['1 × test'])]);
    await assert.rejects(register());
    await assert.rejects(db.exec("select public.admin_card('issue')"),e=>e.code==='42501');
    await db.exec('reset role; update catalog.module_config set orders=true,reward_threshold=2');
    await role('anon');
    const request=(kind,token)=>one("select public.module_request($1,$2,$3,$4) as value",[secret,'1'.repeat(64),kind,token]);
    assert.equal((await request('orders',client)).revision,recovered.revision);
    assert.equal(await register(),client);
    assert.equal(await register(),client);
    await assert.rejects(db.exec('select public.admin_orders()'),e=>e.code==='42501');
    await role('authenticated',admin);
    await role('authenticated',second);
    await assert.rejects(db.exec('select public.admin_orders()'),e=>e.code==='42501');
    await assert.rejects(db.exec("select public.admin_card('issue')"),e=>e.code==='42501');
    await role('authenticated',admin);
    const advance=(from,to)=>one('select public.admin_orders($1,$2,$3) as value',[client,from,to]);
    await assert.rejects(advance('In attesa','Completato'));
    assert.equal((await advance('In attesa','Confermato')).confirmed,1);
    await assert.rejects(advance('In attesa','Confermato'));
    const card=(op,id=null,ref=null)=>one('select public.admin_card($1,$2,$3) as value',[op,id,ref]);
    const {id}=await card('issue');
    assert.equal((await card('stamp',id,'sale-1')).stamps,1);
    await assert.rejects(card('stamp',id,'SALE-1'));
    await assert.rejects(card('redeem',id,'sale-2'));
    assert.equal((await card('stamp',id,'sale-2')).stamps,2);
    assert.equal((await card('redeem',id,'sale-2')).stamps,0);
    await assert.rejects(card('redeem',id,'sale-2'));
    await role('anon');
    assert.deepEqual(await request('card',id),{stamps:0,threshold:2});
    for(let i=1;i<20;i++)await request('orders',client);
    assert.equal(await request('orders',client),null);
    await db.exec('reset role');
    await db.exec(await readFile(new URL('../supabase/migrations/20261216040000_loyalty.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../supabase/migrations/20261217010000_inclusive_minimum.sql',import.meta.url),'utf8'));
    await db.exec('update catalog.module_config set reward_threshold=10');
    const access=(op,hash='2'.repeat(64))=>one('select public.loyalty_access($1,$2,$3,$4) as value',[secret,'b'.repeat(64),op,hash]);
    await role('anon');
    const cardId=(await access('create')).id;
    assert.equal((await access('read')).id,cardId);
    assert.equal(await access('read','3'.repeat(64)),null);
    assert.equal(await request('card',cardId),null);
    for(const n of ['3','4','5'])await access('create',n.repeat(64));
    assert.equal((await access('create','6'.repeat(64))).limited,true);
    const move=(op,ref,version,amount=550,paid=true,reward=null,undo=null)=>one(
      'select public.admin_card($1,$2,$3,$4,$5,$6,$7,$8,$9) as value',[op,cardId,ref,amount,paid,reward,version,undo,'errore test']);
    const stamp=(n,amount,paid)=>move('stamp','TEST-'+n,n-1,amount,paid);
    const redeem=(n,reward='Panino kebab')=>move('redeem','RISC-'+n,n,null,false,reward);
    await assert.rejects(stamp(1),e=>e.code==='42501');
    await assert.rejects(db.exec('update catalog.cards set stamps=3'),e=>e.code==='42501');
    await role('authenticated',second);
    await assert.rejects(stamp(1),e=>e.code==='42501');
    await role('authenticated',admin,'aal1');
    await assert.rejects(stamp(1),e=>e.code==='42501');
    await role('authenticated',admin);
    for(const cents of [499])await assert.rejects(stamp(1,cents));
    await assert.rejects(stamp(1,550,false));
    assert.equal((await stamp(1,500)).stamps,1);
    await assert.rejects(move('stamp','test-1',1),e=>e.code==='23505');
    assert.equal((await stamp(2,2000)).stamps,2);
    for(let i=3;i<=9;i++)await stamp(i);
    await assert.rejects(redeem(9));
    assert.equal((await stamp(10)).stamps,10);
    await assert.rejects(redeem(10,'Altro'));
    assert.equal((await redeem(10)).stamps,0);
    await assert.rejects(redeem(10));
    for(let i=12;i<=32;i++)await stamp(i);
    assert.equal((await redeem(32,'Arrotolato kebab')).stamps,11);
    await assert.rejects(move('redeem','RISC-32',33,null,false,'Tacos L'),e=>e.code==='23505');
    const redeemed=await redeem(33,'Tacos L');
    assert.equal(redeemed.stamps,1);
    const seq=redeemed.history[0].seq;
    assert.equal((await move('reverse',null,34,null,false,null,seq)).stamps,11);
    await assert.rejects(move('reverse',null,35,null,false,null,seq));
    await advance('Confermato','Annullato');
    await assert.rejects(move('stamp',client,35));
    await role('anon');
    const order=crypto.randomUUID();
    await db.query("select public.register_order($1,$2,$3,$4,750,'Consegna',now(),550,$5)",[secret,order,recovered.revision,JSON.stringify(['1 x Test']),cardId]);
    await role('authenticated',admin);
    await assert.rejects(move('stamp',order,35));
    const steps=['In attesa','Confermato','In preparazione','Pronto','In consegna','Completato'];
    for(let j=1;j<steps.length;j++)await db.query('select public.admin_orders($1,$2,$3)',[order,steps[j-1],steps[j]]);
    await assert.rejects(move('stamp',order,35,750));
    assert.equal((await move('stamp',order,35)).stamps,12);
    await assert.rejects(move('stamp',order,36),e=>e.code==='23505');
    const info=await card('info');
    assert.equal(info.regular,2); // Includes the pre-migration card.
    assert.equal(info.redeemed,3);
    const conditions={minimum:600,threshold:8,prizes:['Prova']};
    assert.equal((await one("select public.admin_card('configure',conditions=>$1) as value",[JSON.stringify(conditions)])).threshold,8);
    await role('anon');
    const publicView=await access('read');
    assert.equal(publicView.stamps,12);
    assert.ok(publicView.history.every(h=>!('actor' in h||'receipt' in h)));
    await db.exec('reset role');
    const snapshot=await db.dumpDataDir();
    const restoredDb=new PGlite({loadDataDir:snapshot});
    try{
      for(const sql of ['select * from catalog.cards order by id','select * from catalog.module_log order by seq']){
        assert.deepEqual((await restoredDb.query(sql)).rows,(await db.query(sql)).rows);
      }
    }finally{await restoredDb.close();}
  }finally{await db.close();}
});
