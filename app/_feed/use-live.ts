"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchPlan, fetchUpcomingPlans, type Plan } from "@/lib/plans";

// Current time, ticking every 15 s. Starts from the server's clock so the first
// client render matches the server HTML.
export function useNow(serverNow: number) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

// Re-reads data whenever plans or participations change (Supabase realtime).
// Refetching keeps the headcount logic in one place and matches the database.
function useRealtimeRefetch(channelName: string, planId: string | null, refetch: () => void, offline = false) {
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  });

  useEffect(() => {
    if (offline) return;
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => refetchRef.current(), 250);
    };
    const planFilter = planId ? { filter: `id=eq.${planId}` } : {};
    const partFilter = planId ? { filter: `plan_id=eq.${planId}` } : {};
    const channel = supabase
      .channel(channelName)
      .on("postgres_changes", { event: "*", schema: "public", table: "plans", ...planFilter }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "participations", ...partFilter }, schedule)
      .subscribe();
    // Catch up after the phone was locked or the tab was hidden.
    const onVisible = () => document.visibilityState === "visible" && schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [channelName, planId, offline]);
}

export function useLivePlans(initial: Plan[]) {
  const [plans, setPlans] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const refetch = async () => {
    const res = await fetchUpcomingPlans(createClient());
    if (res.error) setError(res.error);
    else {
      setError(null);
      setPlans(res.plans);
    }
  };
  useRealtimeRefetch("feed", null, refetch);
  return { plans, error, refetch };
}

// `offline` is only for local previews with simulated data.
export function useLivePlan(initial: Plan, opts?: { offline?: boolean }) {
  const [plan, setPlan] = useState(initial);
  const refetch = async () => {
    if (opts?.offline) return;
    const res = await fetchPlan(createClient(), initial.id);
    if (res.plan) setPlan(res.plan);
  };
  useRealtimeRefetch(`plan-${initial.id}`, initial.id, refetch, opts?.offline);
  return { plan, refetch };
}
