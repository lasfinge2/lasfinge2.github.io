import {validate,prepareMenu} from './core.mjs';

export function backendConfig(value, localOrigin=''){
  const url=value?.apiUrl;
  const key=value?.publishableKey;
  if(url==null&&key==null)return null;
  const allowed=typeof url==='string'&&(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||
    (url===localOrigin&&/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(url)));
  if(!allowed||typeof key!=='string'||!/^sb_publishable_[a-zA-Z0-9_-]{20,}$/.test(key)){
    throw new Error('Configurazione Supabase non valida.');
  }
  return {apiUrl:url,publishableKey:key};
}

let config;
export async function getBackend(){
  if(!config){
    config=(async()=>{
      const response=await fetch(new URL('../../backend-config.json',import.meta.url),{
        cache:'no-store',signal:AbortSignal.timeout(3500)
      });
      if(!response.ok)throw new Error('Configurazione indisponibile.');
      return backendConfig(await response.json(),location.origin);
    })().catch(error=>{config=null;throw error;});
  }
  return config;
}

export async function publicCatalog(){
  const connection=await getBackend();
  if(!connection)throw new Error('Database indisponibile.');
  const response=await fetch(connection.apiUrl+'/rest/v1/rpc/get_public_catalog',{
    method:'POST',headers:{apikey:connection.publishableKey,'Content-Type':'application/json'},
    body:'{}',cache:'no-store',signal:AbortSignal.timeout(4500)
  });
  if(!response.ok)throw new Error('Database indisponibile.');
  const value=await response.json();
  if(typeof value?.revision!=='string'||!Number.isFinite(Date.parse(value.asOf))){
    throw new Error('Revisione del menù non valida.');
  }
  return {...prepareMenu(validate(value)),receivedAt:performance.now(),offline:false};
}
