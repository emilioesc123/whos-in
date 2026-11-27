"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { joinErrorMessage, joinMessage } from "@/lib/plans";

export type Toast = { text: string; tone: "good" | "info" | "bad" };

// Joins go only through the join_plan SQL function (never write participations).
export function useJoin(onDone?: () => Promise<void>) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const join = async (planId: string): Promise<boolean> => {
    setPending(true);
    const { data, error } = await createClient().rpc("join_plan", { p: planId });
    setPending(false);
    if (error) {
      setToast({ text: joinErrorMessage(error.message), tone: "bad" });
      return false;
    }
    const result = String(data);
    setToast({ text: joinMessage(result), tone: result === "joined" ? "good" : "info" });
    await onDone?.();
    return true;
  };

  return { join, pending, toast };
}
