import {el} from '../assets/js/dom.mjs';
function bars(title,counts,limit=10){
  const values=Object.entries(counts).slice(0,limit);
  const max=Math.max(1,...values.map(([,value])=>value));
  return el('section',{class:'card'},el('h3',{text:title}),
    values.length?values.map(([key,value])=>el('div',{class:'stat-line'},
      el('span',{text:key}),el('meter',{value,max,'aria-label':key}),el('strong',{text:value}))):'Nessun dato');
}
export async function statistics(container,call,data){
  const result=el('div',{},'Caricamento…');
  container.replaceChildren(el('h2',{text:'Statistiche · ultimi 30 giorni'}),result);
  try{
    const {enabled,rows}=await call('admin_metrics');
    if(!enabled){result.textContent='Raccolta statistiche disattivata.';return;}
    const names=new Map([...data.menu.products,...data.offers].map(p=>[p.id,p.name]));
    function sum(event,key){
      const total=new Map();
      for(const row of rows.filter(r=>r.event===event)){
        const label=key(row);
        total.set(label,(total.get(label)||0)+row.hits);
      }
      return Object.fromEntries([...total.entries()].sort((a,b)=>b[1]-a[1]));
    }
    const label=row=>names.get(row.target)||row.target;
    const daily=sum('visit',r=>r.hour.slice(0,10));
    const indicators={visit:'Visite',cart:'Carrelli iniziati',whatsapp:'Clic WhatsApp',phone:'Telefonate richieste',map:'Indicazioni',js_error:'Errori JS'};
    result.replaceChildren(el('p',{text:'Le visite contano aperture della pagina. Un clic su WhatsApp non conferma un ordine.'}),
      el('div',{class:'controls'},Object.entries(indicators).map(([key,title])=>el('div',{class:'card'},title,el('h3',{text:sum(key,()=>key)[key]||0})))),
      bars('Visite per giorno',Object.fromEntries(Object.entries(daily).sort()),31),
      bars('Ore più visitate · Roma',sum('visit',r=>r.hour.slice(-2)+':00'),24),
      bars('Prodotti visti',sum('view',label)),bars('Aggiunte al carrello',sum('add',label)),bars('Offerte selezionate',sum('offer',label)));
  }catch{result.textContent='Statistiche non disponibili. Verifica la configurazione.';}
}
