import {execFileSync} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
const tracked=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{encoding:'utf8'}).trim().split('\n');
const candidates=tracked.filter(f=>!f.includes('/')||/^(?:assets|data|tools|tests|\.github)\//.test(f));
const suspect=[/gh[pousr]_[A-Za-z0-9_]{25,}/,/github_pat_[A-Za-z0-9_]{30,}/,/AKIA[A-Z0-9]{16}/,/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/];
for(const file of new Set(candidates)){
  if(!/\.(?:html|css|[cm]?js|json|ya?ml|md)$/.test(file))continue;
  let source;
  try{source=await readFile(file,'utf8');}catch(error){if(error.code==='ENOENT')continue;throw error;}
  if(suspect.some(r=>r.test(source)))throw new Error('Possibile credenziale in '+file);
  if(/\.(?:[cm]?js)$/.test(file))execFileSync(process.execPath,['--check',file]);
  if(/\.json$/.test(file))JSON.parse(source);
  if(/^assets\/js\//.test(file)&&/\b(?:eval\s*\(|new Function\b|\.innerHTML\s*=)/.test(source))throw new Error('API dinamica vietata: '+file);
}
const html=await readFile('index.html','utf8');
if(/<(?:script(?![^>]*\bsrc=)|style)\b|\son[a-z]+=["']/i.test(html))throw new Error('Script, stile o eventi inline in index.html');
if((await readdir('.')).some(f=>/^admin/i.test(f)))throw new Error('Pannello locale nel repository pubblico');
console.log('Sintassi JavaScript, JSON, CSP e controllo credenziali completati.');
