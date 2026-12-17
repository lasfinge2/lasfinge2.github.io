import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareMenu,validate,opening,activeOffers,configurations,hydrate,quote,imagePath} from '../assets/js/core.mjs';
const json=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const data={menu:json('menu'),settings:json('settings'),offers:json('offers'),hours:json('opening-hours')};
const copy=()=>structuredClone(data);
const now=new Date('2026-07-12T16:30:00Z');
const offer=(options={})=>({id:'sconto',name:'Offerta di test',description:'Fixture',type:'percent',value:10,active:true,priority:1,products:['pizze-margherita'],bundle:[],stackWith:[],...options});
const row=(options={})=>({id:'pizze-margherita',person:0,quantity:1,seen:550,options:{},...options});
test('catalogo coerente e prezzi esistenti',()=>{
  validate(data);
  assert.equal(data.menu.products.length,102);
  assert.equal(data.settings.whatsapp,'393921269273');
  assert.equal(data.menu.products.filter(p=>p.priceCents===null).length,1);
});
test('blocca dati negativi, ID duplicati, immagini e recapiti non ammessi',()=>{
  for(const change of [
    d=>d.menu.products[0].priceCents=-1,
    d=>d.menu.products[1].id=d.menu.products[0].id,
    d=>d.settings.whatsapp='https://evil.example/123',
    d=>d.menu.products[0].image='javascript:alert(1)',
    d=>d.hours.week[0]=[['25:00','12:00']],
    d=>d.offers=[offer({type:'percent',value:101})]
  ]){
    const fixture=copy();change(fixture);assert.throws(()=>validate(fixture));
  }
  assert.equal(imagePath('img/../private.png'),false);
});
test('orari di Roma, più fasce, festività e intervallo notturno',()=>{
  assert.equal(opening(data.hours,now).open,true);
  assert.equal(opening(data.hours,new Date('2026-07-12T14:00:00Z')).next.time,'17:00');
  const h=copy().hours;h.week[6]=[['20:00','02:00']];h.week[0]=[];
  assert.equal(opening(h,new Date('2026-07-11T23:00:00Z')).open,true);
  h.exceptions['2026-07-12']=[];
  assert.equal(opening(h,new Date('2026-07-11T23:00:00Z')).open,false);
  assert.equal(opening(h,new Date('2026-07-11T23:00:00Z')).next.day,'2026-07-13');
});
test('offerta a orario estivo, scaduta, futura e notturna',()=>{
  const bounded=offer({start:'2026-07-12T18:00',end:'2026-07-12T19:00',days:[0]});
  assert.equal(activeOffers([bounded],now).length,1);
  assert.equal(activeOffers([bounded],new Date('2026-07-12T17:00:00Z')).length,0);
  assert.equal(activeOffers([bounded],new Date('2026-07-12T15:00:00Z')).length,0);
  assert.equal(activeOffers([offer({days:[6],slots:[['22:00','02:00']]})],new Date('2026-07-11T23:00:00Z')).length,1);
});
test('sconti, priorità, cumulabilità reciproca e prezzi in centesimi',()=>{
  const items=hydrate([row({quantity:2})],data.menu.products);
  assert.equal(quote(items,[offer()],null,now).total,990);
  const fixed=offer({id:'priorita',type:'fixed',value:400,priority:2});
  assert.equal(quote(items,[offer(),fixed],null,now).total,800);
  const a=offer({stackWith:['priorita']});fixed.stackWith=['sconto'];
  assert.equal(quote(items,[a,fixed],null,now).total,720);
  const zone=data.settings.delivery[0];
  const delivery=offer({type:'delivery',minimumCents:1000,products:[]});
  assert.equal(quote(items,[delivery],zone,now).total,1100);
  assert.equal(quote(items,[delivery],zone,now).merchandise,1100);
  assert.equal(quote(items,[offer()],zone,now).merchandise,990);
  assert.equal(quote(items,[delivery],data.settings.delivery[1],now).total,1400);
});
test('bundle ripetuto e supplementi senza sconti duplicati',()=>{
  const items=hydrate([row({quantity:4}),row({id:'bevande-acqua-in-bottiglietta',quantity:2,seen:100})],data.menu.products);
  const bundle=offer({type:'amount',value:150,bundle:[{productId:items[0].id,quantity:2},{productId:items[1].id,quantity:1}]});
  assert.equal(quote(items,[bundle],null,now).total,2100);
  const product=data.menu.products.find(p=>p.id==='menu-tacos-xl');
  const options={carne:['Kebab','Cordon bleu','Burger'],salse:['Samurai','Curry'],extras:['cheddar']};
  assert.equal(configurations(product,options,data.menu.products).complete,true);
  assert.equal(configurations(product,{...options,salse:['Curry','Curry']},data.menu.products).complete,false);
  const taco=hydrate([row({id:product.id,seen:1000,options})],data.menu.products);
  assert.equal(quote(taco,[],null,now).total,1100);
});
test('dati locali alterati, prodotto rimosso e prezzo modificato',()=>{
  const input=[row({quantity:0}),row({quantity:999}),row({quantity:'2'}),row({person:-2}),row({id:'<html>'}),row({id:'rimosso'}),row({seen:300,priceCents:1})];
  const items=hydrate(input,data.menu.products);
  assert.equal(items.length,2);
  assert.equal(items[0].available,false);
  assert.equal(items[1].changed,true);
  assert.equal(items[1].unit,550);
  assert.equal(quote(items,[],null,now).total,550);
});
test('Salse facoltative o obbligatorie, scelta singola e senza salsa esclusivo',()=>{
 const menu=prepareMenu(structuredClone(data)).menu;
 for(const product of menu.products.filter(p=>p.groups.some(g=>g.id==='salse'))){
   const sauce=product.groups.find(g=>g.id==='salse');
   assert.equal(sauce.options.filter(v=>v==='Senza salsa').length,1);
   const other=Object.fromEntries(product.groups.filter(g=>g.id!=='salse').map(g=>[g.id,g.options.slice(0,g.min)]));
   const valid=salse=>configurations(product,{...other,salse},menu.products).complete;
   assert.equal(valid(['Senza salsa']),true,product.id);
   assert.equal(valid(['Curry']),true,product.id);
   assert.equal(valid(['Curry','Samurai']),true,product.id);
   assert.equal(valid(['Senza salsa','Curry']),false,product.id);
   assert.equal(valid([]),sauce.min===0,product.id);
 }
});
