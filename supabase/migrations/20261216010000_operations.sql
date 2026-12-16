begin;
alter function catalog.insert_revision(jsonb,uuid,uuid,boolean) rename to insert_revision_v2;
create function catalog.insert_revision(payload jsonb, actor uuid, base uuid, do_publish boolean)
returns uuid language plpgsql set search_path='' as $$
declare
  revision uuid;
  paused jsonb := payload#>'{settings,deliveryPaused}';
begin
  if paused is not null and jsonb_typeof(paused)<>'boolean' then
    raise exception 'Stato consegna non valido' using errcode='22023';
  end if;
  if exists(select from jsonb_array_elements(payload#>'{menu,products}') p
    cross join lateral jsonb_array_elements(p->'groups') g
    where g->>'id' in ('extras','flavors','prototype','constructor')) then
    raise exception 'Identificativo variante riservato' using errcode='22023';
  end if;
  revision:=catalog.insert_revision_v2(payload,actor,base,do_publish);
  if paused is not null then
    update catalog.shop_settings set data=jsonb_set(data,'{deliveryPaused}',paused) where revision_id=revision;
  end if;
  return revision;
end
$$;
revoke all on function catalog.insert_revision(jsonb,uuid,uuid,boolean) from public,anon,authenticated;
commit;
