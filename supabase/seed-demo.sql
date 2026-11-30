-- SIMULATED DEMO DATA for the presentation. Not real plans, people or chats.
-- Uses only the six team test accounts (test1..test6@whosin.test).
-- Run in the Supabase SQL Editor AFTER schema.sql, social.sql and
-- reactions-memories.sql, and after the test accounts and their profiles exist.
--
-- Times are real clock times in Hong Kong (e.g. today 19:00, tomorrow 14:00), so
-- run it on the morning of the demo. Safe to run again:
--   * Upcoming [TEST] plans are deleted and recreated, so their times are fresh.
--   * Past [TEST] plans from this file are kept, so photos added to their
--     Memories survive. (Do NOT run seed-test-plans.sql after adding photos:
--     it deletes every [TEST] plan.)
--
-- test1 is left out of every upcoming plan, so it can join anything live.
-- test1 is in all four past plans, so Me -> Memories shows albums for it.
-- Joins are written directly here (SQL Editor, admin), only to set up the demo;
-- the app itself still joins only through join_plan().

-- day: 0 = today, 1 = tomorrow, -1 = yesterday (Hong Kong). at: HK clock time.
-- before: how long before the start sign-ups close.
-- An upcoming time that has already passed today moves to tomorrow.
create or replace function pg_temp.demo_plan(
  u uuid[], host int, activity text, category text, day int, at time, before interval,
  area text, venue text, level text, cap int, minj int, approval boolean,
  joined int[] default '{}', waiting int[] default '{}', requested int[] default '{}'
) returns uuid language plpgsql as $$
declare p uuid; i int; k int := 0; s timestamptz; d timestamptz;
begin
  s := (((now() at time zone 'Asia/Hong_Kong')::date + day) + at) at time zone 'Asia/Hong_Kong';
  if day >= 0 and s < now() + interval '45 minutes' then s := s + interval '1 day'; end if;
  d := s - before;
  if day >= 0 and d < now() + interval '20 minutes' then d := now() + interval '20 minutes'; end if;
  insert into plans (host_id, activity, category, starts_at, deadline, area, venue_note, level,
                     capacity, min_joiners, needs_approval, created_at)
  values (u[host], activity, category, s, d, area, venue, level,
          cap, minj, approval, least(now(), d) - interval '6 hours')
  returning id into p;
  foreach i in array joined loop
    k := k + 1;
    insert into participations (plan_id, user_id, state, queued_at)
    values (p, u[i], 'joined', least(now(), d) - make_interval(mins => 300 - k * 25));
  end loop;
  foreach i in array waiting loop
    k := k + 1;
    insert into participations (plan_id, user_id, state, queued_at)
    values (p, u[i], 'waitlisted', least(now(), d) - make_interval(mins => 300 - k * 25));
  end loop;
  foreach i in array requested loop
    k := k + 1;
    insert into participations (plan_id, user_id, state, queued_at)
    values (p, u[i], 'requested', least(now(), d) - make_interval(mins => 300 - k * 25));
  end loop;
  perform refresh_status(p);
  return p;
end $$;

create or replace function pg_temp.demo_msg(u uuid[], p uuid, who int, body text, ago interval)
returns bigint language sql as $$
  insert into messages (plan_id, user_id, body, created_at)
  values (p, u[who], body, now() - ago) returning id
$$;

-- Reactions only if reactions-memories.sql has been run.
create or replace function pg_temp.demo_react(u uuid[], m bigint, who int, emoji text)
returns void language plpgsql as $$
begin
  if to_regclass('public.message_reactions') is null then return; end if;
  execute 'insert into message_reactions (message_id, user_id, emoji) values ($1, $2, $3) on conflict do nothing'
    using m, u[who], emoji;
end $$;

do $$
declare
  u uuid[];
  p uuid;
  m bigint;
begin
  select array_agg(pr.id order by au.email) into u
  from profiles pr join auth.users au on au.id = pr.id
  where pr.is_test and au.email ~ '^test[1-6]@whosin\.test$';
  if coalesce(array_length(u, 1), 0) < 6 then
    raise exception 'Need the six test accounts test1..test6@whosin.test with profiles (found %).',
      coalesce(array_length(u, 1), 0);
  end if;

  -- Fresh upcoming plans every run (their chats and joins go with them).
  delete from plans where activity like '[TEST]%' and starts_at > now();

  -- ---------------- Upcoming ----------------
  -- 1 place left to confirm.
  p := pg_temp.demo_plan(u, 2, '[TEST] Badminton doubles', 'sport', 0, '19:00', '2 hours',
    'CUHK Sports Centre', 'Hall court 3', 'Intermediate', 3, 3, false, '{3}');

  p := pg_temp.demo_plan(u, 3, '[TEST] Hotpot dinner', 'meal', 0, '20:00', '3 hours',
    'Tai Wai', 'Near exit A', null, 4, 3, false, '{4,5}');
  m := pg_temp.demo_msg(u, p, 3, 'Booked a table for 5 at 7:30 🍲', '3 hours');
  perform pg_temp.demo_react(u, m, 4, 'fire');
  perform pg_temp.demo_react(u, m, 5, 'heart');
  m := pg_temp.demo_msg(u, p, 4, 'Spicy or half-half?', '2 hours 50 minutes');
  m := pg_temp.demo_msg(u, p, 5, 'Half-half please 😅', '2 hours 45 minutes');
  perform pg_temp.demo_react(u, m, 3, 'joy');
  m := pg_temp.demo_msg(u, p, 3, 'Half-half it is. One more person and we are confirmed!', '2 hours 40 minutes');

  -- Already confirmed (minimum 2).
  p := pg_temp.demo_plan(u, 4, '[TEST] SEEM3680 revision session', 'study', 1, '14:00', '4 hours',
    'CUHK University Library', 'Level 2 group rooms', null, 5, 2, false, '{2,5,6}');
  m := pg_temp.demo_msg(u, p, 4, 'I''ll bring last year''s questions', '1 hour');
  perform pg_temp.demo_react(u, m, 2, 'thumbs');
  perform pg_temp.demo_react(u, m, 6, 'clap');

  p := pg_temp.demo_plan(u, 5, '[TEST] Mahjong night', 'board_game', 1, '20:00', '4 hours',
    'Chung Chi College', 'Common room', 'Beginners ok', 3, 3, false, '{2,6}');

  p := pg_temp.demo_plan(u, 6, '[TEST] Sunset hike', 'sport', 2, '16:30', '1 day',
    'Ma On Shan', 'Meet at Ma On Shan MTR exit A', 'Fit', 8, 4, false, '{2,3,4}');

  p := pg_temp.demo_plan(u, 2, '[TEST] Dim sum brunch', 'meal', 1, '11:00', '12 hours',
    'Sha Tin', 'New Town Plaza', null, 4, 2, false);

  -- 1 more to confirm.
  p := pg_temp.demo_plan(u, 3, '[TEST] Basketball 3v3', 'sport', 0, '18:00', '1 hour',
    'CUHK Sports Centre', 'Outdoor court B', 'Casual', 5, 5, false, '{2,4,5,6}');
  m := pg_temp.demo_msg(u, p, 3, 'Need ONE more for full courts 🏀', '40 minutes');
  perform pg_temp.demo_react(u, m, 4, 'fire');
  m := pg_temp.demo_msg(u, p, 6, 'I can bring a ball', '35 minutes');
  perform pg_temp.demo_react(u, m, 3, 'heart');

  -- Full, confirmed, with a waiting list.
  p := pg_temp.demo_plan(u, 4, '[TEST] Catan & coffee', 'board_game', 2, '15:00', '1 day',
    'New Asia College', 'Student lounge', null, 3, 2, false, '{2,5,6}', '{3}');
  m := pg_temp.demo_msg(u, p, 4, 'Full house! Waiting list moves up if someone drops ☕', '2 hours');
  perform pg_temp.demo_react(u, m, 5, 'thumbs');

  p := pg_temp.demo_plan(u, 5, '[TEST] Late-night supper', 'meal', 0, '23:00', '2 hours',
    'Fo Tan', null, null, 3, 2, false, '{3,6}');

  -- Needs host approval, one request waiting.
  p := pg_temp.demo_plan(u, 6, '[TEST] Table tennis rally', 'sport', 1, '17:00', '3 hours',
    'CUHK Sports Centre', 'Table tennis room', 'Any level', 2, 1, true, '{}', '{}', '{4}');

  p := pg_temp.demo_plan(u, 2, '[TEST] Cantonese-English exchange', 'study', 1, '18:30', '3 hours',
    'United College', 'Cafe area', null, 6, 3, false, '{3,4}');

  p := pg_temp.demo_plan(u, 3, '[TEST] Coding jam: build a web app', 'study', 2, '14:00', '1 day',
    'Science Park', null, 'Beginners welcome', 6, 2, false, '{5}');

  -- ---------------- Past (kept between runs, for Memories) ----------------
  if not exists (select 1 from plans where activity = '[TEST] Football 5-a-side') then
    p := pg_temp.demo_plan(u, 2, '[TEST] Football 5-a-side', 'sport', -1, '17:00', '2 hours',
      'CUHK campus', 'Main football field', 'Casual', 4, 4, false, '{1,3,4,5}');
    m := pg_temp.demo_msg(u, p, 2, 'Great game everyone ⚽ same time next week?', '20 hours');
    perform pg_temp.demo_react(u, m, 1, 'fire');
    perform pg_temp.demo_react(u, m, 4, 'thumbs');
    m := pg_temp.demo_msg(u, p, 1, 'I''m in! Adding the photos to Memories', '19 hours');
    perform pg_temp.demo_react(u, m, 2, 'heart');
  end if;

  if not exists (select 1 from plans where activity = '[TEST] Hotpot night') then
    p := pg_temp.demo_plan(u, 3, '[TEST] Hotpot night', 'meal', -2, '19:30', '3 hours',
      'Tai Wai', null, null, 3, 2, false, '{1,2,6}');
    m := pg_temp.demo_msg(u, p, 6, 'Too full to move 😂', '1 day 20 hours');
    perform pg_temp.demo_react(u, m, 1, 'joy');
    perform pg_temp.demo_react(u, m, 3, 'joy');
  end if;

  if not exists (select 1 from plans where activity = '[TEST] Board games marathon') then
    p := pg_temp.demo_plan(u, 4, '[TEST] Board games marathon', 'board_game', -3, '19:00', '4 hours',
      'Chung Chi College', 'Common room', 'Beginners ok', 4, 3, false, '{1,2,5}');
  end if;

  if not exists (select 1 from plans where activity = '[TEST] Ma On Shan hike') then
    p := pg_temp.demo_plan(u, 5, '[TEST] Ma On Shan hike', 'sport', -5, '08:30', '1 day',
      'Ma On Shan', 'Meet at exit A', 'Fit', 5, 3, false, '{1,3,6}');
  end if;

  -- Everyone showed up to the past plans (for badges). Sets attendance only;
  -- the private reliability score is not touched.
  update participations pa set attended = true
  from plans pl
  where pl.id = pa.plan_id and pl.activity like '[TEST]%' and pl.starts_at < now()
    and pa.state = 'joined' and pa.attended is null;

  -- Interests, so "For you" has something to rank.
  update profiles set interests = v.i
  from (values (2, '{Basketball,Hotpot,Board games}'::text[]),
               (3, '{Badminton,Dim sum,Study group}'::text[]),
               (4, '{Hiking,Mahjong,Coding}'::text[]),
               (5, '{Football,Late-night food,Cards}'::text[]),
               (6, '{Table tennis,Coffee,Languages}'::text[])) as v(k, i)
  where profiles.id = u[v.k] and profiles.interests = '{}';
end $$;

-- Check: the demo plans with their headcount, and a link to each one.
-- Past plans are not listed in the feed: open their link to add Memories photos.
select case when p.starts_at < now() then 'past: add photos' else 'upcoming' end as kind,
       p.activity, p.status,
       to_char(p.starts_at at time zone 'Asia/Hong_Kong', 'Dy DD Mon HH24:MI') as starts_hkt,
       count(*) filter (where pa.state = 'joined') as joined, p.capacity,
       count(*) filter (where pa.state = 'waitlisted') as waiting,
       'https://whos-in-delta.vercel.app/plans/' || p.id as link
from plans p left join participations pa on pa.plan_id = p.id
where p.activity like '[TEST]%'
group by p.id order by p.starts_at < now() desc, p.starts_at;
