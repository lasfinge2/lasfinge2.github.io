begin;
do $migration$
declare
  previous text:=pg_get_functiondef('public.admin_card(text,uuid,text,integer,boolean,text,integer,bigint,text,jsonb,bigint)'::regprocedure);
  updated text;
begin
  updated:=replace(previous,'amount_cents<=cfg.minimum_cents','amount_cents<cfg.minimum_cents');
  if updated=previous then raise exception 'Definizione diversa da quella prevista'; end if;
  execute updated;
end
$migration$;
commit;
