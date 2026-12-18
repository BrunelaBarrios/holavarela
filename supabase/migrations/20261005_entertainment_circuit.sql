begin;

create table if not exists public.entertainment_circuit_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 30),
  scores integer[] not null default '{}',
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours',
  completed_at timestamptz,
  month text,
  total integer not null default 0,
  check (cardinality(scores) between 0 and 6),
  check (0 <= all(scores) and 1000 >= all(scores)),
  check ((completed_at is null and month is null) or (completed_at is not null and month ~ '^\d{4}-\d{2}$' and cardinality(scores) = 6))
);
create index if not exists entertainment_circuit_month_idx on public.entertainment_circuit_runs(month, user_id, total desc, completed_at);
create index if not exists entertainment_circuit_user_idx on public.entertainment_circuit_runs(user_id, started_at desc);
alter table public.entertainment_circuit_runs enable row level security;
revoke all on public.entertainment_circuit_runs from anon, authenticated;
grant all on public.entertainment_circuit_runs to service_role;

-- Se serializan el inicio y los pasos por cuenta. Repetir una petición no suma dos veces.
create or replace function public.circuit_start(p_user uuid, p_name text)
returns public.entertainment_circuit_runs language plpgsql security definer set search_path = public as $$
declare r public.entertainment_circuit_runs;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select * into r from public.entertainment_circuit_runs where user_id = p_user and completed_at is null and expires_at > now() order by started_at desc limit 1;
  if found then return r; end if;
  insert into public.entertainment_circuit_runs(user_id, nombre) values(p_user, p_name) returning * into r;
  return r;
end $$;

create or replace function public.circuit_step(p_user uuid, p_run uuid, p_step integer, p_score integer)
returns public.entertainment_circuit_runs language plpgsql security definer set search_path = public as $$
declare r public.entertainment_circuit_runs;
begin
  select * into r from public.entertainment_circuit_runs where id = p_run and user_id = p_user for update;
  if not found then raise exception 'Circuito no encontrado'; end if;
  if p_step < 0 or p_step > 5 or p_score < 0 or p_score > 1000 then raise exception 'Resultado inválido'; end if;
  if p_step < cardinality(r.scores) then return r; end if;
  if r.completed_at is not null or r.expires_at <= now() or p_step <> cardinality(r.scores) then raise exception 'Circuito vencido o paso fuera de orden'; end if;
  update public.entertainment_circuit_runs set
    scores = array_append(scores, p_score), total = total + p_score,
    completed_at = case when p_step = 5 then now() else null end,
    month = case when p_step = 5 then to_char(now() at time zone 'America/Montevideo', 'YYYY-MM') else null end
  where id = p_run returning * into r;
  return r;
end $$;

create or replace function public.circuit_ranking(p_month text)
returns table("position" bigint, nombre text, total integer, scores integer[])
language sql stable security definer set search_path = public as $$
  with best as (
    select distinct on (user_id) id, user_id, nombre, total, scores, completed_at
    from public.entertainment_circuit_runs where month = p_month and completed_at is not null
    order by user_id, total desc, completed_at asc, id
  )
  select row_number() over(order by total desc, completed_at asc, id), nombre, total, scores
  from best order by total desc, completed_at asc, id limit 100;
$$;

create or replace function public.circuit_months()
returns table(month text) language sql stable security definer set search_path = public as $$
  select distinct month from public.entertainment_circuit_runs where completed_at is not null order by month desc;
$$;
revoke all on function public.circuit_start(uuid,text), public.circuit_step(uuid,uuid,integer,integer), public.circuit_ranking(text), public.circuit_months() from public, anon, authenticated;
grant execute on function public.circuit_start(uuid,text), public.circuit_step(uuid,uuid,integer,integer), public.circuit_ranking(text), public.circuit_months() to service_role;

commit;
