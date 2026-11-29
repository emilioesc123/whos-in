# Setup: Supabase, local dev, Vercel

Task 1 and the Supabase part of task 2. Nothing here needs a global install:
all packages live in `node_modules` (`npm install`).

## 1. Supabase project
1. Create a project at supabase.com (region: Singapore is closest to HK).
   Save the database password in your password manager, not in the repo.
2. **SQL Editor** -> New query -> paste all of `supabase/schema.sql` -> Run. Run it once only.
3. **Project Settings -> API** (or **API Keys**): copy
   - Project URL -> `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key (or the `sb_publishable_...` key) -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Never copy the `service_role` / secret key into any `NEXT_PUBLIC_` variable.
4. **Authentication -> Sign In / Providers**: keep Email enabled.
5. **Authentication -> URL Configuration**: Site URL = your Vercel production URL
   (after step 3 below); add `http://localhost:3000` to Redirect URLs.

## 2. Test accounts (task 2, labelled as test data)
1. **Authentication -> Users -> Add user -> Create new user** for each account,
   e.g. `test1@whosin.test` ... `test6@whosin.test`, all with the same password,
   and tick **Auto Confirm User**.
2. SQL Editor, create their profiles (marked `is_test`):
   ```sql
   insert into profiles (id, display_name, is_test)
   select id, 'Test ' || split_part(email, '@', 1), true
   from auth.users
   where email like '%@whosin.test'
   on conflict (id) do nothing;
   ```
3. Put the emails in `TEST_ACCOUNT_EMAILS` (comma-separated) and the shared password
   in `TEST_ACCOUNT_PASSWORD`. The login page then shows one-tap buttons.
   Anyone with the site URL can use those buttons, so use test accounts only for
   simulated data, and clear `TEST_ACCOUNT_PASSWORD` after the demo.

## 3. Local development
```bash
cp .env.example .env.local   # fill in the values, never commit it
npm install
npm run dev                  # http://localhost:3000
```
Open it on your phone: `npm run dev -- -H 0.0.0.0`, then `http://<laptop-ip>:3000`
on the same Wi-Fi.

## 4. Vercel
1. vercel.com -> Add New -> Project -> import `whos-in` from GitHub.
   Framework preset: Next.js (auto). Root directory: `./`. Keep default build settings.
2. **Environment Variables** (Production and Preview):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `TEST_ACCOUNT_EMAILS`, `TEST_ACCOUNT_PASSWORD`
   (later: `NVIDIA_API_KEY`, `NVIDIA_MODEL` for task 4).
3. Deploy. Production deploys follow `main`; every pull request gets a preview URL.
4. After changing any environment variable, redeploy (Deployments -> ... -> Redeploy).
   `NEXT_PUBLIC_` values are built into the bundle.
5. Copy the production URL into Supabase Site URL (section 1, step 5).

## 5. AI plan writer (task 4)
1. build.nvidia.com -> sign in -> pick a chat model (e.g. a Llama or Nemotron instruct
   model) -> **Get API Key**. Copy the model id shown in its code sample
   (e.g. `meta/llama-3.3-70b-instruct`).
2. Vercel -> Settings -> Environment Variables, type **Secret**:
   `NVIDIA_API_KEY` = the key, `NVIDIA_MODEL` = the model id. Then redeploy.
   Locally, put the same two lines in `.env.local`.
3. Open `/new`, type a plan, press **Fill the form with AI**, review, post.
   If the key or model is wrong, the page says so and the form still works by hand.

## 6. Deadline job (task 5)
Every minute, plans whose sign-up deadline has passed are closed: confirmed if they
reached the minimum, otherwise cancelled. It runs inside Supabase with pg_cron
(Vercel's free plan only allows a daily cron job).
1. Supabase -> SQL Editor -> New query -> paste `supabase/cron.sql` -> Run.
   If it says pg_cron is not available, first enable it in
   Database -> Extensions (search "pg_cron"), then run it again.
2. Wait two minutes, then run
   `select status, start_time from cron.job_run_details order by start_time desc limit 5;`
   Each row should say `succeeded`.

## 7. Open demo sign-up
The login page has **Create account**: name, any email (it can be made up) and a
password. No email is sent. The profile is created as a TEST account.
1. Vercel -> Settings -> Environment Variables: add `SUPABASE_SERVICE_ROLE_KEY`
   (type **Secret**, Production and Preview) with Supabase's **secret** /
   `service_role` key (Project Settings -> API Keys). Redeploy. With it, accounts
   are created already confirmed, so made-up domains work. Without it, Supabase's
   public sign-up is used, which rejects domains that cannot receive email.
   Never put this key in a `NEXT_PUBLIC_` variable or in the repo.
2. Supabase -> Authentication -> Rate Limits: raise "sign-ups and sign-ins" to a
   few hundred. Sign-ins run on Vercel's servers, so a whole room can count as
   one IP.
3. To close sign-up later, set `DEMO_SIGNUP=closed` in Vercel and redeploy.
   Existing accounts keep working.

## Code map
- `lib/supabase/client.ts`: browser client (Client Components, realtime).
- `lib/supabase/server.ts`: server client (Server Components, Server Actions).
- `lib/supabase/proxy.ts` + `proxy.ts`: refreshes the session each request and
  sends signed-out users to `/login`.
- `app/login`: email/password form and test-account buttons.
- `app/page.tsx` + `app/_feed/`: home feed (swipe deck, list with filters, plan card,
  realtime refetch, join via `join_plan`). `lib/plans.ts`: query, types, HK time helpers.
- Map view: `app/_feed/map-view.tsx` + `plan-map.tsx` (Leaflet, OpenStreetMap tiles, no API key).
  Plans have no coordinates, so `lib/places.ts` matches `area` / `venue_note` to known places
  (approximate). Add a row there for any new place name; unmatched plans show under the map.
- `app/plans/[id]`: plan details with live headcount and a Join button.
- `supabase/seed-test-plans.sql`: simulated `[TEST]` plans for the feed; re-run before a
  demo to refresh the times.
- `app/new` + `app/api/plan-writer` + `lib/plan-writer.ts`: AI plan writer. The model
  only fills a draft; the host reviews it and the server action inserts into `plans`.
- `lib/hkt.ts`: all form and model times are Hong Kong local time (UTC+8, no DST).
- Joins, leaves and approvals: call the SQL functions with `supabase.rpc(...)`.
  Never write to `participations` from the client.
