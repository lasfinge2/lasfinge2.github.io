begin;
alter table catalog.module_config
 add column minimum_cents integer not null default 500 check(minimum_cents between 0 and 100000),
 add column prizes text[] not null default array['Panino kebab','Arrotolato kebab','Tacos L'] check(cardinality(prizes) between 1 and 20);
-- A null threshold remains the module kill switch. Activation sets it to 10.
alter table catalog.cards add column recovery bytea unique check(octet_length(recovery)=32),
 add column version integer not null default 0;
alter table catalog.orders add column card_id uuid references catalog.cards(id),
 add column goods integer check(goods between 0 and total);
alter table catalog.module_log alter column actor drop not null,
 add column amount integer check(amount>=0), add column reward text,
 add column reversal bigint unique references catalog.module_log(seq),
 add column reason text, add column rules jsonb;
create index card_movements on catalog.module_log(subject,seq desc);
create index program_actions on catalog.module_log(action,occurred);

-- Retire the UUID-only read and old write signatures.
alter function public.module_request(text,text,text,uuid) set schema catalog;
revoke all on function catalog.module_request(text,text,text,uuid) from public,anon,authenticated;
create function public.module_request(secret text,source_hash text,kind text,token uuid)
returns jsonb language sql security definer set search_path='' as $$
 select case when kind='orders' then catalog.module_request(secret,source_hash,kind,token) end
$$;
revoke all on function public.module_request(text,text,text,uuid) from public,authenticated;
grant execute on function public.module_request(text,text,text,uuid) to anon;

alter function public.register_order(text,uuid,uuid,jsonb,int,text,timestamptz) set schema catalog;
revoke all on function catalog.register_order(text,uuid,uuid,jsonb,int,text,timestamptz) from public,anon,authenticated;
create function public.register_order(secret text,token uuid,revision uuid,lines jsonb,amount int,fulfillment text,
 priced_at timestamptz, merchandise int default null, loyalty uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform catalog.register_order(secret,token,revision,lines,amount,fulfillment,priced_at);
 if loyalty is not null and (select reward_threshold is null from catalog.module_config) then raise exception 'Programma sospeso'; end if;
 update catalog.orders set goods=merchandise,card_id=loyalty where id=token and
   (goods is null or (goods=merchandise and card_id is not distinct from loyalty));
 if not found then raise exception 'Ordine differente'; end if;
 return token;
end $$;
revoke all on function public.register_order(text,uuid,uuid,jsonb,int,text,timestamptz,int,uuid) from public,authenticated;
grant execute on function public.register_order(text,uuid,uuid,jsonb,int,text,timestamptz,int,uuid) to anon;

create function catalog.card_view(target uuid,staff boolean,prior bigint default null) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('minimum',m.minimum_cents,'threshold',m.reward_threshold,'prizes',m.prizes,
 'id',c.id,'stamps',c.stamps,'version',c.version,'history',coalesce((
 select jsonb_agg(entry order by seq desc) from (
 select l.seq,jsonb_build_object('seq',l.seq,'occurred',l.occurred,'action',l.action,'delta',l.delta,'reward',l.reward)
 ||case when staff then jsonb_build_object('receipt',l.receipt,'amount',l.amount,'reason',l.reason,'actor',l.actor,
 'reversed',exists(select from catalog.module_log x where x.reversal=l.seq)) else '{}'::jsonb end entry
 from catalog.module_log l where l.subject=c.id and (prior is null or l.seq<prior)
 order by l.seq desc limit 30) h),'[]'::jsonb))
 from catalog.module_config m left join catalog.cards c on c.id=target
$$;
revoke all on function catalog.card_view(uuid,boolean,bigint) from public,anon,authenticated;

create function public.loyalty_access(secret text, source_hash text, operation text, digest_hex text, prior bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=date_trunc('hour',now()); allowed int; target uuid; digest_value bytea;
begin
 perform catalog.require_edge(secret);
 if (select reward_threshold is null from catalog.module_config) then return null; end if;
 if operation is null or operation not in ('create','read','rules') or source_hash is null or source_hash !~ '^[a-f0-9]{64}$'
 then raise exception 'Formato non valido'; end if;
 insert into catalog.budgets values(stamp,operation||source_hash,1)
 on conflict on constraint budgets_pkey do update set hits=catalog.budgets.hits+1
 where catalog.budgets.hits < (case when operation='create' then 4 else 60 end) returning hits into allowed;
 delete from catalog.budgets where bucket<stamp;
 if allowed is null then return '{"limited":true}'::jsonb; end if;
 if operation='rules' then return catalog.card_view(null,false); end if;
 if digest_hex is null or digest_hex !~ '^[a-f0-9]{64}$' then return null; end if;
 digest_value:=decode(digest_hex,'hex');
 if operation='create' then
   insert into catalog.budgets values(stamp,'all-issues',1)
   on conflict on constraint budgets_pkey do update set hits=catalog.budgets.hits+1
   where catalog.budgets.hits<100 returning hits into allowed;
   if allowed is null then return '{"limited":true}'::jsonb; end if;
   insert into catalog.cards(recovery) values(digest_value) returning id into target;
   insert into catalog.module_log(subject,action) values(target,'issue');
 else
   select id into target from catalog.cards where recovery=digest_value;
   if target is null then return null; end if;
 end if;
 return catalog.card_view(target,false,prior);
end $$;
revoke all on function public.loyalty_access(text,text,text,text,bigint) from public,authenticated;
grant execute on function public.loyalty_access(text,text,text,text,bigint) to anon;

drop function public.admin_card(text,uuid,text);
create function public.admin_card(operation text,token uuid default null,purchase text default null,
 amount_cents int default null,paid boolean default false,prize text default null,expected int default null,
 undo bigint default null,note text default null,conditions jsonb default null,prior bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare owner_ok boolean; cfg catalog.module_config%rowtype; movement catalog.module_log%rowtype;
 sale catalog.orders%rowtype; change int:=0; ref text; labels text[]; current_version int;
begin
 perform catalog.require_admin();
 select role='owner' into owner_ok from catalog.admin_profiles where user_id=auth.uid() and (role='owner' or manage_cards);
 if not found then raise exception 'Accesso riservato' using errcode='42501'; end if;
 if operation='configure' then
   if not owner_ok then raise exception 'Solo titolare' using errcode='42501'; end if;
   select array_agg(trim(value)) into labels from jsonb_array_elements_text(conditions->'prizes');
   if labels is null or cardinality(labels)<>(select count(distinct lower(v)) from unnest(labels) v)
    or exists(select from unnest(labels) v where length(v) not between 1 and 70)
    or conditions->>'threshold' is null then raise exception 'Condizioni non valide'; end if;
   update catalog.module_config set minimum_cents=(conditions->>'minimum')::int,
     reward_threshold=(conditions->>'threshold')::int,prizes=labels where reward_threshold is not null;
   if not found then raise exception 'Programma disattivato'; end if;
   insert into catalog.module_log(actor,subject,action,rules) values(auth.uid(),auth.uid(),'configure',conditions);
 end if;
 select * into cfg from catalog.module_config for share;
 if cfg.reward_threshold is null then return null; end if;
 if operation in ('info','configure') then
   return catalog.card_view(null,true)||jsonb_build_object('owner',owner_ok,
     'created',(select count(*) from catalog.cards),
     'awarded',(select count(*) from catalog.module_log l where action='stamp' and not exists(select from catalog.module_log r where r.reversal=l.seq)),
     'redeemed',(select count(*) from catalog.module_log l where action='redeem' and not exists(select from catalog.module_log r where r.reversal=l.seq)),
     'regular',(select count(*) from (select subject from catalog.module_log l where action='stamp' and occurred>=now()-interval '30 days'
       and not exists(select from catalog.module_log r where r.reversal=l.seq) group by subject having count(*)>=2) s));
 end if;
 select version into strict current_version from catalog.cards where id=token for update;
 if operation='lookup' then return catalog.card_view(token,true,prior)||jsonb_build_object('owner',owner_ok); end if;
 if expected is distinct from current_version then raise exception 'Aggiorna il saldo'; end if;
 if operation in ('stamp','redeem') then
   ref:=upper(trim(purchase));
   if ref is null or ref !~ '^[A-Z0-9-]{4,48}$' then raise exception 'Riferimento non valido'; end if;
   if ref ~ '^[A-F0-9]{8}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{12}$' then
     select * into sale from catalog.orders where id=ref::uuid for update;
     if not found or sale.status<>'Completato' or (sale.card_id is not null and sale.card_id<>token)
       or (operation='stamp' and sale.goods is distinct from amount_cents)
     then raise exception 'Verifica ordine, tessera e totale'; end if;
   end if;
   ref:=operation||':'||ref;
   if operation='stamp' then
     if paid is not true or amount_cents is null or amount_cents<=cfg.minimum_cents or amount_cents>1000000
     then raise exception 'Pagamento non idoneo'; end if;
     change:=1;
   else
     if prize is null or not (prize=any(cfg.prizes)) then raise exception 'Premio non disponibile'; end if;
     change:=-cfg.reward_threshold;
   end if;
 elsif operation='reverse' then
   if not owner_ok or coalesce(length(trim(note)),0) not between 4 and 140 then raise exception 'Motivo richiesto'; end if;
   select * into strict movement from catalog.module_log where seq=undo and subject=token and action in ('stamp','redeem');
   change:=-movement.delta;
 else raise exception 'Operazione non valida'; end if;
 update catalog.cards set stamps=stamps+change,version=version+1,updated_at=now() where id=token and stamps+change>=0;
 if not found then raise exception 'Saldo insufficiente'; end if;
 insert into catalog.module_log(actor,subject,action,receipt,delta,amount,reward,reversal,reason)
 values(auth.uid(),token,operation,ref,change,case when operation='stamp' then amount_cents end,
 case when operation='redeem' then prize end,case when operation='reverse' then undo end,case when operation='reverse' then note end);
 return catalog.card_view(token,true)||jsonb_build_object('owner',owner_ok);
end $$;
revoke all on function public.admin_card(text,uuid,text,int,boolean,text,int,bigint,text,jsonb,bigint) from public,anon;
grant execute on function public.admin_card(text,uuid,text,int,boolean,text,int,bigint,text,jsonb,bigint) to authenticated;
commit;
