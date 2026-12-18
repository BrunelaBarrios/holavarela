begin;
alter table public.entertainment_circuit_config add column if not exists puzzle_profiles text[] not null default '{}';
commit;
