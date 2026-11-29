-- Chat reactions and plan memories (photos after a plan).
-- Run ONCE in the Supabase SQL Editor, after schema.sql. Safe to run again.
-- The app works without it: reactions and memories stay hidden until it has run.
-- Uses is_member(plan) from schema.sql: the host or a joined person.

-- 1) Reactions on chat messages ---------------------------------------------
create table if not exists message_reactions (
  message_id bigint not null references messages(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  emoji text not null check (emoji in ('heart', 'joy', 'thumbs', 'fire', 'wow', 'clap')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
alter table message_reactions enable row level security;
-- Deletes carry the whole old row to realtime listeners (to know which message).
alter table message_reactions replica identity full;

drop policy if exists read_reactions on message_reactions;
create policy read_reactions on message_reactions for select to authenticated
  using (exists (select 1 from messages m where m.id = message_id and is_member(m.plan_id)));
drop policy if exists add_reaction on message_reactions;
create policy add_reaction on message_reactions for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from messages m where m.id = message_id and is_member(m.plan_id)));
drop policy if exists remove_own_reaction on message_reactions;
create policy remove_own_reaction on message_reactions for delete to authenticated
  using (user_id = auth.uid());
grant select, insert, delete on message_reactions to authenticated;

-- 2) Plan memories ----------------------------------------------------------
create table if not exists plan_memories (
  id bigint generated always as identity primary key,
  plan_id uuid not null references plans(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  path text not null unique,           -- memories/<plan id>/<user id>/<file>
  caption text check (caption is null or length(caption) <= 140),
  created_at timestamptz not null default now()
);
alter table plan_memories enable row level security;

-- Only people from the plan see its memories; they can add once it has started.
drop policy if exists read_memories on plan_memories;
create policy read_memories on plan_memories for select to authenticated
  using (is_member(plan_id));
drop policy if exists add_memory on plan_memories;
create policy add_memory on plan_memories for insert to authenticated
  with check (user_id = auth.uid() and is_member(plan_id)
    -- The file must be in your own folder of this plan: <plan id>/<your id>/...
    and path like plan_id::text || '/' || auth.uid()::text || '/%'
    and exists (select 1 from plans p where p.id = plan_id and p.starts_at <= now()));
drop policy if exists remove_own_memory on plan_memories;
create policy remove_own_memory on plan_memories for delete to authenticated
  using (user_id = auth.uid());
grant select, insert, delete on plan_memories to authenticated;

-- Private bucket: files are read through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memories', 'memories', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Path: <plan id>/<user id>/<file>. The plan id is checked as a uuid first.
drop policy if exists "memories: read plan" on storage.objects;
create policy "memories: read plan" on storage.objects for select to authenticated
  using (bucket_id = 'memories'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "memories: upload own" on storage.objects;
create policy "memories: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'memories'
    and (storage.foldername(name))[2] = auth.uid()::text
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and is_member(((storage.foldername(name))[1])::uuid)
    -- Same rule as plan_memories: photos only once the plan has started.
    and exists (select 1 from plans p
                where p.id = ((storage.foldername(name))[1])::uuid and p.starts_at <= now()));
drop policy if exists "memories: delete own" on storage.objects;
create policy "memories: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and (storage.foldername(name))[2] = auth.uid()::text);

-- 3) Realtime ---------------------------------------------------------------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'message_reactions') then
    alter publication supabase_realtime add table message_reactions;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'plan_memories') then
    alter publication supabase_realtime add table plan_memories;
  end if;
end $$;
