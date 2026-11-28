"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isActiveState, isExpired, myState, type Plan } from "@/lib/plans";
import { PlanList } from "./plan-list";
import { SwipeDeck } from "./swipe-deck";
import { usePlanActions, usePromotionNotice } from "./use-plan-actions";
import { useLivePlans, useNow } from "./use-live";

type Props = { initialPlans: Plan[]; userId: string; serverNow: number; initialError: string | null };

export function Feed({ initialPlans, userId, serverNow, initialError }: Props) {
  const router = useRouter();
  const now = useNow(serverNow);
  const { plans, error, refetch } = useLivePlans(initialPlans);
  const { join, leave, busy, toast, setToast } = usePlanActions(refetch);
  usePromotionNotice(plans, userId, setToast);
  const [view, setView] = useState<"swipe" | "list">("swipe");
  // Plans swiped away in this visit. Skips are not saved anywhere.
  const [skipped, setSkipped] = useState<Set<string>>(() => new Set());
  const [joining, setJoining] = useState<Set<string>>(() => new Set());

  // Swipe deck: joinable plans only. Hidden: expired, cancelled, hosted by me,
  // and plans I already joined, requested or am waiting for.
  const deck = plans.filter(
    (p) =>
      p.status !== "cancelled" &&
      !isExpired(p, now) &&
      p.host_id !== userId &&
      !isActiveState(myState(p, userId)) &&
      !skipped.has(p.id) &&
      !joining.has(p.id),
  );

  const without = (s: Set<string>, id: string) => {
    const n = new Set(s);
    n.delete(id);
    return n;
  };

  const onJoin = async (plan: Plan) => {
    setJoining((s) => new Set(s).add(plan.id));
    const ok = await join(plan.id);
    // join() waits for the refetch, so on success my new state already keeps the
    // card out of the deck. On failure it stays with the skipped ones.
    if (!ok) setSkipped((s) => new Set(s).add(plan.id));
    setJoining((s) => without(s, plan.id));
  };

  const shownError = error ?? initialError;

  return (
    <>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={view === "swipe"} className={view === "swipe" ? "on" : ""} onClick={() => setView("swipe")}>
          Swipe
        </button>
        <button role="tab" aria-selected={view === "list"} className={view === "list" ? "on" : ""} onClick={() => setView("list")}>
          List
        </button>
      </div>

      {shownError && <p className="error">Could not load plans: {shownError}</p>}

      {view === "swipe" ? (
        <SwipeDeck
          plans={deck}
          now={now}
          onJoin={onJoin}
          onSkip={(p) => setSkipped((s) => new Set(s).add(p.id))}
          onOpen={(p) => router.push(`/plans/${p.id}`)}
          onReset={() => setSkipped(new Set())}
          skippedCount={skipped.size}
        />
      ) : (
        <PlanList
          plans={plans}
          now={now}
          userId={userId}
          busy={busy}
          onLeave={(p) => leave(p.id, myState(p, userId))}
        />
      )}

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}
    </>
  );
}
