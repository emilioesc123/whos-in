import type { SupabaseClient } from "@supabase/supabase-js";

// Shared by the server page (first render) and the browser (realtime refetch).

export type Category = "sport" | "meal" | "study" | "board_game";
export type PlanStatus = "open" | "confirmed" | "cancelled";
export type ParticipationState = "requested" | "joined" | "waitlisted" | "left";

export type Participant = {
  user_id: string;
  state: ParticipationState;
  queued_at: string;
  attended?: boolean | null; // set by the host after the plan (record_attendance)
  profile: { display_name: string } | null;
};

export type Plan = {
  id: string;
  host_id: string;
  activity: string;
  category: Category;
  starts_at: string;
  deadline: string;
  area: string;
  venue_note: string | null;
  level: string | null;
  capacity: number;
  min_joiners: number;
  needs_approval: boolean;
  status: PlanStatus;
  host: { display_name: string } | null;
  participations: Participant[];
};

// "!host_id" / "!user_id" name the foreign key to follow. plans and profiles are
// linked twice (host_id, and through participations), so PostgREST needs the hint.
export const PLAN_SELECT = `
  id, host_id, activity, category, starts_at, deadline, area, venue_note, level,
  capacity, min_joiners, needs_approval, status,
  host:profiles!host_id(display_name),
  participations(user_id, state, queued_at, attended, profile:profiles!user_id(display_name))
`;

// Plans that have not started and are not cancelled. Expired deadlines are
// filtered later on the client, because "now" keeps moving.
export async function fetchUpcomingPlans(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("plans")
    .select(PLAN_SELECT)
    .neq("status", "cancelled")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(200);
  return {
    plans: (data ?? []) as unknown as Plan[],
    error: error?.message ?? null,
    fetchedAt: Date.now(),
  };
}

// Confirmed plans I hosted that started in the last 3 days: the host marks
// who came (record_attendance). They are no longer in the upcoming feed.
export async function fetchAttendancePlans(supabase: SupabaseClient, userId: string) {
  const now = Date.now();
  const { data } = await supabase
    .from("plans")
    .select(PLAN_SELECT)
    .eq("host_id", userId)
    .eq("status", "confirmed")
    .lte("starts_at", new Date(now).toISOString())
    .gte("starts_at", new Date(now - 3 * 86_400_000).toISOString())
    .order("starts_at", { ascending: false })
    .limit(20);
  return ((data ?? []) as unknown as Plan[]).filter((p) =>
    p.participations.some((x) => x.state === "joined" && (x.attended === null || x.attended === undefined)),
  );
}

export async function fetchPlan(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase
    .from("plans")
    .select(PLAN_SELECT)
    .eq("id", id)
    .maybeSingle();
  return {
    plan: (data ?? null) as unknown as Plan | null,
    error: error?.message ?? null,
    fetchedAt: Date.now(),
  };
}

export const CATEGORY_LABEL: Record<Category, string> = {
  sport: "Sport",
  meal: "Meal",
  study: "Study",
  board_game: "Board games",
};

// Accent colour per category (pins, chips) and a two-stop gradient (cards).
export const CATEGORY_COLOR: Record<Category, string> = {
  sport: "#10b981",
  meal: "#f97316",
  study: "#3b82f6",
  board_game: "#a855f7",
};

export const CATEGORY_GRADIENT: Record<Category, [string, string]> = {
  sport: ["#00c48c", "#0284c7"],
  meal: ["#ff9f1c", "#ff3d6e"],
  study: ["#4f7cff", "#7c3aed"],
  board_game: ["#a855f7", "#ec4899"],
};

// Simulated plans start with "[TEST]". Keep the label visible, but as a badge.
export function splitTitle(activity: string) {
  const m = activity.match(/^\s*\[TEST\]\s*/i);
  return { isTest: Boolean(m), title: m ? activity.slice(m[0].length) : activity };
}

export function initials(name: string | null | undefined) {
  const words = (name ?? "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
  const first = words[0] ?? "?";
  const last = words[words.length - 1] ?? "";
  // "Test test3" -> "T3", so numbered test accounts stay distinguishable.
  const digits = last.match(/\d+$/)?.[0];
  if (digits) return (first[0] + digits).toUpperCase().slice(0, 3);
  const letters = words.length > 1 ? first[0] + last[0] : first.slice(0, 2);
  return (letters || "?").toUpperCase();
}

// Minutes left to join, or null once the deadline passed.
export function minutesToDeadline(plan: Plan, now: number) {
  const ms = Date.parse(plan.deadline) - now;
  return ms > 0 ? Math.floor(ms / 60_000) : null;
}

export function joinedCount(plan: Plan) {
  return plan.participations.filter((p) => p.state === "joined").length;
}

export function waitlistCount(plan: Plan) {
  return plan.participations.filter((p) => p.state === "waitlisted").length;
}

export function myState(plan: Plan, userId: string): ParticipationState | null {
  return plan.participations.find((p) => p.user_id === userId)?.state ?? null;
}

export function isActiveState(state: ParticipationState | null) {
  return state === "joined" || state === "requested" || state === "waitlisted";
}

export function isExpired(plan: Plan, now: number) {
  return Date.parse(plan.deadline) <= now;
}

// What the card shows as the plan's status.
export function statusInfo(plan: Plan, now: number) {
  if (plan.status === "cancelled") return { label: "Cancelled", tone: "bad" as const };
  if (plan.status === "confirmed") return { label: "Confirmed", tone: "good" as const };
  if (isExpired(plan, now)) return { label: "Closed", tone: "bad" as const };
  const missing = plan.min_joiners - joinedCount(plan);
  return { label: `Open · ${missing} more to confirm`, tone: "open" as const };
}

export const STATE_LABEL: Record<ParticipationState, string> = {
  joined: "You're in",
  requested: "Requested",
  waitlisted: "Waiting list",
  left: "Left",
};

// People in one state, first come first. (The SQL function also uses a private
// reliability score to pick who gets promoted, so this is not an exact queue.)
export function peopleIn(plan: Plan, state: ParticipationState) {
  return plan.participations
    .filter((p) => p.state === state)
    .sort((a, b) => Date.parse(a.queued_at) - Date.parse(b.queued_at));
}

export function joinMessage(result: string) {
  if (result === "joined") return "You're in!";
  if (result === "requested") return "Request sent. The host will approve it.";
  if (result === "waitlisted") return "Plan is full. You're on the waiting list.";
  return `Result: ${result}`;
}

export function approveMessage(result: string, name: string) {
  if (result === "joined") return `${name} is in.`;
  if (result === "waitlisted") return `Plan is full. ${name} is on the waiting list.`;
  return `Result: ${result}`;
}

// Turns errors raised by the SQL functions (join_plan, leave_plan,
// approve_request) into short messages for people.
export type RpcAction = "join" | "leave" | "approve" | "attendance" | "chat" | "profile";

export function rpcErrorMessage(message: string, action: RpcAction) {
  if (message.includes("plan closed")) {
    return action === "join"
      ? "This plan is closed."
      : action === "leave"
        ? "This plan has started or no longer exists, so you can't leave it here."
        : "This plan is closed, so requests can't be approved.";
  }
  if (message.includes("plan not found")) return "This plan no longer exists.";
  if (message.includes("host cannot join")) return "You are hosting this plan.";
  if (message.includes("only the host")) {
    return action === "attendance" ? "Only the host can mark attendance." : "Only the host can approve requests.";
  }
  if (message.includes("no pending request")) return "That request was already handled.";
  if (message.includes("not available yet")) return "You can mark attendance once a confirmed plan has started.";
  if (message.includes("nothing to record")) return "Attendance for this person is already saved.";
  if (message.includes("joining is blocked")) return "Joining is paused on your account.";
  if (message.includes("not signed in")) return "Please sign in again.";
  if (/row-level security|violates/i.test(message)) {
    return action === "chat" ? "Only people in the plan can send messages." : "You don't have permission to do that.";
  }
  if (/failed to fetch|network|load failed/i.test(message)) return "Can't reach the server. Check your connection and try again.";
  const verb = { join: "join", leave: "leave", approve: "approve", attendance: "save attendance", chat: "send", profile: "save" }[action];
  return `Could not ${verb}: ${message}`;
}

// ---- Hong Kong time ----

const TZ = "Asia/Hong_Kong";
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  weekday: "short",
  day: "numeric",
  month: "short",
});

// YYYY-MM-DD in Hong Kong.
export function hkDayKey(t: number | string) {
  return dayKeyFmt.format(new Date(t));
}

export function hkDayOffset(t: number | string, now: number) {
  const a = Date.parse(hkDayKey(t));
  const b = Date.parse(hkDayKey(now));
  return Math.round((a - b) / 86_400_000);
}

export function formatHkTime(iso: string, now: number) {
  const offset = hkDayOffset(iso, now);
  const day = offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : dateFmt.format(new Date(iso));
  return `${day} ${timeFmt.format(new Date(iso))}`;
}

// "Today", "Tomorrow" or "Mon 30 Nov" in Hong Kong.
export function hkDayLabel(t: number | string, now: number) {
  const offset = hkDayOffset(t, now);
  return offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : dateFmt.format(new Date(t));
}

// "Sat 28 Nov" in Hong Kong (an absolute date, for past things).
export function hkDate(t: number | string) {
  return dateFmt.format(new Date(t));
}

// "18:30" in Hong Kong.
export function hkClock(iso: string) {
  return timeFmt.format(new Date(iso));
}

export function formatCountdown(iso: string, now: number) {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return "closed";
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "in <1 min";
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `in ${h} h ${min % 60} min`;
  return `in ${Math.floor(h / 24)} d`;
}

// ---- Interests (profiles.interests) ----

// Preset interests shown in the profile. Each maps to a category and to
// words that may appear in a plan, so "For you" can rank matching plans first.
export const INTERESTS: { name: string; category: Category; words: string[] }[] = [
  { name: "Basketball", category: "sport", words: ["basketball", "3v3", "hoops"] },
  { name: "Badminton", category: "sport", words: ["badminton"] },
  { name: "Football", category: "sport", words: ["football", "soccer", "futsal"] },
  { name: "Running", category: "sport", words: ["run", "jog"] },
  { name: "Hiking", category: "sport", words: ["hike", "hiking", "trail"] },
  { name: "Gym", category: "sport", words: ["gym", "workout", "lift"] },
  { name: "Table tennis", category: "sport", words: ["table tennis", "ping pong"] },
  { name: "Dim sum", category: "meal", words: ["dim sum", "yum cha"] },
  { name: "Hotpot", category: "meal", words: ["hotpot", "hot pot"] },
  { name: "Coffee", category: "meal", words: ["coffee", "cafe", "café"] },
  { name: "Late-night food", category: "meal", words: ["supper", "late", "night"] },
  { name: "Study group", category: "study", words: ["study", "revision", "exam"] },
  { name: "Coding", category: "study", words: ["code", "coding", "hackathon", "leetcode"] },
  { name: "Languages", category: "study", words: ["language", "cantonese", "mandarin", "english"] },
  { name: "Board games", category: "board_game", words: ["board game", "catan"] },
  { name: "Mahjong", category: "board_game", words: ["mahjong"] },
  { name: "Cards", category: "board_game", words: ["cards", "poker", "uno"] },
  { name: "Werewolf", category: "board_game", words: ["werewolf", "mafia"] },
];

// 0 = no match, 1 = same category as an interest, 2 = the plan names it.
export function interestScore(plan: Plan, interests: string[]) {
  if (interests.length === 0) return 0;
  const text = `${plan.activity} ${plan.level ?? ""} ${plan.venue_note ?? ""}`.toLowerCase();
  let score = 0;
  for (const name of interests) {
    const it = INTERESTS.find((i) => i.name === name);
    if (!it) continue;
    if (it.words.some((w) => text.includes(w))) return 2;
    if (it.category === plan.category) score = 1;
  }
  return score;
}
