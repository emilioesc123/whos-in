import { isHktLocal } from "./hkt";

export const CATEGORIES = ["sport", "meal", "study", "board_game"] as const;
export type Category = (typeof CATEGORIES)[number];

// What the AI returns. null = not stated in the message, so the form leaves it empty.
export type PlanDraft = {
  activity: string | null;
  category: Category | null;
  starts_at: string | null; // HKT local "YYYY-MM-DDTHH:mm"
  deadline: string | null; // HKT local
  area: string | null;
  venue_note: string | null;
  level: string | null;
  capacity: number | null; // people besides the host
  min_joiners: number | null; // people besides the host
  needs_approval: boolean | null;
};

export const EMPTY_DRAFT: PlanDraft = {
  activity: null,
  category: null,
  starts_at: null,
  deadline: null,
  area: null,
  venue_note: null,
  level: null,
  capacity: null,
  min_joiners: null,
  needs_approval: null,
};

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t || /^(null|none|n\/a|unknown|not stated)$/i.test(t)) return null;
  return t.slice(0, max);
}

function count(v: unknown): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 50 ? n : null;
}

/**
 * Keeps only well-formed values from the model output. Anything invalid becomes
 * null (empty in the form) instead of being guessed or corrected.
 */
export function sanitizeDraft(raw: unknown): PlanDraft {
  if (!raw || typeof raw !== "object") return { ...EMPTY_DRAFT };
  const r = raw as Record<string, unknown>;
  const category = CATEGORIES.includes(r.category as Category) ? (r.category as Category) : null;
  return {
    activity: text(r.activity, 80),
    category,
    starts_at: isHktLocal(r.starts_at) ? r.starts_at : null,
    deadline: isHktLocal(r.deadline) ? r.deadline : null,
    area: text(r.area, 80),
    venue_note: text(r.venue_note, 200),
    level: text(r.level, 40),
    capacity: count(r.capacity),
    min_joiners: count(r.min_joiners),
    needs_approval: typeof r.needs_approval === "boolean" ? r.needs_approval : null,
  };
}
