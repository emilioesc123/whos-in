-- Social profile (profile photo, favourite song) and friends (mutual "+").
-- Run ONCE in the Supabase SQL Editor, after schema.sql. Safe to run again.
-- The app works without it: these features stay hidden until it has run.
-- Announced in the group chat / PR before running (schema change).

-- 1) Profile extras ---------------------------------------------------------
alter table profiles add column if not exists avatar_url text;
-- { "trackId": 1, "title": "...", "artist": "...", "artwork": "https://...", "preview": "https://..." }
alter table profiles add column if not exists favorite_song jsonb;

-- Users may already update display_name and interests; add the new columns.
grant update (display_name, interests, avatar_url, favorite_song) on profiles to authenticated;

-- 2) Profile photos in Storage ----------------------------------------------
-- Public bucket: anyone with the link can see a photo (they show in plans).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Each user writes only inside their own folder: avatars/<user id>/...
drop policy if exists "avatars: upload own" on storage.objects;
create policy "avatars: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
-- Uploads use upsert (replace the old photo), and Supabase Storage needs
-- SELECT as well as INSERT and UPDATE for that. Reading is limited to your own
-- folder; everyone else sees photos through the public URL.
drop policy if exists "avatars: read own" on storage.objects;
create policy "avatars: read own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: update own" on storage.objects;
create policy "avatars: update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3) Friends: a "+" from each side makes a friendship ----------------------
create table if not exists connections (
  from_id uuid not null references profiles(id) on delete cascade,
  to_id uuid not null references profiles(id) on delete cascade,
  plan_id uuid references plans(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
alter table connections enable row level security;

-- You see the "+" you gave and the ones you got. Writes only via connect_with().
drop policy if exists read_own_connections on connections;
create policy read_own_connections on connections for select to authenticated
  using (from_id = auth.uid() or to_id = auth.uid());
grant select on connections to authenticated;

-- Give a "+" to someone you were in a confirmed plan with (host or joined).
-- Returns 'friends' when they had already given you one, else 'sent'.
create or replace function connect_with(p uuid, who uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pl plans;
begin
  if me is null then raise exception 'not signed in'; end if;
  if who = me then raise exception 'not yourself'; end if;
  select * into pl from plans where id = p;
  if not found or pl.status <> 'confirmed' then raise exception 'only after a confirmed plan'; end if;
  if not (pl.host_id = me or exists (select 1 from participations where plan_id = p and user_id = me and state = 'joined'))
     or not (pl.host_id = who or exists (select 1 from participations where plan_id = p and user_id = who and state = 'joined')) then
    raise exception 'not in this plan together';
  end if;
  insert into connections (from_id, to_id, plan_id) values (me, who, p) on conflict (from_id, to_id) do nothing;
  if exists (select 1 from connections where from_id = who and to_id = me) then return 'friends'; end if;
  return 'sent';
end $$;

revoke execute on function connect_with(uuid, uuid) from public, anon;
grant execute on function connect_with(uuid, uuid) to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'connections') then
    alter publication supabase_realtime add table connections;
  end if;
end $$;

-- Optional, SIMULATED TEST DATA: favourite songs for two test accounts so the
-- demo shows records. Track data (title, artist, album art, 30 s preview) comes
-- from Apple's public iTunes Search API, looked up on 2026-11-28.
update profiles set favorite_song = s.song
from (values
  ('test1@whosin.test', '{"trackId":1406109863,"title":"God''s Plan","artist":"Drake","artwork":"https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/bb/6d/8f/bb6d8f67-6d04-10b5-dd62-eb5809ac54fc/00602567879152.rgb.jpg/300x300bb.jpg","preview":"https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/c6/4a/be/c64abe74-adb4-cff5-005d-0fab3d72a806/mzaf_10276154697254415719.plus.aac.p.m4a"}'::jsonb),
  ('test2@whosin.test', '{"trackId":1440843496,"title":"One Dance (feat. Wizkid & Kyla)","artist":"Drake","artwork":"https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/95/f5/87/95f587f7-21c3-d5f9-d81a-4350f9caa020/16UMGIM27643.rgb.jpg/300x300bb.jpg","preview":"https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/ed/1b/68/ed1b680f-8ae3-0cbf-c249-0aff56cc96fe/mzaf_17999620630731562813.plus.aac.p.m4a"}'::jsonb)
) as s(email, song)
join auth.users u on u.email = s.email
where profiles.id = u.id and profiles.is_test and profiles.favorite_song is null;
