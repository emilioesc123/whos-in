"use client";

import { useEffect, useRef, useState } from "react";
import type { FavoriteSong } from "@/lib/social";

// Only one preview plays at a time across the app.
let current: HTMLAudioElement | null = null;

// A vinyl record with the album art as its label. Tap to play the 30 s preview:
// the record spins and the tone arm moves onto it.
export function Vinyl({ song, size = 150, autoSpin = false }: { song: FavoriteSong | null; size?: number; autoSpin?: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    return () => {
      audio.current?.pause();
    };
  }, []);

  // A different song: stop the old preview.
  useEffect(() => {
    audio.current?.pause();
    audio.current = null;
    const t = setTimeout(() => setPlaying(false), 0);
    return () => clearTimeout(t);
  }, [song?.trackId]);

  const toggle = () => {
    if (!song?.preview) return;
    if (!audio.current) {
      const a = new Audio(song.preview);
      a.addEventListener("ended", () => setPlaying(false));
      a.addEventListener("pause", () => setPlaying(false));
      a.addEventListener("play", () => setPlaying(true));
      audio.current = a;
    }
    const a = audio.current;
    if (a.paused) {
      if (current && current !== a) current.pause();
      current = a;
      void a.play().catch(() => setPlaying(false));
    } else {
      a.pause();
    }
  };

  const spinning = playing || autoSpin;

  return (
    <button
      type="button"
      className={`vinyl${spinning ? " spinning" : ""}${playing ? " playing" : ""}`}
      style={{ width: size, height: size }}
      onClick={toggle}
      disabled={!song?.preview}
      aria-label={song ? `${playing ? "Pause" : "Play"} preview of ${song.title} by ${song.artist}` : "No song yet"}
    >
      <span className="vinyl-disc">
        <span className="vinyl-grooves" />
        <span className="vinyl-shine" />
        <span className="vinyl-label">
          {song ? (
            // eslint-disable-next-line @next/next/no-img-element -- album art from Apple's CDN
            <img src={song.artwork} alt="" />
          ) : (
            <span className="vinyl-blank">♪</span>
          )}
        </span>
        <span className="vinyl-hole" />
      </span>
      <span className="tonearm" aria-hidden>
        <span className="tonearm-base" />
        <span className="tonearm-arm" />
      </span>
      {song?.preview && (
        <span className="vinyl-play" aria-hidden>
          {playing ? "❚❚" : "▶"}
        </span>
      )}
    </button>
  );
}
