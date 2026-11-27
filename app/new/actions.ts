"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hktLocalToDate, isHktLocal } from "@/lib/hkt";
import { CATEGORIES, type Category } from "@/lib/plan-fields";

export type FieldName =
  | "activity" | "category" | "starts_at" | "deadline" | "area"
  | "venue_note" | "level" | "capacity" | "min_joiners";

export type CreatePlanState = {
  error?: string;
  fieldErrors?: Partial<Record<FieldName, string>>;
};

function str(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function int(value: string): number | null {
  const n = Number(value);
  return value !== "" && Number.isInteger(n) ? n : null;
}

// The host has reviewed every field. Validate again on the server, then insert
// as the signed-in user (row level security checks host_id = auth.uid()).
export async function createPlan(
  _prev: CreatePlanState,
  form: FormData,
): Promise<CreatePlanState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { error: "Your session expired. Sign in again." };

  const activity = str(form, "activity");
  const category = str(form, "category");
  const startsAt = str(form, "starts_at");
  const deadline = str(form, "deadline");
  const area = str(form, "area");
  const venueNote = str(form, "venue_note");
  const level = str(form, "level");
  const capacity = int(str(form, "capacity"));
  const minJoiners = int(str(form, "min_joiners"));
  const needsApproval = form.get("needs_approval") === "on";

  const errors: CreatePlanState["fieldErrors"] = {};
  if (!activity) errors.activity = "Required.";
  else if (activity.length > 80) errors.activity = "Max 80 characters.";
  if (!CATEGORIES.includes(category as Category)) errors.category = "Pick a category.";
  if (!area) errors.area = "Required.";
  else if (area.length > 80) errors.area = "Max 80 characters.";
  if (venueNote.length > 200) errors.venue_note = "Max 200 characters.";
  if (level.length > 40) errors.level = "Max 40 characters.";
  if (capacity === null || capacity < 1 || capacity > 50) errors.capacity = "Between 1 and 50.";
  if (minJoiners === null || minJoiners < 1) errors.min_joiners = "At least 1.";
  else if (capacity !== null && minJoiners > capacity)
    errors.min_joiners = "Cannot be more than the places.";

  const now = Date.now();
  if (!isHktLocal(startsAt)) errors.starts_at = "Pick a date and time.";
  else if (hktLocalToDate(startsAt).getTime() <= now) errors.starts_at = "Must be in the future.";
  if (!isHktLocal(deadline)) errors.deadline = "Pick a date and time.";
  else if (hktLocalToDate(deadline).getTime() <= now) errors.deadline = "Must be in the future.";
  else if (isHktLocal(startsAt) && hktLocalToDate(deadline) > hktLocalToDate(startsAt))
    errors.deadline = "Must be before the start.";

  if (Object.keys(errors).length > 0) {
    return { error: "Check the highlighted fields.", fieldErrors: errors };
  }

  const { data, error } = await supabase
    .from("plans")
    .insert({
      host_id: userId,
      activity,
      category,
      starts_at: hktLocalToDate(startsAt).toISOString(),
      deadline: hktLocalToDate(deadline).toISOString(),
      area,
      venue_note: venueNote || null,
      level: level || null,
      capacity,
      min_joiners: minJoiners,
      needs_approval: needsApproval,
    })
    .select("id")
    .single();

  if (error) {
    console.error("createPlan failed", error);
    if (error.code === "23503") return { error: "Your profile is missing. Ask the team to add it." };
    return { error: "Could not save the plan. Try again." };
  }

  redirect(`/new?posted=${data.id}`);
}
