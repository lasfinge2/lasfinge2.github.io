// Bundle the loyalty-only deployment for the Pages dashboard. Runtime secrets stay on Cloudflare.
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {backendConfig} from '../assets/js/backend.mjs';
const config=backendConfig(JSON.parse(await readFile('dist/backend-config.json','utf8')));
const page=await readFile('dist/index.html','utf8');
if(!config||!page.includes('name="sfinge-card"')||/name="(aggregate-metrics|sfinge-orders)"/.test(page)){
  throw Error('Serve una build con backend configurato e solo SFINGE_CARD=true.');
}
await build({stdin:{resolveDir:process.cwd(),contents:`
import {onRequest as card} from './functions/api/card.js';
import {onRequest as scan} from './functions/admin/scanner/index.js';
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 const config={SFINGE_CARD:'true',SFINGE_SUPABASE_URL:${JSON.stringify(config.apiUrl)},SFINGE_SUPABASE_PUBLISHABLE_KEY:${JSON.stringify(config.publishableKey)},EDGE_SECRET:env.EDGE_SECRET,ASSETS:env.ASSETS};
 if(path==='/api/card')return card({request,env:config});
 if(path==='/admin/scanner/')return scan({request,env:config});
 if(path.startsWith('/api/'))return new Response(null,{status:404});
 return env.ASSETS.fetch(request);
}}`},bundle:true,format:'esm',platform:'browser',outfile:'dist/_worker.js'});
