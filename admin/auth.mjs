import {getBackend} from '../assets/js/backend.mjs';
import {byId} from '../assets/js/dom.mjs';
import {createClient} from './vendor.mjs';

export async function connect(onOpen,onClose){
  const login=byId('login'),mfa=byId('mfa'),status=byId('auth-status');
  const loginButton=login.querySelector('button'),mfaButton=mfa.querySelector('[type=submit]');
  let retryAfter=0;
  function limited(error){
    if(error.status===429)retryAfter=Date.now()+60000;
    if(Date.now()<=retryAfter){
      report('Troppi tentativi. Attendi un minuto prima di riprovare.');
      return true;
    }
    return false;
  }
  const config=await getBackend();
  if(!config)throw new Error('Il pannello richiede una connessione a Supabase.');
  const client=createClient(config.apiUrl,config.publishableKey,{
    auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false},
    global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}
  });
  let factorId,available=false;
  const report=message=>{status.textContent=message;};
  const unwrap=({data,error})=>{if(error)throw error;return data;};
  function reset(){
    available=false;factorId=null;login.reset();mfa.reset();
    login.hidden=false;mfa.hidden=true;byId('enroll').hidden=true;
    byId('mfa-key').textContent='';byId('mfa-qr').removeAttribute('src');byId('mfa-qr').hidden=true;
    onClose();
  }
  async function close(message=''){
    reset();report(message);
    try{await client.auth.signOut({scope:'local'});}catch{}
  }
  client.auth.onAuthStateChange(event=>{
    if(event==='SIGNED_OUT'&&(available||factorId)){reset();report('Sessione terminata. Accedi di nuovo.');}
  });
  const call=async(name,args)=>{
    try{return unwrap(await client.rpc(name,args));}
    catch(error){
      if(available&&(['42501','PGRST301','PGRST302','PGRST303','PGRST304'].includes(error.code)||error.status===401)){
        await close('Sessione scaduta o accesso revocato. Accedi di nuovo.');
      }
      throw error;
    }
  };
  login.onsubmit=async event=>{
    event.preventDefault();if(limited({}))return;loginButton.disabled=true;report('Verifica dell’account…');
    try{
      unwrap(await client.auth.signInWithPassword({email:byId('email').value.trim(),password:byId('password').value}));
      byId('password').value='';
      if(await call('admin_can_enroll')!==true)throw new Error('Accesso riservato.');
      const factors=unwrap(await client.auth.mfa.listFactors());
      factorId=factors.totp.find(f=>f.status==='verified')?.id;
      if(!factorId){
        for(const factor of factors.all.filter(f=>f.factor_type==='totp'&&f.status==='unverified')){
          unwrap(await client.auth.mfa.unenroll({factorId:factor.id}));
        }
        const enrolled=unwrap(await client.auth.mfa.enroll({factorType:'totp',friendlyName:'La Sfinge 2'}));
        factorId=enrolled.id;
        byId('mfa-key').textContent=enrolled.totp.secret;
        const qr=enrolled.totp.qr_code;
        if(typeof qr==='string'&&/^data:image\/svg\+xml;(?:utf-?8,|base64,)/.test(qr)){
          byId('mfa-qr').src=qr;byId('mfa-qr').hidden=false;
        }
        byId('enroll').hidden=false;
      }
      login.hidden=true;mfa.hidden=false;report('');byId('otp').focus();
    }catch(error){await close('Accesso non riuscito. Controlla i dati o riprova tra poco.');limited(error);}
    finally{loginButton.disabled=false;}
  };
  mfa.onsubmit=async event=>{
    event.preventDefault();if(limited({}))return;mfaButton.disabled=true;
    try{
      unwrap(await client.auth.mfa.challengeAndVerify({factorId,code:byId('otp').value}));
      const state=await call('admin_get_catalog');
      available=true;
      mfa.reset();byId('mfa-key').textContent='';byId('mfa-qr').removeAttribute('src');byId('enroll').hidden=true;
      report('');onOpen(state);
    }catch(error){if(!limited(error))report('Verifica non riuscita. Controlla il codice e riprova.');}
    finally{mfaButton.disabled=false;}
  };
  byId('cancel-mfa').onclick=()=>close();
  byId('logout').onclick=async()=>{
    loginButton.disabled=true;
    try{await close('Hai effettuato il logout.');}
    finally{location.reload();}
  };
  loginButton.disabled=false;
  return call;
}
