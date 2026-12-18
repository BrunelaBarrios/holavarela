begin;
alter table public.entertainment_circuit_config drop constraint entertainment_circuit_config_games_check;
alter table public.entertainment_circuit_config alter column games set default array['sopa','memoria','pelicula','laberinto','gol'];
update public.entertainment_circuit_config set games=array_remove(games,'puzzle') where id=1;
alter table public.entertainment_circuit_config add constraint entertainment_circuit_config_games_check
 check (cardinality(games)=5 and games @> array['sopa','memoria','pelicula','laberinto','gol']);
alter table public.entertainment_circuit_runs alter column games set default array['sopa','memoria','pelicula','laberinto','gol'];
alter table public.entertainment_circuit_runs drop constraint entertainment_circuit_runs_check,
 add constraint entertainment_circuit_runs_check check (
 (completed_at is null and month is null) or (completed_at is not null and month ~ '^[0-9]{4}-[0-9]{2}$' and cardinality(scores)=cardinality(games)));
create or replace function public.circuit_step(p_user uuid, p_run uuid, p_step integer, p_score integer)
returns public.entertainment_circuit_runs language plpgsql security definer set search_path = public as $$
declare r public.entertainment_circuit_runs;
begin
  select * into r from public.entertainment_circuit_runs where id = p_run and user_id = p_user for update;
  if not found then raise exception 'Circuito no encontrado'; end if;
  if p_step < 0 or p_step >= cardinality(r.games) or p_score < 0 or p_score > 1000 then raise exception 'Resultado inválido'; end if;
  if p_step < cardinality(r.scores) then return r; end if;
  if r.completed_at is not null or r.expires_at <= now() or p_step <> cardinality(r.scores) then raise exception 'Circuito vencido o paso fuera de orden'; end if;
  update public.entertainment_circuit_runs set
    scores = array_append(scores, p_score), total = total + p_score,
    completed_at = case when p_step + 1 = cardinality(r.games) then now() else null end,
    month = case when p_step + 1 = cardinality(r.games) then to_char(now() at time zone 'America/Montevideo', 'YYYY-MM') else null end
  where id = p_run returning * into r;
  return r;
end $$;

commit;
