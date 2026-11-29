import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category } from "./plans";

// Badges come only from public activity (plans joined, hosted, attendance the
// host marked). The private reliability score is never used.

export type HistoryJoin = {
  state: string;
  attended: boolean | null;
  queued_at: string;
  plan: { category: Category; status: string; starts_at: string; deadline: string } | null;
};
export type HistoryHost = { category: Category; status: string; starts_at: string };
export type History = { joins: HistoryJoin[]; hosted: HistoryHost[] };

export async function fetchHistory(supabase: SupabaseClient, userId: string): Promise<History> {
  const [j, h] = await Promise.all([
    supabase
      .from("participations")
      .select("state, attended, queued_at, plan:plans(category, status, starts_at, deadline)")
      .eq("user_id", userId)
      .limit(500),
    supabase.from("plans").select("category, status, starts_at").eq("host_id", userId).limit(500),
  ]);
  return {
    joins: ((j.data ?? []) as unknown as HistoryJoin[]).filter((x) => x.plan),
    hosted: (h.data ?? []) as HistoryHost[],
  };
}

export type BadgeIcon = "flag" | "repeat" | "home" | "star" | "check" | "shield" | "compass" | "bolt" | "moon" | "users";
// tiers: thresholds for bronze, silver, gold (one value = a single gold badge).
export type Badge = { id: string; icon: BadgeIcon; name: string; how: string; have: number; tiers: number[] };

export const TIER_NAMES = ["Bronze", "Silver", "Gold"];

// 0 = locked; with 3 tiers 1/2/3 = bronze/silver/gold; a single tier is gold (3).
export function tierOf(b: Badge) {
  const met = b.tiers.filter((t) => b.have >= t).length;
  if (b.tiers.length === 1) return met ? 3 : 0;
  return met;
}

const hkHour = (iso: string) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Hong_Kong", hour: "2-digit", hour12: false }).format(new Date(iso)));

export function computeBadges(h: History, friends: number): Badge[] {
  const joined = h.joins.filter((x) => x.state === "joined");
  const came = joined.filter((x) => x.attended === true).length;
  const cats = new Set([...joined.map((x) => x.plan!.category), ...h.hosted.map((x) => x.category)]);
  const confirmedHosted = h.hosted.filter((x) => x.status === "confirmed").length;
  const lastMinute = joined.some((x) => {
    const ms = Date.parse(x.plan!.deadline) - Date.parse(x.queued_at);
    return ms >= 0 && ms <= 60 * 60_000;
  });
  const night = [...joined.map((x) => x.plan!.starts_at), ...h.hosted.map((x) => x.starts_at)].some((t) => {
    const hr = hkHour(t);
    return hr >= 21 || hr < 4;
  });

  return [
    { id: "first", icon: "flag", name: "First Plan", how: "Join your first plan", have: joined.length, tiers: [1] },
    { id: "regular", icon: "repeat", name: "Regular", how: "Join plans (1 / 3 / 5)", have: joined.length, tiers: [1, 3, 5] },
    { id: "host", icon: "home", name: "Host", how: "Post your first plan", have: h.hosted.length, tiers: [1] },
    { id: "superhost", icon: "star", name: "Super Host", how: "Host confirmed plans (1 / 2 / 3)", have: confirmedHosted, tiers: [1, 2, 3] },
    { id: "showed", icon: "check", name: "Showed Up", how: "Be marked as came by a host", have: came, tiers: [1] },
    { id: "always", icon: "shield", name: "Always There", how: "Be marked as came (1 / 3 / 5)", have: came, tiers: [1, 3, 5] },
    { id: "explorer", icon: "compass", name: "Explorer", how: "Plans in 3 different categories", have: cats.size, tiers: [3] },
    { id: "lastminute", icon: "bolt", name: "Last-Minute", how: "Join in the last hour before a deadline", have: lastMinute ? 1 : 0, tiers: [1] },
    { id: "night", icon: "moon", name: "Night Owl", how: "A plan starting after 9 pm", have: night ? 1 : 0, tiers: [1] },
    { id: "social", icon: "users", name: "Connector", how: "Make friends (1 / 2 / 3)", have: friends, tiers: [1, 2, 3] },
  ];
}
