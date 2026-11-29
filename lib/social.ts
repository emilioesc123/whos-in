import type { SupabaseClient } from "@supabase/supabase-js";

// Social profile extras and friends. They need supabase/social.sql; until it
// has run, every function here reports `available: false` and the UI hides
// those parts instead of failing.

export type FavoriteSong = {
  trackId: number;
  title: string;
  artist: string;
  artwork: string; // album art URL (Apple)
  preview?: string | null; // 30 s preview URL (Apple)
};

export type ProfileExtras = {
  id: string;
  avatar_url: string | null;
  favorite_song: FavoriteSong | null;
};

// Postgres / PostgREST codes for a missing column or table.
export function isMissingSchema(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    ["42703", "42P01", "PGRST204", "PGRST205", "42883", "PGRST202"].includes(error.code ?? "") ||
    /does not exist|could not find/i.test(error.message ?? "")
  );
}

export async function fetchExtras(supabase: SupabaseClient, ids: string[]) {
  if (ids.length === 0) return { extras: [] as ProfileExtras[], available: true };
  const { data, error } = await supabase.from("profiles").select("id, avatar_url, favorite_song").in("id", ids);
  if (error) return { extras: [] as ProfileExtras[], available: !isMissingSchema(error) };
  return { extras: (data ?? []) as ProfileExtras[], available: true };
}

// ---- Friends (connections) ----

export type Connections = {
  available: boolean;
  sent: Set<string>; // I gave them a "+"
  received: Set<string>; // they gave me a "+"
};

export function isFriend(c: Connections, id: string) {
  return c.sent.has(id) && c.received.has(id);
}

export async function fetchConnections(supabase: SupabaseClient, me: string): Promise<Connections> {
  const { data, error } = await supabase.from("connections").select("from_id, to_id");
  if (error) return { available: !isMissingSchema(error), sent: new Set(), received: new Set() };
  const sent = new Set<string>();
  const received = new Set<string>();
  for (const r of (data ?? []) as { from_id: string; to_id: string }[]) {
    if (r.from_id === me) sent.add(r.to_id);
    if (r.to_id === me) received.add(r.from_id);
  }
  return { available: true, sent, received };
}

export function connectErrorMessage(message: string) {
  if (message.includes("only after a confirmed plan")) return "You can add people once a plan is confirmed.";
  if (message.includes("not in this plan together")) return "You can only add people you were in a plan with.";
  if (message.includes("not yourself")) return "That's you!";
  if (/failed to fetch|network/i.test(message)) return "Can't reach the server. Try again.";
  return `Could not add: ${message}`;
}

// ---- iTunes Search API (public, no key, CORS enabled) ----

type ItunesTrack = {
  trackId: number;
  trackName: string;
  artistName: string;
  artworkUrl100: string;
  previewUrl?: string;
};

export async function searchSongs(term: string, signal?: AbortSignal): Promise<FavoriteSong[]> {
  const q = term.trim();
  if (!q) return [];
  const url = `https://itunes.apple.com/search?entity=song&limit=12&country=hk&term=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`iTunes search failed (${res.status})`);
  const json = (await res.json()) as { results: ItunesTrack[] };
  // The same song often comes from several albums: keep the first one.
  const seen = new Set<string>();
  const unique = json.results.filter((r) => {
    const k = `${r.trackName}|${r.artistName}`.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return unique.map((r) => ({
    trackId: r.trackId,
    title: r.trackName,
    artist: r.artistName,
    artwork: r.artworkUrl100.replace("100x100bb", "300x300bb"),
    preview: r.previewUrl ?? null,
  }));
}
