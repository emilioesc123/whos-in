# Who's In? (SEEM3680, Group 02)

Campus web app to fill short-notice activities: post a plan, people swipe to join,
it confirms at a minimum group size, and a waiting list refills cancellations.

## Deadlines (HKT)
- Tue 1 Dec: slides submitted on Blackboard (PPT or link)
- Wed 2 Dec: gather 14:45 at PCCW Tower lobby (IBM, Quarry Bay), smart casual.
  Group 2 presents 16:20-16:40, Track A. Live demo.
- December (TBD): final report

## Stack
Next.js (App Router, TypeScript, mobile-first), Supabase (Postgres, auth, realtime),
Vercel. Gen AI: NVIDIA-hosted LLM via LangChain, server side only.

## MVP (from the submitted proposal)
Must (live demo): AI plan writer with host review, swipe + list feed, join,
capacity / minimum / deadline status, waiting list promotion, test accounts.
Should: profile and interests, filters, host approval, group thread, reliability rules,
icebreaker.
If time: CUHK email sign-up, report and block.
Out: payments, live location, complex recommendations, ads, SheerID.

## Demo script
Assessor types a plan in plain English -> card appears -> team swipes in from phones
-> confirmed when last place fills (set minimum = capacity) -> one cancels
-> waiting-list member is promoted automatically.

## Data rules
- Schema: `supabase/schema.sql`. All joins, leaves and approvals go through its
  SQL functions. Never write to `participations` from the client.
- `capacity` and `min_joiners` count people besides the host.
- Reliability score is private. It only orders the waiting list.
- AI only extracts plan fields and suggests icebreakers. It never judges people.
- The model must leave missing fields empty, not invent them.

## Working rules
- One task per branch (`feat/<name>`), pull request into `main`, a teammate reviews.
- Pull `main` before starting. Do not edit another person's area without telling them.
- Schema changes: announce in the group chat first.
- No secrets in the repo.
- Label test accounts and simulated data as such. Never invent interview, test or
  pilot results; if not done, say so.
- The course encourages AI use with every output reviewed by us. Check facts, and
  each member writes and is credited for their own report sections.
- UI and docs in English.
