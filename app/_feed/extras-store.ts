"use client";

import { useEffect, useSyncExternalStore } from "react";
import { fetchExtras, type ProfileExtras } from "@/lib/social";
import { createClient } from "@/lib/supabase/client";

// One shared cache of profile photos and songs, so every Avatar in the app can
// show a photo without each list asking the database again.

const cache = new Map<string, ProfileExtras>();
const requested = new Set<string>();
const listeners = new Set<() => void>();
let available = true;
let version = 0;

const emit = () => {
  version++;
  listeners.forEach((l) => l());
};

export function seedExtras(list: ProfileExtras[]) {
  for (const e of list) {
    cache.set(e.id, e);
    requested.add(e.id);
  }
  emit();
}

export function setMyExtras(e: ProfileExtras) {
  cache.set(e.id, e);
  emit();
}

let offline = false;
// Local previews with simulated data: never call Supabase.
export function setExtrasOffline(v: boolean) {
  offline = v;
}

let pending: string[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function load(ids: string[]) {
  const fresh = ids.filter((id) => !requested.has(id));
  if (!available || offline || fresh.length === 0) return;
  fresh.forEach((id) => requested.add(id));
  pending.push(...fresh);
  if (timer) return;
  // Batch the ids asked for in the same moment into one query.
  timer = setTimeout(async () => {
    const batch = pending;
    pending = [];
    timer = null;
    const res = await fetchExtras(createClient(), batch);
    if (!res.available) available = false;
    for (const e of res.extras) cache.set(e.id, e);
    emit();
  }, 30);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// Returns the extras for one user (loading them if needed).
export function useExtras(userId: string | null | undefined) {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  useEffect(() => {
    if (userId) load([userId]);
  }, [userId]);
  return userId ? (cache.get(userId) ?? null) : null;
}

// True once we know supabase/social.sql has not been run.
export function useExtrasAvailable() {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  return available;
}

export function markExtrasUnavailable() {
  available = false;
  emit();
}
