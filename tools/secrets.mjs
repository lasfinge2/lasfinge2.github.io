import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
const rules=[
  /sb_secret_[a-zA-Z0-9_-]{20,}/,/gh[pousr]_[A-Za-z0-9_]{25,}/,/github_pat_[A-Za-z0-9_]{30,}/,
  /AKIA[A-Z0-9]{16}/,/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /postgres(?:ql)?:\/\/[^\s:/]+:[^\s@]+@/i,/sbp_[a-f0-9]{40}/i
];
function scan(text,path){
  const privileged=[...text.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)].some(match=>
    Buffer.from(match[1],'base64url').toString().includes('service_role'));
  if(privileged||rules.some(pattern=>pattern.test(text)))throw Error('Verificare e ruotare la credenziale in '+path);
}
if(process.argv.includes('--history')){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:128*1024*1024});
  const changes=git('log','--all','--no-ext-diff','-p','--format=%B','--no-color');
  scan(changes,'cronologia Git disponibile');
}
for(const file of readdirSync('dist',{recursive:true,withFileTypes:true})){
  if(!file.isFile())continue;
  if(/backup|\.sql$|\.env|\.pem$|\.key$|\.zip$/i.test(file.name))throw Error('File privato in dist');
  scan(readFileSync(file.parentPath+'/'+file.name,'utf8'),file.name);
}
console.log('Controllo credenziali completato senza corrispondenze.');
