import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingSchema } from "./social";

// Chat reactions (supabase/reactions-memories.sql). Only people in the plan
// can read or add them (RLS); each person can remove their own.

export const REACTIONS = ["heart", "joy", "thumbs", "fire", "wow", "clap"] as const;
export type Reaction = (typeof REACTIONS)[number];
export type ReactionRow = { message_id: number; user_id: string; emoji: Reaction };

// messageId -> emoji -> user ids
export type ReactionMap = Map<number, Map<Reaction, Set<string>>>;

export function addRow(map: ReactionMap, r: ReactionRow): ReactionMap {
  const next = new Map(map);
  const byEmoji = new Map(next.get(r.message_id) ?? []);
  byEmoji.set(r.emoji, new Set(byEmoji.get(r.emoji) ?? []).add(r.user_id));
  next.set(r.message_id, byEmoji);
  return next;
}

export function removeRow(map: ReactionMap, r: ReactionRow): ReactionMap {
  const cur = map.get(r.message_id)?.get(r.emoji);
  if (!cur?.has(r.user_id)) return map;
  const next = new Map(map);
  const byEmoji = new Map(next.get(r.message_id));
  const users = new Set(cur);
  users.delete(r.user_id);
  if (users.size) byEmoji.set(r.emoji, users);
  else byEmoji.delete(r.emoji);
  next.set(r.message_id, byEmoji);
  return next;
}

export async function fetchReactions(supabase: SupabaseClient, messageIds: number[]) {
  if (messageIds.length === 0) return { map: new Map() as ReactionMap, available: true };
  const { data, error } = await supabase
    .from("message_reactions")
    .select("message_id, user_id, emoji")
    .in("message_id", messageIds);
  if (error) return { map: new Map() as ReactionMap, available: !isMissingSchema(error) };
  let map: ReactionMap = new Map();
  for (const r of (data ?? []) as ReactionRow[]) map = addRow(map, r);
  return { map, available: true };
}
