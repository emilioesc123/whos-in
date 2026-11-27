"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  approveMessage,
  joinMessage,
  myState,
  rpcErrorMessage,
  type ParticipationState,
  type Plan,
} from "@/lib/plans";

export type Toast = { text: string; tone: "good" | "info" | "bad" };

// Join, leave and approve go only through the SQL functions
// (join_plan, leave_plan, approve_request). Never write participations here.
// `busy` holds a key per running action, e.g. "leave:<planId>".
export function usePlanActions(onDone?: () => Promise<void>) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const track = async <T,>(key: string, run: () => Promise<T>) => {
    setBusy((s) => new Set(s).add(key));
    try {
      return await run();
    } finally {
      setBusy((s) => {
        const n = new Set(s);
        n.delete(key);
        return n;
      });
    }
  };

  const join = (planId: string) =>
    track(`join:${planId}`, async () => {
      const { data, error } = await createClient().rpc("join_plan", { p: planId });
      if (error) {
        setToast({ text: rpcErrorMessage(error.message, "join"), tone: "bad" });
        return false;
      }
      const result = String(data);
      setToast({ text: joinMessage(result), tone: result === "joined" ? "good" : "info" });
      await onDone?.();
      return true;
    });

  // `was` is my state before leaving, only used for the message.
  const leave = (planId: string, was: ParticipationState | null) =>
    track(`leave:${planId}`, async () => {
      const { error } = await createClient().rpc("leave_plan", { p: planId });
      if (error) {
        setToast({ text: rpcErrorMessage(error.message, "leave"), tone: "bad" });
        return false;
      }
      setToast({
        text:
          was === "joined"
            ? "You left. If someone is on the waiting list, they take your place."
            : was === "requested"
              ? "Request withdrawn."
              : "You left the waiting list.",
        tone: "info",
      });
      await onDone?.();
      return true;
    });

  const approve = (planId: string, userId: string, name: string) =>
    track(`approve:${planId}:${userId}`, async () => {
      const { data, error } = await createClient().rpc("approve_request", { p: planId, who: userId });
      if (error) {
        setToast({ text: rpcErrorMessage(error.message, "approve"), tone: "bad" });
        await onDone?.();
        return false;
      }
      const result = String(data);
      setToast({ text: approveMessage(result, name), tone: result === "joined" ? "good" : "info" });
      await onDone?.();
      return true;
    });

  return { join, leave, approve, busy, toast, setToast };
}

// Shows a toast when realtime moves me from the waiting list (or a request)
// into the plan, e.g. after someone else leaves or the host approves me.
export function usePromotionNotice(
  plans: Plan[],
  userId: string,
  notify: (t: Toast) => void,
) {
  const prev = useRef<Map<string, ParticipationState | null> | null>(null);
  useEffect(() => {
    const current = new Map(plans.map((p) => [p.id, myState(p, userId)]));
    const before = prev.current;
    prev.current = current;
    if (!before) return;
    for (const p of plans) {
      const was = before.get(p.id);
      if ((was === "waitlisted" || was === "requested") && current.get(p.id) === "joined") {
        notify({
          text:
            was === "waitlisted"
              ? `A place opened up: you're in "${p.activity}"!`
              : `The host approved you: you're in "${p.activity}"!`,
          tone: "good",
        });
      }
    }
  }, [plans, userId, notify]);
}
