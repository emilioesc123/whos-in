#!/usr/bin/env bash
# Uses a throwaway local database named whosin_test (drops it first).
set -euo pipefail
cd "$(dirname "$0")"
DB=whosin_test
dropdb --if-exists $DB; createdb $DB
q() { psql -d $DB -v ON_ERROR_STOP=1 -qtA "$@"; }
q -f stub.sql >/dev/null; q -f ../schema.sql >/dev/null
uid() { printf '00000000-0000-0000-0000-%012d' "$1"; }
for i in $(seq 1 12); do
  q -c "insert into auth.users values ('$(uid $i)'); insert into profiles(id,display_name,is_test) values ('$(uid $i)','Test $i',true)"
done
mk() { q -c "insert into plans(host_id,activity,category,starts_at,deadline,area,capacity,min_joiners)
  values ('$(uid 1)','Basketball','sport',now()+interval '2h',now()+interval '1h','Campus',$1,$2) returning id"; }
as() { q -c "set test.uid='$(uid $1)'" -c "set role authenticated" -c "$2"; }
check() { [ "$2" = "$3" ] && echo "ok   $1" || { echo "FAIL $1: got '$2', want '$3'"; exit 1; }; }
count() { q -c "select count(*) from participations where plan_id='$1' and state='$2'"; }
status() { q -c "select status from plans where id='$1'"; }

P=$(mk 3 3)
as 2 "select join_plan('$P')" >/dev/null; as 3 "select join_plan('$P')" >/dev/null
check "open below minimum" "$(status $P)" open
check "last place joins" "$(as 4 "select join_plan('$P')")" joined
check "confirmed" "$(status $P)" confirmed
check "next is waitlisted" "$(as 5 "select join_plan('$P')")" waitlisted
as 2 "select leave_plan('$P')" >/dev/null
check "waitlist promoted" "$(q -c "select state from participations where plan_id='$P' and user_id='$(uid 5)'")" joined
check "still confirmed" "$(status $P)" confirmed

R=$(mk 1 1)
for i in $(seq 2 12); do as $i "select join_plan('$R')" >/dev/null & done; wait
check "race: one winner" "$(count $R joined)" 1
check "race: rest waitlisted" "$(count $R waitlisted)" 10

E=$(mk 3 2)
q -c "update plans set deadline=now()-interval '1s' where id='$E'"
q -c "select close_expired_plans()" >/dev/null
check "expired plan cancelled" "$(status $E)" cancelled

as 2 "insert into participations(plan_id,user_id,state) values ('$E','$(uid 2)','joined')" 2>/dev/null && r=allowed || r=denied
check "no direct writes" "$r" denied
as 2 "select close_expired_plans()" >/dev/null 2>&1 && r=allowed || r=denied
check "job not callable by users" "$r" denied

A=$(mk 2 1); B=$(mk 2 1)
for X in $A $B; do
  as 6 "select join_plan('$X')" >/dev/null
  q -c "update plans set deadline=now()-interval '2h', starts_at=now()-interval '1h' where id='$X'"
  as 1 "select record_attendance('$X','$(uid 6)',false)" >/dev/null
done
check "two no-shows block" "$(q -c "select blocked_until > now() from reliability where user_id='$(uid 6)'")" t
check "score is private" "$(as 7 "select count(*) from reliability")" 0
echo "all tests passed"
