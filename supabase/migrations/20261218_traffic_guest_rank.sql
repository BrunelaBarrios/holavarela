create index if not exists content_visits_entries_time_idx on public.content_visits(created_at) where section='site_entries';

create function public.site_traffic_30d()
returns table(visitors bigint, page_views bigint, games_views bigint, games_visitors bigint, period_start date, period_end date, measured_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  with bounds as (select (now() at time zone 'America/Montevideo')::date as today),
  entries as (
    select nullif(browser_key,'') as browser, item_id in ('/entretenimiento','/entretenimiento/circuito') as games
    from public.content_visits, bounds
    where section='site_entries' and item_id like '/%' and item_id !~ '^/(admin|api)(/|$)'
      and created_at >= ((today-29)::timestamp at time zone 'America/Montevideo') and created_at <= now()
  )
  select count(distinct browser), count(*), count(*) filter(where games),
    count(distinct browser) filter(where games), (select today-29 from bounds), (select today from bounds), now()
  from entries;
$$;

alter table public.entertainment_circuit_runs alter column user_id drop not null,
  add column guest_id uuid,
  add constraint circuit_single_owner check (num_nonnulls(user_id,guest_id)=1);
create index circuit_guest_idx on public.entertainment_circuit_runs(guest_id,started_at desc) where guest_id is not null;

create function public.circuit_guest(p_guest uuid,p_name text,p_run uuid,p_step integer,p_score integer)
returns public.entertainment_circuit_runs language plpgsql security invoker set search_path = '' as $$
declare r public.entertainment_circuit_runs; cfg public.entertainment_circuit_config; points integer;
begin
  if p_guest is null then raise exception 'Invitado inválido'; end if;
  if p_run is null then
    if p_name is null or length(trim(p_name)) not between 2 and 30 then raise exception 'Apodo inválido'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_guest::text, 1));
    select * into r from public.entertainment_circuit_runs where guest_id=p_guest and completed_at is null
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
    select distinct on (user_id,guest_id) id,nombre,total,scores,completed_at
    from public.entertainment_circuit_runs where month=p_month and completed_at is not null
    order by user_id,guest_id,total desc,completed_at,id
  )
  select row_number() over(order by total desc,completed_at,id),nombre,total,scores
  from best order by total desc,completed_at,id limit 100;
$$;
revoke all on function public.site_traffic_30d(), public.circuit_guest(uuid,text,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.site_traffic_30d(), public.circuit_guest(uuid,text,uuid,integer,integer) to service_role;
