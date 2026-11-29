import type { SupabaseClient } from "@supabase/supabase-js";
import type { Plan } from "./plans";

// Group chat rows (table `messages`). Row level security only returns them to
// the host and joined members (is_member), and only lets members insert.

export type ChatMessage = {
  id: number | string; // string while an optimistic message is still sending
  plan_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profile?: { display_name: string } | null;
  pending?: boolean;
  failed?: boolean;
};

export const MESSAGE_SELECT = "id, plan_id, user_id, body, created_at, profile:profiles!user_id(display_name)";
export const MAX_MESSAGE = 500; // matches the check in schema.sql

export async function fetchMessages(supabase: SupabaseClient, planId: string) {
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_SELECT)
    .eq("plan_id", planId)
    .order("created_at", { ascending: true })
    .limit(300);
  return { messages: (data ?? []) as unknown as ChatMessage[], error: error?.message ?? null };
}

// The host and joined people can read and write the chat.
export function canChat(plan: Plan, userId: string) {
  return plan.host_id === userId || plan.participations.some((p) => p.user_id === userId && p.state === "joined");
}

// Names for user ids, from the plan (realtime rows arrive without a profile).
export function namesFor(plan: Plan) {
  const m = new Map<string, string>();
  if (plan.host) m.set(plan.host_id, plan.host.display_name);
  for (const p of plan.participations) if (p.profile) m.set(p.user_id, p.profile.display_name);
  return m;
}
