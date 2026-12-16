begin;
alter table catalog.admin_profiles add column manage_orders boolean not null default false,
 add column manage_cards boolean not null default false;
create table catalog.orders(
 id uuid primary key, created_at timestamptz not null default now(),
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 50 and octet_length(items::text)<=32000),
 total integer not null check(total between 0 and 1000000),
 mode text not null check(mode in ('Ritiro','Consegna')),
 status text not null default 'In attesa' check(status in ('In attesa','Confermato','In preparazione','Pronto','In consegna','Completato','Annullato'))
);
create index orders_time on catalog.orders(created_at);
create table catalog.cards(
 id uuid primary key default gen_random_uuid(), stamps integer not null default 0 check(stamps>=0),
 updated_at timestamptz not null default now()
);
create table catalog.module_log(
 seq bigint generated always as identity primary key, occurred timestamptz not null default now(),
 actor uuid not null, subject uuid not null, action text not null, receipt text unique, delta int not null default 0
);
create trigger immutable before update or delete or truncate on catalog.module_log
 for each statement execute function catalog.immutable_log();
alter table catalog.orders enable row level security;
alter table catalog.cards enable row level security;
alter table catalog.module_log enable row level security;
revoke all on catalog.orders,catalog.cards,catalog.module_log from public,anon,authenticated;

create function public.module_request(secret text, source_hash text, kind text, token uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare stamp timestamptz:=date_trunc('hour',now()); allowed integer; threshold int;
begin
 perform catalog.require_edge(secret);
 select reward_threshold into threshold from catalog.module_config;
 if source_hash is null or source_hash !~ '^[a-f0-9]{64}$' or token is null or
    not coalesce((kind='orders' and (select orders from catalog.module_config)) or
    (kind='card' and threshold is not null),false) then raise exception 'Modulo non disponibile'; end if;
 insert into catalog.budgets values(stamp,kind||source_hash,1)
 on conflict on constraint budgets_pkey do update set hits=catalog.budgets.hits+1
 where catalog.budgets.hits < (case when kind='card' then 60 else 20 end) returning hits into allowed;
 delete from catalog.budgets where bucket<stamp;
 if allowed is null then return null; end if;
 if kind='card' then
   return (select jsonb_build_object('stamps',stamps,'threshold',threshold) from catalog.cards where id=token);
 end if;
 return public.get_public_catalog();
end $$;

create function public.register_order(secret text, token uuid, revision uuid, lines jsonb, amount int, fulfillment text, priced_at timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
 perform catalog.require_edge(secret);
 if not coalesce((select orders from catalog.module_config),false) or
    not exists(select from catalog.live where revision_id=revision for share) or
    priced_at is null or priced_at<now()-interval '10 seconds' or
    date_trunc('minute',priced_at)<>date_trunc('minute',now()) or
    exists(select from jsonb_array_elements(lines) x where jsonb_typeof(x)<>'string' or length(x::text)>1500)
    then raise exception 'Richiesta non valida'; end if;
 delete from catalog.orders where created_at<now()-interval '30 days';
 insert into catalog.orders(id,items,total,mode) values(token,lines,amount,fulfillment)
 on conflict(id) do nothing returning id into saved;
 if saved is null and not exists(select from catalog.orders where id=token and items=lines and total=amount and mode=fulfillment and status='In attesa')
 then raise exception 'Riferimento già utilizzato'; end if;
 return token;
end $$;

create function public.admin_orders(target uuid default null, previous text default null, state text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform catalog.require_admin();
 if not exists(select from catalog.admin_profiles where user_id=auth.uid() and (role='owner' or manage_orders)) then
   raise exception 'Autorizzazione richiesta' using errcode='42501';
 end if;
 if not coalesce((select orders from catalog.module_config),false) then return null; end if;
 if target is not null then
   update catalog.orders set status=state where id=target and status=previous and (
    (state='Annullato' and status not in ('Annullato','Completato')) or
    state=case status when 'In attesa' then 'Confermato' when 'Confermato' then 'In preparazione'
      when 'In preparazione' then 'Pronto' when 'Pronto' then
      case mode when 'Ritiro' then 'Completato' else 'In consegna' end when 'In consegna' then 'Completato' end);
   if not found then raise exception 'Stato non valido o modificato'; end if;
   insert into catalog.module_log(actor,subject,action) values(auth.uid(),target,state);
 end if;
 return jsonb_build_object('confirmed',(select count(*) from catalog.orders where created_at>=now()-interval '30 days'
    and status not in ('Annullato','In attesa')),
   'rows',coalesce((select jsonb_agg(to_jsonb(o)) from
    (select * from catalog.orders where created_at>=now()-interval '30 days'
     order by (status in ('Annullato','Completato')),created_at desc limit 200) o),'[]'::jsonb));
end $$;

create function public.admin_card(operation text, token uuid default null, purchase text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare threshold int; change int:=0; ref text; balance int;
begin
 perform catalog.require_admin();
 if not exists(select from catalog.admin_profiles where user_id=auth.uid() and (role='owner' or manage_cards)) then
   raise exception 'Autorizzazione richiesta' using errcode='42501';
 end if;
 select reward_threshold into threshold from catalog.module_config for share;
 if threshold is null then return null; end if;
 if operation='info' then return jsonb_build_object('threshold',threshold); end if;
 if operation='issue' then
   insert into catalog.cards default values returning id into token;
 elsif operation in ('stamp','redeem') then
   if purchase is null or upper(trim(purchase)) !~ '^[A-Z0-9-]{4,48}$' then raise exception 'Riferimento non valido'; end if;
   ref:=operation||':'||upper(trim(purchase));
   change:=case when operation='stamp' then 1 else -threshold end;
   update catalog.cards set stamps=stamps+change,updated_at=now() where id=token and stamps+change>=0;
   if not found then raise exception 'Saldo insufficiente o tessera non valida'; end if;
 elsif operation is distinct from 'lookup' then raise exception 'Operazione non valida'; end if;
 select stamps into strict balance from catalog.cards where id=token;
 if operation<>'lookup' then
   insert into catalog.module_log(actor,subject,action,receipt,delta) values(auth.uid(),token,operation,ref,change);
 end if;
 return jsonb_build_object('id',token,'stamps',balance,'threshold',threshold,'history',
   (select jsonb_agg(to_jsonb(h)) from (select occurred,action,delta from catalog.module_log
     where subject=token order by seq desc limit 20) h));
end $$;
revoke all on function public.module_request(text,text,text,uuid),public.register_order(text,uuid,uuid,jsonb,int,text,timestamptz),
 public.admin_orders(uuid,text,text),public.admin_card(text,uuid,text) from public,anon,authenticated;
grant execute on function public.module_request(text,text,text,uuid),public.register_order(text,uuid,uuid,jsonb,int,text,timestamptz) to anon;
grant execute on function public.admin_orders(uuid,text,text),public.admin_card(text,uuid,text) to authenticated;
commit;
