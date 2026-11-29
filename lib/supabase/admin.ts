import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

// Admin client for demo sign-up only. Uses the service role key, which skips
// row level security: never import this from a Client Component, and never
// put the key in a NEXT_PUBLIC_ variable. Returns null when the key is not set.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) return null;
  const { url } = supabaseEnv();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
