-- SIMULATED TEST DATA for the feed (task 3). Not real plans or users.
-- Run in the Supabase SQL Editor AFTER the test accounts and their profiles exist
-- (docs/SETUP.md section 2). Safe to run again: it deletes the old [TEST] plans first.
-- Times are relative to now(), so re-run it before a demo to refresh them.
-- It only inserts plans. Joins happen in the app through join_plan().

delete from plans where activity like '[TEST]%';

with hosts as (
  select id, row_number() over (order by display_name) - 1 as n, count(*) over () as total
  from profiles
  where is_test
),
seed (k, activity, category, starts_in, deadline_in, area, venue_note, level,
      capacity, min_joiners, needs_approval, status) as (
  values
  (0, '[TEST] Basketball 3v3',           'sport',      '3 hours',  '2 hours',  'CUHK Sports Centre', 'Outdoor court B', 'Casual',       5, 5, false, 'open'),
  (1, '[TEST] Dim sum lunch',            'meal',       '20 hours', '18 hours', 'Shatin',             'Near the MTR',    null,           3, 2, false, 'open'),
  (2, '[TEST] Study group: SEEM3680',    'study',      '5 hours',  '4 hours',  'University Library', 'Level 2 rooms',   null,           4, 2, false, 'open'),
  (3, '[TEST] Board games night',        'board_game', '26 hours', '24 hours', 'Chung Chi College',  'Common room',     'Beginners ok', 6, 3, false, 'open'),
  (4, '[TEST] Badminton doubles',        'sport',      '2 hours',  '1 hour',   'CUHK Sports Centre', 'Hall court 3',    'Intermediate', 3, 3, true,  'open'),
  (5, '[TEST] Hotpot dinner (2 places)', 'meal',       '6 hours',  '5 hours',  'Tai Wai',            null,              null,           2, 2, false, 'open'),
  (6, '[TEST] Hike to Ma On Shan',       'sport',      '2 days',   '1 day',    'Ma On Shan',         'Meet at exit A',  'Fit',          8, 4, false, 'open'),
  -- These two must NOT appear in the swipe deck:
  (7, '[TEST] Expired: deadline passed', 'sport',      '1 hour',   '-10 minutes', 'Campus',          null,              null,           4, 2, false, 'open'),
  (8, '[TEST] Cancelled plan',           'meal',       '4 hours',  '3 hours',  'Campus',             null,              null,           4, 2, false, 'cancelled')
)
insert into plans (host_id, activity, category, starts_at, deadline, area, venue_note, level,
                   capacity, min_joiners, needs_approval, status)
select h.id, s.activity, s.category,
       now() + s.starts_in::interval, now() + s.deadline_in::interval,
       s.area, s.venue_note, s.level, s.capacity, s.min_joiners, s.needs_approval, s.status
from seed s
join hosts h on h.n = s.k % h.total;

-- Check: one row per plan, with its host.
select p.activity, pr.display_name as host, p.status,
       p.starts_at at time zone 'Asia/Hong_Kong' as starts_hkt
from plans p join profiles pr on pr.id = p.host_id
where p.activity like '[TEST]%'
order by p.starts_at;

-- Remove all test plans (their participations go with them):
-- delete from plans where activity like '[TEST]%';
