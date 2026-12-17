const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright-core');
(async()=>{
 const base=process.env.SFINGE_PREVIEW||'http://127.0.0.1:8765/';
 const args=['--no-sandbox','--disable-dev-shm-usage'];
 if(process.platform==='darwin')args.push('--single-process','--no-zygote','--in-process-gpu');
 for(const name of ['Pixel 7','iPhone 13']){
  const browser=await chromium.launch({executablePath:process.env.SFINGE_CHROME||'/usr/bin/google-chrome',args});
  try{
   const ctx=await browser.newContext({...devices[name],serviceWorkers:'block'});
   const page=await ctx.newPage(),errors=[];
   page.setDefaultTimeout(4500);
   page.on('pageerror',e=>errors.push(String(e)));
   const code='a'.repeat(40),id='11111111-2222-4333-8444-555555555555';
   const fixture={id,stamps:10,threshold:10,minimum:500,prizes:['Panino kebab','Arrotolato kebab','Tacos L'],history:[]};
   let online=true,session=false;
   await ctx.route('**/api/card',async route=>{
     const {action,recovery}=route.request().postDataJSON();
     if(!online)return route.fulfill({status:503,json:null});
     if(action==='forget')session=false;
     if(action==='create'||action==='recover'&&recovery===code)session=true;
     if(action==='read'&&!session)return route.fulfill({status:401,body:'null'});
     return route.fulfill({json:action==='create'?{...fixture,recovery:code}:fixture});
   });
   await page.goto(base+'fedelta/');
   await page.locator('#create').click();
   await page.locator('#recovery').waitFor();
   assert.equal((await page.locator('#recovery').innerText()).replaceAll('-',''),code);
   await page.locator('#dismiss').click();
   await page.locator('#save').click();
   await page.getByText(/salvata per 180/).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const png=await page.locator('#qr').evaluate(c=>c.toDataURL().split(',')[1]);
   await page.evaluate(async()=>{
     const {cards}=await import('/admin/modules.mjs');
     const node=document.createElement('div');document.body.append(node);
     cards(node,async (rpc,args)=>{
       if(args.operation==='info')return {created:1,regular:1,awarded:10,redeemed:0};
       return {id:args.token,stamps:10,threshold:10,version:10,history:[],prizes:['Tacos L'],minimum:500};
     });
   });
   await page.locator('input[type=file]').setInputFiles({name:'qr.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
   await page.getByText('Saldo · 10 timbri · 1 premio').waitFor();
   assert.equal(await page.getByPlaceholder('Codice sotto il QR').inputValue(),id);
   page.on('dialog',d=>d.accept());
   await page.locator('#forget').click();
   await page.locator('#welcome summary').click();
   await page.locator('#code').fill(code);
   await page.locator('#recover').click();
   await page.locator('#card').waitFor();
   online=false;
   await page.locator('#refresh').click();
   await page.getByText(/Servizio non disponibile/).waitFor();

 await ctx.addInitScript(()=>{
   if(location.pathname!=='/admin/scanner/')return;
   Object.defineProperty(window,'opener',{value:{location:{pathname:'/admin/'},postMessage:msg=>window.scanned=msg.card}});
   window.close=()=>{};
   navigator.mediaDevices.getUserMedia=async ()=>{
     const {draw}=await import('/assets/js/qr.mjs');
     const c=document.createElement('canvas');
     const stream=()=>c.captureStream(10);
     await draw(c,'11111111-2222-4333-8444-555555555555');
     const live=stream();
     setInterval(()=>c.getContext('2d').drawImage(c,0,0),100);
     return live;
   };
 });
 await page.goto(base+'admin/scanner/');
 await page.waitForFunction(()=>window.scanned==='11111111-2222-4333-8444-555555555555',null,{timeout:5000});
   assert.deepEqual(errors,[]);
   console.log(name+' emulato in Chromium: creazione, QR da foto e video sintetico, salvataggio, recupero e indisponibilità.');
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
