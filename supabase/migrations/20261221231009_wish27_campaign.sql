create table public.wish27_campaign (
 id int primary key check(id=1), starts timestamptz not null default now(),
 closes timestamptz not null default '2027-01-01 00:00 America/Montevideo',
 unlock timestamptz not null default '2027-01-01 00:00 America/Montevideo',
 check(starts<closes and unlock >= timestamptz '2027-01-01 00:00 America/Montevideo')
);
insert into public.wish27_campaign(id) values(1);
create table public.wish27_spaces (
 id uuid primary key default gen_random_uuid(), nickname text not null check(length(nickname) between 1 and 36),
 scene text not null check(scene in ('tree','sky')), backdrop int not null check(backdrop between 0 and 2),
 owner_hash text not null check(length(owner_hash)=64), rescue_hash text not null check(length(rescue_hash)=64),
 created timestamptz default now() not null
);
create table public.wish27_notes (
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.wish27_spaces,
 created timestamptz default now() not null, decoration jsonb not null,
 body text check(length(body) between 1 and 900), signature text check(length(signature)<=36),
 opened timestamptz, removed timestamptz, flagged timestamptz, reviewed timestamptz,
 unique(space_id,id)
);
create index wish27_listing on public.wish27_notes(space_id,created desc,id desc) where removed is null;
create index wish27_reports on public.wish27_notes(flagged) where flagged is not null and reviewed is null;
create table public.wish27_limits (bucket text primary key, hits int not null, expires timestamptz not null);
alter table public.wish27_campaign enable row level security;
alter table public.wish27_spaces enable row level security;
alter table public.wish27_notes enable row level security;
alter table public.wish27_limits enable row level security;
revoke all on public.wish27_campaign,public.wish27_spaces,public.wish27_notes,public.wish27_limits from public,anon,authenticated;
grant select,insert,update on public.wish27_campaign,public.wish27_spaces,public.wish27_notes,public.wish27_limits to service_role;
grant delete on public.wish27_limits to service_role;

create function public.wish27(action text, p jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 c public.wish27_campaign; s public.wish27_spaces; n public.wish27_notes;
 own boolean; allowed boolean; info jsonb; items jsonb; amount int; hits_now int;
 page int:=greatest(0,coalesce((p->>'page')::int,0));
begin
 select * into strict c from public.wish27_campaign where id=1;
 allowed:=now()>=c.starts and now()<c.closes;
 info:=jsonb_build_object('now',now(),'starts',c.starts,'closes',c.closes,'unlock',c.unlock,'accepting',allowed,'unlocked',now()>=c.unlock);
 if action='dates' then return info; end if;
 if action='schedule' then
   update public.wish27_campaign set starts=(p->>'starts')::timestamptz,closes=(p->>'closes')::timestamptz,unlock=(p->>'unlock')::timestamptz where id=1;
   return '{"ok":true}';
 end if;
 if action='resolve' then
   update public.wish27_notes set reviewed=now(),removed=case when (p->>'remove')::boolean then now() else removed end,
    body=case when removed is not null or (p->>'remove')::boolean then null else body end,
    signature=case when removed is not null or (p->>'remove')::boolean then null else signature end
    where id=(p->>'note')::uuid and flagged is not null and reviewed is null;
   return '{"ok":true}';
 end if;
 if action='stats' then
   return info || (select jsonb_build_object('trees',count(*) filter(where scene='tree'),'skies',count(*) filter(where scene='sky')) from public.wish27_spaces)
    || (select jsonb_build_object('sent',count(*),'opened',count(opened),'pending',count(*) filter(where flagged is not null and reviewed is null)) from public.wish27_notes)
    || jsonb_build_object('reports',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from
       (select id,body,flagged from public.wish27_notes where flagged is not null and reviewed is null and now()>=c.unlock order by flagged limit 30) r));
 end if;
 if action in ('create','send','recover') then
   delete from public.wish27_limits where expires<now();
   insert into public.wish27_limits as l values(action||':'||(p->>'bucket'),1,now()+interval '10 minutes')
   on conflict(bucket) do update set hits=l.hits+1 returning hits into hits_now;
   if hits_now > (case action when 'create' then 8 when 'recover' then 12 else 30 end) then return '{"error":429}'; end if;
 end if;
 if action in ('create','send') and not allowed then return '{"error":410}'; end if;
 if action='create' then
   insert into public.wish27_spaces(nickname,scene,backdrop,owner_hash,rescue_hash)
   values(p->>'name',p->>'scene',(p->>'backdrop')::int,p->>'owner',p->>'rescue') returning * into s;
   return jsonb_build_object('id',s.id);
 end if;
 select * into s from public.wish27_spaces where id=(p->>'id')::uuid;
 if not found then return '{"error":404}'; end if;
 if action='recover' then
   update public.wish27_spaces set owner_hash=p->>'owner' where id=s.id and rescue_hash=p->>'rescue';
   if not found then return '{"error":403}'; end if;
   return jsonb_build_object('id',s.id);
 end if;
 own:=coalesce(s.owner_hash=p->>'owner',false);
 if action='list' then
   select count(*) into amount from public.wish27_notes where space_id=s.id and removed is null;
   page:=least(page,greatest(0,(amount-1)/12));
   select coalesce(jsonb_agg(to_jsonb(t)),'[]') into items from (
     select id,decoration,own and opened is not null as seen from public.wish27_notes where space_id=s.id and removed is null
     order by created desc,id desc limit 12 offset page*12) t;
   return info || jsonb_build_object('name',s.nickname,'scene',s.scene,'backdrop',s.backdrop,'owner',own,'amount',amount,'page',page,'items',items);
 end if;
 if action='send' then
   perform pg_advisory_xact_lock(hashtextextended(s.id::text,27));
   if (select count(*) from public.wish27_notes where space_id=s.id and created>now()-interval '1 minute')>=25 then return '{"error":429}'; end if;
   insert into public.wish27_notes(space_id,decoration,body,signature) values(s.id,p->'decoration',p->>'body',p->>'signature') returning id into n.id;
   return jsonb_build_object('id',n.id);
 end if;
 if not own then return '{"error":403}'; end if;
 if action='logout' then
   update public.wish27_spaces set owner_hash=p->>'replacement' where id=s.id and owner_hash=p->>'owner';
   return '{"ok":true}';
 end if;
 if now()<c.unlock then return '{"error":423}'; end if;
 select * into n from public.wish27_notes where space_id=s.id and id=(p->>'note')::uuid and removed is null for update;
 if not found then return '{"error":404}'; end if;
 if action='open' then
   update public.wish27_notes set opened=coalesce(opened,now()) where id=n.id;
   return jsonb_build_object('body',n.body,'signature',n.signature,'flagged',n.flagged is not null);
 elsif action='delete' then
   update public.wish27_notes set removed=now(),body=case when flagged is not null and reviewed is null then body end,
   signature=null where id=n.id;
 elsif action='report' then
   update public.wish27_notes set flagged=coalesce(flagged,now()) where id=n.id;
 else return '{"error":400}'; end if;
 return '{"ok":true}';
end $$;
revoke all on function public.wish27(text,jsonb) from public,anon,authenticated;
grant execute on function public.wish27(text,jsonb) to service_role;
