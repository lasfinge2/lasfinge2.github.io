import {cp,mkdir,readFile,readdir,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {backendConfig} from '../assets/js/backend.mjs';
import {imagePath,validate} from '../assets/js/core.mjs';

const root=new URL('../',import.meta.url);
const out=new URL('../dist/',import.meta.url);
const config=backendConfig({
  apiUrl:process.env.SFINGE_SUPABASE_URL||undefined,
  publishableKey:process.env.SFINGE_SUPABASE_PUBLISHABLE_KEY||undefined
});
const configText=JSON.stringify(config??{apiUrl:null,publishableKey:null});
const json=async name=>JSON.parse(await readFile(new URL('data/'+name+'.json',root),'utf8'));
const data=validate({menu:await json('menu'),offers:await json('offers'),settings:await json('settings'),hours:await json('opening-hours')});
const catalogImages=[...data.menu.categories,...data.menu.products,...data.offers].map(v=>v.image).filter(Boolean);
const images=[...new Set(['img/logo.webp','img/hero.webp','img/favicon.png','img/icon-192.png','img/icon-512.png','img/qr-whatsapp.png',...catalogImages])];
if(!images.every(imagePath))throw new Error('Percorso immagine non valido');
const variants=(await readdir(new URL('img/',root)))
  .filter(name=>/-(?:480|768)\.webp$/.test(name)&&images.includes('img/'+name.replace(/-\d+\.webp$/,'.webp')))
  .map(name=>'img/'+name);
const fonts=['montserrat-latin-400-normal.woff2','montserrat-latin-700-normal.woff2','montserrat-latin-800-normal.woff2'].map(n=>'fonts/'+n);
const files=['_routes.json','_headers','index.html','manifest.json','sw.js','robots.txt','sitemap.xml','.nojekyll',
  'assets/css/site.css','assets/js/core.mjs','assets/js/cart.mjs','assets/js/dom.mjs','assets/js/app.mjs','assets/js/backend.mjs','assets/js/metrics.mjs','fedelta/index.html','fedelta/card.css','fedelta/card.mjs','admin/scanner/index.html','admin/scanner/reader.mjs','admin/modules.mjs','assets/js/modules.mjs','admin/stats.mjs',
  'admin/index.html','admin/admin.css','admin/admin.mjs','admin/auth.mjs',
  'data/menu.json','data/settings.json','data/opening-hours.json',...images,...variants,...fonts];
try{await stat(out);throw new Error('La cartella dist esiste già. Rimuovi la copia generata prima di una nuova build.');}
catch(error){if(error.code!=='ENOENT')throw error;}
const revision=createHash('sha256');
for(const file of files)revision.update(await readFile(new URL(file,root)));
revision.update(configText+(process.env.SFINGE_METRICS||''));
for(const flag of ['SFINGE_CARD','SFINGE_ORDERS'])revision.update(process.env[flag]||'');
const stamp=revision.digest('hex').slice(0,14);
const escape=s=>s.replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[v]);
const canonical=new URL(process.env.SFINGE_SITE_URL||data.settings.canonical);
if(canonical.protocol!=='https:'||canonical.href!==canonical.origin+'/')throw Error('Serve un dominio HTTPS alla radice');
const image=new URL('img/hero.webp',canonical).href;
// Keep the entry points, their imports and the offline shell on one release.
const versionAssets=source=>source.replace(/\.(mjs|css)(?=['"])/g,'$&?v='+stamp);
await mkdir(out);
for(const file of files){
  const destination=new URL(file,out);
  await mkdir(new URL('./',destination),{recursive:true});
  if(file==='sw.js'){
    const source=await readFile(new URL(file,root),'utf8');
    await writeFile(destination,versionAssets(source).replace('lasfinge2-v2-branch-1','lasfinge2-v2-'+stamp));
  }else if(/\.(html|mjs)$/.test(file)||['robots.txt','sitemap.xml'].includes(file)){
    const source=await readFile(new URL(file,root),'utf8');
    const original='https://lasfinge2.github.io/';
    const content=source.replace(/https:\/\/lasfinge2\.github\.io\/(?:img\/hero\.webp)?/g,match=>escape(match===original?canonical.href:image));
    let rendered=config&&file.endsWith('.html')?content.replace("connect-src 'self';","connect-src 'self' "+config.apiUrl+";"):content;
    if(file==='index.html'&&process.env.SFINGE_METRICS==='true'){
      rendered=rendered.replace('</head>','<meta name="aggregate-metrics" content="enabled"></head>');
    }
    for(const kind of ['card','orders']){
      if(file==='index.html'&&process.env['SFINGE_'+kind.toUpperCase()]==='true'){
        rendered=rendered.replace('</head>','<meta name="sfinge-'+kind+'" content="enabled"></head>');
        if(kind==='card')rendered=rendered
          .replace('<button type="button" class="primary" data-open-cart>','<a class="pill" href="/fedelta/">Fedeltà</a><button type="button" class="primary" data-open-cart>')
          .replace('<p id="paper-loyalty">','<a class="pill" href="/fedelta/">Apri la tessera digitale</a><p id="paper-loyalty">')
          .replace('<dl id="totals"',`<fieldset><legend>Tessera fedeltà facoltativa</legend>
            <button type="button" id="use-card">Usa la mia tessera</button>
            <label>Codice sotto il QR <input name="loyalty" maxlength="36" autocomplete="off" placeholder="Solo il codice pubblico"></label>
            <p id="card-status" role="status">Il codice verrà incluso nel messaggio. Il timbro richiede la verifica del pagamento.</p>
            <a href="/fedelta/" target="_blank" rel="noopener">Crea o recupera la tessera</a></fieldset><dl id="totals"`);
        if(kind==='orders')rendered=rendered.replace('<div class="checkout-actions">','<p>Aprendo WhatsApp invii al negozio una richiesta con prodotti e totale da confermare. Invia anche il messaggio per completarla.</p><div class="checkout-actions">');
      }
    }
    await writeFile(destination,versionAssets(rendered));
  }else await cp(new URL(file,root),destination);
}
await writeFile(new URL('backend-config.json',out),configText+'\n');
await build({
  stdin:{contents:"export {createClient} from '@supabase/supabase-js';",resolveDir:fileURLToPath(root)},
  outfile:fileURLToPath(new URL('admin/vendor.mjs',out)),
  bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,legalComments:'inline'
});
for(const [file,source] of [
  ['assets/js/qr.mjs',"import QR from 'qrcode'; export const draw=(canvas,text)=>QR.toCanvas(canvas,text,{width:240,margin:4});"],
  ['admin/scan.mjs',"export {default as scan} from 'jsqr';"]
]){
  await build({stdin:{contents:source,resolveDir:fileURLToPath(root)},outfile:fileURLToPath(new URL(file,out)),
    bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,legalComments:'inline'});
  files.push(file);
}
files.push('backend-config.json','admin/vendor.mjs');
async function tree(dir,prefix=''){
  const paths=await readdir(dir,{withFileTypes:true});
  return (await Promise.all(paths.map(f=>f.isDirectory()?tree(new URL(f.name+'/',dir),prefix+f.name+'/'):[prefix+f.name]))).flat();
}
const built=await tree(out);
if(built.length!==files.length||built.some(f=>!files.includes(f)))throw new Error('Artefatto non conforme alla lista dei file pubblici');
for(const entry of ['index.html','admin/index.html','fedelta/index.html','admin/scanner/index.html']){
  const html=await readFile(new URL(entry,out),'utf8');
  for(const match of html.matchAll(/\b(?:src|href)="([^"]+)"/g)){
    const value=match[1];
    if(value.startsWith('#')||/^(https:|tel:)/.test(value))continue;
    const local=new URL(value,'https://build.invalid/'+entry).pathname.slice(1);
    if(!built.includes(!local||local.endsWith('/')?local+'index.html':local))throw new Error('Link locale mancante: '+value);
  }
}
console.log('Artefatto statico',stamp,'·',built.length,'file');
