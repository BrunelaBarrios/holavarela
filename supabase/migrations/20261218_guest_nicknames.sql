create or replace function public.circuit_guest(p_guest uuid,p_name text,p_run uuid,p_step integer,p_score integer)
returns public.entertainment_circuit_runs language plpgsql security invoker set search_path = '' as $$
declare r public.entertainment_circuit_runs; cfg public.entertainment_circuit_config; points integer;
begin
  if p_guest is null then raise exception 'Invitado inválido'; end if;
  if p_run is null then
    if p_name is null or length(trim(p_name)) not between 2 and 30 then raise exception 'Apodo inválido'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_guest::text, 1));
    select * into r from public.entertainment_circuit_runs where guest_id=p_guest and lower(btrim(nombre))=lower(btrim(p_name)) and completed_at is null
      and expires_at>now() order by started_at desc limit 1;
    if found then return r; end if;
    select * into cfg from public.entertainment_circuit_config where id=1;
    if not found or not cfg.active then raise exception 'Circuito pausado'; end if;
    insert into public.entertainment_circuit_runs(guest_id,nombre,games) values(p_guest,trim(p_name),cfg.games) returning * into r;
    return r;
  end if;
  select * into r from public.entertainment_circuit_runs where id=p_run and guest_id=p_guest for update;
  if not found or p_step is null or p_step<0 or p_step>=cardinality(r.games) or p_score is null or p_score not between 0 and 1000 then
    raise exception 'Paso inválido';
  end if;
  if p_step<cardinality(r.scores) then return r; end if;
  if r.expires_at<=now() or p_step<>cardinality(r.scores) then raise exception 'Intento vencido o paso fuera de orden'; end if;
  points:=case when r.games[p_step+1]='gol' then least(p_score,100)*10 else p_score end;
  update public.entertainment_circuit_runs set scores=array_append(scores,points),total=total+points,
    completed_at=case when p_step+1=cardinality(games) then now() end,
    month=case when p_step+1=cardinality(games) then to_char(now() at time zone 'America/Montevideo','YYYY-MM') end
  where id=p_run returning * into r;
  return r;
end $$;

create or replace function public.circuit_ranking(p_month text)
returns table("position" bigint, nombre text, total integer, scores integer[])
language sql stable security definer set search_path = '' as $$
  with best as (
    select distinct on (user_id,guest_id,(case when user_id is null then lower(btrim(nombre)) end)) id,nombre,total,scores,completed_at
    from public.entertainment_circuit_runs where month=p_month and completed_at is not null
    order by user_id,guest_id,(case when user_id is null then lower(btrim(nombre)) end),total desc,completed_at,id
  )
  select row_number() over(order by total desc,completed_at,id),nombre,total,scores
  from best order by total desc,completed_at,id limit 100;
$$;
