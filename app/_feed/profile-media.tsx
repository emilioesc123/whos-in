"use client";

import { useEffect, useRef, useState } from "react";
import { isMissingSchema, searchSongs, type FavoriteSong, type ProfileExtras } from "@/lib/social";
import { createClient } from "@/lib/supabase/client";
import { markExtrasUnavailable, setMyExtras, useExtras, useExtrasAvailable } from "./extras-store";
import { IconSearch, IconX } from "./icons";
import type { Toast } from "./use-plan-actions";
import { Vinyl } from "./vinyl";

const NEEDS_SQL = "Photos and songs need a one-time database update (supabase/social.sql). Ask Emilio to run it.";

// Square-crop and shrink a photo in the browser before uploading (~40 KB).
async function toSquareJpeg(file: File, size = 320): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the photo"))), "image/jpeg", 0.85),
  );
}

type Props = { userId: string; onToast: (t: Toast) => void; offline?: boolean };

// Camera button over the profile avatar.
export function PhotoButton({ userId, onToast, offline }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const mine = useExtras(userId);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onToast({ text: "Please pick a photo.", tone: "bad" });
      return;
    }
    setBusy(true);
    try {
      const blob = await toSquareJpeg(file);
      let url: string;
      if (offline) {
        url = URL.createObjectURL(blob);
      } else {
        const supabase = createClient();
        const path = `${userId}/avatar-${blob.size}-${file.lastModified}.jpg`;
        const up = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
        if (up.error) throw up.error;
        url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
        const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId);
        if (error) throw error;
      }
      setMyExtras({ id: userId, avatar_url: url, favorite_song: mine?.favorite_song ?? null });
      onToast({ text: "Profile photo updated.", tone: "good" });
    } catch (e) {
      const err = e as { message?: string; code?: string; statusCode?: string };
      const missing = isMissingSchema(err) || /bucket not found|row-level security/i.test(err.message ?? "");
      if (missing) markExtrasUnavailable();
      onToast({ text: missing ? NEEDS_SQL : `Could not upload: ${err.message ?? "unknown error"}`, tone: "bad" });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <>
      <button className="photo-btn" onClick={() => input.current?.click()} disabled={busy} aria-label="Change profile photo">
        {busy ? "…" : "📷"}
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </>
  );
}

const SUGGESTIONS = ["Drake", "Taylor Swift", "Bad Bunny", "BLACKPINK", "Eason Chan", "The Weeknd", "SZA"];

// "My song" card: spinning record + search sheet to change it.
export function FavoriteSongCard({ userId, onToast, offline, initial }: Props & { initial?: ProfileExtras | null }) {
  const extras = useExtras(userId);
  const available = useExtrasAvailable();
  const song = extras?.favorite_song ?? initial?.favorite_song ?? null;
  const [open, setOpen] = useState(false);

  return (
    <section className="group">
      <h2 className="section-title">🎵 My song</h2>
      <div className="inset song-card">
        <Vinyl song={song} size={132} />
        <div className="song-meta">
          {song ? (
            <>
              <strong className="song-title">{song.title}</strong>
              <span className="muted">{song.artist}</span>
              <span className="muted small">{song.preview ? "Tap the record to play 30 s" : "No preview for this one"}</span>
            </>
          ) : (
            <>
              <strong className="song-title">Pick your song</strong>
              <span className="muted small">It spins on your profile. Try some Drake 🎧</span>
            </>
          )}
          <button className="button small grad" onClick={() => setOpen(true)} disabled={!available}>
            {song ? "Change song" : "Choose a song"}
          </button>
          {!available && <span className="muted small">{NEEDS_SQL}</span>}
        </div>
      </div>
      {open && (
        <SongSheet
          onClose={() => setOpen(false)}
          onPick={async (s) => {
            const { error } = offline
              ? { error: null }
              : await createClient().from("profiles").update({ favorite_song: s }).eq("id", userId);
            if (error) {
              if (isMissingSchema(error)) markExtrasUnavailable();
              onToast({ text: isMissingSchema(error) ? NEEDS_SQL : `Could not save: ${error.message}`, tone: "bad" });
              return;
            }
            setMyExtras({ id: userId, avatar_url: extras?.avatar_url ?? null, favorite_song: s });
            setOpen(false);
            onToast({ text: `Now spinning: ${s.title} 🎶`, tone: "good" });
          }}
        />
      )}
    </section>
  );
}

function SongSheet({ onClose, onPick }: { onClose: () => void; onPick: (s: FavoriteSong) => void }) {
  const [q, setQ] = useState("Drake");
  const [results, setResults] = useState<FavoriteSong[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      if (!q.trim()) return;
      setState("loading");
      try {
        setResults(await searchSongs(q, ctrl.signal));
        setState("idle");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setState("error");
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Choose your song" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          <h2>Choose your song</h2>
          <button className="circle-btn plain" onClick={onClose} aria-label="Close">
            <IconX size={20} />
          </button>
        </div>
        <label className="search">
          <IconSearch size={17} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Song or artist" aria-label="Search songs" />
        </label>
        <div className="chip-scroll">
          {SUGGESTIONS.map((s) => (
            <button key={s} className={`chip-button${q === s ? " on" : ""}`} onClick={() => setQ(s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="song-results">
          {state === "loading" &&
            results.length === 0 &&
            [0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="song-row" aria-hidden>
                <span className="sk" style={{ width: 48, height: 48, borderRadius: 8 }} />
                <span className="inset-main" style={{ gap: 6 }}>
                  <span className="sk" style={{ width: "60%", height: 14, borderRadius: 6 }} />
                  <span className="sk" style={{ width: "35%", height: 10, borderRadius: 5 }} />
                </span>
              </div>
            ))}
          {state === "error" && <p className="muted center">Could not reach Apple Music search. Try again.</p>}
          {results.map((r) => (
            <button key={r.trackId} className="song-row" onClick={() => onPick(r)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- album art from Apple's CDN */}
              <img src={r.artwork} alt="" width={48} height={48} />
              <span className="inset-main">
                <strong>{r.title}</strong>
                <span className="muted small">{r.artist}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="muted small center">Song search by Apple Music (iTunes Search API).</p>
      </div>
    </div>
  );
}
