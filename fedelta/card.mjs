import {byId as $,el} from '../assets/js/dom.mjs';
import {draw} from '../assets/js/qr.mjs';
let prior,busy=false;
const euro=n=>(n/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
function message(text){$('message').textContent=text;}
async function call(action,options={}){
  const res=await fetch('/api/card',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,...options}),signal:AbortSignal.timeout(9000)});
  if(!res.ok)throw Object.assign(Error(),{status:res.status});
  return res.json();
}
function program(data){
  $('program').hidden=false;
  $('conditions').textContent='Un timbro per ordine pagato con prodotti per almeno '+euro(data.minimum)+' dopo gli sconti, consegna esclusa. Ogni '+data.threshold+' timbri scegli un premio gratuito.';
  $('choices').replaceChildren(...data.prizes.map(text=>el('li',{text})));
}
async function render(data,append=false){
  program(data);
  const {stamps,threshold,id,history}=data;
  $('welcome').hidden=true;$('card').hidden=false;
  $('balance').textContent=stamps+' timbri';
  const rewards=Math.floor(stamps/threshold);
  $('missing').textContent=rewards?'Premio disponibile! Mancano '+(threshold-stamps%threshold)+' timbri al prossimo.':'Timbri mancanti per il premio · '+(threshold-stamps);
  $('rewards').textContent='Premi disponibili · '+rewards;
  $('dots').replaceChildren(...Array.from({length:Math.min(50,threshold)},(_,i)=>{
    const full=i<(stamps%threshold|| (stamps?threshold:0));
    return el('span',{class:full?'full':'',text:full?'★':i+1});
  }));
  $('dots').hidden=threshold>50;
  $('identifier').textContent=id;
  await draw($('qr'),id);
  if(!append)$('history').replaceChildren();
  for(const row of history){
    const date=new Date(row.occurred).toLocaleString('it-IT',{timeZone:'Europe/Rome'});
    const name=({issue:'Creazione',stamp:'Acquisto',redeem:'Premio',reverse:'Correzione'})[row.action];
    $('history').append(el('li',{text:[date,name,row.reward,row.delta>0?'+'+row.delta:row.delta].filter(Boolean).join(' · ')}));
  }
  prior=history.at(-1)?.seq;
  $('more').hidden=history.length<30;
}
async function run(action){
  if(busy)return;
  busy=true;document.querySelector('main').inert=true;
  message('Verifica in corso…');
  try{
    const recovery=$('code').value.replace(/[ -]/g,'').toLowerCase();
    const data=await call(action,{...(action==='recover'?{recovery}:{}),...(action==='read'&&prior?{prior}:{}),remember:action==='save'});
    message('');
    if(action==='read'&&!data.id){program(data);$('welcome').hidden=false;return;}
    if(action==='forget'){location.reload();return;}
    if(data.recovery){
      $('secret').hidden=false;
      $('recovery').textContent=data.recovery.match(/.{5}/g).join('-');
    }
    $('code').value='';
    await render(data,action==='read'&&!!prior);
    if(action==='save')message('Tessera salvata per 180 giorni su questo browser. Conserva anche il codice privato.');
  }catch(error){
    if(error.status===401){
      $('welcome').hidden=false;$('card').hidden=true;
      message(action==='recover'?'Codice non riconosciuto. Controlla e riprova.':'');
      try{program(await call('rules'));}catch{message('Programma non disponibile. Riprova più tardi.');}
    }else message(error.status===429?'Limite temporaneo raggiunto. Riprova più tardi.':'Servizio non disponibile. I dati eventualmente visibili non sono aggiornati. Riprova più tardi.');
  }finally{busy=false;document.querySelector('main').inert=false;window.scrollTo(0,0);}
}
for(const action of ['create','recover','save'])$(action).onclick=()=>run(action);
$('more').onclick=()=>run('read');
$('refresh').onclick=()=>{prior=null;run('read');};
$('dismiss').onclick=()=>{$('recovery').textContent='';$('secret').hidden=true;};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('recovery').textContent);message('Codice copiato. Conservalo in un luogo sicuro.');}
  catch{message('Seleziona il codice e copialo manualmente.');}
};
$('download').onclick=()=>el('a',{href:$('qr').toDataURL(),download:'Tessera-La-Sfinge-2.png'}).click();
$('forget').onclick=()=>{if(confirm('Hai salvato il codice di recupero? Servirà per rientrare.'))run('forget');};
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
run('read');
