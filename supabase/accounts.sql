-- Run AFTER arcade-v2.sql. Existing runs remain guests even if names match.
begin;
create table if not exists public.arcade_players (
  owner uuid primary key references auth.users(id) on delete cascade,
  ref uuid unique not null default gen_random_uuid(),
  alias text, avatar text not null default 'snake', shared boolean not null default false
);
alter table public.arcade_players enable row level security;
revoke all on public.arcade_players from public,anon,authenticated;
alter table public.arcade_runs add column if not exists player_ref uuid references public.arcade_players(ref) on delete cascade;
create index if not exists arcade_player_history on public.arcade_runs(player_ref,created_at desc) where player_ref is not null and created_at is not null;

-- The original ticket validation remains authoritative. Never accept an owner from the client.
create or replace function public.arcade_bind_player() returns trigger
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); expected uuid;
begin
  if tg_op='INSERT' and who is not null then
    insert into public.arcade_players(owner) values(who) on conflict do nothing;
  end if;
  select ref into expected from public.arcade_players where owner=who;
  if tg_op='INSERT' then new.player_ref:=expected;
  elsif old.player_ref is distinct from expected or new.player_ref is distinct from old.player_ref then
    raise exception 'Session changed' using errcode='42501';
  end if;
  return new;
end $$;
drop trigger if exists arcade_identity on public.arcade_runs;
create trigger arcade_identity before insert or update of created_at,player_ref on public.arcade_runs
for each row execute function public.arcade_bind_player();

create or replace function public.arcade_me() returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.arcade_players;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.arcade_players(owner) values(auth.uid()) on conflict do nothing;
  select * into p from public.arcade_players where owner=auth.uid();
  return (with mine as (select game_key,score,points,created_at from public.arcade_runs where player_ref=p.ref and created_at is not null)
    select jsonb_build_object('ref',p.ref,'alias',p.alias,'avatar',p.avatar,'shared',p.shared,
      'played',(select count(*) from mine),
      'history',coalesce((select jsonb_agg(h order by h.at desc) from (select game_key as game,score,created_at as at from mine order by created_at desc limit 20) h),'[]'),
      'bests',coalesce((select jsonb_object_agg(game_key,score) from (select distinct on(game_key) game_key,score from mine order by game_key,points desc,score asc) b),'{}')));
end $$;

create or replace function public.arcade_profile(nickname text, sprite text, visible boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare label text:=upper(trim(nickname)); needed integer;
begin
  if auth.uid() is null or label is null or length(label) not between 2 and 16 or label ~ '[[:cntrl:]]' or visible is null then raise exception 'Invalid profile'; end if;
  needed:=case when sprite in ('snake','rem_runner','dodge','maze','whack') then 0 when sprite='tetris' then 5 when sprite='pong' then 10 when sprite='simon' then 15 end;
  if needed is null or (select count(*) from public.arcade_runs r join public.arcade_players p on p.ref=r.player_ref where p.owner=auth.uid() and r.created_at is not null)<needed then raise exception 'Locked avatar'; end if;
  insert into public.arcade_players(owner,alias,avatar,shared) values(auth.uid(),label,sprite,visible)
  on conflict(owner) do update set alias=excluded.alias,avatar=excluded.avatar,shared=excluded.shared;
  return public.arcade_me();
end $$;

create or replace function public.arcade_card(player uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('alias',p.alias,'avatar',p.avatar,'played',
    (select count(*) from public.arcade_runs where player_ref=p.ref and created_at is not null))
  from public.arcade_players p where p.ref=player and p.shared;
$$;

-- Group account runs by opaque reference, guest runs by nickname, never by both.
create or replace view public.arcade_best_scores as
 select distinct on(game_key,player_ref,case when player_ref is null then player_name end)
 game_key,player_name,score,points,player_ref from public.arcade_runs where created_at is not null
 order by game_key,player_ref,case when player_ref is null then player_name end,points desc,score asc,created_at;
create or replace view public.arcade_month as
 with ranked as (
   select player_ref,case when player_ref is null then player_name end guest,game_key,player_name,created_at,points
   from public.arcade_runs where created_at>=date_trunc('month',now() at time zone 'America/Montevideo') at time zone 'America/Montevideo'
 ), best as (
   select player_ref,guest,game_key,max(points) points,max(created_at) latest,(array_agg(player_name order by created_at desc))[1] nickname
   from ranked group by player_ref,guest,game_key
 ) select (array_agg(nickname order by latest desc))[1] player_name,sum(points) total_score,count(*) games_played,player_ref
 from best group by player_ref,guest;
revoke all on function public.arcade_bind_player(), public.arcade_me(), public.arcade_profile(text,text,boolean), public.arcade_card(uuid) from public,anon,authenticated;
grant execute on function public.arcade_me(),public.arcade_profile(text,text,boolean) to authenticated;
grant execute on function public.arcade_card(uuid) to anon,authenticated;
commit;
