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

export type Badge = { id: string; emoji: string; name: string; how: string; have: number; need: number };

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
    { id: "first", emoji: "🎉", name: "First plan", how: "Join your first plan", have: Math.min(joined.length, 1), need: 1 },
    { id: "regular", emoji: "🔥", name: "Regular", how: "Join 5 plans", have: Math.min(joined.length, 5), need: 5 },
    { id: "host", emoji: "🏠", name: "Host", how: "Post a plan", have: Math.min(h.hosted.length, 1), need: 1 },
    { id: "superhost", emoji: "👑", name: "Super host", how: "Host 3 confirmed plans", have: Math.min(confirmedHosted, 3), need: 3 },
    { id: "showed", emoji: "✅", name: "Showed up", how: "Be marked as came", have: Math.min(came, 1), need: 1 },
    { id: "always", emoji: "💯", name: "Always there", how: "Be marked as came 5 times", have: Math.min(came, 5), need: 5 },
    { id: "explorer", emoji: "🌈", name: "Explorer", how: "Plans in 3 categories", have: Math.min(cats.size, 3), need: 3 },
    { id: "lastminute", emoji: "⚡", name: "Last-minute hero", how: "Join in the last hour before a deadline", have: lastMinute ? 1 : 0, need: 1 },
    { id: "night", emoji: "🌙", name: "Night owl", how: "A plan starting after 9 pm", have: night ? 1 : 0, need: 1 },
    { id: "social", emoji: "🤝", name: "Social", how: "Make 3 friends", have: Math.min(friends, 3), need: 3 },
  ];
}
