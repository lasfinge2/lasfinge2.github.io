const VERSION='lasfinge2-v2-branch-1';
const local=path=>new URL(path,self.registration.scope).href;
const shell=[
  './','index.html','assets/css/site.css','assets/js/app.mjs','assets/js/core.mjs',
  'assets/js/modules.mjs','assets/js/metrics.mjs','assets/js/backend.mjs','assets/js/cart.mjs','assets/js/dom.mjs','manifest.json','img/logo.webp','img/qr-whatsapp.png',
  'img/icon-192.png','img/icon-512.png','fonts/montserrat-latin-400-normal.woff2',
  'fonts/montserrat-latin-700-normal.woff2','fonts/montserrat-latin-800-normal.woff2'
];
const data=['menu','settings','opening-hours'].map(name=>'data/'+name+'.json');
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(VERSION);
  await cache.addAll([...shell,...data].map(path=>new Request(local(path),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('lasfinge2-v2-')&&key!==VERSION)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
  const url=new URL(request.url);
  const scope=new URL(self.registration.scope);
  const path=url.pathname.slice(scope.pathname.length);
  if(path==='admin'||path.startsWith('admin/')||path==='backend-config.json')return;
  const isData=data.includes(path);
  const isPage=request.mode==='navigate';
  const isAsset=shell.includes(path+url.search)||shell.includes(path)||/^img\/[\w-]+\.(?:webp|png|jpg)$/.test(path);
  if(isPage&&(!['','index.html'].includes(path)||url.search))return;
  if(!isData&&!isPage&&!isAsset)return;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    if(isAsset&&!isData&&!isPage){
      const cached=await cache.match(request);
      if(cached)return cached;
    }
    try{
      const response=await fetch(request);
      if(response.ok)await cache.put(request,response.clone());
      return response;
    }catch{
      const old=await cache.match(request,{ignoreSearch:true})||(isPage?await cache.match(local('./')):null);
      if(old&&isData){
        const headers=new Headers(old.headers);headers.set('X-Menu-Offline','1');
        return new Response(await old.arrayBuffer(),{status:200,headers});
      }
      return old||new Response('Risorsa non disponibile offline',{status:503});
    }
  })());
});
