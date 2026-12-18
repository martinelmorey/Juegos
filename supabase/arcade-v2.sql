-- Apply after schema.sql. Preserve old submissions but isolate the new season.
begin;
revoke insert,update,delete on public.score_submissions from public,anon,authenticated;
drop policy if exists "Public can submit valid scores" on public.score_submissions;
create table if not exists public.arcade_runs(
 id uuid primary key default gen_random_uuid(), game_key text not null,
 started_at timestamptz not null default now(), created_at timestamptz,
 player_name text, score int check(score between 0 and 1000000),
 points int generated always as (case game_key when 'memory' then greatest(1,10000/score) when 'reaction' then greatest(1,100000/score) else score end) stored
);
alter table public.arcade_runs enable row level security;
revoke all on public.arcade_runs from public, anon, authenticated;
create index if not exists arcade_pending on public.arcade_runs(started_at) where created_at is null;
create index if not exists arcade_best on public.arcade_runs(game_key, player_name, points desc) where created_at is not null;
create or replace function public.arcade_start(game text) returns uuid language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
 if game is null or game not in ('tetris','snake','pong','breakout','memory','merge','dodge','connect','whack','reaction','tic','simon','rps','math','maze','platformer','rem_runner') then raise exception 'Unknown game'; end if;
 delete from public.arcade_runs where created_at is null and started_at<now()-interval '4 hours';
 insert into public.arcade_runs(game_key) values(game) returning id into ticket;
 return ticket;
end $$;
create or replace function public.arcade_finish(ticket uuid, nickname text, result integer) returns boolean language plpgsql security definer set search_path='' as $$
declare g text; age_ms numeric; player text:=upper(trim(nickname));
begin
 select game_key,extract(epoch from (now()-started_at))*1000 into g,age_ms from public.arcade_runs where id=ticket and created_at is null for update;
 if not found or player is null or length(player) not between 2 and 16 or player ~ '[[:cntrl:]]' or result is null or result not between 0 and 1000000 or age_ms not between 0 and 14400000 then return false; end if;
 if not (case g
 when 'pong' then result<=7 and age_ms>=3000
 when 'connect' then result in (0,1,3) and age_ms>=800
 when 'tic' then result in (0,1,3) and age_ms>=400
 when 'memory' then result between 8 and 5000 and age_ms>=result*100
 when 'reaction' then result between 80 and 60000 and age_ms>=result
 when 'math' then result<=10
 when 'maze' then result<=3000
 when 'rps' then result<=3
 when 'snake' then result<=397 and age_ms>=result*65
 when 'dodge' then result<=age_ms*.018+10
 when 'breakout' then result<=450 and result%10=0
 when 'merge' then result<=50000 and result%4=0
 when 'simon' then result between 0 and 200 and age_ms>=result*300
 when 'whack' then age_ms>=28500 and result<=500000
 when 'platformer' then result between 500 and 900 and result%100=0
 when 'rem_runner' then result<=50000 and age_ms>=1500
 when 'tetris' then result<=5000+age_ms*3
 else false end) then return false; end if;
 update public.arcade_runs set player_name=player,score=result,created_at=now() where id=ticket;
 return true;
end $$;
create or replace view public.arcade_best_scores as
 select distinct on(game_key,player_name) game_key,player_name,score,points from public.arcade_runs where created_at is not null
 order by game_key,player_name,points desc,score asc,created_at;
create or replace view public.arcade_month as
 select player_name,sum(best) as total_score,count(*) as games_played from (
 select player_name,game_key,max(points) as best from public.arcade_runs where created_at>=date_trunc('month',now() at time zone 'America/Montevideo') at time zone 'America/Montevideo' group by player_name,game_key) t group by player_name;
revoke all on function public.arcade_start(text), public.arcade_finish(uuid,text,integer) from public;
grant execute on function public.arcade_start(text), public.arcade_finish(uuid,text,integer) to anon,authenticated;
grant select on public.arcade_best_scores,public.arcade_month to anon,authenticated;
commit;
