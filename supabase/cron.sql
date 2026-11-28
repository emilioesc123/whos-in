-- Deadline job (task 5): every minute, close plans whose sign-up deadline passed.
-- close_expired_plans() is in schema.sql: a plan that reached its minimum stays
-- 'confirmed', one that did not becomes 'cancelled'. Realtime pushes the change
-- to every phone.
--
-- Run once in the Supabase SQL Editor, after schema.sql. Safe to run again:
-- scheduling a job with the same name replaces it.
-- Not run in supabase/tests (pg_cron is not available in the local test database).

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'close-expired-plans',
  '* * * * *',
  $$select public.close_expired_plans()$$
);

-- Check that it is scheduled:
--   select jobname, schedule, active from cron.job;
-- Check the last runs (status should be 'succeeded'):
--   select status, return_message, start_time from cron.job_run_details
--   order by start_time desc limit 5;
-- Stop it:
--   select cron.unschedule('close-expired-plans');
