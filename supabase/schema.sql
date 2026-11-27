create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  interests text[] not null default '{}',
  is_test boolean not null default false
);

-- Private: each user can read only their own row.
create table reliability (
  user_id uuid primary key references profiles(id) on delete cascade,
  score int not null default 0,
  no_shows int not null default 0,
  blocked_until timestamptz
);

create table plans (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references profiles(id),
  activity text not null,
  category text not null check (category in ('sport','meal','study','board_game')),
  starts_at timestamptz not null,
  deadline timestamptz not null,
  area text not null,
  venue_note text,
  level text,
  capacity int not null check (capacity > 0),
  min_joiners int not null check (min_joiners > 0),
  needs_approval boolean not null default false,
  status text not null default 'open' check (status in ('open','confirmed','cancelled')),
  created_at timestamptz not null default now(),
  check (min_joiners <= capacity),
  check (deadline <= starts_at)
);

create table participations (
  plan_id uuid not null references plans(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  state text not null check (state in ('requested','joined','waitlisted','left')),
  queued_at timestamptz not null default clock_timestamp(),
  attended boolean,
  primary key (plan_id, user_id)
);

create table messages (
  id bigint generated always as identity primary key,
  plan_id uuid not null references plans(id) on delete cascade,
  user_id uuid not null references profiles(id),
  body text not null check (length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Internal: confirm or reopen a plan from its headcount. Caller holds the plan lock.
create function refresh_status(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare pl plans; n int;
begin
  select * into pl from plans where id = p;
  if pl.status = 'cancelled' then return; end if;
  select count(*) into n from participations where plan_id = p and state = 'joined';
  update plans set status = case
      when n >= pl.min_joiners then 'confirmed'
      when now() >= pl.deadline then 'cancelled'
      else 'open' end
    where id = p;
end $$;

create function join_plan(p uuid) returns text
language plpgsql security definer set search_path = public as $$
declare pl plans; me uuid := auth.uid(); cur text; n int; result text;
begin
  if me is null then raise exception 'not signed in'; end if;
  -- Row lock: simultaneous joins for the same plan run one at a time.
  select * into pl from plans where id = p for update;
  if not found then raise exception 'plan not found'; end if;
  if pl.status = 'cancelled' or now() >= pl.deadline then raise exception 'plan closed'; end if;
  if pl.host_id = me then raise exception 'host cannot join own plan'; end if;
  if exists (select 1 from reliability where user_id = me and blocked_until > now()) then
    raise exception 'joining is blocked';
  end if;
  select state into cur from participations where plan_id = p and user_id = me;
  if cur in ('requested','joined','waitlisted') then return cur; end if;
  select count(*) into n from participations where plan_id = p and state = 'joined';
  result := case when pl.needs_approval then 'requested'
                 when n < pl.capacity then 'joined'
                 else 'waitlisted' end;
  insert into participations (plan_id, user_id, state) values (p, me, result)
    on conflict (plan_id, user_id) do update set state = result, queued_at = clock_timestamp();
  perform refresh_status(p);
  return result;
end $$;

create function approve_request(p uuid, who uuid) returns text
language plpgsql security definer set search_path = public as $$
declare pl plans; n int; result text;
begin
  select * into pl from plans where id = p for update;
  if not found or pl.host_id is distinct from auth.uid() then raise exception 'only the host'; end if;
  if pl.status = 'cancelled' or now() >= pl.starts_at then raise exception 'plan closed'; end if;
  select count(*) into n from participations where plan_id = p and state = 'joined';
  result := case when n < pl.capacity then 'joined' else 'waitlisted' end;
  update participations set state = result where plan_id = p and user_id = who and state = 'requested';
  if not found then raise exception 'no pending request'; end if;
  perform refresh_status(p);
  return result;
end $$;

create function leave_plan(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare pl plans; me uuid := auth.uid(); cur text; nxt uuid;
begin
  select * into pl from plans where id = p for update;
  if not found or now() >= pl.starts_at then raise exception 'plan closed'; end if;
  select state into cur from participations where plan_id = p and user_id = me;
  if cur is null or cur = 'left' then return; end if;
  update participations set state = 'left' where plan_id = p and user_id = me;
  if cur = 'joined' and pl.status <> 'cancelled' then
    -- Higher private score first, then first come.
    select q.user_id into nxt from participations q
      left join reliability r on r.user_id = q.user_id
      where q.plan_id = p and q.state = 'waitlisted'
        and (r.blocked_until is null or r.blocked_until <= now())
      order by coalesce(r.score, 0) desc, q.queued_at limit 1;
    if nxt is not null then
      update participations set state = 'joined' where plan_id = p and user_id = nxt;
    end if;
  end if;
  perform refresh_status(p);
end $$;

-- Run every minute from a server job.
create function close_expired_plans() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from plans where status = 'open' and deadline <= now() for update loop
    perform refresh_status(r.id); n := n + 1;
  end loop;
  return n;
end $$;

-- 1st no-show: -1 point. 2nd: 2-week block. 4th: permanent (team can change this).
create function record_attendance(p uuid, who uuid, came boolean) returns void
language plpgsql security definer set search_path = public as $$
declare pl plans;
begin
  select * into pl from plans where id = p for update;
  if not found or pl.host_id is distinct from auth.uid() then raise exception 'only the host'; end if;
  if pl.status <> 'confirmed' or now() < pl.starts_at then raise exception 'not available yet'; end if;
  update participations set attended = came
    where plan_id = p and user_id = who and state = 'joined' and attended is null;
  if not found then raise exception 'nothing to record'; end if;
  if came then return; end if;
  insert into reliability as r (user_id, score, no_shows) values (who, -1, 1)
    on conflict (user_id) do update set score = r.score - 1, no_shows = r.no_shows + 1,
      blocked_until = case
        when r.no_shows + 1 >= 4 then 'infinity'::timestamptz
        when r.no_shows + 1 >= 2 then now() + interval '14 days'
        else r.blocked_until end;
end $$;

alter table profiles enable row level security;
alter table reliability enable row level security;
alter table plans enable row level security;
alter table participations enable row level security;
alter table messages enable row level security;

create policy read_profiles on profiles for select to authenticated using (true);
create policy add_own_profile on profiles for insert to authenticated with check (id = auth.uid());
create policy edit_own_profile on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy read_own_reliability on reliability for select to authenticated using (user_id = auth.uid());
create policy read_plans on plans for select to authenticated using (true);
create policy create_plans on plans for insert to authenticated
  with check (host_id = auth.uid() and status = 'open');
create policy read_participations on participations for select to authenticated using (true);

create function is_member(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from plans where id = p and host_id = auth.uid())
      or exists (select 1 from participations
                 where plan_id = p and user_id = auth.uid() and state = 'joined')
$$;
create policy read_messages on messages for select to authenticated using (is_member(plan_id));
create policy send_messages on messages for insert to authenticated
  with check (user_id = auth.uid() and is_member(plan_id));

revoke execute on all functions in schema public from public, anon;
revoke execute on function refresh_status(uuid), close_expired_plans() from authenticated;
grant execute on function join_plan(uuid), leave_plan(uuid), approve_request(uuid,uuid),
  record_attendance(uuid,uuid,boolean), is_member(uuid) to authenticated;
grant execute on function close_expired_plans() to service_role;

-- Table access (row level security above still applies).
grant usage on schema public to authenticated;
grant select on profiles, reliability, plans, participations, messages to authenticated;
grant insert on profiles, plans, messages to authenticated;
grant update (display_name, interests) on profiles to authenticated;

alter publication supabase_realtime add table plans, participations, messages;
