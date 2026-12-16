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
export function orders(root,call){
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
            el('p',{text:date(row.created_at)+' · '+row.id}),el('ul',{},row.items.map(text=>el('li',{text}))),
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

export function cards(root,call){
  const {area,run}=panel(root,'Tessere digitali');
  const code=el('input',{placeholder:'Codice o link della tessera'});
  const file=el('input',{type:'file',accept:'image/*',capture:'environment'});
  const info=el('section',{class:'card'});
  const read=()=>{
    const token=code.value.trim().replace(location.origin+'/#tessera=','');
    if(!/^[a-f0-9-]{36}$/.test(token))throw Error();
    return show('lookup',token);
  };
  file.onchange=()=>run(async()=>{
    info.replaceChildren();
    const image=file.files[0];file.value='';
    code.value=await decode(image);
    await read();
  });
  async function show(operation,token,purchase){
    info.replaceChildren();
    const result=await call('admin_card',{operation,token,purchase});
    if(!result){area.textContent='Tessera digitale disattivata. Continua a usare quella cartacea.';return;}
    if(operation==='info'){
      area.append(el('label',{},'Fotografa o scegli il QR',file),el('label',{},'Tessera',code),
        button('Cerca',()=>run(read)),button('Nuova tessera',()=>{if(confirm('Creare una tessera vuota?'))run(()=>show('issue'));}),info);
      return;
    }
    const {id,stamps,threshold,history}=result;
    code.value=id;
    const link=location.origin+'/#tessera='+id;
    const canvas=el('canvas',{'aria-label':'QR della tessera'});
    const receipt=el('input',{maxlength:48,placeholder:'Data-cassa-numero'});
    function edit(op,title){
      return button(title,()=>{
        if(!/^[a-z0-9-]{4,48}$/i.test(receipt.value.trim())){receipt.focus();receipt.reportValidity();return;}
        if(confirm(title+' per '+receipt.value+'?'))run(()=>show(op,id,receipt.value));
      });
    }
    receipt.required=true;receipt.pattern='[A-Za-z0-9\\-]{4,48}';
    info.append(el('h3',{text:'Timbri '+stamps+' / '+threshold}),canvas,el('p',{text:link}),
      el('label',{},'Riferimento univoco della ricevuta verificata, senza dati personali',receipt),
      edit('stamp','Assegna un timbro'));
    if(stamps>=threshold)info.append(edit('redeem','Riscatta premio'));
    info.append(el('h3',{text:'Ultimi movimenti'}),...history.map(h=>el('p',{text:date(h.occurred)+' · '+({issue:'Emissione',stamp:'Timbro',redeem:'Premio'})[h.action]+' · '+h.delta})));
    const {draw}=await import('../assets/js/qr.mjs');
    await draw(canvas,link);
  }
  run(()=>show('info'));
}
