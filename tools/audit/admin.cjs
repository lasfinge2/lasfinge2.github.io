const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

(async()=>{
  const base=process.env.SFINGE_PREVIEW||'http://127.0.0.1:8765/';
  const args=['--no-sandbox','--disable-dev-shm-usage'];
  if(process.platform==='darwin')args.push('--single-process','--no-zygote','--in-process-gpu');
  const browser=await chromium.launch({executablePath:process.env.SFINGE_CHROME||'/usr/bin/google-chrome',headless:true,args});
  try{
    const ctx=await browser.newContext({viewport:{width:360,height:800}});
    const page=await ctx.newPage();
    page.setDefaultTimeout(7000);
    page.on('dialog',dialog=>dialog.accept());
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    const fromBackup=name=>JSON.parse(readFileSync(join(__dirname,'../../data',name+'.json')));
    const initial={menu:fromBackup('menu'),offers:fromBackup('offers'),settings:fromBackup('settings'),hours:fromBackup('opening-hours')};
    let state={published:'initial',base:'initial',draft:null,data:initial};
    let allow=false,networkError=false,expired=false,enrolled=false;
    const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',
      email:'admin@example.invalid',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
    const factor={id:'test-factor',status:'verified',factor_type:'totp'};
    const exp=Math.floor(Date.now()/1000)+3600;
    const session=aal=>{
      const encoded=object=>Buffer.from(JSON.stringify(object)).toString('base64url');
      return {access_token:[encoded({alg:'HS256'}),encoded({sub:user.id,exp,aal}),'c2ltdWxhdGVk'].join('.'),
        refresh_token:'local-fixture-refresh',expires_in:3600,token_type:'bearer',user};
    };
    await ctx.route('**/backend-config.json',route=>route.fulfill({json:{
      apiUrl:new URL(base).origin,publishableKey:'sb_publishable_local_test_fixture_only'
    }}));
    await ctx.route('**/auth/v1/**',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.endsWith('/token'))return route.fulfill({json:session('aal1')});
      if(path.endsWith('/user'))return route.fulfill({json:{...user,factors:enrolled?[factor]:[]}});
      if(path.endsWith('/factors'))return route.fulfill({json:{
        id:factor.id,type:'totp',totp:{secret:'LOCALTESTKEY',qr_code:'%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E'}
      }});
      if(path.endsWith('/challenge'))return route.fulfill({json:{id:'local-challenge'}});
      if(path.endsWith('/verify')){enrolled=true;return route.fulfill({json:session('aal2')});}
      if(path.endsWith('/logout'))return route.fulfill({status:204});
      return route.fulfill({status:404,json:{message:'Endpoint di prova non previsto'}});
    });
    await ctx.route('**/rest/v1/rpc/**',route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.endsWith('/admin_can_enroll'))return route.fulfill({json:allow});
      assert.equal(route.request().headers().authorization,'Bearer '+session('aal2').access_token);
      if(path.endsWith('/admin_get_catalog'))return route.fulfill({json:state});
      if(path.endsWith('/admin_orders'))return route.fulfill({json:{confirmed:0,rows:[{id:'test-1',total:500,items:['P1 · 1 × Pizza'],mode:'Ritiro',status:'In attesa',created_at:new Date().toISOString()}]}});
      if(path.endsWith('/admin_card'))return route.fulfill({json:{threshold:10,owner:true,minimum:500,prizes:['Tacos L'],created:0,regular:0,awarded:0,redeemed:0}});
      if(path.endsWith('/admin_metrics'))return route.fulfill({json:{enabled:true,rows:[{event:'visit',hour:'2026-12-16 13',target:'',hits:1}]}});
      if(path.endsWith('/admin_history'))return route.fulfill({json:[
        {action:'publish',actor:user.id,at:'2026-01-01T19:00:00Z',revision_id:state.published}
      ]});
      if(path.endsWith('/admin_save_catalog')){
        if(expired)return route.fulfill({status:401,json:{code:'PGRST301',message:'Expired'}});
        if(networkError)return route.fulfill({status:503,json:{message:'Down'}});
        const input=route.request().postDataJSON();
        assert.equal(input.expected_head,state.base);
        assert.equal(input.expected_draft,state.draft);
        assert.equal(input.payload.menu.products[0].priceCents,650);
        state=input.publish?{published:'new',base:'new',draft:null,data:input.payload}:
          {...state,draft:'saved-draft',data:input.payload};
        return route.fulfill({json:state});
      }
      return route.fulfill({status:404,json:{message:'RPC di prova non prevista'}});
    });
    // These are fictional browser fixtures. The database test separately checks grants and AAL.
    async function login(){
      await page.getByLabel('Email dell’account').fill(user.email);
      await page.getByLabel('Password',{exact:true}).fill('mock-password');
      await page.getByRole('button',{name:'Accedi',exact:true}).click();
    }
    await page.goto(new URL('admin/',base).href);
    await login();
    await page.getByText('Accesso non riuscito.',{exact:false}).waitFor();
    assert.equal(await page.locator('#admin').isVisible(),false);
    allow=true;
    await login();
    await page.getByRole('heading',{name:'Verifica in due passaggi'}).waitFor();
    assert.equal(await page.locator('#admin').isVisible(),false);
    assert.equal(await page.locator('#mfa-key').textContent(),'LOCALTESTKEY');
    await page.getByLabel('Codice dall’app').fill('123456');
    await page.getByRole('button',{name:'Verifica',exact:true}).click();
    await page.getByRole('heading',{name:'Dashboard'}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===document.documentElement.clientWidth),true);
    for(const [name,expected] of [['Ordini','P1 · 1 × Pizza'],['Tessere','Nuova tessera'],['Statistiche','Visite per giorno']]){
      await page.getByRole('button',{name,exact:true}).click();
      await page.getByText(expected,{exact:true}).waitFor({timeout:4000});
    }
    await page.getByRole('button',{name:'Calendario',exact:true}).click();
    assert.ok(await page.locator('.calendar .card').count()>=28);
    await page.getByRole('button',{name:'Prezzi e disponibilità',exact:true}).click();
    await page.getByLabel('Filtra prodotti').fill('Margherita');
    assert.ok(await page.locator('.quick-row:visible').count()>=1);
    await page.getByRole('button',{name:'Prodotti',exact:true}).click();
    await page.getByLabel('Prezzo in euro (vuoto se da confermare)',{exact:true}).fill('6,50');
    await page.getByRole('button',{name:'Salva bozza',exact:true}).click();
    await page.getByText('Bozza salvata.',{exact:true}).waitFor();
    assert.equal(state.published,'initial');
    networkError=true;
    await page.getByRole('button',{name:'Salva e pubblica'}).click();
    await page.getByText('Operazione non confermata dal server.',{exact:false}).waitFor();
    assert.equal(state.published,'initial');
    networkError=false;
    await page.getByRole('button',{name:'Salva e pubblica'}).click();
    await page.getByText('Catalogo pubblicato.',{exact:true}).waitFor();
    assert.equal(state.published,'new');
    await page.getByRole('button',{name:'Storico',exact:true}).click();
    await page.getByRole('heading',{name:'Pubblicazione',exact:true}).waitFor();
    await page.getByRole('button',{name:'Prodotti',exact:true}).click();
    await page.getByRole('button',{name:'Applica modifiche alla scheda'}).click();
    await page.getByRole('button',{name:'Dashboard',exact:true}).click();
    await page.getByRole('button',{name:'Modifica orari'}).click();
    const monday=page.getByRole('group',{name:'Lunedì'});
    assert.equal(await monday.getByLabel('Chiusura').last().inputValue(),'23:00');
    await monday.getByLabel('Apertura').first().fill('11:15');
    await page.getByRole('group',{name:'Martedì'}).getByLabel('Chiuso').check();
    await page.getByRole('button',{name:'Aggiungi data'}).click();
    await page.getByLabel('Data',{exact:true}).fill('2030-12-25');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===document.documentElement.clientWidth),true);
    await page.getByRole('button',{name:'Salva e pubblica tutte le modifiche'}).click();
    await page.getByText('Catalogo pubblicato.',{exact:true}).waitFor();
    assert.deepEqual(state.data.hours.week[1],[['11:15','15:00'],['17:00','23:00']]);
    assert.deepEqual(state.data.hours.week[2],[]);
    assert.deepEqual(state.data.hours.exceptions['2030-12-25'],[]);
    await page.getByRole('group',{name:'Martedì'}).getByLabel('Chiuso').uncheck();
    await page.getByRole('group',{name:'Martedì'}).getByLabel('Apertura').fill('12:15');
    await page.getByRole('group',{name:'Martedì'}).getByLabel('Chiusura').fill('15:00');
    expired=true;
    await page.getByRole('button',{name:'Salva bozza',exact:true}).click();
    await page.getByText('Sessione scaduta',{exact:false}).waitFor();
    await page.reload();
    await page.getByRole('heading',{name:'Accedi',exact:true}).waitFor();
    assert.equal(await page.locator('#admin').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Pannello mobile: accesso riservato, iscrizione TOTP simulata, bozza, errore di rete, pubblicazione, storico e scadenza verificati.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
