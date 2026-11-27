"use client";

import Link from "next/link";
import { STATE_LABEL, isActiveState, isExpired, myState, type Plan } from "@/lib/plans";
import { PlanCard } from "../../_feed/plan-card";
import { useJoin } from "../../_feed/use-join";
import { useLivePlan, useNow } from "../../_feed/use-live";

type Props = { initialPlan: Plan; userId: string; serverNow: number };

export function PlanDetail({ initialPlan, userId, serverNow }: Props) {
  const now = useNow(serverNow);
  const { plan, refetch } = useLivePlan(initialPlan);
  const { join, pending, toast } = useJoin(refetch);

  const mine = myState(plan, userId);
  const hosting = plan.host_id === userId;
  const canJoin = !hosting && !isActiveState(mine) && plan.status !== "cancelled" && !isExpired(plan, now);
  const joined = plan.participations.filter((p) => p.state === "joined");

  return (
    <>
      <header className="row">
        <Link href="/" className="button secondary small back">
          ← Feed
        </Link>
      </header>

      <PlanCard plan={plan} now={now} mine={mine} hosting={hosting} />

      <section className="card">
        <h2>Who&apos;s in ({joined.length})</h2>
        {joined.length === 0 ? (
          <p className="muted">Nobody yet. Be the first.</p>
        ) : (
          <ul className="people">
            {joined.map((p) => (
              <li key={p.user_id}>
                {p.profile?.display_name ?? "Someone"}
                {p.user_id === userId && " (you)"}
              </li>
            ))}
          </ul>
        )}
      </section>

      {canJoin && (
        <button className="button" disabled={pending} onClick={() => join(plan.id)}>
          {pending ? "Joining..." : "Join this plan"}
        </button>
      )}
      {!canJoin && mine && isActiveState(mine) && (
        <p className="muted center">Your status: {STATE_LABEL[mine]}</p>
      )}

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}
    </>
  );
}
