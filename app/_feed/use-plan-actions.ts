"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { play } from "./sounds";
import {
  approveMessage,
  joinMessage,
  myState,
  rpcErrorMessage,
  type ParticipationState,
  type Plan,
} from "@/lib/plans";

export type Toast = { text: string; tone: "good" | "info" | "bad" };
export type JoinResult = "joined" | "requested" | "waitlisted";

// Join, leave and approve go only through the SQL functions
// (join_plan, leave_plan, approve_request). Never write participations here.
// `busy` holds a key per running action, e.g. "leave:<planId>".
export function usePlanActions(onDone?: () => Promise<void>) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (toast?.tone === "bad") play("error");
  }, [toast]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3800);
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

  // Returns the result ("joined" | "requested" | "waitlisted"), or null on error.
  // With quiet, a success shows no toast (the caller shows a celebration).
  const join = (planId: string, opts?: { quiet?: boolean }) =>
    track(`join:${planId}`, async (): Promise<JoinResult | null> => {
      const { data, error } = await createClient().rpc("join_plan", { p: planId });
      if (error) {
        setToast({ text: rpcErrorMessage(error.message, "join"), tone: "bad" });
        return null;
      }
      const result = String(data) as JoinResult;
      if (!opts?.quiet) setToast({ text: joinMessage(result), tone: result === "joined" ? "good" : "info" });
      await onDone?.();
      return result;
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
            ? "You left. If someone is waiting, they take your place."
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

  // Host only, after a confirmed plan started (record_attendance in schema.sql).
  const markAttendance = (planId: string, userId: string, name: string, came: boolean) =>
    track(`attend:${planId}:${userId}`, async () => {
      const { error } = await createClient().rpc("record_attendance", { p: planId, who: userId, came });
      if (error) {
        setToast({ text: rpcErrorMessage(error.message, "attendance"), tone: "bad" });
        await onDone?.();
        return false;
      }
      setToast({ text: came ? `${name} marked as came.` : `${name} marked as a no-show.`, tone: came ? "good" : "info" });
      await onDone?.();
      return true;
    });

  return { join, leave, approve, markAttendance, busy, toast, setToast };
}

export type Promotion = { plan: Plan; from: "waitlisted" | "requested" };

// Calls onPromoted when realtime moves me from the waiting list (or a request)
// into a plan, e.g. after someone else leaves or the host approves me.
export function usePromotionNotice(plans: Plan[], userId: string, onPromoted: (p: Promotion) => void) {
  const prev = useRef<Map<string, ParticipationState | null> | null>(null);
  const cb = useRef(onPromoted);
  useEffect(() => {
    cb.current = onPromoted;
  });
  useEffect(() => {
    const current = new Map(plans.map((p) => [p.id, myState(p, userId)]));
    const before = prev.current;
    prev.current = current;
    if (!before) return;
    for (const p of plans) {
      const was = before.get(p.id);
      if ((was === "waitlisted" || was === "requested") && current.get(p.id) === "joined") {
        cb.current({ plan: p, from: was });
      }
    }
  }, [plans, userId]);
}

// Light haptic tick where supported (Android Chrome). iOS Safari ignores it.
export function useHaptic() {
  return useCallback((ms = 12) => {
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
    } catch {
      // Not supported: nothing to do.
    }
  }, []);
}
