begin;
create table catalog.module_config(
  singleton boolean primary key default true check(singleton),
  edge_hash bytea check(octet_length(edge_hash)=32),
  metrics boolean not null default false,
  orders boolean not null default false,
  reward_threshold integer check(reward_threshold between 1 and 1000)
);
insert into catalog.module_config(singleton) values(true);
create table catalog.metrics(
  bucket timestamptz not null,
  event text not null,
  target text not null,
  hits integer not null check(hits>0),
  primary key(bucket,event,target)
);
create table catalog.budgets(
  bucket timestamptz not null,
  source_hash text not null,
  hits integer not null,
  primary key(bucket,source_hash)
);
alter table catalog.module_config enable row level security;
alter table catalog.metrics enable row level security;
alter table catalog.budgets enable row level security;
revoke all on catalog.module_config,catalog.metrics,catalog.budgets from public,anon,authenticated;

create function catalog.require_edge(secret text) returns void language plpgsql set search_path='' as $$
begin
  if length(secret)<32 or not exists(select from catalog.module_config where edge_hash=sha256(convert_to(secret,'UTF8'))) then
    raise exception 'Canale non autorizzato' using errcode='42501';
  end if;
end $$;

create function public.collect_metrics(secret text, source_hash text, events jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  stamp timestamptz:=date_trunc('hour',now());
  item jsonb;
  kind text;
  entity text;
  head uuid;
  allowed integer;
begin
  perform catalog.require_edge(secret);
  if not (select metrics from catalog.module_config) then return; end if;
  if not catalog.array_field(events,20) or jsonb_array_length(events)<1
     or source_hash is null or source_hash !~ '^[a-f0-9]{64}$' then raise exception 'Formato non valido'; end if;
  insert into catalog.budgets values(stamp,source_hash,jsonb_array_length(events))
    on conflict on constraint budgets_pkey do update set hits=catalog.budgets.hits+excluded.hits
    where catalog.budgets.hits+excluded.hits<=360 returning hits into allowed;
  if allowed is null then return; end if;
  select revision_id into head from catalog.live;
  for item in select value from jsonb_array_elements(events) order by value->>'kind',value->>'id' loop
    kind:=item->>'kind';
    entity:=coalesce(item->>'id','');
    if kind in ('view','add') then
      if not exists(select from catalog.products where revision_id=head and id=entity) then continue; end if;
    elsif kind='offer' then
      if not exists(select from catalog.offers where revision_id=head and id=entity and active and not archived
        and catalog.is_live_offer(data,now() at time zone 'Europe/Rome')) then continue; end if;
    elsif kind is null or kind not in ('visit','cart','whatsapp','phone','map','js_error') or entity<>'' then
      continue;
    end if;
    insert into catalog.metrics values(stamp,kind,entity,1)
      on conflict on constraint metrics_pkey do update set hits=catalog.metrics.hits+1;
  end loop;
  delete from catalog.budgets where bucket<stamp;
  delete from catalog.metrics where bucket<stamp-interval '90 days';
end $$;

create function public.admin_metrics() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform catalog.require_admin();
  return jsonb_build_object('enabled',(select metrics from catalog.module_config),
    'rows',coalesce((select jsonb_agg(to_jsonb(t)) from (
      select to_char(bucket at time zone 'Europe/Rome','YYYY-MM-DD HH24') as hour,event,target,hits
      from catalog.metrics where bucket>=now()-interval '30 days' order by bucket
    ) t),'[]'::jsonb));
end $$;
revoke all on function catalog.require_edge(text),public.collect_metrics(text,text,jsonb),public.admin_metrics() from public,anon,authenticated;
grant execute on function public.collect_metrics(text,text,jsonb) to anon;
grant execute on function public.admin_metrics() to authenticated;
commit;
