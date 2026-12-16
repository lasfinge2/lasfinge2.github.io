let enabled=false,timer;
const queue=[];
const viewed=new Set();
function flush(){
  clearTimeout(timer);
  if(!queue.length)return;
  fetch('/api/metrics',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
    headers:{'Content-Type':'application/json'},body:JSON.stringify(queue.splice(0,20))}).catch(()=>{});
}
export function track(kind,id=''){
  if(!enabled)return;
  queue.push({kind,id});
  if(queue.length===1)timer=setTimeout(flush,4500);
  if(queue.length===20||kind==='whatsapp')flush();
}
let observer;
export function observeItems(){
  if(!observer)return;
  observer.disconnect();
  document.querySelectorAll('[data-product]').forEach(node=>observer.observe(node));
}
export function startMetrics(){
  if(!document.querySelector('meta[name="aggregate-metrics"]')||navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
  enabled=true;
  track('visit');
  window.addEventListener('pagehide',flush);
  window.addEventListener('error',()=>track('js_error'));
  document.addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(link?.id==='map')track('map');
    else if(link?.protocol==='tel:')track('phone');
    else if(link?.hostname==='wa.me')track('whatsapp');
  });
  if(!('IntersectionObserver' in window))return;
  observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const id=entry.target.dataset.product;
      if(entry.intersectionRatio>=0.75&&!viewed.has(id)){
        viewed.add(id);track('view',id);
      }
    }
  },{threshold:0.75});
  observeItems();
}
