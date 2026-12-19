create or replace function public.circuit_ranking(p_month text)
returns table("position" bigint, nombre text, total integer, scores integer[])
language sql stable security definer set search_path = '' as $$
  with best as (
    select distinct on (user_id,guest_id,(case when user_id is null then lower(btrim(nombre)) end)) id,nombre,total,scores,completed_at
    from public.entertainment_circuit_runs where month=p_month and completed_at is not null
    order by user_id,guest_id,(case when user_id is null then lower(btrim(nombre)) end),total desc,completed_at,id
  )
  select row_number() over(order by total desc,completed_at,id),nombre,total,scores
  from best order by total desc,completed_at,id limit 20;
$$;
