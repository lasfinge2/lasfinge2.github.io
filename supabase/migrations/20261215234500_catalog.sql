begin;
create schema catalog;
revoke all on schema catalog from public, anon, authenticated;
alter default privileges in schema catalog revoke execute on functions from public;

create table catalog.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','editor')),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table catalog.revisions (
  id uuid primary key default gen_random_uuid(),
  base_id uuid references catalog.revisions(id),
  owner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check (published_at is null or published_at >= created_at)
);
create index catalog_revisions_published on catalog.revisions(published_at desc) where published_at is not null;
create table catalog.live (
  singleton boolean primary key default true check(singleton),
  revision_id uuid references catalog.revisions(id)
);
insert into catalog.live values (true,null);
create table catalog.drafts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision_id uuid not null unique references catalog.revisions(id)
);
create table catalog.categories (
  revision_id uuid not null references catalog.revisions(id) on delete cascade,
  id text not null check(id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  position integer not null check(position > 0),
  data jsonb not null check(jsonb_typeof(data)='object'),
  primary key(revision_id,id), unique(revision_id,position)
);
create table catalog.products (
  revision_id uuid not null references catalog.revisions(id) on delete cascade,
  id text not null check(id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  category_id text not null,
  position integer not null check(position > 0),
  price_cents integer check(price_cents between 0 and 500000),
  available boolean not null,
  data jsonb not null check(jsonb_typeof(data)='object'),
  primary key(revision_id,id), unique(revision_id,position),
  foreign key(revision_id,category_id) references catalog.categories(revision_id,id) on delete cascade
);
create index catalog_product_category on catalog.products(revision_id,category_id);
create table catalog.variants (
  revision_id uuid not null,
  product_id text not null,
  id text not null check(id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  position integer not null check(position > 0),
  data jsonb not null check(jsonb_typeof(data)='object'),
  primary key(revision_id,product_id,id), unique(revision_id,product_id,position),
  foreign key(revision_id,product_id) references catalog.products(revision_id,id) on delete cascade
);
create table catalog.supplements (
  revision_id uuid not null,
  product_id text not null,
  id text not null check(id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  position integer not null check(position > 0),
  data jsonb not null check(jsonb_typeof(data)='object'),
  primary key(revision_id,product_id,id), unique(revision_id,product_id,position),
  foreign key(revision_id,product_id) references catalog.products(revision_id,id) on delete cascade
);
create table catalog.offers (
  revision_id uuid not null references catalog.revisions(id) on delete cascade,
  id text not null check(id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  position integer not null check(position > 0),
  category_id text,
  active boolean not null,
  archived boolean not null default false,
  data jsonb not null check(jsonb_typeof(data)='object'),
  primary key(revision_id,id), unique(revision_id,position),
  foreign key(revision_id,category_id) references catalog.categories(revision_id,id) on delete cascade,
  check (not archived or not active)
);
create table catalog.offer_products (
  revision_id uuid not null,
  offer_id text not null,
  product_id text not null,
  relation text not null check(relation in ('target','bundle')),
  quantity integer check(quantity between 1 and 50),
  position integer not null check(position > 0),
  primary key(revision_id,offer_id,relation,product_id),
  foreign key(revision_id,offer_id) references catalog.offers(revision_id,id) on delete cascade,
  foreign key(revision_id,product_id) references catalog.products(revision_id,id) on delete cascade,
  check ((relation='bundle')=(quantity is not null))
);
create index catalog_offer_product on catalog.offer_products(revision_id,product_id);
create table catalog.offer_compatibility (
  revision_id uuid not null,
  offer_id text not null,
  other_id text not null check(other_id<>offer_id),
  position integer not null check(position > 0),
  primary key(revision_id,offer_id,other_id),
  foreign key(revision_id,offer_id) references catalog.offers(revision_id,id) on delete cascade,
  foreign key(revision_id,other_id) references catalog.offers(revision_id,id) on delete cascade
);
create table catalog.opening_hours (
  revision_id uuid primary key references catalog.revisions(id) on delete cascade,
  week jsonb not null check(jsonb_typeof(week)='array' and jsonb_array_length(week)=7),
  exceptions jsonb not null check(jsonb_typeof(exceptions)='object')
);
create table catalog.shop_settings (
  revision_id uuid primary key references catalog.revisions(id) on delete cascade,
  data jsonb not null check(jsonb_typeof(data)='object')
);
create table catalog.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null check(action in ('seed','draft','publish','discard','role-granted','role-updated','role-revoked')),
  revision_id uuid,
  previous_id uuid,
  detail jsonb not null default '{}'::jsonb
);
create index catalog_audit_recent on catalog.audit_log(at desc,id desc);

alter table catalog.admin_profiles enable row level security;
alter table catalog.revisions enable row level security;
alter table catalog.live enable row level security;
alter table catalog.drafts enable row level security;
alter table catalog.categories enable row level security;
alter table catalog.products enable row level security;
alter table catalog.variants enable row level security;
alter table catalog.supplements enable row level security;
alter table catalog.offers enable row level security;
alter table catalog.offer_products enable row level security;
alter table catalog.offer_compatibility enable row level security;
alter table catalog.opening_hours enable row level security;
alter table catalog.shop_settings enable row level security;
alter table catalog.audit_log enable row level security;
-- RLS deny by default. Client roles have no schema, table or sequence privileges.
revoke all on all tables in schema catalog from public, anon, authenticated;
revoke all on all sequences in schema catalog from public, anon, authenticated;

create function catalog.log_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into catalog.audit_log(actor,action,detail)
  values(auth.uid(),case tg_op when 'INSERT' then 'role-granted' when 'UPDATE' then 'role-updated' else 'role-revoked' end,
    jsonb_build_object('target',coalesce(new.user_id,old.user_id),'role',coalesce(new.role,old.role)));
  return null;
end
$$;
create trigger profile_log after insert or update or delete on catalog.admin_profiles
for each row execute function catalog.log_profile();

create function catalog.immutable_log() returns trigger
language plpgsql set search_path='' as $$
begin
  raise exception 'Il registro è append-only' using errcode='42501';
end
$$;
create trigger no_audit_rewrite before update or delete or truncate on catalog.audit_log
for each statement execute function catalog.immutable_log();

create function catalog.authenticated_admin(needs_mfa boolean) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null
     and (case when auth.jwt()->>'exp' ~ '^[0-9]{1,14}$'
       then (auth.jwt()->>'exp')::numeric > extract(epoch from statement_timestamp()) else false end)
     and (not needs_mfa or coalesce(auth.jwt()->>'aal'='aal2',false))
     and exists (select 1 from catalog.admin_profiles p where p.user_id=auth.uid() and p.enabled)
$$;
create function catalog.require_admin() returns void
language plpgsql stable security definer set search_path='' as $$
begin
  if not catalog.authenticated_admin(true) then
    raise exception 'Accesso amministrativo con MFA richiesto' using errcode='42501';
  end if;
end
$$;

create function catalog.text_field(v jsonb, maximum integer, required boolean default false) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(v)='string' and length(v#>>'{}')<=maximum
    and (not required or btrim(v#>>'{}')<>''),false)
$$;
create function catalog.integer_field(v jsonb, minimum integer, maximum integer) returns boolean
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(v)='number' and v::text ~ '^[0-9]+$'
    then v::text::numeric between minimum and maximum else false end
$$;
create function catalog.array_field(v jsonb, maximum integer) returns boolean
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(v)='array' then jsonb_array_length(v)<=maximum else false end
$$;
create function catalog.strings(v jsonb, maximum integer, char_limit integer) returns boolean
language sql immutable set search_path='' as $$
  select case when catalog.array_field(v,maximum) then not exists(
    select 1 from jsonb_array_elements(v) item where not catalog.text_field(item,char_limit,true))
  else false end
$$;
create function catalog.option_id(v text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(v ~ '^[a-z0-9][a-z0-9-]{0,79}$',false)
$$;
create function catalog.safe_picture(v jsonb) returns boolean
language sql immutable set search_path='' as $$
  select v is null or v='null'::jsonb or coalesce(jsonb_typeof(v)='string' and (v#>>'{}') ~ '^img/[A-Za-z0-9][A-Za-z0-9_-]*\.(png|webp|jpe?g|avif)$',false)
$$;
create function catalog.https(v jsonb) returns boolean
language sql immutable set search_path='' as $$
  select catalog.text_field(v,350,true) and coalesce(v#>>'{}' ~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:]]*)?$',false)
$$;
create function catalog.slots(v jsonb) returns boolean
language sql immutable set search_path='' as $$
  select case when catalog.array_field(v,12) then not exists (
    select 1 from jsonb_array_elements(v) pair where not (
      catalog.array_field(pair,2) and coalesce(pair->>0 ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$',false)
        and coalesce(pair->>1 ~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$',false) and (pair->>0)<>(pair->>1)
    )
  ) else false end
$$;
create function catalog.valid_date(v text) returns boolean
language plpgsql immutable set search_path='' as $$
begin
  if v is null or v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false; end if;
  return to_char(v::date,'YYYY-MM-DD')=v;
exception when datetime_field_overflow or invalid_datetime_format then return false;
end
$$;
create function catalog.valid_stamp(v text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(v ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]$',false)
     and catalog.valid_date(left(v,10))
$$;
create function catalog.validate_input(payload jsonb) returns void
language plpgsql set search_path='' as $$
declare
  m jsonb := payload->'menu';
  s jsonb := payload->'settings';
  h jsonb := payload->'hours';
  x jsonb;
  y jsonb;
  day text;
begin
  if jsonb_typeof(payload) is distinct from 'object' or pg_column_size(payload)>400000
    or not catalog.array_field(m->'categories',60) or jsonb_array_length(m->'categories')=0
    or not catalog.array_field(m->'products',500) or jsonb_array_length(m->'products')=0
    or not catalog.array_field(payload->'offers',150) then raise exception 'Struttura catalogo non valida' using errcode='22023'; end if;

  for x in select value from jsonb_array_elements(m->'categories') loop
    if not catalog.option_id(x->>'id') or not catalog.text_field(x->'name',90,true)
      or not catalog.safe_picture(x->'image') or (x?'note' and not catalog.text_field(x->'note',500))
      or (x?'compact' and jsonb_typeof(x->'compact') is distinct from 'boolean') then raise exception 'Categoria non valida' using errcode='22023'; end if;
  end loop;
  for x in select value from jsonb_array_elements(m->'products') loop
    if not catalog.option_id(x->>'id') or not catalog.option_id(x->>'category')
      or not catalog.text_field(x->'name',100,true) or not catalog.text_field(x->'description',800)
      or not catalog.safe_picture(x->'image') or jsonb_typeof(x->'available') is distinct from 'boolean'
      or (coalesce(x->'priceCents','null'::jsonb)<>'null'::jsonb and not catalog.integer_field(x->'priceCents',0,500000))
      or not catalog.strings(x->'ingredients',50,100)
      or (x->'allergens' is distinct from 'null'::jsonb and not catalog.strings(x->'allergens',30,100))
      or not catalog.array_field(x->'groups',12) or not catalog.array_field(coalesce(x->'extras','[]'::jsonb),20)
      or (x?'drink' and jsonb_typeof(x->'drink') is distinct from 'boolean')
      or (x?'pizzaFlavors' and not catalog.integer_field(x->'pizzaFlavors',0,4))
    then raise exception 'Prodotto non valido' using errcode='22023'; end if;
    for y in select value from jsonb_array_elements(x->'groups') loop
      if not catalog.option_id(y->>'id') or not catalog.text_field(y->'name',80,true)
        or not catalog.strings(y->'options',70,100) or not catalog.integer_field(y->'min',0,10)
        or not catalog.integer_field(y->'max',1,10) or (y->>'min')::integer>(y->>'max')::integer
        or (y->>'max')::integer>jsonb_array_length(y->'options')
        or (select count(distinct value) from jsonb_array_elements(y->'options'))<>jsonb_array_length(y->'options')
      then raise exception 'Variante non valida' using errcode='22023'; end if;
    end loop;
    for y in select value from jsonb_array_elements(coalesce(x->'extras','[]')) loop
      if not catalog.option_id(y->>'id') or not catalog.text_field(y->'name',80,true)
        or not catalog.integer_field(y->'priceCents',0,10000) then raise exception 'Supplemento non valido' using errcode='22023'; end if;
    end loop;
  end loop;

  for x in select value from jsonb_array_elements(payload->'offers') loop
    if not catalog.option_id(x->>'id') or not catalog.text_field(x->'name',100,true) or not catalog.text_field(x->'description',600)
      or coalesce(x->>'type','') not in ('fixed','percent','amount','delivery')
      or not catalog.integer_field(x->'value',0,case x->>'type' when 'percent' then 100 else 500000 end)
      or not catalog.integer_field(x->'priority',0,10000) or jsonb_typeof(x->'active') is distinct from 'boolean'
      or (x?'archived' and jsonb_typeof(x->'archived') is distinct from 'boolean')
      or (x?'start' and not catalog.valid_stamp(x->>'start')) or (x?'end' and not catalog.valid_stamp(x->>'end'))
      or (x?'start' and x?'end' and x->>'start'>=x->>'end')
      or (x?'days' and not catalog.array_field(x->'days',7)) or (x?'slots' and not catalog.slots(x->'slots'))
      or (x?'conditions' and not catalog.text_field(x->'conditions',500))
      or (x?'minimumCents' and not catalog.integer_field(x->'minimumCents',0,500000))
      or not catalog.safe_picture(x->'image') or not catalog.strings(x->'products',100,80)
      or not catalog.strings(x->'stackWith',100,80) or not catalog.array_field(x->'bundle',30)
      or (x?'category' and not catalog.option_id(x->>'category'))
      or (x?'productScope' and x->>'productScope' is distinct from 'all')
      or (x->>'type'<>'delivery' and coalesce(x->>'productScope','')<>'all' and not (x?'category')
          and jsonb_array_length(x->'products')=0 and jsonb_array_length(x->'bundle')=0)
    then raise exception 'Offerta non valida' using errcode='22023'; end if;
    if exists(select from jsonb_array_elements(coalesce(x->'days','[]')) v where not catalog.integer_field(v,0,6)) then
      raise exception 'Giorno offerta non valido' using errcode='22023';
    end if;
    for y in select value from jsonb_array_elements(x->'bundle') loop
      if not catalog.option_id(y->>'productId') or not catalog.integer_field(y->'quantity',1,50)
      then raise exception 'Combinazione non valida' using errcode='22023'; end if;
    end loop;
  end loop;

  if h->>'timeZone' is distinct from 'Europe/Rome' or not catalog.array_field(h->'week',7) or jsonb_array_length(h->'week')<>7
      or jsonb_typeof(h->'exceptions') is distinct from 'object'
      or exists(select from jsonb_array_elements(h->'week') v where not catalog.slots(v)) then
    raise exception 'Orari non validi' using errcode='22023';
  end if;
  for day,y in select key,value from jsonb_each(h->'exceptions') loop
    if not catalog.valid_date(day) or not catalog.slots(y) then raise exception 'Data straordinaria non valida' using errcode='22023'; end if;
  end loop;

  if jsonb_typeof(s) is distinct from 'object'
      or exists(select from unnest(array['name','activity','tagline','oven','address','city','whatsappDisplay','phoneDisplay']) k where not catalog.text_field(s->k,150,true))
      or not coalesce(s->>'whatsapp' ~ '^39[0-9]{8,11}$',false) or not coalesce(s->>'phone' ~ '^\+39[0-9]{7,12}$',false)
      or not catalog.https(s->'maps') or not catalog.https(s->'canonical')
      or not catalog.strings(s->'recommended',20,80) or not catalog.array_field(s->'delivery',25)
      or jsonb_typeof(s->'preorders') is distinct from 'boolean' or not catalog.array_field(s->'social',12)
      or (coalesce(s->'loyalty','null'::jsonb)<>'null' and not catalog.text_field(s->'loyalty',500))
      or (coalesce(s->'googleReviews','null'::jsonb)<>'null' and not catalog.https(s->'googleReviews'))
      or (coalesce(s->'privacyContact','null'::jsonb)<>'null' and not catalog.text_field(s->'privacyContact',120))
  then raise exception 'Configurazione negozio non valida' using errcode='22023'; end if;
  for y in select value from jsonb_array_elements(s->'delivery') loop
    if not catalog.option_id(y->>'id') or not catalog.text_field(y->'label',100,true)
      or not catalog.integer_field(y->'cents',0,10000) or jsonb_typeof(y->'confirmed') is distinct from 'boolean'
      or (y?'city' and not catalog.text_field(y->'city',100,true))
    then raise exception 'Zona di consegna non valida' using errcode='22023'; end if;
  end loop;
  if (select count(distinct v->>'id') from jsonb_array_elements(s->'delivery') v)<>jsonb_array_length(s->'delivery')
    or exists(select from jsonb_array_elements(s->'social') v where not catalog.text_field(v->'name',80,true) or not catalog.https(v->'url'))
    or exists(select from jsonb_array_elements_text(s->'recommended') r where not exists(
      select from jsonb_array_elements(m->'products') v where v->>'id'=r))
  then raise exception 'Collegamenti negozio non validi' using errcode='22023'; end if;
end
$$;

create function catalog.insert_revision(payload jsonb, actor uuid, base uuid, do_publish boolean) returns uuid
language plpgsql set search_path='' as $$
declare
  revision uuid;
  m jsonb := payload->'menu';
  x jsonb;
  fields text[];
begin
  perform catalog.validate_input(payload);
  insert into catalog.revisions(base_id,owner_id,published_at)
    values(base,actor,case when do_publish then now() else null end) returning id into revision;

  insert into catalog.categories
    select revision,v->>'id',n,jsonb_strip_nulls(jsonb_build_object('name',v->'name','image',v->'image','note',v->'note','compact',v->'compact'))
    from jsonb_array_elements(m->'categories') with ordinality as a(v,n);
  insert into catalog.products
    select revision,v->>'id',v->>'category',n,(v->>'priceCents')::integer,(v->>'available')::boolean,
      jsonb_build_object('name',v->'name','description',v->'description','image',v->'image','allergens',v->'allergens',
        'ingredients',v->'ingredients','drink',coalesce(v->'drink','false'),'pizzaFlavors',coalesce(v->'pizzaFlavors','0'))
    from jsonb_array_elements(m->'products') with ordinality as a(v,n);
  insert into catalog.variants
    select revision,p->>'id',v->>'id',n,jsonb_build_object('name',v->'name','min',v->'min','max',v->'max','options',v->'options')
    from jsonb_array_elements(m->'products') p cross join lateral jsonb_array_elements(p->'groups') with ordinality as a(v,n);
  insert into catalog.supplements
    select revision,p->>'id',v->>'id',n,jsonb_build_object('name',v->'name','priceCents',v->'priceCents')
    from jsonb_array_elements(m->'products') p cross join lateral jsonb_array_elements(p->'extras') with ordinality as a(v,n);
  insert into catalog.offers
    select revision,v->>'id',n,v->>'category',(v->>'active')::boolean,coalesce((v->>'archived')::boolean,false),
      jsonb_strip_nulls(jsonb_build_object('name',v->'name','description',v->'description','conditions',v->'conditions',
        'image',v->'image','type',v->'type','value',v->'value','priority',v->'priority','minimumCents',v->'minimumCents',
        'start',v->'start','end',v->'end','days',v->'days','slots',v->'slots','productScope',v->'productScope'))
    from jsonb_array_elements(payload->'offers') with ordinality as a(v,n);
  insert into catalog.offer_products
    select revision,o->>'id',v,'target',null,n from jsonb_array_elements(payload->'offers') o
    cross join lateral jsonb_array_elements_text(o->'products') with ordinality as a(v,n)
    union all
    select revision,o->>'id',v->>'productId','bundle',(v->>'quantity')::integer,n
    from jsonb_array_elements(payload->'offers') o cross join lateral jsonb_array_elements(o->'bundle') with ordinality as a(v,n);
  insert into catalog.offer_compatibility
    select revision,o->>'id',v,n from jsonb_array_elements(payload->'offers') o
    cross join lateral jsonb_array_elements_text(o->'stackWith') with ordinality as a(v,n);
  insert into catalog.opening_hours values(revision,payload->'hours'->'week',payload->'hours'->'exceptions');
  fields:=array['name','activity','tagline','oven','address','city','whatsapp','whatsappDisplay','phone','phoneDisplay','maps','canonical',
    'recommended','delivery','preorders','loyalty','googleReviews','social','privacyContact'];
  x:=payload->'settings';
  -- Project only public fields, including a whitelist for each nested object.
  insert into catalog.shop_settings values(revision,
    (select jsonb_object_agg(k,x->k) from unnest(fields) k)
    || jsonb_build_object(
      'delivery',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id',v->'id','label',v->'label','cents',v->'cents','confirmed',v->'confirmed','city',v->'city')))
        from jsonb_array_elements(x->'delivery') v),'[]'::jsonb),
      'social',coalesce((select jsonb_agg(jsonb_build_object('name',v->'name','url',v->'url'))
        from jsonb_array_elements(x->'social') v),'[]'::jsonb)));
  return revision;
end
$$;
create function catalog.is_live_offer(data jsonb, moment timestamp) returns boolean
language sql stable set search_path='' as $$
  with clock as (
    select to_char(moment,'YYYY-MM-DD"T"HH24:MI') stamp,to_char(moment,'HH24:MI') local_time,
      extract(dow from moment)::integer weekday
  )
  select (not (data?'start') or stamp>=data->>'start') and (not (data?'end') or stamp<data->>'end')
    and (case when coalesce(jsonb_array_length(data->'slots'),0)=0 then
      coalesce(jsonb_array_length(data->'days'),0)=0 or data->'days' @> to_jsonb(array[weekday])
    else exists(select from jsonb_array_elements(data->'slots') slot where
      case when slot->>1 >= slot->>0 then
        local_time>=slot->>0 and local_time<slot->>1 and
        (coalesce(jsonb_array_length(data->'days'),0)=0 or data->'days' @> to_jsonb(array[weekday]))
      else
        (local_time>=slot->>0 and (coalesce(jsonb_array_length(data->'days'),0)=0 or data->'days' @> to_jsonb(array[weekday])))
        or (local_time<slot->>1 and (coalesce(jsonb_array_length(data->'days'),0)=0 or data->'days' @> to_jsonb(array[(weekday+6)%7])))
      end)
    end)
  from clock
$$;

create function catalog.snapshot(revision uuid, public_only boolean default false) returns jsonb
language sql stable set search_path='' as $$
  with selected as (
    select o.* from catalog.offers o where o.revision_id=revision
      and (not public_only or (o.active and not o.archived and catalog.is_live_offer(o.data,statement_timestamp() at time zone 'Europe/Rome')))
  )
  select jsonb_build_object(
    'menu',jsonb_build_object(
      'categories',coalesce((select jsonb_agg(c.data||jsonb_build_object('id',c.id) order by c.position)
        from catalog.categories c where c.revision_id=revision),'[]'::jsonb),
      'products',coalesce((select jsonb_agg(p.data||jsonb_build_object(
        'id',p.id,'category',p.category_id,'priceCents',p.price_cents,'available',p.available,
        'groups',coalesce((select jsonb_agg(v.data||jsonb_build_object('id',v.id) order by v.position)
          from catalog.variants v where v.revision_id=revision and v.product_id=p.id),'[]'::jsonb),
        'extras',coalesce((select jsonb_agg(e.data||jsonb_build_object('id',e.id) order by e.position)
          from catalog.supplements e where e.revision_id=revision and e.product_id=p.id),'[]'::jsonb)) order by p.position)
        from catalog.products p where p.revision_id=revision),'[]'::jsonb)),
    'offers',coalesce((select jsonb_agg(o.data||jsonb_strip_nulls(jsonb_build_object(
      'id',o.id,'category',o.category_id,'active',o.active,'archived',o.archived))||jsonb_build_object(
        'products',coalesce((select jsonb_agg(op.product_id order by op.position) from catalog.offer_products op
          where op.revision_id=revision and op.offer_id=o.id and op.relation='target'),'[]'::jsonb),
        'bundle',coalesce((select jsonb_agg(jsonb_build_object('productId',op.product_id,'quantity',op.quantity) order by op.position)
          from catalog.offer_products op where op.revision_id=revision and op.offer_id=o.id and op.relation='bundle'),'[]'::jsonb),
        'stackWith',coalesce((select jsonb_agg(oc.other_id order by oc.position) from catalog.offer_compatibility oc
          join selected x on x.id=oc.other_id where oc.revision_id=revision and oc.offer_id=o.id),'[]'::jsonb)) order by o.position)
      from selected o),'[]'::jsonb),
    'settings',(select s.data from catalog.shop_settings s where s.revision_id=revision),
    'hours',(select jsonb_build_object('timeZone','Europe/Rome','week',h.week,'exceptions',h.exceptions)
      from catalog.opening_hours h where h.revision_id=revision))
$$;

create function public.get_public_catalog() returns jsonb
language sql stable security definer set search_path='' as $$
  select case when l.revision_id is not null then catalog.snapshot(l.revision_id,true)
    || jsonb_build_object('revision',l.revision_id,'publishedAt',r.published_at,'asOf',statement_timestamp()) else null end
  from catalog.live l left join catalog.revisions r on r.id=l.revision_id where l.singleton
$$;

create function public.admin_can_enroll() returns boolean
language sql stable security definer set search_path='' as $$
  select catalog.authenticated_admin(false)
$$;
create function public.admin_get_catalog() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  head uuid;
  draft uuid;
  base uuid;
begin
  perform catalog.require_admin();
  select revision_id into head from catalog.live where singleton;
  select d.revision_id,r.base_id into draft,base from catalog.drafts d
    join catalog.revisions r on r.id=d.revision_id where d.user_id=auth.uid();
  return jsonb_build_object('published',head,'draft',draft,'base',case when draft is null then head else base end,
    'data',case when coalesce(draft,head) is not null then catalog.snapshot(coalesce(draft,head)) else null end);
end
$$;

create function public.admin_save_catalog(payload jsonb, expected_head uuid, expected_draft uuid, publish boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  head uuid;
  old_draft uuid;
  draft_base uuid;
  revision uuid;
begin
  perform catalog.require_admin();
  if publish is null then raise exception 'Modalità richiesta' using errcode='22023'; end if;
  actor:=auth.uid();
  -- Serialize writers and require optimistic revision tokens for both the live pointer and draft.
  select revision_id into head from catalog.live where singleton for update;
  select d.revision_id,r.base_id into old_draft,draft_base from catalog.drafts d
    join catalog.revisions r on r.id=d.revision_id where d.user_id=actor;
  if head is distinct from expected_head or old_draft is distinct from expected_draft
    or (old_draft is not null and draft_base is distinct from head) then
    raise exception 'Il catalogo è cambiato. Esporta la bozza, poi ricarica prima di modificare.' using errcode='40001';
  end if;
  revision:=catalog.insert_revision(payload,actor,head,publish);
  if publish then
    update catalog.live set revision_id=revision where singleton;
    delete from catalog.drafts where user_id=actor;
  else
    insert into catalog.drafts(user_id,revision_id) values(actor,revision)
      on conflict(user_id) do update set revision_id=excluded.revision_id;
  end if;
  if old_draft is not null then delete from catalog.revisions where id=old_draft; end if;
  insert into catalog.audit_log(actor,action,revision_id,previous_id,detail)
    values(actor,case when publish then 'publish' else 'draft' end,revision,head,
      jsonb_build_object('products',jsonb_array_length(payload->'menu'->'products'),'offers',jsonb_array_length(payload->'offers')));
  return public.admin_get_catalog();
end
$$;

create function public.admin_discard_draft(expected_draft uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_draft uuid;
begin
  perform catalog.require_admin();
  perform 1 from catalog.live where singleton for update;
  select revision_id into current_draft from catalog.drafts where user_id=auth.uid();
  if expected_draft is null or current_draft is distinct from expected_draft then
    raise exception 'La bozza è cambiata. Ricarica il pannello.' using errcode='40001';
  end if;
  delete from catalog.drafts where user_id=auth.uid();
  delete from catalog.revisions where id=current_draft;
  insert into catalog.audit_log(actor,action,revision_id) values(auth.uid(),'discard',current_draft);
  return public.admin_get_catalog();
end
$$;

create function public.admin_history() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform catalog.require_admin();
  return coalesce((select jsonb_agg(to_jsonb(e) order by e.at desc,e.id desc) from (
    select a.id,a.at,a.actor,a.action,a.revision_id,a.previous_id,a.detail
      from catalog.audit_log a order by a.at desc,a.id desc limit 100) e),'[]'::jsonb);
end
$$;
create function public.admin_history_snapshot(revision uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform catalog.require_admin();
  if not exists(select 1 from catalog.revisions r where r.id=revision and r.published_at is not null) then
    raise exception 'Revisione pubblicata non trovata' using errcode='22023';
  end if;
  return catalog.snapshot(revision);
end
$$;

revoke all on function public.get_public_catalog() from public, anon, authenticated;
grant execute on function public.get_public_catalog() to anon, authenticated;
revoke all on function public.admin_can_enroll() from public, anon, authenticated;
revoke all on function public.admin_get_catalog() from public, anon, authenticated;
revoke all on function public.admin_save_catalog(jsonb,uuid,uuid,boolean) from public, anon, authenticated;
revoke all on function public.admin_discard_draft(uuid) from public, anon, authenticated;
revoke all on function public.admin_history() from public, anon, authenticated;
revoke all on function public.admin_history_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.admin_can_enroll(), public.admin_get_catalog(),
  public.admin_save_catalog(jsonb,uuid,uuid,boolean),public.admin_discard_draft(uuid),
  public.admin_history(),public.admin_history_snapshot(uuid) to authenticated;
revoke all on all functions in schema catalog from public, anon, authenticated;
commit;
