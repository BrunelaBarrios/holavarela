begin;
create table if not exists public.entertainment_circuit_config (
  id integer primary key check (id = 1),
  title text not null default 'Circuito Varela' check (char_length(title) between 2 and 80),
  active boolean not null default true,
  games text[] not null default array['sopa','memoria','pelicula','puzzle','laberinto','gol'],
  check (cardinality(games) = 6 and games @> array['sopa','memoria','pelicula','puzzle','laberinto','gol'])
);
insert into public.entertainment_circuit_config(id) values(1) on conflict do nothing;
alter table public.entertainment_circuit_config enable row level security;
revoke all on public.entertainment_circuit_config from public, anon, authenticated;
grant all on public.entertainment_circuit_config to service_role;
alter table public.entertainment_circuit_runs add column if not exists games text[] not null default array['sopa','memoria','pelicula','puzzle','laberinto','gol'];

-- Cada intento conserva su recorrido aunque luego el administrador lo reordene.
create or replace function public.circuit_start(p_user uuid, p_name text)
returns public.entertainment_circuit_runs language plpgsql security definer set search_path = public as $$
declare r public.entertainment_circuit_runs; config public.entertainment_circuit_config;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select * into r from public.entertainment_circuit_runs where user_id=p_user and completed_at is null and expires_at>now() order by started_at desc limit 1;
  if found then return r; end if;
  select * into config from public.entertainment_circuit_config where id=1;
  if not found or not config.active then raise exception 'Circuito pausado'; end if;
  insert into public.entertainment_circuit_runs(user_id,nombre,games) values(p_user,p_name,config.games) returning * into r;
  return r;
end $$;

-- El juego y la conversión de puntos se determinan a partir del recorrido guardado.
create or replace function public.circuit_step_raw(p_user uuid,p_run uuid,p_step integer,p_score integer)
returns public.entertainment_circuit_runs language plpgsql security definer set search_path = public as $$
declare r public.entertainment_circuit_runs; score integer;
begin
  select * into r from public.entertainment_circuit_runs where id=p_run and user_id=p_user for update;
  if not found or p_step is null or p_score is null or p_step<0 or p_step>5 or p_score<0 or p_score>1000 then raise exception 'Resultado inválido'; end if;
  score := case when r.games[p_step+1]='gol' then least(p_score,100)*10 else p_score end;
  return public.circuit_step(p_user,p_run,p_step,score);
end $$;
revoke all on function public.circuit_step_raw(uuid,uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.circuit_step_raw(uuid,uuid,integer,integer) to service_role;
commit;
