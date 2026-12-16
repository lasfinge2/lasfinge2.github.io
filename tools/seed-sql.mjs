import {readFile,writeFile} from 'node:fs/promises';
import {validate} from '../assets/js/core.mjs';
const read=async n=>JSON.parse(await readFile(new URL('../data/'+n+'.json',import.meta.url),'utf8'));
const record=validate({menu:await read('menu'),settings:await read('settings'),hours:await read('opening-hours'),offers:await read('offers')});
const json=JSON.stringify(record);
const delimiter='$sfinge2_seed$';
if(json.includes(delimiter)||json.includes('$seed$'))throw new Error('Dati incompatibili con il delimitatore SQL.');
const sql=`-- Generato da tools/seed-sql.mjs sul catalogo v2, base 198dc29.
-- Questa migrazione iniziale lascia intatto un catalogo già inizializzato.
do $seed$
declare revision uuid;
begin
  perform 1 from catalog.live where singleton for update;
  if exists(select from catalog.live where singleton and revision_id is not null) then return; end if;
  revision:=catalog.insert_revision(${delimiter}${json}${delimiter}::jsonb,null,null,true);
  update catalog.live set revision_id=revision where singleton;
  insert into catalog.audit_log(action,revision_id) values('seed',revision);
end
$seed$;
`;
const target=process.argv[2]||'supabase/migrations/20261215234600_seed_initial_catalog.sql';
await writeFile(target,sql,{flag:'wx'});
console.log(target);
