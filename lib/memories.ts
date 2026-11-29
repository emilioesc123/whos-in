import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category } from "./plans";
import { isMissingSchema } from "./social";

// Plan memories (supabase/reactions-memories.sql): photos people from a plan
// add once it has started. Private bucket, shown through signed URLs.

export type Memory = {
  id: number | string;
  plan_id: string;
  user_id: string;
  path: string;
  caption: string | null;
  created_at: string;
  url?: string;
  plan?: { activity: string; category: Category; starts_at: string; area: string } | null;
};

const BUCKET = "memories";
const URL_TTL = 60 * 60; // seconds

async function withUrls(supabase: SupabaseClient, rows: Memory[]) {
  if (rows.length === 0) return rows;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(
    rows.map((r) => r.path),
    URL_TTL,
  );
  const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return rows.map((r) => ({ ...r, url: byPath.get(r.path) ?? undefined }));
}

export async function fetchPlanMemories(supabase: SupabaseClient, planId: string) {
  const { data, error } = await supabase
    .from("plan_memories")
    .select("id, plan_id, user_id, path, caption, created_at")
    .eq("plan_id", planId)
    .order("created_at", { ascending: true })
    .limit(120);
  if (error) return { memories: [] as Memory[], available: !isMissingSchema(error) };
  return { memories: await withUrls(supabase, (data ?? []) as Memory[]), available: true };
}

// Everything I can see (RLS: plans I was in), newest first, with the plan.
export async function fetchMyMemories(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("plan_memories")
    .select("id, plan_id, user_id, path, caption, created_at, plan:plans(activity, category, starts_at, area)")
    .order("created_at", { ascending: false })
    .limit(80);
  if (error) return { memories: [] as Memory[], available: !isMissingSchema(error) };
  return { memories: await withUrls(supabase, (data ?? []) as unknown as Memory[]), available: true };
}

export async function signMemory(supabase: SupabaseClient, m: Memory) {
  return (await withUrls(supabase, [m]))[0];
}

// Shrink a photo in the browser (longest side 1280 px) before uploading.
export async function shrinkPhoto(file: File, max = 1280): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the photo"))), "image/jpeg", 0.82),
  );
}

export async function uploadMemory(supabase: SupabaseClient, planId: string, userId: string, file: File) {
  const blob = await shrinkPhoto(file);
  const name = `${file.lastModified}-${Math.round(blob.size)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const path = `${planId}/${userId}/${name}`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { data, error } = await supabase
    .from("plan_memories")
    .insert({ plan_id: planId, user_id: userId, path })
    .select("id, plan_id, user_id, path, caption, created_at")
    .single();
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
  return signMemory(supabase, data as Memory);
}

export async function deleteMemory(supabase: SupabaseClient, m: Memory) {
  const { error } = await supabase.from("plan_memories").delete().eq("id", m.id);
  if (error) throw error;
  await supabase.storage.from(BUCKET).remove([m.path]);
}

export function memoryErrorMessage(e: { message?: string; code?: string }) {
  if (isMissingSchema(e) || /bucket not found/i.test(e.message ?? "")) {
    return "Memories need a one-time database update (supabase/reactions-memories.sql). Ask Emilio to run it.";
  }
  if (/row-level security|violates/i.test(e.message ?? "")) return "Only people from this plan can add memories, once it has started.";
  if (/failed to fetch|network/i.test(e.message ?? "")) return "Can't reach the server. Try again.";
  return `Could not save the photo: ${e.message ?? "unknown error"}`;
}
