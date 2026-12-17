import {el} from '../assets/js/dom.mjs';
import {money} from '../assets/js/core.mjs';
const date=value=>new Date(value).toLocaleString('it-IT',{timeZone:'Europe/Rome'});
const button=(text,onclick)=>el('button',{type:'button',text,onclick});
function panel(root,title){
  const area=el('section'),message=el('p',{role:'status'});
  root.replaceChildren(el('h2',{text:title}),message,area);
  async function run(task){
    if(area.inert)return;
    area.inert=true;
    message.textContent='Verifica in corso…';
    try{await task();message.textContent='';}
    catch{message.textContent='Operazione non verificata. Aggiorna i dati, controlla il codice e verifica che la ricevuta sia unica.';}
    finally{area.inert=false;}
  }
  return {area,run};
}
export function orders(root,call,openCard){
  const {area,run}=panel(root,'Ordini');
  const reload=()=>button('Aggiorna',()=>load());
  function load(args={}){
    return run(async()=>{
      const data=await call('admin_orders',args);
      if(!data){area.textContent='Registrazione ordini disattivata.';return;}
      area.replaceChildren(reload(),el('p',{text:'Confermati e non annullati negli ultimi 30 giorni · '+data.confirmed}),
        el('p',{text:'Controlla su WhatsApp riferimento, bibite, note e recapiti prima di confermare. Mostriamo fino a 200 richieste, con priorità a quelle aperte.'}),
        ...data.rows.map(row=>{
          const stages=['In attesa','Confermato','In preparazione','Pronto',...(row.mode==='Consegna'?['In consegna']:[]),'Completato'];
          const next=stages.includes(row.status)?stages[stages.indexOf(row.status)+1]:null;
          const move=state=>button(state,()=>{
            if(confirm('Ordine '+row.id+' · Passare a «'+state+'»?'))load({target:row.id,previous:row.status,state});
          });
          return el('article',{class:'card'},el('h3',{text:row.mode+' · '+row.status+' · '+money(row.total)}),
            el('p',{text:date(row.created_at)+' · '+row.id}),row.card_id?el('p',{text:'Tessera · '+row.card_id+' · Prodotti netti '+money(row.goods)}):null,
            el('ul',{},row.items.map(text=>el('li',{text}))),
            row.card_id&&row.status==='Completato'&&openCard?button('Verifica pagamento e tessera',()=>openCard(row)):null,
            next?el('div',{class:'controls'},move(next),move('Annullato')):null);
        }));
    });
  }
  area.append(reload());
  load();
}

async function decode(file){
  if(!file||file.size>10000000)throw Error();
  const {scan}=await import('./scan.mjs');
  const img=await createImageBitmap(file);
  const c=el('canvas'),scale=Math.min(1,1400/Math.max(img.width,img.height));
  c.width=img.width*scale;c.height=img.height*scale;
  const ctx=c.getContext('2d');
  ctx.drawImage(img,0,0,c.width,c.height);
  img.close();
  return scan(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height).data;
}

const field=(name,element)=>el('label',{},name,element);
const euros=value=>el('input',{type:'number',step:'0.01',min:'0',max:'10000',inputmode:'decimal',value,required:true});
const cents=input=>Math.round(input.valueAsNumber*100);
export function cards(root,call,order=null){
  const {area,run}=panel(root,'Tessere fedeltà');
  const code=el('input',{placeholder:'Codice sotto il QR',autocomplete:'off'});
  const file=el('input',{type:'file',accept:'image/*',capture:'environment'});
  const info=el('section'),stats=el('section'),settings=el('details');
  const message=el('p',{role:'status'});
  const query=args=>call('admin_card',args);
  const lookup=async()=>{
    info.replaceChildren();message.textContent='';
    const token=code.value.trim().toLowerCase().split('#tessera=').at(-1);
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(token)){
      message.textContent='Codice non valido. Leggi il codice sotto il QR.';return;
    }
    const result=await query({operation:'lookup',token});
    if(result)show(result);
  };
  let popup;
  function camera(){
    if(popup&&!popup.closed){popup.focus();return;}
    popup=window.open('/admin/scanner/','_blank','popup,width=440,height=680');
    if(!popup){message.textContent='Consenti la finestra o seleziona una foto.';return;}
    const listener=e=>{
      if(e.source!==popup||e.origin!==location.origin||!area.isConnected||typeof e.data?.card!=='string')return;
      code.value=e.data.card;run(lookup);
    };
    window.addEventListener('message',listener);
    const interval=setInterval(()=>{
      if(popup.closed||!area.isConnected){
        clearInterval(interval);window.removeEventListener('message',listener);
        if(!popup.closed)popup.close();
      }
    },500);
  }
  file.onchange=()=>run(async()=>{
    info.replaceChildren();
    const image=file.files[0];file.value='';
    code.value=await decode(image);await lookup();
  });
  async function summary(data){
    const d=data||await query({operation:'info'});
    if(!d){area.textContent='Tessera digitale disattivata. Continua a usare quella cartacea.';return;}
    stats.replaceChildren(el('p',{text:'Tessere create · '+d.created+'   |   Timbri · '+d.awarded+'   |   Premi · '+d.redeemed}),
      el('p',{text:'Tessere abituali (almeno 2 acquisti validi in 30 giorni) · '+d.regular}));
    if(!data||!d.owner)return;
    const minimum=euros(d.minimum/100),threshold=el('input',{type:'number',min:1,max:1000,required:true,value:d.threshold});
    const prizes=el('textarea',{rows:4});prizes.value=d.prizes.join('\n');
    settings.replaceChildren(el('summary',{text:'Condizioni del programma'}),
      field('Importo minimo incluso (€) *',minimum),field('Timbri per premio *',threshold),field('Premi, uno per riga *',prizes),
      button('Salva condizioni',()=>{
        if(!minimum.reportValidity()||!threshold.reportValidity())return;
        const conditions={minimum:cents(minimum),threshold:threshold.valueAsNumber,
          prizes:prizes.value.split('\n').map(s=>s.trim()).filter(Boolean)};
        if(!conditions.prizes.length){message.textContent='Specifica un premio.';return;}
        if(confirm('Applicare subito le condizioni a tutte le tessere, inclusi i saldi esistenti?'))run(async()=>{
          await summary(await query({operation:'configure',conditions}));
          info.replaceChildren();settings.open=false;message.textContent='Condizioni aggiornate. Riapri la tessera.';
        });
      }));
  }
  function show(data){
    const {id,stamps,threshold,history,version,prizes,minimum}=data;
    code.value=id;
    const receipt=el('input',{maxlength:48,placeholder:'Data-cassa-numero o UUID ordine',required:true,pattern:'[A-Za-z0-9\\-]{4,48}'});
    const amount=euros(''),paid=el('input',{type:'checkbox',required:true});
    if(order?.card_id===id){
      receipt.value=order.id;receipt.readOnly=true;
      amount.value=order.goods/100;amount.readOnly=true;
      order=null;
    }
    const prize=el('select',{},prizes.map(text=>el('option',{text,value:text})));
    const ledger=el('div'),earlier=button('Movimenti precedenti',()=>run(async()=>{
      const page=await query({operation:'lookup',token:id,prior});
      rows(page.history);
    }));
    let prior;
    function change(operation,args,title){
      if(!confirm(title+' · Tessera '+id+'?'))return;
      run(async()=>{
        message.textContent='';
        const result=await query({operation,token:id,expected:version,...args});
        show(result);message.textContent='Operazione registrata. Saldo · '+result.stamps;
        await summary();
      });
    }
    function rows(list){
      prior=list.at(-1)?.seq;
      earlier.hidden=list.length<30;
      for(const row of list){
        const label=({issue:'Emissione',stamp:'Timbro',redeem:'Premio',reverse:'Storno'})[row.action];
        const entry=el('article',{class:'card'},el('strong',{text:date(row.occurred)+' · '+label+' · '+row.delta}),
          el('p',{text:[row.receipt,row.amount!=null?money(row.amount):'',row.reward,row.reason,row.reversed?'Stornato':''].filter(Boolean).join(' · ')}));
        if(data.owner&&!row.reversed&&['stamp','redeem'].includes(row.action)){
          entry.append(button('Storna movimento',()=>{
            const note=prompt('Motivo dello storno (4–140 caratteri, senza dati personali)')?.trim();
            if(note&&note.length>=4&&note.length<=140)change('reverse',{undo:row.seq,note},'Stornare '+label);
          }));
        }
        ledger.append(entry);
      }
    }
    info.replaceChildren(el('small',{text:'* Per il timbro servono riferimento, importo e conferma del pagamento. Per il riscatto bastano riferimento e premio.'}),el('h3',{text:'Saldo · '+stamps+' timbri · '+Math.floor(stamps/threshold)+(Math.floor(stamps/threshold)===1?' premio':' premi')}),
      el('p',{text:id}),field('Riferimento univoco * · Per ordini registrati usa sempre il loro UUID.',receipt),
      field('Prodotti pagati dopo gli sconti, senza consegna (€) *',amount),
      field('Pagamento verificato, ordine valido e non annullato *',paid),
      button('Assegna un timbro',()=>{
        if(!receipt.reportValidity()||!amount.reportValidity()||!paid.reportValidity())return;
        if(cents(amount)<minimum){message.textContent='Servono almeno '+money(minimum)+' di prodotti.';return;}
        change('stamp',{purchase:receipt.value,amount_cents:cents(amount),paid:true},'Confermi il pagamento di '+money(cents(amount)));
      }));
    if(stamps>=threshold)info.append(field('Premio, supplementi esclusi *',prize),
      button('Riscatta premio',()=>{
        if(receipt.reportValidity())change('redeem',{purchase:receipt.value,prize:prize.value},'Ritirare '+prize.value+' per '+threshold+' timbri');
      }));
    info.append(el('h3',{text:'Movimenti'}),ledger,earlier);rows(history);
  }
  area.append(stats,settings,el('p',{},el('a',{href:'/fedelta/',target:'_blank',rel:'noopener',text:'Nuova tessera'}),' · Aprire sul telefono del cliente.'),
    button('Scansiona QR',camera),field('Oppure scegli una foto del QR',file),field('Codice tessera *',code),
    button('Cerca',()=>run(lookup)),message,info);
  code.oninput=()=>info.replaceChildren();
  run(async()=>{
    const result=await query({operation:'info'});
    if(!result){area.textContent='Programma non attivo.';return;}
    await summary(result);
    if(order){code.value=order.card_id;await lookup();}
  });
}
