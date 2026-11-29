"use client";

import { useEffect, useRef, useState } from "react";

// Google's Noto Animated Emoji (Lottie), loaded at runtime from Google Fonts'
// CDN. License: CC BY 4.0, credited in Me ("Animated emoji by Google").
// Shows the plain emoji while loading, offline, or with reduced motion.
const CDN = "https://fonts.gstatic.com/s/e/notoemoji/latest";
const cache = new Map<string, Promise<object | null>>();

function loadJson(code: string) {
  if (!cache.has(code)) {
    cache.set(
      code,
      fetch(`${CDN}/${code}/lottie.json`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  return cache.get(code)!;
}

export const EMOJI = {
  party: { code: "1f389", char: "🎉" },
  heart: { code: "2764_fe0f", char: "❤️" },
  joy: { code: "1f602", char: "😂" },
  thumbs: { code: "1f44d", char: "👍" },
  fire: { code: "1f525", char: "🔥" },
  wow: { code: "1f62e", char: "😮" },
  clap: { code: "1f44f", char: "👏" },
  eyes: { code: "1f440", char: "👀" },
  wave: { code: "1f44b", char: "👋" },
} as const;
export type EmojiName = keyof typeof EMOJI;

export function NotoEmoji({ name, size = 32, loop = true, play = true }: { name: EmojiName; size?: number; loop?: boolean; play?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  const { code, char } = EMOJI[name];

  useEffect(() => {
    if (!play) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    let destroyed = false;
    let anim: { destroy: () => void } | null = null;
    Promise.all([loadJson(code), import("lottie-web/build/player/lottie_light")]).then(([data, mod]) => {
      if (destroyed || !data || !box.current) return;
      const a = mod.default.loadAnimation({
        container: box.current,
        renderer: "svg",
        loop,
        autoplay: true,
        animationData: structuredClone(data),
      });
      a.addEventListener("DOMLoaded", () => !destroyed && setReady(true));
      anim = a;
    });
    return () => {
      destroyed = true;
      anim?.destroy();
    };
  }, [code, loop, play]);

  return (
    <span className="noto" style={{ width: size, height: size, fontSize: size * 0.82 }} aria-hidden>
      {!ready && <span className="noto-fallback">{char}</span>}
      <span ref={box} className="noto-anim" />
    </span>
  );
}
