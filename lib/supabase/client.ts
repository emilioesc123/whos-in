"use client";

import { createBrowserClient } from "@supabase/ssr";

// Browser client for Client Components (realtime, swipes, etc.).
// Joins and leaves must go through the SQL functions: supabase.rpc("join_plan", ...).
export function createClient() {
  // Inlined at build time, so read them directly here.
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
